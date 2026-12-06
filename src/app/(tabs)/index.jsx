import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Pressable,
  TextInput,
  RefreshControl,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Ionicons } from '@expo/vector-icons';
import { getAllVehicles } from '../../database/database';
import { COLORS, RADIUS, SPACING, SHADOW } from '../../constants/theme';
import { EmptyState, LoadingBlock, StatusBadge } from '../../components/UI';

const FILTERS = ['All', 'Car', 'Truck', 'Motorcycle'];

function vehicleIcon(type) {
  if (type === 'Truck') return 'bus-outline';
  if (type === 'Motorcycle') return 'bicycle-outline';
  return 'car-sport-outline';
}

function vehicleAccent(type) {
  if (type === 'Truck') return { bg: '#FFF0E6', fg: '#D97706' };
  if (type === 'Motorcycle') return { bg: '#EAF6FF', fg: '#2B7CBF' };
  return { bg: COLORS.lavender, fg: COLORS.primary };
}

export default function VehiclesScreen() {
  const db = useSQLiteContext();
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('All');

  const loadVehicles = useCallback(async () => {
    try {
      setError('');
      const rows = await getAllVehicles(db);
      setVehicles(rows);
    } catch (e) {
      console.log('Load vehicles error:', e);
      setError('Could not load vehicles. Please try again.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [db]);

  // Refresh when the tab gains focus (e.g. after adding/editing in Management).
  useFocusEffect(
    useCallback(() => {
      loadVehicles();
    }, [loadVehicles])
  );

  const onRefresh = () => {
    setRefreshing(true);
    loadVehicles();
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return vehicles.filter((v) => {
      const matchesFilter = filter === 'All' || v.vehicle_type === filter;
      const matchesSearch =
        !q ||
        v.manufacturer.toLowerCase().includes(q) ||
        v.model.toLowerCase().includes(q) ||
        (v.plate_number || '').toLowerCase().includes(q);
      return matchesFilter && matchesSearch;
    });
  }, [vehicles, search, filter]);

  const counts = useMemo(() => {
    return {
      All: vehicles.length,
      Car: vehicles.filter((v) => v.vehicle_type === 'Car').length,
      Truck: vehicles.filter((v) => v.vehicle_type === 'Truck').length,
      Motorcycle: vehicles.filter((v) => v.vehicle_type === 'Motorcycle').length,
    };
  }, [vehicles]);

  const renderItem = ({ item }) => {
    const accent = vehicleAccent(item.vehicle_type);
    return (
      <View style={styles.card}>
        <View style={styles.cardTop}>
          <View style={[styles.iconBox, { backgroundColor: accent.bg }]}>
            <Ionicons name={vehicleIcon(item.vehicle_type)} size={28} color={accent.fg} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.cardTitle}>
              {item.manufacturer} {item.model}
            </Text>
            <Text style={styles.cardSub}>{item.plate_number} • {item.manufacture_date}</Text>
          </View>
        </View>

        <View style={styles.metaRow}>
          <StatusBadge label={item.vehicle_type} tone="neutral" />
          <StatusBadge label={item.gear_type} tone="muted" />
          <StatusBadge label={item.color} tone="muted" />
        </View>

        <View style={styles.specRow}>
          <Spec icon="hardware-chip-outline" text={item.engine_model ? `${item.engine_manufacturer} ${item.engine_model}` : 'No engine'} />
          <Spec icon="flash-outline" text={item.engine_fuel_type || '-'} />
        </View>
      </View>
    );
  };

  return (
    <View style={styles.screen}>
      <FlatList
        data={filtered}
        keyExtractor={(item) => String(item.id)}
        renderItem={renderItem}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.primary} />}
        ListHeaderComponent={
          <View>
            <View style={styles.hero}>
              <View style={{ flex: 1 }}>
                <Text style={styles.heroTitle}>Vehicles</Text>
                <Text style={styles.heroSub}>Manage and review your fleet.</Text>
              </View>
              <View style={styles.heroBadge}>
                <Text style={styles.heroBadgeNum}>{vehicles.length}</Text>
                <Text style={styles.heroBadgeLabel}>Total</Text>
              </View>
            </View>

            <View style={styles.searchWrap}>
              <Ionicons name="search" size={18} color={COLORS.muted} style={{ marginRight: 8 }} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search manufacturer, model, plate..."
                placeholderTextColor="#A39EB2"
                value={search}
                onChangeText={setSearch}
              />
              {search ? (
                <Pressable onPress={() => setSearch('')} hitSlop={8}>
                  <Ionicons name="close-circle" size={18} color="#B8B2C9" />
                </Pressable>
              ) : null}
            </View>

            <View style={styles.filterRow}>
              {FILTERS.map((f) => {
                const active = filter === f;
                return (
                  <Pressable key={f} onPress={() => setFilter(f)} style={[styles.filterChip, active && styles.filterChipActive]}>
                    <Text style={[styles.filterText, active && styles.filterTextActive]}>
                      {f} {counts[f] !== undefined ? `(${counts[f]})` : ''}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.resultText}>
              {filtered.length} {filtered.length === 1 ? 'vehicle' : 'vehicles'} shown
            </Text>

            {error ? (
              <View style={styles.errorBox}>
                <Ionicons name="alert-circle" size={18} color={COLORS.error} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          loading ? (
            <LoadingBlock message="Loading vehicles..." />
          ) : (
            <EmptyState
              icon="car-outline"
              title={vehicles.length === 0 ? 'No vehicles yet' : 'No matches'}
              message={
                vehicles.length === 0
                  ? 'Add your first vehicle from the Management tab. It will appear here automatically.'
                  : 'Try a different search or filter.'
              }
              actionLabel={vehicles.length === 0 ? undefined : 'Clear filters'}
              onAction={vehicles.length === 0 ? undefined : () => { setSearch(''); setFilter('All'); }}
            />
          )
        }
      />
    </View>
  );
}

function Spec({ icon, text }) {
  return (
    <View style={styles.specItem}>
      <Ionicons name={icon} size={14} color={COLORS.muted} />
      <Text style={styles.specText} numberOfLines={1}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  list: { padding: SPACING.md, paddingBottom: 40 },
  hero: {
    backgroundColor: COLORS.primary,
    borderRadius: 20,
    paddingVertical: 14,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  heroTitle: { color: '#FFFFFF', fontSize: 22, fontWeight: '900' },
  heroSub: { color: '#EDE7FF', fontSize: 13, marginTop: 3 },
  heroBadge: {
    minWidth: 64,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroBadgeNum: { color: '#FFFFFF', fontSize: 22, fontWeight: '900' },
  heroBadgeLabel: { color: '#EDE7FF', fontSize: 11, fontWeight: '700' },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 12,
  },
  searchInput: { flex: 1, fontSize: 14, color: COLORS.darkText, padding: 0 },
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: RADIUS.pill,
    backgroundColor: '#F3F0FA',
  },
  filterChipActive: { backgroundColor: COLORS.primary },
  filterText: { fontSize: 12, fontWeight: '700', color: COLORS.muted },
  filterTextActive: { color: '#FFFFFF' },
  resultText: { color: COLORS.muted, fontSize: 12, marginBottom: 10, marginLeft: 4 },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    padding: 16,
    marginBottom: 12,
    ...SHADOW,
  },
  cardTop: { flexDirection: 'row', alignItems: 'center' },
  iconBox: {
    width: 54,
    height: 54,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  cardTitle: { fontSize: 17, fontWeight: '800', color: COLORS.darkText },
  cardSub: { fontSize: 13, color: COLORS.muted, marginTop: 3 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  specRow: { flexDirection: 'row', gap: 16, marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#F2EFF8' },
  specItem: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 },
  specText: { fontSize: 12, color: COLORS.muted, flex: 1 },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.softRed,
    padding: 12,
    borderRadius: RADIUS.md,
    marginBottom: 10,
  },
  errorText: { color: COLORS.error, fontSize: 13, flex: 1 },
});
