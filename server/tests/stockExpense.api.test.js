'use strict';

process.env.NODE_ENV = 'test';
process.env.MONGO_URI =
    process.env.STOCK_EXPENSE_TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/gola_stock_expense_test';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const app = require('../server');
const StockExpense = require('../models/StockExpense');

let server;
let base;

async function waitForConnection() {
    if (mongoose.connection.readyState === 1) return;
    await new Promise((resolve, reject) => {
        mongoose.connection.once('open', resolve);
        mongoose.connection.once('error', reject);
    });
}

async function api(method, path, body) {
    const response = await fetch(`${base}${path}`, {
        method,
        headers: body ? { 'Content-Type': 'application/json' } : {},
        body: body ? JSON.stringify(body) : undefined,
    });
    const text = await response.text();
    return {
        status: response.status,
        data: text ? JSON.parse(text) : null,
    };
}

before(async () => {
    await waitForConnection();
    await mongoose.connection.dropDatabase();
    await StockExpense.syncIndexes();
    await new Promise((resolve) => {
        server = app.listen(0, resolve);
    });
    base = `http://127.0.0.1:${server.address().port}/api/stock-expenses`;
});

after(async () => {
    await mongoose.connection.dropDatabase();
    if (server) {
        await new Promise((resolve) => server.close(resolve));
    }
    await mongoose.connection.close();
});

test('POST / validates amount and calendar date', async () => {
    assert.equal((await api('POST', '/', { amount: -1, date: '2026-12-02' })).status, 400);
    assert.equal((await api('POST', '/', { amount: '12', date: '2026-12-02' })).status, 400);
    assert.equal((await api('POST', '/', { amount: 12, date: '2026-02-30' })).status, 400);
});

test('daily summary and expense list are scoped to the requested date', async () => {
    const first = await api('POST', '/', {
        amount: 12.5,
        date: '2026-12-02',
        enteredBy: 'Manager',
    });
    const second = await api('POST', '/', { amount: 30, date: '2026-12-02' });
    await api('POST', '/', { amount: 9, date: '2026-12-01' });

    assert.equal(first.status, 201);
    assert.equal(second.status, 201);
    assert.equal(first.data.enteredBy, 'Manager');

    const summary = await api('GET', '/summary?date=2026-12-02');
    assert.deepEqual(summary.data, {
        date: '2026-12-02',
        totalAmount: 42.5,
        count: 2,
    });

    const expenses = await api('GET', '/?date=2026-12-02');
    assert.equal(expenses.status, 200);
    assert.equal(expenses.data.length, 2);

    const empty = await api('GET', '/summary?date=2026-11-30');
    assert.deepEqual(empty.data, {
        date: '2026-11-30',
        totalAmount: 0,
        count: 0,
    });
});
