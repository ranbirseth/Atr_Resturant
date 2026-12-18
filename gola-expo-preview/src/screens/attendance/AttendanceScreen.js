import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {Calendar} from 'react-native-calendars';

import {
  clearAdminCode,
  createStaff,
  getAdminCode,
  getAttendance,
  saveBulk,
  verifyAdminCode,
} from '../../api/attendanceApi';
import AddStaffModal from './AddStaffModal';
import StaffHistoryScreen from './StaffHistoryScreen';
import StaffSalaryDetailScreen from '../Salary/StaffSalaryDetailScreen';
import FormModal from '../../components/FormModal';
import {FEATURES} from '../../config/featureFlags';
import {COLORS, RADIUS, SPACING} from '../../theme';
import {useSalary} from '../../features/salary/SalaryContext';
import {
  calcStaffSummary,
  formatINR,
  parseLateMinutes,
} from '../../features/salary/salaryCalculator';

const STATUS_OPTIONS = [
  {key: 'present', label: 'P', name: 'Present', color: COLORS.revenue},
  {key: 'half-day', label: 'H', name: 'Half-day', color: COLORS.pending},
  {key: 'absent', label: 'A', name: 'Absent', color: COLORS.danger},
  {key: 'late', label: 'LT', name: 'Late', color: COLORS.orders},
  {key: 'leave', label: 'LV', name: 'Leave', color: COLORS.muted},
];

function todayDateKey() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function staffIdOf(staff) {
  return String(staff && (staff._id || staff.id));
}

function statusDraftFor(items) {
  return items.reduce((statuses, item) => {
    const id = staffIdOf(item.staff);
    if (item.attendance && item.attendance.status) {
      statuses[id] = item.attendance.status;
    }
    return statuses;
  }, {});
}

function lateDraftFor(items) {
  return items.reduce((lateMinutes, item) => {
    const id = staffIdOf(item.staff);
    if (item.attendance && item.attendance.status === 'late' &&
      item.attendance.lateMinutes !== undefined) {
      lateMinutes[id] = item.attendance.lateMinutes;
    }
    return lateMinutes;
  }, {});
}

