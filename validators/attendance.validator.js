const { body, param } = require('express-validator');
const { parseDate } = require('../helpers/groupDates');
const { isObject, bodyIsObject, onlyFields, idParam } = require('./common');

const isPresence = (value) => value === true || value === false || value === null;
const dateMessage = 'date must be a valid date (YYYY-MM-DD)';
const presenceMessage = 'presence must be true, false or null';

// PATCH /api/attendance/:enrollmentId  { date, presence }
const markOneRules = [
  idParam('enrollmentId', 'Invalid enrollment id'),
  bodyIsObject,
  onlyFields(['date', 'presence']),
  body('date').custom((value) => parseDate(value) !== null).withMessage(dateMessage),
  body('presence').custom(isPresence).withMessage(presenceMessage),
];

// PUT /api/groups/:id/attendance/:date  [{ enrollmentId, presence }]
const markDayRules = [
  idParam('id', 'Invalid group id'),
  param('date').custom((value) => parseDate(value) !== null).withMessage(dateMessage),
  body().isArray({ min: 1 }).withMessage('Body must be a non-empty list'),
  body('*')
    .custom((item) => isObject(item) && Object.keys(item).every((key) => ['enrollmentId', 'presence'].includes(key)))
    .withMessage('Each item must have only enrollmentId and presence'),
  body('*.enrollmentId')
    .isString().withMessage('enrollmentId must be a valid id')
    .bail()
    .isMongoId().withMessage('enrollmentId must be a valid id'),
  body('*.presence').custom(isPresence).withMessage(presenceMessage),
  body()
    .custom((items) => new Set(items.map((item) => item.enrollmentId)).size === items.length)
    .withMessage('enrollmentId appears more than once'),
];

module.exports = { markOneRules, markDayRules };
