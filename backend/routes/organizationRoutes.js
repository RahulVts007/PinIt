import express from 'express';
import { randomBytes } from 'node:crypto';
import sequelize from '../config/sequelize.js';
import {
  Organization,
  OrganizationMember,
  User,
  RoleRequest,
  AuditLog,
  Reminder,
  Bookmark,
  NoticeRead,
  Post,
} from '../models/index.js';
import { membership, managers, uuid, verifyToken } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { string, page } from '../middleware/inputs.js';
import { refreshOrganization, refreshUser, notify, audit } from '../services/events.js';

const router = express.Router();
const code = () => randomBytes(8).toString('hex').toUpperCase();
const inviteExpiration = () => new Date(Date.now() + 7 * 86400000);
router.use(verifyToken);
router.get('/', async (req, res) => {
  const memberships = await OrganizationMember.findAll({ where: { userId: req.userId } });
  const organizations = await Organization.findAll({
    where: { id: memberships.map((m) => m.organizationId) },
    order: [['createdAt', 'DESC']],
  });
  const data = await Promise.all(
    organizations.map(async (org) => {
      const role = memberships.find((m) => m.organizationId === org.id).role;
      return {
        ...org.toJSON(),
        inviteCode: managers.includes(role) ? org.inviteCode : undefined,
        role,
        memberCount: await OrganizationMember.count({ where: { organizationId: org.id } }),
      };
    })
  );
  res.json({ data });
});
router.post('/', async (req, res) => {
  const org = await sequelize.transaction(async (transaction) => {
    const organization = await Organization.create(
      {
        name: string(req.body.name, 'Organization name', 100),
        description: string(req.body.description, 'Description', 1000, false),
        createdBy: req.userId,
        inviteCode: code(),
        inviteExpiresAt: inviteExpiration(),
      },
      { transaction }
    );
    await OrganizationMember.create(
      { organizationId: organization.id, userId: req.userId, role: 'owner' },
      { transaction }
    );
    return organization;
  });
  res.status(201).json({ data: { ...org.toJSON(), role: 'owner' } });
});
router.post('/join', async (req, res) => {
  const inviteCode = string(req.body.inviteCode, 'Invite code', 32).toUpperCase();
  const org = await Organization.findOne({ where: { inviteCode } });
  if (!org || (org.inviteExpiresAt && org.inviteExpiresAt <= new Date()))
    throw new AppError('Invalid or expired invitation code.', 404);
  const [, joined] = await OrganizationMember.findOrCreate({
    where: { organizationId: org.id, userId: req.userId },
    defaults: { role: 'member' },
  });
  if (!joined) throw new AppError('You are already a member of this workspace.', 409);
  await refreshOrganization(org.id);
  res.status(201).json({ data: { id: org.id, name: org.name, role: 'member' } });
});
router.get('/:id', async (req, res) => {
  const member = await membership(req.userId, req.params.id);
  const org = await Organization.findByPk(req.params.id);
  res.json({
    data: {
      ...org.toJSON(),
      inviteCode: managers.includes(member.role) ? org.inviteCode : undefined,
      role: member.role,
      memberCount: await OrganizationMember.count({ where: { organizationId: org.id } }),
    },
  });
});
router.get('/:id/members', async (req, res) => {
  await membership(req.userId, req.params.id);
  const data = await OrganizationMember.findAll({
    where: { organizationId: req.params.id },
    include: [{ model: User, attributes: ['id', 'name'] }],
    order: [['createdAt', 'ASC']],
    ...page(req.query),
  });
  res.json({ data });
});
router.patch('/:id', async (req, res) => {
  await membership(req.userId, req.params.id, managers);
  const org = await Organization.findByPk(req.params.id);
  await org.update({
    name: string(req.body.name, 'Organization name', 100),
    description: string(req.body.description, 'Description', 1000, false),
  });
  await audit(req, org.id, 'Updated workspace settings');
  await refreshOrganization(org.id);
  res.json({ data: org });
});
router.post('/:id/invite', async (req, res) => {
  await membership(req.userId, req.params.id, managers);
  const org = await Organization.findByPk(req.params.id);
  await org.update({ inviteCode: code(), inviteExpiresAt: inviteExpiration() });
  await audit(req, org.id, 'Regenerated invitation');
  res.json({ data: { inviteCode: org.inviteCode, inviteExpiresAt: org.inviteExpiresAt } });
});
router.post('/:id/request-publisher', async (req, res) => {
  await membership(req.userId, req.params.id, ['member']);
  const [, created] = await RoleRequest.findOrCreate({
    where: { organizationId: req.params.id, userId: req.userId },
  });
  if (!created) throw new AppError('You already have a pending publisher request.', 409);
  await refreshOrganization(req.params.id);
  res.status(201).json({ message: 'Request sent.' });
});
router.get('/:id/requests', async (req, res) => {
  await membership(req.userId, req.params.id, managers);
  res.json({
    data: await RoleRequest.findAll({
      where: { organizationId: req.params.id },
      include: [{ model: User, attributes: ['id', 'name'] }],
      ...page(req.query),
    }),
  });
});
router.patch('/:id/requests/:requestId', async (req, res) => {
  await membership(req.userId, req.params.id, managers);
  if (typeof req.body.approve !== 'boolean') throw new AppError('Choose approve or reject.');
  const request = await RoleRequest.findOne({
    where: { id: uuid(req.params.requestId), organizationId: req.params.id },
  });
  if (!request) throw new AppError('Request not found.', 404);
  await sequelize.transaction(async (transaction) => {
    const target = await OrganizationMember.findOne({
      where: { organizationId: request.organizationId, userId: request.userId },
      transaction,
      lock: true,
    });
    if (!target || target.role !== 'member') throw new AppError('Request is no longer active.', 409);
    if (req.body.approve) await target.update({ role: 'publisher' }, { transaction });
    await notify(
      request.userId,
      'role',
      req.body.approve ? 'Publisher request approved.' : 'Publisher request declined.',
      transaction
    );
    await audit(
      req,
      request.organizationId,
      req.body.approve ? 'Approved publisher request' : 'Declined publisher request',
      transaction
    );
    await request.destroy({ transaction });
  });
  await refreshOrganization(req.params.id);
  res.json({ message: 'Request processed.' });
});
router.patch('/:id/members/:userId', async (req, res) => {
  const actor = await membership(req.userId, req.params.id, managers);
  const target = await membership(uuid(req.params.userId), req.params.id);
  const role = req.body.role;
  if (
    target.userId === req.userId ||
    target.role === 'owner' ||
    !['admin', 'publisher', 'member'].includes(role) ||
    (actor.role !== 'owner' && (target.role === 'admin' || role === 'admin'))
  )
    throw new AppError('Role change not allowed.', 403);
  await target.update({ role });
  await RoleRequest.destroy({ where: { organizationId: req.params.id, userId: target.userId } });
  await audit(req, req.params.id, 'Changed member role to ' + role);
  await refreshOrganization(req.params.id);
  res.json({ data: target });
});
async function removeMember(member) {
  await sequelize.transaction(async (transaction) => {
    const posts = await Post.findAll({
      where: { organizationId: member.organizationId },
      attributes: ['id'],
      transaction,
    });
    const postId = posts.map((p) => p.id);
    const userId = member.userId;
    await Bookmark.destroy({ where: { userId, postId }, transaction });
    await NoticeRead.destroy({ where: { userId, postId }, transaction });
    await Reminder.destroy({ where: { userId, organizationId: member.organizationId }, transaction });
    await RoleRequest.destroy({ where: { userId, organizationId: member.organizationId }, transaction });
    await member.destroy({ transaction });
  });
  refreshUser(member.userId);
  await refreshOrganization(member.organizationId);
}
router.post('/:id/transfer', async (req, res) => {
  await membership(req.userId, req.params.id, ['owner']);
  const targetId = uuid(req.body.userId);
  if (targetId === req.userId) throw new AppError('Choose another member.');
  await sequelize.transaction(async (transaction) => {
    const org = await Organization.findByPk(req.params.id, { transaction, lock: true });
    if (!org || org.createdBy !== req.userId)
      throw new AppError('Only the owner can transfer ownership.', 403);
    const owner = await OrganizationMember.findOne({
      where: { organizationId: org.id, userId: req.userId },
      transaction,
      lock: true,
    });
    const target = await OrganizationMember.findOne({
      where: { organizationId: org.id, userId: targetId },
      transaction,
      lock: true,
    });
    if (!target) throw new AppError('Member not found.', 404);
    await owner.update({ role: 'admin' }, { transaction });
    await target.update({ role: 'owner' }, { transaction });
    await org.update({ createdBy: targetId }, { transaction });
    await RoleRequest.destroy({ where: { organizationId: org.id, userId: targetId }, transaction });
    await audit(req, org.id, 'Transferred workspace ownership', transaction);
  });
  await refreshOrganization(req.params.id);
  res.json({ message: 'Ownership transferred.' });
});
router.delete('/:id/members/:userId', async (req, res) => {
  const actor = await membership(req.userId, req.params.id, managers);
  const target = await membership(uuid(req.params.userId), req.params.id);
  if (
    target.role === 'owner' ||
    target.userId === req.userId ||
    (actor.role === 'admin' && target.role === 'admin')
  )
    throw new AppError('Removal not allowed.', 403);
  await removeMember(target);
  await audit(req, req.params.id, 'Removed member');
  res.json({ message: 'Member removed.' });
});
router.post('/:id/leave', async (req, res) => {
  const member = await membership(req.userId, req.params.id);
  if (member.role === 'owner') throw new AppError('Owners cannot leave their workspace.', 403);
  await removeMember(member);
  res.json({ message: 'Left workspace.' });
});
router.get('/:id/audit', async (req, res) => {
  await membership(req.userId, req.params.id, managers);
  res.json({
    data: await AuditLog.findAll({
      where: { organizationId: req.params.id },
      include: [{ model: User, as: 'actor', attributes: ['name'] }],
      order: [['createdAt', 'DESC']],
      ...page(req.query),
    }),
  });
});
router.delete('/:id', async (req, res) => {
  await membership(req.userId, req.params.id, ['owner']);
  const members = await OrganizationMember.findAll({ where: { organizationId: req.params.id } });
  await Organization.destroy({ where: { id: req.params.id } });
  members.forEach((m) => refreshUser(m.userId));
  res.json({ message: 'Workspace deleted.' });
});
export default router;
