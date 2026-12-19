const { body } = require('express-validator');
const { COURSE_STATUSES } = require('../models/Course');
const { bodyIsObject, onlyFields, atLeastOneField, requiredText, idParam, isWholeNumber } = require('./common');

const FIELDS = ['title', 'description', 'durationMonths', 'status'];

const durationMonths = (chain) =>
  chain.custom(isWholeNumber(1, 12)).withMessage('durationMonths must be a whole number from 1 to 12');

// isString first: isIn alone would accept a list like ['draft'], because it checks every item
const status = (chain) =>
  chain
    .isString().withMessage(`status must be one of: ${COURSE_STATUSES.join(', ')}`)
    .bail()
    .isIn(COURSE_STATUSES).withMessage(`status must be one of: ${COURSE_STATUSES.join(', ')}`);

// GET /api/courses/:id
const courseIdRules = [idParam('id', 'Invalid course id')];

// POST /api/courses
const createCourseRules = [
  bodyIsObject,
  onlyFields(FIELDS),
  requiredText('title'),
  requiredText('description'),
  durationMonths(body('durationMonths')),
  status(body('status').optional()),
];

// PATCH /api/courses/:id (only the fields that are sent are checked)
const updateCourseRules = [
  idParam('id', 'Invalid course id'),
  bodyIsObject,
  onlyFields(FIELDS),
  atLeastOneField,
  requiredText('title', { optional: true }),
  requiredText('description', { optional: true }),
  durationMonths(body('durationMonths').optional()),
  status(body('status').optional()),
];

module.exports = { courseIdRules, createCourseRules, updateCourseRules };
