/**
 * demoStore.js
 * Local demonstration users, localStorage reservation persistence,
 * demo password hashing, and local recovery-code storage.
 */

import { RESERVATION_STATUS, USER_ROLES } from '../config/constants.js';
import { addDaysToDateStr, getTodayDateStr } from '../utils/date.js';
import { getAppState, notifyStateChange } from './state.js';

export const DEMO_STORAGE_KEYS = {
  SESSION: 'bulan_demo_session_v1',
  RESERVATIONS: 'bulan_demo_reservations_v1',
  REGISTERED_USERS: 'bulan_demo_registered_users_v1',
};

export const DEMO_USERS = [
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

export function buildDemoSampleReservations() {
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

export function getLocalRegisteredUsers() {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEYS.REGISTERED_USERS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalRegisteredUsers(list) {
  try {
    localStorage.setItem(DEMO_STORAGE_KEYS.REGISTERED_USERS, JSON.stringify(list));
  } catch {
    // ignore storage quota errors
  }
}

export function generateSaltHex() {
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    const bytes = new Uint8Array(16);
    window.crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export async function hashDemoPassword(password, salt) {
  const input = `${salt}:${password}`;
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const encoded = new TextEncoder().encode(input);
    const digest = await window.crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  }
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `fnv1a_${(h >>> 0).toString(16)}`;
}

export function generateSixDigitCode() {
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    const arr = new Uint32Array(1);
    window.crypto.getRandomValues(arr);
    return String(arr[0] % 1000000).padStart(6, '0');
  }
  return String(Math.floor(100000 + Math.random() * 900000));
}

export function getDemoSessionUser() {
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

export function getDemoReservations() {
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

export function saveDemoReservations(list) {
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
  const { currentUserProfile } = getAppState();
  return !currentUserProfile && Boolean(getDemoSessionUser());
}
