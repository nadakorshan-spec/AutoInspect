import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, Alert, Linking, Platform, Pressable } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import * as Notifications from 'expo-notifications';
import { Ionicons } from '@expo/vector-icons';
import { getVehicleCounts } from '../../database/database';
import { fetchInspectionReports } from '../../services/inspectionService';
import { isFirebaseConfigured, auth } from '../../services/firebaseConfig';
import { signInAnonymously } from 'firebase/auth';
import { COLORS, RADIUS, SPACING, SHADOW } from '../../constants/theme';
import {
  ScreenContainer,
  Card,
  SectionTitle,
  PrimaryButton,
  LoadingBlock,
  Input,
  DateTimeField,
  EmptyState,
} from '../../components/UI';

const ANDROID_CHANNEL_ID = 'inspection-reminders';
let androidChannelSetupPromise = null;

async function ensureAndroidNotificationChannel() {
  if (Platform.OS !== 'android') return;
  if (typeof Notifications.setNotificationChannelAsync !== 'function') return;

  // Reuse one in-flight setup to avoid duplicate native calls.
  if (!androidChannelSetupPromise) {
    androidChannelSetupPromise = (async () => {
      // Minimal, valid channel config.
      // Important: do NOT pass `sound` (e.g. 'default'). On Android the native
      // implementation treats `sound` as a raw resource filename and resolves it;
      // passing 'default' takes the custom-sound path and causes a native NPE.
      // Omitting `sound` uses the system default notification sound.
      const importance =
        Notifications.AndroidImportance?.HIGH ?? Notifications.AndroidImportance?.DEFAULT ?? 4;
      await Notifications.setNotificationChannelAsync(ANDROID_CHANNEL_ID, {
        name: 'Inspection reminders',
        importance,
      });
    })().catch((e) => {
      // Allow retry on next attempt; don't crash the screen.
      androidChannelSetupPromise = null;
      throw e;
    });
  }

  return androidChannelSetupPromise;
}

function formatTriggerDate(trigger) {
  // Expo may return trigger.date as a timestamp (ms) or a Date-like value depending on platform.
  if (!trigger) return 'Scheduled';
  let d = null;
  if (trigger.type === 'date' || trigger.type === 'calendar') {
    if (typeof trigger.date === 'number') d = new Date(trigger.date);
    else if (trigger.date) d = new Date(trigger.date);
    else if (typeof trigger.value === 'number') d = new Date(trigger.value);
  } else if (trigger.type === 'timeInterval' && typeof trigger.seconds === 'number') {
    // Best-effort for test notifications (seconds from now at scheduling time is not persisted as a date).
    return `In about ${Math.round(trigger.seconds)} seconds`;
  }
  if (d && !Number.isNaN(d.getTime())) {
    return d.toLocaleString();
  }
  return 'Scheduled';
}

