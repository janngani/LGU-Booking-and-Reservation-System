/**
 * adminRequestsPage.js
 * LGU Admin Reservation Requests management table with search, filters,
 * and approval/rejection confirmation dialogs.
 */

import { openAdminDecisionModal } from '../../components/adminDecisionModal.js';
import { showReservationDetailsModal } from '../../components/reservationDetailsModal.js';
import { getStatusBadgeHtml } from '../../components/statusBadge.js';
import { RESERVATION_STATUS } from '../../config/constants.js';
import { getReservations } from '../../services/reservationService.js';
import { formatDisplayDate, formatTime12h } from '../../utils/date.js';
import { escapeHtml } from '../../utils/dom.js';

export function renderAdminRequestsPage(
  container,
  { initialFilter = null, openModal, closeModal, showToast }
) {
  let searchQuery = initialFilter?.searchQuery || '';
  let statusFilter = initialFilter?.statusFilter || 'ALL';
  let dateFilter = initialFilter?.dateFilter || '';

  function render() {
    const allReservations = getReservations();
    const totalCount = allReservations.length;
    const queryLower = searchQuery.trim().toLowerCase();

    const filtered = allReservations.filter((r) => {
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
      if (dateFilter && r.reservationDate !== dateFilter) return false;
      if (queryLower) {
        const schoolMatch = (r.schoolName || '').toLowerCase().includes(queryLower);
        const idMatch = (r.id || '').toLowerCase().includes(queryLower);
        const purposeMatch = (r.eventPurpose || '').toLowerCase().includes(queryLower);
        if (!schoolMatch && !idMatch && !purposeMatch) return false;
      }
      return true;
    });

    const tableRowsHtml = filtered
      .map((r) => {
        const isPending = r.status === RESERVATION_STATUS.PENDING;
        return `
          <tr>
            <td class="mono-code">${escapeHtml(r.id)}</td>
            <td>
              <strong>${escapeHtml(r.schoolName)}</strong>
              ${
                r.coordinatorEndorsed
                  ? `<span class="endorsed-note">Endorsed</span>`
                  : ''
              }
            </td>
            <td>
              ${escapeHtml(r.contactPerson)}
              <div style="font-size:12px; color:var(--text-secondary);" class="tabular-nums">${escapeHtml(r.contactNumber)}</div>
            </td>
            <td>${escapeHtml(r.eventPurpose)}</td>
            <td class="tabular-nums">${escapeHtml(formatDisplayDate(r.reservationDate))}</td>
            <td class="tabular-nums">${formatTime12h(r.startTime)}</td>
            <td class="tabular-nums">${formatTime12h(r.endTime)}</td>
            <td class="tabular-nums">${Number(r.estimatedAttendees)}</td>
            <td>${getStatusBadgeHtml(r.status)}</td>
            <td>
              <div class="table-actions">
                <button type="button" class="btn btn-outline btn-sm js-adm-view" data-id="${escapeHtml(r.id)}">Details</button>
                ${
                  isPending
                    ? `
                  <button type="button" class="btn btn-success btn-sm js-adm-approve" data-id="${escapeHtml(r.id)}">Approve</button>
                  <button type="button" class="btn btn-danger btn-sm js-adm-reject" data-id="${escapeHtml(r.id)}">Reject</button>
                `
                    : ''
                }
              </div>
            </td>
          </tr>
        `;
      })
      .join('');

    const mobileCardsHtml = filtered
      .map((r) => {
        const isPending = r.status === RESERVATION_STATUS.PENDING;
        return `
          <article class="reservation-mobile-card">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
              <span class="mono-code" style="font-weight:700;">${escapeHtml(r.id)}</span>
              ${getStatusBadgeHtml(r.status)}
            </div>
            <div>
              <div style="font-weight:700; color:var(--text-primary);">${escapeHtml(r.schoolName)}</div>
              <div style="font-size:13px; color:var(--text-secondary);">${escapeHtml(r.eventPurpose)}</div>
            </div>
            <div style="font-size:13px;" class="tabular-nums">
              <strong>Date:</strong> ${escapeHtml(formatDisplayDate(r.reservationDate))} · ${formatTime12h(r.startTime)} – ${formatTime12h(r.endTime)}
            </div>
            <div style="font-size:13px;" class="tabular-nums">
              <strong>Contact:</strong> ${escapeHtml(r.contactPerson)} · <strong>Attendees:</strong> ${Number(r.estimatedAttendees)}
            </div>
            <div class="table-actions">
              <button type="button" class="btn btn-outline btn-sm js-adm-view" data-id="${escapeHtml(r.id)}">Details</button>
              ${
                isPending
                  ? `
                <button type="button" class="btn btn-success btn-sm js-adm-approve" data-id="${escapeHtml(r.id)}">Approve</button>
                <button type="button" class="btn btn-danger btn-sm js-adm-reject" data-id="${escapeHtml(r.id)}">Reject</button>
              `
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
            <h1 class="page-title">Reservation Requests</h1>
            <p class="page-subtitle">Search, filter, and approve or reject school booking requests.</p>
          </div>
          <span style="font-size:13px; font-weight:600; color:var(--text-secondary);" class="tabular-nums">
            Showing ${filtered.length} of ${totalCount}
          </span>
        </div>

        <section class="card" aria-label="Reservation Management">
          <div class="toolbar">
            <div class="toolbar-filters">
              <div class="filter-group" style="flex:1; min-width:220px;">
                <label for="adm-search-school">Search</label>
                <input
                  type="search"
                  id="adm-search-school"
                  class="form-control"
                  placeholder="School, ID, or event..."
                  value="${escapeHtml(searchQuery)}"
                />
              </div>

              <div class="filter-group">
                <label for="adm-filter-status">Status</label>
                <select id="adm-filter-status" class="form-control">
                  <option value="ALL" ${statusFilter === 'ALL' ? 'selected' : ''}>All</option>
                  <option value="${RESERVATION_STATUS.PENDING}" ${statusFilter === RESERVATION_STATUS.PENDING ? 'selected' : ''}>PENDING</option>
                  <option value="${RESERVATION_STATUS.APPROVED}" ${statusFilter === RESERVATION_STATUS.APPROVED ? 'selected' : ''}>APPROVED</option>
                  <option value="${RESERVATION_STATUS.REJECTED}" ${statusFilter === RESERVATION_STATUS.REJECTED ? 'selected' : ''}>REJECTED</option>
                </select>
              </div>

              <div class="filter-group">
                <label for="adm-filter-date">Date</label>
                <input
                  type="date"
                  id="adm-filter-date"
                  class="form-control"
                  value="${escapeHtml(dateFilter)}"
                />
              </div>

              <div>
                <button type="button" id="adm-clear-filters" class="btn btn-outline">Reset</button>
              </div>
            </div>
          </div>

          ${
            filtered.length === 0
              ? `
            <div class="empty-state" style="border:none; padding:32px 16px;">
              <h3>${totalCount === 0 ? 'No Reservations Yet' : 'No Matching Requests'}</h3>
              <p>
                ${
                  totalCount === 0
                    ? 'Submitted school reservation requests will appear here for review.'
                    : 'Clear or adjust your search and filter criteria.'
                }
              </p>
            </div>
          `
              : `
            <div class="table-wrapper table-wrapper--responsive-cards">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>School</th>
                    <th>Contact</th>
                    <th>Event</th>
                    <th>Date</th>
                    <th>Start</th>
                    <th>End</th>
                    <th>Attendees</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  ${tableRowsHtml}
                </tbody>
              </table>
            </div>

            <div class="mobile-card-list">
              ${mobileCardsHtml}
            </div>
          `
          }
        </section>
      </div>
    `;

    const searchInput = container.querySelector('#adm-search-school');
    searchInput?.addEventListener('input', (e) => {
      searchQuery = e.target.value;
      const caretPos = e.target.selectionStart;
      render();
      const refreshed = container.querySelector('#adm-search-school');
      if (refreshed) {
        refreshed.focus();
        refreshed.setSelectionRange(caretPos, caretPos);
      }
    });

    container.querySelector('#adm-filter-status')?.addEventListener('change', (e) => {
      statusFilter = e.target.value;
      render();
    });

    container.querySelector('#adm-filter-date')?.addEventListener('change', (e) => {
      dateFilter = e.target.value;
      render();
    });

    container.querySelector('#adm-clear-filters')?.addEventListener('click', () => {
      searchQuery = '';
      statusFilter = 'ALL';
      dateFilter = '';
      render();
    });

    container.querySelectorAll('.js-adm-view').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-id');
        const found = getReservations().find((r) => r.id === id);
        if (found) showReservationDetailsModal(found, { openModal, closeModal });
      });
    });

    container.querySelectorAll('.js-adm-approve').forEach((btn) => {
      btn.addEventListener('click', () => {
        openAdminDecisionModal({
          reservationId: btn.getAttribute('data-id'),
          targetStatus: RESERVATION_STATUS.APPROVED,
          openModal,
          closeModal,
          showToast,
          onComplete: render,
        });
      });
    });

    container.querySelectorAll('.js-adm-reject').forEach((btn) => {
      btn.addEventListener('click', () => {
        openAdminDecisionModal({
          reservationId: btn.getAttribute('data-id'),
          targetStatus: RESERVATION_STATUS.REJECTED,
          openModal,
          closeModal,
          showToast,
          onComplete: render,
        });
      });
    });
  }

  render();
}
