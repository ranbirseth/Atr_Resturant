import React, {useMemo, useState} from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {Ionicons} from '@expo/vector-icons';

import SalaryDateRangeSelector from '../../features/salary/SalaryDateRangeSelector';
import SalaryPaymentModal from '../../features/salary/SalaryPaymentModal';
import {useSalary} from '../../features/salary/SalaryContext';
import {
  calcStaffSummary,
  formatINR,
  formatSalaryDate,
} from '../../features/salary/salaryCalculator';
import {COLORS, RADIUS, SPACING} from '../../theme';

function staffIdOf(staff) {
  return String(staff && (staff.staffId || staff._id || staff.id));
}

function dueLabel(amount) {
  return amount < 0
    ? formatINR(Math.abs(amount))
    : formatINR(amount);
}

function statusLabel(record) {
  if (record.status === 'half-day') return 'Half day';
  if (record.status === 'late') {
    return record.lateMinutes === undefined || record.lateMinutes === null
      ? 'Late · ≤30 min'
      : `Late · ${record.lateMinutes} min`;
  }
  if (record.status === 'leave') return 'Leave · unpaid';
  return record.status.charAt(0).toUpperCase() + record.status.slice(1);
}

function statusColor(status) {
  if (status === 'present') return COLORS.revenue;
  if (status === 'half-day') return COLORS.pending;
  if (status === 'absent' || status === 'leave') return COLORS.danger;
  return COLORS.orders;
}

