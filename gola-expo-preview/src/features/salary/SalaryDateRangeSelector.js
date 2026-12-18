import React, {useState} from 'react';
import {Modal, Pressable, StyleSheet, Text, View} from 'react-native';
import {Calendar} from 'react-native-calendars';
import {Ionicons} from '@expo/vector-icons';

import {formatSalaryDate, isValidDateKey} from './salaryCalculator';
import {COLORS, RADIUS, SPACING} from '../../theme';

export default function SalaryDateRangeSelector({fromDate, toDate, onChange}) {
  const [activeField, setActiveField] = useState(null);
  const [calendarDate, setCalendarDate] = useState('');
  const currentDate = calendarDate || (activeField === 'from' ? fromDate : toDate);

  function chooseDate(day) {
    if (!day || !isValidDateKey(day.dateString)) {
      return;
    }

    if (activeField === 'from') {
      onChange(day.dateString, toDate && day.dateString > toDate ? '' : toDate);
    } else {
      onChange(fromDate && day.dateString < fromDate ? '' : fromDate, day.dateString);
    }
    setActiveField(null);
    setCalendarDate('');
  }

  function openCalendar(field) {
    setCalendarDate(field === 'from' ? fromDate : toDate);
    setActiveField(field);
  }

  return (
    <View>
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          onPress={() => openCalendar('from')}
          style={styles.dateChip}>
          <Ionicons name="calendar-outline" size={16} color={COLORS.accent} />
          <Text style={styles.dateText} numberOfLines={1}>
            {fromDate ? `From ${formatSalaryDate(fromDate)}` : 'From'}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => openCalendar('to')}
          style={styles.dateChip}>
          <Ionicons name="calendar-outline" size={16} color={COLORS.accent} />
          <Text style={styles.dateText} numberOfLines={1}>
            {toDate ? `To ${formatSalaryDate(toDate)}` : 'To'}
          </Text>
        </Pressable>
        {fromDate || toDate ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => onChange('', '')}
            style={styles.clearButton}>
            <Text style={styles.clearText}>Clear</Text>
          </Pressable>
        ) : null}
      </View>
      <Text style={styles.rangeLabel}>
        Period: {fromDate ? formatSalaryDate(fromDate) : 'Start'} – {toDate ? formatSalaryDate(toDate) : 'End'}
      </Text>

      <Modal
        visible={Boolean(activeField)}
        animationType="fade"
        transparent
        onRequestClose={() => setActiveField(null)}>
        <View style={styles.backdrop}>
          <View style={styles.calendarCard}>
            <View style={styles.calendarHeader}>
              <Text style={styles.calendarTitle}>
                Select {activeField === 'from' ? 'start' : 'end'} date
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close date picker"
                onPress={() => setActiveField(null)}
                hitSlop={8}
                style={styles.closeButton}>
                <Ionicons name="close" size={22} color={COLORS.muted} />
              </Pressable>
            </View>
            <Calendar
              current={currentDate || new Date().toISOString().slice(0, 10)}
              markedDates={{
                [currentDate]: {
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
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  dateChip: {
    flex: 1,
    minWidth: 0,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
    paddingHorizontal: SPACING.sm,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
  },
  dateText: {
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
  rangeLabel: {
    marginTop: SPACING.sm,
    color: COLORS.muted,
    fontSize: 12,
  },
  backdrop: {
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
    fontSize: 17,
    fontWeight: '800',
  },
  closeButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
