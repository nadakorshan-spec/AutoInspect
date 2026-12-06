import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, Alert, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { signInAnonymously } from 'firebase/auth';
import { auth, isFirebaseConfigured } from '../../services/firebaseConfig';
import {
  subscribeInspectionReports,
  addInspectionReport,
  updateInspectionReport,
  deleteInspectionReport,
} from '../../services/inspectionService';
import { validateInspection } from '../../constants/validation';
import { COLORS, RADIUS, SPACING, SHADOW } from '../../constants/theme';
import {
  ScreenContainer,
  Card,
  SectionTitle,
  Input,
  DateField,
  PrimaryButton,
  ChipGroup,
  EmptyState,
  LoadingBlock,
  StatusBadge,
} from '../../components/UI';

const INSPECTION_TYPES = [
  'General Inspection',
  'Body Inspection',
  'Engine Inspection',
  'Electrical Inspection',
  'Brake Inspection',
  'Safety Inspection',
];
const CONDITIONS = ['Excellent', 'Good', 'Fair', 'Poor'];
const SEVERITIES = ['None', 'Minor', 'Moderate', 'Major'];
const RESULTS = ['Passed', 'Failed', 'Pending'];

const emptyForm = {
  title: '',
  vehicleRef: '',
  inspectionType: 'General Inspection',
  inspectorName: '',
  inspectionDate: '',
  condition: 'Good',
  severity: 'None',
  result: 'Pending',
  notes: '',
};

