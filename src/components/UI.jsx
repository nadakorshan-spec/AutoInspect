import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
  Platform,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS, SPACING, SHADOW } from '../constants/theme';
import { formatDateYYYYMMDD, parseYYYYMMDD } from '../constants/validation';

export function ScreenContainer({ children, scroll = true, contentStyle }) {
  if (scroll) {
    return (
      <ScrollView
        style={styles.screen}
        contentContainerStyle={[styles.content, contentStyle]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {children}
      </ScrollView>
    );
  }
  return <View style={[styles.screen, styles.content, contentStyle]}>{children}</View>;
}

export function Card({ children, style }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function SectionTitle({ title, subtitle, right }) {
  return (
    <View style={styles.sectionHeader}>
      <View style={{ flex: 1 }}>
        <Text style={styles.sectionTitle}>{title}</Text>
        {subtitle ? <Text style={styles.sectionSubtitle}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
}

export function FieldLabel({ label, required }) {
  return (
    <Text style={styles.label}>
      {label}
      {required ? <Text style={{ color: COLORS.error }}> *</Text> : null}
    </Text>
  );
}

export function Input({ label, required, error, style, ...props }) {
  return (
    <View style={styles.field}>
      {label ? <FieldLabel label={label} required={required} /> : null}
      <TextInput
        style={[styles.input, error && styles.inputError, style]}
        placeholderTextColor="#A39EB2"
        {...props}
      />
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
}

export function DateField({
  label,
  required,
  value,
  onChange,
  placeholder = 'YYYY-MM-DD',
  error,
  maximumDate,
  minimumDate,
}) {
  const [show, setShow] = useState(false);

  // Parse existing stored value (YYYY-MM-DD) as a local date to avoid timezone shifts.
  const currentDate = value ? parseYYYYMMDD(value) : new Date();

  const onPickerChange = (event, selectedDate) => {
    // Android fires dismiss with type 'dismissed'; iOS keeps picker open.
    if (Platform.OS === 'android') {
      setShow(false);
    }
    if (event?.type === 'dismissed') return;
    if (selectedDate) {
      // Store as YYYY-MM-DD using local date parts (no timezone shift).
      onChange(formatDateYYYYMMDD(selectedDate));
    }
  };

  return (
    <View style={styles.field}>
      {label ? <FieldLabel label={label} required={required} /> : null}
      <Pressable
        onPress={() => setShow(true)}
        style={[styles.input, styles.dateInput, error && styles.inputError]}
      >
        <Text style={[styles.dateText, !value && styles.datePlaceholder]}>
          {value || placeholder}
        </Text>
        <Ionicons name="calendar-outline" size={20} color={COLORS.primary} />
      </Pressable>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      {show ? (
        <View>
          <DateTimePicker
            value={currentDate}
            mode="date"
            display={Platform.OS === 'ios' ? 'spinner' : 'default'}
            onChange={onPickerChange}
            maximumDate={maximumDate}
            minimumDate={minimumDate}
          />
          {Platform.OS === 'ios' ? (
            <Pressable style={styles.dateDoneBtn} onPress={() => setShow(false)}>
              <Text style={styles.dateDoneText}>Done</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

export function DateTimeField({
  label,
  required,
  value, // Date object or null
  onChange,
  placeholder = 'Select date & time',
  error,
  minimumDate,
}) {
  const [mode, setMode] = useState(null); // 'date' | 'time' | null
  const [pending, setPending] = useState(null); // holds picked date until time chosen (Android)

  const current = value instanceof Date ? value : new Date();

  const formatDateTime = (d) => {
    if (!(d instanceof Date) || Number.isNaN(d.getTime())) return '';
    const date = formatDateYYYYMMDD(d);
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${date} ${hh}:${mm}`;
  };

  const onPickerChange = (event, selectedDate) => {
    if (event?.type === 'dismissed') {
      setMode(null);
      setPending(null);
      return;
    }
    if (!selectedDate) return;

    if (Platform.OS === 'android') {
      if (mode === 'date') {
        // Keep the picked date, then ask for time.
        const base = value instanceof Date ? new Date(value) : new Date();
        base.setFullYear(selectedDate.getFullYear(), selectedDate.getMonth(), selectedDate.getDate());
        setPending(base);
        setMode('time');
        return;
      }
      if (mode === 'time') {
        const base = pending || (value instanceof Date ? new Date(value) : new Date());
        base.setHours(selectedDate.getHours(), selectedDate.getMinutes(), 0, 0);
        setMode(null);
        setPending(null);
        onChange(base);
        return;
      }
    } else {
      // iOS datetime spinner gives full date+time in one go.
      const next = new Date(selectedDate);
      next.setSeconds(0, 0);
      onChange(next);
    }
  };

  const display = value instanceof Date ? formatDateTime(value) : '';

  return (
    <View style={styles.field}>
      {label ? <FieldLabel label={label} required={required} /> : null}
      <Pressable
        onPress={() => {
          if (Platform.OS === 'android') setMode('date');
          else setMode('datetime');
        }}
        style={[styles.input, styles.dateInput, error && styles.inputError]}
      >
        <Text style={[styles.dateText, !display && styles.datePlaceholder]}>
          {display || placeholder}
        </Text>
        <Ionicons name="calendar-outline" size={20} color={COLORS.primary} />
      </Pressable>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      {mode ? (
        <View>
          <DateTimePicker
            value={pending || current}
            mode={Platform.OS === 'ios' ? 'datetime' : mode}
            display={Platform.OS === 'ios' ? 'spinner' : 'default'}
            onChange={onPickerChange}
            minimumDate={minimumDate}
          />
          {Platform.OS === 'ios' ? (
            <Pressable style={styles.dateDoneBtn} onPress={() => setMode(null)}>
              <Text style={styles.dateDoneText}>Done</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

export function PrimaryButton({ title, onPress, variant = 'primary', disabled, loading, icon, style }) {
  const bg =
    variant === 'danger'
      ? COLORS.error
      : variant === 'secondary'
      ? COLORS.lavender
      : variant === 'ghost'
      ? 'transparent'
      : COLORS.primary;
  const textColor =
    variant === 'secondary' ? COLORS.primary : variant === 'ghost' ? COLORS.primary : '#FFFFFF';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg, borderColor: variant === 'ghost' ? COLORS.primary : 'transparent', borderWidth: variant === 'ghost' ? 1.5 : 0 },
        (disabled || loading) && { opacity: 0.6 },
        pressed && { opacity: 0.85 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={textColor} />
      ) : (
        <View style={styles.buttonInner}>
          {icon ? <Ionicons name={icon} size={18} color={textColor} style={{ marginRight: 8 }} /> : null}
          <Text style={[styles.buttonText, { color: textColor }]}>{title}</Text>
        </View>
      )}
    </Pressable>
  );
}

export function Chip({ label, selected, onPress, color, style }) {
  const activeBg = color || COLORS.primary;
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.chip,
        selected && { backgroundColor: activeBg, borderColor: activeBg },
        style,
      ]}
    >
      <Text style={[styles.chipText, selected && { color: '#FFFFFF' }]}>{label}</Text>
    </Pressable>
  );
}

export function ChipGroup({ label, options, value, onChange, required }) {
  return (
    <View style={styles.field}>
      {label ? <FieldLabel label={label} required={required} /> : null}
      <View style={styles.chipRow}>
        {options.map((opt) => (
          <Chip
            key={opt}
            label={opt}
            selected={value === opt}
            onPress={() => onChange(opt)}
          />
        ))}
      </View>
    </View>
  );
}

export function EmptyState({ icon = 'file-tray-outline', title, message, actionLabel, onAction }) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIconWrap}>
        <Ionicons name={icon} size={34} color={COLORS.primary} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      {message ? <Text style={styles.emptyMessage}>{message}</Text> : null}
      {actionLabel && onAction ? (
        <PrimaryButton title={actionLabel} onPress={onAction} style={{ marginTop: 14, paddingHorizontal: 24 }} />
      ) : null}
    </View>
  );
}

export function LoadingBlock({ message = 'Loading...' }) {
  return (
    <View style={styles.loading}>
      <ActivityIndicator size="large" color={COLORS.primary} />
      <Text style={styles.loadingText}>{message}</Text>
    </View>
  );
}

export function StatusBadge({ label, tone = 'neutral' }) {
  const map = {
    success: { bg: COLORS.mint, fg: COLORS.success },
    danger: { bg: COLORS.softRed, fg: COLORS.error },
    warning: { bg: '#FFF3DB', fg: '#B26A00' },
    neutral: { bg: COLORS.lavender, fg: COLORS.primary },
    muted: { bg: '#F0EEF5', fg: COLORS.muted },
  };
  const c = map[tone] || map.neutral;
  return (
    <View style={[styles.badge, { backgroundColor: c.bg }]}>
      <Text style={[styles.badgeText, { color: c.fg }]}>{label}</Text>
    </View>
  );
}

export function InfoRow({ label, value }) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value ?? '-'}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: SPACING.md, paddingBottom: 40 },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    ...SHADOW,
  },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 },
  sectionTitle: { fontSize: 20, fontWeight: '800', color: COLORS.darkText },
  sectionSubtitle: { fontSize: 13, color: COLORS.muted, marginTop: 4, lineHeight: 18 },
  field: { marginBottom: 14 },
  label: { fontSize: 14, fontWeight: '700', color: COLORS.darkText, marginBottom: 6 },
  input: {
    backgroundColor: '#FBFAFE',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    paddingHorizontal: 14,
    paddingVertical: 13,
    fontSize: 15,
    color: COLORS.darkText,
  },
  inputError: { borderColor: COLORS.error },
  errorText: { color: COLORS.error, fontSize: 12, marginTop: 4 },
  dateInput: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dateText: { fontSize: 15, color: COLORS.darkText },
  datePlaceholder: { color: '#A39EB2' },
  dateDoneBtn: {
    alignSelf: 'flex-end',
    marginTop: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: COLORS.lavender,
    borderRadius: RADIUS.sm,
  },
  dateDoneText: { color: COLORS.primary, fontWeight: '700', fontSize: 13 },
  button: {
    borderRadius: RADIUS.md,
    paddingVertical: 14,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  buttonInner: { flexDirection: 'row', alignItems: 'center' },
  buttonText: { fontSize: 15, fontWeight: '800' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: RADIUS.pill,
    backgroundColor: '#F3F0FA',
    borderWidth: 1,
    borderColor: '#E7E1F6',
  },
  chipText: { color: COLORS.darkText, fontWeight: '600', fontSize: 13 },
  empty: { alignItems: 'center', paddingVertical: 36, paddingHorizontal: 20 },
  emptyIconWrap: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: COLORS.lavender,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: { fontSize: 18, fontWeight: '800', color: COLORS.darkText, textAlign: 'center' },
  emptyMessage: { fontSize: 14, color: COLORS.muted, textAlign: 'center', marginTop: 6, lineHeight: 20 },
  loading: { paddingVertical: 40, alignItems: 'center', justifyContent: 'center' },
  loadingText: { marginTop: 10, color: COLORS.muted, fontSize: 14 },
  badge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: RADIUS.pill, alignSelf: 'flex-start' },
  badgeText: { fontSize: 12, fontWeight: '700' },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: '#F0ECF7',
  },
  infoLabel: { fontSize: 14, color: COLORS.muted, flex: 1, paddingRight: 10 },
  infoValue: { fontSize: 14, color: COLORS.darkText, fontWeight: '600', flex: 1, textAlign: 'right' },
});
