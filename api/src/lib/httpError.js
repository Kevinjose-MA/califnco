// Throw `httpError(400, 'message')` anywhere in a route; the error handler in
// app.js turns it into { error: 'message' } with that status code.
function httpError(status, message, extra = {}) {
  const err = new Error(message);
  err.status = status;
  Object.assign(err, extra);
  return err;
}

module.exports = { httpError };
