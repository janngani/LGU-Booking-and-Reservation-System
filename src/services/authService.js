/**
 * authService.js
 * Firebase Authentication, User Profile management, Demo Mode auth fallback,
 * email verification workflow, and password reset handlers.
 */

import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { USER_ROLES } from '../config/constants.js';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  OperationType,
  auth,
  createUserWithEmailAndPassword,
  db,
  getRedirectResult,
  googleProvider,
  handleFirestoreError,
  isPopupResolverReady,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile,
  warmAuthPopupResolver,
} from '../config/firebase.js';
import { clampStr } from '../utils/dom.js';
import { isValidEmail, isValidPhone11, normalizePhoneDigits11 } from '../utils/validation.js';
import {
  DEMO_STORAGE_KEYS,
  DEMO_USERS,
  generateSaltHex,
  generateSixDigitCode,
  getDemoReservations,
  getDemoSessionUser,
  getLocalRegisteredUsers,
  hashDemoPassword,
  saveLocalRegisteredUsers,
} from './demoStore.js';
import { startFacilitiesListener } from './facilityService.js';
import {
  startPrivateReservationsListener,
  startPublicSlotsListener,
  stopPrivateReservationsListener,
} from './reservationService.js';
import { getAppState, notifyStateChange, setAppState } from './state.js';

export function isAuthReady() {
  return getAppState().authInitialized;
}

export function isPendingProfileSetup() {
  const { currentFirebaseUser, needsProfileSetup } = getAppState();
  return Boolean(currentFirebaseUser && needsProfileSetup);
}

export function isPendingEmailVerification() {
  const { currentFirebaseUser, needsEmailVerification } = getAppState();
  return Boolean(currentFirebaseUser && needsEmailVerification);
}

export function getFirebaseAuthUser() {
  return getAppState().currentFirebaseUser;
}

export function isBootstrappedAdminEmail(email) {
  return String(email || '').trim().toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();
}

export function getCurrentUser() {
  return getAppState().currentUserProfile || getDemoSessionUser();
}

const pendingProfileLoads = new Map();
let interactiveGoogleAuthDepth = 0;

export function isInteractiveAuthInProgress() {
  return interactiveGoogleAuthDepth > 0;
}

async function loadUserProfile(fbUser) {
  const existingProfile = getAppState().currentUserProfile;
  if (existingProfile && existingProfile.uid === fbUser.uid) {
    return existingProfile;
  }

  if (pendingProfileLoads.has(fbUser.uid)) {
    return pendingProfileLoads.get(fbUser.uid);
  }

  const userPath = `users/${fbUser.uid}`;
  const loadPromise = (async () => {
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
    } finally {
      pendingProfileLoads.delete(fbUser.uid);
    }
  })();

  pendingProfileLoads.set(fbUser.uid, loadPromise);
  return loadPromise;
}

export function initializeAuthAndStorage() {
  startFacilitiesListener();
  startPublicSlotsListener();
  warmAuthPopupResolver();
  getRedirectResult(auth).catch((err) => {
    const code = err?.code || '';
    if (code && code !== 'auth/no-auth-event') {
      setAppState({ authNoticeError: mapAuthError(err) });
      notifyStateChange();
    }
    console.warn('Redirect sign-in notice:', code || err?.message || err);
  });

  onAuthStateChanged(auth, async (fbUser) => {
    setAppState({ currentFirebaseUser: fbUser });
    if (interactiveGoogleAuthDepth > 0) {
      return;
    }

    if (!fbUser) {
      setAppState({
        currentUserProfile: null,
        needsProfileSetup: false,
        needsEmailVerification: false,
        authInitialized: true,
      });
      stopPrivateReservationsListener();
      notifyStateChange();
      return;
    }

    if (!fbUser.emailVerified) {
      setAppState({
        currentUserProfile: null,
        needsProfileSetup: false,
        needsEmailVerification: true,
        authInitialized: true,
      });
      stopPrivateReservationsListener();
      notifyStateChange();
      return;
    }

    setAppState({ needsEmailVerification: false });
    try {
      const profile = await loadUserProfile(fbUser);
      if (profile) {
        setAppState({ currentUserProfile: profile, needsProfileSetup: false });
        startPrivateReservationsListener(profile);
      } else {
        setAppState({ currentUserProfile: null, needsProfileSetup: true });
        stopPrivateReservationsListener();
      }
    } catch (err) {
      console.error('Failed to load user profile:', err);
      setAppState({ currentUserProfile: null, needsProfileSetup: false });
    }

    setAppState({ authInitialized: true });
    notifyStateChange();
  });
}

