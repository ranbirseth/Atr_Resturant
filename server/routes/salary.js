const express = require('express');
const mongoose = require('mongoose');
const SalaryPayment = require('../models/SalaryPayment');
const Staff = require('../models/Staff');
const requireAdminCode = require('../middleware/requireAdminCode');
const { isDateKey, toDateKey } = require('../utils/date');

const router = express.Router();
const skipAttendanceAuth = process.env.ATTENDANCE_AUTH_DISABLED === 'true';
if (skipAttendanceAuth) {
    console.warn('[SALARY] AUTH DISABLED - local testing only. Set ATTENDANCE_AUTH_DISABLED=false before deploying.');
}
router.use(skipAttendanceAuth ? (req, res, next) => next() : requireAdminCode);

function validId(id) {
    return mongoose.isValidObjectId(id);
}

function paymentFilter(query) {
    const { date, from, to, staffId } = query;
    if (
        (date !== undefined && !isDateKey(date)) ||
        (from !== undefined && !isDateKey(from)) ||
        (to !== undefined && !isDateKey(to))
    ) {
        return { error: 'date, from, and to must use YYYY-MM-DD format' };
    }
    if (from && to && from > to) {
        return { error: 'from must be on or before to' };
    }
    if (staffId !== undefined && !validId(staffId)) {
        return { error: 'Invalid staffId' };
    }

    const filter = {};
    if (staffId) {
        filter.staff = staffId;
    }

    const dateFilters = [];
    if (date) {
        dateFilters.push({ date });
    }
    if (from || to) {
        const range = {};
        if (from) range.$gte = from;
        if (to) range.$lte = to;
        dateFilters.push({ date: range });
    }
    if (dateFilters.length === 1) {
        Object.assign(filter, dateFilters[0]);
    } else if (dateFilters.length > 1) {
        filter.$and = dateFilters;
    }

    return { filter };
}

router.get('/payments/total', async (req, res) => {
    const date = req.query.date === undefined ? toDateKey() : req.query.date;
    if (!isDateKey(date)) {
        return res.status(400).json({ message: 'Date must use YYYY-MM-DD format' });
    }

    try {
        const [result] = await SalaryPayment.aggregate([
            { $match: { date } },
            {
                $group: {
                    _id: '$date',
                    total: { $sum: '$amount' },
                    count: { $sum: 1 },
                },
            },
        ]);
        return res.json({
            date,
            total: result ? result.total : 0,
            count: result ? result.count : 0,
        });
    } catch (err) {
        return res.status(500).json({ message: err.message });
    }
});

router.get('/payments', async (req, res) => {
    const { filter, error } = paymentFilter(req.query);
    if (error) {
        return res.status(400).json({ message: error });
    }

    try {
        const payments = await SalaryPayment.find(filter)
            .populate('staff', 'name phone workType perDaySalary')
            .sort({ date: -1, createdAt: -1 })
            .lean();
        return res.json(payments);
    } catch (err) {
        return res.status(500).json({ message: err.message });
    }
});

router.post('/payments', async (req, res) => {
    const body = req.body || {};
    const { staffId, amount, note = '' } = body;
    const date = body.date === undefined ? toDateKey() : body.date;

    if (!validId(staffId)) {
        return res.status(400).json({ message: 'A valid staffId is required' });
    }
    if (typeof amount !== 'number' || !Number.isFinite(amount) || amount < 1) {
        return res.status(400).json({ message: 'Amount must be a number greater than or equal to 1' });
    }
    if (!isDateKey(date)) {
        return res.status(400).json({ message: 'Date must use YYYY-MM-DD format' });
    }
    if (typeof note !== 'string') {
        return res.status(400).json({ message: 'Note must be a string' });
    }

    try {
        const staff = await Staff.findById(staffId).select(
            '_id name phone workType perDaySalary',
        );
        if (!staff) {
            return res.status(404).json({ message: 'Staff member not found' });
        }

        const payment = await SalaryPayment.create({
            staff: staff._id,
            amount,
            date,
            note: note.trim(),
        });
        await payment.populate('staff', 'name phone workType perDaySalary');
        return res.status(201).json(payment);
    } catch (err) {
        return res.status(400).json({ message: err.message });
    }
});

router.delete('/payments/:id', async (req, res) => {
    if (!validId(req.params.id)) {
        return res.status(400).json({ message: 'Invalid payment id' });
    }
    try {
        const payment = await SalaryPayment.findByIdAndDelete(req.params.id);
        if (!payment) {
            return res.status(404).json({ message: 'Salary payment not found' });
        }
        return res.json({ ok: true });
    } catch (err) {
        return res.status(500).json({ message: err.message });
    }
});

module.exports = router;
