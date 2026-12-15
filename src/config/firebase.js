/**
 * firebase.js
 * Initializes Firebase App, Firebase Auth (Google Sign-In + Email/Password support),
 * Cloud Firestore (using the provisioned databaseId), startup connection check,
 * and structured Firestore error handling.
 */

import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  getAuth,
  getRedirectResult,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'janry.maligaso@sorsu.edu.ph';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

let popupResolverReady = false;
let popupResolverWarmupPromise = null;

export function isPopupResolverReady() {
  return popupResolverReady;
}

export function warmAuthPopupResolver() {
  if (popupResolverReady) return Promise.resolve(true);
  if (!popupResolverWarmupPromise) {
    const resolver = auth?._popupRedirectResolver;
    if (resolver && typeof resolver._initialize === 'function') {
      popupResolverWarmupPromise = Promise.resolve(resolver._initialize(auth))
        .then(() => {
          popupResolverReady = true;
          return true;
        })
        .catch(() => {
          popupResolverWarmupPromise = null;
          return false;
        });
    } else {
      return Promise.resolve(false);
    }
  }
  return popupResolverWarmupPromise;
}

warmAuthPopupResolver();

export const OperationType = Object.freeze({
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
  LIST: 'list',
  GET: 'get',
  WRITE: 'write',
});

export function handleFirestoreError(error, operationType, path) {
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

testConnection();

export {
  createUserWithEmailAndPassword,
  getRedirectResult,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile,
};
