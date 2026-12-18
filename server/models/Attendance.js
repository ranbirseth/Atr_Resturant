const mongoose = require('mongoose');

const attendanceSchema = new mongoose.Schema({
    staff: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff', required: true },
    date: { type: String, required: true },
    status: {
        type: String,
        enum: ['present', 'absent', 'half-day', 'leave', 'late'],
        default: 'present',
    },
    lateMinutes: { type: Number, default: 0, min: 0 },
    lateTime: { type: String, default: '' },
    note: { type: String, default: '' },
}, { timestamps: true });

attendanceSchema.index({ staff: 1, date: 1 }, { unique: true });

module.exports = mongoose.model('Attendance', attendanceSchema);
