/**
 * main.js
 * Application entry point, hash router, public landing + guest views,
 * persistent portal shell navigation, role-based access enforcement,
 * scroll-reveal animations, accessible modal controller, and toast notifications.
 */

import { renderAdminPanelPage } from './js/adminPanel.js';
import { renderAuthPage } from './js/auth.js';
import { renderAvailabilityCalendarPage } from './js/calendar.js';
import { renderGuidelinesPage } from './js/guidelines.js';
import { renderHomePage } from './js/home.js';
import { renderLandingPage } from './js/landing.js';
import { renderMyReservationsPage } from './js/myReservations.js';
import { renderReservationFormPage } from './js/reservationForm.js';
import {
  SEAL_IMAGE_PATH,
  USER_ROLES,
  escapeHtml,
  getCurrentUser,
  initializeStorage,
  isAuthReady,
  isPendingEmailVerification,
  isPendingProfileSetup,
  logoutUser,
  subscribeToAppState,
} from './js/storage.js';

initializeStorage();

const appRoot = document.getElementById('app');
const modalRoot = document.getElementById('modal-root');
const modalTitleEl = document.getElementById('modal-title');
const modalBodyEl = document.getElementById('modal-body');
const modalFooterEl = document.getElementById('modal-footer');
const modalCloseBtn = document.getElementById('modal-close-btn');
const toastRegion = document.getElementById('toast-region');

let currentRoute = 'landing';
let pendingReserveDate = null;
let mobileSidebarOpen = false;

/* ==========================================================================
   Toast, Modal & Scroll Reveal Utilities
   ========================================================================== */

function showToast(message, variant = 'info') {
  if (!toastRegion) return;
  const toast = document.createElement('div');
  toast.className = `toast ${variant === 'success' ? 'toast--success' : variant === 'error' ? 'toast--error' : ''}`;
  toast.textContent = message;
  toastRegion.appendChild(toast);

  window.setTimeout(() => {
    toast.remove();
  }, 4200);
}

function closeModal() {
  if (!modalRoot) return;
  modalRoot.classList.add('hidden');
  modalBodyEl.innerHTML = '';
  modalFooterEl.innerHTML = '';
}

function openModal({ title, bodyHtml, footerHtml = '', onMount = null }) {
  if (!modalRoot) return;
  modalTitleEl.textContent = title;
  modalBodyEl.innerHTML = bodyHtml;
  modalFooterEl.innerHTML = footerHtml;
  modalRoot.classList.remove('hidden');

  if (typeof onMount === 'function') {
    onMount(modalRoot);
  }
}

modalCloseBtn?.addEventListener('click', closeModal);
modalRoot?.addEventListener('click', (e) => {
  if (e.target === modalRoot) {
    closeModal();
  }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && modalRoot && !modalRoot.classList.contains('hidden')) {
    closeModal();
  }
});

function initScrollReveals() {
  const targets = appRoot.querySelectorAll('.reveal-on-scroll');
  if (!targets.length) return;

  if (!('IntersectionObserver' in window)) {
    targets.forEach((el) => el.classList.add('is-visible'));
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12 }
  );

  targets.forEach((el) => observer.observe(el));
}

/* ==========================================================================
   Navigation & Routing
   ========================================================================== */

const PAGE_LABELS = {
  landing: 'Public Portal Overview',
  auth: 'Login / Registration',
  home: 'Home / About the Hall',
  calendar: 'Availability Calendar',
  reserve: 'Reservation Form',
  'my-reservations': 'My Reservations',
  admin: 'Admin Calendar & Panel',
  guidelines: 'Guidelines & Requirements',
};

function getNavItemsForRole(role) {
  if (role === USER_ROLES.ADMIN) {
    return [
      { id: 'admin', label: 'Admin Dashboard & Panel' },
      { id: 'calendar', label: 'Availability Calendar' },
      { id: 'home', label: 'Home / Hall Info' },
    ];
  }

  return [
    { id: 'home', label: 'Home / Hall Info' },
    { id: 'calendar', label: 'Availability Calendar' },
    { id: 'reserve', label: 'Reservation Form' },
    {
      id: 'my-reservations',
      label: role === USER_ROLES.COORDINATOR ? 'School Reservations' : 'My Reservations',
    },
    { id: 'guidelines', label: 'Guidelines & Rules' },
  ];
}

function navigate(routeId) {
  mobileSidebarOpen = false;
  currentRoute = routeId;
  window.scrollTo({ top: 0, behavior: 'smooth' });
  if (window.location.hash !== `#${routeId}`) {
    window.location.hash = `#${routeId}`;
  } else {
    renderApp();
  }
}

function navigateWithDate(routeId, dateStr) {
  pendingReserveDate = dateStr;
  const user = getCurrentUser();
  if (!user) {
    showToast('Please sign in or register to submit a reservation request.');
    navigate('auth');
    return;
  }
  navigate(routeId);
}

