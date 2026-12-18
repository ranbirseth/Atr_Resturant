const mongoose = require('mongoose');

const staffSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    workType: { type: String, trim: true, default: '' },
    perDaySalary: { type: Number, default: 0, min: 0 },
    isActive: { type: Boolean, default: true },
}, { timestamps: true });

module.exports = mongoose.model('Staff', staffSchema);
