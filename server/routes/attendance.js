const express = require('express');
const mongoose = require('mongoose');
const Attendance = require('../models/Attendance');
const Staff = require('../models/Staff');
const requireAdminCode = require('../middleware/requireAdminCode');
const { isDateKey, toDateKey } = require('../utils/date');

const router = express.Router();
const VALID_STATUSES = new Set(['present', 'absent', 'half-day', 'leave', 'late']);

// TEMP-LOCAL-TEST: this attendance-only bypass must be false before deployment.
const skipAttendanceAuth = process.env.ATTENDANCE_AUTH_DISABLED === 'true';
if (skipAttendanceAuth) {
    console.warn('[ATTENDANCE] AUTH DISABLED - local testing only. Set ATTENDANCE_AUTH_DISABLED=false before deploying.');
}
router.use(skipAttendanceAuth ? (req, res, next) => next() : requireAdminCode);

function dateParam(value, fallbackToToday = false) {
    const date = value || (fallbackToToday ? toDateKey() : '');
    return isDateKey(date) ? date : null;
}

function validId(id) {
    return mongoose.isValidObjectId(id);
}

function validateStaffFields(body, partial = false) {
    const value = {};
    if (!partial || Object.prototype.hasOwnProperty.call(body, 'name')) {
        if (typeof body.name !== 'string' || !body.name.trim()) {
            return { error: 'Name is required' };
        }
        value.name = body.name.trim();
    }
    if (!partial || Object.prototype.hasOwnProperty.call(body, 'phone')) {
        if (typeof body.phone !== 'string' || !body.phone.trim()) {
            return { error: 'Phone is required' };
        }
        value.phone = body.phone.trim();
    }
    if (Object.prototype.hasOwnProperty.call(body, 'workType')) {
        if (typeof body.workType !== 'string') {
            return { error: 'Work type must be a string' };
        }
        value.workType = body.workType.trim();
    }
    if (Object.prototype.hasOwnProperty.call(body, 'perDaySalary')) {
        if (
            typeof body.perDaySalary !== 'number' ||
            !Number.isFinite(body.perDaySalary) ||
            body.perDaySalary < 0
        ) {
            return { error: 'Per-day salary must be a number greater than or equal to zero' };
        }
        value.perDaySalary = body.perDaySalary;
    }
    return { value };
}

function validateAttendanceEntry(entry) {
    if (!entry || typeof entry !== 'object' || !validId(entry.staffId)) {
        return 'A valid staffId is required for every attendance entry';
    }
    if (!VALID_STATUSES.has(entry.status)) {
        return 'Status must be present, absent, half-day, leave, or late';
    }
    if (entry.note !== undefined && typeof entry.note !== 'string') {
        return 'Note must be a string';
    }
    if (
        entry.lateMinutes !== undefined &&
        (!Number.isSafeInteger(entry.lateMinutes) || entry.lateMinutes < 0)
    ) {
        return 'Late minutes must be a non-negative integer';
    }
    if (entry.lateTime !== undefined && typeof entry.lateTime !== 'string') {
        return 'Late time must be a string';
    }
    return null;
}

router.post('/staff', async (req, res) => {
    const { value, error } = validateStaffFields(req.body || {});
    if (error) {
        return res.status(400).json({ message: error });
    }
    try {
        const staff = await Staff.create(value);
        return res.status(201).json(staff);
    } catch (err) {
        return res.status(500).json({ message: err.message });
    }
});

router.get('/staff', async (req, res) => {
    try {
        const staff = await Staff.find({ isActive: true }).sort({ name: 1 });
        return res.json(staff);
    } catch (err) {
        return res.status(500).json({ message: err.message });
    }
});

