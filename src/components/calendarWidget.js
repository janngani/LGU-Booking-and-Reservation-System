/**
 * calendarWidget.js
 * Reusable monthly availability calendar + selected-date detail panel.
 * Supports Public Guest, Student, Coordinator, and Admin Master Calendar modes.
 */

import { RESERVATION_STATUS } from '../config/constants.js';
import { getReservations } from '../services/reservationService.js';
import {
  addDaysToDateStr,
  diffDaysBetween,
  formatLongDate,
  formatTime12h,
  getTodayDateStr,
} from '../utils/date.js';
import { escapeHtml } from '../utils/dom.js';

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function getDayReservationSummary(dateStr, reservations) {
  const dayRecords = reservations.filter((r) => r.reservationDate === dateStr);
  const approved = dayRecords.filter((r) => r.status === RESERVATION_STATUS.APPROVED);
  const pending = dayRecords.filter((r) => r.status === RESERVATION_STATUS.PENDING);
  const rejected = dayRecords.filter((r) => r.status === RESERVATION_STATUS.REJECTED);

  let state = 'available';
  if (approved.length > 0) {
    state = 'booked';
  } else if (pending.length > 0) {
    state = 'pending';
  }

  return { state, approved, pending, rejected, activeCount: approved.length + pending.length };
}

