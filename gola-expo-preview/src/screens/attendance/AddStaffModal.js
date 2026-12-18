import React, {useState} from 'react';
import {Alert, Pressable, StyleSheet, Text, TextInput, View} from 'react-native';
import FormModal from '../../components/FormModal';
import {COLORS, RADIUS, SPACING} from '../../theme';

export default function AddStaffModal({visible, onClose, onCreate}) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [workType, setWorkType] = useState('');
  const [perDaySalary, setPerDaySalary] = useState('');
  const [saving, setSaving] = useState(false);

  function close() {
    if (saving) {
      return;
    }
    setName('');
    setPhone('');
    setWorkType('');
    setPerDaySalary('');
    onClose();
  }

  async function submit() {
    if (!name.trim() || !phone.trim()) {
      Alert.alert('Required fields', 'Enter both the staff name and phone number.');
      return;
    }
    const salary = Number(perDaySalary);
    if (!Number.isFinite(salary) || salary <= 0) {
      Alert.alert('Salary required', 'Enter a per-day salary greater than ₹0.');
      return;
    }

    setSaving(true);
    try {
      await onCreate({
        name: name.trim(),
        phone: phone.trim(),
        workType: workType.trim(),
        perDaySalary: salary,
      });
      setName('');
      setPhone('');
      setWorkType('');
      setPerDaySalary('');
      onClose();
    } catch (error) {
      const message =
        (error && error.data && error.data.message) ||
        (error && error.message) ||
        'Could not add this staff member.';
      Alert.alert('Unable to add staff', message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <FormModal
      visible={visible}
      title="Add Staff"
      subtitle="Enter the staff member's details."
      onRequestClose={close}
      footer={
        <>
          <Pressable
            accessibilityRole="button"
            disabled={saving}
            onPress={close}
            style={[styles.button, styles.cancelButton]}>
            <Text style={styles.cancelText}>Cancel</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            disabled={saving}
            onPress={submit}
            style={[styles.button, styles.createButton, saving && styles.disabledButton]}>
            <Text style={styles.createText}>{saving ? 'Adding...' : 'Add Staff'}</Text>
          </Pressable>
        </>
      }>
      <View>
        <Text style={styles.label}>Name *</Text>
        <TextInput
          accessibilityLabel="Staff name"
          value={name}
          onChangeText={setName}
          placeholder="Staff name"
          autoCapitalize="words"
          editable={!saving}
          style={styles.input}
        />
        <Text style={styles.label}>Phone *</Text>
        <TextInput
          accessibilityLabel="Staff phone number"
          value={phone}
          onChangeText={setPhone}
          placeholder="Phone number"
          keyboardType="phone-pad"
          editable={!saving}
          style={styles.input}
        />
        <Text style={styles.label}>Work type</Text>
        <TextInput
          accessibilityLabel="Staff work type"
          value={workType}
          onChangeText={setWorkType}
          placeholder="e.g. Kitchen, Service"
          autoCapitalize="words"
          editable={!saving}
          style={styles.input}
        />
        <Text style={styles.label}>Per Day Salary (₹) *</Text>
        <TextInput
          accessibilityLabel="Per day salary in rupees"
          value={perDaySalary}
          onChangeText={(value) => setPerDaySalary(value.replace(/[^\d.]/g, ''))}
          placeholder="e.g. 2000"
          keyboardType="decimal-pad"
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
    marginBottom: SPACING.md,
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
  createButton: {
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
  createText: {
    color: COLORS.surface,
    fontSize: 14,
    fontWeight: '700',
  },
});
