const mongoose = require('mongoose');

const ENROLLMENT_STATUSES = ['applied', 'waiting', 'in_progress', 'completed', 'rejected', 'dropped'];
// A student can have only one enrollment per course while it is in one of these statuses
const OPEN_STATUSES = ['applied', 'waiting', 'in_progress'];

const enrollmentSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
    group: { type: mongoose.Schema.Types.ObjectId, ref: 'Group', default: null },
    status: { type: String, enum: ENROLLMENT_STATUSES, default: 'applied' },
  },
  { timestamps: true }
);

enrollmentSchema.index({ group: 1 });
enrollmentSchema.index({ course: 1, status: 1 });
// Applicants list: filter by course and status, sorted oldest first
enrollmentSchema.index({ course: 1, status: 1, createdAt: 1 });
// No two open applications for the same student and course.
// After "completed" (or rejected / dropped) the student can apply again.
enrollmentSchema.index(
  { user: 1, course: 1 },
  { unique: true, partialFilterExpression: { status: { $in: OPEN_STATUSES } } }
);

const Enrollment = mongoose.model('Enrollment', enrollmentSchema);

module.exports = Enrollment;
module.exports.ENROLLMENT_STATUSES = ENROLLMENT_STATUSES;
module.exports.OPEN_STATUSES = OPEN_STATUSES;
