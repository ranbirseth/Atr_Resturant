import React, {useState} from 'react';
import {
  Alert,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {Calendar} from 'react-native-calendars';
import {Ionicons} from '@expo/vector-icons';

import FormModal from '../../components/FormModal';
import {formatSalaryDate, isValidDateKey} from './salaryCalculator';
import {COLORS, RADIUS, SPACING} from '../../theme';

function todayDateKey() {
  const now = new Date();
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('-');
}

function staffIdOf(staff) {
  return String(staff && (staff._id || staff.id));
}

export default function SalaryPaymentModal({
  visible,
  staffList,
  initialStaff,
  onClose,
  onSave,
}) {
  const [selectedStaffId, setSelectedStaffId] = useState(
    initialStaff ? staffIdOf(initialStaff) : '',
  );
  const [staffPickerVisible, setStaffPickerVisible] = useState(!initialStaff);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayDateKey);
  const [note, setNote] = useState('');
  const [calendarVisible, setCalendarVisible] = useState(false);
  const [saving, setSaving] = useState(false);
  const selectedStaff = staffList.find(
    (staff) => staffIdOf(staff) === selectedStaffId,
  );

  async function submit() {
    const numericAmount = Number(amount);
    if (!selectedStaff) {
      Alert.alert('Select staff', 'Choose a staff member for this payment.');
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount < 1) {
      Alert.alert('Invalid amount', 'Enter an amount of at least ₹1.');
      return;
    }
    if (!isValidDateKey(date)) {
      Alert.alert('Invalid date', 'Choose a valid payment date.');
      return;
    }

    setSaving(true);
    try {
      await onSave({
        staffId: selectedStaffId,
        amount: numericAmount,
        date,
        note: note.trim(),
      });
      onClose();
    } catch (error) {
      Alert.alert(
        'Unable to save payment',
        (error && error.message) || 'Could not save this salary payment.',
      );
    } finally {
      setSaving(false);
    }
  }

  function chooseDate(day) {
    if (day && isValidDateKey(day.dateString)) {
      setDate(day.dateString);
      setCalendarVisible(false);
    }
  }

  return (
    <FormModal
      visible={visible}
      title="Add Salary Payment"
      subtitle="Payment data is stored locally for this demo."
      onRequestClose={onClose}
      footer={
        <>
          <Pressable
            accessibilityRole="button"
            disabled={saving}
            onPress={onClose}
            style={[styles.footerButton, styles.cancelButton]}>
            <Text style={styles.cancelText}>Cancel</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            disabled={saving}
            onPress={submit}
            style={[styles.footerButton, styles.saveButton, saving && styles.disabled]}>
            <Text style={styles.saveText}>{saving ? 'Saving...' : 'Save Payment'}</Text>
          </Pressable>
        </>
      }>
      <View>
        <Text style={styles.label}>Staff member *</Text>
        <Pressable
          accessibilityRole="button"
          disabled={saving}
          onPress={() => setStaffPickerVisible((current) => !current)}
          style={styles.selectionButton}>
          <Text style={styles.selectionText}>
            {selectedStaff ? selectedStaff.name : 'Choose staff member'}
          </Text>
          <Ionicons
            name={staffPickerVisible ? 'chevron-up' : 'chevron-down'}
            size={18}
            color={COLORS.muted}
          />
        </Pressable>

        {staffPickerVisible ? (
          <View style={styles.staffPicker}>
            {staffList.length > 0 ? staffList.map((staff) => {
              const active = staffIdOf(staff) === selectedStaffId;
              return (
                <Pressable
                  key={staffIdOf(staff)}
                  accessibilityRole="button"
                  accessibilityState={{selected: active}}
                  onPress={() => {
                    setSelectedStaffId(staffIdOf(staff));
                    setStaffPickerVisible(false);
                  }}
                  style={[styles.staffOption, active && styles.staffOptionActive]}>
                  <Text style={[styles.staffOptionName, active && styles.staffOptionNameActive]}>
                    {staff.name}
                  </Text>
                  <Text style={styles.staffOptionRate}>
                    {staff.workType ? `${staff.workType} · ` : ''}
                    ₹{Number(staff.perDaySalary) || 0}/day
                  </Text>
                </Pressable>
              );
            }) : (
              <Text style={styles.emptyText}>No active staff available.</Text>
            )}
          </View>
        ) : null}

        <Text style={styles.label}>Amount (₹) *</Text>
        <TextInput
          accessibilityLabel="Salary payment amount"
          value={amount}
          onChangeText={(value) => setAmount(value.replace(/[^\d.]/g, ''))}
          placeholder="e.g. 2000"
          keyboardType="decimal-pad"
          editable={!saving}
          style={styles.input}
        />

        <Text style={styles.label}>Payment date *</Text>
        <Pressable
          accessibilityRole="button"
          disabled={saving}
          onPress={() => setCalendarVisible((current) => !current)}
          style={styles.dateButton}>
          <Ionicons name="calendar-outline" size={18} color={COLORS.accent} />
          <Text style={styles.dateText}>{formatSalaryDate(date)}</Text>
          <Ionicons
            name={calendarVisible ? 'chevron-up' : 'chevron-down'}
            size={16}
            color={COLORS.muted}
          />
        </Pressable>
        {calendarVisible ? (
          <View style={styles.calendarWrap}>
            <Calendar
              current={date}
              markedDates={{
                [date]: {selected: true, selectedColor: COLORS.accent},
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
        ) : null}

        <Text style={styles.label}>Note / remarks</Text>
        <TextInput
          accessibilityLabel="Payment note"
          value={note}
          onChangeText={setNote}
          placeholder="Optional"
          multiline
          editable={!saving}
          style={[styles.input, styles.noteInput]}
        />
      </View>
    </FormModal>
  );
}

const styles = StyleSheet.create({
  label: {
    marginBottom: SPACING.sm,
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '600',
  },
  selectionButton: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
    paddingHorizontal: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
  },
  selectionText: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '600',
  },
  staffPicker: {
    maxHeight: 190,
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    overflow: 'hidden',
  },
  staffOption: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: SPACING.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
  },
  staffOptionActive: {
    backgroundColor: COLORS.barTrack,
  },
  staffOptionName: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '700',
  },
  staffOptionNameActive: {
    color: COLORS.accent,
  },
  staffOptionRate: {
    marginTop: 2,
    color: COLORS.muted,
    fontSize: 11,
  },
  emptyText: {
    padding: SPACING.md,
    color: COLORS.muted,
    fontSize: 13,
  },
  input: {
    minHeight: 48,
    marginBottom: SPACING.md,
    paddingHorizontal: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    color: COLORS.text,
    fontSize: 16,
  },
  noteInput: {
    minHeight: 76,
    paddingTop: SPACING.md,
    textAlignVertical: 'top',
  },
  dateButton: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    marginBottom: SPACING.md,
    paddingHorizontal: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
  },
  dateText: {
    flex: 1,
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '600',
  },
  calendarWrap: {
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    overflow: 'hidden',
  },
  footerButton: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADIUS.sm,
  },
  cancelButton: {
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  saveButton: {
    backgroundColor: COLORS.accent,
  },
  cancelText: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '700',
  },
  saveText: {
    color: COLORS.surface,
    fontSize: 14,
    fontWeight: '700',
  },
  disabled: {
    opacity: 0.6,
  },
});
