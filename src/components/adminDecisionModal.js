/**
 * adminDecisionModal.js
 * Shared LGU Admin approval/rejection confirmation dialog with overlap conflict guard.
 */

import { RESERVATION_STATUS } from '../config/constants.js';
import {
  findConflictingReservations,
  getReservations,
  updateReservationStatus,
} from '../services/reservationService.js';
import { formatDisplayDate, formatTime12h } from '../utils/date.js';
import { escapeHtml } from '../utils/dom.js';

export function openAdminDecisionModal({
  reservationId,
  targetStatus,
  openModal,
  closeModal,
  showToast,
  onComplete = null,
}) {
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
        title: 'Approval Blocked · Schedule Conflict',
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
      ? `Approve Request · ${reservation.id}`
      : `Reject Request · ${reservation.id}`,
    bodyHtml: `
      <p style="margin-bottom:14px;">
        ${
          isApprove
            ? 'Approve this booking? The selected time window will be marked <strong>Booked</strong> on the calendar.'
            : 'Reject this request? The time slot will remain open for other schools.'
        }
      </p>

      <div class="summary-inset" style="margin-bottom:16px; font-size:14px;">
        <div><strong>School:</strong> ${escapeHtml(reservation.schoolName)}</div>
        <div style="margin-top:4px;"><strong>Event:</strong> ${escapeHtml(reservation.eventPurpose)}</div>
        <div style="margin-top:4px;" class="tabular-nums">
          <strong>Schedule:</strong> ${escapeHtml(formatDisplayDate(reservation.reservationDate))} · ${formatTime12h(reservation.startTime)} – ${formatTime12h(reservation.endTime)}
        </div>
        <div style="margin-top:4px;"><strong>Contact:</strong> ${escapeHtml(reservation.contactPerson)} (${escapeHtml(reservation.contactNumber)})</div>
      </div>

      <div class="form-field">
        <label class="form-label" for="admin-decision-remarks">Remarks (Optional)</label>
        <textarea
          id="admin-decision-remarks"
          class="form-control"
          placeholder="${
            isApprove
              ? 'e.g., Approved pending signed request letter.'
              : 'e.g., Reason for rejection or suggested alternative.'
          }"
        >${escapeHtml(reservation.adminRemarks || '')}</textarea>
      </div>
    `,
    footerHtml: `
      <button type="button" class="btn btn-outline" id="decision-cancel-btn">Cancel</button>
      <button type="button" class="btn ${isApprove ? 'btn-success' : 'btn-danger'}" id="decision-confirm-btn">
        ${isApprove ? 'Approve' : 'Reject'}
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
            `Reservation ${reservation.id} marked as ${targetStatus}.`,
            isApprove ? 'success' : 'info'
          );
          if (typeof onComplete === 'function') onComplete();
        } catch (err) {
          closeModal();
          showToast(err?.message || 'Failed to update reservation status.', 'error');
        }
      });
    },
  });
}
