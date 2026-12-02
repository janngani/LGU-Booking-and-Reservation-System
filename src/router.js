/**
 * router.js
 * Role-separated route registry, legacy hash compatibility, strict role guards,
 * guest shell rendering, and authenticated portal routing.
 */

import { renderPortalShellLayout } from './components/portalShell.js';
import { closeModal, openModal } from './components/modal.js';
import { showToast } from './components/toast.js';
import { USER_ROLES } from './config/constants.js';
import { renderAdminCalendarPage } from './pages/admin/adminCalendarPage.js';
import { renderAdminDashboardPage } from './pages/admin/adminDashboardPage.js';
import { renderAdminFacilitiesPage } from './pages/admin/adminFacilitiesPage.js';
import { renderAdminRequestsPage } from './pages/admin/adminRequestsPage.js';
import { renderCoordinatorCalendarPage } from './pages/coordinator/coordinatorCalendarPage.js';
import { renderCoordinatorEndorsementsPage } from './pages/coordinator/coordinatorEndorsementsPage.js';
import { renderCoordinatorGuidelinesPage } from './pages/coordinator/coordinatorGuidelinesPage.js';
import { renderCoordinatorHomePage } from './pages/coordinator/coordinatorHomePage.js';
import { renderCoordinatorReservationsPage } from './pages/coordinator/coordinatorReservationsPage.js';
import { renderCoordinatorReservePage } from './pages/coordinator/coordinatorReservePage.js';
import { renderAuthPage } from './pages/public/authPage.js';
import { renderLandingPage } from './pages/public/landingPage.js';
import { renderPublicCalendarPage } from './pages/public/publicCalendarPage.js';
import { renderPublicGuidelinesPage } from './pages/public/publicGuidelinesPage.js';
import { renderStudentCalendarPage } from './pages/student/studentCalendarPage.js';
import { renderStudentGuidelinesPage } from './pages/student/studentGuidelinesPage.js';
import { renderStudentHomePage } from './pages/student/studentHomePage.js';
import { renderStudentReservationsPage } from './pages/student/studentReservationsPage.js';
import { renderStudentReservePage } from './pages/student/studentReservePage.js';
import {
  getCurrentUser,
  isAuthReady,
  isPendingEmailVerification,
  isPendingProfileSetup,
  logoutUser,
} from './services/authService.js';
import { initScrollReveals } from './utils/dom.js';

export const PAGE_LABELS = {
  landing: 'Overview',
  auth: 'Sign In',
  calendar: 'Availability',
  guidelines: 'Guidelines',

  'student-home': 'Home & Hall Info',
  'student-calendar': 'Availability Calendar',
  'student-reserve': 'Submit Reservation',
  'student-reservations': 'My Reservations',
  'student-guidelines': 'Guidelines',

  'coordinator-home': 'Overview',
  'coordinator-endorsements': 'Endorsement Queue',
  'coordinator-calendar': 'Availability Calendar',
  'coordinator-reserve': 'Submit Request',
  'coordinator-reservations': 'School Reservations',
  'coordinator-guidelines': 'Guidelines',

  'admin-dashboard': 'Dashboard',
  'admin-requests': 'Reservation Requests',
  'admin-calendar': 'Master Calendar',
  'admin-facilities': 'Hall & Facilities',
};

const ROLE_ROUTES = {
  [USER_ROLES.STUDENT]: [
    'student-home',
    'student-calendar',
    'student-reserve',
    'student-reservations',
    'student-guidelines',
  ],
  [USER_ROLES.COORDINATOR]: [
    'coordinator-home',
    'coordinator-endorsements',
    'coordinator-calendar',
    'coordinator-reserve',
    'coordinator-reservations',
    'coordinator-guidelines',
  ],
  [USER_ROLES.ADMIN]: [
    'admin-dashboard',
    'admin-requests',
    'admin-calendar',
    'admin-facilities',
  ],
};

export function getDefaultRouteForRole(role) {
  if (role === USER_ROLES.ADMIN) return 'admin-dashboard';
  if (role === USER_ROLES.COORDINATOR) return 'coordinator-home';
  return 'student-home';
}

function mapLegacyRouteForRole(routeId, role) {
  if (role === USER_ROLES.ADMIN) {
    if (routeId === 'admin') return 'admin-dashboard';
    if (routeId === 'calendar') return 'admin-calendar';
    if (routeId === 'home') return 'admin-dashboard';
    if (routeId === 'my-reservations' || routeId === 'reserve') return 'admin-requests';
    return null;
  }

  if (role === USER_ROLES.COORDINATOR) {
    if (routeId === 'home') return 'coordinator-home';
    if (routeId === 'calendar') return 'coordinator-calendar';
    if (routeId === 'reserve') return 'coordinator-reserve';
    if (routeId === 'my-reservations') return 'coordinator-reservations';
    if (routeId === 'guidelines') return 'coordinator-guidelines';
    return null;
  }

  if (routeId === 'home') return 'student-home';
  if (routeId === 'calendar') return 'student-calendar';
  if (routeId === 'reserve') return 'student-reserve';
  if (routeId === 'my-reservations') return 'student-reservations';
  if (routeId === 'guidelines') return 'student-guidelines';
  return null;
}

