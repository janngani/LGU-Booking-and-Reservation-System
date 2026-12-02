/**
 * adminDashboardPage.js
 * LGU Admin Executive Overview:
 * 4 KPI cards, Status Distribution & Approved Attendance,
 * Requests by Public School bar chart, Pending Action Queue, and Upcoming Approved Bookings.
 */

import { openAdminDecisionModal } from '../../components/adminDecisionModal.js';
import { showReservationDetailsModal } from '../../components/reservationDetailsModal.js';
import { RESERVATION_STATUS } from '../../config/constants.js';
import { getReservations } from '../../services/reservationService.js';
import { formatDisplayDate, formatTime12h, getTodayDateStr } from '../../utils/date.js';
import { escapeHtml } from '../../utils/dom.js';

export function renderAdminDashboardPage(
  container,
  { navigate, navigateAdminRequests, openModal, closeModal, showToast }
) {
  function renderSkeleton() {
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

    const skeletonCards = Array.from({ length: 4 })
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

    container.innerHTML = `
      <div class="section-stack" aria-busy="true" aria-label="Loading LGU Admin Dashboard">
        <div class="page-header">
          <div style="flex:1; min-width:220px;">
            <div class="skeleton skeleton-line skeleton-line--lg" style="width:300px; max-width:92%; margin-bottom:10px;"></div>
            <div class="skeleton skeleton-line" style="width:460px; max-width:100%;"></div>
          </div>
          <div class="skeleton" style="width:190px; height:42px;"></div>
        </div>
        <section class="stats-grid">${skeletonStats}</section>
        <section class="admin-dashboard-grid">${skeletonCards}</section>
      </div>
    `;
  }

  function render() {
    const todayStr = getTodayDateStr();
    const allReservations = getReservations();
    const totalCount = allReservations.length;
    const pendingList = allReservations.filter((r) => r.status === RESERVATION_STATUS.PENDING);
    const approvedList = allReservations.filter((r) => r.status === RESERVATION_STATUS.APPROVED);
    const rejectedList = allReservations.filter((r) => r.status === RESERVATION_STATUS.REJECTED);

    const pendingCount = pendingList.length;
    const approvedCount = approvedList.length;
    const rejectedCount = rejectedList.length;

    const pctApproved = totalCount ? Math.round((approvedCount / totalCount) * 100) : 0;
    const pctPending = totalCount ? Math.round((pendingCount / totalCount) * 100) : 0;
    const pctRejected = totalCount ? Math.max(0, 100 - pctApproved - pctPending) : 0;

    const totalApprovedAttendees = approvedList.reduce(
      (sum, item) => sum + (Number(item.estimatedAttendees) || 0),
      0
    );
    const endorsedCount = allReservations.filter((r) => r.coordinatorEndorsed).length;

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

    const upcomingApproved = approvedList
      .filter((r) => r.reservationDate >= todayStr)
      .slice(0, 4);

    container.innerHTML = `
      <div class="section-stack">
        <div class="page-header">
          <div>
            <h1 class="page-title">Admin Dashboard</h1>
            <p class="page-subtitle">
              Monitor hall booking activity, review pending requests, and track upcoming events.
            </p>
          </div>
          <div class="hero-cta-row">
            <button type="button" id="adm-dash-calendar" class="btn btn-outline">
              Master Calendar
            </button>
            <button type="button" id="adm-dash-requests" class="btn btn-primary">
              All Requests (${totalCount}) <span class="btn-arrow" aria-hidden="true">&rarr;</span>
            </button>
          </div>
        </div>

        <section class="stats-grid stagger-children" aria-label="Reservation Summary">
          <div class="stat-card">
            <div class="stat-label">Total</div>
            <div class="stat-value stat-value--blue">${totalCount}</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Pending</div>
            <div class="stat-value stat-value--pending">${pendingCount}</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Approved</div>
            <div class="stat-value stat-value--approved">${approvedCount}</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Rejected</div>
            <div class="stat-value stat-value--rejected">${rejectedCount}</div>
          </div>
        </section>

        <section class="admin-dashboard-grid" aria-label="Analytics">
          <div class="card">
            <div class="card-header" style="margin-bottom:10px;">
              <h2 class="card-title">Status &amp; Attendance</h2>
              <span style="font-size:13px; color:var(--text-secondary);" class="tabular-nums">
                ${endorsedCount} Endorsed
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
                <div style="font-size:12px; font-weight:600; color:var(--text-muted);">Approved Event Attendance</div>
                <div style="font-family:var(--font-display); font-size:22px; font-weight:800; color:var(--text-primary);" class="tabular-nums">
                  ${totalApprovedAttendees.toLocaleString()} Attendees
                </div>
              </div>
              ${
                pendingCount > 0
                  ? `<button type="button" id="adm-dash-filter-pending" class="btn btn-primary btn-sm">Review ${pendingCount} Pending</button>`
                  : `<span class="status-badge status-badge--approved">All Processed</span>`
              }
            </div>
          </div>

          <div class="card">
            <div class="card-header" style="margin-bottom:12px;">
              <h2 class="card-title">Requests by School</h2>
              <span style="font-size:12px; color:var(--text-muted);">Select to filter</span>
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
              <h2 class="card-title">Pending Queue</h2>
              <span class="status-badge status-badge--pending tabular-nums">${pendingCount} Pending</span>
            </div>

            ${
              pendingList.length === 0
                ? `<p style="font-size:14px; color:var(--text-secondary);">No pending requests.</p>`
                : `
              <div class="upcoming-queue">
                ${pendingList
                  .slice(0, 4)
                  .map(
                    (r) => `
                  <div class="upcoming-item">
                    <div style="min-width:0;">
                      <div style="font-weight:700; font-size:14px; color:var(--text-primary);">${escapeHtml(r.schoolName)}</div>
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
              <h2 class="card-title">Upcoming Approved</h2>
              <span class="status-badge status-badge--approved tabular-nums">${upcomingApproved.length} Scheduled</span>
            </div>

            ${
              upcomingApproved.length === 0
                ? `<p style="font-size:14px; color:var(--text-secondary);">No upcoming bookings.</p>`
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
      </div>
    `;

    container.querySelector('#adm-dash-requests')?.addEventListener('click', () => navigate('admin-requests'));
    container.querySelector('#adm-dash-calendar')?.addEventListener('click', () => navigate('admin-calendar'));

    container.querySelector('#adm-dash-filter-pending')?.addEventListener('click', () => {
      navigateAdminRequests({ statusFilter: RESERVATION_STATUS.PENDING });
    });

    container.querySelectorAll('.js-adm-school-filter').forEach((btn) => {
      btn.addEventListener('click', () => {
        navigateAdminRequests({ searchQuery: btn.getAttribute('data-school') || '' });
      });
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

  renderSkeleton();
  window.setTimeout(() => {
    if (document.contains(container)) {
      render();
    }
  }, 200);
}
