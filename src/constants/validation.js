// Simple validation helpers. They return an error message string, or null when valid.

export function isNonEmpty(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

export function isPositiveNumber(value) {
  if (value === '' || value === null || value === undefined) return false;
  const n = Number(value);
  return Number.isFinite(n) && n > 0;
}

export function isNonNegativeNumber(value) {
  if (value === '' || value === null || value === undefined) return false;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0;
}

export function isPositiveInteger(value) {
  if (value === '' || value === null || value === undefined) return false;
  const n = Number(value);
  return Number.isInteger(n) && n > 0;
}

// Format a Date object as YYYY-MM-DD using local date parts (avoids UTC timezone shifts).
export function formatDateYYYYMMDD(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// Parse a YYYY-MM-DD string into a local Date (avoids timezone shifts).
export function parseYYYYMMDD(value) {
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = value.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    if (!Number.isNaN(dt.getTime())) return dt;
  }
  return new Date();
}

export function todayYYYYMMDD() {
  return formatDateYYYYMMDD(new Date());
}

export function isValidDateString(value) {
  // expects YYYY-MM-DD
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  if (Number.isNaN(dt.getTime())) return false;
  // ensure it round-trips (catches invalid like 2024-02-31)
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

export function validateEngine(values) {
  if (!isNonEmpty(values.manufacturer)) return 'Engine manufacturer is required.';
  if (!isNonEmpty(values.model)) return 'Engine model is required.';
  if (!isNonEmpty(values.manufactureDate)) return 'Manufacture date is required.';
  if (!isValidDateString(values.manufactureDate)) return 'Manufacture date must be a valid date (YYYY-MM-DD).';
  if (values.manufactureDate > todayYYYYMMDD()) return 'Manufacture date cannot be in the future.';
  if (!['Gasoline', 'Diesel', 'Electric'].includes(values.fuelType)) return 'Select a valid fuel type.';

  // Electric engines do not require combustion-specific fields.
  if (values.fuelType !== 'Electric') {
    if (!isPositiveNumber(values.capacity)) return 'Capacity must be a positive number (e.g. 2.0).';
    if (!isPositiveInteger(values.cylinders)) return 'Number of cylinders must be a positive whole number.';
  } else {
    // For electric, capacity/cylinders are optional; if provided they must be sensible.
    if (values.capacity !== '' && values.capacity !== null && values.capacity !== undefined && !isNonNegativeNumber(values.capacity)) {
      return 'Capacity must be zero or a positive number.';
    }
    if (values.cylinders !== '' && values.cylinders !== null && values.cylinders !== undefined && !isPositiveInteger(values.cylinders)) {
      return 'Number of cylinders must be a positive whole number.';
    }
  }
  return null;
}

export function validateVehicle(values) {
  if (!['Car', 'Truck', 'Motorcycle'].includes(values.vehicleType)) return 'Select a valid vehicle type.';
  if (!isNonEmpty(values.manufacturer)) return 'Manufacturer is required.';
  if (!isNonEmpty(values.model)) return 'Model is required.';
  if (!isNonEmpty(values.manufactureDate)) return 'Manufacture date is required.';
  if (!isValidDateString(values.manufactureDate)) return 'Manufacture date must be a valid date (YYYY-MM-DD).';
  if (values.manufactureDate > todayYYYYMMDD()) return 'Manufacture date cannot be in the future.';
  if (!isNonEmpty(values.plateNumber)) return 'Plate number is required.';
  if (!isNonEmpty(values.bodySerialNumber)) return 'Body serial number is required.';
  if (!isNonEmpty(values.color)) return 'Color is required.';
  if (!['Manual', 'Automatic'].includes(values.gearType)) return 'Select a valid gear type.';
  if (!values.engineId) return 'Please select an engine.';

  // Dynamic fields per vehicle type
  if (values.vehicleType === 'Car') {
    if (!isPositiveNumber(values.length)) return 'Length must be a positive number.';
    if (!isPositiveNumber(values.width)) return 'Width must be a positive number.';
    if (!isPositiveInteger(values.seats)) return 'Number of seats must be a positive whole number.';
  }

  if (values.vehicleType === 'Truck') {
    if (!isPositiveNumber(values.length)) return 'Length must be a positive number.';
    if (!isPositiveNumber(values.width)) return 'Width must be a positive number.';
    if (!isPositiveNumber(values.emptyWeight)) return 'Empty weight must be a positive number.';
    if (!isPositiveNumber(values.fullWeight)) return 'Full weight must be a positive number.';
    if (Number(values.fullWeight) < Number(values.emptyWeight)) {
      return 'Full weight must be greater than or equal to empty weight.';
    }
  }

  if (values.vehicleType === 'Motorcycle') {
    if (!isPositiveNumber(values.length)) return 'Length must be a positive number.';
    if (!isPositiveInteger(values.tireDiameter)) return 'Tire diameter must be a positive whole number.';
  }

  return null;
}

export function validateInspection(values) {
  if (!isNonEmpty(values.title)) return 'Report title is required.';
  if (!isNonEmpty(values.vehicleRef)) return 'Vehicle reference is required (enter manually).';
  if (!['General Inspection', 'Body Inspection', 'Engine Inspection', 'Electrical Inspection', 'Brake Inspection', 'Safety Inspection'].includes(values.inspectionType)) {
    return 'Select a valid inspection type.';
  }
  if (!isNonEmpty(values.inspectorName)) return 'Inspector name is required.';
  if (!isNonEmpty(values.inspectionDate)) return 'Inspection date is required.';
  if (!isValidDateString(values.inspectionDate)) return 'Inspection date must be a valid date (YYYY-MM-DD).';
  if (values.result !== 'Pending' && values.inspectionDate > todayYYYYMMDD()) {
    return 'Completed inspection date cannot be in the future.';
  }
  if (!['Excellent', 'Good', 'Fair', 'Poor'].includes(values.condition)) return 'Select a valid condition.';
  if (!['None', 'Minor', 'Moderate', 'Major'].includes(values.severity)) return 'Select a valid severity.';
  if (!['Passed', 'Failed', 'Pending'].includes(values.result)) return 'Select a valid result.';
  if (!isNonEmpty(values.notes)) return 'Notes are required (add a short observation).';
  return null;
}
