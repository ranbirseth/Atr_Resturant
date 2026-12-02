import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import StatCard from './StatCard';
import {COLORS, RADIUS, SPACING} from '../../theme';

export default function StockExpenseCard({
  width,
  value,
  hint,
  onPress,
  onAddPress,
}) {
  return (
    <View style={[styles.wrapper, {width: width}]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="View stock expenses by date"
        onPress={onPress}
        style={styles.cardPressable}>
        <StatCard
          label="Stock Cost"
          value={value}
          accent={COLORS.accent}
          hint={hint}
          style={styles.statCard}
        />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Add stock expense"
        onPress={onAddPress}
        hitSlop={6}
        style={styles.addButton}>
        <Text style={styles.addText}>+</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'relative',
  },
  cardPressable: {
    flex: 1,
  },
  statCard: {
    flex: 1,
    paddingRight: SPACING.xl * 2,
  },
  addButton: {
    position: 'absolute',
    top: SPACING.md,
    right: SPACING.md,
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.accent,
  },
  addText: {
    marginTop: -2,
    color: '#ffffff',
    fontSize: 24,
    fontWeight: '500',
    lineHeight: 28,
  },
});
