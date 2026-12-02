/**
 * storage.js
 * Cloud Firestore & Firebase Authentication data layer, seed utilities,
 * date/time utilities, and time-slot overlap conflict detection for the
 * Bulan Community Multi-Purpose Hall Student & School Event Reservation System.
 */

import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  OperationType,
  auth,
  createUserWithEmailAndPassword,
  db,
  googleProvider,
  handleFirestoreError,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from './firebase.js';

export const USER_ROLES = {
  STUDENT: 'School Representative / Student',
  COORDINATOR: 'School Head / Coordinator',
  ADMIN: 'LGU Admin / Hall Manager',
};

export const RESERVATION_STATUS = {
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
};

export const SEAL_IMAGE_PATH = '/assets/aistudio/image_2478183c.png';
export const HALL_IMAGE_PATH = '/src/assets/images/bulan_multipurpose_hall_1796105000073.jpg';

export const BULAN_SCHOOLS = [
  'Bulan National High School',
  'Bulan South Central School',
  'Bulan North Central School',
  'Bulan Vocational High School',
  'Gate National High School',
  'San Francisco National High School',
  'Alcoba National High School',
  'Cadandanan National High School',
  'J.P. Laurel National High School',
  'Sorsogon State University - Bulan Campus',
];

export const EQUIPMENT_OPTIONS = [
  'Stage',
  'Sound System',
  'Chairs',
  'Tables',
  'Podium / Lectern',
];

const DEFAULT_FACILITIES_DATA = {
  hallName: 'Bulan Community Multi-Purpose Hall',
  location: 'Municipality of Bulan, Province of Sorsogon',
  capacityNote: 'Capacity pending official verification by the project group & Municipality of Bulan LGU.',
  operatingHours: '07:00 AM – 09:00 PM (Subject to LGU schedule & official approval)',
  lastUpdatedNote: 'Sample facility details (editable for demonstration)',
  items: [
    {
      id: 'fac-stage',
      name: 'Main Elevated Stage',
      availability: 'Sample Inventory: 1 Built-in Stage Area',
      description: 'Suitable for school programs, recognition rites, civic assemblies, and cultural presentations.',
    },
    {
      id: 'fac-sound',
      name: 'Public Address & Sound System',
      availability: 'Sample Inventory: Audio Mixer, Speakers & Microphones',
      description: 'Basic audio reinforcement setup available upon reservation request and LGU clearance.',
    },
    {
      id: 'fac-chairs',
      name: 'Event Seating (Monoblock Chairs)',
      availability: 'Sample Inventory: Stackable School/Event Chairs',
      description: 'Arrangeable floor seating for student assemblies, seminars, and inter-school activities.',
    },
    {
      id: 'fac-tables',
      name: 'Registration Tables & Podium',
      availability: 'Sample Inventory: Folding Tables & Wooden Lectern',
      description: 'Supports registration desks, guest panels, judges tables, and program speakers.',
    },
    {
      id: 'fac-ventilation',
      name: 'Covered Hall Lighting & Ventilation',
      availability: 'Sample Inventory: High-Bay Lighting & Ceiling Fans',
      description: 'Covered civic structure designed for daytime and early evening community or school gatherings.',
    },
    {
      id: 'fac-utilities',
      name: 'Restrooms & Staging Area',
      availability: 'Sample Inventory: Shared Civic Comfort Rooms',
      description: 'Basic staging space behind the main stage and accessible public restroom facilities.',
    },
  ],
};

/* ==========================================================================
   Reactive Firestore In-Memory Cache & Listeners
   ========================================================================== */

let authInitialized = false;
let currentFirebaseUser = null;
let currentUserProfile = null;
let needsProfileSetup = false;
let needsEmailVerification = false;

const DEMO_STORAGE_KEYS = {
  SESSION: 'bulan_demo_session_v1',
  RESERVATIONS: 'bulan_demo_reservations_v1',
  REGISTERED_USERS: 'bulan_demo_registered_users_v1',
};

const DEMO_USERS = [
  {
    id: 'USR-ADMIN-01',
    uid: 'USR-ADMIN-01',
    fullName: 'LGU Hall Administrator',
    email: 'admin@bulan.gov.ph',
    password: 'admin123',
    contactNumber: '09175550100',
    schoolName: 'Municipality of Bulan LGU',
    role: USER_ROLES.ADMIN,
    isDemo: true,
  },
  {
    id: 'USR-STU-01',
    uid: 'USR-STU-01',
    fullName: 'Maria Clara Santos',
    email: 'maria.santos@bulan-nhs.edu.ph',
    password: 'student123',
    contactNumber: '09184123301',
    schoolName: 'Bulan National High School',
    role: USER_ROLES.STUDENT,
    isDemo: true,
  },
  {
    id: 'USR-CRD-01',
    uid: 'USR-CRD-01',
    fullName: 'Elena R. Reyes',
    email: 'elena.reyes@bulan-nhs.edu.ph',
    password: 'coord123',
    contactNumber: '09178904420',
    schoolName: 'Bulan National High School',
    role: USER_ROLES.COORDINATOR,
    isDemo: true,
  },
  {
    id: 'USR-STU-02',
    uid: 'USR-STU-02',
    fullName: 'Juan Paolo Dela Cruz',
    email: 'juan.delacruz@bulan-scs.edu.ph',
    password: 'student123',
    contactNumber: '09206617712',
    schoolName: 'Bulan South Central School',
    role: USER_ROLES.STUDENT,
    isDemo: true,
  },
];

