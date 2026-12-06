import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Alert,
  Pressable,
} from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Ionicons } from '@expo/vector-icons';
import {
  getAllEngines,
  getAllVehicles,
  insertEngine,
  updateEngine,
  deleteEngine,
  insertVehicle,
  updateVehicle,
  deleteVehicle,
  getVehicleById,
} from '../../database/database';
import { validateEngine, validateVehicle } from '../../constants/validation';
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
  StatusBadge,
  Chip,
} from '../../components/UI';

const VEHICLE_TYPES = ['Car', 'Truck', 'Motorcycle'];
const FUEL_TYPES = ['Gasoline', 'Diesel', 'Electric'];
const GEAR_TYPES = ['Manual', 'Automatic'];

const emptyEngine = {
  manufacturer: '',
  model: '',
  manufactureDate: '',
  capacity: '',
  cylinders: '',
  fuelType: 'Gasoline',
};

const emptyVehicle = {
  vehicleType: 'Car',
  manufacturer: '',
  model: '',
  manufactureDate: '',
  plateNumber: '',
  bodySerialNumber: '',
  color: '',
  gearType: 'Manual',
  engineId: null,
  length: '',
  width: '',
  seats: '',
  emptyWeight: '',
  fullWeight: '',
  tireDiameter: '',
};

