const { body, query } = require('express-validator');
const { GROUP_STATUSES } = require('../models/Group');
const { LECTURE_DAYS, parseDate } = require('../helpers/groupDates');
const { bodyIsObject, onlyFields, atLeastOneField, requiredText, idField, idParam, isWholeNumber } = require('./common');

const CREATE_FIELDS = ['name', 'course', 'lecturer', 'startDate', 'lectureDays', 'capacity'];
const UPDATE_FIELDS = ['name', 'lecturer', 'startDate', 'lectureDays', 'capacity'];

const startDate = (chain) =>
  chain.custom((value) => parseDate(value) !== null).withMessage('startDate must be a valid date (YYYY-MM-DD)');

// Exactly 2 different lecture days
const lectureDays = (chain) =>
  chain
    .custom(
      (days) =>
        Array.isArray(days) && days.length === 2 && days[0] !== days[1] && days.every((d) => LECTURE_DAYS.includes(d))
    )
    .withMessage(`lectureDays must be 2 different days from: ${LECTURE_DAYS.join(', ')}`);

const capacity = (chain) =>
  chain.custom(isWholeNumber(1)).withMessage('capacity must be a whole number, 1 or more');

// Used by every route with /:id
const groupIdRules = [idParam('id', 'Invalid group id')];

// POST /api/groups
const createGroupRules = [
  bodyIsObject,
  onlyFields(CREATE_FIELDS),
  requiredText('name'),
  requiredText('lecturer'),
  startDate(body('startDate')),
  lectureDays(body('lectureDays')),
  capacity(body('capacity')),
  idField('course', 'course must be a valid id'),
];

// PATCH /api/groups/:id (only the fields that are sent are checked)
// "startDate must be a lecture day" needs the course (create) or the saved group (update),
// so that check stays in the controllers.
const updateGroupRules = [
  idParam('id', 'Invalid group id'),
  bodyIsObject,
  onlyFields(UPDATE_FIELDS),
  atLeastOneField,
  requiredText('name', { optional: true }),
  requiredText('lecturer', { optional: true }),
  startDate(body('startDate').optional()),
  lectureDays(body('lectureDays').optional()),
  capacity(body('capacity').optional()),
];

// GET /api/groups?course=&status=
const listGroupsRules = [
  query('course').optional().isString().withMessage('Invalid course id').bail().isMongoId().withMessage('Invalid course id'),
  query('status')
    .optional()
    .isString().withMessage(`status must be one of: ${GROUP_STATUSES.join(', ')}`)
    .bail()
    .isIn(GROUP_STATUSES).withMessage(`status must be one of: ${GROUP_STATUSES.join(', ')}`),
];

// POST /api/groups/:id/assign
const assignStudentsRules = [
  idParam('id', 'Invalid group id'),
  bodyIsObject,
  onlyFields(['enrollmentIds']),
  body('enrollmentIds').isArray({ min: 1 }).withMessage('enrollmentIds must be a non-empty list'),
  body('enrollmentIds.*')
    .isString().withMessage('enrollmentIds must be valid ids')
    .bail()
    .isMongoId().withMessage('enrollmentIds must be valid ids'),
  body('enrollmentIds')
    .custom((ids) => new Set(ids).size === ids.length)
    .withMessage('enrollmentIds has duplicates'),
];

module.exports = { groupIdRules, createGroupRules, updateGroupRules, listGroupsRules, assignStudentsRules };
