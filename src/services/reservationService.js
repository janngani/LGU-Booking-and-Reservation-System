/**
 * reservationService.js
 * Cloud Firestore real-time listeners, reservation queries, conflict detection,
 * atomic reservation creation, status updates, and endorsements.
 */

import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { RESERVATION_STATUS, USER_ROLES } from '../config/constants.js';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  OperationType,
  auth,
  db,
  handleFirestoreError,
} from '../config/firebase.js';
import {
  doTimeRangesOverlap,
  formatTime12h,
  getTodayDateStr,
} from '../utils/date.js';
import { clampStr } from '../utils/dom.js';
import {
  getDemoReservations,
  isDemoModeActive,
  saveDemoReservations,
} from './demoStore.js';
import { getAppState, notifyStateChange, setAppState } from './state.js';

let unsubPublicSlots = null;
let unsubPrivateReservations = null;

function isBootstrappedAdminEmail(email) {
  return String(email || '').trim().toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();
}

export function startPublicSlotsListener() {
  if (unsubPublicSlots) return;
  const publicQuery = query(
    collection(db, 'publicSchedule'),
    where('status', 'in', [RESERVATION_STATUS.PENDING, RESERVATION_STATUS.APPROVED])
  );
  unsubPublicSlots = onSnapshot(
    publicQuery,
    (snapshot) => {
      setAppState({
        publicSlotsCache: snapshot.docs.map((d) => ({ id: d.id, ...d.data() })),
      });
      notifyStateChange();
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'publicSchedule');
    }
  );
}

export function stopPrivateReservationsListener() {
  if (unsubPrivateReservations) {
    unsubPrivateReservations();
    unsubPrivateReservations = null;
  }
  setAppState({ privateReservationsCache: [] });
}

export function startPrivateReservationsListener(profile) {
  stopPrivateReservationsListener();
  if (!profile || !auth.currentUser?.emailVerified) return;

  const isAdmin =
    profile.role === USER_ROLES.ADMIN || isBootstrappedAdminEmail(auth.currentUser.email);

  const q = isAdmin
    ? collection(db, 'reservations')
    : query(collection(db, 'reservations'), where('userId', '==', profile.uid));

  unsubPrivateReservations = onSnapshot(
    q,
    (snapshot) => {
      setAppState({
        privateReservationsCache: snapshot.docs.map((d) => ({ id: d.id, ...d.data() })),
      });
      notifyStateChange();
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'reservations');
    }
  );
}

export function getReservations() {
  if (isDemoModeActive()) {
    return getDemoReservations().sort((a, b) => {
      if (a.reservationDate !== b.reservationDate) {
        return a.reservationDate.localeCompare(b.reservationDate);
      }
      return a.startTime.localeCompare(b.startTime);
    });
  }

  const { publicSlotsCache, privateReservationsCache } = getAppState();
  const byId = new Map();

  for (const slot of publicSlotsCache) {
    byId.set(slot.id, {
      ...slot,
      contactPerson: slot.contactPerson || 'Verified School Representative',
      contactNumber: slot.contactNumber || 'Hidden (Privacy Protected)',
      adminRemarks: slot.adminRemarks || '',
    });
  }

  for (const full of privateReservationsCache) {
    byId.set(full.id, full);
  }

  return Array.from(byId.values()).sort((a, b) => {
    if (a.reservationDate !== b.reservationDate) {
      return a.reservationDate.localeCompare(b.reservationDate);
    }
    return a.startTime.localeCompare(b.startTime);
  });
}

export async function fetchReservationById(reservationId) {
  if (isDemoModeActive()) {
    return getDemoReservations().find((r) => r.id === reservationId) || null;
  }

  const { privateReservationsCache } = getAppState();
  const cached = privateReservationsCache.find((r) => r.id === reservationId);
  if (cached) return cached;

  const path = `reservations/${reservationId}`;
  try {
    const snap = await getDoc(doc(db, 'reservations', reservationId));
    if (snap.exists()) {
      return { id: snap.id, ...snap.data() };
    }
    return getReservations().find((r) => r.id === reservationId) || null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
    return null;
  }
}

