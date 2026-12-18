import React, {useCallback, useEffect, useState} from 'react';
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
import FormModal from '../../components/FormModal';
import {FEATURES} from '../../config/featureFlags';
import {COLORS, RADIUS, SPACING} from '../../theme';

const STATUS_OPTIONS = [
  {key: 'present', label: 'P', name: 'Present', color: COLORS.revenue},
  {key: 'absent', label: 'A', name: 'Absent', color: COLORS.danger},
  {key: 'half-day', label: 'H', name: 'Half-day', color: COLORS.pending},
  {key: 'leave', label: 'L', name: 'Leave', color: COLORS.muted},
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

function AttendanceRow({item, selectedStatus, onStatusSelect, onViewHistory}) {
  const {staff} = item;
  const initial = (staff.name || '?').trim().charAt(0).toUpperCase() || '?';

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
      <View style={styles.statusRow}>
        {STATUS_OPTIONS.map((option) => {
          const active = selectedStatus === option.key;
          return (
            <Pressable
              key={option.key}
              accessibilityRole="button"
              accessibilityLabel={`${option.name} for ${staff.name}`}
              accessibilityState={{selected: active}}
              onPress={() => onStatusSelect(staffIdOf(staff), option.key)}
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
    </View>
  );
}

export default function AttendanceScreen() {
  const [selectedDate, setSelectedDate] = useState(todayDateKey);
  const [items, setItems] = useState([]);
  const [draft, setDraft] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [calendarVisible, setCalendarVisible] = useState(false);
  const [addStaffVisible, setAddStaffVisible] = useState(false);
  const [historyStaff, setHistoryStaff] = useState(null);
  const [adminCodeVisible, setAdminCodeVisible] = useState(
    FEATURES.ATTENDANCE_REQUIRE_ADMIN_SECRET === true,
  );
  const [adminCode, setAdminCode] = useState('');
  const [adminCodeSaving, setAdminCodeSaving] = useState(false);
  const [authorized, setAuthorized] = useState(
    FEATURES.ATTENDANCE_REQUIRE_ADMIN_SECRET !== true,
  );
  const [loadError, setLoadError] = useState('');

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
          setItems(result.items);
          setDraft(
            result.items.reduce((statuses, item) => {
              const id = staffIdOf(item.staff);
              if (item.attendance && item.attendance.status) {
                statuses[id] = item.attendance.status;
              }
              return statuses;
            }, {}),
          );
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
  }, [authorized, refreshKey, selectedDate]);

  const handleStatusSelect = useCallback((id, status) => {
    setDraft((current) => ({...current, [id]: status}));
  }, []);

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
      await saveBulk(selectedDate, entries);
      Alert.alert('Attendance saved', `Attendance for ${selectedDate} has been saved.`);
      setLoading(true);
      setLoadError('');
      setRefreshKey((key) => key + 1);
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
      await createStaff(payload);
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

  const today = todayDateKey();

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
              onStatusSelect={handleStatusSelect}
              onViewHistory={setHistoryStaff}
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
      />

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
    gap: SPACING.sm,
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
    fontSize: 14,
    fontWeight: '800',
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
