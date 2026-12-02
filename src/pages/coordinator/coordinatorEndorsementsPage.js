/**
 * coordinatorEndorsementsPage.js
 * Dedicated Endorsement Queue for School Heads / Coordinators:
 * separates requests awaiting coordinator endorsement from already-endorsed school requests.
 */

import { showReservationDetailsModal } from '../../components/reservationDetailsModal.js';
import { getStatusBadgeHtml } from '../../components/statusBadge.js';
import { RESERVATION_STATUS } from '../../config/constants.js';
import {
  endorseReservation,
  fetchReservationById,
  getReservations,
} from '../../services/reservationService.js';
import { formatDisplayDate, formatTime12h } from '../../utils/date.js';
import { escapeHtml } from '../../utils/dom.js';

export function renderCoordinatorEndorsementsPage(
  container,
  { currentUser, navigate, openModal, closeModal, showToast }
) {
  function openEndorseModal(reservation) {
    openModal({
      title: `Endorse Request · ${reservation.id}`,
      bodyHtml: `
        <p style="margin-bottom:12px;">
          Confirm verification for <strong>${escapeHtml(currentUser.schoolName)}</strong> prior to LGU review.
        </p>
        <div class="summary-inset" style="font-size:14px;">
          <div><strong>Event:</strong> ${escapeHtml(reservation.eventPurpose)}</div>
          <div style="margin-top:4px;" class="tabular-nums">
            <strong>Schedule:</strong> ${escapeHtml(formatDisplayDate(reservation.reservationDate))} (${formatTime12h(reservation.startTime)} – ${formatTime12h(reservation.endTime)})
          </div>
          <div style="margin-top:4px;"><strong>Attendees:</strong> ${Number(reservation.estimatedAttendees)}</div>
          <div style="margin-top:4px;"><strong>Equipment:</strong> ${escapeHtml((reservation.equipmentNeeded || []).join(', '))}</div>
        </div>
      `,
      footerHtml: `
        <button type="button" class="btn btn-outline" id="endorse-cancel">Cancel</button>
        <button type="button" class="btn btn-primary" id="endorse-confirm">Endorse</button>
      `,
      onMount: (modalRoot) => {
        modalRoot.querySelector('#endorse-cancel')?.addEventListener('click', closeModal);
        modalRoot.querySelector('#endorse-confirm')?.addEventListener('click', async () => {
          const confirmBtn = modalRoot.querySelector('#endorse-confirm');
          if (confirmBtn) {
            confirmBtn.disabled = true;
            confirmBtn.textContent = 'Saving...';
          }
          try {
            const res = await endorseReservation(reservation.id, currentUser);
            closeModal();
            if (res.ok) {
              showToast(`Request ${reservation.id} endorsed.`, 'success');
              render();
            } else {
              showToast(res.error, 'error');
            }
          } catch (err) {
            closeModal();
            showToast(err?.message || 'Unable to endorse request.', 'error');
          }
        });
      },
    });
  }

  function render() {
    const schoolPending = getReservations().filter(
      (r) => r.schoolName === currentUser.schoolName && r.status === RESERVATION_STATUS.PENDING
    );

    const awaitingList = schoolPending.filter((r) => !r.coordinatorEndorsed);
    const endorsedPendingList = schoolPending.filter((r) => r.coordinatorEndorsed);

    const awaitingCardsHtml = awaitingList
      .map(
        (r) => `
        <article class="reservation-mobile-card" style="display:flex;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
            <span class="mono-code" style="font-size:13px; font-weight:700;">${escapeHtml(r.id)}</span>
            ${getStatusBadgeHtml(r.status)}
          </div>
          <div>
            <div style="font-weight:700; font-size:16px; color:var(--bulan-blue-dark);">${escapeHtml(r.eventPurpose)}</div>
            <div style="font-size:13px; color:var(--text-secondary); margin-top:2px;">
              Submitted ${escapeHtml(formatDisplayDate(r.submissionDate))} · ${escapeHtml(r.schoolName)}
            </div>
          </div>
          <div style="font-size:14px;" class="tabular-nums">
            <strong>Schedule:</strong> ${escapeHtml(formatDisplayDate(r.reservationDate))} · ${formatTime12h(r.startTime)} – ${formatTime12h(r.endTime)}
          </div>
          <div style="font-size:13px; color:var(--text-secondary);" class="tabular-nums">
            <strong>Est. Attendees:</strong> ${Number(r.estimatedAttendees)} ·
            <strong>Equipment:</strong> ${escapeHtml((r.equipmentNeeded || []).join(', '))}
          </div>
          <div class="table-actions" style="margin-top:6px;">
            <button type="button" class="btn btn-primary btn-sm js-queue-endorse" data-id="${escapeHtml(r.id)}">
              Endorse
            </button>
            <button type="button" class="btn btn-outline btn-sm js-queue-view" data-id="${escapeHtml(r.id)}">
              Details
            </button>
          </div>
        </article>
      `
      )
      .join('');

    const endorsedRowsHtml = endorsedPendingList
      .map(
        (r) => `
        <tr>
          <td class="mono-code">${escapeHtml(r.id)}</td>
          <td><strong>${escapeHtml(r.eventPurpose)}</strong></td>
          <td class="tabular-nums">
            <div>${escapeHtml(formatDisplayDate(r.reservationDate))}</div>
            <div style="font-size:12px; color:var(--text-secondary);">${formatTime12h(r.startTime)} – ${formatTime12h(r.endTime)}</div>
          </td>
          <td>
            <span class="endorsed-note" style="margin-top:0;">${escapeHtml(r.endorsedBy)}</span>
            <div style="font-size:12px; color:var(--text-secondary);" class="tabular-nums">${escapeHtml(formatDisplayDate(r.endorsedDate))}</div>
          </td>
          <td>${getStatusBadgeHtml(r.status)}</td>
          <td>
            <button type="button" class="btn btn-outline btn-sm js-queue-view" data-id="${escapeHtml(r.id)}">
              Details
            </button>
          </td>
        </tr>
      `
      )
      .join('');

    container.innerHTML = `
      <div class="section-stack">
        <div class="page-header">
          <div>
            <h1 class="page-title">Endorsement Queue</h1>
            <p class="page-subtitle">
              Verify pending requests from <strong>${escapeHtml(currentUser.schoolName)}</strong> before LGU review.
            </p>
          </div>
          <div class="hero-cta-row">
            <button type="button" id="queue-btn-all" class="btn btn-outline">School Reservations</button>
            <button type="button" id="queue-btn-reserve" class="btn btn-primary">
              New Request <span class="btn-arrow" aria-hidden="true">&rarr;</span>
            </button>
          </div>
        </div>

        <section aria-label="Awaiting Coordinator Endorsement">
          <div class="card-header" style="margin-bottom:14px;">
            <h2 class="card-title" style="font-size:19px;">Awaiting Endorsement</h2>
            <span class="status-badge status-badge--pending tabular-nums">${awaitingList.length} Pending</span>
          </div>

          ${
            awaitingList.length === 0
              ? `
            <div class="empty-state">
              <h3>Queue Clear</h3>
              <p>No unendorsed pending requests for ${escapeHtml(currentUser.schoolName)}.</p>
            </div>
          `
              : `
            <div class="guidelines-grid">
              ${awaitingCardsHtml}
            </div>
          `
          }
        </section>

        <section class="card" aria-label="Endorsed Requests">
          <div class="card-header">
            <div>
              <h2 class="card-title">Endorsed · Awaiting LGU</h2>
            </div>
            <span class="status-badge status-badge--available tabular-nums">${endorsedPendingList.length} Endorsed</span>
          </div>

          ${
            endorsedPendingList.length === 0
              ? `<p style="font-size:14px; color:var(--text-secondary);">No endorsed pending requests.</p>`
              : `
            <div class="table-wrapper">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Event</th>
                    <th>Schedule</th>
                    <th>Endorsed By</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  ${endorsedRowsHtml}
                </tbody>
              </table>
            </div>
          `
          }
        </section>
      </div>
    `;

    container.querySelector('#queue-btn-all')?.addEventListener('click', () => navigate('coordinator-reservations'));
    container.querySelector('#queue-btn-reserve')?.addEventListener('click', () => navigate('coordinator-reserve'));

    container.querySelectorAll('.js-queue-endorse').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-id');
        const found = getReservations().find((r) => r.id === id);
        if (found) openEndorseModal(found);
      });
    });

    container.querySelectorAll('.js-queue-view').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-id');
        try {
          const found = await fetchReservationById(id);
          if (found) {
            showReservationDetailsModal(found, { openModal, closeModal });
          }
        } catch (err) {
          showToast(err?.message || 'Unable to load reservation details.', 'error');
        }
      });
    });
  }

  render();
}
