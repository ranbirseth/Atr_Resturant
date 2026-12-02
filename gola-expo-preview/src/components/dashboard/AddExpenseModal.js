import React, {useState} from 'react';
import {Alert, Pressable, StyleSheet, Text, TextInput, View} from 'react-native';
import FormModal from '../FormModal';
import {addStockExpense} from '../../api/stockExpenseService';
import {COLORS, RADIUS, SPACING} from '../../theme';

export default function AddExpenseModal({visible, date, onClose, onSaved}) {
  const [amount, setAmount] = useState('');
  const [saving, setSaving] = useState(false);

  async function saveExpense() {
    const parsedAmount = Number(amount);
    if (amount.trim() === '' || !Number.isFinite(parsedAmount) || parsedAmount < 0) {
      Alert.alert('Invalid amount', 'Enter a valid amount of ₹0 or more.');
      return;
    }

    setSaving(true);
    try {
      await addStockExpense(parsedAmount, date);
      setAmount('');
      onClose();
      onSaved();
    } catch (error) {
      const message =
        (error && error.data && error.data.message) ||
        (error && error.message) ||
        'Could not save the stock expense.';
      Alert.alert('Unable to save expense', message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <FormModal
      visible={visible}
      title="Add Stock Expense"
      subtitle={`Expense date: ${date}`}
      onRequestClose={onClose}
      footer={
        <>
          <Pressable
            accessibilityRole="button"
            disabled={saving}
            onPress={onClose}
            style={[styles.button, styles.cancelButton]}>
            <Text style={styles.cancelText}>Cancel</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            disabled={saving}
            onPress={saveExpense}
            style={[styles.button, styles.saveButton, saving && styles.disabledButton]}>
            <Text style={styles.saveText}>{saving ? 'Saving...' : 'Save'}</Text>
          </Pressable>
        </>
      }>
      <View>
        <Text style={styles.label}>Amount (₹)</Text>
        <TextInput
          accessibilityLabel="Stock expense amount in rupees"
          value={amount}
          onChangeText={setAmount}
          placeholder="0.00"
          keyboardType="decimal-pad"
          returnKeyType="done"
          editable={!saving}
          style={styles.input}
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
  input: {
    minHeight: 48,
    paddingHorizontal: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    color: COLORS.text,
    fontSize: 16,
  },
  button: {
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
  disabledButton: {
    opacity: 0.6,
  },
  cancelText: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '700',
  },
  saveText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
});
