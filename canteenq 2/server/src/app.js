import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { cors } from './middleware/cors.js';
import routes from './routes/index.js';
import { errorHandler, notFound } from './utils/errors.js';

const app = express();
app.disable('x-powered-by');

app.use(cors);
app.use(express.json({ limit: '100kb' }));
app.use((req, res, next) => {
  req.body ??= {}; // so handlers can read req.body.x even when no body was sent
  next();
});

app.get('/api/health', (req, res) => res.json({ ok: true }));
app.use('/api', routes);
app.use('/api', notFound);

// After `npm run build` in client/, this server also serves the React app (one deploy).
const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.use((req, res, next) =>
    req.method === 'GET' ? res.sendFile(path.join(dist, 'index.html')) : next()
  );
}

app.use(notFound);
app.use(errorHandler);

export default app;
