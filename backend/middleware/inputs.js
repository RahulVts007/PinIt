import { AppError } from './errorHandler.js';
export function string(value, name, max, required = true) {
  if (!required && (value === undefined || value === null || value === '')) return '';
  if (typeof value !== 'string' || (required && !value.trim()) || value.trim().length > max)
    throw new AppError(`${name} must be ${required ? '1–' : 'at most '}${max} characters.`);
  return value.trim();
}
export function date(value, name) {
  if (!value) return null;
  if (typeof value !== 'string' || !Number.isFinite(Date.parse(value)))
    throw new AppError(`Invalid ${name}.`);
  return new Date(value);
}
export function email(value) {
  const result = string(value, 'Email', 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(result)) throw new AppError('Enter a valid email.');
  return result;
}
export function password(value) {
  if (typeof value !== 'string' || value.length < 8 || Buffer.byteLength(value) > 72)
    throw new AppError('Password must be at least 8 characters and at most 72 bytes.');
  return value;
}
export function page(query) {
  const number = Math.max(1, Math.min(10000, parseInt(query.page, 10) || 1));
  return { limit: 25, offset: (number - 1) * 25 };
}
export const publicUser = ({ id, name, email, avatar, createdAt }) => ({
  id,
  name,
  email,
  avatar,
  createdAt,
});
