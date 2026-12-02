/**
 * reservationDetailsModal.js
 * Shared accessible modal displaying complete reservation metadata,
 * endorsement state, and LGU Admin remarks.
 */

import { RESERVATION_STATUS } from '../config/constants.js';
import { formatDisplayDate, formatTime12h } from '../utils/date.js';
import { escapeHtml } from '../utils/dom.js';
import { getStatusBadgeHtml } from './statusBadge.js';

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
          <div class="alert-title">Next Step</div>
          <div>
            Submit your signed official request letter and settle applicable fees at the LGU Office.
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