export default function StaffSalaryDetailScreen({visible, staff, staffList, onClose}) {
  const {
    attendanceRecords,
    salaryPayments,
    fromDate,
    toDate,
    setSalaryPeriod,
    addSalaryPayment,
  } = useSalary();
  const [paymentVisible, setPaymentVisible] = useState(false);
  const [paymentSession, setPaymentSession] = useState(0);

  const staffId = staffIdOf(staff);
  const summary = useMemo(
    () => calcStaffSummary(staff, attendanceRecords, salaryPayments, fromDate, toDate),
    [staff, attendanceRecords, salaryPayments, fromDate, toDate],
  );
  const payments = useMemo(
    () =>
      salaryPayments
        .filter((payment) => staffIdOf(payment) === staffId)
        .sort((left, right) => right.date.localeCompare(left.date)),
    [salaryPayments, staffId],
  );

  function openPayment() {
    setPaymentSession((session) => session + 1);
    setPaymentVisible(true);
  }

  function savePayment(payment) {
    addSalaryPayment(payment);
  }

  if (!staff) {
    return null;
  }

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}>
      <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close salary details"
            onPress={onClose}
            style={styles.backButton}>
            <Ionicons name="arrow-back" size={22} color={COLORS.text} />
          </Pressable>
          <View style={styles.headerText}>
            <Text style={styles.title} numberOfLines={1}>{staff.name}</Text>
            <Text style={styles.subtitle} numberOfLines={1}>
              {staff.workType || 'Staff'} · {formatINR(staff.perDaySalary)}/day
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Add payment for ${staff.name}`}
            onPress={openPayment}
            style={styles.headerPayButton}>
            <Ionicons name="add" size={18} color={COLORS.surface} />
            <Text style={styles.headerPayText}>Pay</Text>
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}>
          <View style={styles.periodSection}>
            <Text style={styles.sectionTitle}>Salary period</Text>
            <SalaryDateRangeSelector
              fromDate={fromDate}
              toDate={toDate}
              onChange={setSalaryPeriod}
            />
          </View>

          <Text style={styles.summaryLine} numberOfLines={2}>
            Earned {formatINR(summary.earned)} · Paid {formatINR(summary.paid)} ·{' '}
            {summary.due < 0 ? 'Advance' : 'Due'} {dueLabel(summary.due)}
          </Text>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Attendance breakdown</Text>
            {summary.dailyBreakdown.length ? (
              summary.dailyBreakdown.map((record) => (
                <View key={`${record.staffId}:${record.date}`} style={styles.recordRow}>
                  <View style={styles.recordDate}>
                    <Text style={styles.recordDateText}>{formatSalaryDate(record.date)}</Text>
                    <Text style={styles.recordNote}>
                      {record.note || (record.status === 'late' && record.lateMinutes > 30
                        ? '₹200 late deduction'
                        : ' ')}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.statusBadge,
                      {backgroundColor: `${statusColor(record.status)}14`},
                    ]}>
                    <Text style={[styles.statusText, {color: statusColor(record.status)}]}>
                      {statusLabel(record)}
                    </Text>
                  </View>
                  <Text style={styles.recordSalary}>{formatINR(record.salary)}</Text>
                </View>
              ))
            ) : (
              <EmptyText>No attendance marked in this period.</EmptyText>
            )}
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Salary payment history</Text>
            {payments.length ? (
              payments.map((payment) => (
                <View key={String(payment._id)} style={styles.paymentRow}>
                  <View style={styles.paymentInfo}>
                    <Text style={styles.paymentDate}>{formatSalaryDate(payment.date)}</Text>
                    <Text style={styles.recordNote} numberOfLines={2}>
                      {payment.note || 'Salary payment'}
                    </Text>
                  </View>
                  <Text style={styles.paymentAmount}>{formatINR(payment.amount)}</Text>
                </View>
              ))
            ) : (
              <EmptyText>No salary payments recorded yet.</EmptyText>
            )}
          </View>
        </ScrollView>

        <SalaryPaymentModal
          key={paymentSession}
          visible={paymentVisible}
          staffList={staffList}
          initialStaff={staff}
          onClose={() => setPaymentVisible(false)}
          onSave={savePayment}
        />
      </SafeAreaView>
    </Modal>
  );
}

function EmptyText({children}) {
  return <Text style={styles.emptyText}>{children}</Text>;
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    minHeight: 68,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
    backgroundColor: COLORS.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
  },
  backButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.sm,
  },
  headerText: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: '800',
  },
  subtitle: {
    marginTop: 2,
    color: COLORS.muted,
    fontSize: 12,
  },
  headerPayButton: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
    marginLeft: SPACING.sm,
    paddingHorizontal: SPACING.md,
    backgroundColor: COLORS.accent,
    borderRadius: RADIUS.sm,
  },
  headerPayText: {
    color: COLORS.surface,
    fontSize: 13,
    fontWeight: '700',
  },
  content: {
    padding: SPACING.lg,
    paddingBottom: SPACING.xl,
  },
  periodSection: {
    marginBottom: SPACING.md,
  },
  sectionTitle: {
    marginBottom: SPACING.sm,
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '800',
  },
  summaryLine: {
    marginBottom: SPACING.md,
    color: COLORS.muted,
    fontSize: 12,
    lineHeight: 18,
  },
  section: {
    marginBottom: SPACING.lg,
  },
  recordRow: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    marginBottom: SPACING.sm,
    padding: SPACING.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
  },
  recordDate: {
    flex: 1,
    minWidth: 0,
  },
  recordDateText: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '700',
  },
  recordNote: {
    marginTop: 3,
    color: COLORS.muted,
    fontSize: 11,
  },
  statusBadge: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: 6,
    borderRadius: RADIUS.sm,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  recordSalary: {
    minWidth: 60,
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '800',
    textAlign: 'right',
  },
  paymentRow: {
    minHeight: 62,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
    marginBottom: SPACING.sm,
    padding: SPACING.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
  },
  paymentInfo: {
    flex: 1,
  },
  paymentDate: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '700',
  },
  paymentAmount: {
    color: COLORS.revenue,
    fontSize: 14,
    fontWeight: '800',
  },
  emptyText: {
    padding: SPACING.md,
    color: COLORS.muted,
    fontSize: 13,
    textAlign: 'center',
  },
});
