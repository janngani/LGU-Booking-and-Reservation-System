/**
 * coordinatorReservationsPage.js
 * Coordinator School Reservations & My Submissions page with segmented view,
 * status filter, endorsement action, responsive cards, and details modal.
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

export function renderCoordinatorReservationsPage(
  container,
  { currentUser, navigate, openModal, closeModal, showToast }
) {
  let statusFilter = 'ALL';
  let viewMode = 'school'; // 'school' | 'mine'

  function renderSkeleton() {
    const skeletonRows = Array.from({ length: 4 })
      .map(
        () => `
        <div class="skeleton-table-row" aria-hidden="true">
          <div class="skeleton skeleton-line" style="width:84px;"></div>
          <div class="skeleton skeleton-line" style="width:90%;"></div>
          <div class="skeleton skeleton-line" style="width:88%;"></div>
          <div class="skeleton skeleton-line" style="width:92px;"></div>
          <div class="skeleton skeleton-line" style="width:52px;"></div>
          <div class="skeleton skeleton-line" style="width:82px;"></div>
          <div class="skeleton skeleton-line" style="width:76px;"></div>
        </div>
      `
      )
      .join('');

    container.innerHTML = `
      <div class="section-stack" aria-busy="true" aria-label="Loading school reservations">
        <div class="page-header">
          <div style="flex:1; min-width:220px;">
            <div class="skeleton skeleton-line skeleton-line--lg" style="width:280px; max-width:90%; margin-bottom:10px;"></div>
            <div class="skeleton skeleton-line" style="width:420px; max-width:100%;"></div>
          </div>
          <div class="skeleton" style="width:190px; height:42px;"></div>
        </div>
        <div class="table-wrapper">${skeletonRows}</div>
      </div>
    `;
  }

  function render() {
    const allReservations = getReservations();
    const baseList =
      viewMode === 'school'
        ? allReservations.filter((r) => r.schoolName === currentUser.schoolName)
        : allReservations.filter((r) => r.userId === currentUser.id);

    const filteredList =
      statusFilter === 'ALL' ? baseList : baseList.filter((r) => r.status === statusFilter);

    const rowsHtml = filteredList
      .map((r) => {
        const canEndorse =
          r.schoolName === currentUser.schoolName &&
          !r.coordinatorEndorsed &&
          r.status === RESERVATION_STATUS.PENDING;

        return `
          <tr>
            <td class="mono-code">${escapeHtml(r.id)}</td>
            <td>
              <strong>${escapeHtml(r.schoolName)}</strong>
              <div style="font-size:12px; color:var(--text-secondary);">${escapeHtml(r.contactPerson)}</div>
            </td>
            <td>
              ${escapeHtml(r.eventPurpose)}
              ${
                r.coordinatorEndorsed
                  ? `<span class="endorsed-note">Endorsed by ${escapeHtml(r.endorsedBy)}</span>`
                  : ''
              }
            </td>
            <td class="tabular-nums">
              <div>${escapeHtml(formatDisplayDate(r.reservationDate))}</div>
              <div style="font-size:12px; color:var(--text-secondary);">${formatTime12h(r.startTime)} – ${formatTime12h(r.endTime)}</div>
            </td>
            <td class="tabular-nums">${Number(r.estimatedAttendees)}</td>
            <td style="max-width:190px; font-size:13px;">${escapeHtml((r.equipmentNeeded || []).join(', '))}</td>
            <td class="tabular-nums">${escapeHtml(formatDisplayDate(r.submissionDate))}</td>
            <td>${getStatusBadgeHtml(r.status)}</td>
            <td>
              <div class="table-actions">
                <button type="button" class="btn btn-outline btn-sm js-coord-view" data-id="${escapeHtml(r.id)}">Details</button>
                ${
                  canEndorse
                    ? `<button type="button" class="btn btn-secondary btn-sm js-coord-endorse" data-id="${escapeHtml(r.id)}">Endorse</button>`
                    : ''
                }
              </div>
            </td>
          </tr>
        `;
      })
      .join('');

    const mobileCardsHtml = filteredList
      .map((r) => {
        const canEndorse =
          r.schoolName === currentUser.schoolName &&
          !r.coordinatorEndorsed &&
          r.status === RESERVATION_STATUS.PENDING;

        return `
          <article class="reservation-mobile-card">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
              <span class="mono-code" style="font-size:13px; font-weight:700;">${escapeHtml(r.id)}</span>
              ${getStatusBadgeHtml(r.status)}
            </div>
            <div>
              <div style="font-weight:700; color:var(--bulan-blue-dark);">${escapeHtml(r.eventPurpose)}</div>
              <div style="font-size:13px; color:var(--text-secondary);">${escapeHtml(r.schoolName)} · ${escapeHtml(r.contactPerson)}</div>
            </div>
            <div style="font-size:13px;" class="tabular-nums">
              <strong>Date:</strong> ${escapeHtml(formatDisplayDate(r.reservationDate))} (${formatTime12h(r.startTime)} – ${formatTime12h(r.endTime)})
            </div>
            <div style="font-size:13px;" class="tabular-nums">
              <strong>Attendees:</strong> ${Number(r.estimatedAttendees)} · <strong>Submitted:</strong> ${escapeHtml(formatDisplayDate(r.submissionDate))}
            </div>
            <div style="font-size:13px;">
              <strong>Equipment:</strong> ${escapeHtml((r.equipmentNeeded || []).join(', '))}
            </div>
            ${
              r.coordinatorEndorsed
                ? `<div class="endorsed-note">Endorsed by ${escapeHtml(r.endorsedBy)}</div>`
                : ''
            }
            <div class="table-actions" style="margin-top:4px;">
              <button type="button" class="btn btn-outline btn-sm js-coord-view" data-id="${escapeHtml(r.id)}">Details</button>
              ${
                canEndorse
                  ? `<button type="button" class="btn btn-secondary btn-sm js-coord-endorse" data-id="${escapeHtml(r.id)}">Endorse</button>`
                  : ''
              }
            </div>
          </article>
        `;
      })
      .join('');

    container.innerHTML = `
      <div class="section-stack">
        <div class="page-header">
          <div>
            <h1 class="page-title">School Reservations</h1>
            <p class="page-subtitle">
              Track and endorse requests for <strong>${escapeHtml(currentUser.schoolName)}</strong>.
            </p>
          </div>
          <button type="button" id="coord-btn-new-reserve" class="btn btn-primary">
            New Request <span class="btn-arrow" aria-hidden="true">&rarr;</span>
          </button>
        </div>

        <div class="toolbar">
          <div style="display:flex; gap:10px; flex-wrap:wrap; align-items:center;">
            <div class="segmented-tabs" style="margin-bottom:0; min-width:240px;">
              <button type="button" class="segmented-tab ${viewMode === 'school' ? 'is-active' : ''}" id="coord-tab-school">
                School Requests
              </button>
              <button type="button" class="segmented-tab ${viewMode === 'mine' ? 'is-active' : ''}" id="coord-tab-mine">
                My Submissions
              </button>
            </div>

            <div style="display:flex; gap:6px; flex-wrap:wrap;" role="group" aria-label="Filter by Status">
              ${['ALL', RESERVATION_STATUS.PENDING, RESERVATION_STATUS.APPROVED, RESERVATION_STATUS.REJECTED]
                .map(
                  (st) => `
                <button
                  type="button"
                  class="btn btn-sm ${statusFilter === st ? 'btn-primary' : 'btn-outline'} js-coord-filter"
                  data-status="${st}"
                >
                  ${st === 'ALL' ? 'All' : st}
                </button>
              `
                )
                .join('')}
            </div>
          </div>
        </div>

        ${
          filteredList.length === 0
            ? `
          <div class="empty-state">
            <h3>No Reservations Found</h3>
            <p>
              ${
                statusFilter === 'ALL'
                  ? 'No reservations match this view.'
                  : `No reservations match "${statusFilter}".`
              }
            </p>
            <div class="empty-state-actions">
              <button type="button" id="coord-empty-reserve" class="btn btn-primary">New Request</button>
            </div>
          </div>
        `
            : `
          <div class="table-wrapper table-wrapper--responsive-cards">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Reservation ID</th>
                  <th>School &amp; Contact</th>
                  <th>Event Purpose</th>
                  <th>Date &amp; Time</th>
                  <th>Attendees</th>
                  <th>Equipment Needed</th>
                  <th>Submitted</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                ${rowsHtml}
              </tbody>
            </table>
          </div>

          <div class="mobile-card-list">
            ${mobileCardsHtml}
          </div>
        `
        }
      </div>
    `;

    container.querySelector('#coord-btn-new-reserve')?.addEventListener('click', () => navigate('coordinator-reserve'));
    container.querySelector('#coord-empty-reserve')?.addEventListener('click', () => navigate('coordinator-reserve'));

    container.querySelector('#coord-tab-school')?.addEventListener('click', () => {
      viewMode = 'school';
      render();
    });
    container.querySelector('#coord-tab-mine')?.addEventListener('click', () => {
      viewMode = 'mine';
      render();
    });

    container.querySelectorAll('.js-coord-filter').forEach((btn) => {
      btn.addEventListener('click', () => {
        statusFilter = btn.getAttribute('data-status');
        render();
      });
    });

    container.querySelectorAll('.js-coord-view').forEach((btn) => {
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

    container.querySelectorAll('.js-coord-endorse').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-id');
        const found = getReservations().find((item) => item.id === id);
        if (!found) return;

        openModal({
          title: `Endorse Request · ${found.id}`,
          bodyHtml: `
            <p style="margin-bottom:12px;">
              Confirm verification for <strong>${escapeHtml(currentUser.schoolName)}</strong> prior to LGU review.
            </p>
            <div class="summary-inset" style="font-size:14px;">
              <div><strong>Event:</strong> ${escapeHtml(found.eventPurpose)}</div>
              <div style="margin-top:4px;" class="tabular-nums"><strong>Date &amp; Time:</strong> ${escapeHtml(formatDisplayDate(found.reservationDate))} (${formatTime12h(found.startTime)} – ${formatTime12h(found.endTime)})</div>
              <div style="margin-top:4px;"><strong>Contact Person:</strong> ${escapeHtml(found.contactPerson)}</div>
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
                const res = await endorseReservation(found.id, currentUser);
                closeModal();
                if (res.ok) {
                  showToast(`Request ${found.id} marked as endorsed.`, 'success');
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
      });
    });
  }

  renderSkeleton();
  window.setTimeout(() => {
    if (document.contains(container)) {
      render();
    }
  }, 200);
}
