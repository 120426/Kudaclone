import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

app.use((_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  next();
});

app.get('/sw.js', (_req, res) => {
  res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
  res.setHeader('Service-Worker-Allowed', '/');
  res.sendFile(path.join(__dirname, 'sw.js'));
});

app.get(['/manifest.webmanifest', '/manifest.json'], (_req, res) => {
  res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
  res.sendFile(path.join(__dirname, 'manifest.webmanifest'));
});

// Serve static assets from root and public directories
app.use(express.static(__dirname, { etag: false, maxAge: 0 }));
app.use(express.static(path.join(__dirname, 'public'), { etag: false, maxAge: 0 }));

// Handle analytics beacon from bundled ~flock.js gracefully
app.post('/~api/analytics', (_req, res) => {
  res.status(204).end();
});

// Return 404 for missing asset files rather than HTML fallback
app.get('*', (req, res) => {
  if (/\.(?:js|mjs|css|map|json|webmanifest|png|jpe?g|gif|webp|svg|ico|woff2?|ttf)$/i.test(req.path)) {
    return res.status(404).end();
  }
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, HOST, () => {
  console.log(`Server listening on http://${HOST}:${PORT}`);
});
