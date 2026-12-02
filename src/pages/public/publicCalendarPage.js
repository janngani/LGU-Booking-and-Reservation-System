/**
 * publicCalendarPage.js
 * Guest Hall Availability Calendar page for unauthenticated visitors.
 */

import { mountCalendarWidget } from '../../components/calendarWidget.js';

export function renderPublicCalendarPage(container, { navigateWithDate }) {
  container.innerHTML = `
    <div class="section-stack">
      <div class="page-header">
        <div>
          <h1 class="page-title">Hall Availability</h1>
          <p class="page-subtitle">
            Inspect open dates and active time slots. Sign in to reserve an available date.
          </p>
        </div>
      </div>

      <div id="public-calendar-host"></div>
    </div>
  `;

  const host = container.querySelector('#public-calendar-host');
  mountCalendarWidget(host, {
    isAdminMode: false,
    onReserveDate: (dateStr) => {
      navigateWithDate('reserve', dateStr);
    },
  });
}
