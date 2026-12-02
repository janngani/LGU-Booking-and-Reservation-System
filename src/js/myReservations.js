/**
 * myReservations.js
 * PAGE 5: MY RESERVATIONS (plus simple School Head / Coordinator verification/endorsement)
 * Displays the user's submitted reservations (or school's requests for School Head/Coordinator),
 * clear status badges (PENDING Yellow, APPROVED Green, REJECTED Red), and complete details modal.
 */

import {
  RESERVATION_STATUS,
  USER_ROLES,
  endorseReservation,
  escapeHtml,
  fetchReservationById,
  formatDisplayDate,
  formatTime12h,
  getReservations,
} from './storage.js';

export function getStatusBadgeHtml(status) {
  if (status === RESERVATION_STATUS.APPROVED) {
    return `<span class="status-badge status-badge--approved">APPROVED</span>`;
  }
  if (status === RESERVATION_STATUS.REJECTED) {
    return `<span class="status-badge status-badge--rejected">REJECTED</span>`;
  }
  return `<span class="status-badge status-badge--pending">PENDING</span>`;
}

export function showReservationDetailsModal(reservation, { openModal, closeModal }) {
  openModal({
    title: `Reservation Details · ${reservation.id}`,
    bodyHtml: `
      <div class="detail-list">
        <div class="detail-label">Reservation ID</div>
        <div class="detail-value mono-code">${escapeHtml(reservation.id)}</div>

        <div class="detail-label">Status</div>
        <div class="detail-value">${getStatusBadgeHtml(reservation.status)}</div>

        <div class="detail-label">School Name</div>
        <div class="detail-value">${escapeHtml(reservation.schoolName)}</div>

        <div class="detail-label">Contact Person</div>
        <div class="detail-value">${escapeHtml(reservation.contactPerson)}</div>

        <div class="detail-label">Contact Number</div>
        <div class="detail-value tabular-nums">${escapeHtml(reservation.contactNumber)}</div>

        <div class="detail-label">Event Purpose</div>
        <div class="detail-value">${escapeHtml(reservation.eventPurpose)}</div>

        <div class="detail-label">Reservation Date</div>
        <div class="detail-value">${escapeHtml(formatDisplayDate(reservation.reservationDate))}</div>

        <div class="detail-label">Time Slot</div>
        <div class="detail-value tabular-nums">${formatTime12h(reservation.startTime)} – ${formatTime12h(reservation.endTime)}</div>

        <div class="detail-label">Estimated Attendees</div>
        <div class="detail-value tabular-nums">${Number(reservation.estimatedAttendees)}</div>

        <div class="detail-label">Equipment Needed</div>
        <div class="detail-value">${escapeHtml((reservation.equipmentNeeded || []).join(', ') || 'None')}</div>

        <div class="detail-label">Submission Date</div>
        <div class="detail-value">${escapeHtml(formatDisplayDate(reservation.submissionDate))}</div>

        <div class="detail-label">School Coordinator</div>
        <div class="detail-value">
          ${
            reservation.coordinatorEndorsed
              ? `Verified / Endorsed by ${escapeHtml(reservation.endorsedBy)} (${escapeHtml(formatDisplayDate(reservation.endorsedDate))})`
              : 'Not yet endorsed by School Coordinator'
          }
        </div>

        <div class="detail-label">LGU Admin Remarks</div>
        <div class="detail-value">${escapeHtml(reservation.adminRemarks || 'No remarks yet.')}</div>
      </div>

      ${
        reservation.status === RESERVATION_STATUS.APPROVED
          ? `
        <div class="alert alert--info" style="margin-top:16px; margin-bottom:0;">
          <div class="alert-title">Next Step for Approved Reservations</div>
          <div>
            Please submit your school's official request letter and settle any applicable fees directly with the Municipality of Bulan office outside this system.
          </div>
        </div>
      `
          : ''
      }
    `,
    footerHtml: `<button type="button" class="btn btn-primary" id="modal-close-detail">Close</button>`,
    onMount: (modalRoot) => {
      modalRoot.querySelector('#modal-close-detail')?.addEventListener('click', closeModal);
    },
  });
}

