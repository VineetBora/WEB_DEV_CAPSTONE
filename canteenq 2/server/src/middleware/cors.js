// Tiny CORS helper. It does nothing unless CLIENT_ORIGIN is set, because in development the
// Vite dev server proxies /api to this server and no CORS is needed.
export function cors(req, res, next) {
  const origin = process.env.CLIENT_ORIGIN;
  if (!origin) return next();

  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
}
