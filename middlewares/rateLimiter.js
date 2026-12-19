const rateLimit = require('express-rate-limit');
const jwt = require('jsonwebtoken');

// Only admins ever get a token. A valid one means an admin working in the panel,
// where every click is a request, so the limit for anonymous visitors doesn't apply.
const isLoggedIn = (req) => {
  const [scheme, token] = (req.get('authorization') ?? '').split(' ');
  if (scheme !== 'Bearer' || !token) return false;
  try {
    jwt.verify(token, process.env.JWT_SECRET);
    return true;
  } catch {
    return false;
  }
};

module.exports = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: isLoggedIn,
  message: { message: 'Too many requests, please try again later.' },
});
