const mongoose = require('mongoose');
const Enrollment = require('../models/Enrollment');
const { User } = require('../models/User');
const { ENROLLMENT_STATUSES } = Enrollment;

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;
const MAX_SEARCH_LENGTH = 100;

// An empty query value ("?course=") counts as not sent
const isSent = (value) => value !== undefined && value !== '';

// Reads a whole number of 1 or more from the query.
// Not sent -> fallback. Anything else (text, 0, -1, 1.5, a repeated param) -> null.
const parsePositiveInt = (value, fallback) => {
  if (!isSent(value)) return fallback;
  if (typeof value !== 'string' || !/^\d{1,6}$/.test(value)) return null;
  const number = Number(value);
  return number >= 1 ? number : null;
};

// "a.b(c" -> "a\.b\(c", so the search text is matched literally and can't break the regex
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Step 1 of the search: the ids of the users whose name or email matches the text.
// Every word must match, so "Arta Kras" finds Arta Krasniqi.
const findMatchingUserIds = async (search) => {
  const conditions = search.split(/\s+/).map((word) => {
    const pattern = new RegExp(escapeRegex(word), 'i');
    return { $or: [{ firstName: pattern }, { lastName: pattern }, { email: pattern }] };
  });
  const users = await User.find({ $and: conditions }).select('_id').lean();
  return users.map((user) => user._id);
};

// The flat shape the admin pages use, instead of raw populated documents
const toApplicant = (enrollment) => {
  const { user, course, group } = enrollment;
  return {
    id: enrollment._id.toString(),
    status: enrollment.status,
    createdAt: enrollment.createdAt,
    user: {
      name: user ? [user.firstName, user.lastName].filter(Boolean).join(' ') : '',
      email: user?.email ?? '',
      phone: user?.phoneNumber ?? '',
    },
    course: { title: course?.title ?? '' },
    group: group ? { name: group.name } : null,
  };
};

// GET /enrollments?course=&status=&q=&page=&limit=
// Oldest first, because seats are filled first come, first served.
const listEnrollments = async (req, res, next) => {
  try {
    const { course, status, q } = req.query;
    const filter = {};

    if (isSent(course)) {
      if (typeof course !== 'string' || !mongoose.isValidObjectId(course)) {
        return res.status(400).json({ message: 'course must be a valid id' });
      }
      filter.course = course;
    }

    if (isSent(status)) {
      if (!ENROLLMENT_STATUSES.includes(status)) {
        return res.status(400).json({ message: `status must be one of: ${ENROLLMENT_STATUSES.join(', ')}` });
      }
      filter.status = status;
    }

    const page = parsePositiveInt(req.query.page, 1);
    if (page === null) return res.status(400).json({ message: 'page must be a whole number, 1 or more' });

    const requestedLimit = parsePositiveInt(req.query.limit, DEFAULT_LIMIT);
    if (requestedLimit === null) return res.status(400).json({ message: 'limit must be a whole number, 1 or more' });
    const limit = Math.min(requestedLimit, MAX_LIMIT);

    if (q !== undefined && typeof q !== 'string') return res.status(400).json({ message: 'q must be text' });
    const search = (q ?? '').trim();
    if (search.length > MAX_SEARCH_LENGTH) {
      return res.status(400).json({ message: `q can be at most ${MAX_SEARCH_LENGTH} characters` });
    }

    if (search) {
      const userIds = await findMatchingUserIds(search);
      if (!userIds.length) return res.status(200).json({ items: [], page, limit, total: 0 });
      // Step 2 of the search: only the enrollments of those users
      filter.user = mongoose.trusted({ $in: userIds });
    }

    const [total, enrollments] = await Promise.all([
      Enrollment.countDocuments({ ...filter }),
      Enrollment.find({ ...filter })
        .sort({ createdAt: 1, _id: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('user', 'firstName lastName email phoneNumber')
        .populate('course', 'title')
        .populate('group', 'name')
        .lean(),
    ]);

    res.status(200).json({ items: enrollments.map(toApplicant), page, limit, total });
  } catch (err) {
    next(err);
  }
};

// Moves one student from one status to another in a single query.
// The status in the filter makes sure nobody else changed the student in the meantime.
const changeStatus = async (req, res, next, { from, update, conflictMessage }) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return res.status(400).json({ message: 'Invalid enrollment id' });

    const enrollment = await Enrollment.findOneAndUpdate({ _id: id, status: from }, { $set: update }, { returnDocument: 'after' });
    if (enrollment) return res.status(200).json(enrollment);

    // Not updated: it does not exist, or it is in another status
    const exists = await Enrollment.exists({ _id: id });
    if (!exists) return res.status(404).json({ message: 'Enrollment not found' });
    res.status(409).json({ message: conflictMessage });
  } catch (err) {
    next(err);
  }
};

// waiting -> applied, removed from the group
const unassign = (req, res, next) =>
  changeStatus(req, res, next, {
    from: 'waiting',
    update: { status: 'applied', group: null },
    conflictMessage: 'Only a waiting student can be removed from a group',
  });

// in_progress -> dropped. The attendance document stays.
const drop = (req, res, next) =>
  changeStatus(req, res, next, {
    from: 'in_progress',
    update: { status: 'dropped' },
    conflictMessage: 'Only a student in progress can be dropped',
  });

// applied -> rejected. One conditional update, so reject and assign can't race:
// whichever runs first wins, and the other one finds nothing to update.
const reject = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return res.status(400).json({ message: 'Invalid enrollment id' });

    const enrollment = await Enrollment.findOneAndUpdate(
      { _id: id, status: 'applied' },
      { $set: { status: 'rejected' } },
      { returnDocument: 'after' }
    );
    // null: already rejected, already in a group, or it does not exist
    if (!enrollment) {
      return res.status(409).json({ message: 'Only an applied student can be rejected. They may already be rejected or in a group.' });
    }

    res.status(200).json(enrollment);
  } catch (err) {
    next(err);
  }
};

module.exports = { listEnrollments, unassign, drop, reject };