export function findConflictingReservations(
  dateStr,
  startTime,
  endTime,
  {
    excludeId = null,
    statuses = [RESERVATION_STATUS.PENDING, RESERVATION_STATUS.APPROVED],
  } = {}
) {
  const reservations = getReservations();
  return reservations.filter((r) => {
    if (excludeId && r.id === excludeId) return false;
    if (!statuses.includes(r.status)) return false;
    if (r.reservationDate !== dateStr) return false;
    return doTimeRangesOverlap(startTime, endTime, r.startTime, r.endTime);
  });
}

function generateReservationId() {
  const year = new Date().getFullYear();
  const suffix = Date.now().toString(36).toUpperCase().slice(-5);
  const rand = Math.random().toString(36).toUpperCase().slice(2, 5);
  return `RES-${year}-${suffix}${rand}`;
}

export async function createReservation(payload, currentUser) {
  const demoMode = isDemoModeActive();
  if (!demoMode && (!auth.currentUser || !auth.currentUser.emailVerified)) {
    return { ok: false, error: 'Please sign in with a verified account to submit a reservation.' };
  }

  const conflicts = findConflictingReservations(
    payload.reservationDate,
    payload.startTime,
    payload.endTime,
    { statuses: [RESERVATION_STATUS.PENDING, RESERVATION_STATUS.APPROVED] }
  );

  if (conflicts.length > 0) {
    return {
      ok: false,
      conflicts,
      error: 'The requested date and time slot overlaps with an existing Pending or Approved reservation.',
    };
  }

  const reservationId = generateReservationId();
  const sanitizedEquipment = (payload.equipmentNeeded || [])
    .map((item) => clampStr(item, 100))
    .filter(Boolean)
    .slice(0, 15);

  if (sanitizedEquipment.length === 0) {
    return { ok: false, error: 'Select at least one equipment item.' };
  }

  const attendees = Math.max(1, Math.min(50000, Math.round(Number(payload.estimatedAttendees) || 1)));
  const cleanedContact = String(payload.contactNumber || '')
    .replace(/[^0-9-]/g, '')
    .slice(0, 15);

  const submissionDate = getTodayDateStr();
  const nowTs = serverTimestamp();

  const reservationDoc = {
    id: reservationId,
    userId: demoMode ? currentUser.id : auth.currentUser.uid,
    schoolName: clampStr(payload.schoolName, 150),
    contactPerson: clampStr(payload.contactPerson || currentUser.fullName, 120),
    contactNumber: cleanedContact,
    reservationDate: clampStr(payload.reservationDate, 10),
    startTime: clampStr(payload.startTime, 5),
    endTime: clampStr(payload.endTime, 5),
    eventPurpose: clampStr(payload.eventPurpose, 250),
    estimatedAttendees: attendees,
    equipmentNeeded: sanitizedEquipment,
    submissionDate,
    status: RESERVATION_STATUS.PENDING,
    coordinatorEndorsed: false,
    endorsedBy: '',
    endorsedDate: '',
    adminRemarks: '',
    createdAt: nowTs,
    updatedAt: nowTs,
  };

  const publicSlotDoc = {
    id: reservationId,
    userId: demoMode ? currentUser.id : auth.currentUser.uid,
    schoolName: reservationDoc.schoolName,
    reservationDate: reservationDoc.reservationDate,
    startTime: reservationDoc.startTime,
    endTime: reservationDoc.endTime,
    eventPurpose: reservationDoc.eventPurpose,
    estimatedAttendees: reservationDoc.estimatedAttendees,
    equipmentNeeded: reservationDoc.equipmentNeeded,
    submissionDate,
    status: RESERVATION_STATUS.PENDING,
    coordinatorEndorsed: false,
    endorsedBy: '',
    endorsedDate: '',
    createdAt: nowTs,
    updatedAt: nowTs,
  };

  if (demoMode) {
    const demoList = getDemoReservations();
    const demoRecord = {
      ...reservationDoc,
      userId: currentUser.id,
      isDemo: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    demoList.push(demoRecord);
    saveDemoReservations(demoList);
    notifyStateChange();
    return { ok: true, reservation: demoRecord };
  }

  const batch = writeBatch(db);
  batch.set(doc(db, 'reservations', reservationId), reservationDoc);
  batch.set(doc(db, 'publicSchedule', reservationId), publicSlotDoc);

  try {
    await batch.commit();
    return {
      ok: true,
      reservation: {
        ...reservationDoc,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `reservations/${reservationId}`);
    return { ok: false, error: 'Failed to save reservation to Firestore.' };
  }
}

export async function updateReservationStatus(reservationId, newStatus, adminRemarks = '') {
  const target = getReservations().find((r) => r.id === reservationId);
  if (!target) {
    return { ok: false, error: 'Reservation record not found.' };
  }

  if (newStatus === RESERVATION_STATUS.APPROVED) {
    const approvedConflicts = findConflictingReservations(
      target.reservationDate,
      target.startTime,
      target.endTime,
      {
        excludeId: target.id,
        statuses: [RESERVATION_STATUS.APPROVED],
      }
    );

    if (approvedConflicts.length > 0) {
      return {
        ok: false,
        conflicts: approvedConflicts,
        error: `Cannot approve ${target.id}: overlaps with already-approved reservation ${approvedConflicts[0].id} (${formatTime12h(approvedConflicts[0].startTime)} – ${formatTime12h(approvedConflicts[0].endTime)}).`,
      };
    }
  }

  if (isDemoModeActive()) {
    const demoList = getDemoReservations();
    const idx = demoList.findIndex((r) => r.id === reservationId);
    if (idx === -1) return { ok: false, error: 'Reservation record not found.' };
    demoList[idx] = {
      ...demoList[idx],
      status: newStatus,
      adminRemarks: clampStr(adminRemarks, 500),
      updatedAt: new Date().toISOString(),
    };
    saveDemoReservations(demoList);
    notifyStateChange();
    return { ok: true };
  }

  const nowTs = serverTimestamp();
  const batch = writeBatch(db);

  batch.update(doc(db, 'reservations', reservationId), {
    status: newStatus,
    adminRemarks: clampStr(adminRemarks, 500),
    updatedAt: nowTs,
  });

  batch.update(doc(db, 'publicSchedule', reservationId), {
    status: newStatus,
    updatedAt: nowTs,
  });

  try {
    await batch.commit();
    return { ok: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `reservations/${reservationId}`);
    return { ok: false, error: 'Failed to update reservation status.' };
  }
}

export async function endorseReservation(reservationId, coordinatorUser) {
  const today = getTodayDateStr();
  const endorsedBy = clampStr(coordinatorUser.fullName, 120);

  if (isDemoModeActive()) {
    const demoList = getDemoReservations();
    const idx = demoList.findIndex((r) => r.id === reservationId);
    if (idx === -1) return { ok: false, error: 'Reservation record not found.' };
    demoList[idx] = {
      ...demoList[idx],
      coordinatorEndorsed: true,
      endorsedBy,
      endorsedDate: today,
      updatedAt: new Date().toISOString(),
    };
    saveDemoReservations(demoList);
    notifyStateChange();
    return { ok: true };
  }

  const nowTs = serverTimestamp();

  const batch = writeBatch(db);
  batch.update(doc(db, 'reservations', reservationId), {
    coordinatorEndorsed: true,
    endorsedBy,
    endorsedDate: today,
    updatedAt: nowTs,
  });
  batch.update(doc(db, 'publicSchedule', reservationId), {
    coordinatorEndorsed: true,
    endorsedBy,
    endorsedDate: today,
    updatedAt: nowTs,
  });

  try {
    await batch.commit();
    return { ok: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `reservations/${reservationId}`);
    return { ok: false, error: 'Failed to endorse reservation.' };
  }
}