export default function DashboardScreen() {
  const db = useSQLiteContext();

  const [loading, setLoading] = useState(true);
  const [statsError, setStatsError] = useState('');
  const [vehicleCounts, setVehicleCounts] = useState({ total: 0, cars: 0, trucks: 0, motorcycles: 0 });
  const [inspectionStats, setInspectionStats] = useState({
    total: 0,
    passed: 0,
    failed: 0,
    pending: 0,
    passRate: null, // null means no completed inspections
  });

  // Reminder feature state (standalone; no DB).
  const [reminderTitle, setReminderTitle] = useState('');
  const [reminderDate, setReminderDate] = useState(null); // Date object
  const [reminders, setReminders] = useState([]);
  const [reminderError, setReminderError] = useState('');
  const [permissionNote, setPermissionNote] = useState('');
  const [scheduling, setScheduling] = useState(false);
  const [testBusy, setTestBusy] = useState(false);

  const loadStats = useCallback(async () => {
    setLoading(true);
    setStatsError('');
    try {
      // 1) Local stat: total registered vehicles (and category breakdown).
      const counts = await getVehicleCounts(db);
      setVehicleCounts(counts);

      // 2) Inspection pass rate from cloud inspection reports.
      if (!isFirebaseConfigured) {
        setInspectionStats({ total: 0, passed: 0, failed: 0, pending: 0, passRate: null });
        setStatsError('Inspection stats are unavailable right now. Please check your connection and try again.');
      } else {
        // Ensure we have an auth session (anonymous) before reading.
        if (auth && !auth.currentUser) {
          try {
            await signInAnonymously(auth);
          } catch (e) {
            // If auth fails, we still try the fetch; rules may allow reads.
            console.log('Dashboard anon auth warning:', e);
          }
        }
        const reports = await fetchInspectionReports();
        const total = reports.length;
        const passed = reports.filter((r) => r.result === 'Passed').length;
        const failed = reports.filter((r) => r.result === 'Failed').length;
        const pending = reports.filter((r) => r.result === 'Pending').length;
        const completed = passed + failed;
        const passRate = completed > 0 ? Math.round((passed / completed) * 100) : null;
        setInspectionStats({ total, passed, failed, pending, passRate });
      }
    } catch (e) {
      console.log('Dashboard stats error:', e);
      setStatsError('Some statistics could not be loaded. Please try again.');
      // Still try to keep local counts if they were loaded.
      try {
        const counts = await getVehicleCounts(db);
        setVehicleCounts(counts);
      } catch (_) {}
    } finally {
      setLoading(false);
    }
  }, [db]);

  const loadReminders = useCallback(async () => {
    try {
      const scheduled = await Notifications.getAllScheduledNotificationsAsync();
      // Sort by trigger date when available.
      const sorted = [...scheduled].sort((a, b) => {
        const da = a.trigger && typeof a.trigger.date === 'number' ? a.trigger.date : Number.MAX_SAFE_INTEGER;
        const dbb = b.trigger && typeof b.trigger.date === 'number' ? b.trigger.date : Number.MAX_SAFE_INTEGER;
        return da - dbb;
      });
      setReminders(sorted);
    } catch (e) {
      console.log('Load reminders error:', e);
      // Don't surface a noisy error on load; the list will just be empty.
    }
  }, []);

  // Refresh statistics whenever the Dashboard gains focus.
  useFocusEffect(
    useCallback(() => {
      loadStats();
      loadReminders();
    }, [loadStats, loadReminders])
  );

  // Configure Android notification channel (required for Android).
  useEffect(() => {
    ensureAndroidNotificationChannel().catch((e) => {
      console.log('Notification channel setup warning:', e);
    });
  }, []);

  async function ensureNotificationPermission() {
    // Ensure Android channel exists before requesting permission / scheduling.
    try {
      await ensureAndroidNotificationChannel();
    } catch (e) {
      console.log('Notification channel setup error:', e);
      // Continue: permission request/scheduling may still work; we surface errors on schedule if needed.
    }

    const current = await Notifications.getPermissionsAsync();
    let status = current.status;

    if (status !== 'granted') {
      const asked = await Notifications.requestPermissionsAsync();
      status = asked.status;
      if (status !== 'granted') {
        if (asked.canAskAgain === false) {
          setPermissionNote('Notifications are turned off. Enable them in system settings to receive reminders.');
          Alert.alert(
            'Notifications permission needed',
            'Notifications are turned off for AutoInspect. Open settings to enable them.',
            [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Open Settings', onPress: () => Linking.openSettings() },
            ]
          );
        } else {
          setPermissionNote('Notification permission is needed to schedule reminders.');
          Alert.alert('Permission needed', 'Please allow notifications to schedule inspection reminders.');
        }
        return false;
      }
    }

    setPermissionNote('');
    return true;
  }

  async function handleScheduleReminder() {
    setReminderError('');
    const title = reminderTitle.trim();
    if (!title) {
      setReminderError('Please enter a reminder title.');
      return;
    }
    if (!(reminderDate instanceof Date) || Number.isNaN(reminderDate.getTime())) {
      setReminderError('Please select a date and time.');
      return;
    }
    if (reminderDate.getTime() <= Date.now()) {
      setReminderError('Please choose a date and time in the future.');
      return;
    }

    setScheduling(true);
    try {
      const ok = await ensureNotificationPermission();
      if (!ok) return;

      await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Inspection Reminder',
          body: title,
          sound: 'default',
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: reminderDate,
          channelId: ANDROID_CHANNEL_ID,
        },
      });

      setReminderTitle('');
      setReminderDate(null);
      setReminderError('');
      await loadReminders();
      Alert.alert('Reminder scheduled', 'You will be notified at the selected time.');
    } catch (e) {
      console.log('Schedule reminder error:', e);
      Alert.alert('Could not schedule reminder', 'Please try again.');
    } finally {
      setScheduling(false);
    }
  }

  async function handleTestNotification() {
    setTestBusy(true);
    try {
      const ok = await ensureNotificationPermission();
      if (!ok) return;

      await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Inspection Reminder',
          body: 'This is a test reminder.',
          sound: 'default',
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
          seconds: 10,
          channelId: ANDROID_CHANNEL_ID,
        },
      });
      await loadReminders();
      Alert.alert('Test scheduled', 'A test notification will appear in about 10 seconds.');
    } catch (e) {
      console.log('Test notification error:', e);
      Alert.alert('Could not schedule test', 'Please try again.');
    } finally {
      setTestBusy(false);
    }
  }

  async function handleCancelReminder(id) {
    try {
      await Notifications.cancelScheduledNotificationAsync(id);
      await loadReminders();
    } catch (e) {
      console.log('Cancel reminder error:', e);
      Alert.alert('Could not cancel reminder', 'Please try again.');
    }
  }

  const completed = inspectionStats.passed + inspectionStats.failed;

  return (
    <ScreenContainer>
      <View style={styles.hero}>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>AUTOINSPECT</Text>
          <Text style={styles.heroTitle}>Dashboard</Text>
          <Text style={styles.heroSub}>Track fleet status and inspection performance.</Text>
        </View>
        <View style={styles.heroIcon}>
          <Ionicons name="sparkles" size={26} color={COLORS.primary} />
        </View>
      </View>

      {statsError ? (
        <View style={styles.noticeBox}>
          <Ionicons name="information-circle-outline" size={18} color="#8A5A00" />
          <Text style={styles.noticeText}>{statsError}</Text>
        </View>
      ) : null}

      <SectionTitle title="Overview" />
      {loading ? (
        <LoadingBlock message="Calculating statistics..." />
      ) : (
        <>
          <View style={styles.statsGrid}>
            <StatCard
              icon="car-sport"
              label="Registered Vehicles"
              value={String(vehicleCounts.total)}
              note="Total vehicles in your fleet"
              tint={COLORS.lavender}
              accent={COLORS.primary}
            />
            <StatCard
              icon="checkmark-circle"
              label="Inspection Pass Rate"
              value={inspectionStats.passRate === null ? 'N/A' : `${inspectionStats.passRate}%`}
              note={inspectionStats.passRate === null ? 'No completed inspections' : `${inspectionStats.passed} passed / ${completed} completed`}
              tint={COLORS.mint}
              accent={COLORS.success}
            />
          </View>

          <View style={styles.statsGrid}>
            <MiniStat label="Cars" value={vehicleCounts.cars} color="#8265DB" bg="#F1EDFF" />
            <MiniStat label="Trucks" value={vehicleCounts.trucks} color="#D97706" bg="#FFF4E8" />
            <MiniStat label="Motorcycles" value={vehicleCounts.motorcycles} color="#2B7CBF" bg="#EAF6FF" />
          </View>

          <Card style={{ marginTop: 4 }}>
            <SectionTitle title="Inspection Breakdown" />
            <BreakdownRow label="Passed" value={inspectionStats.passed} total={inspectionStats.total} color={COLORS.success} />
            <BreakdownRow label="Failed" value={inspectionStats.failed} total={inspectionStats.total} color={COLORS.error} />
            <BreakdownRow label="Pending" value={inspectionStats.pending} total={inspectionStats.total} color="#D28A1A" />
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Total inspection reports</Text>
              <Text style={styles.totalValue}>{inspectionStats.total}</Text>
            </View>
            <Text style={styles.formulaNote}>
              Pass rate is based on completed inspections (Pending excluded).
            </Text>
          </Card>
        </>
      )}

      <PrimaryButton title="Refresh Statistics" icon="refresh-outline" variant="secondary" onPress={loadStats} style={{ marginBottom: 10 }} />

      <Card>
        <SectionTitle
          title="Inspection Reminders"
          subtitle="Schedule a reminder for an upcoming inspection or follow-up."
        />

        <View style={styles.reminderInfo}>
          <View style={styles.reminderInfoIcon}>
            <Ionicons name="notifications-outline" size={20} color={COLORS.primary} />
          </View>
          <Text style={styles.reminderInfoText}>Set a date and time and AutoInspect will notify you.</Text>
        </View>

        <Input
          label="Reminder title"
          required
          value={reminderTitle}
          onChangeText={setReminderTitle}
          placeholder="e.g. Follow-up inspection for Corolla"
        />
        <DateTimeField
          label="Date & time"
          required
          value={reminderDate}
          onChange={(d) => {
            setReminderDate(d);
            setReminderError('');
          }}
          minimumDate={new Date()}
          placeholder="Select date & time"
        />

        {reminderError ? <Text style={styles.inlineError}>{reminderError}</Text> : null}
        {permissionNote ? <Text style={styles.permissionNote}>{permissionNote}</Text> : null}

        <PrimaryButton
          title="Schedule Reminder"
          icon="notifications"
          onPress={handleScheduleReminder}
          loading={scheduling}
        />
        <PrimaryButton
          title="Send Test Notification (10s)"
          icon="flash-outline"
          variant="secondary"
          onPress={handleTestNotification}
          loading={testBusy}
          style={{ marginTop: 10 }}
        />
      </Card>

      <Card>
        <SectionTitle title="Upcoming Reminders" subtitle={`${reminders.length} scheduled`} />
        {reminders.length === 0 ? (
          <EmptyState
            icon="notifications-off-outline"
            title="No reminders scheduled"
            message="Scheduled reminders will appear here."
          />
        ) : (
          <View style={{ gap: 10 }}>
            {reminders.map((item) => (
              <View key={item.identifier} style={styles.reminderRow}>
                <View style={styles.reminderIcon}>
                  <Ionicons name="alarm-outline" size={18} color={COLORS.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.reminderTitle} numberOfLines={1}>
                    {item.content?.body || item.content?.title || 'Reminder'}
                  </Text>
                  <Text style={styles.reminderTime}>{formatTriggerDate(item.trigger)}</Text>
                </View>
                <Pressable
                  onPress={() => handleCancelReminder(item.identifier)}
                  style={styles.cancelBtn}
                  hitSlop={8}
                >
                  <Ionicons name="close-circle" size={22} color={COLORS.error} />
                </Pressable>
              </View>
            ))}
          </View>
        )}
      </Card>

      <Text style={styles.footerNote}>AutoInspect</Text>
    </ScreenContainer>
  );
}

