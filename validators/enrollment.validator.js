const { query } = require('express-validator');
const { ENROLLMENT_STATUSES } = require('../models/Enrollment');
const { idParam } = require('./common');

const MAX_SEARCH_LENGTH = 100;

// An empty value ("?course=") counts as not sent
const sent = { values: 'falsy' };

const isPositiveInt = (value) => typeof value === 'string' && /^\d{1,6}$/.test(value) && Number(value) >= 1;

// GET /api/enrollments?course=&status=&q=&page=&limit=
// limit is capped at 100 in the controller
const listEnrollmentsRules = [
  query('course').optional(sent).isString().withMessage('course must be a valid id').bail().isMongoId().withMessage('course must be a valid id'),
  query('status')
    .optional(sent)
    .isString().withMessage(`status must be one of: ${ENROLLMENT_STATUSES.join(', ')}`)
    .bail()
    .isIn(ENROLLMENT_STATUSES).withMessage(`status must be one of: ${ENROLLMENT_STATUSES.join(', ')}`),
  query('page').optional(sent).custom(isPositiveInt).withMessage('page must be a whole number, 1 or more'),
  query('limit').optional(sent).custom(isPositiveInt).withMessage('limit must be a whole number, 1 or more'),
  query('q')
    .optional()
    .isString().withMessage('q must be text')
    .bail()
    .custom((value) => value.trim().length <= MAX_SEARCH_LENGTH)
    .withMessage(`q can be at most ${MAX_SEARCH_LENGTH} characters`),
];

// POST /api/enrollments/:id/unassign, /drop and /reject
const enrollmentIdRules = [idParam('id', 'Invalid enrollment id')];

module.exports = { listEnrollmentsRules, enrollmentIdRules };