function AttendanceRow({
  item,
  selectedStatus,
  lateMinutes,
  salarySummary,
  onStatusSelect,
  onLateMinutesEdit,
  onViewHistory,
  onViewSalary,
}) {
  const {staff} = item;
  const initial = (staff.name || '?').trim().charAt(0).toUpperCase() || '?';
  const dueText = salarySummary.due < 0
    ? `Advance ${formatINR(Math.abs(salarySummary.due))}`
    : `Due ${formatINR(salarySummary.due)}`;

  return (
    <View style={styles.staffCard}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`View attendance history for ${staff.name}`}
        onPress={() => onViewHistory(staff)}
        style={({pressed}) => [
          styles.staffIdentity,
          pressed && styles.staffIdentityPressed,
        ]}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initial}</Text>
        </View>
        <View style={styles.staffDetails}>
          <Text style={styles.staffName} numberOfLines={1}>{staff.name}</Text>
          <Text style={styles.staffMeta}>{staff.phone}</Text>
          {staff.workType ? (
            <Text style={styles.staffWorkType} numberOfLines={1}>{staff.workType}</Text>
          ) : null}
        </View>
        <Ionicons
          name="chevron-forward"
          size={18}
          color={COLORS.muted}
          style={styles.historyChevron}
        />
      </Pressable>
      <View style={styles.salaryDetails}>
        <Text
          style={[
            styles.salarySummaryText,
            {color: salarySummary.due > 0 ? COLORS.pending : COLORS.revenue},
          ]}
          numberOfLines={1}>
          {formatINR(staff.perDaySalary)}/day · {dueText}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`View salary details for ${staff.name}`}
          onPress={() => onViewSalary(staff)}
          style={styles.salaryButton}>
          <Ionicons name="wallet-outline" size={15} color={COLORS.accent} />
          <Text style={styles.salaryButtonText}>Salary</Text>
        </Pressable>
      </View>
      <View style={styles.statusRow}>
        {STATUS_OPTIONS.map((option) => {
          const active = selectedStatus === option.key;
          return (
            <Pressable
              key={option.key}
              accessibilityRole="button"
              accessibilityLabel={`${option.name} for ${staff.name}`}
              accessibilityState={{selected: active}}
              onPress={() => {
                if (option.key === 'late') {
                  onLateMinutesEdit(staffIdOf(staff));
                }
                onStatusSelect(staffIdOf(staff), option.key);
              }}
              style={[
                styles.statusButton,
                {borderColor: option.color},
                active && {backgroundColor: option.color},
              ]}>
              <Text style={[styles.statusText, {color: active ? COLORS.surface : option.color}]}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {selectedStatus === 'late' ? (
        <Text style={styles.lateHint}>
          {lateMinutes === undefined
            ? 'Late minutes not set · treated as ≤30 min'
            : `Late by ${lateMinutes} min`}
          {'  ·  Tap LT to edit'}
        </Text>
      ) : null}
    </View>
  );
}

export default function AttendanceScreen() {
  const {
    staff: salaryStaff,
    attendanceRecords: salaryAttendanceRecords,
    salaryPayments,
    fromDate: salaryFromDate,
    toDate: salaryToDate,
    upsertStaff,
    refreshStaff,
    refreshAttendanceRange,
  } = useSalary();
  const [selectedDate, setSelectedDate] = useState(todayDateKey);
  const [items, setItems] = useState([]);
  const [draft, setDraft] = useState({});
  const [lateMinutesDraft, setLateMinutesDraft] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [calendarVisible, setCalendarVisible] = useState(false);
  const [addStaffVisible, setAddStaffVisible] = useState(false);
  const [historyStaff, setHistoryStaff] = useState(null);
  const [salaryDetailStaff, setSalaryDetailStaff] = useState(null);
  const [lateEditStaffId, setLateEditStaffId] = useState(null);
  const [lateMinutesInput, setLateMinutesInput] = useState('');
  const [adminCodeVisible, setAdminCodeVisible] = useState(
    FEATURES.ATTENDANCE_REQUIRE_ADMIN_SECRET === true,
  );
  const [adminCode, setAdminCode] = useState('');
  const [adminCodeSaving, setAdminCodeSaving] = useState(false);
  const [authorized, setAuthorized] = useState(
    FEATURES.ATTENDANCE_REQUIRE_ADMIN_SECRET !== true,
  );
  const [loadError, setLoadError] = useState('');
  const salaryStaffList = useMemo(
    () => salaryStaff.filter((person) => person.isActive !== false),
    [salaryStaff],
  );

  useEffect(() => {
    // TEMP-LOCAL-TEST: skip the admin-code flow while local attendance auth is disabled.
    if (FEATURES.ATTENDANCE_REQUIRE_ADMIN_SECRET !== true) {
      return undefined;
    }
    let active = true;
    getAdminCode()
      .then((code) => {
        if (active) {
          setAuthorized(!!code);
          setAdminCodeVisible(!code);
          if (!code) {
            setLoading(false);
          }
        }
      })
      .catch((error) => {
        console.error('Could not read the saved admin code:', error);
        if (active) {
          setLoadError('Could not read saved admin access. Please try again.');
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!authorized) {
      return undefined;
    }
    let active = true;

    getAttendance(selectedDate)
      .then((result) => {
        if (!result || !Array.isArray(result.items)) {
          throw new Error('The attendance response was not in the expected format.');
        }
        if (active) {
          const enrichedItems = result.items.map((item) => {
            const id = staffIdOf(item.staff);
            const storedStaff = salaryStaff.find(
              (person) => staffIdOf(person) === id,
            );
            const member = {
              ...item.staff,
              perDaySalary: Number(item.staff.perDaySalary) || 0,
              isMockData: false,
              salaryIsDemoFallback: false,
            };
            if (
              !storedStaff ||
              storedStaff.perDaySalary !== member.perDaySalary ||
              storedStaff.name !== member.name ||
              storedStaff.phone !== member.phone ||
              storedStaff.workType !== member.workType
            ) {
              upsertStaff(member);
            }
            return {
              ...item,
              staff: member,
              attendance: item.attendance || null,
            };
          });
          setItems(enrichedItems);
          setDraft(statusDraftFor(enrichedItems));
          setLateMinutesDraft(lateDraftFor(enrichedItems));
          setLoadError('');
        }
      })
      .catch(async (error) => {
        if (!active) {
          return;
        }
        if (
          error &&
          error.status === 401 &&
          FEATURES.ATTENDANCE_REQUIRE_ADMIN_SECRET === true
        ) {
          try {
            await clearAdminCode();
          } catch (storageError) {
            console.error('Could not clear the invalid admin code:', storageError);
          }
          setAuthorized(false);
          setAdminCodeVisible(true);
          setAdminCode('');
          return;
        }
        const message =
          (error && error.data && error.data.message) ||
          (error && error.message) ||
          'Could not load attendance.';
        setLoadError(message);
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [
    authorized,
    refreshKey,
    selectedDate,
    salaryStaff,
    upsertStaff,
  ]);

  const handleStatusSelect = useCallback((id, status) => {
    setDraft((current) => ({...current, [id]: status}));
    if (status !== 'late') {
      setLateMinutesDraft((current) => {
        const next = {...current};
        delete next[id];
        return next;
      });
    }
  }, []);

  function editLateMinutes(id) {
    setLateMinutesInput(
      lateMinutesDraft[id] === undefined ? '' : String(lateMinutesDraft[id]),
    );
    setLateEditStaffId(id);
  }

  function saveLateMinutes() {
    const trimmed = lateMinutesInput.trim();
    const parsed = trimmed ? parseLateMinutes(trimmed) : undefined;
    if (trimmed && (!Number.isInteger(parsed) || parsed < 0)) {
      Alert.alert('Invalid late minutes', 'Enter a whole number of minutes, or leave it blank.');
      return;
    }
    if (lateEditStaffId) {
      setLateMinutesDraft((current) => {
        const next = {...current};
        if (parsed === undefined) {
          delete next[lateEditStaffId];
        } else {
          next[lateEditStaffId] = parsed;
        }
        return next;
      });
    }
    setLateEditStaffId(null);
  }

  async function submitAdminCode() {
    if (FEATURES.ATTENDANCE_REQUIRE_ADMIN_SECRET !== true) {
      return;
    }
    if (!adminCode.trim()) {
      Alert.alert('Admin code required', 'Enter the admin code to continue.');
      return;
    }
    setAdminCodeSaving(true);
    try {
      await verifyAdminCode(adminCode.trim());
      setLoading(true);
      setLoadError('');
      setAuthorized(true);
      setAdminCodeVisible(false);
      setAdminCode('');
    } catch (error) {
      const message =
        (error && error.data && error.data.message) ||
        (error && error.message) ||
        'Could not verify the admin code.';
      Alert.alert('Admin access denied', message);
    } finally {
      setAdminCodeSaving(false);
    }
  }

  async function handleSave() {
    const entries = items.reduce((result, item) => {
      const id = staffIdOf(item.staff);
      if (draft[id]) {
        result.push({
          staffId: id,
          status: draft[id],
          lateMinutes: lateMinutesDraft[id],
          note: (item.attendance && item.attendance.note) || '',
        });
      }
      return result;
    }, []);

    if (entries.length === 0) {
      Alert.alert('No attendance marked', 'Select a status for at least one staff member.');
      return;
    }

    setSaving(true);
    try {
      await saveBulk(
        selectedDate,
        entries.map((entry) => ({
          staffId: entry.staffId,
          status: entry.status,
          lateMinutes: entry.status === 'late' ? entry.lateMinutes || 0 : 0,
          lateTime: '',
          note: entry.note,
        })),
      );
      const salaryRefreshed = await refreshAttendanceRange();
      Alert.alert(
        'Attendance saved',
        salaryRefreshed
          ? `Attendance for ${selectedDate} has been saved.`
          : `Attendance for ${selectedDate} was saved, but salary totals could not be refreshed. Pull to retry.`,
      );
      setLoading(true);
      setLoadError('');
      setRefreshKey((key) => key + 1);
      refreshAttendanceRange();
    } catch (error) {
      if (
        error &&
        error.status === 401 &&
        FEATURES.ATTENDANCE_REQUIRE_ADMIN_SECRET === true
      ) {
        try {
          await clearAdminCode();
        } catch (storageError) {
          console.error('Could not clear the invalid admin code:', storageError);
        }
        setAuthorized(false);
        setAdminCodeVisible(true);
        setAdminCode('');
      } else {
        const message =
          (error && error.data && error.data.message) ||
          (error && error.message) ||
          'Could not save attendance.';
        Alert.alert('Unable to save attendance', message);
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateStaff(payload) {
    try {
      const created = await createStaff(payload);
      upsertStaff({
        ...created,
        ...payload,
        isActive: created.isActive !== false,
        isMockData: false,
        salaryIsDemoFallback: false,
      });
      await refreshStaff();
      setLoading(true);
      setLoadError('');
      setRefreshKey((key) => key + 1);
    } catch (error) {
      if (
        error &&
        error.status === 401 &&
        FEATURES.ATTENDANCE_REQUIRE_ADMIN_SECRET === true
      ) {
        await clearAdminCode();
        setAuthorized(false);
        setAdminCodeVisible(true);
        setAdminCode('');
      }
      throw error;
    }
  }

  function chooseDate(day) {
    if (!day || !/^\d{4}-\d{2}-\d{2}$/.test(day.dateString)) {
      return;
    }
    if (day.dateString !== selectedDate) {
      setLoading(true);
      setLoadError('');
    }
    setSelectedDate(day.dateString);
    setCalendarVisible(false);
  }

  function retryLoad() {
    setLoading(true);
    setLoadError('');
    setRefreshKey((key) => key + 1);
  }

  const salaryRecordsForDisplay = useMemo(() => {
    const currentStaffIds = new Set(items.map((item) => staffIdOf(item.staff)));
    const otherDateRecords = salaryAttendanceRecords.filter(
      (record) =>
        record.date !== selectedDate ||
        !currentStaffIds.has(String(record.staffId || record.staff)),
    );
    const selectedDateRecords = items.reduce((records, item) => {
      const id = staffIdOf(item.staff);
      const status = draft[id] || (item.attendance && item.attendance.status);
      if (status) {
        records.push({
          staffId: id,
          date: selectedDate,
          status,
          lateMinutes: status === 'late'
            ? lateMinutesDraft[id] ?? (item.attendance && item.attendance.lateMinutes)
            : undefined,
          note: (item.attendance && item.attendance.note) || '',
        });
      }
      return records;
    }, []);
    return [...otherDateRecords, ...selectedDateRecords];
  }, [
    salaryAttendanceRecords,
    items,
    selectedDate,
    draft,
    lateMinutesDraft,
  ]);
  const salarySummaryByStaff = useMemo(
    () =>
      new Map(items.map((item) => [
        staffIdOf(item.staff),
        calcStaffSummary(
          item.staff,
          salaryRecordsForDisplay,
          salaryPayments,
          salaryFromDate,
          salaryToDate,
        ),
      ])),
    [items, salaryRecordsForDisplay, salaryPayments, salaryFromDate, salaryToDate],
  );

  const lateEditStaff = items.find(
    (item) => staffIdOf(item.staff) === lateEditStaffId,
  );
  const today = todayDateKey();

  function openSalaryDetails(staff) {
    setSalaryDetailStaff(staff);
  }

  function openSalaryDetailsFromHistory(staff) {
    setHistoryStaff(null);
    setSalaryDetailStaff(staff);
  }

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Choose attendance date, currently ${selectedDate}`}
          onPress={() => setCalendarVisible(true)}
          style={styles.dateChip}>
          <Ionicons name="calendar-outline" size={18} color={COLORS.accent} />
          <Text style={styles.dateText}>{selectedDate}</Text>
          <Ionicons name="chevron-down" size={16} color={COLORS.muted} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => setAddStaffVisible(true)}
          style={styles.addButton}>
          <Ionicons name="person-add-outline" size={17} color={COLORS.surface} />
          <Text style={styles.addButtonText}>Add Staff</Text>
        </Pressable>
      </View>

      {loading ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color={COLORS.accent} />
          <Text style={styles.stateText}>Loading attendance...</Text>
        </View>
      ) : loadError ? (
        <View style={styles.centerState}>
          <Text style={styles.errorText}>{loadError}</Text>
          <Pressable
            accessibilityRole="button"
            onPress={retryLoad}
            style={styles.retryButton}>
            <Text style={styles.retryText}>Try again</Text>
          </Pressable>
        </View>
      ) : items.length === 0 ? (
        <View style={styles.centerState}>
          <Ionicons name="people-outline" size={42} color={COLORS.muted} />
          <Text style={styles.emptyTitle}>No staff members yet</Text>
          <Text style={styles.stateText}>Add your team to start recording attendance.</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => setAddStaffVisible(true)}
            style={styles.emptyAddButton}>
            <Text style={styles.emptyAddText}>Add your first staff member</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => staffIdOf(item.staff)}
          renderItem={({item}) => (
            <AttendanceRow
              item={item}
              selectedStatus={draft[staffIdOf(item.staff)]}
              lateMinutes={lateMinutesDraft[staffIdOf(item.staff)]}
              salarySummary={salarySummaryByStaff.get(staffIdOf(item.staff))}
              onStatusSelect={handleStatusSelect}
              onLateMinutesEdit={editLateMinutes}
              onViewHistory={setHistoryStaff}
              onViewSalary={openSalaryDetails}
            />
          )}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={
            <Text style={styles.listHeading}>
              {items.length} {items.length === 1 ? 'staff member' : 'staff members'}
            </Text>
          }
        />
      )}

      {!loading && !loadError && items.length > 0 ? (
        <View style={styles.saveContainer}>
          <Pressable
            accessibilityRole="button"
            disabled={saving}
            onPress={handleSave}
            style={[styles.saveButton, saving && styles.disabledButton]}>
            {saving ? <ActivityIndicator color={COLORS.surface} /> : null}
            <Text style={styles.saveButtonText}>
              {saving ? 'Saving...' : 'Save Attendance'}
            </Text>
          </Pressable>
        </View>
      ) : null}

      <Modal
        visible={calendarVisible}
        animationType="fade"
        transparent
        onRequestClose={() => setCalendarVisible(false)}>
        <View style={styles.calendarBackdrop}>
          <View style={styles.calendarCard}>
            <View style={styles.calendarHeader}>
              <Text style={styles.calendarTitle}>Select date</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close calendar"
                onPress={() => setCalendarVisible(false)}
                hitSlop={8}
                style={styles.closeButton}>
                <Ionicons name="close" size={24} color={COLORS.muted} />
              </Pressable>
            </View>
            <Calendar
              current={selectedDate}
              maxDate={today}
              markedDates={{
                [selectedDate]: {
                  selected: true,
                  selectedColor: COLORS.accent,
                },
              }}
              onDayPress={chooseDate}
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
      </Modal>

      <AddStaffModal
        visible={addStaffVisible}
        onClose={() => setAddStaffVisible(false)}
        onCreate={handleCreateStaff}
      />

      <StaffHistoryScreen
        key={historyStaff ? staffIdOf(historyStaff) : 'staff-history'}
        visible={Boolean(historyStaff)}
        staff={historyStaff}
        onClose={() => setHistoryStaff(null)}
        onViewSalary={openSalaryDetailsFromHistory}
      />

      <StaffSalaryDetailScreen
        visible={Boolean(salaryDetailStaff)}
        staff={salaryDetailStaff}
        staffList={salaryStaffList}
        onClose={() => setSalaryDetailStaff(null)}
      />

      <FormModal
        visible={Boolean(lateEditStaff)}
        title={`Late arrival${lateEditStaff ? ` · ${lateEditStaff.staff.name}` : ''}`}
        subtitle="Enter minutes late. Leave blank to treat this as 30 minutes or less, with no deduction."
        onRequestClose={() => setLateEditStaffId(null)}
        footer={
          <Pressable
            accessibilityRole="button"
            onPress={saveLateMinutes}
            style={styles.verifyButton}>
            <Text style={styles.verifyText}>Done</Text>
          </Pressable>
        }>
        <Text style={styles.inputLabel}>Minutes late (optional)</Text>
        <TextInput
          accessibilityLabel="Minutes late"
          value={lateMinutesInput}
          onChangeText={(value) => setLateMinutesInput(value.replace(/[^\d]/g, ''))}
          placeholder="e.g. 35"
          keyboardType="number-pad"
          returnKeyType="done"
          onSubmitEditing={saveLateMinutes}
          style={styles.input}
        />
      </FormModal>

      {FEATURES.ATTENDANCE_REQUIRE_ADMIN_SECRET === true ? (
        <FormModal
          visible={adminCodeVisible}
          title="Admin Access"
          subtitle="Enter the restaurant admin code to open Attendance."
          onRequestClose={() => {}}
          footer={
            <Pressable
              accessibilityRole="button"
              disabled={adminCodeSaving}
              onPress={submitAdminCode}
              style={[styles.verifyButton, adminCodeSaving && styles.disabledButton]}>
              {adminCodeSaving ? <ActivityIndicator color={COLORS.surface} /> : null}
              <Text style={styles.verifyText}>
                {adminCodeSaving ? 'Verifying...' : 'Continue'}
              </Text>
            </Pressable>
          }>
          <Text style={styles.inputLabel}>Admin code</Text>
          <TextInput
            accessibilityLabel="Admin code"
            value={adminCode}
            onChangeText={setAdminCode}
            placeholder="Enter admin code"
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            editable={!adminCodeSaving}
            onSubmitEditing={submitAdminCode}
            returnKeyType="done"
            style={styles.input}
          />
        </FormModal>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.sm,
  },
  dateChip: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    paddingHorizontal: SPACING.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
  },
  dateText: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '700',
  },
  addButton: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.xs,
    paddingHorizontal: SPACING.md,
    backgroundColor: COLORS.accent,
    borderRadius: RADIUS.md,
  },
  addButtonText: {
    color: COLORS.surface,
    fontSize: 14,
    fontWeight: '700',
  },
  listContent: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.md,
  },
  listHeading: {
    marginBottom: SPACING.sm,
    color: COLORS.muted,
    fontSize: 13,
    fontWeight: '700',
  },
  staffCard: {
    marginBottom: SPACING.md,
    padding: SPACING.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
  },
  staffIdentity: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
  },
  staffIdentityPressed: {
    opacity: 0.65,
  },
  historyChevron: {
    marginLeft: SPACING.sm,
  },
  salaryDetails: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
    marginTop: SPACING.sm,
    paddingTop: SPACING.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.border,
  },
  salarySummaryText: {
    flex: 1,
    minWidth: 0,
    fontSize: 11,
    fontWeight: '700',
  },
  salaryButton: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.xs,
    paddingHorizontal: SPACING.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
  },
  salaryButtonText: {
    color: COLORS.accent,
    fontSize: 11,
    fontWeight: '700',
  },
  avatar: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.md,
    backgroundColor: COLORS.barTrack,
    borderRadius: 22,
  },
  avatarText: {
    color: COLORS.accent,
    fontSize: 18,
    fontWeight: '800',
  },
  staffDetails: {
    flex: 1,
    minWidth: 0,
  },
  staffName: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '800',
  },
  staffMeta: {
    marginTop: 2,
    color: COLORS.muted,
    fontSize: 13,
  },
  staffWorkType: {
    marginTop: 2,
    color: COLORS.muted,
    fontSize: 12,
  },
  statusRow: {
    flexDirection: 'row',
    gap: SPACING.xs,
    marginTop: SPACING.md,
  },
  statusButton: {
    flex: 1,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderRadius: RADIUS.sm,
  },
  statusText: {
    fontSize: 13,
    fontWeight: '800',
  },
  lateHint: {
    marginTop: SPACING.xs,
    color: COLORS.orders,
    fontSize: 11,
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
  emptyTitle: {
    marginTop: SPACING.md,
    color: COLORS.text,
    fontSize: 18,
    fontWeight: '800',
  },
  emptyAddButton: {
    marginTop: SPACING.lg,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    backgroundColor: COLORS.accent,
    borderRadius: RADIUS.md,
  },
  emptyAddText: {
    color: COLORS.surface,
    fontSize: 14,
    fontWeight: '700',
  },
  errorText: {
    color: COLORS.danger,
    fontSize: 14,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: SPACING.md,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
  },
  retryText: {
    color: COLORS.accent,
    fontWeight: '700',
  },
  saveContainer: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.md,
    backgroundColor: COLORS.background,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.border,
  },
  saveButton: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.accent,
    borderRadius: RADIUS.md,
  },
  saveButtonText: {
    color: COLORS.surface,
    fontSize: 15,
    fontWeight: '800',
  },
  disabledButton: {
    opacity: 0.65,
  },
  calendarBackdrop: {
    flex: 1,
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
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  verifyButton: {
    flex: 1,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.accent,
    borderRadius: RADIUS.sm,
  },
  verifyText: {
    color: COLORS.surface,
    fontSize: 14,
    fontWeight: '700',
  },
  inputLabel: {
    marginBottom: SPACING.sm,
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '600',
  },
  input: {
    minHeight: 48,
    paddingHorizontal: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    color: COLORS.text,
    fontSize: 16,
  },
});
