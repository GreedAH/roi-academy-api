const mongoose = require('mongoose');

const GROUP_STATUSES = ['waiting', 'in_progress', 'completed'];
const LECTURE_DAYS = ['mon', 'tue', 'wed', 'thu', 'fri'];

const groupSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
    lecturer: { type: String, required: true, trim: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    durationMonths: { type: Number, required: true },
    lectureDays: { type: [{ type: String, enum: LECTURE_DAYS }], required: true },
    capacity: { type: Number, required: true, min: 1 },
    status: { type: String, enum: GROUP_STATUSES, default: 'waiting' },
    completedAt: { type: Date, default: null },
    deletedAt: { type: Date, default: null }, // soft delete
  },
  { timestamps: true }
);

groupSchema.index({ course: 1, status: 1 });

const Group = mongoose.model('Group', groupSchema);

module.exports = Group;
module.exports.GROUP_STATUSES = GROUP_STATUSES;
