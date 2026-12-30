import express from 'express';
import multer from 'multer';
import { Op } from 'sequelize';
import sequelize from '../config/sequelize.js';
import {
  Post,
  PostTag,
  Attachment,
  User,
  Bookmark,
  NoticeRead,
  OrganizationMember,
} from '../models/index.js';
import { verifyToken, membership, publishers, managers, uuid } from '../middleware/auth.js';
import { string, date, page } from '../middleware/inputs.js';
import { AppError } from '../middleware/errorHandler.js';
import { notifyMembers, refreshOrganization, audit } from '../services/events.js';

const router = express.Router();
export const categories = [
  'general',
  'announcement',
  'exam',
  'placement',
  'event',
  'assignment',
  'scholarship',
];
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1 } });
const includes = [
  { model: PostTag, as: 'tags', attributes: ['tag'] },
  { model: User, as: 'creator', attributes: ['id', 'name'] },
  { model: Attachment, as: 'attachments', attributes: ['id', 'name', 'mime'] },
];
const live = () => ({
  published: true,
  [Op.or]: [{ expiresAt: null }, { expiresAt: { [Op.gt]: new Date() } }],
});
router.use(verifyToken);
function fields(body) {
  const type = body.type || 'general';
  if (!categories.includes(type)) throw new AppError('Invalid category.');
  const priority = body.priority || 'normal';
  if (!['normal', 'important', 'urgent'].includes(priority)) throw new AppError('Invalid priority.');
  const link = string(body.link, 'Link', 2000, false);
  if (link) {
    try {
      if (!['http:', 'https:'].includes(new URL(link).protocol)) throw Error();
    } catch {
      throw new AppError('Use a valid HTTP or HTTPS link.');
    }
  }
  const dueDate = date(body.dueDate, 'deadline');
  const expiresAt = date(body.expiresAt, 'expiration');
  return {
    title: string(body.title, 'Title', 150),
    description: string(body.description, 'Description', 10000, false),
    type,
    priority,
    link,
    dueDate,
    expiresAt,
  };
}
function tags(body) {
  if (body.tags === undefined) return [];
  if (!Array.isArray(body.tags) || body.tags.length > 10) throw new AppError('Use up to 10 tags.');
  return [...new Set(body.tags.map((tag) => string(tag, 'Tag', 50).toLowerCase()))];
}
async function getPost(id, userId, edit = false) {
  const post = await Post.findByPk(uuid(id));
  if (!post) throw new AppError('Notice not found.', 404);
  const member = await membership(userId, post.organizationId);
  const manage = managers.includes(member.role);
  const canEdit = manage || (publishers.includes(member.role) && post.createdBy === userId);
  if (edit && !canEdit) throw new AppError('You cannot edit this notice.', 403);
  if (!edit && !canEdit && (!post.published || (post.expiresAt && post.expiresAt <= new Date())))
    throw new AppError('Notice not found.', 404);
  return { post, member };
}
async function list(req, res, orgIds, manageRole = null) {
  const where = { organizationId: orgIds };
  if (manageRole === 'publisher') where[Op.and] = [{ [Op.or]: [{ createdBy: req.userId }, live()] }];
  else if (!managers.includes(manageRole)) Object.assign(where, live());
  const query = string(req.query.search, 'Search', 100, false);
  if (query) {
    const term = '%' + query.replace(/[\\%_]/g, '\\$&') + '%';
    const matchingTags = await PostTag.findAll({
      where: { tag: { [Op.iLike]: term } },
      attributes: ['postId'],
    });
    where[Op.and] = [
      ...(where[Op.and] || []),
      {
        [Op.or]: [
          { title: { [Op.iLike]: term } },
          { description: { [Op.iLike]: term } },
          { id: matchingTags.map((t) => t.postId) },
        ],
      },
    ];
  }
  if (req.query.type && categories.includes(req.query.type)) where.type = req.query.type;
  const bookmarks = await Bookmark.findAll({ where: { userId: req.userId }, attributes: ['postId'] });
  if (req.query.saved === 'true') where.id = bookmarks.map((b) => b.postId);
  if (req.query.upcoming === 'true') where.dueDate = { [Op.gte]: new Date() };
  const reads = await NoticeRead.findAll({ where: { userId: req.userId }, attributes: ['postId'] });
  const posts = await Post.findAll({
    where,
    include: includes,
    order:
      req.query.upcoming === 'true'
        ? [['dueDate', 'ASC']]
        : [
            ['pinned', 'DESC'],
            ['createdAt', 'DESC'],
          ],
    ...page(req.query),
  });
  res.json({
    data: posts.map((p) => ({
      ...p.toJSON(),
      saved: bookmarks.some((b) => b.postId === p.id),
      read: reads.some((r) => r.postId === p.id),
    })),
  });
}
router.get('/search', async (req, res) => {
  const memberships = await OrganizationMember.findAll({ where: { userId: req.userId } });
  const orgIds = memberships.map((m) => m.organizationId);
  if (req.query.organizationId) {
    await membership(req.userId, req.query.organizationId);
    return list(req, res, [req.query.organizationId]);
  }
  return list(req, res, orgIds);
});
router.get('/organization/:organizationId', async (req, res) => {
  const member = await membership(req.userId, req.params.organizationId);
  await list(req, res, [member.organizationId], req.query.manage === 'true' ? member.role : null);
});
router.post('/', async (req, res) => {
  const member = await membership(req.userId, req.body.organizationId, publishers);
  const publishAt = date(req.body.publishAt, 'publish date');
  const data = fields(req.body);
  if (publishAt && data.expiresAt && data.expiresAt <= publishAt)
    throw new AppError('Expiration must follow publication.');
  if (data.expiresAt && data.expiresAt <= new Date()) throw new AppError('Expiration must be in the future.');
  const tagList = tags(req.body);
  const post = await sequelize.transaction(async (transaction) => {
    const post = await Post.create(
      {
        ...data,
        organizationId: member.organizationId,
        createdBy: req.userId,
        publishAt,
        published: !publishAt || publishAt <= new Date(),
        pinned: managers.includes(member.role) && req.body.pinned === true,
      },
      { transaction }
    );
    await PostTag.bulkCreate(
      tagList.map((tag) => ({ postId: post.id, tag })),
      { transaction }
    );
    if (post.published) await notifyMembers(post, transaction);
    await audit(req, member.organizationId, 'Created notice: ' + post.title, transaction);
    return post;
  });
  await refreshOrganization(member.organizationId);
  res.status(201).json({ data: post });
});
router.get('/:id', async (req, res) => {
  const { post } = await getPost(req.params.id, req.userId);
  res.json({ data: await Post.findByPk(post.id, { include: includes }) });
});
router.patch('/:id', async (req, res) => {
  const { post, member } = await getPost(req.params.id, req.userId, true);
  const data = fields(req.body);
  const tagList = tags(req.body);
  await sequelize.transaction(async (transaction) => {
    // Serialize with the scheduler so a notice is never published twice.
    await post.reload({ transaction, lock: true });
    const requested = req.body.publishAt;
    const publishAt =
      post.published || requested === undefined ? post.publishAt : date(requested, 'publish date');
    if (post.published && requested && date(requested, 'publish date').getTime() !== post.publishAt?.getTime())
      throw new AppError('An already published notice cannot be rescheduled.', 409);
    if (publishAt && data.expiresAt && data.expiresAt <= publishAt)
      throw new AppError('Expiration must follow publication.');
    const publishNow = !post.published && (!publishAt || publishAt <= new Date());
    await post.update(
      {
        ...data,
        publishAt,
        published: post.published || publishNow,
        pinned:
          managers.includes(member.role) && typeof req.body.pinned === 'boolean'
            ? req.body.pinned
            : post.pinned,
      },
      { transaction }
    );
    await PostTag.destroy({ where: { postId: post.id }, transaction });
    await PostTag.bulkCreate(
      tagList.map((tag) => ({ postId: post.id, tag })),
      { transaction }
    );
    if (publishNow && (!post.expiresAt || post.expiresAt > new Date())) await notifyMembers(post, transaction);
    await audit(req, post.organizationId, 'Updated notice: ' + post.title, transaction);
  });
  await refreshOrganization(post.organizationId);
  res.json({ data: post });
});
router.delete('/:id', async (req, res) => {
  const { post } = await getPost(req.params.id, req.userId, true);
  await post.destroy();
  await audit(req, post.organizationId, 'Deleted notice: ' + post.title);
  await refreshOrganization(post.organizationId);
  res.json({ message: 'Notice deleted.' });
});
router.put('/:id/bookmark', async (req, res) => {
  const { post } = await getPost(req.params.id, req.userId);
  if (typeof req.body.saved !== 'boolean') throw new AppError('Invalid bookmark value.');
  const where = { userId: req.userId, postId: post.id };
  if (req.body.saved) await Bookmark.findOrCreate({ where });
  else await Bookmark.destroy({ where });
  res.json({ data: { saved: req.body.saved } });
});
router.put('/:id/read', async (req, res) => {
  const { post } = await getPost(req.params.id, req.userId);
  await NoticeRead.findOrCreate({ where: { userId: req.userId, postId: post.id } });
  res.json({ message: 'Marked as read.' });
});
router.get('/:id/reads', async (req, res) => {
  const { post, member } = await getPost(req.params.id, req.userId);
  if (!managers.includes(member.role)) throw new AppError('Not allowed.', 403);
  res.json({ data: { count: await NoticeRead.count({ where: { postId: post.id } }) } });
});
// Multipart filenames commonly arrive as UTF-8 bytes decoded by Busboy as Latin-1.
function decodeFilename(name) {
  const bytes = Buffer.from(name, 'latin1');
  const decoded = bytes.toString('utf8');
  // Preserve already-decoded Unicode and genuine Latin-1 names.
  return [...name].every((char) => char.codePointAt(0) <= 255) && !decoded.includes('�') ? decoded : name;
}
router.post('/:id/attachments', upload.single('file'), async (req, res) => {
  const { post } = await getPost(req.params.id, req.userId, true);
  const file = req.file;
  if (!file) throw new AppError('Select a file.');
  const b = file.buffer;
  const mime =
    b.subarray(0, 5).toString() === '%PDF-'
      ? 'application/pdf'
      : b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
        ? 'image/png'
        : b[0] === 255 && b[1] === 216 && b[2] === 255
          ? 'image/jpeg'
          : null;
  if (!mime) throw new AppError('Only PDF, PNG and JPEG files are accepted.');
  if ((await Attachment.count({ where: { postId: post.id } })) >= 3)
    throw new AppError('Maximum 3 attachments per notice.');
  const attachment = await Attachment.create({
    postId: post.id,
    name: string(decodeFilename(file.originalname), 'File name', 180),
    mime,
    content: b,
  });
  await refreshOrganization(post.organizationId);
  res.status(201).json({ data: { id: attachment.id, name: attachment.name, mime } });
});
router.get('/:id/attachments/:attachmentId', async (req, res) => {
  const { post } = await getPost(req.params.id, req.userId);
  const file = await Attachment.findOne({ where: { id: uuid(req.params.attachmentId), postId: post.id } });
  if (!file) throw new AppError('File not found.', 404);
  res.attachment(file.name).type(file.mime).send(file.content);
});
router.delete('/:id/attachments/:attachmentId', async (req, res) => {
  const { post } = await getPost(req.params.id, req.userId, true);
  await Attachment.destroy({ where: { id: uuid(req.params.attachmentId), postId: post.id } });
  await refreshOrganization(post.organizationId);
  res.json({ message: 'Attachment removed.' });
});
export default router;
