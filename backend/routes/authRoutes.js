import express from 'express';
import { User } from '../models/index.js';
import { setSession, clearSession, verifyToken } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { string, email, password, publicUser } from '../middleware/inputs.js';
import { loginLimiter, registerLimiter } from '../middleware/rateLimiter.js';

const router = express.Router();
router.post('/register', registerLimiter, async (req, res) => {
  const user = await User.create({
    name: string(req.body.name, 'Name', 80),
    email: email(req.body.email),
    password: password(req.body.password),
  });
  setSession(res, user);
  res.status(201).json({ data: publicUser(user) });
});
router.post('/login', loginLimiter, async (req, res) => {
  const user = await User.findOne({ where: { email: email(req.body.email) } });
  if (typeof req.body.password !== 'string' || !user || !(await user.comparePassword(req.body.password)))
    throw new AppError('Invalid email or password.', 401);
  setSession(res, user);
  res.json({ data: publicUser(user) });
});
router.get('/profile', verifyToken, (req, res) => res.json({ data: publicUser(req.user) }));
router.patch('/profile', verifyToken, async (req, res) => {
  req.user.name = string(req.body.name, 'Name', 80);
  await req.user.save();
  res.json({ data: publicUser(req.user) });
});
router.post('/change-password', verifyToken, async (req, res) => {
  if (
    typeof req.body.currentPassword !== 'string' ||
    !(await req.user.comparePassword(req.body.currentPassword))
  )
    throw new AppError('Incorrect current password.', 400);
  if (req.body.newPassword !== req.body.confirmPassword) throw new AppError('Passwords do not match.');
  req.user.password = password(req.body.newPassword);
  req.user.tokenVersion += 1;
  await req.user.save();
  setSession(res, req.user);
  res.json({ message: 'Password changed. Other sessions signed out.' });
});
router.post('/logout', verifyToken, async (req, res) => {
  await req.user.increment('tokenVersion');
  clearSession(res);
  res.json({ message: 'Signed out.' });
});
export default router;
