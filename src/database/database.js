// SQLite database setup for AutoInspect.
// This follows the instructor's Lesson 12 pattern: create tables in an async init function
// that is passed to <SQLiteProvider onInit={...}> in the root layout.

export async function initializeDatabase(db) {
  // Enforce foreign key constraints (SQLite has them off by default).
  await db.execAsync('PRAGMA foreign_keys = ON;');

  // Engines table stores engine specifications. A vehicle references one engine.
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS engines (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      manufacturer TEXT NOT NULL,
      model TEXT NOT NULL,
      manufacture_date TEXT NOT NULL,
      capacity REAL,
      cylinders INTEGER,
      fuel_type TEXT NOT NULL
    );
  `);

  // Vehicles table stores the common vehicle fields plus type-specific fields.
  // vehicle_type decides which extra columns are meaningful.
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS vehicles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      vehicle_type TEXT NOT NULL,
      manufacturer TEXT NOT NULL,
      model TEXT NOT NULL,
      manufacture_date TEXT NOT NULL,
      plate_number TEXT NOT NULL,
      body_serial_number TEXT NOT NULL,
      color TEXT NOT NULL,
      gear_type TEXT NOT NULL,
      engine_id INTEGER NOT NULL,
      length REAL,
      width REAL,
      seats INTEGER,
      empty_weight REAL,
      full_weight REAL,
      tire_diameter REAL,
      FOREIGN KEY (engine_id) REFERENCES engines(id)
    );
  `);
}

// ---------- Engine queries ----------

export async function getAllEngines(db) {
  return db.getAllAsync('SELECT * FROM engines ORDER BY id DESC;');
}

export async function getEngineById(db, id) {
  return db.getFirstAsync('SELECT * FROM engines WHERE id = ?;', id);
}

export async function insertEngine(db, engine) {
  return db.runAsync(
    `INSERT INTO engines (manufacturer, model, manufacture_date, capacity, cylinders, fuel_type)
     VALUES (?, ?, ?, ?, ?, ?);`,
    engine.manufacturer,
    engine.model,
    engine.manufactureDate,
    engine.capacity,
    engine.cylinders,
    engine.fuelType
  );
}

export async function updateEngine(db, engine) {
  return db.runAsync(
    `UPDATE engines
     SET manufacturer = ?, model = ?, manufacture_date = ?, capacity = ?, cylinders = ?, fuel_type = ?
     WHERE id = ?;`,
    engine.manufacturer,
    engine.model,
    engine.manufactureDate,
    engine.capacity,
    engine.cylinders,
    engine.fuelType,
    engine.id
  );
}

export async function deleteEngine(db, id) {
  // Prevent deleting an engine that is still used by a vehicle.
  const used = await db.getFirstAsync(
    'SELECT COUNT(*) as count FROM vehicles WHERE engine_id = ?;',
    id
  );
  if (used && used.count > 0) {
    throw new Error('ENGINE_IN_USE');
  }
  return db.runAsync('DELETE FROM engines WHERE id = ?;', id);
}

// ---------- Vehicle queries ----------

export async function getAllVehicles(db) {
  // Join engine info so the list/details can show the engine name.
  return db.getAllAsync(`
    SELECT v.*,
           e.manufacturer AS engine_manufacturer,
           e.model AS engine_model,
           e.fuel_type AS engine_fuel_type,
           e.capacity AS engine_capacity,
           e.cylinders AS engine_cylinders
    FROM vehicles v
    LEFT JOIN engines e ON v.engine_id = e.id
    ORDER BY v.id DESC;
  `);
}

export async function getVehicleById(db, id) {
  return db.getFirstAsync(
    `
    SELECT v.*,
           e.manufacturer AS engine_manufacturer,
           e.model AS engine_model,
           e.manufacture_date AS engine_manufacture_date,
           e.fuel_type AS engine_fuel_type,
           e.capacity AS engine_capacity,
           e.cylinders AS engine_cylinders
    FROM vehicles v
    LEFT JOIN engines e ON v.engine_id = e.id
    WHERE v.id = ?;
  `,
    id
  );
}

export async function insertVehicle(db, vehicle) {
  return db.runAsync(
    `INSERT INTO vehicles (
      vehicle_type, manufacturer, model, manufacture_date, plate_number,
      body_serial_number, color, gear_type, engine_id,
      length, width, seats, empty_weight, full_weight, tire_diameter
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    vehicle.vehicleType,
    vehicle.manufacturer,
    vehicle.model,
    vehicle.manufactureDate,
    vehicle.plateNumber,
    vehicle.bodySerialNumber,
    vehicle.color,
    vehicle.gearType,
    vehicle.engineId,
    vehicle.length,
    vehicle.width,
    vehicle.seats,
    vehicle.emptyWeight,
    vehicle.fullWeight,
    vehicle.tireDiameter
  );
}

export async function updateVehicle(db, vehicle) {
  return db.runAsync(
    `UPDATE vehicles SET
      vehicle_type = ?, manufacturer = ?, model = ?, manufacture_date = ?,
      plate_number = ?, body_serial_number = ?, color = ?, gear_type = ?,
      engine_id = ?, length = ?, width = ?, seats = ?,
      empty_weight = ?, full_weight = ?, tire_diameter = ?
    WHERE id = ?;`,
    vehicle.vehicleType,
    vehicle.manufacturer,
    vehicle.model,
    vehicle.manufactureDate,
    vehicle.plateNumber,
    vehicle.bodySerialNumber,
    vehicle.color,
    vehicle.gearType,
    vehicle.engineId,
    vehicle.length,
    vehicle.width,
    vehicle.seats,
    vehicle.emptyWeight,
    vehicle.fullWeight,
    vehicle.tireDiameter,
    vehicle.id
  );
}

export async function deleteVehicle(db, id) {
  return db.runAsync('DELETE FROM vehicles WHERE id = ?;', id);
}

export async function getVehicleCounts(db) {
  const total = await db.getFirstAsync('SELECT COUNT(*) as count FROM vehicles;');
  const cars = await db.getFirstAsync("SELECT COUNT(*) as count FROM vehicles WHERE vehicle_type = 'Car';");
  const trucks = await db.getFirstAsync("SELECT COUNT(*) as count FROM vehicles WHERE vehicle_type = 'Truck';");
  const motorcycles = await db.getFirstAsync("SELECT COUNT(*) as count FROM vehicles WHERE vehicle_type = 'Motorcycle';");
  return {
    total: total?.count || 0,
    cars: cars?.count || 0,
    trucks: trucks?.count || 0,
    motorcycles: motorcycles?.count || 0,
  };
}
