/**
 * state.js
 * Central reactive application state cache and pub/sub notifications.
 */

import { DEFAULT_FACILITIES_DATA } from '../config/constants.js';

const state = {
  authInitialized: false,
  currentFirebaseUser: null,
  currentUserProfile: null,
  needsProfileSetup: false,
  needsEmailVerification: false,
  authNoticeError: '',
  authNoticeSuccess: '',
  publicSlotsCache: [],
  privateReservationsCache: [],
  facilitiesCache: { ...DEFAULT_FACILITIES_DATA },
};

const stateListeners = new Set();

export function getAppState() {
  return state;
}

export function setAppState(patch) {
  Object.assign(state, patch);
}

export function notifyStateChange() {
  stateListeners.forEach((cb) => {
    try {
      cb();
    } catch (err) {
      console.error('State listener error:', err);
    }
  });
}

export function subscribeToAppState(callback) {
  stateListeners.add(callback);
  return () => stateListeners.delete(callback);
}