function syncRouteFromHash() {
  const raw = window.location.hash.replace(/^#/, '').trim();
  if (raw && PAGE_LABELS[raw]) {
    currentRoute = raw;
  }
}

function renderGuestSubPage(routeId) {
  appRoot.innerHTML = `
    <div class="landing-page">
      <header class="landing-topbar">
        <a href="#landing" class="landing-brand" id="guest-brand-link">
          <span class="seal-frame seal-frame--sm seal-frame--logo">
            <img src="${SEAL_IMAGE_PATH}" alt="Official Seal of the Municipality of Bulan" />
          </span>
          <span class="landing-brand-name">Bulan Multi-Purpose Hall</span>
        </a>

        <nav class="landing-nav" aria-label="Public Navigation">
          <button type="button" class="landing-nav-link js-guest-nav" data-route="landing">Landing Page</button>
          <button type="button" class="landing-nav-link js-guest-nav ${routeId === 'calendar' ? 'is-active' : ''}" data-route="calendar">Availability</button>
          <button type="button" class="landing-nav-link js-guest-nav ${routeId === 'guidelines' ? 'is-active' : ''}" data-route="guidelines">Guidelines</button>
          <button type="button" class="landing-nav-link js-guest-nav" data-route="auth">Sign In</button>
        </nav>

        <div class="landing-topbar-cta">
          <button type="button" class="btn btn-accent btn-sm js-guest-nav" data-route="auth">Portal Login</button>
        </div>
      </header>

      <main id="guest-viewport" class="guest-workspace-main page-enter"></main>

      <footer class="portal-footer">
        <span>Bulan Community Multi-Purpose Hall Student &amp; School Event Reservation System · Municipality of Bulan, Sorsogon</span>
        <span>Sign in with a school or LGU account to submit or manage reservations.</span>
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
    renderAvailabilityCalendarPage(viewport, { navigateWithDate });
  } else if (routeId === 'guidelines') {
    renderGuidelinesPage(viewport, {
      navigate: (target) => {
        if (target === 'reserve') {
          showToast('Please sign in or register to submit a reservation request.');
          navigate('auth');
        } else {
          navigate(target);
        }
      },
    });
  }
}

function renderPortalShell(currentUser) {
  const navItems = getNavItemsForRole(currentUser.role);
  const activePageTitle = PAGE_LABELS[currentRoute] || 'Home / About the Hall';

  const navLinksHtml = navItems
    .map(
      (item) => `
      <button
        type="button"
        class="nav-link ${currentRoute === item.id ? 'is-active' : ''}"
        data-route="${item.id}"
        aria-current="${currentRoute === item.id ? 'page' : 'false'}"
      >
        <span>${escapeHtml(item.label)}</span>
      </button>
    `
    )
    .join('');

  appRoot.innerHTML = `
    <div class="portal-shell">
      ${mobileSidebarOpen ? `<div class="sidebar-overlay" id="sidebar-overlay"></div>` : ''}

      <aside class="sidebar ${mobileSidebarOpen ? 'is-open' : ''}" aria-label="Main Portal Navigation">
        <div>
          <div class="sidebar-brand">
            <div class="seal-frame seal-frame--logo">
              <img src="${SEAL_IMAGE_PATH}" alt="Municipality of Bulan Official Seal" />
            </div>
            <div>
              <div class="sidebar-brand-title">Bulan Community Multi-Purpose Hall</div>
              <div class="sidebar-brand-subtitle">Student &amp; School Event Reservation System</div>
            </div>
          </div>

          <nav class="sidebar-nav">
            ${navLinksHtml}
          </nav>
        </div>

        <div class="sidebar-footer">
          <div class="user-session-box">
            <div class="user-session-name">${escapeHtml(currentUser.fullName)}</div>
            <div class="user-session-meta">${escapeHtml(currentUser.schoolName)}</div>
            <div class="user-session-role">${escapeHtml(currentUser.role)}</div>
          </div>
          <button type="button" id="btn-logout" class="btn btn-logout">
            Log Out
          </button>
        </div>
      </aside>

      <div class="workspace-main">
        <header class="mobile-topbar">
          <div class="mobile-topbar-brand">
            <div class="seal-frame seal-frame--sm seal-frame--logo">
              <img src="${SEAL_IMAGE_PATH}" alt="Municipality of Bulan Seal" />
            </div>
            <span class="mobile-topbar-title">Bulan Multi-Purpose Hall</span>
          </div>
          <button type="button" id="mobile-menu-toggle" class="mobile-menu-btn" aria-expanded="${mobileSidebarOpen}">
            ${mobileSidebarOpen ? 'Close Menu' : 'Menu'}
          </button>
        </header>

        <header class="workspace-topbar">
          <div class="topbar-breadcrumb">
            <span>Municipality of Bulan, Sorsogon</span>
            <span aria-hidden="true">/</span>
            <strong>${escapeHtml(activePageTitle)}</strong>
          </div>
          <div class="topbar-actions">
            ${
              currentUser.role === USER_ROLES.ADMIN
                ? currentRoute !== 'admin'
                  ? `<button type="button" id="topbar-quick-admin" class="btn btn-primary btn-sm">Admin Dashboard</button>`
                  : `<button type="button" id="topbar-quick-calendar" class="btn btn-secondary btn-sm">Availability Calendar</button>`
                : currentRoute !== 'reserve'
                ? `<button type="button" id="topbar-quick-reserve" class="btn btn-primary btn-sm">Submit Reservation</button>`
                : `<button type="button" id="topbar-quick-calendar" class="btn btn-secondary btn-sm">View Calendar</button>`
            }
          </div>
        </header>

        <div class="demo-banner">
          <span>
            ${
              currentUser.isDemo
                ? '<strong>Prototype Demo Mode:</strong> Using local demo storage. Sign in with Google (or enable Email/Password in Firebase Console) for live Cloud Firestore sync.'
                : '<strong>Connected to Firebase:</strong> Accounts and reservation records are persisted live in Cloud Firestore &amp; Firebase Authentication.'
            }
          </span>
          <span class="tabular-nums">${escapeHtml(currentUser.email)}</span>
        </div>

        <main id="page-viewport" class="page-container page-enter" tabindex="-1"></main>

        <footer class="portal-footer">
          <span>Bulan Community Multi-Purpose Hall Student &amp; School Event Reservation System · Municipality of Bulan, Sorsogon</span>
          <span>Official request letters &amp; applicable fees are processed at the LGU Office.</span>
        </footer>
      </div>
    </div>
  `;

  appRoot.querySelectorAll('.nav-link[data-route]').forEach((btn) => {
    btn.addEventListener('click', () => {
      navigate(btn.getAttribute('data-route'));
    });
  });

  appRoot.querySelector('#mobile-menu-toggle')?.addEventListener('click', () => {
    mobileSidebarOpen = !mobileSidebarOpen;
    renderApp();
  });

  appRoot.querySelector('#sidebar-overlay')?.addEventListener('click', () => {
    mobileSidebarOpen = false;
    renderApp();
  });

  appRoot.querySelector('#topbar-quick-reserve')?.addEventListener('click', () => navigate('reserve'));
  appRoot.querySelector('#topbar-quick-admin')?.addEventListener('click', () => navigate('admin'));
  appRoot.querySelector('#topbar-quick-calendar')?.addEventListener('click', () => navigate('calendar'));

  appRoot.querySelector('#btn-logout')?.addEventListener('click', async () => {
    await logoutUser();
    pendingReserveDate = null;
    currentRoute = 'landing';
    window.location.hash = '#landing';
    showToast('You have been logged out.');
    renderApp();
  });

  const viewport = appRoot.querySelector('#page-viewport');
  const sharedCtx = {
    currentUser,
    navigate,
    navigateWithDate,
    openModal,
    closeModal,
    showToast,
  };

  switch (currentRoute) {
    case 'home':
      renderHomePage(viewport, sharedCtx);
      break;
    case 'calendar':
      renderAvailabilityCalendarPage(viewport, sharedCtx);
      break;
    case 'reserve': {
      const dateToUse = pendingReserveDate;
      pendingReserveDate = null;
      renderReservationFormPage(viewport, { ...sharedCtx, prefilledDate: dateToUse });
      break;
    }
    case 'my-reservations':
      renderMyReservationsPage(viewport, sharedCtx);
      break;
    case 'admin':
      renderAdminPanelPage(viewport, sharedCtx);
      break;
    case 'guidelines':
      renderGuidelinesPage(viewport, sharedCtx);
      break;
    default:
      currentRoute = 'home';
      renderHomePage(viewport, sharedCtx);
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
          if (pendingReserveDate) {
            navigate('reserve');
            return;
          }
          const target = loggedInUser.role === USER_ROLES.ADMIN ? 'admin' : 'home';
          navigate(target);
        },
      });
    } else if (currentRoute === 'calendar' || currentRoute === 'guidelines') {
      renderGuestSubPage(currentRoute);
    } else {
      currentRoute = 'landing';
      renderLandingPage(appRoot, { currentUser: null, navigate });
    }
    initScrollReveals();
    return;
  }

  if (user.role === USER_ROLES.ADMIN) {
    const allowedAdminRoutes = ['admin', 'calendar', 'home'];
    if (!allowedAdminRoutes.includes(currentRoute)) {
      currentRoute = 'admin';
    }
    renderPortalShell(user);
    initScrollReveals();
    return;
  }

  if (currentRoute === 'landing' || currentRoute === 'auth' || !PAGE_LABELS[currentRoute]) {
    currentRoute = 'home';
  }
  renderPortalShell(user);
  initScrollReveals();
}

subscribeToAppState(() => {
  const modalOpen = modalRoot && !modalRoot.classList.contains('hidden');
  const activeTag = document.activeElement?.tagName;
  const isTyping = activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT';
  if (!modalOpen && !isTyping && currentRoute !== 'reserve') {
    renderApp();
  }
});

window.addEventListener('hashchange', () => {
  syncRouteFromHash();
  renderApp();
});

renderApp();