function buildDemoSampleReservations() {
  const today = getTodayDateStr();
  const dateMorningAfternoon = addDaysToDateStr(today, 9);
  const datePending = addDaysToDateStr(today, 12);
  const dateApproved2 = addDaysToDateStr(today, 16);
  const dateRejected = addDaysToDateStr(today, 19);

  return [
    {
      id: 'RES-2026-0001',
      userId: 'USR-STU-01',
      schoolName: 'Bulan National High School',
      contactPerson: 'Maria Clara Santos',
      contactNumber: '09184123301',
      reservationDate: dateMorningAfternoon,
      startTime: '08:00',
      endTime: '11:30',
      eventPurpose: 'District Youth Leadership & Brigada Eskwela Orientation (Sample)',
      estimatedAttendees: 180,
      equipmentNeeded: ['Stage', 'Sound System', 'Chairs'],
      submissionDate: addDaysToDateStr(today, -3),
      status: RESERVATION_STATUS.APPROVED,
      coordinatorEndorsed: true,
      endorsedBy: 'Elena R. Reyes',
      endorsedDate: addDaysToDateStr(today, -2),
      adminRemarks: 'Sample approved morning slot. Official letter noted.',
      isDemo: true,
    },
    {
      id: 'RES-2026-0002',
      userId: 'USR-STU-02',
      schoolName: 'Bulan South Central School',
      contactPerson: 'Juan Paolo Dela Cruz',
      contactNumber: '09206617712',
      reservationDate: dateMorningAfternoon,
      startTime: '13:30',
      endTime: '16:30',
      eventPurpose: 'Inter-School Science Quiz Bee Finals (Sample)',
      estimatedAttendees: 140,
      equipmentNeeded: ['Stage', 'Sound System', 'Chairs', 'Tables'],
      submissionDate: addDaysToDateStr(today, -2),
      status: RESERVATION_STATUS.APPROVED,
      coordinatorEndorsed: false,
      endorsedBy: '',
      endorsedDate: '',
      adminRemarks: 'Sample approved afternoon slot (non-overlapping with morning schedule).',
      isDemo: true,
    },
    {
      id: 'RES-2026-0003',
      userId: 'USR-STU-01',
      schoolName: 'Bulan National High School',
      contactPerson: 'Maria Clara Santos',
      contactNumber: '09184123301',
      reservationDate: datePending,
      startTime: '09:00',
      endTime: '15:00',
      eventPurpose: 'Senior High School Career Guidance Seminar (Sample)',
      estimatedAttendees: 220,
      equipmentNeeded: ['Stage', 'Sound System', 'Chairs', 'Podium / Lectern'],
      submissionDate: today,
      status: RESERVATION_STATUS.PENDING,
      coordinatorEndorsed: false,
      endorsedBy: '',
      endorsedDate: '',
      adminRemarks: '',
      isDemo: true,
    },
    {
      id: 'RES-2026-0004',
      userId: 'USR-STU-02',
      schoolName: 'Bulan South Central School',
      contactPerson: 'Juan Paolo Dela Cruz',
      contactNumber: '09206617712',
      reservationDate: dateApproved2,
      startTime: '08:30',
      endTime: '12:00',
      eventPurpose: 'Municipal Reading Month Culminating Program (Sample)',
      estimatedAttendees: 160,
      equipmentNeeded: ['Stage', 'Sound System', 'Chairs'],
      submissionDate: addDaysToDateStr(today, -1),
      status: RESERVATION_STATUS.APPROVED,
      coordinatorEndorsed: true,
      endorsedBy: 'School Head Coordinator',
      endorsedDate: today,
      adminRemarks: 'Sample approved booking.',
      isDemo: true,
    },
    {
      id: 'RES-2026-0005',
      userId: 'USR-STU-01',
      schoolName: 'Bulan National High School',
      contactPerson: 'Maria Clara Santos',
      contactNumber: '09184123301',
      reservationDate: dateRejected,
      startTime: '18:00',
      endTime: '21:00',
      eventPurpose: 'Late-Evening Student Organization Practice (Sample)',
      estimatedAttendees: 90,
      equipmentNeeded: ['Sound System'],
      submissionDate: addDaysToDateStr(today, -4),
      status: RESERVATION_STATUS.REJECTED,
      coordinatorEndorsed: false,
      endorsedBy: '',
      endorsedDate: '',
      adminRemarks: 'Sample rejected entry: Requested time exceeds regular school curfew hours.',
      isDemo: true,
    },
  ];
}

