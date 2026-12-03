const jwt = require('jsonwebtoken');
const { User } = require('../models/User');

const httpError = (status, message) => Object.assign(new Error(message), { status });

// Reads the JWT from the `Authorization: Bearer <token>` header and loads the user, so a deleted user loses access immediately.
const authenticate = async (req, res, next) => {
  const [scheme, token] = (req.get('authorization') ?? '').split(' ');
  if (scheme !== 'Bearer' || !token) throw httpError(401, 'Not authenticated');

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    throw httpError(401, 'Invalid or expired token');
  }

  const user = await User.findById(payload.sub);
  if (!user) throw httpError(401, 'Not authenticated');

  req.user = user;
  next();
};

// Use after authenticate: authorize(ROLES.ADMIN)
const authorize = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) throw httpError(403, 'Forbidden');
  next();
};

module.exports = { authenticate, authorize, httpError };
