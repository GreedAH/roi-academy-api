const crypto = require('node:crypto');
const { httpError } = require('./auth');

// Only developers can create admins: the x-admin-secret header must match ADMIN_CREATION_SECRET.
// This runs before the body is validated, so a wrong secret always gets 403, whatever the body is.
const requireAdminSecret = (req, res, next) => {
  const given = Buffer.from(String(req.get('x-admin-secret') ?? ''));
  const expected = Buffer.from(process.env.ADMIN_CREATION_SECRET ?? '');
  if (!expected.length || given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) {
    throw httpError(403, 'Forbidden');
  }
  next();
};

module.exports = requireAdminSecret;
