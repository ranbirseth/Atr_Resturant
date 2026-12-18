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
const SalaryPayment = require('../models/SalaryPayment');
const { toDateKey } = require('../utils/date');

let server;
let base;
let salaryBase;

async function waitForConnection() {
    if (mongoose.connection.readyState === 1) return;
    await new Promise((resolve, reject) => {
        mongoose.connection.once('open', resolve);
        mongoose.connection.once('error', reject);
    });
}

async function api(
    method,
    path,
    body,
    adminCode = process.env.ADMIN_SECRET_CODE,
    endpoint = base,
) {
    const headers = {};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (adminCode) headers['X-Admin-Code'] = adminCode;
    const response = await fetch(`${endpoint}${path}`, {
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

async function salaryApi(method, path, body, adminCode = process.env.ADMIN_SECRET_CODE) {
    return api(method, path, body, adminCode, salaryBase);
}

before(async () => {
    await waitForConnection();
    const databaseName = mongoose.connection.db.databaseName;
    if (!/gola_attendance_test$/.test(databaseName)) {
        throw new Error(`Refusing to run attendance tests against non-test database "${databaseName}"`);
    }
    await mongoose.connection.dropDatabase();
    await Promise.all([
        Staff.syncIndexes(),
        Attendance.syncIndexes(),
        SalaryPayment.syncIndexes(),
    ]);
    await new Promise((resolve) => {
        server = app.listen(0, resolve);
    });
    base = `http://127.0.0.1:${server.address().port}/api/attendance`;
    salaryBase = `http://127.0.0.1:${server.address().port}/api/salary`;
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
        perDaySalary: 2000,
    });
    const inactiveCandidate = await api('POST', '/staff', {
        name: 'Dev Kumar',
        phone: '9876500000',
    });
    assert.equal(created.status, 201);
    assert.equal(created.data.perDaySalary, 2000);
    assert.equal(inactiveCandidate.status, 201);
    assert.equal(inactiveCandidate.data.perDaySalary, 0);

    const staffId = created.data._id;
    const inactiveId = inactiveCandidate.data._id;
    const updated = await api('PUT', `/staff/${staffId}`, {
        workType: 'Floor service',
        perDaySalary: 2250,
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.data.workType, 'Floor service');
    assert.equal(updated.data.perDaySalary, 2250);

    const invalidSalary = await api('PUT', `/staff/${staffId}`, { perDaySalary: -1 });
    assert.equal(invalidSalary.status, 400);

    const staffList = await api('GET', '/staff');
    assert.equal(staffList.status, 200);
    assert.equal(staffList.data.length, 2);
    assert.ok(staffList.data.every((person) => typeof person.perDaySalary === 'number'));

    const firstDate = '2025-01-15';
    const secondDate = '2025-01-16';
    const emptyDay = await api('GET', `/?date=${firstDate}`);
    assert.equal(emptyDay.status, 200);
    assert.equal(emptyDay.data.items.length, 2);
    assert.ok(emptyDay.data.items.every((item) => item.attendance === null));
    assert.equal(
        emptyDay.data.items.find((item) => String(item.staff._id) === staffId).staff.perDaySalary,
        2250,
    );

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

    const bulkLateDate = '2025-01-18';
    const bulkLate = await api('POST', '/bulk', {
        date: bulkLateDate,
        entries: [{ staffId, status: 'late', lateMinutes: 45 }],
    });
    assert.equal(bulkLate.status, 200);
    const singleLateDate = '2025-01-19';
    const singleLate = await api('POST', '/', {
        staffId,
        date: singleLateDate,
        status: 'late',
        lateMinutes: 20,
        lateTime: '09:20',
    });
    assert.equal(singleLate.status, 200);

    const lateReload = await api('GET', `/?date=${bulkLateDate}`);
    const lateRecord = lateReload.data.items.find(
        (item) => String(item.staff._id) === staffId,
    ).attendance;
    assert.equal(lateRecord.status, 'late');
    assert.equal(lateRecord.lateMinutes, 45);
    const lateSummary = await api(
        'GET',
        `/summary?from=${bulkLateDate}&to=${singleLateDate}`,
    );
    assert.equal(lateSummary.data.length, 2);
    assert.equal(lateSummary.data[0].staff.perDaySalary, 2250);
    assert.ok(lateSummary.data.every((record) => Number.isInteger(record.lateMinutes)));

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
    assert.equal(historyPage.data.staff.perDaySalary, 2250);
    assert.equal(historyPage.data.summary.total, 5);
    assert.equal(historyPage.data.summary.present, 1);
    assert.equal(historyPage.data.summary.absent, 1);
    assert.equal(historyPage.data.summary.halfDay, 1);
    assert.equal(historyPage.data.summary.leave, 0);
    assert.equal(historyPage.data.summary.late, 2);
    assert.equal(historyPage.data.summary.firstDate, firstDate);
    assert.equal(historyPage.data.summary.lastDate, singleLateDate);
    assert.equal(historyPage.data.records.length, 1);
    assert.equal(historyPage.data.records[0].date, singleLateDate);
    assert.equal(historyPage.data.records[0].lateMinutes, 20);
    assert.equal(historyPage.data.pagination.count, 5);

    const olderHistory = await api('GET', `/staff/${staffId}/history?offset=1`);
    assert.equal(olderHistory.data.records[0].date, bulkLateDate);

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

    const unauthorizedSalary = await salaryApi(
        'GET',
        `/payments/total?date=${firstDate}`,
        undefined,
        null,
    );
    assert.equal(unauthorizedSalary.status, 401);

    const firstPayment = await salaryApi('POST', '/payments', {
        staffId,
        amount: 1000,
        date: firstDate,
        note: 'First installment',
    });
    assert.equal(firstPayment.status, 201);
    assert.equal(firstPayment.data.staff.name, 'Asha Patel');
    assert.equal(firstPayment.data.staff.perDaySalary, 2250);
    const secondPayment = await salaryApi('POST', '/payments', {
        staffId,
        amount: 500,
        date: thirdDate,
    });
    assert.equal(secondPayment.status, 201);

    const datePayments = await salaryApi('GET', `/payments?date=${firstDate}`);
    assert.equal(datePayments.status, 200);
    assert.equal(datePayments.data.length, 1);
    assert.equal(datePayments.data[0].amount, 1000);
    const staffPayments = await salaryApi('GET', `/payments?staffId=${staffId}`);
    assert.equal(staffPayments.status, 200);
    assert.equal(staffPayments.data.length, 2);
    assert.equal(String(staffPayments.data[0].staff._id), staffId);
    const rangePayments = await salaryApi(
        'GET',
        `/payments?from=${firstDate}&to=${thirdDate}`,
    );
    assert.equal(rangePayments.data.length, 2);

    const paymentTotal = await salaryApi(
        'GET',
        `/payments/total?date=${firstDate}`,
    );
    assert.equal(paymentTotal.status, 200);
    assert.deepEqual(paymentTotal.data, { date: firstDate, total: 1000, count: 1 });
    const emptyTotal = await salaryApi(
        'GET',
        '/payments/total?date=2025-01-20',
    );
    assert.deepEqual(emptyTotal.data, { date: '2025-01-20', total: 0, count: 0 });
    const defaultDatePayment = await salaryApi('POST', '/payments', {
        staffId,
        amount: 250,
    });
    assert.equal(defaultDatePayment.status, 201);
    assert.equal(defaultDatePayment.data.date, toDateKey());
    const todayTotal = await salaryApi('GET', '/payments/total');
    assert.deepEqual(todayTotal.data, {
        date: toDateKey(),
        total: 250,
        count: 1,
    });
    const invalidPayment = await salaryApi('POST', '/payments', {
        staffId,
        amount: 0,
        date: firstDate,
    });
    assert.equal(invalidPayment.status, 400);
});
