const mongoose = require('mongoose');

const stockExpenseSchema = new mongoose.Schema({
    amount: {
        type: Number,
        required: true,
        min: [0, 'amount must be greater than or equal to 0'],
    },
    date: {
        type: String,
        required: true,
        match: [/^\d{4}-\d{2}-\d{2}$/, 'date must use YYYY-MM-DD format'],
    },
    enteredBy: {
        type: String,
        trim: true,
        default: undefined,
    },
    createdAt: {
        type: Date,
        default: Date.now,
    },
});

stockExpenseSchema.index({ date: 1 });

module.exports = mongoose.model('StockExpense', stockExpenseSchema);
