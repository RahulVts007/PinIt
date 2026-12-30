import rateLimit from 'express-rate-limit';
const base = {
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests. Try again later.' },
};
export const generalLimiter = rateLimit({ ...base, windowMs: 15 * 60 * 1000, max: 1000 });
export const loginLimiter = rateLimit({
  ...base,
  windowMs: 15 * 60 * 1000,
  max: 15,
  skipSuccessfulRequests: true,
});
export const registerLimiter = rateLimit({ ...base, windowMs: 60 * 60 * 1000, max: 20 });
