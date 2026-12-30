import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import 'express-async-errors';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import sequelize from './config/sequelize.js';
import { migrate } from './config/migrate.js';
import { User } from './models/index.js';
import { errorHandler, AppError } from './middleware/errorHandler.js';
import { generalLimiter } from './middleware/rateLimiter.js';
import authRoutes from './routes/authRoutes.js';
import organizationRoutes from './routes/organizationRoutes.js';
import postRoutes from './routes/postRoutes.js';
import reminderRoutes from './routes/reminderRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import { setSocket } from './services/events.js';
import { runJobs } from './services/scheduler.js';

export const app = express();
app.disable('x-powered-by');
// Only trust the known number of reverse proxies, never arbitrary forwarding headers.
const proxyHops = Number(process.env.TRUST_PROXY_HOPS || 0);
if (!Number.isSafeInteger(proxyHops) || proxyHops < 0)
  throw new Error('TRUST_PROXY_HOPS must be a non-negative integer.');
app.set('trust proxy', proxyHops || false);
app.use(
  helmet({
    contentSecurityPolicy: { directives: { imgSrc: ["'self'", 'data:'], upgradeInsecureRequests: null } },
  })
);
app.use(compression());
app.use(cookieParser());
app.use(express.json({ limit: '32kb' }));
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  const origin = req.get('origin');
  const allowed = process.env.FRONTEND_URL || `http://localhost:${process.env.PORT || 5000}`;
  if (
    !['GET', 'HEAD', 'OPTIONS'].includes(req.method) &&
    origin &&
    origin !== allowed &&
    (process.env.NODE_ENV === 'production' || origin !== 'http://localhost:5173') &&
    origin !== `${req.protocol}://${req.get('host')}`
  )
    throw new AppError('Cross-site request blocked.', 403);
  next();
});
app.use('/api', generalLimiter);
app.get('/api/health', (req, res) => res.json({ success: true, message: 'PinIt is up' }));
app.use('/api/auth', authRoutes);
app.use('/api/organizations', organizationRoutes);
app.use('/api/posts', postRoutes);
app.use('/api/reminders', reminderRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api', (req, res) => res.status(404).json({ message: 'Route not found.' }));

const dist = fileURLToPath(new URL('../frontend/dist/', import.meta.url));
if (existsSync(dist)) {
  app.use(express.static(dist));
  app.get('*', (req, res) => res.sendFile(resolve(dist, 'index.html')));
}
app.use(errorHandler);

export async function start(port = Number(process.env.PORT || 5000)) {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32)
    throw Error('Set a JWT_SECRET of at least 32 characters.');
  if (!process.env.DATABASE_URL) throw Error('Set DATABASE_URL.');
  await sequelize.authenticate();
  await migrate();
  const server = createServer(app);
  const io = new Server(server);
  io.use(async (socket, next) => {
    try {
      const raw = socket.request.headers.cookie
        ?.split(';')
        .map((value) => value.trim())
        .find((value) => value.startsWith('pinit_session='))
        ?.slice(14);
      const payload = jwt.verify(raw, process.env.JWT_SECRET, { algorithms: ['HS256'] });
      const user = await User.findByPk(payload.id);
      if (!user || user.tokenVersion !== payload.version) throw Error();
      socket.join(user.id);
      next();
    } catch {
      next(new Error('Unauthorized'));
    }
  });
  setSocket(io);
  await new Promise((resolve) => server.listen(port, resolve));
  const timer = setInterval(() => runJobs().catch(console.error), 15000);
  timer.unref();
  console.log('PinIt running on port', server.address().port);
  return {
    server,
    io,
    close: async () => {
      clearInterval(timer);
      await new Promise((resolve) => io.close(resolve));
    },
  };
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  start()
    .then(({ close }) => {
      const stop = async () => {
        await close();
        await sequelize.close();
        process.exit(0);
      };
      process.once('SIGINT', stop);
      process.once('SIGTERM', stop);
    })
    .catch((error) => {
      console.error(error.message);
      process.exit(1);
    });
}
