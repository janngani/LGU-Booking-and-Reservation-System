/**
 * studentReservationsPage.js
 * Student My Reservations page showing strictly the student's own submitted requests,
 * status filters, skeleton loading, responsive desktop/mobile views, and details modal.
 */

import { showReservationDetailsModal } from '../../components/reservationDetailsModal.js';
import { getStatusBadgeHtml } from '../../components/statusBadge.js';
import { RESERVATION_STATUS } from '../../config/constants.js';
import { fetchReservationById, getReservations } from '../../services/reservationService.js';
import { formatDisplayDate, formatTime12h } from '../../utils/date.js';
import { escapeHtml } from '../../utils/dom.js';

export function renderStudentReservationsPage(
  container,
  { currentUser, navigate, openModal, closeModal, showToast }
) {
  let statusFilter = 'ALL';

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

    const skeletonMobileCards = Array.from({ length: 3 })
      .map(
        () => `
        <article class="reservation-mobile-card" aria-hidden="true">
          <div style="display:flex; justify-content:space-between; gap:8px;">
            <div class="skeleton skeleton-line" style="width:96px;"></div>
            <div class="skeleton skeleton-line" style="width:84px;"></div>
          </div>
          <div class="skeleton skeleton-line skeleton-line--lg" style="width:75%;"></div>
          <div class="skeleton skeleton-line skeleton-line--sm" style="width:62%;"></div>
          <div class="skeleton" style="width:120px; height:34px; margin-top:4px;"></div>
        </article>
      `
      )
      .join('');

    container.innerHTML = `
      <div class="section-stack" aria-busy="true" aria-label="Loading your reservations">
        <div class="page-header">
          <div style="flex:1; min-width:220px;">
            <div class="skeleton skeleton-line skeleton-line--lg" style="width:240px; max-width:90%; margin-bottom:10px;"></div>
            <div class="skeleton skeleton-line" style="width:400px; max-width:100%;"></div>
          </div>
          <div class="skeleton" style="width:190px; height:42px;"></div>
        </div>
        <div class="table-wrapper table-wrapper--responsive-cards">${skeletonRows}</div>
        <div class="mobile-card-list">${skeletonMobileCards}</div>
      </div>
    `;
  }

  function render() {
    const myReservations = getReservations().filter((r) => r.userId === currentUser.id);
    const filteredList =
      statusFilter === 'ALL'
        ? myReservations
        : myReservations.filter((r) => r.status === statusFilter);

    const rowsHtml = filteredList
      .map(
        (r) => `
        <tr>
          <td class="mono-code">${escapeHtml(r.id)}</td>
          <td>
            <strong>${escapeHtml(r.eventPurpose)}</strong>
            ${
              r.coordinatorEndorsed
                ? `<span class="endorsed-note">Endorsed by ${escapeHtml(r.endorsedBy)}</span>`
                : `<span style="display:block; margin-top:4px; font-size:12px; color:var(--text-muted);">Awaiting Coordinator Endorsement</span>`
            }
          </td>
          <td class="tabular-nums">
            <div>${escapeHtml(formatDisplayDate(r.reservationDate))}</div>
            <div style="font-size:12px; color:var(--text-secondary);">${formatTime12h(r.startTime)} – ${formatTime12h(r.endTime)}</div>
          </td>
          <td class="tabular-nums">${Number(r.estimatedAttendees)}</td>
          <td style="max-width:200px; font-size:13px;">${escapeHtml((r.equipmentNeeded || []).join(', '))}</td>
          <td class="tabular-nums">${escapeHtml(formatDisplayDate(r.submissionDate))}</td>
          <td>${getStatusBadgeHtml(r.status)}</td>
          <td>
            <div class="table-actions">
              <button type="button" class="btn btn-outline btn-sm js-stu-view" data-id="${escapeHtml(r.id)}">
                Details
              </button>
            </div>
          </td>
        </tr>
      `
      )
      .join('');

    const mobileCardsHtml = filteredList
      .map(
        (r) => `
        <article class="reservation-mobile-card">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
            <span class="mono-code" style="font-size:13px; font-weight:700;">${escapeHtml(r.id)}</span>
            ${getStatusBadgeHtml(r.status)}
          </div>
          <div>
            <div style="font-weight:700; color:var(--bulan-blue-dark);">${escapeHtml(r.eventPurpose)}</div>
            <div style="font-size:13px; color:var(--text-secondary);">${escapeHtml(r.schoolName)}</div>
          </div>
          <div style="font-size:13px;" class="tabular-nums">
            <strong>Schedule:</strong> ${escapeHtml(formatDisplayDate(r.reservationDate))} · ${formatTime12h(r.startTime)} – ${formatTime12h(r.endTime)}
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
              : `<div style="font-size:12px; color:var(--text-muted);">Awaiting Coordinator Endorsement</div>`
          }
          <div class="table-actions" style="margin-top:4px;">
            <button type="button" class="btn btn-outline btn-sm js-stu-view" data-id="${escapeHtml(r.id)}">
              Details
            </button>
          </div>
        </article>
      `
      )
      .join('');

    container.innerHTML = `
      <div class="section-stack">
        <div class="page-header">
          <div>
            <h1 class="page-title">My Reservations</h1>
            <p class="page-subtitle">Track status, coordinator endorsement, and LGU remarks.</p>
          </div>
          <button type="button" id="stu-btn-new-reserve" class="btn btn-primary">
            New Reservation <span class="btn-arrow" aria-hidden="true">&rarr;</span>
          </button>
        </div>

        <div class="toolbar">
          <div style="display:flex; gap:6px; flex-wrap:wrap;" role="group" aria-label="Filter by Status">
            ${['ALL', RESERVATION_STATUS.PENDING, RESERVATION_STATUS.APPROVED, RESERVATION_STATUS.REJECTED]
              .map(
                (st) => `
              <button
                type="button"
                class="btn btn-sm ${statusFilter === st ? 'btn-primary' : 'btn-outline'} js-stu-filter"
                data-status="${st}"
              >
                ${st === 'ALL' ? `All (${myReservations.length})` : st}
              </button>
            `
              )
              .join('')}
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
                  ? 'No reservations submitted yet.'
                  : `No reservations match "${statusFilter}".`
              }
            </p>
            <div class="empty-state-actions">
              <button type="button" id="stu-empty-reserve" class="btn btn-primary">New Reservation</button>
            </div>
          </div>
        `
            : `
          <div class="table-wrapper table-wrapper--responsive-cards">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Reservation ID</th>
                  <th>Event Purpose &amp; Endorsement</th>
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

    container.querySelector('#stu-btn-new-reserve')?.addEventListener('click', () => navigate('student-reserve'));
    container.querySelector('#stu-empty-reserve')?.addEventListener('click', () => navigate('student-reserve'));

    container.querySelectorAll('.js-stu-filter').forEach((btn) => {
      btn.addEventListener('click', () => {
        statusFilter = btn.getAttribute('data-status');
        render();
      });
    });

    container.querySelectorAll('.js-stu-view').forEach((btn) => {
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

  renderSkeleton();
  window.setTimeout(() => {
    if (document.contains(container)) {
      render();
    }
  }, 200);
}
