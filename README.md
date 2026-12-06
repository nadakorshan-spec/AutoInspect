# AutoInspect

**Inspect. Manage. Track.**

AutoInspect is a React Native (Expo) mobile application for vehicle management employees and field inspectors. It combines local SQLite storage for vehicle/engine records, Firebase Cloud Firestore for inspection reports, and a standalone Inspection Reminder feature using local notifications.

## Student Information

- **Student Name:** Nada Jebreel Mohammad Karshan
- **Student ID:** _[Add your student ID here]_
- **Course:** Mobile Computing (Lab 9 Final Project)

## Target Users

- Vehicle management employees who register and maintain vehicle/engine records.
- Field inspectors who create and track inspection reports.
- Supervisors who need quick statistics about fleet and inspection outcomes.

## Project Motivation

This mobile app extends a Java desktop vehicle management project (vehicles, engines, technical specs, vehicle categories) into a mobile workflow. The mobile version adds cloud inspection report management, calculated dashboard statistics, and an independent inspection reminder tool.

## Features

### Tab 1 — Vehicles (SQLite read)
- Displays vehicle records from local SQLite database.
- Supports **Car**, **Truck**, and **Motorcycle** categories with category-specific icons.
- Shows manufacturer, model, type, plate, gear, color, and engine summary.
- Search by manufacturer/model/plate and category filter chips.
- Tap a vehicle to view full details (vehicle + engine info).
- Pull-to-refresh and automatic refresh when returning to the tab.
- Loading, empty, and error states.

### Tab 2 — Management (SQLite CRUD)
- Full CRUD for **Engines** and **Vehicles** in separate SQLite tables.
- Vehicle types: Car / Truck / Motorcycle with dynamic fields:
  - **Car:** length, width, number of seats
  - **Truck:** length, width, empty weight, full weight
  - **Motorcycle:** length, tire diameter
- Engine fields: manufacturer, model, manufacture date, capacity, cylinders, fuel type.
- Fuel types: Gasoline, Diesel, Electric.
- Gear types: Manual, Automatic.
- Conditional validation (electric engines do not require capacity/cylinders; truck full weight >= empty weight).
- Select existing engine when creating/editing a vehicle (foreign key relationship).
- Prevents deleting an engine that is still referenced by a vehicle (with clear feedback).
- Confirmation before delete, success/error alerts.

### Tab 3 — Inspections (Firestore CRUD)
- Separate cloud entity: `inspectionReports` collection in Firestore.
- Fields: title, vehicle reference (manual), inspection type, inspector name, inspection date, condition, severity, result, notes.
- Full CRUD using Firestore document IDs.
- Real-time updates with `onSnapshot`.
- Manual vehicle reference (not imported from SQLite; no sync).
- Validation, loading/empty/error states, delete confirmation.

### Tab 4 — Dashboard (Stats + Inspection Reminders)
- **Statistic 1 (SQLite):** Total registered vehicles (plus Cars/Trucks/Motorcycles breakdown).
- **Statistic 2 (Firestore):** Inspection pass rate = Passed / (Passed + Failed) × 100. Pending excluded. Handles no-completed-inspections case (`N/A`).
- Additional stats: total reports, passed/failed/pending breakdown.
- Stats refresh when Dashboard gains focus / Refresh button.
- **Inspection Reminder (notification permission, standalone):**
  - Requests notification permission when needed.
  - User enters a reminder title and selects a future date/time (native picker).
  - Schedules a local notification for the selected time.
  - Shows upcoming scheduled reminders and allows cancelling individual reminders.
  - Includes a "Test Notification" (10 seconds) option for live demonstration.
  - Handles denied/permanently denied permissions gracefully (offers Settings link).
  - Independent feature: no SQLite writes, no Firestore reads/writes, no remote push/backend, and no vehicle/inspection records are created or modified.

## Technology Stack

- **React Native** + **Expo** (SDK 58)
- **Expo Router** (file-based navigation)
- **JavaScript / JSX** only
- **expo-sqlite** (local database)
- **Firebase Cloud Firestore** (cloud database) + Firebase Auth (anonymous sign-in)
- **expo-notifications** (local scheduled reminders / permission)
- **React hooks** (`useState`, `useEffect`, `useCallback`, `useMemo`, `useFocusEffect`)
- **StyleSheet**, **@expo/vector-icons (Ionicons)**

## Project Structure

```text
AutoInspect/
  app.json
  babel.config.js
  package.json
  README.md
  DISCUSSION_GUIDE.md
  src/
    app/
      _layout.jsx                 # Root layout: SQLiteProvider + Stack
      (tabs)/
        _layout.jsx               # Bottom tabs (4 tabs)
        index.jsx                 # Tab 1: Vehicles list (SQLite read)
        management.jsx            # Tab 2: Vehicle/Engine CRUD (SQLite)
        inspections.jsx           # Tab 3: Inspection reports CRUD (Firestore)
        dashboard.jsx             # Tab 4: Stats + Inspection Reminders
      vehicle/
        [id].jsx                  # Vehicle details screen
    components/
      UI.jsx                      # Reusable UI components
    constants/
      theme.js                    # Colors, spacing, shared styles tokens
      validation.js               # Validation helpers
    database/
      database.js                 # SQLite init + queries (CRUD)
    services/
      firebaseConfig.js           # Firebase app/db/auth setup (ADD YOUR CONFIG)
      inspectionService.js        # Firestore CRUD operations
  assets/
```

