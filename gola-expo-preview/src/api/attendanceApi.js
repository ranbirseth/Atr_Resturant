import {api} from './apiClient';
import {FEATURES} from '../config/featureFlags';

let adminCode = '';

export async function getAdminCode() {
  return adminCode;
}

export async function verifyAdminCode(code) {
  const result = await api.post('/admin/verify-code', {code});
  if (!result || result.success !== true) {
    throw new Error((result && result.message) || 'Admin code verification failed');
  }
  adminCode = code;
  return result;
}

export async function clearAdminCode() {
  adminCode = '';
}

async function adminHeaders() {
  // TEMP-LOCAL-TEST: omit the admin code header while local attendance auth is disabled.
  if (FEATURES.ATTENDANCE_REQUIRE_ADMIN_SECRET !== true) {
    return {};
  }
  if (!adminCode) {
    throw new Error('Enter the admin code to use Attendance');
  }
  return {'X-Admin-Code': adminCode};
}

export async function adminGet(path) {
  return api.get(path, await adminHeaders());
}

export async function adminPost(path, payload) {
  return api.post(path, payload, await adminHeaders());
}

async function adminPut(path, payload) {
  return api.put(path, payload, await adminHeaders());
}

async function adminDelete(path) {
  return api.delete(path, await adminHeaders());
}

export async function listStaff() {
  return adminGet('/attendance/staff');
}

export async function createStaff(payload) {
  return adminPost('/attendance/staff', payload);
}

export async function updateStaff(id, payload) {
  if (!id) {
    throw new Error('updateStaff requires an id');
  }
  return adminPut(`/attendance/staff/${encodeURIComponent(id)}`, payload);
}

export async function deleteStaff(id) {
  if (!id) {
    throw new Error('deleteStaff requires an id');
  }
  return adminDelete(`/attendance/staff/${encodeURIComponent(id)}`);
}

export async function getAttendance(date) {
  if (!date) {
    throw new Error('getAttendance requires a date');
  }
  return adminGet(`/attendance?date=${encodeURIComponent(date)}`);
}

export async function getAttendanceSummary(from, to) {
  const params = [];
  if (from) params.push(`from=${encodeURIComponent(from)}`);
  if (to) params.push(`to=${encodeURIComponent(to)}`);
  const query = params.length ? `?${params.join('&')}` : '';
  return adminGet(`/attendance/summary${query}`);
}

export async function getStaffHistory(staffId, params = {}) {
  if (!staffId) {
    throw new Error('getStaffHistory requires a staff id');
  }
  const query = Object.entries(params || {})
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
    .join('&');
  const queryString = query ? `?${query}` : '';
  return adminGet(
    `/attendance/staff/${encodeURIComponent(staffId)}/history${queryString}`,
  );
}

export async function saveAttendance(payload) {
  return adminPost('/attendance', payload);
}

export async function saveBulk(date, entries) {
  return adminPost('/attendance/bulk', {date, entries});
}
