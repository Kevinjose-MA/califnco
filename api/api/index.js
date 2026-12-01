// Vercel serverless entry point. vercel.json rewrites every request to this
// function; Express then routes it by its original path (/api/...).
//
// The app is loaded inside try/catch so that if something breaks at startup
// (a missing module, a bad setting), the response says what failed instead of
// Vercel's generic FUNCTION_INVOCATION_FAILED page. Only the error's first line
// is returned; it never contains environment variable values.
let app;
let loadError;
try {
  app = require('../src/app');
} catch (err) {
  loadError = err;
  console.error('[api] failed to load app:', err);
}

module.exports = (req, res) => {
  if (loadError) {
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ ok: false, error: 'API failed to start', detail: String(loadError.message).split('\n')[0], node: process.version }));
    return;
  }
  try {
    return app(req, res);
  } catch (err) {
    console.error('[api] handler crashed:', err);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ ok: false, error: 'Handler crashed', detail: String(err.message).split('\n')[0] }));
  }
};
