const { body } = require('express-validator');
const { isNonEmptyString } = require('./common');

// POST /api/auth/login
// The password is only checked, never trimmed or changed
const loginRules = [
  body(['email', 'password']).custom(isNonEmptyString).withMessage('Email and password are required'),
];

// POST /api/auth/admins
const createAdminRules = [
  body(['firstName', 'lastName', 'email', 'password'])
    .custom(isNonEmptyString)
    .withMessage('firstName, lastName, email and password are required'),
  body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
];

module.exports = { loginRules, createAdminRules };
