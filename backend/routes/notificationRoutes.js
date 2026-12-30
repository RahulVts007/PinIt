import express from 'express';
import { Notification } from '../models/index.js';
import { verifyToken, uuid } from '../middleware/auth.js';
import { page } from '../middleware/inputs.js';

const router = express.Router();
router.use(verifyToken);
router.get('/', async (req, res) => {
  const where = { userId: req.userId };
  res.json({
    data: await Notification.findAll({ where, order: [['createdAt', 'DESC']], ...page(req.query) }),
    unread: await Notification.count({ where: { ...where, isRead: false } }),
  });
});
router.patch('/read-all', async (req, res) => {
  await Notification.update({ isRead: true }, { where: { userId: req.userId } });
  res.json({ message: 'Marked all as read.' });
});
router.patch('/:id/read', async (req, res) => {
  await Notification.update({ isRead: true }, { where: { id: uuid(req.params.id), userId: req.userId } });
  res.json({ message: 'Marked as read.' });
});
router.delete('/:id', async (req, res) => {
  await Notification.destroy({ where: { id: uuid(req.params.id), userId: req.userId } });
  res.json({ message: 'Deleted.' });
});
export default router;
