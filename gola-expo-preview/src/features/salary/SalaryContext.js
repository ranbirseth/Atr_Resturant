import React, {createContext, useCallback, useContext, useEffect, useMemo, useState} from 'react';

import {
  createSalaryPayment,
  getAttendanceRange,
  listSalaryPayments,
} from '../../api/salaryApi';
import {listStaff} from '../../api/attendanceApi';

const SalaryContext = createContext(null);

function currentMonthRange() {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const pad = (value) => String(value).padStart(2, '0');
  const fromDate = `${year}-${pad(month + 1)}-01`;
  const toDate = `${year}-${pad(month + 1)}-${pad(new Date(year, month + 1, 0).getDate())}`;
  return {fromDate, toDate};
}

function normalizeStaffList(result) {
  if (!Array.isArray(result)) {
    throw new Error('The staff response was not in the expected format.');
  }
  return result.map((person) => {
    const id = person && (person._id || person.id);
    if (!id) {
      throw new Error('A staff response item is missing its id.');
    }
    return {
      ...person,
      _id: String(id),
      perDaySalary: Number(person.perDaySalary) || 0,
      isActive: person.isActive !== false,
      isMockData: false,
      salaryIsDemoFallback: false,
    };
  });
}

function normalizeAttendanceRecords(result) {
  if (!Array.isArray(result)) {
    throw new Error('The attendance summary response was not in the expected format.');
  }
  return result.map((record) => {
    const staffId = record.staffId ||
      (record.staff && typeof record.staff === 'object' ? record.staff._id : record.staff);
    if (!staffId) {
      throw new Error('An attendance response item is missing its staff id.');
    }
    return {...record, staffId: String(staffId)};
  });
}

function normalizeSalaryPayments(result) {
  if (!Array.isArray(result)) {
    throw new Error('The salary payment response was not in the expected format.');
  }
  return result.map((payment) => {
    const id = payment && (payment._id || payment.id);
    const staffId = payment && (payment.staffId ||
      (payment.staff && typeof payment.staff === 'object' ? payment.staff._id : payment.staff));
    const amount = Number(payment && payment.amount);
    if (!id || !staffId || !Number.isFinite(amount)) {
      throw new Error('A salary payment response item is missing valid payment data.');
    }
    return {
      ...payment,
      _id: String(id),
      staffId: String(staffId),
      amount,
    };
  });
}

function requestMessage(error, fallback) {
  return (error && error.data && error.data.message) ||
    (error && error.message) ||
    fallback;
}

export function SalaryProvider({children}) {
  const defaultPeriod = useMemo(() => currentMonthRange(), []);
  const [staff, setStaff] = useState([]);
  const [attendanceRecords, setAttendanceRecords] = useState([]);
  const [salaryPayments, setSalaryPayments] = useState([]);
  const [fromDate, setFromDate] = useState(defaultPeriod.fromDate);
  const [toDate, setToDate] = useState(defaultPeriod.toDate);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const refreshAll = useCallback(async () => {
    await Promise.resolve();
    setLoading(true);
    setError('');
    try {
      const [staffResult, attendanceResult, paymentResult] = await Promise.all([
        listStaff(),
        getAttendanceRange(fromDate, toDate),
        listSalaryPayments(),
      ]);
      setStaff(normalizeStaffList(staffResult));
      setAttendanceRecords(normalizeAttendanceRecords(attendanceResult));
      setSalaryPayments(normalizeSalaryPayments(paymentResult));
      return true;
    } catch (requestError) {
      const message = requestMessage(requestError, 'Could not load salary data.');
      console.error('Could not load salary data:', requestError);
      setError(message);
      return false;
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate]);

  useEffect(() => {
    Promise.resolve().then(refreshAll);
  }, [refreshAll]);

  const refreshStaff = useCallback(async () => {
    try {
      setStaff(normalizeStaffList(await listStaff()));
      setError('');
      return true;
    } catch (requestError) {
      const message = requestMessage(requestError, 'Could not refresh staff.');
      console.error('Could not refresh staff:', requestError);
      setError(message);
      return false;
    }
  }, []);

  const refreshAttendanceRange = useCallback(async (from = fromDate, to = toDate) => {
    try {
      setAttendanceRecords(normalizeAttendanceRecords(await getAttendanceRange(from, to)));
      setError('');
      return true;
    } catch (requestError) {
      const message = requestMessage(requestError, 'Could not refresh attendance totals.');
      console.error('Could not refresh attendance totals:', requestError);
      setError(message);
      return false;
    }
  }, [fromDate, toDate]);

  const refreshSalaryPayments = useCallback(async (params) => {
    try {
      setSalaryPayments(normalizeSalaryPayments(await listSalaryPayments(params)));
      setError('');
      return true;
    } catch (requestError) {
      const message = requestMessage(requestError, 'Could not refresh salary payments.');
      console.error('Could not refresh salary payments:', requestError);
      setError(message);
      return false;
    }
  }, []);

  const upsertStaff = useCallback((person) => {
    if (!person || !(person._id || person.id)) {
      throw new Error('A staff id is required to store salary details.');
    }
    const normalized = {
      ...person,
      _id: String(person._id || person.id),
      perDaySalary: Number(person.perDaySalary) || 0,
      isActive: person.isActive !== false,
      isMockData: false,
      salaryIsDemoFallback: false,
    };
    setStaff((current) => {
      const existing = current.find((entry) => entry._id === normalized._id);
      return existing
        ? current.map((entry) => entry._id === normalized._id
          ? {...entry, ...normalized}
          : entry)
        : [...current, normalized];
    });
    return normalized;
  }, []);

  const addSalaryPayment = useCallback(async (payment) => {
    const amount = Number(payment && payment.amount);
    if (
      !payment ||
      !payment.staffId ||
      !payment.date ||
      !Number.isFinite(amount) ||
      amount < 1
    ) {
      throw new Error('Staff, a valid date, and an amount of at least ₹1 are required.');
    }
    const created = await createSalaryPayment({
      ...payment,
      staffId: String(payment.staffId),
      amount,
    });
    const normalized = normalizeSalaryPayments([created])[0];
    setSalaryPayments((current) => [
      normalized,
      ...current.filter((entry) => entry._id !== normalized._id),
    ]);
    await refreshSalaryPayments();
    return normalized;
  }, [refreshSalaryPayments]);

  const setSalaryPeriod = useCallback((nextFromDate, nextToDate) => {
    setFromDate(nextFromDate || '');
    setToDate(nextToDate || '');
  }, []);

  const value = useMemo(
    () => ({
      staff,
      attendanceRecords,
      salaryPayments,
      fromDate,
      toDate,
      loading,
      error,
      retry: refreshAll,
      refreshStaff,
      refreshAttendanceRange,
      refreshSalaryPayments,
      upsertStaff,
      addSalaryPayment,
      setSalaryPeriod,
    }),
    [
      staff,
      attendanceRecords,
      salaryPayments,
      fromDate,
      toDate,
      loading,
      error,
      refreshAll,
      refreshStaff,
      refreshAttendanceRange,
      refreshSalaryPayments,
      upsertStaff,
      addSalaryPayment,
      setSalaryPeriod,
    ],
  );

  return <SalaryContext.Provider value={value}>{children}</SalaryContext.Provider>;
}

export function useSalary() {
  const value = useContext(SalaryContext);
  if (!value) {
    throw new Error('useSalary must be used within a SalaryProvider.');
  }
  return value;
}