router.get('/staff/:staffId/history', async (req, res) => {
    const { staffId } = req.params;
    if (!validId(staffId)) {
        return res.status(400).json({ message: 'Invalid staff id' });
    }

    const { from, to } = req.query;
    if (
        (from !== undefined && !isDateKey(from)) ||
        (to !== undefined && !isDateKey(to))
    ) {
        return res.status(400).json({ message: 'from and to must use YYYY-MM-DD format' });
    }
    if (from && to && from > to) {
        return res.status(400).json({ message: 'from must be on or before to' });
    }

    let limit = 100;
    if (req.query.limit !== undefined) {
        if (typeof req.query.limit !== 'string' || !/^\d+$/.test(req.query.limit)) {
            return res.status(400).json({ message: 'limit must be a positive integer' });
        }
        const requestedLimit = Number(req.query.limit);
        if (!Number.isSafeInteger(requestedLimit) || requestedLimit < 1) {
            return res.status(400).json({ message: 'limit must be a positive integer' });
        }
        limit = Math.min(requestedLimit, 500);
    }

    let offset = 0;
    if (req.query.offset !== undefined) {
        if (typeof req.query.offset !== 'string' || !/^\d+$/.test(req.query.offset)) {
            return res.status(400).json({ message: 'offset must be a non-negative integer' });
        }
        offset = Number(req.query.offset);
        if (!Number.isSafeInteger(offset)) {
            return res.status(400).json({ message: 'offset must be a non-negative integer' });
        }
    }

    try {
        const staff = await Staff.findById(staffId).select(
            '_id name phone workType perDaySalary',
        );
        if (!staff) {
            return res.status(404).json({ message: 'Staff member not found' });
        }

        const filter = { staff: staff._id };
        if (from || to) {
            filter.date = {};
            if (from) filter.date.$gte = from;
            if (to) filter.date.$lte = to;
        }

        const [records, summaryRows] = await Promise.all([
            Attendance.find(filter)
                .select('_id date status note lateMinutes lateTime')
                .sort({ date: -1 })
                .skip(offset)
                .limit(limit)
                .lean(),
            Attendance.aggregate([
                { $match: filter },
                {
                    $group: {
                        _id: null,
                        total: { $sum: 1 },
                        present: { $sum: { $cond: [{ $eq: ['$status', 'present'] }, 1, 0] } },
                        absent: { $sum: { $cond: [{ $eq: ['$status', 'absent'] }, 1, 0] } },
                        halfDay: { $sum: { $cond: [{ $eq: ['$status', 'half-day'] }, 1, 0] } },
                        leave: { $sum: { $cond: [{ $eq: ['$status', 'leave'] }, 1, 0] } },
                        late: { $sum: { $cond: [{ $eq: ['$status', 'late'] }, 1, 0] } },
                        firstDate: { $min: '$date' },
                        lastDate: { $max: '$date' },
                    },
                },
            ]),
        ]);
        const summary = summaryRows[0] || {
            total: 0,
            present: 0,
            absent: 0,
            halfDay: 0,
            leave: 0,
            late: 0,
            firstDate: null,
            lastDate: null,
        };
        delete summary._id;

        return res.json({
            staff,
            summary,
            records,
            pagination: { limit, offset, count: summary.total },
        });
    } catch (err) {
        return res.status(500).json({ message: err.message });
    }
});

router.put('/staff/:id', async (req, res) => {
    if (!validId(req.params.id)) {
        return res.status(400).json({ message: 'Invalid staff id' });
    }
    const { value, error } = validateStaffFields(req.body || {}, true);
    if (error || Object.keys(value || {}).length === 0) {
        return res.status(400).json({ message: error || 'At least one staff field is required' });
    }
    try {
        const staff = await Staff.findByIdAndUpdate(
            req.params.id,
            { $set: value },
            { new: true, runValidators: true },
        );
        if (!staff) {
            return res.status(404).json({ message: 'Staff member not found' });
        }
        return res.json(staff);
    } catch (err) {
        return res.status(400).json({ message: err.message });
    }
});

router.delete('/staff/:id', async (req, res) => {
    if (!validId(req.params.id)) {
        return res.status(400).json({ message: 'Invalid staff id' });
    }
    try {
        const staff = await Staff.findByIdAndUpdate(
            req.params.id,
            { $set: { isActive: false } },
            { new: true },
        );
        if (!staff) {
            return res.status(404).json({ message: 'Staff member not found' });
        }
        return res.json({ message: 'Staff member deactivated', staff });
    } catch (err) {
        return res.status(500).json({ message: err.message });
    }
});

