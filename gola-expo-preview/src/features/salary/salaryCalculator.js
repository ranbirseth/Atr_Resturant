export const DEFAULT_DEMO_PER_DAY_SALARY = 1000;

export function isValidDateKey(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function parseLateMinutes(value) {
  if (typeof value === 'number') {
    return Number.isSafeInteger(value) && value >= 0 ? value : null;
  }
  if (typeof value !== 'string') {
    return null;
  }

  const input = value.trim().toLowerCase();
  if (!input) {
    return null;
  }

  const minutes = input.match(/^(\d+)\s*(?:m|min|mins|minute|minutes)?$/);
  if (minutes) {
    const parsed = Number(minutes[1]);
    return Number.isSafeInteger(parsed) ? parsed : null;
  }

  return null;
}

export function calcDailySalary(perDaySalary, status, lateMinutesInput) {
  const salary = Number(perDaySalary);
  const dailyRate = Number.isFinite(salary) && salary > 0 ? salary : 0;

  if (status === 'present') {
    return dailyRate;
  }
  if (status === 'half-day') {
    return dailyRate / 2;
  }
  if (status === 'late') {
    const lateMinutes = parseLateMinutes(lateMinutesInput) || 0;
    return lateMinutes > 30 ? Math.max(0, dailyRate - 200) : dailyRate;
  }
  return 0;
}

function isWithinRange(date, fromDate, toDate) {
  return isValidDateKey(date) &&
    (!fromDate || date >= fromDate) &&
    (!toDate || date <= toDate);
}

function idOf(value) {
  return String(value && (value.staffId || value._id || value.id));
}

export function calcStaffSummary(staff, attendanceRecords, salaryPayments, fromDate, toDate) {
  const staffId = idOf(staff);
  const records = attendanceRecords
    .filter((record) => idOf(record) === staffId && isWithinRange(record.date, fromDate, toDate))
    .sort((left, right) => left.date.localeCompare(right.date));
  const payments = salaryPayments.filter((payment) => idOf(payment) === staffId);
  const paymentsInRange = payments.filter((payment) =>
    isWithinRange(payment.date, fromDate, toDate),
  );
  const counts = {
    present: 0,
    halfDay: 0,
    absent: 0,
    late: 0,
    lateDeducted: 0,
    leave: 0,
  };
  const perDaySalary = Number(staff && staff.perDaySalary) || 0;
  const dailyBreakdown = records.map((record) => {
    const salary = calcDailySalary(perDaySalary, record.status, record.lateMinutes);
    if (record.status === 'present') counts.present += 1;
    if (record.status === 'half-day') counts.halfDay += 1;
    if (record.status === 'absent') counts.absent += 1;
    if (record.status === 'leave') counts.leave += 1;
    if (record.status === 'late') {
      counts.late += 1;
      if ((parseLateMinutes(record.lateMinutes) || 0) > 30) {
        counts.lateDeducted += 1;
      }
    }
    return {
      ...record,
      salary,
    };
  });
  const earned = dailyBreakdown.reduce((total, record) => total + record.salary, 0);
  const paid = payments.reduce((total, payment) => total + (Number(payment.amount) || 0), 0);
  const paidInRange = paymentsInRange.reduce(
    (total, payment) => total + (Number(payment.amount) || 0),
    0,
  );

  return {
    earned,
    paid,
    paidInRange,
    due: earned - paid,
    counts,
    dailyBreakdown,
  };
}

export function calcOverallSummary(staffList, attendanceRecords, salaryPayments, fromDate, toDate) {
  const activeStaff = staffList.filter((staff) => staff.isActive !== false);
  const activeStaffIds = new Set(activeStaff.map((staff) => idOf(staff)));
  const summaries = activeStaff.map((staff) =>
    calcStaffSummary(staff, attendanceRecords, salaryPayments, fromDate, toDate),
  );
  const rangeRecords = attendanceRecords.filter((record) =>
    activeStaffIds.has(idOf(record)) && isWithinRange(record.date, fromDate, toDate),
  );

  return {
    totalStaff: activeStaff.length,
    present: rangeRecords.filter((record) => record.status === 'present').length,
    halfDay: rangeRecords.filter((record) => record.status === 'half-day').length,
    absent: rangeRecords.filter((record) => record.status === 'absent').length,
    late: rangeRecords.filter((record) => record.status === 'late').length,
    leave: rangeRecords.filter((record) => record.status === 'leave').length,
    totalEarned: summaries.reduce((total, summary) => total + summary.earned, 0),
    totalPaid: summaries.reduce((total, summary) => total + summary.paid, 0),
    totalPaidInRange: summaries.reduce((total, summary) => total + summary.paidInRange, 0),
    totalDue: summaries.reduce((total, summary) => total + summary.due, 0),
  };
}

export function sumSalaryPaymentsOnDate(salaryPayments, date) {
  if (!isValidDateKey(date)) {
    return 0;
  }
  return salaryPayments.reduce((total, payment) => {
    const amount = Number(payment.amount);
    return payment.date === date && Number.isFinite(amount) && amount > 0
      ? total + amount
      : total;
  }, 0);
}

export function formatINR(amount) {
  const value = Number(amount) || 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatSalaryDate(dateKey) {
  if (!isValidDateKey(dateKey)) {
    return '';
  }
  const [year, month, day] = dateKey.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}
