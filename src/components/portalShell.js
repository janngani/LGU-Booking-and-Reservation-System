/**
 * portalShell.js
 * Logo-free role-separated application shell with clean navigation,
 * role header context, mobile drawer, and crisp topbar actions.
 */

import { USER_ROLES } from '../config/constants.js';
import { escapeHtml } from '../utils/dom.js';

export function getPortalConfigForRole(role) {
  if (role === USER_ROLES.ADMIN) {
    return {
      portalName: 'LGU Admin Portal',
      themeClass: 'portal-shell--admin',
      navItems: [
        { id: 'admin-dashboard', label: 'Dashboard' },
        { id: 'admin-requests', label: 'Reservation Requests' },
        { id: 'admin-calendar', label: 'Master Calendar' },
        { id: 'admin-facilities', label: 'Hall & Facilities' },
      ],
      getTopAction: (route) =>
        route === 'admin-requests'
          ? { route: 'admin-calendar', label: 'Master Calendar', variant: 'btn-outline' }
          : { route: 'admin-requests', label: 'Review Requests', variant: 'btn-primary' },
    };
  }

  if (role === USER_ROLES.COORDINATOR) {
    return {
      portalName: 'Coordinator Portal',
      themeClass: 'portal-shell--coordinator',
      navItems: [
        { id: 'coordinator-home', label: 'Overview' },
        { id: 'coordinator-endorsements', label: 'Endorsement Queue' },
        { id: 'coordinator-calendar', label: 'Availability' },
        { id: 'coordinator-reserve', label: 'Submit Request' },
        { id: 'coordinator-reservations', label: 'School Reservations' },
        { id: 'coordinator-guidelines', label: 'Guidelines' },
      ],
      getTopAction: (route) =>
        route === 'coordinator-endorsements'
          ? { route: 'coordinator-reserve', label: 'New Request', variant: 'btn-primary' }
          : { route: 'coordinator-endorsements', label: 'Endorsement Queue', variant: 'btn-primary' },
    };
  }

  return {
    portalName: 'Student Portal',
    themeClass: 'portal-shell--student',
    navItems: [
      { id: 'student-home', label: 'Home & Hall Info' },
      { id: 'student-calendar', label: 'Availability' },
      { id: 'student-reserve', label: 'Submit Reservation' },
      { id: 'student-reservations', label: 'My Reservations' },
      { id: 'student-guidelines', label: 'Guidelines' },
    ],
    getTopAction: (route) =>
      route === 'student-reserve'
        ? { route: 'student-calendar', label: 'Availability', variant: 'btn-outline' }
        : { route: 'student-reserve', label: 'New Reservation', variant: 'btn-primary' },
  };
}

export function renderPortalShellLayout(
  appRoot,
  {
    currentUser,
    currentRoute,
    activePageTitle,
    mobileSidebarOpen,
    onToggleMobileSidebar,
    onCloseMobileSidebar,
    onNavigate,
    onLogout,
  }
) {
  const config = getPortalConfigForRole(currentUser.role);
  const topAction = config.getTopAction(currentRoute);

  const navLinksHtml = config.navItems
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
    <div class="portal-shell ${config.themeClass}">
      ${mobileSidebarOpen ? `<div class="sidebar-overlay" id="sidebar-overlay"></div>` : ''}

      <aside class="sidebar ${mobileSidebarOpen ? 'is-open' : ''}" aria-label="${escapeHtml(config.portalName)} Navigation">
        <div>
          <div class="sidebar-brand">
            <div class="sidebar-portal-kicker">${escapeHtml(config.portalName)}</div>
            <div class="sidebar-brand-title">Bulan Multi-Purpose Hall</div>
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
            <span class="mobile-topbar-title">${escapeHtml(config.portalName)}</span>
          </div>
          <button type="button" id="mobile-menu-toggle" class="mobile-menu-btn" aria-expanded="${mobileSidebarOpen}">
            ${mobileSidebarOpen ? 'Close' : 'Menu'}
          </button>
        </header>

        <header class="workspace-topbar">
          <div class="topbar-breadcrumb">
            <span>${escapeHtml(config.portalName)}</span>
            <span aria-hidden="true">/</span>
            <strong>${escapeHtml(activePageTitle)}</strong>
          </div>
          <div class="topbar-actions">
            <button type="button" id="topbar-quick-action" class="btn ${topAction.variant} btn-sm" data-route="${topAction.route}">
              ${escapeHtml(topAction.label)}
              <span class="btn-arrow" aria-hidden="true">&rarr;</span>
            </button>
          </div>
        </header>

        <main id="page-viewport" class="page-container page-enter" tabindex="-1"></main>

        <footer class="portal-footer">
          <span>Bulan Community Multi-Purpose Hall · Municipality of Bulan, Sorsogon</span>
          <span>Request letters &amp; fees are settled at the LGU Office.</span>
        </footer>
      </div>
    </div>
  `;

  appRoot.querySelectorAll('.nav-link[data-route]').forEach((btn) => {
    btn.addEventListener('click', () => {
      onNavigate(btn.getAttribute('data-route'));
    });
  });

  appRoot.querySelector('#mobile-menu-toggle')?.addEventListener('click', onToggleMobileSidebar);
  appRoot.querySelector('#sidebar-overlay')?.addEventListener('click', onCloseMobileSidebar);

  appRoot.querySelector('#topbar-quick-action')?.addEventListener('click', (e) => {
    const targetRoute = e.currentTarget.getAttribute('data-route');
    if (targetRoute) onNavigate(targetRoute);
  });

  appRoot.querySelector('#btn-logout')?.addEventListener('click', onLogout);

  return appRoot.querySelector('#page-viewport');
}
