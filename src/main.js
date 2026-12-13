/**
 * main.js
 * Application bootstrap wiring Firebase initialization, modal controller,
 * role-separated router, reactive state subscription, and hash navigation.
 */

import { initModalController, isModalOpen } from './components/modal.js';
import { createRouter } from './router.js';
import {
  getCurrentUser,
  initializeAuthAndStorage,
  isAuthReady,
  isInteractiveAuthInProgress,
  isPendingEmailVerification,
  isPendingProfileSetup,
} from './services/authService.js';
import { subscribeToAppState } from './services/state.js';

initializeAuthAndStorage();
initModalController();

const appRoot = document.getElementById('app');
const router = createRouter(appRoot);

let lastAuthSnapshot = {
  ready: isAuthReady(),
  userId: getCurrentUser()?.uid || null,
  needsProfile: isPendingProfileSetup(),
  needsVerify: isPendingEmailVerification(),
};

subscribeToAppState(() => {
  const activeTag = document.activeElement?.tagName;
  const isTyping = activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT';
  const currentRoute = router.getCurrentRoute();
  const isFormRoute =
    currentRoute === 'student-reserve' || currentRoute === 'coordinator-reserve';

  const nextSnapshot = {
    ready: isAuthReady(),
    userId: getCurrentUser()?.uid || null,
    needsProfile: isPendingProfileSetup(),
    needsVerify: isPendingEmailVerification(),
  };

  const authStateChanged =
    nextSnapshot.ready !== lastAuthSnapshot.ready ||
    nextSnapshot.userId !== lastAuthSnapshot.userId ||
    nextSnapshot.needsProfile !== lastAuthSnapshot.needsProfile ||
    nextSnapshot.needsVerify !== lastAuthSnapshot.needsVerify;

  lastAuthSnapshot = nextSnapshot;

  if (currentRoute === 'auth' && (isInteractiveAuthInProgress() || !authStateChanged)) {
    return;
  }

  if (!isModalOpen() && !isTyping && !isFormRoute) {
    router.renderApp();
  }
});

window.addEventListener('hashchange', () => {
  router.syncRouteFromHash();
  router.renderApp();
});

router.renderApp();