export default function ManagementScreen() {
  const db = useSQLiteContext();
  const router = useRouter();
  const params = useLocalSearchParams();

  const [mode, setMode] = useState('vehicle'); // 'vehicle' | 'engine'
  const [engines, setEngines] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [engineForm, setEngineForm] = useState(emptyEngine);
  const [vehicleForm, setVehicleForm] = useState(emptyVehicle);
  const [editingEngineId, setEditingEngineId] = useState(null);
  const [editingVehicleId, setEditingVehicleId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');

  const loadAll = useCallback(async () => {
    try {
      const [e, v] = await Promise.all([getAllEngines(db), getAllVehicles(db)]);
      setEngines(e);
      setVehicles(v);
    } catch (e) {
      console.log('Management load error:', e);
      Alert.alert('Error', 'Could not load data. Please try again.');
    }
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      loadAll();
    }, [loadAll])
  );

  // If coming from vehicle detail "Edit in Management"
  useEffect(() => {
    const editId = params?.editVehicleId;
    if (!editId) return;
    (async () => {
      try {
        const row = await getVehicleById(db, Number(editId));
        if (row) {
          setMode('vehicle');
          startEditVehicle(row);
        }
      } catch (e) {
        console.log('Prefill edit error:', e);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params?.editVehicleId]);

  const selectedEngine = useMemo(
    () => engines.find((e) => e.id === vehicleForm.engineId) || null,
    [engines, vehicleForm.engineId]
  );

  function onEngineChange(key, value) {
    setEngineForm((prev) => ({ ...prev, [key]: value }));
  }
  function onVehicleChange(key, value) {
    setVehicleForm((prev) => ({ ...prev, [key]: value }));
  }

  function resetEngineForm() {
    setEngineForm(emptyEngine);
    setEditingEngineId(null);
    setFormError('');
  }
  function resetVehicleForm() {
    setVehicleForm(emptyVehicle);
    setEditingVehicleId(null);
    setFormError('');
  }

  function startEditEngine(engine) {
    setMode('engine');
    setEditingEngineId(engine.id);
    setEngineForm({
      manufacturer: engine.manufacturer || '',
      model: engine.model || '',
      manufactureDate: engine.manufacture_date || '',
      capacity: engine.capacity != null ? String(engine.capacity) : '',
      cylinders: engine.cylinders != null ? String(engine.cylinders) : '',
      fuelType: engine.fuel_type || 'Gasoline',
    });
    setFormError('');
  }

  function startEditVehicle(v) {
    setMode('vehicle');
    setEditingVehicleId(v.id);
    setVehicleForm({
      vehicleType: v.vehicle_type,
      manufacturer: v.manufacturer || '',
      model: v.model || '',
      manufactureDate: v.manufacture_date || '',
      plateNumber: v.plate_number || '',
      bodySerialNumber: v.body_serial_number || '',
      color: v.color || '',
      gearType: v.gear_type || 'Manual',
      engineId: v.engine_id || null,
      length: v.length != null ? String(v.length) : '',
      width: v.width != null ? String(v.width) : '',
      seats: v.seats != null ? String(v.seats) : '',
      emptyWeight: v.empty_weight != null ? String(v.empty_weight) : '',
      fullWeight: v.full_weight != null ? String(v.full_weight) : '',
      tireDiameter: v.tire_diameter != null ? String(v.tire_diameter) : '',
    });
    setFormError('');
  }

  // ---------- Engine CRUD ----------
  async function saveEngine() {
    const err = validateEngine(engineForm);
    if (err) {
      setFormError(err);
      Alert.alert('Invalid input', err);
      return;
    }
    setBusy(true);
    try {
      const payload = {
        manufacturer: engineForm.manufacturer.trim(),
        model: engineForm.model.trim(),
        manufactureDate: engineForm.manufactureDate.trim(),
        capacity:
          engineForm.fuelType === 'Electric' && engineForm.capacity === ''
            ? null
            : Number(engineForm.capacity),
        cylinders:
          engineForm.fuelType === 'Electric' && engineForm.cylinders === ''
            ? null
            : Number(engineForm.cylinders),
        fuelType: engineForm.fuelType,
      };

      if (editingEngineId) {
        await updateEngine(db, { ...payload, id: editingEngineId });
        Alert.alert('Saved', 'Engine updated successfully.');
      } else {
        await insertEngine(db, payload);
        Alert.alert('Saved', 'Engine added successfully.');
      }
      resetEngineForm();
      await loadAll();
    } catch (e) {
      console.log('Save engine error:', e);
      Alert.alert('Error', 'Could not save the engine.');
    } finally {
      setBusy(false);
    }
  }

  function confirmDeleteEngine(engine) {
    Alert.alert(
      'Delete engine',
      `Delete ${engine.manufacturer} ${engine.model}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteEngine(db, engine.id);
              if (editingEngineId === engine.id) resetEngineForm();
              await loadAll();
              Alert.alert('Deleted', 'Engine removed.');
            } catch (e) {
              if (e?.message === 'ENGINE_IN_USE') {
                Alert.alert(
                  'Cannot delete engine',
                  'This engine is currently used by a vehicle. Reassign or delete that vehicle first.'
                );
              } else {
                console.log('Delete engine error:', e);
                Alert.alert('Error', 'Could not delete the engine.');
              }
            }
          },
        },
      ]
    );
  }

  // ---------- Vehicle CRUD ----------
  function normalizeVehiclePayload() {
    const t = vehicleForm.vehicleType;
    return {
      vehicleType: t,
      manufacturer: vehicleForm.manufacturer.trim(),
      model: vehicleForm.model.trim(),
      manufactureDate: vehicleForm.manufactureDate.trim(),
      plateNumber: vehicleForm.plateNumber.trim(),
      bodySerialNumber: vehicleForm.bodySerialNumber.trim(),
      color: vehicleForm.color.trim(),
      gearType: vehicleForm.gearType,
      engineId: vehicleForm.engineId,
      length: ['Car', 'Truck', 'Motorcycle'].includes(t) ? Number(vehicleForm.length) : null,
      width: ['Car', 'Truck'].includes(t) ? Number(vehicleForm.width) : null,
      seats: t === 'Car' ? Number(vehicleForm.seats) : null,
      emptyWeight: t === 'Truck' ? Number(vehicleForm.emptyWeight) : null,
      fullWeight: t === 'Truck' ? Number(vehicleForm.fullWeight) : null,
      tireDiameter: t === 'Motorcycle' ? Number(vehicleForm.tireDiameter) : null,
    };
  }

  async function saveVehicle() {
    const err = validateVehicle(vehicleForm);
    if (err) {
      setFormError(err);
      Alert.alert('Invalid input', err);
      return;
    }
    // Ensure the selected engine exists (basic integrity check on the client side).
    if (!engines.some((e) => e.id === vehicleForm.engineId)) {
      const msg = 'Selected engine was not found. Please choose a valid engine.';
      setFormError(msg);
      Alert.alert('Invalid input', msg);
      return;
    }

    setBusy(true);
    try {
      const payload = normalizeVehiclePayload();
      if (editingVehicleId) {
        await updateVehicle(db, { ...payload, id: editingVehicleId });
        Alert.alert('Saved', 'Vehicle updated successfully.');
      } else {
        await insertVehicle(db, payload);
        Alert.alert('Saved', 'Vehicle added successfully.');
      }
      resetVehicleForm();
      // Clear the edit param so it doesn't re-trigger
      router.setParams({ editVehicleId: undefined });
      await loadAll();
    } catch (e) {
      console.log('Save vehicle error:', e);
      Alert.alert('Error', 'Could not save the vehicle. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  function confirmDeleteVehicle(vehicle) {
    Alert.alert(
      'Delete vehicle',
      `Delete ${vehicle.manufacturer} ${vehicle.model} (${vehicle.plate_number})?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteVehicle(db, vehicle.id);
              if (editingVehicleId === vehicle.id) resetVehicleForm();
              await loadAll();
              Alert.alert('Deleted', 'Vehicle removed.');
            } catch (e) {
              console.log('Delete vehicle error:', e);
              Alert.alert('Error', 'Could not delete the vehicle.');
            }
          },
        },
      ]
    );
  }

  const isElectric = engineForm.fuelType === 'Electric';

  return (
    <ScreenContainer>
      <View style={styles.segmentRow}>
        <Pressable style={[styles.segment, mode === 'vehicle' && styles.segmentActive]} onPress={() => setMode('vehicle')}>
          <Ionicons name="car-sport-outline" size={16} color={mode === 'vehicle' ? '#fff' : COLORS.muted} />
          <Text style={[styles.segmentText, mode === 'vehicle' && styles.segmentTextActive]}>Vehicles</Text>
        </Pressable>
        <Pressable style={[styles.segment, mode === 'engine' && styles.segmentActive]} onPress={() => setMode('engine')}>
          <Ionicons name="hardware-chip-outline" size={16} color={mode === 'engine' ? '#fff' : COLORS.muted} />
          <Text style={[styles.segmentText, mode === 'engine' && styles.segmentTextActive]}>Engines</Text>
        </Pressable>
      </View>

      {mode === 'engine' ? (
        <>
          <Card>
            <SectionTitle
              title={editingEngineId ? `Edit Engine #${editingEngineId}` : 'Add Engine'}
            />
            {formError ? <Text style={styles.formError}>{formError}</Text> : null}
            <Input label="Manufacturer" required value={engineForm.manufacturer} onChangeText={(v) => onEngineChange('manufacturer', v)} placeholder="e.g. Toyota" />
            <Input label="Model" required value={engineForm.model} onChangeText={(v) => onEngineChange('model', v)} placeholder="e.g. 2ZR-FE" />
            <DateField label="Manufacture Date" required value={engineForm.manufactureDate} onChange={(v) => onEngineChange('manufactureDate', v)} maximumDate={new Date()} />
            <ChipGroup label="Fuel Type" required options={FUEL_TYPES} value={engineForm.fuelType} onChange={(v) => onEngineChange('fuelType', v)} />
            {!isElectric ? (
              <>
                <Input label="Capacity (L)" required value={engineForm.capacity} onChangeText={(v) => onEngineChange('capacity', v)} placeholder="e.g. 2.0" keyboardType="decimal-pad" />
                <Input label="Number of Cylinders" required value={engineForm.cylinders} onChangeText={(v) => onEngineChange('cylinders', v)} placeholder="e.g. 4" keyboardType="number-pad" />
              </>
            ) : (
              <View style={styles.infoNote}>
                <Ionicons name="leaf-outline" size={18} color={COLORS.success} />
                <Text style={styles.infoNoteText}>Electric engines don't need capacity/cylinders. You can leave them empty.</Text>
              </View>
            )}
            <PrimaryButton title={editingEngineId ? 'Update Engine' : 'Add Engine'} onPress={saveEngine} loading={busy} icon={editingEngineId ? 'save-outline' : 'add-circle-outline'} />
            {editingEngineId ? <PrimaryButton title="Cancel edit" variant="ghost" onPress={resetEngineForm} style={{ marginTop: 8 }} /> : null}
          </Card>

          <SectionTitle title="Saved Engines" subtitle={`${engines.length} total`} />
          {engines.length === 0 ? (
            <EmptyState icon="hardware-chip-outline" title="No engines yet" message="Add an engine first, then you can assign it to a vehicle." />
          ) : (
            engines.map((engine) => (
              <View key={engine.id} style={styles.listCard}>
                <View style={styles.listCardTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.listCardTitle}>{engine.manufacturer} {engine.model}</Text>
                    <Text style={styles.listCardSub}>ID #{engine.id} • {engine.manufacture_date}</Text>
                  </View>
                  <StatusBadge label={engine.fuel_type} tone={engine.fuel_type === 'Electric' ? 'success' : 'neutral'} />
                </View>
                <Text style={styles.listCardMeta}>
                  {engine.fuel_type === 'Electric'
                    ? 'Electric powertrain'
                    : `Capacity: ${engine.capacity ?? '-'} L • Cylinders: ${engine.cylinders ?? '-'}`}
                </Text>
                <View style={styles.actionsRow}>
                  <ActionBtn label="Edit" icon="create-outline" onPress={() => startEditEngine(engine)} />
                  <ActionBtn label="Delete" icon="trash-outline" danger onPress={() => confirmDeleteEngine(engine)} />
                </View>
              </View>
            ))
          )}
        </>
      ) : (
        <>
          <Card>
            <SectionTitle
              title={editingVehicleId ? `Edit Vehicle #${editingVehicleId}` : 'Add Vehicle'}
            />
            {formError ? <Text style={styles.formError}>{formError}</Text> : null}
            <ChipGroup label="Vehicle Type" required options={VEHICLE_TYPES} value={vehicleForm.vehicleType} onChange={(v) => onVehicleChange('vehicleType', v)} />
            <Input label="Manufacturer" required value={vehicleForm.manufacturer} onChangeText={(v) => onVehicleChange('manufacturer', v)} placeholder="e.g. Toyota" />
            <Input label="Model" required value={vehicleForm.model} onChangeText={(v) => onVehicleChange('model', v)} placeholder="e.g. Corolla" />
            <DateField label="Manufacture Date" required value={vehicleForm.manufactureDate} onChange={(v) => onVehicleChange('manufactureDate', v)} maximumDate={new Date()} />
            <Input label="Plate Number" required value={vehicleForm.plateNumber} onChangeText={(v) => onVehicleChange('plateNumber', v)} placeholder="e.g. 12-345-67" />
            <Input label="Body Serial Number" required value={vehicleForm.bodySerialNumber} onChangeText={(v) => onVehicleChange('bodySerialNumber', v)} placeholder="Serial / VIN" />
            <Input label="Color" required value={vehicleForm.color} onChangeText={(v) => onVehicleChange('color', v)} placeholder="e.g. White" />
            <ChipGroup label="Gear Type" required options={GEAR_TYPES} value={vehicleForm.gearType} onChange={(v) => onVehicleChange('gearType', v)} />

            <View style={styles.fieldBlock}>
              <Text style={styles.label}>Engine <Text style={{ color: COLORS.error }}>*</Text></Text>
              {engines.length === 0 ? (
                <View style={styles.warnBox}>
                  <Ionicons name="information-circle-outline" size={18} color="#B26A00" />
                  <Text style={styles.warnText}>No engines found. Add one in the Engines section first.</Text>
                </View>
              ) : (
                <View style={styles.chipRow}>
                  {engines.map((eng) => (
                    <Chip
                      key={eng.id}
                      label={`${eng.manufacturer} ${eng.model} (#${eng.id})`}
                      selected={vehicleForm.engineId === eng.id}
                      onPress={() => onVehicleChange('engineId', eng.id)}
                    />
                  ))}
                </View>
              )}
              {selectedEngine ? (
                <Text style={styles.selectedHint}>Selected: {selectedEngine.manufacturer} {selectedEngine.model} ({selectedEngine.fuel_type})</Text>
              ) : null}
            </View>

            <View style={styles.divider} />
            <Text style={styles.subheading}>{vehicleForm.vehicleType} details</Text>

            {vehicleForm.vehicleType === 'Car' && (
              <>
                <Input label="Length (m)" required value={vehicleForm.length} onChangeText={(v) => onVehicleChange('length', v)} placeholder="e.g. 4.5" keyboardType="decimal-pad" />
                <Input label="Width (m)" required value={vehicleForm.width} onChangeText={(v) => onVehicleChange('width', v)} placeholder="e.g. 1.8" keyboardType="decimal-pad" />
                <Input label="Number of Seats" required value={vehicleForm.seats} onChangeText={(v) => onVehicleChange('seats', v)} placeholder="e.g. 5" keyboardType="number-pad" />
              </>
            )}

            {vehicleForm.vehicleType === 'Truck' && (
              <>
                <Input label="Length (m)" required value={vehicleForm.length} onChangeText={(v) => onVehicleChange('length', v)} placeholder="e.g. 8.0" keyboardType="decimal-pad" />
                <Input label="Width (m)" required value={vehicleForm.width} onChangeText={(v) => onVehicleChange('width', v)} placeholder="e.g. 2.5" keyboardType="decimal-pad" />
                <Input label="Empty Weight (kg)" required value={vehicleForm.emptyWeight} onChangeText={(v) => onVehicleChange('emptyWeight', v)} placeholder="e.g. 3500" keyboardType="decimal-pad" />
                <Input label="Full Weight (kg)" required value={vehicleForm.fullWeight} onChangeText={(v) => onVehicleChange('fullWeight', v)} placeholder="e.g. 8000" keyboardType="decimal-pad" />
              </>
            )}

            {vehicleForm.vehicleType === 'Motorcycle' && (
              <>
                <Input label="Length (m)" required value={vehicleForm.length} onChangeText={(v) => onVehicleChange('length', v)} placeholder="e.g. 2.1" keyboardType="decimal-pad" />
                <Input label="Tire Diameter (in)" required value={vehicleForm.tireDiameter} onChangeText={(v) => onVehicleChange('tireDiameter', v)} placeholder="e.g. 17" keyboardType="number-pad" />
              </>
            )}

            <PrimaryButton title={editingVehicleId ? 'Update Vehicle' : 'Add Vehicle'} onPress={saveVehicle} loading={busy} icon={editingVehicleId ? 'save-outline' : 'add-circle-outline'} />
            {editingVehicleId ? <PrimaryButton title="Cancel edit" variant="ghost" onPress={() => { resetVehicleForm(); router.setParams({ editVehicleId: undefined }); }} style={{ marginTop: 8 }} /> : null}
          </Card>

          <SectionTitle title="Saved Vehicles" subtitle={`${vehicles.length} total`} />
          {vehicles.length === 0 ? (
            <EmptyState icon="car-outline" title="No vehicles yet" message="Once you add a vehicle, it will show up here and in the Vehicles tab." />
          ) : (
            vehicles.map((v) => (
              <View key={v.id} style={styles.listCard}>
                <View style={styles.listCardTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.listCardTitle}>{v.manufacturer} {v.model}</Text>
                    <Text style={styles.listCardSub}>#{v.id} • {v.plate_number} • {v.vehicle_type}</Text>
                  </View>
                  <StatusBadge label={v.vehicle_type} tone="neutral" />
                </View>
                <Text style={styles.listCardMeta}>
                  Engine: {v.engine_manufacturer ? `${v.engine_manufacturer} ${v.engine_model}` : 'N/A'} • {v.color} • {v.gear_type}
                </Text>
                <View style={styles.actionsRow}>
                  <ActionBtn label="Edit" icon="create-outline" onPress={() => startEditVehicle(v)} />
                  <ActionBtn label="Delete" icon="trash-outline" danger onPress={() => confirmDeleteVehicle(v)} />
                </View>
              </View>
            ))
          )}
        </>
      )}
    </ScreenContainer>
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
  segmentRow: {
    flexDirection: 'row',
    backgroundColor: '#EFEBF8',
    borderRadius: 16,
    padding: 4,
    marginBottom: 14,
  },
  segment: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 12,
  },
  segmentActive: { backgroundColor: COLORS.primary },
  segmentText: { fontWeight: '700', color: COLORS.muted, fontSize: 14 },
  segmentTextActive: { color: '#FFFFFF' },
  formError: {
    backgroundColor: COLORS.softRed,
    color: COLORS.error,
    padding: 10,
    borderRadius: 10,
    marginBottom: 12,
    fontSize: 13,
  },
  infoNote: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: COLORS.mint,
    padding: 12,
    borderRadius: 12,
    marginBottom: 10,
    alignItems: 'flex-start',
  },
  infoNoteText: { color: COLORS.success, fontSize: 13, flex: 1, lineHeight: 18 },
  fieldBlock: { marginBottom: 14 },
  label: { fontSize: 14, fontWeight: '700', color: COLORS.darkText, marginBottom: 6 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  warnBox: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: '#FFF7E6',
    padding: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  warnText: { color: '#8A5A00', fontSize: 13, flex: 1 },
  selectedHint: { marginTop: 8, color: COLORS.primary, fontSize: 12, fontWeight: '600' },
  divider: { height: 1, backgroundColor: '#EFEAF8', marginVertical: 8 },
  subheading: { fontSize: 16, fontWeight: '800', color: COLORS.darkText, marginTop: 4, marginBottom: 12 },
  listCard: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    padding: 16,
    marginBottom: 12,
    ...SHADOW,
  },
  listCardTop: { flexDirection: 'row', alignItems: 'flex-start' },
  listCardTitle: { fontSize: 16, fontWeight: '800', color: COLORS.darkText },
  listCardSub: { fontSize: 12, color: COLORS.muted, marginTop: 3 },
  listCardMeta: { fontSize: 13, color: '#5E5970', marginTop: 10, lineHeight: 18 },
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