function getLocalRegisteredUsers() {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEYS.REGISTERED_USERS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalRegisteredUsers(list) {
  try {
    localStorage.setItem(DEMO_STORAGE_KEYS.REGISTERED_USERS, JSON.stringify(list));
  } catch {
    // ignore storage quota errors
  }
}

function generateSaltHex() {
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    const bytes = new Uint8Array(16);
    window.crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

async function hashDemoPassword(password, salt) {
  const input = `${salt}:${password}`;
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const encoded = new TextEncoder().encode(input);
    const digest = await window.crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  }
  // Fallback deterministic hash if SubtleCrypto is unavailable in non-secure context
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `fnv1a_${(h >>> 0).toString(16)}`;
}

function getDemoSessionUser() {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEYS.SESSION);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const matchesSeed = DEMO_USERS.some((u) => u.id === parsed.id);
    const matchesLocal = getLocalRegisteredUsers().some((u) => u.id === parsed.id);
    return matchesSeed || matchesLocal ? parsed : null;
  } catch {
    return null;
  }
}

function getDemoReservations() {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEYS.RESERVATIONS);
    if (!raw) {
      const seed = buildDemoSampleReservations();
      localStorage.setItem(DEMO_STORAGE_KEYS.RESERVATIONS, JSON.stringify(seed));
      return seed;
    }
    return JSON.parse(raw);
  } catch {
    return buildDemoSampleReservations();
  }
}

function saveDemoReservations(list) {
  try {
    localStorage.setItem(DEMO_STORAGE_KEYS.RESERVATIONS, JSON.stringify(list));
  } catch {
    // ignore storage quota errors
  }
}

export function resetDemoData() {
  const seed = buildDemoSampleReservations();
  saveDemoReservations(seed);
  try {
    localStorage.removeItem(DEMO_STORAGE_KEYS.SESSION);
    localStorage.removeItem(DEMO_STORAGE_KEYS.REGISTERED_USERS);
  } catch {
    // ignore
  }
  notifyStateChange();
}

export function isDemoModeActive() {
  return !currentUserProfile && Boolean(getDemoSessionUser());
}

let publicSlotsCache = [];
let privateReservationsCache = [];
let facilitiesCache = { ...DEFAULT_FACILITIES_DATA };

let unsubPublicSlots = null;
let unsubPrivateReservations = null;
let unsubFacilities = null;

const stateListeners = new Set();

function notifyStateChange() {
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

export function isAuthReady() {
  return authInitialized;
}

export function isPendingProfileSetup() {
  return Boolean(currentFirebaseUser && needsProfileSetup);
}

export function isPendingEmailVerification() {
  return Boolean(currentFirebaseUser && needsEmailVerification);
}

export function getFirebaseAuthUser() {
  return currentFirebaseUser;
}

export function isBootstrappedAdminEmail(email) {
  return String(email || '').trim().toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();
}

/* ==========================================================================
   Security / Escaping & Payload Sanitization
   ========================================================================== */

export function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function clampStr(val, maxLen) {
  return String(val ?? '').trim().slice(0, maxLen);
}

/* ==========================================================================
   Date & Time Utilities (Local Browser Time)
   ========================================================================== */

export function getTodayDateStr() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDaysToDateStr(dateStr, days) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  date.setDate(date.getDate() + days);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function diffDaysBetween(startDateStr, endDateStr) {
  const [y1, m1, d1] = startDateStr.split('-').map(Number);
  const [y2, m2, d2] = endDateStr.split('-').map(Number);
  const utc1 = Date.UTC(y1, m1 - 1, d1);
  const utc2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((utc2 - utc1) / (1000 * 60 * 60 * 24));
}

export function formatDisplayDate(dateStr) {
  if (!dateStr || !dateStr.includes('-')) return dateStr || '—';
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatLongDate(dateStr) {
  if (!dateStr || !dateStr.includes('-')) return dateStr || '—';
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

export function formatTime12h(timeStr) {
  if (!timeStr || !timeStr.includes(':')) return timeStr || '—';
  const [hStr, mStr] = timeStr.split(':');
  let h = Number(hStr);
  const period = h >= 12 ? 'PM' : 'AM';
  h = h % 12;
  if (h === 0) h = 12;
  return `${h}:${mStr} ${period}`;
}

export function timeToMinutes(timeStr) {
  if (!timeStr || !timeStr.includes(':')) return -1;
  const [h, m] = timeStr.split(':').map(Number);
  return h * 60 + m;
}

export function doTimeRangesOverlap(startA, endA, startB, endB) {
  const sA = timeToMinutes(startA);
  const eA = timeToMinutes(endA);
  const sB = timeToMinutes(startB);
  const eB = timeToMinutes(endB);
  if (sA < 0 || eA < 0 || sB < 0 || eB < 0) return false;
  return sA < eB && eA > sB;
}

/* ==========================================================================
   Firestore Real-Time Subscriptions
   ========================================================================== */

function startPublicListeners() {
  if (!unsubFacilities) {
    unsubFacilities = onSnapshot(
      doc(db, 'facilities', 'hall_info'),
      (snap) => {
        if (snap.exists()) {
          facilitiesCache = { ...DEFAULT_FACILITIES_DATA, ...snap.data() };
        } else {
          facilitiesCache = { ...DEFAULT_FACILITIES_DATA };
        }
        notifyStateChange();
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, 'facilities/hall_info');
      }
    );
  }

  if (!unsubPublicSlots) {
    const publicQuery = query(
      collection(db, 'publicSchedule'),
      where('status', 'in', [RESERVATION_STATUS.PENDING, RESERVATION_STATUS.APPROVED])
    );
    unsubPublicSlots = onSnapshot(
      publicQuery,
      (snapshot) => {
        publicSlotsCache = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
        notifyStateChange();
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'publicSchedule');
      }
    );
  }
}

function stopPrivateReservationsListener() {
  if (unsubPrivateReservations) {
    unsubPrivateReservations();
    unsubPrivateReservations = null;
  }
  privateReservationsCache = [];
}

function startPrivateReservationsListener(profile) {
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
      privateReservationsCache = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      notifyStateChange();
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'reservations');
    }
  );
}