router.get('/', async (req, res) => {
    const date = dateParam(req.query.date, true);
    if (!date) {
        return res.status(400).json({ message: 'Date must use YYYY-MM-DD format' });
    }
    try {
        const staff = await Staff.find({ isActive: true }).sort({ name: 1 });
        const records = await Attendance.find({
            date,
            staff: { $in: staff.map((member) => member._id) },
        });
        const recordsByStaff = new Map(records.map((record) => [String(record.staff), record]));
        return res.json({
            date,
            items: staff.map((member) => ({
                staff: member,
                attendance: recordsByStaff.get(String(member._id)) || null,
            })),
        });
    } catch (err) {
        return res.status(500).json({ message: err.message });
    }
});

router.post('/', async (req, res) => {
    const {
        staffId,
        status,
        note = '',
        lateMinutes = 0,
        lateTime = '',
    } = req.body || {};
    const date = dateParam(req.body && req.body.date, true);
    const validationError = validateAttendanceEntry({
        staffId,
        status,
        note,
        lateMinutes,
        lateTime,
    });
    if (!date) {
        return res.status(400).json({ message: 'Date must use YYYY-MM-DD format' });
    }
    if (validationError) {
        return res.status(400).json({ message: validationError });
    }
    try {
        const staff = await Staff.findOne({ _id: staffId, isActive: true });
        if (!staff) {
            return res.status(404).json({ message: 'Active staff member not found' });
        }
        const attendance = await Attendance.findOneAndUpdate(
            { staff: staffId, date },
            {
                $set: {
                    status,
                    note,
                    lateMinutes: status === 'late' ? lateMinutes : 0,
                    lateTime: status === 'late' ? lateTime : '',
                },
            },
            { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
        );
        return res.json(attendance);
    } catch (err) {
        return res.status(500).json({ message: err.message });
    }
});

router.post('/bulk', async (req, res) => {
    const { entries } = req.body || {};
    const date = dateParam(req.body && req.body.date);
    if (!date) {
        return res.status(400).json({ message: 'Date must use YYYY-MM-DD format' });
    }
    if (!Array.isArray(entries)) {
        return res.status(400).json({ message: 'Entries must be an array' });
    }
    for (const entry of entries) {
        const validationError = validateAttendanceEntry(entry);
        if (validationError) {
            return res.status(400).json({ message: validationError });
        }
    }

    const staffIds = entries.map((entry) => String(entry.staffId));
    if (new Set(staffIds).size !== staffIds.length) {
        return res.status(400).json({ message: 'Each staff member may appear only once per request' });
    }

    try {
        const activeStaff = await Staff.find({
            _id: { $in: staffIds },
            isActive: true,
        }).select('_id');
        if (activeStaff.length !== staffIds.length) {
            return res.status(404).json({ message: 'One or more active staff members were not found' });
        }
        if (entries.length === 0) {
            return res.json({ date, upsertedCount: 0, modifiedCount: 0 });
        }

        const result = await Attendance.bulkWrite(entries.map((entry) => ({
            updateOne: {
                filter: { staff: entry.staffId, date },
                update: {
                    $set: {
                        status: entry.status,
                        note: entry.note || '',
                        lateMinutes: entry.status === 'late' ? entry.lateMinutes || 0 : 0,
                        lateTime: entry.status === 'late' ? entry.lateTime || '' : '',
                    },
                },
                upsert: true,
            },
        })), { ordered: true });

        return res.json({
            date,
            upsertedCount: result.upsertedCount,
            modifiedCount: result.modifiedCount,
        });
    } catch (err) {
        return res.status(500).json({ message: err.message });
    }
});

router.get('/summary', async (req, res) => {
    const { from, to } = req.query;
    if ((from && !isDateKey(from)) || (to && !isDateKey(to))) {
        return res.status(400).json({ message: 'from and to must use YYYY-MM-DD format' });
    }
    if (from && to && from > to) {
        return res.status(400).json({ message: 'from must be on or before to' });
    }
    const filter = {};
    if (from || to) {
        filter.date = {};
        if (from) filter.date.$gte = from;
        if (to) filter.date.$lte = to;
    }
    try {
        const records = await Attendance.find(filter)
            .populate('staff', 'name phone workType perDaySalary')
            .sort({ date: -1, createdAt: -1 });
        return res.json(records);
    } catch (err) {
        return res.status(500).json({ message: err.message });
    }
});

module.exports = router;
