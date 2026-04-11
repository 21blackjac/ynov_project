const crypto = require('crypto');
const dotenv = require('dotenv');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const hpp = require('hpp');
const cookieParser = require('cookie-parser');
const pinoHttp = require('pino-http');

const { db, testConnection } = require('./db');
const logger = require('./utils/logger');
const { verifySmtpReady } = require('./email');
const { csrfProtection } = require('./middleware/csrf');

dotenv.config();

/**
 * Fail fast in production if critical env is missing or unsafe (OWASP production checklist).
 */
function assertProductionSafeConfig() {
  if (process.env.NODE_ENV !== 'production') return;

  const origin = process.env.CORS_ORIGIN;
  if (!origin || !origin.trim()) {
    logger.error('FATAL: CORS_ORIGIN must be set to your frontend origin(s) in production (not empty).');
    process.exit(1);
  }
  if (origin.split(',').some((o) => o.trim() === '*')) {
    logger.error('FATAL: CORS_ORIGIN must not use * in production.');
    process.exit(1);
  }

  const secret = process.env.JWT_SECRET;
  if (!secret || String(secret).length < 64) {
    logger.error('FATAL: JWT_SECRET must be set and at least 64 characters long in production.');
    process.exit(1);
  }
}

assertProductionSafeConfig();

const app = express();
const PORT = process.env.PORT || 4000;

/** Behind nginx/docker, use X-Forwarded-For for rate limiting and req.ip. */
if (process.env.NODE_ENV === 'production') {
  app.set('trust proxy', 1);
}

app.disable('x-powered-by');

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'none'"],
        scriptSrc: ["'self'"],
        frameAncestors: ["'none'"],
        formAction: ["'none'"],
      }
    },
    xContentTypeOptions: 'nosniff',
    xFrameOptions: 'DENY',
    hsts: process.env.NODE_ENV === 'production'
      ? { maxAge: 31536000, includeSubDomains: true, preload: true }
      : false
  })
);

// Enable legacy XSS filter header explicitly when requested by deployment policy.
app.use((req, res, next) => {
  res.setHeader('X-XSS-Protection', '1; mode=block');
  next();
});

const corsOrigin = process.env.CORS_ORIGIN;
app.use(
  cors({
    origin: corsOrigin
      ? corsOrigin.split(',').map((o) => o.trim())
      : '*',
    credentials: !!corsOrigin,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token', 'X-Request-Id'],
  })
);
app.use(cookieParser());
app.use(
  pinoHttp({
    logger,
    genReqId: (req) => req.headers['x-request-id'] || crypto.randomUUID(),
  })
);
app.use(express.json({ limit: '100kb' }));
app.use(hpp());

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many requests, please try again later' }
});
app.use('/api', apiLimiter);

// Health check route
app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

// Base API router
const apiRouter = express.Router();
apiRouter.use(csrfProtection);

// Simple status endpoint that also checks DB connectivity
apiRouter.get('/status', async (req, res, next) => {
  try {
    const result = await db.raw('SELECT 1 AS db_ok');
    const row = Array.isArray(result) ? result[0] : result[0];

    res.json({
      api: 'ok',
      db: row && row[0] && row[0].db_ok === 1 ? 'ok' : 'unknown'
    });
  } catch (err) {
    next(err);
  }
});

// Feature routes
const authRoutes = require('./routes/auth');
const productRoutes = require('./routes/products');
const userRoutes = require('./routes/users');
const checkoutRoutes = require('./routes/checkout');
const contactRoutes = require('./routes/contact');
const orderRoutes = require('./routes/orders');
const adminRoutes = require('./routes/admin');
const paymentsRoutes = require('./routes/payments');
const cartRoutes = require('./routes/cart');

apiRouter.use('/auth', authRoutes);
apiRouter.use('/products', productRoutes);
apiRouter.use('/users', userRoutes);
apiRouter.use('/checkout', checkoutRoutes);
apiRouter.use('/contact', contactRoutes);
apiRouter.use('/orders', orderRoutes);
apiRouter.use('/admin', adminRoutes);
apiRouter.use('/payments', paymentsRoutes);
apiRouter.use('/cart', cartRoutes);

app.use('/api', apiRouter);

// Central error handler
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  const log = req.log || logger;
  log.error({ err }, err.message || 'unhandled error');
  const status = err.status || 500;
  const isProd = process.env.NODE_ENV === 'production';
  res.status(status).json({
    message: isProd ? 'Internal server error' : err.message || 'Internal server error'
  });
});

app.listen(PORT, async () => {
  logger.info({ port: PORT }, 'Backend API listening');
  await testConnection();
  await verifySmtpReady();
});
