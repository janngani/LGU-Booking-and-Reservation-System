/**
 * facilityService.js
 * Real-time Cloud Firestore listener and CRUD helpers for facilities/hall_info.
 */

import { doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { DEFAULT_FACILITIES_DATA } from '../config/constants.js';
import { OperationType, db, handleFirestoreError } from '../config/firebase.js';
import { clampStr } from '../utils/dom.js';
import { isDemoModeActive } from './demoStore.js';
import { getAppState, notifyStateChange, setAppState } from './state.js';

let unsubFacilities = null;

export function startFacilitiesListener() {
  if (unsubFacilities) return;
  unsubFacilities = onSnapshot(
    doc(db, 'facilities', 'hall_info'),
    (snap) => {
      if (snap.exists()) {
        setAppState({ facilitiesCache: { ...DEFAULT_FACILITIES_DATA, ...snap.data() } });
      } else {
        setAppState({ facilitiesCache: { ...DEFAULT_FACILITIES_DATA } });
      }
      notifyStateChange();
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, 'facilities/hall_info');
    }
  );
}

export function getFacilitiesInfo() {
  return getAppState().facilitiesCache;
}

export async function saveFacilitiesInfo(updated) {
  const sanitizedItems = (updated.items || DEFAULT_FACILITIES_DATA.items)
    .slice(0, 12)
    .map((item, idx) => ({
      id: clampStr(item.id || `fac-${idx + 1}`, 64),
      name: clampStr(item.name || 'Facility Item', 120),
      availability: clampStr(item.availability || 'Available upon request', 160),
      description: clampStr(item.description || 'Community hall resource.', 400),
    }));

  const payload = {
    hallName: clampStr(updated.hallName || DEFAULT_FACILITIES_DATA.hallName, 150),
    location: clampStr(updated.location || DEFAULT_FACILITIES_DATA.location, 200),
    capacityNote: clampStr(updated.capacityNote || DEFAULT_FACILITIES_DATA.capacityNote, 300),
    operatingHours: clampStr(updated.operatingHours || DEFAULT_FACILITIES_DATA.operatingHours, 200),
    lastUpdatedNote: clampStr(updated.lastUpdatedNote || DEFAULT_FACILITIES_DATA.lastUpdatedNote, 200),
    items: sanitizedItems,
    updatedAt: serverTimestamp(),
  };

  if (isDemoModeActive()) {
    setAppState({
      facilitiesCache: { ...payload, updatedAt: new Date().toISOString() },
    });
    notifyStateChange();
    return { ok: true };
  }

  try {
    await setDoc(doc(db, 'facilities', 'hall_info'), payload);
    return { ok: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'facilities/hall_info');
    return { ok: false, error: 'Failed to save facility info.' };
  }
}
