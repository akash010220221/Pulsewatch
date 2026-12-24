export function notFound(req, res) {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.path}` });
}

// Express recognises error handlers by their four arguments.
export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  const status = err.status || 500;
  if (status >= 500) {
    console.error(err);
    return res.status(status).json({ error: 'Internal server error' });
  }
  // JSON leaves out `fields` when it is undefined.
  res.status(status).json({ error: err.message, fields: err.fields });
}
