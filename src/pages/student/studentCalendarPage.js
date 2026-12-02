/**
 * studentCalendarPage.js
 * Student Availability Calendar page.
 */

import { mountCalendarWidget } from '../../components/calendarWidget.js';

export function renderStudentCalendarPage(container, { navigate, navigateWithDate }) {
  container.innerHTML = `
    <div class="section-stack">
      <div class="page-header">
        <div>
          <h1 class="page-title">Hall Availability</h1>
          <p class="page-subtitle">
            Select a date to view time slots or start a reservation request.
          </p>
        </div>
        <div class="hero-cta-row">
          <button type="button" id="stu-cal-guidelines" class="btn btn-outline">Guidelines</button>
          <button type="button" id="stu-cal-reserve" class="btn btn-primary">
            New Reservation <span class="btn-arrow" aria-hidden="true">&rarr;</span>
          </button>
        </div>
      </div>

      <div id="student-calendar-host"></div>
    </div>
  `;

  container.querySelector('#stu-cal-reserve')?.addEventListener('click', () => navigate('student-reserve'));
  container.querySelector('#stu-cal-guidelines')?.addEventListener('click', () => navigate('student-guidelines'));

  const host = container.querySelector('#student-calendar-host');
  mountCalendarWidget(host, {
    isAdminMode: false,
    onReserveDate: (dateStr) => navigateWithDate('student-reserve', dateStr),
  });
}
