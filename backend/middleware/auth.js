import jwt from 'jsonwebtoken';
import { User, OrganizationMember } from '../models/index.js';
import { AppError } from './errorHandler.js';

export const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/',
};
const cookieName = 'pinit_session';

export function setSession(res, user) {
  const token = jwt.sign({ id: user.id, version: user.tokenVersion }, process.env.JWT_SECRET, {
    expiresIn: '1d',
    algorithm: 'HS256',
  });
  res.cookie(cookieName, token, { ...cookieOptions, maxAge: 86400000 });
}
export function clearSession(res) {
  res.clearCookie(cookieName, cookieOptions);
}
export async function verifyToken(req, res, next) {
  let payload;
  try {
    const token = req.cookies[cookieName];
    payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
  } catch {
    throw new AppError('Please sign in.', 401);
  }
  const user = await User.findByPk(payload.id);
  if (!user || user.tokenVersion !== payload.version) throw new AppError('Please sign in.', 401);
  req.user = user;
  req.userId = user.id;
  next();
}

export function uuid(value) {
  if (
    typeof value !== 'string' ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
  )
    throw new AppError('Invalid ID.');
  return value;
}
export async function membership(userId, organizationId, roles) {
  const member = await OrganizationMember.findOne({
    where: { userId, organizationId: uuid(organizationId) },
  });
  if (!member || (roles && !roles.includes(member.role)))
    throw new AppError('You do not have access to this workspace or action.', 403);
  return member;
}
export const managers = ['owner', 'admin'];
export const publishers = [...managers, 'publisher'];
