// Firestore CRUD for inspection reports.
// This is a separate cloud entity (not related to SQLite vehicles/engines).
// All writes use Firestore document IDs as required.

import {
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from './firebaseConfig';

const COLLECTION = 'inspectionReports';

function getReportsRef() {
  if (!db) {
    throw new Error('Firebase is not configured. Add your config in src/services/firebaseConfig.js.');
  }
  return collection(db, COLLECTION);
}

export function subscribeInspectionReports(onData, onError) {
  // Real-time listener (similar to instructor's onSnapshot usage).
  return onSnapshot(
    getReportsRef(),
    (snapshot) => {
      const data = snapshot.docs.map((d) => ({ ...d.data(), id: d.id }));
      // Sort newest first by inspectionDate then title (client-side to avoid index needs).
      data.sort((a, b) => (b.inspectionDate || '').localeCompare(a.inspectionDate || ''));
      onData(data);
    },
    onError
  );
}

export async function fetchInspectionReports() {
  const snapshot = await getDocs(getReportsRef());
  const data = snapshot.docs.map((d) => ({ ...d.data(), id: d.id }));
  data.sort((a, b) => (b.inspectionDate || '').localeCompare(a.inspectionDate || ''));
  return data;
}

export async function addInspectionReport(report) {
  return addDoc(getReportsRef(), {
    title: report.title.trim(),
    vehicleRef: report.vehicleRef.trim(),
    inspectionType: report.inspectionType,
    inspectorName: report.inspectorName.trim(),
    inspectionDate: report.inspectionDate,
    condition: report.condition,
    severity: report.severity,
    result: report.result,
    notes: report.notes.trim(),
    createdAt: serverTimestamp(),
  });
}

export async function updateInspectionReport(id, report) {
  const ref = doc(db, COLLECTION, id);
  return updateDoc(ref, {
    title: report.title.trim(),
    vehicleRef: report.vehicleRef.trim(),
    inspectionType: report.inspectionType,
    inspectorName: report.inspectorName.trim(),
    inspectionDate: report.inspectionDate,
    condition: report.condition,
    severity: report.severity,
    result: report.result,
    notes: report.notes.trim(),
    updatedAt: serverTimestamp(),
  });
}

export async function deleteInspectionReport(id) {
  return deleteDoc(doc(db, COLLECTION, id));
}
