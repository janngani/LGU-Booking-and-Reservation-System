/**
 * adminCalendarPage.js
 * LGU Admin Master Calendar page for inspecting and acting on bookings by date.
 */

import { openAdminDecisionModal } from '../../components/adminDecisionModal.js';
import { mountCalendarWidget } from '../../components/calendarWidget.js';
import { showReservationDetailsModal } from '../../components/reservationDetailsModal.js';
import { getReservations } from '../../services/reservationService.js';

export function renderAdminCalendarPage(
  container,
  { navigate, openModal, closeModal, showToast }
) {
  container.innerHTML = `
    <div class="section-stack">
      <div class="page-header">
        <div>
          <h1 class="page-title">Master Calendar</h1>
          <p class="page-subtitle">
            Inspect bookings by date and approve or reject pending requests.
          </p>
        </div>
        <div class="hero-cta-row">
          <button type="button" id="adm-cal-requests" class="btn btn-outline">Requests</button>
          <button type="button" id="adm-cal-dash" class="btn btn-primary">
            Dashboard <span class="btn-arrow" aria-hidden="true">&rarr;</span>
          </button>
        </div>
      </div>

      <div id="admin-master-calendar-host"></div>
    </div>
  `;

  container.querySelector('#adm-cal-requests')?.addEventListener('click', () => navigate('admin-requests'));
  container.querySelector('#adm-cal-dash')?.addEventListener('click', () => navigate('admin-dashboard'));

  const host = container.querySelector('#admin-master-calendar-host');
  const controller = mountCalendarWidget(host, {
    isAdminMode: true,
    onAdminInspect: (id) => {
      const found = getReservations().find((r) => r.id === id);
      if (found) showReservationDetailsModal(found, { openModal, closeModal });
    },
    onAdminDecision: (id, targetStatus) => {
      openAdminDecisionModal({
        reservationId: id,
        targetStatus,
        openModal,
        closeModal,
        showToast,
        onComplete: () => controller.refresh(),
      });
    },
  });
}
