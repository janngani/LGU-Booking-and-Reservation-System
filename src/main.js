/**
 * main.js
 * Application bootstrap wiring Firebase initialization, modal controller,
 * role-separated router, reactive state subscription, and hash navigation.
 */

import { initModalController, isModalOpen } from './components/modal.js';
import { createRouter } from './router.js';
import { initializeAuthAndStorage } from './services/authService.js';
import { subscribeToAppState } from './services/state.js';

initializeAuthAndStorage();
initModalController();

const appRoot = document.getElementById('app');
const router = createRouter(appRoot);

subscribeToAppState(() => {
  const activeTag = document.activeElement?.tagName;
  const isTyping = activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT';
  const currentRoute = router.getCurrentRoute();
  const isFormRoute =
    currentRoute === 'student-reserve' || currentRoute === 'coordinator-reserve';

  if (!isModalOpen() && !isTyping && !isFormRoute) {
    router.renderApp();
  }
});

window.addEventListener('hashchange', () => {
  router.syncRouteFromHash();
  router.renderApp();
});

router.renderApp();
