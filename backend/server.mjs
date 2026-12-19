import express from 'express';
import healthRouter from './routes/health.mjs';
import identifyRouter from './routes/identify.mjs';
import { RequestError } from './errors.mjs';
import { listProducts } from './db/index.mjs';

await listProducts();
const app = express();
app.disable('x-powered-by');
app.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

app.use(healthRouter, identifyRouter);
app.use((_req, res) => res.status(404).json({ error: 'Unknown endpoint.' }));
app.use((err, _req, res, next) => {
  if (res.headersSent) return next(err);
  if (err instanceof RequestError) return res.status(err.status).json({ error: err.message });
  console.error('Photo identification failed:', err.message);
  res.status(500).json({ error: 'Identification failed.' });
});

const host = process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT || 8787);
const server = app.listen(port, host, err => {
  if (err) throw err;
  console.log(`ReLoop Express backend listening on http://${host}:${port}`);
});
server.requestTimeout = 30_000;