async function loadUserProfile(fbUser) {
  const userPath = `users/${fbUser.uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', fbUser.uid));
    if (snap.exists()) {
      const data = snap.data();
      return {
        id: data.uid || fbUser.uid,
        uid: data.uid || fbUser.uid,
        fullName: data.fullName,
        email: data.email,
        contactNumber: data.contactNumber,
        schoolName: data.schoolName,
        role: data.role,
      };
    }
    return null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
    return null;
  }
}

export function initializeStorage() {
  startPublicListeners();

  onAuthStateChanged(auth, async (fbUser) => {
    currentFirebaseUser = fbUser;
    if (!fbUser) {
      currentUserProfile = null;
      needsProfileSetup = false;
      needsEmailVerification = false;
      stopPrivateReservationsListener();
      authInitialized = true;
      notifyStateChange();
      return;
    }

    if (!fbUser.emailVerified) {
      currentUserProfile = null;
      needsProfileSetup = false;
      needsEmailVerification = true;
      stopPrivateReservationsListener();
      authInitialized = true;
      notifyStateChange();
      return;
    }

    needsEmailVerification = false;
    try {
      const profile = await loadUserProfile(fbUser);
      if (profile) {
        currentUserProfile = profile;
        needsProfileSetup = false;
        startPrivateReservationsListener(profile);
      } else {
        currentUserProfile = null;
        needsProfileSetup = true;
        stopPrivateReservationsListener();
      }
    } catch (err) {
      console.error('Failed to load user profile:', err);
      currentUserProfile = null;
      needsProfileSetup = false;
    }

    authInitialized = true;
    notifyStateChange();
  });
}

/* ==========================================================================
   Firebase Authentication & User Profile Operations
   ========================================================================== */

export function getCurrentUser() {
  return currentUserProfile || getDemoSessionUser();
}

export async function loginWithGoogle() {
  try {
    localStorage.removeItem(DEMO_STORAGE_KEYS.SESSION);
  } catch {
    // ignore
  }
  try {
    const cred = await signInWithPopup(auth, googleProvider);
    const fbUser = cred.user;
    currentFirebaseUser = fbUser;

    if (!fbUser.emailVerified) {
      needsEmailVerification = true;
      notifyStateChange();
      return { ok: true, needsVerification: true };
    }

    needsEmailVerification = false;
    const profile = await loadUserProfile(fbUser);
    if (profile) {
      currentUserProfile = profile;
      needsProfileSetup = false;
      startPrivateReservationsListener(profile);
      notifyStateChange();
      return { ok: true, user: profile };
    }

    currentUserProfile = null;
    needsProfileSetup = true;
    notifyStateChange();
    return { ok: true, needsProfile: true };
  } catch (err) {
    return { ok: false, error: mapAuthError(err) };
  }
}

export async function loginWithEmailPassword(email, password) {
  const normalizedEmail = email.trim().toLowerCase();
  const demoMatch = DEMO_USERS.find(
    (u) => u.email.toLowerCase() === normalizedEmail && u.password === password
  );

  if (demoMatch) {
    const sessionUser = {
      id: demoMatch.id,
      uid: demoMatch.uid,
      fullName: demoMatch.fullName,
      email: demoMatch.email,
      contactNumber: demoMatch.contactNumber,
      schoolName: demoMatch.schoolName,
      role: demoMatch.role,
      isDemo: true,
    };
    try {
      localStorage.setItem(DEMO_STORAGE_KEYS.SESSION, JSON.stringify(sessionUser));
      getDemoReservations();
    } catch {
      // ignore
    }
    notifyStateChange();
    return { ok: true, user: sessionUser };
  }

  const localUser = getLocalRegisteredUsers().find(
    (u) => u.email.toLowerCase() === normalizedEmail
  );
  if (localUser) {
    const candidateHash = await hashDemoPassword(password, localUser.passwordSalt || '');
    if (candidateHash !== localUser.passwordHash) {
      return {
        ok: false,
        error: 'Invalid email address or password. Please verify your credentials and try again.',
      };
    }
    const sessionUser = {
      id: localUser.id,
      uid: localUser.uid,
      fullName: localUser.fullName,
      email: localUser.email,
      contactNumber: localUser.contactNumber,
      schoolName: localUser.schoolName,
      role: localUser.role,
      isDemo: true,
    };
    try {
      localStorage.setItem(DEMO_STORAGE_KEYS.SESSION, JSON.stringify(sessionUser));
      getDemoReservations();
    } catch {
      // ignore
    }
    notifyStateChange();
    return { ok: true, user: sessionUser };
  }

  try {
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    const fbUser = cred.user;
    currentFirebaseUser = fbUser;

    if (!fbUser.emailVerified) {
      needsEmailVerification = true;
      notifyStateChange();
      return {
        ok: false,
        needsVerification: true,
        error: 'Please verify your email address via the verification link sent to your inbox before accessing the portal.',
      };
    }

    needsEmailVerification = false;
    const profile = await loadUserProfile(fbUser);
    if (profile) {
      currentUserProfile = profile;
      needsProfileSetup = false;
      startPrivateReservationsListener(profile);
      notifyStateChange();
      return { ok: true, user: profile };
    }

    needsProfileSetup = true;
    notifyStateChange();
    return { ok: true, needsProfile: true };
  } catch (err) {
    return { ok: false, error: mapAuthError(err) };
  }
}

export async function registerWithEmailPassword({
  fullName,
  email,
  password,
  schoolName,
  contactNumber,
  role,
}) {
  const normalizedEmail = email.trim().toLowerCase();
  const existingDemo =
    DEMO_USERS.some((u) => u.email.toLowerCase() === normalizedEmail) ||
    getLocalRegisteredUsers().some((u) => u.email.toLowerCase() === normalizedEmail);

  if (existingDemo) {
    return { ok: false, error: 'An account with this email address is already registered.' };
  }

  try {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    const fbUser = cred.user;
    await updateProfile(fbUser, { displayName: clampStr(fullName, 120) });

    if (fbUser.emailVerified) {
      const saveRes = await saveUserProfile({ fullName, contactNumber, schoolName, role });
      return saveRes;
    }

    await sendEmailVerification(fbUser);
    // Stash pending profile locally only until email verification completes on this browser
    try {
      sessionStorage.setItem(
        `pending_profile_${fbUser.uid}`,
        JSON.stringify({ fullName, contactNumber, schoolName, role })
      );
    } catch {
      // Ignore sessionStorage restrictions
    }
    needsEmailVerification = true;
    notifyStateChange();
    return { ok: true, needsVerification: true };
  } catch (err) {
    // If Email/Password provider is not enabled yet in Firebase Console,
    // allow immediate account creation in local Demo Mode so users are never blocked.
    if (err?.code === 'auth/operation-not-allowed') {
      const digitsOnly = String(contactNumber || '').replace(/\D/g, '').slice(0, 11);
      const allowedRole =
        role === USER_ROLES.COORDINATOR ? USER_ROLES.COORDINATOR : USER_ROLES.STUDENT;
      const newId = `USR-LOCAL-${Date.now().toString(36).toUpperCase()}`;
      const passwordSalt = generateSaltHex();
      const passwordHash = await hashDemoPassword(password, passwordSalt);

      const storedRecord = {
        id: newId,
        uid: newId,
        fullName: clampStr(fullName, 120),
        email: clampStr(normalizedEmail, 150),
        contactNumber: digitsOnly,
        schoolName: clampStr(schoolName, 150),
        role: allowedRole,
        isDemo: true,
        passwordSalt,
        passwordHash,
      };

      const localUsers = getLocalRegisteredUsers();
      localUsers.push(storedRecord);
      saveLocalRegisteredUsers(localUsers);

      const sessionUser = {
        id: storedRecord.id,
        uid: storedRecord.uid,
        fullName: storedRecord.fullName,
        email: storedRecord.email,
        contactNumber: storedRecord.contactNumber,
        schoolName: storedRecord.schoolName,
        role: storedRecord.role,
        isDemo: true,
      };

      try {
        localStorage.setItem(DEMO_STORAGE_KEYS.SESSION, JSON.stringify(sessionUser));
        getDemoReservations();
      } catch {
        // ignore
      }

      notifyStateChange();
      return { ok: true, user: sessionUser, isDemoFallback: true };
    }

    return { ok: false, error: mapAuthError(err) };
  }
}

export async function refreshVerificationAndProfile() {
  if (!auth.currentUser) return { ok: false, error: 'No active sign-in session.' };
  try {
    await auth.currentUser.reload();
    const fbUser = auth.currentUser;
    currentFirebaseUser = fbUser;

    if (!fbUser.emailVerified) {
      return { ok: false, error: 'Email is not verified yet. Please click the link in your email inbox.' };
    }

    needsEmailVerification = false;
    let profile = await loadUserProfile(fbUser);

    if (!profile) {
      let stashed = null;
      try {
        const raw = sessionStorage.getItem(`pending_profile_${fbUser.uid}`);
        if (raw) stashed = JSON.parse(raw);
      } catch {
        stashed = null;
      }

      if (stashed) {
        const saved = await saveUserProfile(stashed);
        if (saved.ok) {
          try {
            sessionStorage.removeItem(`pending_profile_${fbUser.uid}`);
          } catch {
            // ignore
          }
          return saved;
        }
      }

      needsProfileSetup = true;
      notifyStateChange();
      return { ok: true, needsProfile: true };
    }

    currentUserProfile = profile;
    needsProfileSetup = false;
    startPrivateReservationsListener(profile);
    notifyStateChange();
    return { ok: true, user: profile };
  } catch (err) {
    return { ok: false, error: mapAuthError(err) };
  }
}

export async function resendVerificationEmail() {
  if (!auth.currentUser) return { ok: false, error: 'No active sign-in session.' };
  try {
    await sendEmailVerification(auth.currentUser);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: mapAuthError(err) };
  }
}

export async function saveUserProfile({ fullName, contactNumber, schoolName, role }) {
  const fbUser = auth.currentUser;
  if (!fbUser) return { ok: false, error: 'Please sign in with Firebase first.' };
  if (!fbUser.emailVerified) {
    return { ok: false, error: 'Your email must be verified before creating a profile.' };
  }

  const digitsOnly = String(contactNumber || '').replace(/\D/g, '').slice(0, 11);
  if (!/^\d{11}$/.test(digitsOnly)) {
    return { ok: false, error: 'Contact Number must be exactly 11 digits.' };
  }

  const allowedRole =
    role === USER_ROLES.ADMIN && isBootstrappedAdminEmail(fbUser.email)
      ? USER_ROLES.ADMIN
      : role === USER_ROLES.COORDINATOR
      ? USER_ROLES.COORDINATOR
      : USER_ROLES.STUDENT;

  const profileDoc = {
    uid: fbUser.uid,
    fullName: clampStr(fullName || fbUser.displayName || 'Portal User', 120),
    email: clampStr((fbUser.email || '').toLowerCase(), 150),
    contactNumber: digitsOnly,
    schoolName: clampStr(schoolName, 150),
    role: allowedRole,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const path = `users/${fbUser.uid}`;
  try {
    await setDoc(doc(db, 'users', fbUser.uid), profileDoc);
    currentUserProfile = {
      id: fbUser.uid,
      uid: fbUser.uid,
      fullName: profileDoc.fullName,
      email: profileDoc.email,
      contactNumber: profileDoc.contactNumber,
      schoolName: profileDoc.schoolName,
      role: profileDoc.role,
    };
    needsProfileSetup = false;
    startPrivateReservationsListener(currentUserProfile);
    notifyStateChange();
    return { ok: true, user: currentUserProfile };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
    return { ok: false, error: 'Failed to save user profile.' };
  }
}

export async function logoutUser() {
  try {
    localStorage.removeItem(DEMO_STORAGE_KEYS.SESSION);
  } catch {
    // ignore
  }
  stopPrivateReservationsListener();
  currentUserProfile = null;
  needsProfileSetup = false;
  needsEmailVerification = false;
  if (auth.currentUser) {
    await signOut(auth);
  }
  notifyStateChange();
}

function generateSixDigitCode() {
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    const arr = new Uint32Array(1);
    window.crypto.getRandomValues(arr);
    return String(arr[0] % 1000000).padStart(6, '0');
  }
  return String(Math.floor(100000 + Math.random() * 900000));
}

export async function requestPasswordReset(email) {
  const trimmed = String(email || '').trim();
  const normalizedEmail = trimmed.toLowerCase();
  if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }

  const presetDemo = DEMO_USERS.find((u) => u.email.toLowerCase() === normalizedEmail);
  if (presetDemo) {
    return {
      ok: true,
      mode: 'demo-preset',
      email: presetDemo.email,
      role: presetDemo.role,
    };
  }

  const localUser = getLocalRegisteredUsers().find(
    (u) => u.email.toLowerCase() === normalizedEmail
  );
  if (localUser) {
    const code = generateSixDigitCode();
    const codeHash = await hashDemoPassword(code, `reset:${normalizedEmail}`);
    try {
      sessionStorage.setItem(
        'bulan_demo_reset_pending_v1',
        JSON.stringify({
          email: normalizedEmail,
          codeHash,
          expiresAt: Date.now() + 10 * 60 * 1000,
        })
      );
    } catch {
      return { ok: false, error: 'Unable to initialize local recovery code.' };
    }
    return {
      ok: true,
      mode: 'demo-code',
      email: localUser.email,
      demoCode: code,
    };
  }

  try {
    await sendPasswordResetEmail(auth, trimmed);
    return {
      ok: true,
      mode: 'firebase-email',
      email: trimmed,
    };
  } catch (err) {
    if (err?.code === 'auth/operation-not-allowed') {
      return {
        ok: false,
        error:
          'Password reset emails require Email/Password sign-in to be enabled in Firebase Console → Authentication → Sign-in method. If you sign in with Google, click "Continue with Google" above.',
      };
    }
    if (err?.code === 'auth/invalid-email') {
      return { ok: false, error: 'Please enter a valid email address.' };
    }
    if (err?.code === 'auth/too-many-requests') {
      return { ok: false, error: 'Too many requests. Please wait a few minutes before trying again.' };
    }
    return { ok: false, error: mapAuthError(err) };
  }
}

export async function completeLocalPasswordReset({ email, code, newPassword }) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const cleanCode = String(code || '').replace(/\D/g, '').slice(0, 6);

  if (cleanCode.length !== 6) {
    return { ok: false, error: 'Enter the 6-digit verification code.' };
  }

  let pending = null;
  try {
    const raw = sessionStorage.getItem('bulan_demo_reset_pending_v1');
    if (raw) pending = JSON.parse(raw);
  } catch {
    pending = null;
  }

  if (!pending || pending.email !== normalizedEmail) {
    return { ok: false, error: 'No active reset request found for this email. Please request a new code.' };
  }
  if (Date.now() > Number(pending.expiresAt || 0)) {
    return { ok: false, error: 'Verification code has expired. Please request a new code.' };
  }

  const expectedHash = await hashDemoPassword(cleanCode, `reset:${normalizedEmail}`);
  if (expectedHash !== pending.codeHash) {
    return { ok: false, error: 'Invalid 6-digit verification code. Please check the code and try again.' };
  }

  const localUsers = getLocalRegisteredUsers();
  const idx = localUsers.findIndex((u) => u.email.toLowerCase() === normalizedEmail);
  if (idx === -1) {
    return { ok: false, error: 'Account not found in local Demo Mode.' };
  }

  const newSalt = generateSaltHex();
  const newHash = await hashDemoPassword(newPassword, newSalt);
  localUsers[idx] = {
    ...localUsers[idx],
    passwordSalt: newSalt,
    passwordHash: newHash,
  };
  saveLocalRegisteredUsers(localUsers);

  try {
    sessionStorage.removeItem('bulan_demo_reset_pending_v1');
  } catch {
    // ignore
  }

  return { ok: true };
}

function mapAuthError(err) {
  const code = err?.code || '';
  if (code === 'auth/popup-closed-by-user') {
    return 'Sign-in window was closed before completing login.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Sign-in popup was blocked by your browser. Please allow popups for this site and try again.';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'Email/Password sign-in is not enabled in Firebase Console yet. Please click "Continue with Google" above, or enable Email/Password in Firebase Console → Authentication → Sign-in method.';
  }
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return 'Invalid email address or password. Please verify your credentials and try again.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'An account with this email address is already registered.';
  }
  if (code === 'auth/weak-password') {
    return 'Password is too weak. Please meet all security requirements.';
  }
  return err?.message || 'Authentication failed. Please try again.';
}

/* ==========================================================================
   Reservation Operations (Firestore CREATE, READ, UPDATE + Conflict Detection)
   ========================================================================== */

/**
 * Merges privateReservationsCache (full details for owned docs or all docs if Admin)
 * with publicSlotsCache (active PENDING/APPROVED calendar slots across all schools).
 */
export function getReservations() {
  if (isDemoModeActive()) {
    return getDemoReservations().sort((a, b) => {
      if (a.reservationDate !== b.reservationDate) {
        return a.reservationDate.localeCompare(b.reservationDate);
      }
      return a.startTime.localeCompare(b.startTime);
    });
  }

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

export async function seedSampleDemoData(adminUser) {
  if (!auth.currentUser || !adminUser || adminUser.role !== USER_ROLES.ADMIN) {
    return { ok: false, error: 'Only an LGU Admin can seed sample records.' };
  }

  const today = getTodayDateStr();
  const dateMorningAfternoon = addDaysToDateStr(today, 9);
  const datePending = addDaysToDateStr(today, 12);
  const dateApproved2 = addDaysToDateStr(today, 16);
  const dateRejected = addDaysToDateStr(today, 19);

  const samples = [
    {
      id: 'RES-DEMO-0001',
      userId: auth.currentUser.uid,
      schoolName: 'Bulan National High School',
      contactPerson: 'Maria Clara Santos',
      contactNumber: '09184123301',
      reservationDate: dateMorningAfternoon,
      startTime: '08:00',
      endTime: '11:30',
      eventPurpose: 'District Youth Leadership & Brigada Eskwela Orientation (Sample)',
      estimatedAttendees: 180,
      equipmentNeeded: ['Stage', 'Sound System', 'Chairs'],
      submissionDate: addDaysToDateStr(today, -3),
      status: RESERVATION_STATUS.APPROVED,
      coordinatorEndorsed: true,
      endorsedBy: 'Elena R. Reyes',
      endorsedDate: addDaysToDateStr(today, -2),
      adminRemarks: 'Sample approved morning slot. Official letter noted.',
    },
    {
      id: 'RES-DEMO-0002',
      userId: auth.currentUser.uid,
      schoolName: 'Bulan South Central School',
      contactPerson: 'Juan Paolo Dela Cruz',
      contactNumber: '09206617712',
      reservationDate: dateMorningAfternoon,
      startTime: '13:30',
      endTime: '16:30',
      eventPurpose: 'Inter-School Science Quiz Bee Finals (Sample)',
      estimatedAttendees: 140,
      equipmentNeeded: ['Stage', 'Sound System', 'Chairs', 'Tables'],
      submissionDate: addDaysToDateStr(today, -2),
      status: RESERVATION_STATUS.APPROVED,
      coordinatorEndorsed: false,
      endorsedBy: '',
      endorsedDate: '',
      adminRemarks: 'Sample approved afternoon slot (non-overlapping with morning schedule).',
    },
    {
      id: 'RES-DEMO-0003',
      userId: auth.currentUser.uid,
      schoolName: 'Bulan National High School',
      contactPerson: 'Maria Clara Santos',
      contactNumber: '09184123301',
      reservationDate: datePending,
      startTime: '09:00',
      endTime: '15:00',
      eventPurpose: 'Senior High School Career Guidance Seminar (Sample)',
      estimatedAttendees: 220,
      equipmentNeeded: ['Stage', 'Sound System', 'Chairs', 'Podium / Lectern'],
      submissionDate: today,
      status: RESERVATION_STATUS.PENDING,
      coordinatorEndorsed: false,
      endorsedBy: '',
      endorsedDate: '',
      adminRemarks: '',
    },
    {
      id: 'RES-DEMO-0004',
      userId: auth.currentUser.uid,
      schoolName: 'Bulan South Central School',
      contactPerson: 'Juan Paolo Dela Cruz',
      contactNumber: '09206617712',
      reservationDate: dateApproved2,
      startTime: '08:30',
      endTime: '12:00',
      eventPurpose: 'Municipal Reading Month Culminating Program (Sample)',
      estimatedAttendees: 160,
      equipmentNeeded: ['Stage', 'Sound System', 'Chairs'],
      submissionDate: addDaysToDateStr(today, -1),
      status: RESERVATION_STATUS.APPROVED,
      coordinatorEndorsed: true,
      endorsedBy: 'School Head Coordinator',
      endorsedDate: today,
      adminRemarks: 'Sample approved booking.',
    },
    {
      id: 'RES-DEMO-0005',
      userId: auth.currentUser.uid,
      schoolName: 'Bulan National High School',
      contactPerson: 'Maria Clara Santos',
      contactNumber: '09184123301',
      reservationDate: dateRejected,
      startTime: '18:00',
      endTime: '21:00',
      eventPurpose: 'Late-Evening Student Organization Practice (Sample)',
      estimatedAttendees: 90,
      equipmentNeeded: ['Sound System'],
      submissionDate: addDaysToDateStr(today, -4),
      status: RESERVATION_STATUS.REJECTED,
      coordinatorEndorsed: false,
      endorsedBy: '',
      endorsedDate: '',
      adminRemarks: 'Sample rejected entry: Requested time exceeds regular school curfew hours.',
    },
  ];

  const batch = writeBatch(db);
  const nowTs = serverTimestamp();

  for (const item of samples) {
    batch.set(doc(db, 'reservations', item.id), {
      ...item,
      createdAt: nowTs,
      updatedAt: nowTs,
    });
    const { contactPerson: _cp, contactNumber: _cn, adminRemarks: _ar, ...publicFields } = item;
    batch.set(doc(db, 'publicSchedule', item.id), {
      ...publicFields,
      createdAt: nowTs,
      updatedAt: nowTs,
    });
  }

  batch.set(doc(db, 'facilities', 'hall_info'), {
    ...DEFAULT_FACILITIES_DATA,
    updatedAt: nowTs,
  });

  try {
    await batch.commit();
    return { ok: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'reservations/seed');
    return { ok: false, error: 'Failed to seed sample reservations.' };
  }
}

/* ==========================================================================
   Facilities Sample Info Operations (Firestore facilities/hall_info)
   ========================================================================== */

export function getFacilitiesInfo() {
  return facilitiesCache;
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
    facilitiesCache = { ...payload, updatedAt: new Date().toISOString() };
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