export function createRouter(appRoot) {
  let currentRoute = 'landing';
  let pendingReserveDate = null;
  let pendingAdminFilter = null;
  let mobileSidebarOpen = false;

  function getCurrentRoute() {
    return currentRoute;
  }

  function resolveRouteForUser(rawRoute, user) {
    if (!user) {
      if (rawRoute === 'calendar' || rawRoute === 'guidelines' || rawRoute === 'auth') {
        return rawRoute;
      }
      return 'landing';
    }

    const allowed = ROLE_ROUTES[user.role] || ROLE_ROUTES[USER_ROLES.STUDENT];
    if (allowed.includes(rawRoute)) {
      return rawRoute;
    }

    const mapped = mapLegacyRouteForRole(rawRoute, user.role);
    if (mapped && allowed.includes(mapped)) {
      return mapped;
    }

    return getDefaultRouteForRole(user.role);
  }

  function syncRouteFromHash() {
    const raw = window.location.hash.replace(/^#/, '').trim();
    if (raw) {
      currentRoute = raw;
    }
  }

  function navigate(routeId) {
    mobileSidebarOpen = false;
    const user = getCurrentUser();
    const resolved = resolveRouteForUser(routeId, user);
    currentRoute = resolved;
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (window.location.hash !== `#${resolved}`) {
      window.location.hash = `#${resolved}`;
    } else {
      renderApp();
    }
  }

  function navigateWithDate(routeId, dateStr) {
    pendingReserveDate = dateStr;
    const user = getCurrentUser();
    if (!user) {
      showToast('Sign in to reserve this date.');
      navigate('auth');
      return;
    }
    navigate(routeId);
  }

  function navigateAdminRequests(filterObj) {
    pendingAdminFilter = filterObj || null;
    navigate('admin-requests');
  }

  function renderGuestSubPage(routeId) {
    appRoot.innerHTML = `
      <div class="landing-page">
        <header class="landing-topbar">
          <a href="#landing" class="landing-brand" id="guest-brand-link">Bulan Multi-Purpose Hall</a>

          <nav class="landing-nav" aria-label="Public Navigation">
            <button type="button" class="landing-nav-link js-guest-nav" data-route="landing">Home</button>
            <button type="button" class="landing-nav-link js-guest-nav ${routeId === 'calendar' ? 'is-active' : ''}" data-route="calendar">Availability</button>
            <button type="button" class="landing-nav-link js-guest-nav ${routeId === 'guidelines' ? 'is-active' : ''}" data-route="guidelines">Guidelines</button>
          </nav>

          <div class="landing-topbar-cta">
            <button type="button" class="btn btn-primary btn-sm js-guest-nav" data-route="auth">
              Portal Login <span class="btn-arrow" aria-hidden="true">&rarr;</span>
            </button>
          </div>
        </header>

        <main id="guest-viewport" class="guest-workspace-main page-enter"></main>

        <footer class="portal-footer">
          <span>Bulan Community Multi-Purpose Hall · Municipality of Bulan, Sorsogon</span>
          <span>Official request letters &amp; fees are settled at the LGU Office.</span>
        </footer>
      </div>
    `;

    appRoot.querySelector('#guest-brand-link')?.addEventListener('click', (e) => {
      e.preventDefault();
      navigate('landing');
    });

    appRoot.querySelectorAll('.js-guest-nav').forEach((btn) => {
      btn.addEventListener('click', () => navigate(btn.getAttribute('data-route')));
    });

    const viewport = appRoot.querySelector('#guest-viewport');
    if (routeId === 'calendar') {
      renderPublicCalendarPage(viewport, { navigateWithDate });
    } else if (routeId === 'guidelines') {
      renderPublicGuidelinesPage(viewport, {
        navigate: (target) => {
          if (target === 'reserve') {
            showToast('Sign in to submit a reservation request.');
            navigate('auth');
          } else {
            navigate(target);
          }
        },
      });
    }
  }

  function renderAuthenticatedPortal(user) {
    const activePageTitle = PAGE_LABELS[currentRoute] || 'Portal';

    const viewport = renderPortalShellLayout(appRoot, {
      currentUser: user,
      currentRoute,
      activePageTitle,
      mobileSidebarOpen,
      onToggleMobileSidebar: () => {
        mobileSidebarOpen = !mobileSidebarOpen;
        renderApp();
      },
      onCloseMobileSidebar: () => {
        mobileSidebarOpen = false;
        renderApp();
      },
      onNavigate: navigate,
      onLogout: async () => {
        await logoutUser();
        pendingReserveDate = null;
        pendingAdminFilter = null;
        currentRoute = 'landing';
        window.location.hash = '#landing';
        showToast('You have been logged out.');
        renderApp();
      },
    });

    const sharedCtx = {
      currentUser: user,
      navigate,
      navigateWithDate,
      navigateAdminRequests,
      openModal,
      closeModal,
      showToast,
    };

    switch (currentRoute) {
      case 'student-home':
        renderStudentHomePage(viewport, sharedCtx);
        break;
      case 'student-calendar':
        renderStudentCalendarPage(viewport, sharedCtx);
        break;
      case 'student-reserve': {
        const dateToUse = pendingReserveDate;
        pendingReserveDate = null;
        renderStudentReservePage(viewport, { ...sharedCtx, prefilledDate: dateToUse });
        break;
      }
      case 'student-reservations':
        renderStudentReservationsPage(viewport, sharedCtx);
        break;
      case 'student-guidelines':
        renderStudentGuidelinesPage(viewport, sharedCtx);
        break;

      case 'coordinator-home':
        renderCoordinatorHomePage(viewport, sharedCtx);
        break;
      case 'coordinator-endorsements':
        renderCoordinatorEndorsementsPage(viewport, sharedCtx);
        break;
      case 'coordinator-calendar':
        renderCoordinatorCalendarPage(viewport, sharedCtx);
        break;
      case 'coordinator-reserve': {
        const dateToUse = pendingReserveDate;
        pendingReserveDate = null;
        renderCoordinatorReservePage(viewport, { ...sharedCtx, prefilledDate: dateToUse });
        break;
      }
      case 'coordinator-reservations':
        renderCoordinatorReservationsPage(viewport, sharedCtx);
        break;
      case 'coordinator-guidelines':
        renderCoordinatorGuidelinesPage(viewport, sharedCtx);
        break;

      case 'admin-dashboard':
        renderAdminDashboardPage(viewport, sharedCtx);
        break;
      case 'admin-requests': {
        const filterToUse = pendingAdminFilter;
        pendingAdminFilter = null;
        renderAdminRequestsPage(viewport, { ...sharedCtx, initialFilter: filterToUse });
        break;
      }
      case 'admin-calendar':
        renderAdminCalendarPage(viewport, sharedCtx);
        break;
      case 'admin-facilities':
        renderAdminFacilitiesPage(viewport, sharedCtx);
        break;

      default:
        currentRoute = getDefaultRouteForRole(user.role);
        renderAuthenticatedPortal(user);
        break;
    }
  }

  function renderApp() {
    if (!isAuthReady()) {
      appRoot.innerHTML = `
        <div class="landing-page" style="justify-content:center; align-items:center; padding:32px;">
          <div class="card" style="max-width:440px; width:100%; text-align:center;" aria-busy="true">
            <div class="skeleton skeleton-line skeleton-line--lg" style="width:70%; margin:0 auto 12px;"></div>
            <div class="skeleton skeleton-line" style="width:90%; margin:0 auto 8px;"></div>
            <div class="skeleton skeleton-line skeleton-line--sm" style="width:60%; margin:0 auto;"></div>
          </div>
        </div>
      `;
      return;
    }

    const user = getCurrentUser();
    syncRouteFromHash();

    if (!user) {
      const needsOnboarding = isPendingEmailVerification() || isPendingProfileSetup();
      if (currentRoute === 'auth' || needsOnboarding) {
        currentRoute = 'auth';
        renderAuthPage(appRoot, {
          showToast,
          navigate,
          onLoginSuccess: (loggedInUser) => {
            if (pendingReserveDate && loggedInUser.role !== USER_ROLES.ADMIN) {
              navigate(
                loggedInUser.role === USER_ROLES.COORDINATOR
                  ? 'coordinator-reserve'
                  : 'student-reserve'
              );
              return;
            }
            navigate(getDefaultRouteForRole(loggedInUser.role));
          },
        });
      } else if (currentRoute === 'calendar' || currentRoute === 'guidelines') {
        renderGuestSubPage(currentRoute);
      } else {
        currentRoute = 'landing';
        renderLandingPage(appRoot, { currentUser: null, navigate });
      }
      initScrollReveals(appRoot);
      return;
    }

    const resolved = resolveRouteForUser(currentRoute, user);
    if (resolved !== currentRoute) {
      currentRoute = resolved;
      if (window.location.hash !== `#${resolved}`) {
        window.history.replaceState(null, '', `#${resolved}`);
      }
    }

    renderAuthenticatedPortal(user);
    initScrollReveals(appRoot);
  }

  return {
    getCurrentRoute,
    navigate,
    syncRouteFromHash,
    renderApp,
  };
}
