import path from 'node:path';
import express from 'express';
import helmet from 'helmet';
import { AppError } from './lib/errors.js';
import { sameOrigin } from './lib/sameOrigin.js';
import accountRoutes from './routes/account.js';
import sessionRoutes from './routes/session.js';

const dist = path.join(import.meta.dirname, '..', 'dist');

// Every address without a file gets the same page, and the app in it picks the view
export function serveBuild(app) {
  app.use(express.static(dist));
  app.get('/{*page}', (req, res) => res.sendFile(path.join(dist, 'index.html')));
}

// `secureCookies` is only turned off for development, where there is no HTTPS.
// `trustProxy` is the number of proxies in front of the server, so that the limits
// see the visitor's address and not the proxy's.
export function createApp({ secureCookies = true, trustProxy = 0, dev = false, servePages } = {}) {
  const app = express();
  app.locals.secureCookies = secureCookies;
  app.set('trust proxy', trustProxy);
  // The development server adds inline scripts, which the content policy would block
  app.use(helmet(dev ? { contentSecurityPolicy: false, strictTransportSecurity: false } : {}));

  const api = express.Router();
  api.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  api.use(sameOrigin);
  api.use(express.json({ limit: '10kb' }));
  api.use((req, res, next) => {
    req.body ??= {};
    next();
  });
  api.use('/account', accountRoutes);
  api.use(sessionRoutes);
  api.use(() => {
    throw new AppError(404, 'Not found.');
  });
  // eslint-disable-next-line no-unused-vars -- Express recognizes an error handler by its four arguments
  api.use((error, req, res, next) => {
    if (error instanceof AppError) {
      if (error.retryAfter) res.set('Retry-After', String(error.retryAfter));
      return res.status(error.status).json({ error: error.message, fields: error.fields });
    }
    // Express marks problems with the request itself, such as invalid JSON
    if (error.expose && error.status < 500) {
      return res.status(error.status).json({ error: "The request couldn't be read." });
    }
    console.error(error);
    res.status(500).json({ error: 'Something went wrong. Try again.' });
  });

  app.use('/api', api);
  servePages?.(app);
  return app;
}
