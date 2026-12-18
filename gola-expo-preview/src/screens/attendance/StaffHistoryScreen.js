import React, {useEffect, useState} from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {Ionicons} from '@expo/vector-icons';
import {Calendar} from 'react-native-calendars';

import {getStaffHistory} from '../../api/attendanceApi';
import {COLORS, RADIUS, SPACING} from '../../theme';

const PAGE_SIZE = 100;
const STATUS_OPTIONS = [
  {key: 'present', name: 'Present', color: COLORS.revenue},
  {key: 'absent', name: 'Absent', color: COLORS.danger},
  {key: 'half-day', name: 'Half-day', color: COLORS.pending},
  {key: 'leave', name: 'Leave', color: COLORS.muted},
];

function todayDateKey() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function localDate(dateKey) {
  const [year, month, day] = dateKey.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function formatDate(dateKey) {
  return localDate(dateKey).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function formatWeekday(dateKey) {
  return localDate(dateKey).toLocaleDateString(undefined, {weekday: 'long'});
}

function dateIndicator(dateKey) {
  if (dateKey === todayDateKey()) {
    return 'Today';
  }
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const key = [
    yesterday.getFullYear(),
    String(yesterday.getMonth() + 1).padStart(2, '0'),
    String(yesterday.getDate()).padStart(2, '0'),
  ].join('-');
  return dateKey === key ? 'Yesterday' : '';
}

function requestError(error, fallback) {
  return (
    (error && error.data && error.data.message) ||
    (error && error.message) ||
    fallback
  );
}

function SummaryCard({summary}) {
  const stats = [
    {label: 'Total', value: summary.total, color: COLORS.text},
    {label: 'Present', value: summary.present, color: COLORS.revenue},
    {label: 'Absent', value: summary.absent, color: COLORS.danger},
    {label: 'Half-day', value: summary.halfDay, color: COLORS.pending},
    {label: 'Leave', value: summary.leave, color: COLORS.muted},
  ];

  return (
    <View style={styles.summaryCard}>
      <View style={styles.statsRow}>
        {stats.map((stat) => (
          <View key={stat.label} style={styles.stat}>
            <Text style={[styles.statValue, {color: stat.color}]}>
              {stat.value || 0}
            </Text>
            <Text style={styles.statLabel}>{stat.label}</Text>
          </View>
        ))}
      </View>
      {summary.total > 0 ? (
        <Text style={styles.dateRangeText}>
          From {formatDate(summary.firstDate)} to {formatDate(summary.lastDate)}
        </Text>
      ) : null}
    </View>
  );
}

function HistoryRecord({item}) {
  const status = STATUS_OPTIONS.find((option) => option.key === item.status);
  const indicator = dateIndicator(item.date);

  return (
    <View style={styles.recordCard}>
      <View style={styles.recordTopRow}>
        <View style={styles.recordDate}>
          <Text style={styles.recordDateText}>{formatDate(item.date)}</Text>
          <Text style={styles.recordWeekday}>{formatWeekday(item.date)}</Text>
        </View>
        {indicator ? <Text style={styles.dateIndicator}>{indicator}</Text> : null}
        <View
          style={[
            styles.statusBadge,
            {borderColor: status ? status.color : COLORS.border},
          ]}>
          <View
            style={[
              styles.statusDot,
              {backgroundColor: status ? status.color : COLORS.muted},
            ]}
          />
          <Text
            style={[
              styles.statusBadgeText,
              {color: status ? status.color : COLORS.muted},
            ]}>
            {status ? status.name : item.status}
          </Text>
        </View>
      </View>
      {item.note ? <Text style={styles.recordNote}>{item.note}</Text> : null}
    </View>
  );
}

export default function StaffHistoryScreen({visible, staff, onClose, onViewSalary}) {
  const staffId = staff && (staff._id || staff.id)
    ? String(staff._id || staff.id)
    : '';
  const [records, setRecords] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [loadMoreError, setLoadMoreError] = useState('');
  const [fromDate, setFromDate] = useState(null);
  const [toDate, setToDate] = useState(null);
  const [datePicker, setDatePicker] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    if (!visible || !staffId) {
      return undefined;
    }

    let active = true;
    const params = {limit: PAGE_SIZE, offset: 0};
    if (fromDate) params.from = fromDate;
    if (toDate) params.to = toDate;

    getStaffHistory(staffId, params)
      .then((result) => {
        if (
          !result ||
          !result.staff ||
          !result.summary ||
          !Array.isArray(result.records)
        ) {
          throw new Error('The staff history response was not in the expected format.');
        }
        if (active) {
          setRecords(result.records);
          setSummary(result.summary);
        }
      })
      .catch((error) => {
        if (active) {
          setLoadError(requestError(error, 'Could not load attendance history.'));
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [visible, staffId, fromDate, toDate, refreshKey]);

  async function loadMore() {
    if (!staffId || loadingMore || !summary || records.length >= summary.total) {
      return;
    }

    setLoadingMore(true);
    setLoadMoreError('');
    const params = {limit: PAGE_SIZE, offset: records.length};
    if (fromDate) params.from = fromDate;
    if (toDate) params.to = toDate;

    try {
      const result = await getStaffHistory(staffId, params);
      if (!result || !Array.isArray(result.records)) {
        throw new Error('The staff history response was not in the expected format.');
      }
      setRecords((current) => [...current, ...result.records]);
    } catch (error) {
      setLoadMoreError(requestError(error, 'Could not load more records.'));
    } finally {
      setLoadingMore(false);
    }
  }

  function prepareForReload() {
    setLoading(true);
    setLoadError('');
    setLoadMoreError('');
    setRecords([]);
    setSummary(null);
  }

  function retryLoad() {
    prepareForReload();
    setRefreshKey((key) => key + 1);
  }

  function chooseFilterDate(day) {
    if (!datePicker || !day || !/^\d{4}-\d{2}-\d{2}$/.test(day.dateString)) {
      return;
    }
    prepareForReload();
    if (datePicker === 'from') {
      setFromDate(day.dateString);
      if (toDate && day.dateString > toDate) {
        setToDate(null);
      }
    } else {
      setToDate(day.dateString);
      if (fromDate && day.dateString < fromDate) {
        setFromDate(null);
      }
    }
    setDatePicker(null);
  }

  function clearFilters() {
    prepareForReload();
    setFromDate(null);
    setToDate(null);
  }

  if (!staff) {
    return null;
  }

  const summaryValue = summary || {
    total: 0,
    present: 0,
    absent: 0,
    halfDay: 0,
    leave: 0,
    firstDate: null,
    lastDate: null,
  };
  const hasFilters = Boolean(fromDate || toDate);
  const activePickerDate =
    (datePicker === 'from' && fromDate) ||
    (datePicker === 'to' && toDate) ||
    todayDateKey();
  const staffSubtitle = [staff.phone, staff.workType].filter(Boolean).join(' | ');

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}>
      <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back to attendance"
            onPress={onClose}
            hitSlop={8}
            style={styles.backButton}>
            <Ionicons name="arrow-back" size={22} color={COLORS.text} />
          </Pressable>
          <View style={styles.headerText}>
            <Text style={styles.title} numberOfLines={2}>
              {staff.name} — Attendance History
            </Text>
            {staffSubtitle ? (
              <Text style={styles.subtitle} numberOfLines={1}>{staffSubtitle}</Text>
            ) : null}
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`View salary details for ${staff.name}`}
            onPress={() => onViewSalary(staff)}
            style={styles.salaryButton}>
            <Ionicons name="wallet-outline" size={16} color={COLORS.accent} />
            <Text style={styles.salaryButtonText}>Salary</Text>
          </Pressable>
        </View>

        {loading ? (
          <View style={styles.centerState}>
            <ActivityIndicator size="large" color={COLORS.accent} />
            <Text style={styles.stateText}>Loading attendance history...</Text>
          </View>
        ) : loadError ? (
          <View style={styles.centerState}>
            <Ionicons name="alert-circle-outline" size={40} color={COLORS.danger} />
            <Text style={styles.errorText}>{loadError}</Text>
            <Pressable
              accessibilityRole="button"
              onPress={retryLoad}
              style={styles.retryButton}>
              <Text style={styles.retryText}>Try again</Text>
            </Pressable>
          </View>
        ) : (
          <FlatList
            data={records}
            keyExtractor={(item) => String(item._id)}
            renderItem={({item}) => <HistoryRecord item={item} />}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            ListHeaderComponent={
              <View>
                <SummaryCard summary={summaryValue} />
                <View style={styles.filterRow}>
                  <Pressable
                    accessibilityRole="button"
                    disabled={loadingMore}
                    onPress={() => setDatePicker('from')}
                    style={[styles.filterChip, loadingMore && styles.disabledButton]}>
                    <Ionicons name="calendar-outline" size={16} color={COLORS.accent} />
                    <Text style={styles.filterText} numberOfLines={1}>
                      {fromDate ? `From ${formatDate(fromDate)}` : 'From'}
                    </Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    disabled={loadingMore}
                    onPress={() => setDatePicker('to')}
                    style={[styles.filterChip, loadingMore && styles.disabledButton]}>
                    <Ionicons name="calendar-outline" size={16} color={COLORS.accent} />
                    <Text style={styles.filterText} numberOfLines={1}>
                      {toDate ? `To ${formatDate(toDate)}` : 'To'}
                    </Text>
                  </Pressable>
                  {hasFilters ? (
                    <Pressable
                      accessibilityRole="button"
                      disabled={loadingMore}
                      onPress={clearFilters}
                      hitSlop={8}
                      style={[styles.clearButton, loadingMore && styles.disabledButton]}>
                      <Text style={styles.clearText}>Clear</Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>
            }
            ListEmptyComponent={
              <View style={styles.emptyState}>
                <Ionicons
                  name={hasFilters ? 'calendar-outline' : 'time-outline'}
                  size={40}
                  color={COLORS.muted}
                />
                <Text style={styles.emptyTitle}>
                  {hasFilters
                    ? 'No records in this date range'
                    : 'No attendance records yet for this staff'}
                </Text>
                {hasFilters ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={clearFilters}
                    style={styles.retryButton}>
                    <Text style={styles.retryText}>Clear filters</Text>
                  </Pressable>
                ) : null}
              </View>
            }
            ListFooterComponent={
              records.length < summaryValue.total ? (
                <View style={styles.listFooter}>
                  {loadMoreError ? (
                    <Text style={styles.errorText}>{loadMoreError}</Text>
                  ) : null}
                  <Pressable
                    accessibilityRole="button"
                    disabled={loadingMore}
                    onPress={loadMore}
                    style={[styles.loadMoreButton, loadingMore && styles.disabledButton]}>
                    {loadingMore ? (
                      <ActivityIndicator color={COLORS.accent} />
                    ) : null}
                    <Text style={styles.loadMoreText}>
                      {loadingMore
                        ? 'Loading...'
                        : loadMoreError
                          ? 'Try again'
                          : 'Load more'}
                    </Text>
                  </Pressable>
                </View>
              ) : null
            }
          />
        )}

        {datePicker ? (
          <View style={styles.calendarBackdrop}>
            <View style={styles.calendarCard}>
              <View style={styles.calendarHeader}>
                <Text style={styles.calendarTitle}>
                  Select {datePicker === 'from' ? 'start' : 'end'} date
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Close calendar"
                  onPress={() => setDatePicker(null)}
                  hitSlop={8}
                  style={styles.closeButton}>
                  <Ionicons name="close" size={24} color={COLORS.muted} />
                </Pressable>
              </View>
              <Calendar
                current={activePickerDate}
                maxDate={todayDateKey()}
                markedDates={{
                  [activePickerDate]: {
                    selected: true,
                    selectedColor: COLORS.accent,
                  },
                }}
                onDayPress={chooseFilterDate}
                enableSwipeMonths
                theme={{
                  todayTextColor: COLORS.accent,
                  selectedDayBackgroundColor: COLORS.accent,
                  arrowColor: COLORS.accent,
                  textMonthFontWeight: '700',
                  textDayHeaderFontWeight: '600',
                }}
              />
            </View>
          </View>
        ) : null}
      </SafeAreaView>
    </Modal>
  );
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
  salaryButton: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
    marginLeft: SPACING.sm,
    paddingHorizontal: SPACING.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
  },
  salaryButtonText: {
    color: COLORS.accent,
    fontSize: 12,
    fontWeight: '700',
  },
  title: {
    color: COLORS.text,
    fontSize: 17,
    fontWeight: '800',
  },
  subtitle: {
    marginTop: 2,
    color: COLORS.muted,
    fontSize: 12,
  },
  listContent: {
    flexGrow: 1,
    padding: SPACING.lg,
    paddingBottom: SPACING.xl,
  },
  summaryCard: {
    padding: SPACING.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  stat: {
    flex: 1,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 18,
    fontWeight: '800',
  },
  statLabel: {
    marginTop: 3,
    color: COLORS.muted,
    fontSize: 10,
    fontWeight: '600',
    textAlign: 'center',
  },
  dateRangeText: {
    marginTop: SPACING.md,
    paddingTop: SPACING.sm,
    color: COLORS.muted,
    fontSize: 12,
    textAlign: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.border,
  },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    marginTop: SPACING.md,
    marginBottom: SPACING.md,
  },
  filterChip: {
    flex: 1,
    minWidth: 0,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
    paddingHorizontal: SPACING.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
  },
  filterText: {
    flexShrink: 1,
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '600',
  },
  clearButton: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: SPACING.xs,
  },
  clearText: {
    color: COLORS.accent,
    fontSize: 13,
    fontWeight: '700',
  },
  recordCard: {
    marginBottom: SPACING.sm,
    padding: SPACING.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
  },
  recordTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  recordDate: {
    flex: 1,
  },
  recordDateText: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '800',
  },
  recordWeekday: {
    marginTop: 2,
    color: COLORS.muted,
    fontSize: 12,
  },
  dateIndicator: {
    marginRight: SPACING.sm,
    color: COLORS.accent,
    fontSize: 11,
    fontWeight: '700',
  },
  statusBadge: {
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
    paddingHorizontal: SPACING.sm,
    borderWidth: 1,
    borderRadius: 16,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  statusBadgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  recordNote: {
    marginTop: SPACING.sm,
    paddingTop: SPACING.sm,
    color: COLORS.muted,
    fontSize: 13,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.border,
  },
  listFooter: {
    alignItems: 'center',
    paddingVertical: SPACING.md,
  },
  loadMoreButton: {
    minWidth: 140,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    paddingHorizontal: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
  },
  loadMoreText: {
    color: COLORS.accent,
    fontSize: 14,
    fontWeight: '700',
  },
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.xl,
  },
  stateText: {
    marginTop: SPACING.sm,
    color: COLORS.muted,
    fontSize: 14,
    textAlign: 'center',
  },
  errorText: {
    marginTop: SPACING.sm,
    color: COLORS.danger,
    fontSize: 14,
    textAlign: 'center',
  },
  retryButton: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: SPACING.md,
    paddingHorizontal: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
  },
  retryText: {
    color: COLORS.accent,
    fontWeight: '700',
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.xl,
  },
  emptyTitle: {
    marginTop: SPACING.md,
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  disabledButton: {
    opacity: 0.65,
  },
  calendarBackdrop: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 2,
    justifyContent: 'center',
    padding: SPACING.lg,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
  },
  calendarCard: {
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
    padding: SPACING.md,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
  },
  calendarHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.sm,
    paddingLeft: SPACING.xs,
  },
  calendarTitle: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: '800',
  },
  closeButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