function StatCard({ icon, label, value, note, tint, accent }) {
  return (
    <View style={[styles.statCard, { backgroundColor: tint }]}>
      <View style={[styles.statIcon, { backgroundColor: 'rgba(255,255,255,0.75)' }]}>
        <Ionicons name={icon} size={20} color={accent} />
      </View>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statNote}>{note}</Text>
    </View>
  );
}

function MiniStat({ label, value, color, bg }) {
  return (
    <View style={[styles.miniStat, { backgroundColor: bg }]}>
      <Text style={[styles.miniValue, { color }]}>{value}</Text>
      <Text style={styles.miniLabel}>{label}</Text>
    </View>
  );
}

function BreakdownRow({ label, value, total, color }) {
  const pct = total > 0 ? (value / total) * 100 : 0;
  return (
    <View style={styles.breakdownRow}>
      <View style={styles.breakdownHeader}>
        <Text style={styles.breakdownLabel}>{label}</Text>
        <Text style={styles.breakdownValue}>{value}</Text>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${pct}%`, backgroundColor: color }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    backgroundColor: COLORS.white,
    borderRadius: 24,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#ECE7FA',
    ...SHADOW,
  },
  eyebrow: { color: COLORS.primary, fontSize: 11, fontWeight: '800', letterSpacing: 1.4, marginBottom: 6 },
  heroTitle: { color: COLORS.darkText, fontSize: 26, fontWeight: '900' },
  heroSub: { color: COLORS.muted, fontSize: 13, marginTop: 6, lineHeight: 18, paddingRight: 10 },
  heroIcon: {
    width: 58,
    height: 58,
    borderRadius: 18,
    backgroundColor: COLORS.lavender,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noticeBox: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: '#FFF7E6',
    padding: 12,
    borderRadius: 12,
    marginBottom: 14,
    alignItems: 'flex-start',
  },
  noticeText: { color: '#8A5A00', fontSize: 13, flex: 1, lineHeight: 18 },
  statsGrid: { flexDirection: 'row', gap: 12, marginBottom: 12 },
  statCard: {
    flex: 1,
    borderRadius: 20,
    padding: 16,
    minHeight: 150,
  },
  statIcon: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  statValue: { fontSize: 30, fontWeight: '900', color: COLORS.darkText },
  statLabel: { fontSize: 13, fontWeight: '700', color: COLORS.darkText, marginTop: 4 },
  statNote: { fontSize: 11, color: '#5E5970', marginTop: 6, lineHeight: 15 },
  miniStat: { flex: 1, borderRadius: 16, padding: 14, alignItems: 'center' },
  miniValue: { fontSize: 22, fontWeight: '900' },
  miniLabel: { fontSize: 12, color: COLORS.muted, marginTop: 4, fontWeight: '600' },
  breakdownRow: { marginBottom: 14 },
  breakdownHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  breakdownLabel: { fontSize: 13, color: COLORS.darkText, fontWeight: '600' },
  breakdownValue: { fontSize: 13, color: COLORS.darkText, fontWeight: '800' },
  track: { height: 8, backgroundColor: '#F0EDF6', borderRadius: 999, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 999 },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F0ECF7',
    marginTop: 4,
  },
  totalLabel: { fontSize: 14, fontWeight: '700', color: COLORS.darkText },
  totalValue: { fontSize: 16, fontWeight: '900', color: COLORS.primary },
  formulaNote: { fontSize: 12, color: COLORS.muted, marginTop: 10, lineHeight: 17 },
  reminderInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F7F4FF',
    padding: 12,
    borderRadius: 12,
    marginBottom: 12,
  },
  reminderInfoIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: COLORS.lavender,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reminderInfoText: { flex: 1, color: '#5E5970', fontSize: 13, lineHeight: 18 },
  inlineError: { color: COLORS.error, fontSize: 13, marginBottom: 8 },
  permissionNote: { color: '#8A5A00', fontSize: 13, marginBottom: 10, lineHeight: 18 },
  reminderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 10,
    backgroundColor: '#FBFAFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#EFEAFB',
  },
  reminderIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: COLORS.lavender,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reminderTitle: { fontSize: 14, fontWeight: '700', color: COLORS.darkText },
  reminderTime: { fontSize: 12, color: COLORS.muted, marginTop: 2 },
  cancelBtn: { padding: 4 },
  footerNote: { textAlign: 'center', color: '#A8A2B8', fontSize: 12, marginTop: 8, marginBottom: 10 },
});
