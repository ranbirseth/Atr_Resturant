import React from 'react';
import {Calendar} from 'react-native-calendars';
import {Modal, Pressable, StyleSheet, Text, View} from 'react-native';
import {COLORS, RADIUS, SPACING} from '../../theme';

export default function ExpenseCalendarModal({
  visible,
  selectedDate,
  onClose,
  onDateSelect,
  autoCloseOnSelect = false,
  title = 'Stock Expense Date',
  selectedSummary,
}) {
  const markedDates = {
    [selectedDate]: {
      selected: true,
      selectedColor: COLORS.accent,
    },
  };

  function selectDay(day) {
    if (!day || !/^\d{4}-\d{2}-\d{2}$/.test(day.dateString)) {
      return;
    }
    onDateSelect(day.dateString);
    if (autoCloseOnSelect) {
      onClose();
    }
  }

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent
      onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.header}>
            <Text style={styles.title}>{title}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close calendar"
              onPress={onClose}
              hitSlop={8}
              style={styles.closeButton}>
              <Text style={styles.closeText}>X</Text>
            </Pressable>
          </View>
          <Calendar
            current={selectedDate}
            markedDates={markedDates}
            onDayPress={selectDay}
            enableSwipeMonths
            theme={{
              todayTextColor: COLORS.accent,
              selectedDayBackgroundColor: COLORS.accent,
              arrowColor: COLORS.accent,
              textMonthFontWeight: '700',
              textDayHeaderFontWeight: '600',
            }}
          />
          {selectedSummary ? (
            <Text style={styles.selectedSummary}>{selectedSummary}</Text>
          ) : null}
          <Text style={styles.timezoneNote}>Dates follow the restaurant&apos;s IST calendar.</Text>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: SPACING.lg,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
  },
  card: {
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
    padding: SPACING.md,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.sm,
    paddingLeft: SPACING.xs,
  },
  title: {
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
  closeText: {
    color: COLORS.muted,
    fontSize: 28,
    lineHeight: 32,
  },
  timezoneNote: {
    marginTop: SPACING.sm,
    paddingHorizontal: SPACING.xs,
    color: COLORS.muted,
    fontSize: 12,
  },
  selectedSummary: {
    marginTop: SPACING.sm,
    paddingHorizontal: SPACING.xs,
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '700',
  },
});