export default function InspectionsScreen() {
  const [reports, setReports] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authReady, setAuthReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');

  // Sign in anonymously (Lesson 13 pattern) so Firestore rules can require auth.
  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setLoading(false);
      setError('Inspection reports are unavailable right now. Please try again later.');
      return;
    }

    let mounted = true;
    signInAnonymously(auth)
      .then(() => {
        if (mounted) setAuthReady(true);
      })
      .catch((e) => {
        console.log('Firebase auth error:', e);
        if (mounted) {
          setError('Could not connect right now. Please check your internet connection and try again.');
          setLoading(false);
        }
      });

    return () => {
      mounted = false;
    };
  }, []);

  // Subscribe to Firestore collection in real time once auth is ready.
  useEffect(() => {
    if (!authReady) return;
    const unsub = subscribeInspectionReports(
      (data) => {
        setReports(data);
        setLoading(false);
        setError('');
      },
      (e) => {
        console.log('Firestore snapshot error:', e);
        setError('Could not load inspection reports. Please check your connection and try again.');
        setLoading(false);
      }
    );
    return unsub;
  }, [authReady]);

  function onChange(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function resetForm() {
    setForm(emptyForm);
    setEditingId(null);
    setFormError('');
  }

  function startEdit(report) {
    setEditingId(report.id);
    setForm({
      title: report.title || '',
      vehicleRef: report.vehicleRef || '',
      inspectionType: report.inspectionType || 'General Inspection',
      inspectorName: report.inspectorName || '',
      inspectionDate: report.inspectionDate || '',
      condition: report.condition || 'Good',
      severity: report.severity || 'None',
      result: report.result || 'Pending',
      notes: report.notes || '',
    });
    setFormError('');
  }

  async function handleSave() {
    if (!isFirebaseConfigured) {
      Alert.alert('Unavailable', 'Inspection reports are unavailable right now. Please try again later.');
      return;
    }
    const err = validateInspection(form);
    if (err) {
      setFormError(err);
      Alert.alert('Invalid input', err);
      return;
    }

    setBusy(true);
    try {
      if (editingId) {
        // UPDATE using Firestore document ID
        await updateInspectionReport(editingId, form);
        Alert.alert('Updated', 'Inspection report updated successfully.');
      } else {
        // CREATE
        await addInspectionReport(form);
        Alert.alert('Saved', 'Inspection report added to Firestore.');
      }
      resetForm();
    } catch (e) {
      console.log('Save inspection error:', e);
      Alert.alert('Error', 'Could not save the report. Please check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  function confirmDelete(report) {
    Alert.alert(
      'Delete report',
      `Delete "${report.title}"? This removes it from Firestore.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteInspectionReport(report.id);
              if (editingId === report.id) resetForm();
              Alert.alert('Deleted', 'Inspection report deleted.');
            } catch (e) {
              console.log('Delete inspection error:', e);
              Alert.alert('Error', 'Could not delete the report. Please check your connection and try again.');
            }
          },
        },
      ]
    );
  }

  function resultTone(result) {
    if (result === 'Passed') return 'success';
    if (result === 'Failed') return 'danger';
    return 'warning';
  }

  function severityTone(severity) {
    if (severity === 'Major') return 'danger';
    if (severity === 'Moderate') return 'warning';
    if (severity === 'Minor') return 'neutral';
    return 'muted';
  }

  return (
    <ScreenContainer>
      {error ? (
        <View style={styles.errorBox}>
          <Ionicons name="cloud-offline-outline" size={20} color={COLORS.error} />
          <Text style={styles.errorBoxText}>{error}</Text>
        </View>
      ) : null}

      <Card>
        <SectionTitle
          title={editingId ? 'Edit Inspection Report' : 'New Inspection Report'}
          subtitle={editingId ? 'Update the details below and save your changes.' : 'Record the inspection details below.'}
        />
        {formError ? <Text style={styles.formError}>{formError}</Text> : null}

        <Input label="Report Title" required value={form.title} onChangeText={(v) => onChange('title', v)} placeholder="e.g. Pre-delivery check" />
        <Input
          label="Vehicle Reference"
          required
          value={form.vehicleRef}
          onChangeText={(v) => onChange('vehicleRef', v)}
          placeholder="e.g. Toyota Corolla 12-345-67"
        />

        <ChipGroup label="Inspection Type" required options={INSPECTION_TYPES} value={form.inspectionType} onChange={(v) => onChange('inspectionType', v)} />
        <Input label="Inspector Name" required value={form.inspectorName} onChangeText={(v) => onChange('inspectorName', v)} placeholder="e.g. Ahmad Ali" />
        <DateField
          label="Inspection Date"
          required
          value={form.inspectionDate}
          onChange={(v) => onChange('inspectionDate', v)}
          maximumDate={form.result !== 'Pending' ? new Date() : undefined}
        />
        <ChipGroup label="Condition" required options={CONDITIONS} value={form.condition} onChange={(v) => onChange('condition', v)} />
        <ChipGroup label="Severity" required options={SEVERITIES} value={form.severity} onChange={(v) => onChange('severity', v)} />
        <ChipGroup label="Result" required options={RESULTS} value={form.result} onChange={(v) => onChange('result', v)} />
        <Input
          label="Notes"
          required
          value={form.notes}
          onChangeText={(v) => onChange('notes', v)}
          placeholder="Short observation about the inspection..."
          multiline
          style={{ minHeight: 90, textAlignVertical: 'top' }}
        />

        <PrimaryButton
          title={editingId ? 'Update Report' : 'Save Report'}
          onPress={handleSave}
          loading={busy}
          icon={editingId ? 'save-outline' : 'cloud-upload-outline'}
          disabled={!isFirebaseConfigured}
        />
        {editingId ? <PrimaryButton title="Cancel edit" variant="ghost" onPress={resetForm} style={{ marginTop: 8 }} /> : null}
      </Card>

      <SectionTitle title="Saved Reports" subtitle={`${reports.length} total`} />

      {loading ? (
        <LoadingBlock message="Loading inspection reports..." />
      ) : reports.length === 0 ? (
        <EmptyState
          icon="clipboard-outline"
          title="No inspection reports"
          message="New reports will appear here after you save them."
        />
      ) : (
        reports.map((report) => (
          <View key={report.id} style={styles.reportCard}>
            <View style={styles.reportTop}>
              <View style={{ flex: 1 }}>
                <Text style={styles.reportTitle}>{report.title}</Text>
                <Text style={styles.reportRef}>{report.vehicleRef}</Text>
              </View>
              <StatusBadge label={report.result} tone={resultTone(report.result)} />
            </View>

            <View style={styles.badgeRow}>
              <StatusBadge label={report.inspectionType} tone="neutral" />
              <StatusBadge label={`Severity: ${report.severity}`} tone={severityTone(report.severity)} />
              <StatusBadge label={report.condition} tone="muted" />
            </View>

            <View style={styles.metaBlock}>
              <MetaLine icon="person-outline" text={`Inspector: ${report.inspectorName}`} />
              <MetaLine icon="calendar-outline" text={`Date: ${report.inspectionDate}`} />
              <MetaLine icon="document-text-outline" text={report.notes} />
            </View>

            <View style={styles.actionsRow}>
              <ActionBtn label="Edit" icon="create-outline" onPress={() => startEdit(report)} />
              <ActionBtn label="Delete" icon="trash-outline" danger onPress={() => confirmDelete(report)} />
            </View>
          </View>
        ))
      )}
    </ScreenContainer>
  );
}

function MetaLine({ icon, text, muted }) {
  return (
    <View style={styles.metaLine}>
      <Ionicons name={icon} size={14} color={muted ? '#A7A1B5' : COLORS.muted} />
      <Text style={[styles.metaText, muted && { color: '#A7A1B5', fontSize: 11 }]} numberOfLines={muted ? 1 : 3}>
        {text}
      </Text>
    </View>
  );
}

function ActionBtn({ label, icon, onPress, danger }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.actionBtn, danger && styles.actionBtnDanger, pressed && { opacity: 0.75 }]}>
      <Ionicons name={icon} size={15} color={danger ? COLORS.error : COLORS.primary} />
      <Text style={[styles.actionBtnText, danger && { color: COLORS.error }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  errorBox: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: COLORS.softRed,
    padding: 14,
    borderRadius: 14,
    marginBottom: 14,
    alignItems: 'flex-start',
  },
  errorBoxText: { color: COLORS.error, flex: 1, fontSize: 13, lineHeight: 18 },
  formError: {
    backgroundColor: COLORS.softRed,
    color: COLORS.error,
    padding: 10,
    borderRadius: 10,
    marginBottom: 12,
    fontSize: 13,
  },
  reportCard: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    padding: 16,
    marginBottom: 12,
    ...SHADOW,
  },
  reportTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  reportTitle: { fontSize: 17, fontWeight: '800', color: COLORS.darkText },
  reportRef: { fontSize: 13, color: COLORS.primary, marginTop: 3, fontWeight: '600' },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  metaBlock: { marginTop: 12, gap: 8, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#F2EFF8' },
  metaLine: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  metaText: { flex: 1, color: '#5E5970', fontSize: 13, lineHeight: 18 },
  actionsRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: '#F4F1FB',
  },
  actionBtnDanger: { backgroundColor: COLORS.softRed },
  actionBtnText: { fontWeight: '700', color: COLORS.primary, fontSize: 13 },
});