export function mountCalendarWidget(
  targetEl,
  {
    initialDateStr = null,
    isAdminMode = false,
    onReserveDate = null,
    onAdminInspect = null,
    onAdminDecision = null,
    showInitialSkeleton = true,
  } = {}
) {
  const todayStr = getTodayDateStr();
  const minEligibleStr = addDaysToDateStr(todayStr, 7);
  const initialDate = initialDateStr || todayStr;
  const [initY, initM] = initialDate.split('-').map(Number);

  let viewYear = initY;
  let viewMonth = initM - 1;
  let selectedDateStr = initialDate;

  function renderSkeleton() {
    const skeletonDays = Array.from({ length: 35 })
      .map(() => `<div class="skeleton-day skeleton" aria-hidden="true"></div>`)
      .join('');

    targetEl.innerHTML = `
      <div class="calendar-workspace" aria-busy="true" aria-label="Loading availability calendar">
        <div class="card">
          <div class="calendar-header-controls">
            <div class="skeleton skeleton-line skeleton-line--lg" style="width:180px;"></div>
            <div class="calendar-nav-group">
              <div class="skeleton" style="width:110px; height:34px;"></div>
              <div class="skeleton" style="width:68px; height:34px;"></div>
              <div class="skeleton" style="width:100px; height:34px;"></div>
            </div>
          </div>

          <div style="display:flex; gap:12px; flex-wrap:wrap; margin-bottom:16px;">
            <div class="skeleton skeleton-line" style="width:120px;"></div>
            <div class="skeleton skeleton-line" style="width:100px;"></div>
            <div class="skeleton skeleton-line" style="width:110px;"></div>
            <div class="skeleton skeleton-line" style="width:120px;"></div>
          </div>

          <div class="calendar-weekdays" aria-hidden="true">
            ${WEEKDAYS.map((w) => `<div class="calendar-weekday">${w}</div>`).join('')}
          </div>

          <div class="calendar-grid">
            ${skeletonDays}
          </div>
        </div>

        <aside class="card" aria-hidden="true">
          <div class="skeleton skeleton-line skeleton-line--sm" style="width:140px;"></div>
          <div class="skeleton skeleton-line skeleton-line--lg" style="width:210px; margin:8px 0 16px;"></div>
          <div class="slot-list">
            <div class="slot-card">
              <div class="skeleton skeleton-line" style="width:55%; margin-bottom:8px;"></div>
              <div class="skeleton skeleton-line skeleton-line--sm" style="width:82%; margin-bottom:6px;"></div>
              <div class="skeleton skeleton-line skeleton-line--sm" style="width:68%;"></div>
            </div>
            <div class="slot-card">
              <div class="skeleton skeleton-line" style="width:48%; margin-bottom:8px;"></div>
              <div class="skeleton skeleton-line skeleton-line--sm" style="width:78%; margin-bottom:6px;"></div>
              <div class="skeleton skeleton-line skeleton-line--sm" style="width:60%;"></div>
            </div>
          </div>
          <div class="skeleton" style="width:100%; height:42px; margin-top:18px;"></div>
        </aside>
      </div>
    `;
  }

  function render() {
    const reservations = getReservations();
    const firstDayOfMonth = new Date(viewYear, viewMonth, 1);
    const startWeekday = firstDayOfMonth.getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

    const dayCells = [];
    for (let i = 0; i < startWeekday; i += 1) {
      dayCells.push(`<div class="calendar-day calendar-day--empty" aria-hidden="true"></div>`);
    }

    for (let day = 1; day <= daysInMonth; day += 1) {
      const mStr = String(viewMonth + 1).padStart(2, '0');
      const dStr = String(day).padStart(2, '0');
      const dateStr = `${viewYear}-${mStr}-${dStr}`;
      const isPast = dateStr < todayStr;
      const isSelected = dateStr === selectedDateStr;
      const summary = getDayReservationSummary(dateStr, reservations);

      let stateClass = 'calendar-day--available';
      let statusLabel = 'Available';
      let statusLabelClass = 'calendar-day-status--available';

      if (summary.state === 'booked') {
        stateClass = 'calendar-day--booked';
        statusLabel = `Booked (${summary.approved.length})`;
        statusLabelClass = 'calendar-day-status--booked';
      } else if (summary.state === 'pending') {
        stateClass = 'calendar-day--pending';
        statusLabel = `Pending (${summary.pending.length})`;
        statusLabelClass = 'calendar-day-status--pending';
      } else if (isPast) {
        stateClass = 'calendar-day--past';
        statusLabel = 'Past';
        statusLabelClass = 'calendar-day-status--past';
      }

      const selectedClass = isSelected ? 'calendar-day--selected' : '';

      dayCells.push(`
        <button
          type="button"
          class="calendar-day ${stateClass} ${selectedClass}"
          data-date="${dateStr}"
          aria-label="${formatLongDate(dateStr)}, ${statusLabel}"
          aria-pressed="${isSelected}"
        >
          <span class="calendar-day-num">${day}</span>
          <span class="calendar-day-status ${statusLabelClass}">${statusLabel}</span>
        </button>
      `);
    }

    const selectedSummary = getDayReservationSummary(selectedDateStr, reservations);
    const activeSlots = [...selectedSummary.approved, ...selectedSummary.pending].sort((a, b) =>
      a.startTime.localeCompare(b.startTime)
    );
    const isSelectedPast = selectedDateStr < todayStr;
    const daysAhead = diffDaysBetween(todayStr, selectedDateStr);
    const meetsAdvanceRule = daysAhead >= 7;

    const slotsHtml =
      activeSlots.length === 0
        ? `
          <div class="alert alert--success" style="margin-bottom:14px;">
            <div class="alert-title">Open Date</div>
            <div>No active bookings on ${escapeHtml(formatLongDate(selectedDateStr))}.</div>
          </div>
        `
        : `
          <p style="font-size:13px; color:var(--text-secondary); margin-bottom:10px;">
            ${
              selectedSummary.approved.length > 0
                ? 'Booked slots are shown below. Non-overlapping times remain open.'
                : 'Pending slot(s) awaiting review. Non-overlapping times remain open.'
            }
          </p>
          <div class="slot-list">
            ${activeSlots
              .map((slot) => {
                const badgeClass =
                  slot.status === RESERVATION_STATUS.APPROVED
                    ? 'status-badge--approved'
                    : 'status-badge--pending';
                const badgeText =
                  slot.status === RESERVATION_STATUS.APPROVED ? 'APPROVED' : 'PENDING';
                return `
                  <div class="slot-card">
                    <div class="slot-card-top">
                      <span class="slot-time">${formatTime12h(slot.startTime)} – ${formatTime12h(slot.endTime)}</span>
                      <span class="status-badge ${badgeClass}">${badgeText}</span>
                    </div>
                    <div class="slot-school">${escapeHtml(slot.schoolName)}</div>
                    <div class="slot-purpose">${escapeHtml(slot.eventPurpose)}</div>
                    <div style="font-size:12px; color:var(--text-muted); margin-top:4px;" class="tabular-nums">
                      <span class="mono-code">${escapeHtml(slot.id)}</span> · ${Number(slot.estimatedAttendees)} attendees
                    </div>
                    ${
                      isAdminMode
                        ? `
                      <div class="table-actions" style="margin-top:10px;">
                        <button type="button" class="btn btn-outline btn-sm js-cal-inspect" data-id="${escapeHtml(slot.id)}">Details</button>
                        ${
                          slot.status === RESERVATION_STATUS.PENDING
                            ? `
                          <button type="button" class="btn btn-success btn-sm js-cal-approve" data-id="${escapeHtml(slot.id)}">Approve</button>
                          <button type="button" class="btn btn-danger btn-sm js-cal-reject" data-id="${escapeHtml(slot.id)}">Reject</button>
                        `
                            : ''
                        }
                      </div>
                    `
                        : ''
                    }
                  </div>
                `;
              })
              .join('')}
          </div>
        `;

    const rejectedSectionHtml =
      isAdminMode && selectedSummary.rejected.length > 0
        ? `
        <div style="margin-top:16px; padding-top:14px; border-top:1px solid var(--border-hairline);">
          <div style="font-size:12.5px; font-weight:700; color:var(--text-secondary); margin-bottom:8px;">
            Rejected Requests
          </div>
          <div class="slot-list" style="margin-top:0;">
            ${selectedSummary.rejected
              .map(
                (slot) => `
              <div class="slot-card">
                <div class="slot-card-top">
                  <span class="slot-time">${formatTime12h(slot.startTime)} – ${formatTime12h(slot.endTime)}</span>
                  <span class="status-badge status-badge--rejected">REJECTED</span>
                </div>
                <div class="slot-school">${escapeHtml(slot.schoolName)}</div>
                <div class="slot-purpose">${escapeHtml(slot.eventPurpose)}</div>
                <div style="margin-top:8px;">
                  <button type="button" class="btn btn-outline btn-sm js-cal-inspect" data-id="${escapeHtml(slot.id)}">Details</button>
                </div>
              </div>
            `
              )
              .join('')}
          </div>
        </div>
      `
        : '';

    let reserveNoticeHtml = '';
    if (!isAdminMode && onReserveDate) {
      if (isSelectedPast) {
        reserveNoticeHtml = `
          <div class="alert alert--warning" style="margin-top:16px; margin-bottom:0;">
            Past dates cannot be reserved. Select ${escapeHtml(formatLongDate(minEligibleStr))} or later.
          </div>
        `;
      } else if (!meetsAdvanceRule) {
        reserveNoticeHtml = `
          <div class="alert alert--warning" style="margin-top:16px; margin-bottom:0;">
            <strong>7-Day Filing Rule:</strong> Earliest bookable date is <strong>${escapeHtml(formatLongDate(minEligibleStr))}</strong>.
          </div>
        `;
      } else {
        reserveNoticeHtml = `
          <div style="margin-top:18px;">
            <button type="button" id="cal-btn-reserve-date" class="btn btn-primary" style="width:100%;">
              Reserve ${escapeHtml(selectedDateStr)} <span class="btn-arrow" aria-hidden="true">&rarr;</span>
            </button>
          </div>
        `;
      }
    }

    targetEl.innerHTML = `
      <div class="calendar-workspace">
        <div class="card">
          <div class="calendar-header-controls">
            <h2 class="calendar-month-label">${MONTH_NAMES[viewMonth]} ${viewYear}</h2>
            <div class="calendar-nav-group">
              <button type="button" class="btn btn-outline btn-sm" id="cal-prev-month" aria-label="Previous Month">
                &larr; Prev
              </button>
              <button type="button" class="btn btn-outline btn-sm" id="cal-today-btn">
                Today
              </button>
              <button type="button" class="btn btn-outline btn-sm" id="cal-next-month" aria-label="Next Month">
                Next &rarr;
              </button>
            </div>
          </div>

          <div class="calendar-legend" style="margin-bottom:16px;" aria-label="Status Legend">
            <span class="legend-item"><span class="legend-swatch legend-swatch--available"></span> Available</span>
            <span class="legend-item"><span class="legend-swatch legend-swatch--booked"></span> Booked</span>
            <span class="legend-item"><span class="legend-swatch legend-swatch--pending"></span> Pending</span>
            <span class="legend-item"><span class="legend-swatch legend-swatch--selected"></span> Selected</span>
          </div>

          <div class="calendar-weekdays" aria-hidden="true">
            ${WEEKDAYS.map((w) => `<div class="calendar-weekday">${w}</div>`).join('')}
          </div>

          <div class="calendar-grid" role="grid" aria-label="${MONTH_NAMES[viewMonth]} ${viewYear} Availability Calendar">
            ${dayCells.join('')}
          </div>
        </div>

        <aside class="card" aria-label="Selected Date Schedule">
          <div style="font-size:12px; font-weight:700; color:var(--bulan-blue);">Selected Date</div>
          <h3 class="card-title" style="margin-top:4px; margin-bottom:12px;">${escapeHtml(formatLongDate(selectedDateStr))}</h3>
          ${slotsHtml}
          ${rejectedSectionHtml}
          ${reserveNoticeHtml}
        </aside>
      </div>
    `;

    targetEl.querySelector('#cal-prev-month')?.addEventListener('click', () => {
      if (viewMonth === 0) {
        viewMonth = 11;
        viewYear -= 1;
      } else {
        viewMonth -= 1;
      }
      render();
    });

    targetEl.querySelector('#cal-next-month')?.addEventListener('click', () => {
      if (viewMonth === 11) {
        viewMonth = 0;
        viewYear += 1;
      } else {
        viewMonth += 1;
      }
      render();
    });

    targetEl.querySelector('#cal-today-btn')?.addEventListener('click', () => {
      const [ty, tm] = todayStr.split('-').map(Number);
      viewYear = ty;
      viewMonth = tm - 1;
      selectedDateStr = todayStr;
      render();
    });

    targetEl.querySelectorAll('.calendar-day[data-date]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedDateStr = btn.getAttribute('data-date');
        render();
      });
    });

    targetEl.querySelector('#cal-btn-reserve-date')?.addEventListener('click', () => {
      if (onReserveDate) onReserveDate(selectedDateStr);
    });

    if (isAdminMode) {
      targetEl.querySelectorAll('.js-cal-inspect').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (onAdminInspect) onAdminInspect(btn.getAttribute('data-id'));
        });
      });
      targetEl.querySelectorAll('.js-cal-approve').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (onAdminDecision) onAdminDecision(btn.getAttribute('data-id'), RESERVATION_STATUS.APPROVED);
        });
      });
      targetEl.querySelectorAll('.js-cal-reject').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (onAdminDecision) onAdminDecision(btn.getAttribute('data-id'), RESERVATION_STATUS.REJECTED);
        });
      });
    }
  }

  if (showInitialSkeleton) {
    renderSkeleton();
    window.setTimeout(() => {
      if (document.contains(targetEl)) {
        render();
      }
    }, 220);
  } else {
    render();
  }
  return { refresh: render };
}
