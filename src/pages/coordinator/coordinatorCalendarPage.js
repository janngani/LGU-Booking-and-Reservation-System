/**
 * coordinatorCalendarPage.js
 * Coordinator Availability Calendar page.
 */

import { mountCalendarWidget } from '../../components/calendarWidget.js';

export function renderCoordinatorCalendarPage(container, { navigate, navigateWithDate }) {
  container.innerHTML = `
    <div class="section-stack">
      <div class="page-header">
        <div>
          <h1 class="page-title">Hall Availability</h1>
          <p class="page-subtitle">
            Inspect active schedules and pick an eligible date for a school request.
          </p>
        </div>
        <div class="hero-cta-row">
          <button type="button" id="coord-cal-endorse" class="btn btn-outline">Endorsement Queue</button>
          <button type="button" id="coord-cal-reserve" class="btn btn-primary">
            New Request <span class="btn-arrow" aria-hidden="true">&rarr;</span>
          </button>
        </div>
      </div>

      <div id="coordinator-calendar-host"></div>
    </div>
  `;

  container.querySelector('#coord-cal-reserve')?.addEventListener('click', () => navigate('coordinator-reserve'));
  container.querySelector('#coord-cal-endorse')?.addEventListener('click', () => navigate('coordinator-endorsements'));

  const host = container.querySelector('#coordinator-calendar-host');
  mountCalendarWidget(host, {
    isAdminMode: false,
    onReserveDate: (dateStr) => navigateWithDate('coordinator-reserve', dateStr),
  });
}
