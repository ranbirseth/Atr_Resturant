const mongoose = require('mongoose');

const salaryPaymentSchema = new mongoose.Schema({
    staff: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff', required: true },
    amount: { type: Number, required: true, min: 1 },
    date: { type: String, required: true },
    note: { type: String, default: '' },
}, { timestamps: true });

salaryPaymentSchema.index({ date: 1 });
salaryPaymentSchema.index({ staff: 1, date: -1 });

module.exports = mongoose.model('SalaryPayment', salaryPaymentSchema);
