/**
 * adminPanel.js
 * PAGE 6: ADMIN DASHBOARD, RESERVATION MANAGEMENT & MASTER CALENDAR
 * Dedicated LGU Admin / Hall Manager dashboard with:
 * - Overview KPI Cards (Total, Pending, Approved, Rejected)
 * - Admin Analytics Dashboard (Status distribution bar, Bookings by School breakdown,
 *   Pending Action Queue, and Upcoming Approved Schedule)
 * - Searchable & Filterable Reservation Management Table
 * - Master Admin Booking Calendar
 * - Confirmation dialogs with overlap conflict guard
 */

import { mountCalendarWidget } from './calendar.js';
import { getStatusBadgeHtml, showReservationDetailsModal } from './myReservations.js';
import {
  RESERVATION_STATUS,
  USER_ROLES,
  escapeHtml,
  findConflictingReservations,
  formatDisplayDate,
  formatTime12h,
  getReservations,
  getTodayDateStr,
  seedSampleDemoData,
  updateReservationStatus,
} from './storage.js';

export function renderAdminPanelPage(
  container,
  { currentUser, navigate, openModal, closeModal, showToast }
) {
  // Enforce strict role restriction
  if (!currentUser || currentUser.role !== USER_ROLES.ADMIN) {
    container.innerHTML = `
      <div class="card">
        <div class="alert alert--error" style="margin-bottom:16px;">
          <div class="alert-title">Access Restricted · LGU Admin Only</div>
          <div>
            The Admin Dashboard &amp; Calendar is restricted exclusively to the <strong>LGU Admin / Hall Manager</strong> role.
          </div>
        </div>
        <button type="button" id="admin-restricted-home" class="btn btn-primary">Return to Home</button>
      </div>
    `;
    container.querySelector('#admin-restricted-home')?.addEventListener('click', () => navigate('home'));
    return;
  }

  let activeAdminView = 'all'; // 'all' | 'analytics' | 'table' | 'calendar'
  let searchQuery = '';
  let statusFilter = 'ALL';
  let dateFilter = '';
  let adminCalendarController = null;

  function renderAdminSkeleton() {
    const skeletonStats = Array.from({ length: 4 })
      .map(
        () => `
        <div class="stat-card" aria-hidden="true">
          <div class="skeleton skeleton-line skeleton-line--sm" style="width:65%;"></div>
          <div class="skeleton skeleton-line skeleton-line--lg" style="width:45%; height:32px; margin-top:12px;"></div>
        </div>
      `
      )
      .join('');

    const skeletonAnalyticsCards = Array.from({ length: 4 })
      .map(
        () => `
        <div class="card" aria-hidden="true">
          <div class="skeleton skeleton-line skeleton-line--lg" style="width:58%; margin-bottom:14px;"></div>
          <div class="skeleton skeleton-line" style="width:100%; height:14px; margin-bottom:12px;"></div>
          <div class="skeleton skeleton-line skeleton-line--sm" style="width:84%; margin-bottom:8px;"></div>
          <div class="skeleton skeleton-line skeleton-line--sm" style="width:72%;"></div>
        </div>
      `
      )
      .join('');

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
          <div class="skeleton skeleton-line" style="width:88px;"></div>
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
          <div class="skeleton skeleton-line skeleton-line--lg" style="width:72%;"></div>
          <div class="skeleton skeleton-line skeleton-line--sm" style="width:88%;"></div>
          <div class="skeleton" style="width:150px; height:34px; margin-top:4px;"></div>
        </article>
      `
      )
      .join('');

    const skeletonDays = Array.from({ length: 35 })
      .map(() => `<div class="skeleton-day skeleton" aria-hidden="true"></div>`)
      .join('');

    container.innerHTML = `
      <div class="section-stack" aria-busy="true" aria-label="Loading LGU Admin Dashboard and Master Calendar">
        <div class="page-header">
          <div style="flex:1; min-width:220px;">
            <div class="skeleton skeleton-line skeleton-line--lg" style="width:320px; max-width:92%; margin-bottom:10px;"></div>
            <div class="skeleton skeleton-line" style="width:460px; max-width:100%;"></div>
          </div>
          <div class="skeleton" style="width:360px; max-width:100%; height:44px;"></div>
        </div>

        <section class="stats-grid" aria-hidden="true">
          ${skeletonStats}
        </section>

        <section class="admin-dashboard-grid" aria-hidden="true">
          ${skeletonAnalyticsCards}
        </section>

        <section class="card" aria-hidden="true">
          <div class="skeleton skeleton-line skeleton-line--lg" style="width:240px; margin-bottom:16px;"></div>
          <div class="table-wrapper table-wrapper--responsive-cards">
            ${skeletonRows}
          </div>
          <div class="mobile-card-list">
            ${skeletonMobileCards}
          </div>
        </section>

        <section class="calendar-workspace" aria-hidden="true">
          <div class="card">
            <div class="skeleton skeleton-line skeleton-line--lg" style="width:190px; margin-bottom:16px;"></div>
            <div class="calendar-grid">
              ${skeletonDays}
            </div>
          </div>
          <aside class="card">
            <div class="skeleton skeleton-line skeleton-line--lg" style="width:75%; margin-bottom:16px;"></div>
            <div class="slot-card">
              <div class="skeleton skeleton-line" style="width:60%; margin-bottom:8px;"></div>
              <div class="skeleton skeleton-line skeleton-line--sm" style="width:85%;"></div>
            </div>
          </aside>
        </section>
      </div>
    `;
  }

  function openDecisionConfirmation(reservationId, targetStatus) {
    const reservation = getReservations().find((r) => r.id === reservationId);
    if (!reservation) return;

    const isApprove = targetStatus === RESERVATION_STATUS.APPROVED;

    if (isApprove) {
      const conflicts = findConflictingReservations(
        reservation.reservationDate,
        reservation.startTime,
        reservation.endTime,
        {
          excludeId: reservation.id,
          statuses: [RESERVATION_STATUS.APPROVED],
        }
      );

      if (conflicts.length > 0) {
        openModal({
          title: `Approval Blocked · Schedule Conflict`,
          bodyHtml: `
            <div class="alert alert--error">
              <div class="alert-title">Cannot Approve ${escapeHtml(reservation.id)}</div>
              <div>
                This request overlaps with an already-approved reservation on
                <strong>${escapeHtml(formatDisplayDate(reservation.reservationDate))}</strong>:
              </div>
              <ul style="margin:8px 0 0; padding-left:18px;">
                ${conflicts
                  .map(
                    (c) => `
                  <li class="tabular-nums">
                    <span class="mono-code">${escapeHtml(c.id)}</span> ·
                    <strong>${formatTime12h(c.startTime)} – ${formatTime12h(c.endTime)}</strong>
                    (${escapeHtml(c.schoolName)})
                  </li>
                `
                  )
                  .join('')}
              </ul>
            </div>
            <p style="font-size:14px; color:var(--text-secondary);">
              To prevent double-booking, you may reject this conflicting request or review the calendar.
            </p>
          `,
          footerHtml: `<button type="button" class="btn btn-primary" id="conflict-close-btn">Understood</button>`,
          onMount: (modalRoot) => {
            modalRoot.querySelector('#conflict-close-btn')?.addEventListener('click', closeModal);
          },
        });
        return;
      }
    }

    openModal({
      title: isApprove
        ? `Confirm Approval · ${reservation.id}`
        : `Confirm Rejection · ${reservation.id}`,
      bodyHtml: `
        <p style="margin-bottom:14px;">
          ${
            isApprove
              ? 'Are you sure you want to <strong>APPROVE</strong> this reservation request? The date and time slot will immediately be marked as <strong>BOOKED (Red)</strong> on the Availability Calendar.'
              : 'Are you sure you want to <strong>REJECT</strong> this reservation request? The corresponding time slot will remain <strong>AVAILABLE</strong> for other school requests.'
          }
        </p>

        <div class="card card--soft" style="padding:14px; margin-bottom:16px; font-size:14px;">
          <div><strong>School:</strong> ${escapeHtml(reservation.schoolName)}</div>
          <div style="margin-top:4px;"><strong>Event:</strong> ${escapeHtml(reservation.eventPurpose)}</div>
          <div style="margin-top:4px;" class="tabular-nums">
            <strong>Schedule:</strong> ${escapeHtml(formatDisplayDate(reservation.reservationDate))} · ${formatTime12h(reservation.startTime)} – ${formatTime12h(reservation.endTime)}
          </div>
          <div style="margin-top:4px;"><strong>Contact:</strong> ${escapeHtml(reservation.contactPerson)} (${escapeHtml(reservation.contactNumber)})</div>
        </div>

        <div class="form-field">
          <label class="form-label" for="admin-decision-remarks">LGU Remarks / Notes (Optional)</label>
          <textarea
            id="admin-decision-remarks"
            class="form-control"
            placeholder="${
              isApprove
                ? 'e.g., Approved pending submission of official school request letter.'
                : 'e.g., Reason for rejection or suggested alternative schedule.'
            }"
          >${escapeHtml(reservation.adminRemarks || '')}</textarea>
        </div>
      `,
      footerHtml: `
        <button type="button" class="btn btn-outline" id="decision-cancel-btn">Cancel</button>
        <button type="button" class="btn ${isApprove ? 'btn-success' : 'btn-danger'}" id="decision-confirm-btn">
          ${isApprove ? 'Confirm Approve' : 'Confirm Reject'}
        </button>
      `,
      onMount: (modalRoot) => {
        modalRoot.querySelector('#decision-cancel-btn')?.addEventListener('click', closeModal);
        modalRoot.querySelector('#decision-confirm-btn')?.addEventListener('click', async () => {
          const confirmBtn = modalRoot.querySelector('#decision-confirm-btn');
          if (confirmBtn) {
            confirmBtn.disabled = true;
            confirmBtn.textContent = 'Saving...';
          }
          const remarks = modalRoot.querySelector('#admin-decision-remarks').value;
          try {
            const res = await updateReservationStatus(reservation.id, targetStatus, remarks);
            closeModal();

            if (!res.ok) {
              showToast(res.error, 'error');
              return;
            }

            showToast(
              `Reservation ${reservation.id} marked as ${targetStatus} in Firestore.`,
              isApprove ? 'success' : 'info'
            );
            renderDashboard();
          } catch (err) {
            closeModal();
            showToast(err?.message || 'Failed to update reservation status.', 'error');
          }
        });
      },
    });
  }

  function renderDashboard() {
    const todayStr = getTodayDateStr();
    const allReservations = getReservations();
    const totalCount = allReservations.length;
    const pendingList = allReservations.filter((r) => r.status === RESERVATION_STATUS.PENDING);
    const approvedList = allReservations.filter((r) => r.status === RESERVATION_STATUS.APPROVED);
    const rejectedList = allReservations.filter((r) => r.status === RESERVATION_STATUS.REJECTED);

    const pendingCount = pendingList.length;
    const approvedCount = approvedList.length;
    const rejectedCount = rejectedList.length;

    // Dashboard Analytics Calculations (from localStorage records)
    const pctApproved = totalCount ? Math.round((approvedCount / totalCount) * 100) : 0;
    const pctPending = totalCount ? Math.round((pendingCount / totalCount) * 100) : 0;
    const pctRejected = totalCount ? Math.max(0, 100 - pctApproved - pctPending) : 0;

    const totalApprovedAttendees = approvedList.reduce(
      (sum, item) => sum + (Number(item.estimatedAttendees) || 0),
      0
    );
    const endorsedCount = allReservations.filter((r) => r.coordinatorEndorsed).length;

    // School volume breakdown
    const schoolCountsMap = new Map();
    for (const r of allReservations) {
      const name = r.schoolName || 'Unspecified School';
      schoolCountsMap.set(name, (schoolCountsMap.get(name) || 0) + 1);
    }
    const schoolStats = Array.from(schoolCountsMap.entries())
      .map(([school, count]) => ({ school, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
    const maxSchoolCount = schoolStats.length > 0 ? schoolStats[0].count : 1;

    // Upcoming approved bookings
    const upcomingApproved = approvedList
      .filter((r) => r.reservationDate >= todayStr)
      .slice(0, 4);

    // Filtered table records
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

    const showAnalytics = activeAdminView === 'all' || activeAdminView === 'analytics';
    const showTable = activeAdminView === 'all' || activeAdminView === 'table';
    const showCalendar = activeAdminView === 'all' || activeAdminView === 'calendar';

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
                  ? `<span class="endorsed-note">Endorsed by Coordinator</span>`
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
                <button type="button" class="btn btn-outline btn-sm js-adm-view" data-id="${escapeHtml(r.id)}">View Details</button>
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
              <div style="font-weight:700; color:var(--bulan-blue-dark);">${escapeHtml(r.schoolName)}</div>
              <div style="font-size:13px; color:var(--text-secondary);">${escapeHtml(r.eventPurpose)}</div>
            </div>
            <div style="font-size:13px;" class="tabular-nums">
              <strong>Date:</strong> ${escapeHtml(formatDisplayDate(r.reservationDate))} · ${formatTime12h(r.startTime)} – ${formatTime12h(r.endTime)}
            </div>
            <div style="font-size:13px;" class="tabular-nums">
              <strong>Contact:</strong> ${escapeHtml(r.contactPerson)} · <strong>Attendees:</strong> ${Number(r.estimatedAttendees)}
            </div>
            <div class="table-actions">
              <button type="button" class="btn btn-outline btn-sm js-adm-view" data-id="${escapeHtml(r.id)}">View Details</button>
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
            <h1 class="page-title">LGU Admin Dashboard &amp; Master Calendar</h1>
            <p class="page-subtitle">
              Monitor hall booking volume, process pending school requests, and oversee the official Municipality of Bulan Multi-Purpose Hall schedule.
            </p>
          </div>

          <div class="admin-view-tabs" role="tablist" aria-label="Admin Workspace View">
            <button type="button" class="admin-view-tab ${activeAdminView === 'all' ? 'is-active' : ''}" data-view="all">
              All-in-One Dashboard
            </button>
            <button type="button" class="admin-view-tab ${activeAdminView === 'analytics' ? 'is-active' : ''}" data-view="analytics">
              Analytics &amp; Queue
            </button>
            <button type="button" class="admin-view-tab ${activeAdminView === 'table' ? 'is-active' : ''}" data-view="table">
              Requests Table
            </button>
            <button type="button" class="admin-view-tab ${activeAdminView === 'calendar' ? 'is-active' : ''}" data-view="calendar">
              Master Calendar
            </button>
          </div>
        </div>

        <!-- Overview KPI Cards -->
        <section class="stats-grid stagger-children" aria-label="Reservation Summary Metrics">
          <div class="stat-card">
            <div class="stat-label">Total Reservations</div>
            <div class="stat-value stat-value--blue">${totalCount}</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Pending Requests</div>
            <div class="stat-value stat-value--pending">${pendingCount}</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Approved Reservations</div>
            <div class="stat-value stat-value--approved">${approvedCount}</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Rejected Reservations</div>
            <div class="stat-value stat-value--rejected">${rejectedCount}</div>
          </div>
        </section>

        ${
          showAnalytics
            ? `
          <!-- Executive Analytics & Quick Queue -->
          <section class="admin-dashboard-grid" aria-label="Admin Dashboard Analytics">
            <div class="card">
              <div class="card-header" style="margin-bottom:10px;">
                <h2 class="card-title">Status Breakdown &amp; Hall Attendance</h2>
                <span style="font-size:13px; color:var(--text-secondary);" class="tabular-nums">
                  ${endorsedCount} Coordinator-Endorsed
                </span>
              </div>

              <div class="stacked-bar" aria-label="Status Distribution Bar">
                <div class="stacked-bar-seg stacked-bar-seg--approved" style="width:${pctApproved}%" title="Approved: ${pctApproved}%"></div>
                <div class="stacked-bar-seg stacked-bar-seg--pending" style="width:${pctPending}%" title="Pending: ${pctPending}%"></div>
                <div class="stacked-bar-seg stacked-bar-seg--rejected" style="width:${pctRejected}%" title="Rejected: ${pctRejected}%"></div>
              </div>

              <div class="breakdown-legend tabular-nums">
                <span><strong>Approved:</strong> ${approvedCount} (${pctApproved}%)</span>
                <span><strong>Pending:</strong> ${pendingCount} (${pctPending}%)</span>
                <span><strong>Rejected:</strong> ${rejectedCount} (${pctRejected}%)</span>
              </div>

              <div style="margin-top:18px; padding-top:14px; border-top:1px solid var(--border-hairline); display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap;">
                <div>
                  <div style="font-size:12px; font-weight:600; color:var(--text-muted);">Expected Attendees (Approved Events)</div>
                  <div style="font-family:var(--font-display); font-size:22px; font-weight:800; color:var(--bulan-blue-dark);" class="tabular-nums">
                    ${totalApprovedAttendees.toLocaleString()} Attendees
                  </div>
                </div>
                ${
                  pendingCount > 0
                    ? `<button type="button" id="adm-dash-filter-pending" class="btn btn-primary btn-sm">Review ${pendingCount} Pending</button>`
                    : `<span class="status-badge status-badge--approved">All Requests Processed</span>`
                }
              </div>
            </div>

            <div class="card">
              <div class="card-header" style="margin-bottom:12px;">
                <h2 class="card-title">Requests by Public School</h2>
                <span style="font-size:12px; color:var(--text-muted);">Click a school to filter</span>
              </div>

              ${
                schoolStats.length === 0
                  ? `<p style="font-size:14px; color:var(--text-secondary);">No school reservation data recorded yet.</p>`
                  : `
                <div class="school-bar-list">
                  ${schoolStats
                    .map((item) => {
                      const widthPct = Math.round((item.count / maxSchoolCount) * 100);
                      return `
                        <div class="school-bar-row">
                          <div class="school-bar-header">
                            <button type="button" class="school-bar-name js-adm-school-filter" data-school="${escapeHtml(item.school)}">
                              ${escapeHtml(item.school)}
                            </button>
                            <span class="tabular-nums" style="color:var(--text-secondary); font-weight:600;">${item.count} req</span>
                          </div>
                          <div class="school-bar-track">
                            <div class="school-bar-fill" style="width:${widthPct}%"></div>
                          </div>
                        </div>
                      `;
                    })
                    .join('')}
                </div>
              `
              }
            </div>

            <div class="card">
              <div class="card-header" style="margin-bottom:12px;">
                <h2 class="card-title">Pending Action Queue</h2>
                <span class="status-badge status-badge--pending tabular-nums">${pendingCount} Awaiting Review</span>
              </div>

              ${
                pendingList.length === 0
                  ? `<p style="font-size:14px; color:var(--text-secondary);">No pending reservation requests awaiting LGU action.</p>`
                  : `
                <div class="upcoming-queue">
                  ${pendingList
                    .slice(0, 4)
                    .map(
                      (r) => `
                    <div class="upcoming-item">
                      <div style="min-width:0;">
                        <div style="font-weight:700; font-size:14px; color:var(--bulan-blue-dark);">${escapeHtml(r.schoolName)}</div>
                        <div style="font-size:13px; color:var(--text-secondary);">${escapeHtml(r.eventPurpose)}</div>
                        <div style="font-size:12px; color:var(--text-muted); margin-top:2px;" class="tabular-nums">
                          <span class="mono-code">${escapeHtml(r.id)}</span> · ${escapeHtml(formatDisplayDate(r.reservationDate))} (${formatTime12h(r.startTime)} – ${formatTime12h(r.endTime)})
                        </div>
                      </div>
                      <div class="table-actions" style="flex-shrink:0;">
                        <button type="button" class="btn btn-success btn-sm js-adm-approve" data-id="${escapeHtml(r.id)}">Approve</button>
                        <button type="button" class="btn btn-danger btn-sm js-adm-reject" data-id="${escapeHtml(r.id)}">Reject</button>
                      </div>
                    </div>
                  `
                    )
                    .join('')}
                </div>
              `
              }
            </div>

            <div class="card">
              <div class="card-header" style="margin-bottom:12px;">
                <h2 class="card-title">Upcoming Approved Bookings</h2>
                <span class="status-badge status-badge--approved tabular-nums">${upcomingApproved.length} Scheduled</span>
              </div>

              ${
                upcomingApproved.length === 0
                  ? `<p style="font-size:14px; color:var(--text-secondary);">No upcoming approved bookings on the calendar.</p>`
                  : `
                <div class="upcoming-queue">
                  ${upcomingApproved
                    .map(
                      (r) => `
                    <div class="upcoming-item">
                      <div style="min-width:0;">
                        <div style="font-weight:700; font-size:14px; color:var(--bulan-blue-dark);">${escapeHtml(r.schoolName)}</div>
                        <div style="font-size:13px; color:var(--text-secondary);">${escapeHtml(r.eventPurpose)}</div>
                        <div style="font-size:12px; color:var(--text-muted); margin-top:2px;" class="tabular-nums">
                          ${escapeHtml(formatDisplayDate(r.reservationDate))} · ${formatTime12h(r.startTime)} – ${formatTime12h(r.endTime)}
                        </div>
                      </div>
                      <button type="button" class="btn btn-outline btn-sm js-adm-view" data-id="${escapeHtml(r.id)}">Details</button>
                    </div>
                  `
                    )
                    .join('')}
                </div>
              `
              }
            </div>
          </section>
        `
            : ''
        }

        ${
          showTable
            ? `
          <section class="card" id="adm-table-section" aria-label="Reservation Management">
            <div class="card-header">
              <h2 class="card-title">Reservation Management Table</h2>
              <span style="font-size:13px; color:var(--text-secondary);" class="tabular-nums">
                Showing ${filtered.length} of ${totalCount} record(s)
              </span>
            </div>

            <div class="toolbar">
              <div class="toolbar-filters">
                <div class="filter-group" style="flex:1; min-width:220px;">
                  <label for="adm-search-school">Search by School Name</label>
                  <input
                    type="search"
                    id="adm-search-school"
                    class="form-control"
                    placeholder="Type school name, ID, or event..."
                    value="${escapeHtml(searchQuery)}"
                  />
                </div>

                <div class="filter-group">
                  <label for="adm-filter-status">Filter by Status</label>
                  <select id="adm-filter-status" class="form-control">
                    <option value="ALL" ${statusFilter === 'ALL' ? 'selected' : ''}>All Statuses</option>
                    <option value="${RESERVATION_STATUS.PENDING}" ${statusFilter === RESERVATION_STATUS.PENDING ? 'selected' : ''}>PENDING</option>
                    <option value="${RESERVATION_STATUS.APPROVED}" ${statusFilter === RESERVATION_STATUS.APPROVED ? 'selected' : ''}>APPROVED</option>
                    <option value="${RESERVATION_STATUS.REJECTED}" ${statusFilter === RESERVATION_STATUS.REJECTED ? 'selected' : ''}>REJECTED</option>
                  </select>
                </div>

                <div class="filter-group">
                  <label for="adm-filter-date">Filter by Date</label>
                  <input
                    type="date"
                    id="adm-filter-date"
                    class="form-control"
                    value="${escapeHtml(dateFilter)}"
                  />
                </div>

                <div>
                  <button type="button" id="adm-clear-filters" class="btn btn-outline">Clear Filters</button>
                </div>
              </div>
            </div>

            ${
              filtered.length === 0
                ? `
              <div class="empty-state" style="border:none; padding:32px 16px;">
                <h3>${totalCount === 0 ? 'No Reservations in Firestore Yet' : 'No Matching Reservations'}</h3>
                <p>
                  ${
                    totalCount === 0
                      ? 'Populate sample Bulan school reservations into Cloud Firestore to test approvals, calendar colors, and conflict checking.'
                      : 'Try clearing or adjusting your search query, status filter, or date filter.'
                  }
                </p>
                ${
                  totalCount === 0
                    ? `
                  <div class="empty-state-actions">
                    <button type="button" id="adm-seed-demo-btn" class="btn btn-primary">Seed Sample Demo Reservations</button>
                  </div>
                `
                    : ''
                }
              </div>
            `
                : `
              <div class="table-wrapper table-wrapper--responsive-cards">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>Reservation ID</th>
                      <th>School Name</th>
                      <th>Contact Person</th>
                      <th>Event Purpose</th>
                      <th>Reservation Date</th>
                      <th>Start Time</th>
                      <th>End Time</th>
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
        `
            : ''
        }

        ${
          showCalendar
            ? `
          <section aria-label="Master Admin Calendar">
            <div class="card-header" style="margin-bottom:14px;">
              <div>
                <h2 class="card-title" style="font-size:20px;">Master Admin Booking Calendar</h2>
                <p style="font-size:14px; color:var(--text-secondary); margin-top:4px;">
                  Select any date to inspect all approved, pending, and rejected reservations and process decisions directly.
                </p>
              </div>
            </div>
            <div id="admin-master-calendar-host"></div>
          </section>
        `
            : ''
        }
      </div>
    `;

    // View mode tabs
    container.querySelectorAll('.admin-view-tab[data-view]').forEach((tab) => {
      tab.addEventListener('click', () => {
        activeAdminView = tab.getAttribute('data-view') || 'all';
        renderDashboard();
      });
    });

    // Quick dashboard filters
    container.querySelector('#adm-dash-filter-pending')?.addEventListener('click', () => {
      statusFilter = RESERVATION_STATUS.PENDING;
      if (activeAdminView === 'analytics') activeAdminView = 'table';
      renderDashboard();
      container.querySelector('#adm-table-section')?.scrollIntoView({ behavior: 'smooth' });
    });

    container.querySelectorAll('.js-adm-school-filter').forEach((btn) => {
      btn.addEventListener('click', () => {
        searchQuery = btn.getAttribute('data-school') || '';
        if (activeAdminView === 'analytics') activeAdminView = 'table';
        renderDashboard();
        container.querySelector('#adm-table-section')?.scrollIntoView({ behavior: 'smooth' });
      });
    });

    // Bind table filter handlers
    const searchInput = container.querySelector('#adm-search-school');
    searchInput?.addEventListener('input', (e) => {
      searchQuery = e.target.value;
      const caretPos = e.target.selectionStart;
      renderDashboard();
      const refreshed = container.querySelector('#adm-search-school');
      if (refreshed) {
        refreshed.focus();
        refreshed.setSelectionRange(caretPos, caretPos);
      }
    });

    container.querySelector('#adm-filter-status')?.addEventListener('change', (e) => {
      statusFilter = e.target.value;
      renderDashboard();
    });

    container.querySelector('#adm-filter-date')?.addEventListener('change', (e) => {
      dateFilter = e.target.value;
      renderDashboard();
    });

    container.querySelector('#adm-clear-filters')?.addEventListener('click', () => {
      searchQuery = '';
      statusFilter = 'ALL';
      dateFilter = '';
      renderDashboard();
    });

    container.querySelector('#adm-seed-demo-btn')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true;
      btn.textContent = 'Seeding Firestore...';
      try {
        const res = await seedSampleDemoData(currentUser);
        if (res.ok) {
          showToast('Sample reservations and facility info seeded to Firestore.', 'success');
          renderDashboard();
        } else {
          btn.disabled = false;
          btn.textContent = 'Seed Sample Demo Reservations';
          showToast(res.error, 'error');
        }
      } catch (err) {
        btn.disabled = false;
        btn.textContent = 'Seed Sample Demo Reservations';
        showToast(err?.message || 'Unable to seed sample data.', 'error');
      }
    });

    // Bind table & queue actions
    container.querySelectorAll('.js-adm-view').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-id');
        const found = getReservations().find((r) => r.id === id);
        if (found) showReservationDetailsModal(found, { openModal, closeModal });
      });
    });

    container.querySelectorAll('.js-adm-approve').forEach((btn) => {
      btn.addEventListener('click', () => {
        openDecisionConfirmation(btn.getAttribute('data-id'), RESERVATION_STATUS.APPROVED);
      });
    });

    container.querySelectorAll('.js-adm-reject').forEach((btn) => {
      btn.addEventListener('click', () => {
        openDecisionConfirmation(btn.getAttribute('data-id'), RESERVATION_STATUS.REJECTED);
      });
    });

    // Mount master calendar widget if visible
    const calHost = container.querySelector('#admin-master-calendar-host');
    if (calHost) {
      adminCalendarController = mountCalendarWidget(calHost, {
        isAdminMode: true,
        showInitialSkeleton: false,
        onAdminInspect: (id) => {
          const found = getReservations().find((r) => r.id === id);
          if (found) showReservationDetailsModal(found, { openModal, closeModal });
        },
        onAdminDecision: (id, status) => {
          openDecisionConfirmation(id, status);
        },
      });
    }
  }

  renderAdminSkeleton();
  window.setTimeout(() => {
    if (document.contains(container)) {
      renderDashboard();
    }
  }, 260);
  return adminCalendarController;
}
