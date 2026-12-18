'use strict';

// Attendance API integration tests use and drop only this dedicated test DB.
process.env.NODE_ENV = 'test';
process.env.MONGO_URI =
    process.env.ATTENDANCE_TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/gola_attendance_test';
process.env.ADMIN_SECRET_CODE = 'attendance-test-admin-code';
process.env.ATTENDANCE_AUTH_DISABLED = 'false';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const app = require('../server');
const Staff = require('../models/Staff');
const Attendance = require('../models/Attendance');
const { toDateKey } = require('../utils/date');

let server;
let base;

async function waitForConnection() {
    if (mongoose.connection.readyState === 1) return;
    await new Promise((resolve, reject) => {
        mongoose.connection.once('open', resolve);
        mongoose.connection.once('error', reject);
    });
}

async function api(method, path, body, adminCode = process.env.ADMIN_SECRET_CODE) {
    const headers = {};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (adminCode) headers['X-Admin-Code'] = adminCode;
    const response = await fetch(`${base}${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    return {
        status: response.status,
        data: text ? JSON.parse(text) : null,
    };
}

before(async () => {
    await waitForConnection();
    const databaseName = mongoose.connection.db.databaseName;
    if (!/gola_attendance_test$/.test(databaseName)) {
        throw new Error(`Refusing to run attendance tests against non-test database "${databaseName}"`);
    }
    await mongoose.connection.dropDatabase();
    await Promise.all([Staff.syncIndexes(), Attendance.syncIndexes()]);
    await new Promise((resolve) => {
        server = app.listen(0, resolve);
    });
    base = `http://127.0.0.1:${server.address().port}/api/attendance`;
});

after(async () => {
    if (mongoose.connection.readyState === 1) {
        await mongoose.connection.dropDatabase();
    }
    if (server) {
        await new Promise((resolve) => server.close(resolve));
    }
    await mongoose.connection.close();
});

test('attendance endpoints persist records, expose history, and require admin code', async () => {
    const unauthorized = await api('GET', '/staff', undefined, null);
    assert.equal(unauthorized.status, 401);
    assert.equal(typeof unauthorized.data.message, 'string');

    const created = await api('POST', '/staff', {
        name: 'Asha Patel',
        phone: '9876543210',
        workType: 'Service',
    });
    const inactiveCandidate = await api('POST', '/staff', {
        name: 'Dev Kumar',
        phone: '9876500000',
    });
    assert.equal(created.status, 201);
    assert.equal(inactiveCandidate.status, 201);

    const staffId = created.data._id;
    const inactiveId = inactiveCandidate.data._id;
    const updated = await api('PUT', `/staff/${staffId}`, { workType: 'Floor service' });
    assert.equal(updated.status, 200);
    assert.equal(updated.data.workType, 'Floor service');

    const staffList = await api('GET', '/staff');
    assert.equal(staffList.status, 200);
    assert.equal(staffList.data.length, 2);

    const firstDate = '2025-01-15';
    const secondDate = '2025-01-16';
    const emptyDay = await api('GET', `/?date=${firstDate}`);
    assert.equal(emptyDay.status, 200);
    assert.equal(emptyDay.data.items.length, 2);
    assert.ok(emptyDay.data.items.every((item) => item.attendance === null));

    const single = await api('POST', '/', {
        staffId,
        date: firstDate,
        status: 'present',
    });
    assert.equal(single.status, 200);
    assert.equal(single.data.status, 'present');

    const bulk = await api('POST', '/bulk', {
        date: secondDate,
        entries: [
            { staffId, status: 'half-day', note: 'Late arrival' },
            { staffId: inactiveId, status: 'leave' },
        ],
    });
    assert.equal(bulk.status, 200);
    assert.equal(bulk.data.upsertedCount, 2);

    const firstDayReload = await api('GET', `/?date=${firstDate}`);
    const secondDayReload = await api('GET', `/?date=${secondDate}`);
    assert.equal(
        firstDayReload.data.items.find((item) => String(item.staff._id) === staffId).attendance.status,
        'present',
    );
    assert.equal(
        secondDayReload.data.items.find((item) => String(item.staff._id) === staffId).attendance.status,
        'half-day',
    );
    const thirdDate = '2025-01-17';
    const third = await api('POST', '/', {
        staffId,
        date: thirdDate,
        status: 'absent',
    });
    assert.equal(third.status, 200);

    const summary = await api('GET', `/summary?from=${firstDate}&to=${secondDate}`);
    assert.equal(summary.status, 200);
    assert.equal(summary.data.length, 3);
    assert.equal(summary.data[0].staff.name, 'Asha Patel');

    const deleted = await api('DELETE', `/staff/${inactiveId}`);
    assert.equal(deleted.status, 200);
    assert.equal(deleted.data.staff.isActive, false);
    const activeStaff = await api('GET', '/staff');
    assert.equal(activeStaff.data.length, 1);
    const today = await api('GET', '/');
    assert.equal(today.data.date, toDateKey());

    const historyPage = await api(
        'GET',
        `/staff/${staffId}/history?limit=1&offset=0`,
    );
    assert.equal(historyPage.status, 200);
    assert.equal(historyPage.data.staff.name, 'Asha Patel');
    assert.equal(historyPage.data.summary.total, 3);
    assert.equal(historyPage.data.summary.present, 1);
    assert.equal(historyPage.data.summary.absent, 1);
    assert.equal(historyPage.data.summary.halfDay, 1);
    assert.equal(historyPage.data.summary.leave, 0);
    assert.equal(historyPage.data.summary.firstDate, firstDate);
    assert.equal(historyPage.data.summary.lastDate, thirdDate);
    assert.equal(historyPage.data.records.length, 1);
    assert.equal(historyPage.data.records[0].date, thirdDate);
    assert.equal(historyPage.data.pagination.count, 3);

    const olderHistory = await api('GET', `/staff/${staffId}/history?offset=1`);
    assert.equal(olderHistory.data.records[0].date, secondDate);

    const filteredHistory = await api(
        'GET',
        `/staff/${staffId}/history?from=${firstDate}&to=${secondDate}`,
    );
    assert.equal(filteredHistory.data.summary.total, 2);
    assert.ok(filteredHistory.data.records.every((record) => record.date <= secondDate));

    const inactiveHistory = await api('GET', `/staff/${inactiveId}/history`);
    assert.equal(inactiveHistory.status, 200);
    assert.equal(inactiveHistory.data.staff.name, 'Dev Kumar');
    assert.equal(inactiveHistory.data.summary.leave, 1);

    const invalidHistory = await api('GET', '/staff/not-an-id/history');
    assert.equal(invalidHistory.status, 400);
});