## Installation & Running

### Prerequisites
- Node.js (LTS recommended)
- npm
- Expo Go app on a physical Android/iOS device (or Android emulator / iOS simulator)

### Steps

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure Firebase (see next section).
3. Start the Expo dev server:
   ```bash
   npx expo start
   ```
4. Scan the QR code with Expo Go (Android) or Camera/Expo Go (iOS), or press `a` for Android emulator.

> Note: The modules used here (expo-sqlite, expo-notifications, datetimepicker) are supported in Expo Go for SDK 58. Local notifications should be tested on a physical Android device for the most reliable demo. If you use a custom dev client, rebuild with `npx expo run:android` / `npx expo run:ios`.

## Firebase Setup (Required for Tab 3 & Dashboard Firestore stats)

1. Go to [Firebase Console](https://console.firebase.google.com/) and create a project (or use an existing one).
2. Add a **Web app** to the project and copy the `firebaseConfig` object.
3. Open `src/services/firebaseConfig.js` and replace the placeholder values:
   - `apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, `appId`
4. In Firebase Console, enable **Firestore Database**:
   - Build > Firestore Database > Create database.
5. In Firebase Console, enable **Anonymous Authentication**:
   - Build > Authentication > Sign-in method > Anonymous > Enable.
6. Set Firestore security rules (for development/testing). Example (requires anonymous auth, limits access to the `inspectionReports` collection):

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /inspectionReports/{docId} {
      allow read, write: if request.auth != null;
    }
  }
}
```

> **Security note:** Do not use open/public rules (`allow read, write: if true;`) as a permanent solution. Do not commit private service account keys. The web Firebase config is a client identifier; protect data with Firestore rules.

## Database Schema (SQLite)

### `engines`
| Column | Type | Notes |
|---|---|---|
| id | INTEGER | Primary key, autoincrement |
| manufacturer | TEXT | Required |
| model | TEXT | Required |
| manufacture_date | TEXT | Required (YYYY-MM-DD) |
| capacity | REAL | Nullable for electric |
| cylinders | INTEGER | Nullable for electric |
| fuel_type | TEXT | Gasoline / Diesel / Electric |

### `vehicles`
| Column | Type | Notes |
|---|---|---|
| id | INTEGER | Primary key, autoincrement |
| vehicle_type | TEXT | Car / Truck / Motorcycle |
| manufacturer | TEXT | Required |
| model | TEXT | Required |
| manufacture_date | TEXT | Required |
| plate_number | TEXT | Required |
| body_serial_number | TEXT | Required |
| color | TEXT | Required |
| gear_type | TEXT | Manual / Automatic |
| engine_id | INTEGER | FK -> `engines(id)` |
| length | REAL | Used by Car/Truck/Motorcycle |
| width | REAL | Used by Car/Truck |
| seats | INTEGER | Used by Car |
| empty_weight | REAL | Used by Truck |
| full_weight | REAL | Used by Truck |
| tire_diameter | REAL | Used by Motorcycle |

**Relationship:** `vehicles.engine_id` references `engines.id`. Foreign keys are enabled with `PRAGMA foreign_keys = ON;`. The app prevents deleting an engine that is referenced by a vehicle.

## Firestore Data Model

Collection: `inspectionReports` (separate entity, not synced with SQLite)

| Field | Type | Notes |
|---|---|---|
| title | string | Report title |
| vehicleRef | string | Manual vehicle reference (not SQLite-linked) |
| inspectionType | string | General/Body/Engine/Electrical/Brake/Safety |
| inspectorName | string | Inspector name |
| inspectionDate | string | YYYY-MM-DD |
| condition | string | Excellent/Good/Fair/Poor |
| severity | string | None/Minor/Moderate/Major |
| result | string | Passed/Failed/Pending |
| notes | string | Observation |
| createdAt / updatedAt | timestamp | Firestore server timestamp |
| (document id) | auto | Firestore-generated ID (used for update/delete) |

## Permission-Based Feature (Dashboard)

**Inspection Reminder** (local notifications):
- Uses `expo-notifications` to request notification permission and schedule local reminders.
- User enters a reminder title and picks a future date/time (native date/time picker).
- The app schedules a local notification (`scheduleNotificationAsync`) and lists upcoming reminders (`getAllScheduledNotificationsAsync`).
- User can cancel a reminder (`cancelScheduledNotificationAsync`).
- Includes a 10-second test notification for demonstration.
- Permission denial is handled gracefully; permanently denied permission shows an option to open system settings.
- The feature is independent: no SQLite writes, no Firestore writes, no remote push/backend, and no vehicle/inspection records are created or modified.

## Screenshots

_Add screenshots here before submission._

- [ ] Vehicles tab (list + search/filter)
- [ ] Vehicle details screen
- [ ] Management tab (vehicle form + engine form)
- [ ] Inspections tab (form + saved reports)
- [ ] Dashboard stats
- [ ] Inspection Reminder (permission prompt / scheduled reminder / upcoming list)

## Notes

- All sample data should be fictional/non-sensitive.
- The app uses Light Mode only.
- No TypeScript, Redux, custom backend, or unnecessary abstractions.

## License

Academic project for Mobile Computing course.
