const StockExpense = require('../models/StockExpense');

function isValidDateKey(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return false;
    }

    const parsed = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function requireDateKey(value, res) {
    if (!isValidDateKey(value)) {
        res.status(400).json({ message: 'date must be a valid YYYY-MM-DD date' });
        return false;
    }
    return true;
}

const addExpense = async (req, res) => {
    const body = req.body || {};
    if (typeof body.amount !== 'number' || !Number.isFinite(body.amount) || body.amount < 0) {
        return res.status(400).json({ message: 'amount must be a number greater than or equal to 0' });
    }
    if (!requireDateKey(body.date, res)) {
        return;
    }
    if (body.enteredBy !== undefined && typeof body.enteredBy !== 'string') {
        return res.status(400).json({ message: 'enteredBy must be a string' });
    }

    try {
        const expense = await StockExpense.create({
            amount: body.amount,
            date: body.date,
            enteredBy: body.enteredBy,
        });
        return res.status(201).json(expense);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

const getDailySummary = async (req, res) => {
    const date = req.query && req.query.date;
    if (!requireDateKey(date, res)) {
        return;
    }

    try {
        const [summary] = await StockExpense.aggregate([
            { $match: { date: date } },
            {
                $group: {
                    _id: null,
                    totalAmount: { $sum: '$amount' },
                    count: { $sum: 1 },
                },
            },
        ]);
        return res.json({
            date: date,
            totalAmount: summary ? summary.totalAmount : 0,
            count: summary ? summary.count : 0,
        });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

const getExpenses = async (req, res) => {
    const date = req.query && req.query.date;
    if (!requireDateKey(date, res)) {
        return;
    }

    try {
        const expenses = await StockExpense.find({ date: date }).sort({ createdAt: -1, _id: -1 });
        return res.json(expenses);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

module.exports = { addExpense, getDailySummary, getExpenses };
