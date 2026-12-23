import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import fs from 'node:fs';
import path from 'node:path';
import { config } from './lib/config.js';
import { renderIndex, robotsTxt, sitemapXml } from './lib/seo.js';
import { errorHandler, notFound } from './lib/errors.js';
import { authenticate, requireAdminPortal } from './middleware/auth.js';
import authRouter from './routes/auth.js';
import signupRouter from './routes/signup.js';
import billingRouter from './routes/billing.js';
import onboardingRouter from './routes/onboarding.js';
import platformRouter from './routes/platform.js';
import { readOnlyGuard, verifiedGuard } from './middleware/readOnly.js';
import compoundsRouter from './routes/compounds.js';
import ownersRouter from './routes/owners.js';
import unitsRouter from './routes/units.js';
import vehiclesRouter from './routes/vehicles.js';
import plansRouter from './routes/plans.js';
import subscriptionsRouter from './routes/subscriptions.js';
import paymentsRouter from './routes/payments.js';
import dashboardRouter from './routes/dashboard.js';
import usersRouter from './routes/users.js';
import settingsRouter from './routes/settings.js';
import { auditRouter, notificationsRouter, lookupsRouter } from './routes/misc.js';
import registrationRouter from './routes/registration.js';
import smsRouter from './routes/sms.js';
import washRecordsRouter from './routes/washRecords.js';
import portalRouter from './routes/portal.js';
import joinRouter from './routes/join.js';
import registrationRequestsRouter from './routes/registrationRequests.js';
import staffRouter from './routes/staff.js';
import staffAppRouter from './routes/staffApp.js';
import reportsRouter from './routes/reports.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(helmet({
    crossOriginResourcePolicy: { policy: 'same-site' },
    crossOriginEmbedderPolicy: false,
    contentSecurityPolicy: {
      useDefaults: false,
      directives: {
        'default-src': ["'self'"],
        'base-uri': ["'self'"],
        'object-src': ["'none'"],
        'frame-ancestors': ["'self'"],
        'form-action': ["'self'"],
        'script-src': ["'self'", 'https://challenges.cloudflare.com', 'https://connect.facebook.net'],
        'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        'font-src': ["'self'", 'data:', 'https://fonts.gstatic.com'],
        'img-src': ["'self'", 'data:', 'blob:', 'https://www.facebook.com'],
        'media-src': ["'self'", 'blob:'],
        'connect-src': ["'self'", 'https://challenges.cloudflare.com', 'https://www.facebook.com', 'https://connect.facebook.net'],
        'frame-src': ['https://challenges.cloudflare.com', 'https://www.facebook.com'],
        'worker-src': ["'self'", 'blob:'],
        'manifest-src': ["'self'"],
        ...(config.env === 'production' ? { 'upgrade-insecure-requests': [] } : {}),
      },
    },
  }));
  // Allowed origins: CORS_ORIGIN list + the platform domain (PLATFORM_DOMAIN) + same-origin requests (the SPA is served by this server)
  const allowed = new Set([...config.corsOrigin.split(','), ...(process.env.PLATFORM_DOMAIN ? [`https://${process.env.PLATFORM_DOMAIN}`, `https://www.${process.env.PLATFORM_DOMAIN}`] : [])].map((s) => s.trim()).filter(Boolean));
  app.use((req, res, next) => cors({ credentials: true, origin: (origin, cb) => {
    const host = req.headers['x-forwarded-host'] || req.headers.host;
    const sameSite = origin && host && origin.replace(/^https?:\/\//, '') === host; // the SPA served by this very host
    cb(null, !origin || sameSite || allowed.has(origin) || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin));
  } })(req, res, next));

  app.use(express.json({ limit: '2mb' }));
  if (config.env !== 'test') app.use(morgan(config.env === 'production' ? 'combined' : 'dev'));

  app.get('/api/health', (_req, res) => res.json({ ok: true, time: new Date().toISOString() }));
  app.use('/api/auth', authRouter);
  app.use('/api/signup', signupRouter);  // SaaS: create a company + first admin (free trial)
  app.use('/api/portal/join', joinRouter); // public self-registration (no login)
  app.use('/api/portal', portalRouter);   // owner portal: link tokens + OTP sessions (no admin JWT)
  app.use('/api/s', staffAppRouter);      // staff app: employee code + PIN

  // Everything below requires a valid session; admin-portal routes additionally require an admin-type user.
  const admin = express.Router();
  admin.use(authenticate, requireAdminPortal, verifiedGuard);
  admin.use('/billing', billingRouter);
  admin.use('/onboarding', onboardingRouter);   // always reachable, even when the subscription is inactive
  admin.use(readOnlyGuard);               // SaaS: inactive subscription → reads only (402 on writes)
  admin.use('/dashboard', dashboardRouter);
  admin.use('/compounds', compoundsRouter);
  admin.use('/owners', ownersRouter);
  admin.use('/units', unitsRouter);
  admin.use('/vehicles', vehiclesRouter);
  admin.use('/registration', registrationRouter);
  admin.use('/plans', plansRouter);
  admin.use('/subscriptions', subscriptionsRouter);
  admin.use('/payments', paymentsRouter);
  admin.use('/users', usersRouter);
  admin.use('/settings', settingsRouter);
  admin.use('/audit-logs', auditRouter);
  admin.use('/notifications', notificationsRouter);
  admin.use('/lookups', lookupsRouter);
  admin.use('/sms', smsRouter);
  admin.use('/wash-records', washRecordsRouter);
  admin.use('/registration-requests', registrationRequestsRouter);
  admin.use('/staff', staffRouter);
  admin.use('/reports', reportsRouter);
  app.use('/api/admin', admin);
  app.use('/api/platform', authenticate, platformRouter); // SaaS operator console

  app.use('/api', (_req, _res, next) => next(notFound('Endpoint')));

  // Serve the built client (production / Docker). In development Vite serves it on :5173 with a proxy.
  if (fs.existsSync(config.publicDir)) {
    app.use(express.static(config.publicDir, { maxAge: '1h', index: false }));
    app.get('/robots.txt', robotsTxt);
    app.get('/sitemap.xml', sitemapXml);
    app.get('/{*splat}', renderIndex); // index.html with per-language SEO tags
  }

  app.use(errorHandler);
  return app;
}