function mapAuthError(err) {
  const code = err?.code || '';
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'Sign-in window was closed before completing login.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Sign-in popup was blocked by your browser. Please allow popups for this site and try again.';
  }
  if (code === 'auth/unauthorized-domain') {
    return 'This domain is not authorized in Firebase Authentication → Settings → Authorized domains.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Network error while connecting to Google Sign-In. Check your connection and try again.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many verification or sign-in attempts. Please wait a few minutes before trying again.';
  }
  if (code === 'auth/account-exists-with-different-credential') {
    return 'An account already exists with this email using a different sign-in method.';
  }
  if (code === 'auth/user-disabled') {
    return 'This account has been disabled. Please contact the system administrator.';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'Email sign-in is currently unavailable. Please continue with Google above.';
  }
  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found'
  ) {
    return 'Invalid email address or password.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'An account with this email is already registered. Switch to Sign In to resend the verification email, or use Continue with Google.';
  }
  if (code === 'auth/weak-password') {
    return 'Password does not meet all security requirements.';
  }
  return err?.message || 'Authentication failed. Please try again.';
}

function isEmbeddedIframe() {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

function clearOriginValidationCache() {
  try {
    const resolver = auth?._popupRedirectResolver;
    if (resolver?.originValidationPromises && typeof auth?._key === 'function') {
      delete resolver.originValidationPromises[auth._key()];
    }
  } catch {
    // ignore
  }
}

async function sendVerificationEmailWithFallback(fbUser) {
  try {
    const continueUrl =
      typeof window !== 'undefined' && /^https?:$/.test(window.location.protocol)
        ? `${window.location.origin}/#auth`
        : '';
    if (continueUrl) {
      await sendEmailVerification(fbUser, { url: continueUrl });
      return;
    }
  } catch (err) {
    const code = err?.code || '';
    if (code !== 'auth/unauthorized-continue-uri' && code !== 'auth/invalid-continue-uri') {
      throw err;
    }
  }
  await sendEmailVerification(fbUser);
}

async function tryCompleteStashedProfile(fbUser) {
  let stashed = null;
  try {
    const raw = sessionStorage.getItem(`pending_profile_${fbUser.uid}`);
    if (raw) stashed = JSON.parse(raw);
  } catch {
    stashed = null;
  }

  if (!stashed) return null;
  const saved = await saveUserProfile(stashed);
  if (saved.ok) {
    try {
      sessionStorage.removeItem(`pending_profile_${fbUser.uid}`);
    } catch {
      // ignore
    }
  }
  return saved;
}

async function startRedirectSignIn() {
  const result = await Promise.race([
    signInWithRedirect(auth, googleProvider).then(() => 'started'),
    new Promise((resolve) => setTimeout(() => resolve('timeout'), 6000)),
  ]);
  if (result === 'timeout') {
    return {
      ok: false,
      error:
        'Could not redirect to Google Sign-In. Please allow popups or third-party cookies for this site, check your network, or sign in with Email & Password below.',
    };
  }
  return { ok: true, redirecting: true };
}

export async function loginWithGoogle() {
  interactiveGoogleAuthDepth += 1;
  setAppState({ authNoticeError: '', authNoticeSuccess: '' });
  try {
    localStorage.removeItem(DEMO_STORAGE_KEYS.SESSION);
  } catch {
    // ignore
  }

  try {
    if (!isPopupResolverReady()) {
      const warmupTimeoutMs = isEmbeddedIframe() ? 4500 : 4000;
      const warmed = await Promise.race([
        warmAuthPopupResolver(),
        new Promise((resolve) => setTimeout(() => resolve('timeout'), warmupTimeoutMs)),
      ]);
      if (warmed !== true) {
        if (!isEmbeddedIframe()) {
          return await startRedirectSignIn();
        }
        return {
          ok: false,
          error:
            'Google Sign-In popup could not load inside this embedded view. Open the site in a new browser tab or allow third-party cookies/popups.',
        };
      }
    }

    const cred = await signInWithPopup(auth, googleProvider);
    const fbUser = cred.user;
    setAppState({ currentFirebaseUser: fbUser, authInitialized: true });

    if (!fbUser.emailVerified) {
      setAppState({ needsEmailVerification: true });
      notifyStateChange();
      return { ok: true, needsVerification: true };
    }

    setAppState({ needsEmailVerification: false });
    const profile = await Promise.race([
      loadUserProfile(fbUser),
      new Promise((_, reject) =>
        setTimeout(
          () =>
            reject(
              new Error(
                'Signed in to Google, but loading your profile timed out. Please try again.'
              )
            ),
          10000
        )
      ),
    ]);
    if (profile) {
      setAppState({ currentUserProfile: profile, needsProfileSetup: false });
      startPrivateReservationsListener(profile);
      notifyStateChange();
      return { ok: true, user: profile };
    }

    const stashedResult = await tryCompleteStashedProfile(fbUser);
    if (stashedResult?.ok && stashedResult.user) {
      return stashedResult;
    }

    setAppState({ currentUserProfile: null, needsProfileSetup: true });
    notifyStateChange();
    return { ok: true, needsProfile: true };
  } catch (err) {
    clearOriginValidationCache();
    const code = err?.code || '';
    if (
      !isEmbeddedIframe() &&
      (code === 'auth/popup-blocked' ||
        code === 'auth/web-storage-unsupported' ||
        code === 'auth/network-request-failed')
    ) {
      try {
        return await startRedirectSignIn();
      } catch (redirectErr) {
        return { ok: false, error: mapAuthError(redirectErr) };
      }
    }
    return { ok: false, error: mapAuthError(err) };
  } finally {
    interactiveGoogleAuthDepth = Math.max(0, interactiveGoogleAuthDepth - 1);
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
    setAppState({ currentFirebaseUser: fbUser });

    if (!fbUser.emailVerified) {
      setAppState({ needsEmailVerification: true });
      notifyStateChange();
      return {
        ok: false,
        needsVerification: true,
        error:
          'Please verify your email address via the verification link sent to your inbox before accessing the portal.',
      };
    }

    setAppState({ needsEmailVerification: false });
    const profile = await loadUserProfile(fbUser);
    if (profile) {
      setAppState({ currentUserProfile: profile, needsProfileSetup: false });
      startPrivateReservationsListener(profile);
      notifyStateChange();
      return { ok: true, user: profile };
    }

    setAppState({ needsProfileSetup: true });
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

  interactiveGoogleAuthDepth += 1;
  setAppState({ authNoticeError: '', authNoticeSuccess: '' });
  try {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    const fbUser = cred.user;
    setAppState({ currentFirebaseUser: fbUser, authInitialized: true });

    try {
      await updateProfile(fbUser, { displayName: clampStr(fullName, 120) });
    } catch {
      // Non-fatal if displayName update fails before verification
    }

    if (fbUser.emailVerified) {
      return await saveUserProfile({ fullName, contactNumber, schoolName, role });
    }

    try {
      sessionStorage.setItem(
        `pending_profile_${fbUser.uid}`,
        JSON.stringify({ fullName, contactNumber, schoolName, role })
      );
    } catch {
      // Ignore sessionStorage restrictions
    }

    try {
      await sendVerificationEmailWithFallback(fbUser);
      setAppState({
        needsEmailVerification: true,
        authNoticeSuccess: `Verification email sent to ${fbUser.email || email.trim()}. Check your Gmail Inbox and Spam / Junk folder, then click Continue.`,
        authNoticeError: '',
      });
      notifyStateChange();
      return { ok: true, needsVerification: true };
    } catch (sendErr) {
      const msg = mapAuthError(sendErr);
      setAppState({
        needsEmailVerification: true,
        authNoticeSuccess: '',
        authNoticeError: `Account created, but sending the verification email failed: ${msg}`,
      });
      notifyStateChange();
      return { ok: true, needsVerification: true, warning: msg };
    }
  } catch (err) {
    if (err?.code === 'auth/operation-not-allowed') {
      const digitsOnly = normalizePhoneDigits11(contactNumber);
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
  } finally {
    interactiveGoogleAuthDepth = Math.max(0, interactiveGoogleAuthDepth - 1);
  }
}

export async function refreshVerificationAndProfile() {
  if (!auth.currentUser) return { ok: false, error: 'No active sign-in session.' };
  try {
    await auth.currentUser.reload();
    const fbUser = auth.currentUser;
    setAppState({ currentFirebaseUser: fbUser });

    if (!fbUser.emailVerified) {
      return {
        ok: false,
        error:
          'Email is not verified yet. Open the verification link in your Gmail Inbox or Spam / Junk folder, then click Continue.',
      };
    }

    await fbUser.getIdToken(true);
    setAppState({ needsEmailVerification: false, authNoticeError: '', authNoticeSuccess: '' });
    const profile = await loadUserProfile(fbUser);

    if (!profile) {
      const stashedResult = await tryCompleteStashedProfile(fbUser);
      if (stashedResult?.ok && stashedResult.user) {
        return stashedResult;
      }

      setAppState({ needsProfileSetup: true });
      notifyStateChange();
      return { ok: true, needsProfile: true };
    }

    setAppState({ currentUserProfile: profile, needsProfileSetup: false });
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
    await sendVerificationEmailWithFallback(auth.currentUser);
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

  const digitsOnly = normalizePhoneDigits11(contactNumber);
  if (!isValidPhone11(digitsOnly)) {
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
    const savedProfile = {
      id: fbUser.uid,
      uid: fbUser.uid,
      fullName: profileDoc.fullName,
      email: profileDoc.email,
      contactNumber: profileDoc.contactNumber,
      schoolName: profileDoc.schoolName,
      role: profileDoc.role,
    };
    setAppState({ currentUserProfile: savedProfile, needsProfileSetup: false });
    startPrivateReservationsListener(savedProfile);
    notifyStateChange();
    return { ok: true, user: savedProfile };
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
  setAppState({
    currentUserProfile: null,
    needsProfileSetup: false,
    needsEmailVerification: false,
  });
  if (auth.currentUser) {
    await signOut(auth);
  }
  notifyStateChange();
}

export async function requestPasswordReset(email) {
  const trimmed = String(email || '').trim();
  const normalizedEmail = trimmed.toLowerCase();
  if (!trimmed || !isValidEmail(trimmed)) {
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
        error: 'Password reset via email is unavailable. Please continue with Google Sign-In.',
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
    return { ok: false, error: 'No active reset request found for this email.' };
  }
  if (Date.now() > Number(pending.expiresAt || 0)) {
    return { ok: false, error: 'Verification code has expired. Request a new code.' };
  }

  const expectedHash = await hashDemoPassword(cleanCode, `reset:${normalizedEmail}`);
  if (expectedHash !== pending.codeHash) {
    return { ok: false, error: 'Invalid verification code.' };
  }

  const localUsers = getLocalRegisteredUsers();
  const idx = localUsers.findIndex((u) => u.email.toLowerCase() === normalizedEmail);
  if (idx === -1) {
    return { ok: false, error: 'Account not found.' };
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
