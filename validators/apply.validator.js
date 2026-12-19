const { body } = require('express-validator');
const { bodyIsObject, onlyFields, requiredText, idField } = require('./common');

const FIELDS = ['courseId', 'firstName', 'lastName', 'email', 'phoneNumber', 'consent', 'website'];
const MAX = { firstName: 50, lastName: 50, email: 254, phoneNumber: 30 };

// POST /api/apply
const applyRules = [
  bodyIsObject,
  onlyFields(FIELDS),
  requiredText('courseId'),
  requiredText('firstName'),
  requiredText('lastName'),
  requiredText('email'),
  requiredText('phoneNumber'),
  ...Object.entries(MAX).map(([field, max]) =>
    body(field).isLength({ max }).withMessage(`${field} must be at most ${max} characters`)
  ),
  idField('courseId', 'Invalid course id'),
  body('email').isEmail().withMessage('email must be a valid email address'),
  body('consent').custom((value) => value === true).withMessage('consent must be true'),
  // Honeypot field: real people leave it empty
  body('website').optional().isString().withMessage('website must be a string'),
];

module.exports = { applyRules };