export function renderMyReservationsPage(
  container,
  { currentUser, navigate, openModal, closeModal, showToast }
) {
  let statusFilter = 'ALL';
  const isCoordinator = currentUser.role === USER_ROLES.COORDINATOR;
  let coordinatorViewMode = isCoordinator ? 'school' : 'mine';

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
          <div class="skeleton skeleton-line skeleton-line--sm" style="width:85%;"></div>
          <div class="skeleton" style="width:120px; height:34px; margin-top:4px;"></div>
        </article>
      `
      )
      .join('');

    container.innerHTML = `
      <div class="section-stack" aria-busy="true" aria-label="Loading reservation records">
        <div class="page-header">
          <div style="flex:1; min-width:220px;">
            <div class="skeleton skeleton-line skeleton-line--lg" style="width:260px; max-width:90%; margin-bottom:10px;"></div>
            <div class="skeleton skeleton-line" style="width:420px; max-width:100%;"></div>
          </div>
          <div class="skeleton" style="width:190px; height:42px;"></div>
        </div>

        <div class="toolbar">
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <div class="skeleton" style="width:110px; height:36px;"></div>
            <div class="skeleton" style="width:96px; height:36px;"></div>
            <div class="skeleton" style="width:96px; height:36px;"></div>
            <div class="skeleton" style="width:96px; height:36px;"></div>
          </div>
        </div>

        <div class="table-wrapper table-wrapper--responsive-cards">
          ${skeletonRows}
        </div>

        <div class="mobile-card-list">
          ${skeletonMobileCards}
        </div>
      </div>
    `;
  }

  function render() {
    const allReservations = getReservations();

    const baseList =
      isCoordinator && coordinatorViewMode === 'school'
        ? allReservations.filter((r) => r.schoolName === currentUser.schoolName)
        : allReservations.filter((r) => r.userId === currentUser.id);

    const filteredList =
      statusFilter === 'ALL' ? baseList : baseList.filter((r) => r.status === statusFilter);

    const pageTitle = isCoordinator
      ? 'School Reservations & My Requests'
      : 'My Reservations';
    const pageSubtitle = isCoordinator
      ? `Review, verify, or endorse reservation requests from ${currentUser.schoolName}, and monitor LGU approval status.`
      : 'Track all hall reservation requests you have submitted and monitor LGU approval decisions.';

    const rowsHtml = filteredList
      .map((r) => {
        const canEndorse =
          isCoordinator &&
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
                <button type="button" class="btn btn-outline btn-sm js-my-view" data-id="${escapeHtml(r.id)}">View Details</button>
                ${
                  canEndorse
                    ? `<button type="button" class="btn btn-secondary btn-sm js-my-endorse" data-id="${escapeHtml(r.id)}">Endorse</button>`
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
          isCoordinator &&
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
              <button type="button" class="btn btn-outline btn-sm js-my-view" data-id="${escapeHtml(r.id)}">View Details</button>
              ${
                canEndorse
                  ? `<button type="button" class="btn btn-secondary btn-sm js-my-endorse" data-id="${escapeHtml(r.id)}">Verify / Endorse</button>`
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
            <h1 class="page-title">${escapeHtml(pageTitle)}</h1>
            <p class="page-subtitle">${escapeHtml(pageSubtitle)}</p>
          </div>
          <button type="button" id="my-btn-new-reserve" class="btn btn-primary">
            Submit New Reservation
          </button>
        </div>

        <div class="toolbar">
          <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
            ${
              isCoordinator
                ? `
              <div class="segmented-tabs" style="margin-bottom:0; min-width:260px;">
                <button type="button" class="segmented-tab ${coordinatorViewMode === 'school' ? 'is-active' : ''}" id="coord-tab-school">
                  All School Requests
                </button>
                <button type="button" class="segmented-tab ${coordinatorViewMode === 'mine' ? 'is-active' : ''}" id="coord-tab-mine">
                  My Submissions
                </button>
              </div>
            `
                : ''
            }

            <div style="display:flex; gap:6px; flex-wrap:wrap;" role="group" aria-label="Filter by Status">
              ${['ALL', RESERVATION_STATUS.PENDING, RESERVATION_STATUS.APPROVED, RESERVATION_STATUS.REJECTED]
                .map(
                  (st) => `
                <button
                  type="button"
                  class="btn btn-sm ${statusFilter === st ? 'btn-primary' : 'btn-outline'} js-my-filter"
                  data-status="${st}"
                >
                  ${st === 'ALL' ? 'All Statuses' : st}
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
                  ? 'You have no reservation records yet. Check hall availability and submit your first event reservation request.'
                  : `No reservations currently match the "${statusFilter}" status filter.`
              }
            </p>
            <div class="empty-state-actions">
              <button type="button" id="empty-btn-reserve" class="btn btn-primary">Submit a Reservation</button>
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

    container.querySelector('#my-btn-new-reserve')?.addEventListener('click', () => navigate('reserve'));
    container.querySelector('#empty-btn-reserve')?.addEventListener('click', () => navigate('reserve'));

    container.querySelector('#coord-tab-school')?.addEventListener('click', () => {
      coordinatorViewMode = 'school';
      render();
    });
    container.querySelector('#coord-tab-mine')?.addEventListener('click', () => {
      coordinatorViewMode = 'mine';
      render();
    });

    container.querySelectorAll('.js-my-filter').forEach((btn) => {
      btn.addEventListener('click', () => {
        statusFilter = btn.getAttribute('data-status');
        render();
      });
    });

    container.querySelectorAll('.js-my-view').forEach((btn) => {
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

    container.querySelectorAll('.js-my-endorse').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-id');
        const found = getReservations().find((item) => item.id === id);
        if (!found) return;

        openModal({
          title: `Verify & Endorse Request · ${found.id}`,
          bodyHtml: `
            <p style="margin-bottom:12px;">
              As School Head / Coordinator for <strong>${escapeHtml(currentUser.schoolName)}</strong>, confirm that you have reviewed and verified this school event request prior to LGU Hall Manager approval.
            </p>
            <div class="card card--soft" style="padding:14px;">
              <div><strong>Event:</strong> ${escapeHtml(found.eventPurpose)}</div>
              <div style="margin-top:4px;"><strong>Date &amp; Time:</strong> ${escapeHtml(formatDisplayDate(found.reservationDate))} (${formatTime12h(found.startTime)} – ${formatTime12h(found.endTime)})</div>
              <div style="margin-top:4px;"><strong>Contact Person:</strong> ${escapeHtml(found.contactPerson)}</div>
            </div>
          `,
          footerHtml: `
            <button type="button" class="btn btn-outline" id="endorse-cancel">Cancel</button>
            <button type="button" class="btn btn-primary" id="endorse-confirm">Verify &amp; Endorse</button>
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
                  showToast(`Request ${found.id} marked as endorsed in Firestore.`, 'success');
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
  }, 240);
}
