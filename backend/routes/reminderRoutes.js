import express from 'express';
import { Op } from 'sequelize';
import { Reminder, Organization, OrganizationMember, Post } from '../models/index.js';
import { verifyToken, membership, uuid } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { string, date, page } from '../middleware/inputs.js';

const router = express.Router();
router.use(verifyToken);
router.get('/', async (req, res) => {
  const memberships = await OrganizationMember.findAll({ where: { userId: req.userId } });
  res.json({
    data: await Reminder.findAll({
      where: { userId: req.userId, organizationId: memberships.map((m) => m.organizationId) },
      include: [{ model: Organization, attributes: ['name'] }],
      order: [
        ['isCompleted', 'ASC'],
        ['dueDate', 'ASC'],
      ],
      ...page(req.query),
    }),
  });
});
router.get('/calendar', async (req, res) => {
  const from = date(req.query.from, 'start date');
  const to = date(req.query.to, 'end date');
  if (!from || !to || to <= from || to - from > 32 * 86400000)
    throw new AppError('Choose a date range of up to 32 days.');
  const memberships = await OrganizationMember.findAll({ where: { userId: req.userId } });
  const organizationId = memberships.map((m) => m.organizationId);
  const dueDate = { [Op.gte]: from, [Op.lt]: to };
  const attributes = ['id', 'title', 'dueDate', 'organizationId'];
  const posts = await Post.findAll({
    attributes,
    where: {
      organizationId,
      dueDate,
      published: true,
      [Op.or]: [{ expiresAt: null }, { expiresAt: { [Op.gt]: new Date() } }],
    },
    limit: 501,
    order: [['dueDate', 'ASC']],
  });
  const reminders = await Reminder.findAll({
    attributes,
    where: { userId: req.userId, organizationId, dueDate, isCompleted: false },
    limit: 501,
    order: [['dueDate', 'ASC']],
  });
  res.json({
    data: [...posts.slice(0, 500), ...reminders.slice(0, 500)],
    truncated: posts.length > 500 || reminders.length > 500,
  });
});
router.post('/', async (req, res) => {
  await membership(req.userId, req.body.organizationId);
  const dueDate = date(req.body.dueDate, 'due date');
  if (!dueDate || dueDate <= new Date()) throw new AppError('Choose a future due date.');
  res
    .status(201)
    .json({
      data: await Reminder.create({
        userId: req.userId,
        organizationId: req.body.organizationId,
        title: string(req.body.title, 'Title', 150),
        description: string(req.body.description, 'Description', 1000, false),
        dueDate,
      }),
    });
});
async function own(req) {
  const reminder = await Reminder.findOne({ where: { id: uuid(req.params.id), userId: req.userId } });
  if (!reminder) throw new AppError('Reminder not found.', 404);
  await membership(req.userId, reminder.organizationId);
  return reminder;
}
router.patch('/:id/complete', async (req, res) => {
  const reminder = await own(req);
  await reminder.update({ isCompleted: req.body.completed !== false });
  res.json({ data: reminder });
});
router.delete('/:id', async (req, res) => {
  await (await own(req)).destroy();
  res.json({ message: 'Reminder removed.' });
});
export default router;
