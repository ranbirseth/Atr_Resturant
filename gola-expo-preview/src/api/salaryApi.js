import {adminGet, adminPost, getAttendanceSummary} from './attendanceApi';

function queryString(params = {}) {
  const entries = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`);
  return entries.length ? `?${entries.join('&')}` : '';
}

export function listSalaryPayments(params) {
  return adminGet(`/salary/payments${queryString(params)}`);
}

export function getSalaryTotalForDate(date) {
  const query = date ? `?date=${encodeURIComponent(date)}` : '';
  return adminGet(`/salary/payments/total${query}`);
}

export function createSalaryPayment(payload) {
  return adminPost('/salary/payments', payload);
}

export function getAttendanceRange(from, to) {
  return getAttendanceSummary(from, to);
}
