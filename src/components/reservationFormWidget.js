/**
 * reservationFormWidget.js
 * Reusable reservation request submission form with 7-day advance filing,
 * field-level validation, same-day slot preview, and conflict detection.
 * Used by Student and Coordinator reservation pages with role-tailored routing.
 */

import {
  BULAN_SCHOOLS,
  EQUIPMENT_OPTIONS,
  RESERVATION_STATUS,
} from '../config/constants.js';
import {
  createReservation,
  findConflictingReservations,
  getReservations,
} from '../services/reservationService.js';
import {
  addDaysToDateStr,
  diffDaysBetween,
  formatDisplayDate,
  formatTime12h,
  getTodayDateStr,
  timeToMinutes,
} from '../utils/date.js';
import { escapeHtml } from '../utils/dom.js';

export function mountReservationFormWidget(
  container,
  {
    currentUser,
    prefilledDate = null,
    navigate,
    showToast,
    pageTitle = 'Submit Reservation',
    pageSubtitle = 'File at least 7 calendar days prior to your event.',
    calendarRoute = 'student-calendar',
    listRoute = 'student-reservations',
    listButtonLabel = 'My Reservations',
  }
) {
  const todayStr = getTodayDateStr();
  const minEligibleDate = addDaysToDateStr(todayStr, 7);
  const initialDate =
    prefilledDate && diffDaysBetween(todayStr, prefilledDate) >= 7 ? prefilledDate : minEligibleDate;

  let formError = '';
  let fieldErrors = {};
  let conflictList = [];
  let submittedReservation = null;
  let isSubmitting = false;

  function renderSchedulePreview(dateStr) {
    const previewEl = container.querySelector('#reserve-date-preview');
    if (!previewEl) return;

    if (!dateStr) {
      previewEl.innerHTML = `<p style="font-size:13px; color:var(--text-muted);">Select a date to view existing slots.</p>`;
      return;
    }

    const activeForDate = getReservations().filter(
      (r) =>
        r.reservationDate === dateStr &&
        (r.status === RESERVATION_STATUS.APPROVED || r.status === RESERVATION_STATUS.PENDING)
    );

    if (activeForDate.length === 0) {
      previewEl.innerHTML = `
        <div class="alert alert--success" style="margin-bottom:0;">
          <div class="alert-title">Open Schedule · ${escapeHtml(formatDisplayDate(dateStr))}</div>
          <div>No pending or approved bookings on this date.</div>
        </div>
      `;
      return;
    }

    previewEl.innerHTML = `
      <div class="alert alert--info" style="margin-bottom:0;">
        <div class="alert-title">Booked / Pending Slots on ${escapeHtml(formatDisplayDate(dateStr))}</div>
        <div style="margin-bottom:6px;">Choose a non-overlapping time window:</div>
        <ul style="margin:0; padding-left:18px; display:flex; flex-direction:column; gap:4px;">
          ${activeForDate
            .map(
              (r) => `
            <li class="tabular-nums">
              <strong>${formatTime12h(r.startTime)} – ${formatTime12h(r.endTime)}</strong>
              (${escapeHtml(r.status)}) — ${escapeHtml(r.schoolName)}
            </li>
          `
            )
            .join('')}
        </ul>
      </div>
    `;
  }

  function renderFieldError(key) {
    if (!fieldErrors[key]) return '';
    return `<span class="field-error" role="alert">${escapeHtml(fieldErrors[key])}</span>`;
  }

  function render() {
    if (submittedReservation) {
      container.innerHTML = `
        <div class="section-stack">
          <div class="page-header">
            <div>
              <h1 class="page-title">Request Submitted</h1>
              <p class="page-subtitle">Saved as PENDING for LGU review.</p>
            </div>
          </div>

          <div class="card">
            <div class="alert alert--success">
              <div class="alert-title">Recorded · <span class="mono-code">${escapeHtml(submittedReservation.id)}</span></div>
              <div>
                <strong>${escapeHtml(formatDisplayDate(submittedReservation.reservationDate))}</strong> ·
                ${formatTime12h(submittedReservation.startTime)} – ${formatTime12h(submittedReservation.endTime)}
              </div>
            </div>

            <div class="detail-list" style="margin-bottom:22px;">
              <div class="detail-label">Reservation ID</div>
              <div class="detail-value mono-code">${escapeHtml(submittedReservation.id)}</div>

              <div class="detail-label">Status</div>
              <div class="detail-value"><span class="status-badge status-badge--pending">PENDING</span></div>

              <div class="detail-label">School</div>
              <div class="detail-value">${escapeHtml(submittedReservation.schoolName)}</div>

              <div class="detail-label">Contact</div>
              <div class="detail-value">${escapeHtml(submittedReservation.contactPerson)} (${escapeHtml(submittedReservation.contactNumber)})</div>

              <div class="detail-label">Event</div>
              <div class="detail-value">${escapeHtml(submittedReservation.eventPurpose)}</div>

              <div class="detail-label">Attendees</div>
              <div class="detail-value tabular-nums">${Number(submittedReservation.estimatedAttendees)}</div>

              <div class="detail-label">Equipment</div>
              <div class="detail-value">${escapeHtml(submittedReservation.equipmentNeeded.join(', '))}</div>
            </div>

            <div class="alert alert--warning" style="margin-bottom:20px;">
              <div class="alert-title">Off-System Reminder</div>
              <div>
                Deliver your Principal-signed request letter and settle applicable fees at the LGU Office upon approval.
              </div>
            </div>

            <div class="hero-cta-row">
              <button type="button" id="res-success-my" class="btn btn-primary">${escapeHtml(listButtonLabel)}</button>
              <button type="button" id="res-success-cal" class="btn btn-outline">Calendar</button>
              <button type="button" id="res-success-another" class="btn btn-outline">New Request</button>
            </div>
          </div>
        </div>
      `;

      container.querySelector('#res-success-my')?.addEventListener('click', () => navigate(listRoute));
      container.querySelector('#res-success-cal')?.addEventListener('click', () => navigate(calendarRoute));
      container.querySelector('#res-success-another')?.addEventListener('click', () => {
        submittedReservation = null;
        formError = '';
        fieldErrors = {};
        conflictList = [];
        render();
      });
      return;
    }

    const schoolDatalist = BULAN_SCHOOLS.map((s) => `<option value="${escapeHtml(s)}"></option>`).join('');

    container.innerHTML = `
      <div class="section-stack">
        <div class="page-header">
          <div>
            <h1 class="page-title">${escapeHtml(pageTitle)}</h1>
            <p class="page-subtitle">${escapeHtml(pageSubtitle)}</p>
          </div>
        </div>

        <div class="card">
          ${
            formError
              ? `
            <div class="alert alert--error" role="alert">
              <div class="alert-title">Please Correct the Highlighted Fields</div>
              <div>${escapeHtml(formError)}</div>
            </div>
          `
              : ''
          }

          ${
            conflictList.length > 0
              ? `
            <div class="alert alert--warning" role="alert">
              <div class="alert-title">Schedule Time Conflict Detected</div>
              <div>Your selected time overlaps with the following active reservation(s):</div>
              <ul style="margin:6px 0 0; padding-left:18px;">
                ${conflictList
                  .map(
                    (c) => `
                  <li class="tabular-nums">
                    <span class="mono-code">${escapeHtml(c.id)}</span> ·
                    <strong>${formatTime12h(c.startTime)} – ${formatTime12h(c.endTime)}</strong>
                    (${escapeHtml(c.status)}) — ${escapeHtml(c.schoolName)}
                  </li>
                `
                  )
                  .join('')}
              </ul>
            </div>
          `
              : ''
          }

          <form id="reservation-request-form" novalidate>
            <div class="form-grid">
              <div class="form-field">
                <label class="form-label" for="res-school">School Name <span class="required-mark">*</span></label>
                <input
                  type="text"
                  id="res-school"
                  name="schoolName"
                  list="bulan-schools-datalist"
                  class="form-control ${fieldErrors.schoolName ? 'is-invalid' : ''}"
                  aria-invalid="${Boolean(fieldErrors.schoolName)}"
                  value="${escapeHtml(currentUser.schoolName || '')}"
                  required
                />
                <datalist id="bulan-schools-datalist">${schoolDatalist}</datalist>
                ${renderFieldError('schoolName')}
              </div>

              <div class="form-field">
                <label class="form-label" for="res-contact-person">Contact Person <span class="required-mark">*</span></label>
                <input
                  type="text"
                  id="res-contact-person"
                  name="contactPerson"
                  class="form-control ${fieldErrors.contactPerson ? 'is-invalid' : ''}"
                  aria-invalid="${Boolean(fieldErrors.contactPerson)}"
                  value="${escapeHtml(currentUser.fullName || '')}"
                  required
                />
                ${renderFieldError('contactPerson')}
              </div>

              <div class="form-field">
                <label class="form-label" for="res-contact-number">Contact Number <span class="required-mark">*</span></label>
                <input
                  type="tel"
                  id="res-contact-number"
                  name="contactNumber"
                  class="form-control ${fieldErrors.contactNumber ? 'is-invalid' : ''}"
                  aria-invalid="${Boolean(fieldErrors.contactNumber)}"
                  value="${escapeHtml(currentUser.contactNumber || '')}"
                  placeholder="09XXXXXXXXX"
                  required
                />
                ${renderFieldError('contactNumber')}
              </div>

              <div class="form-field">
                <label class="form-label" for="res-date">Event Date <span class="required-mark">*</span></label>
                <input
                  type="date"
                  id="res-date"
                  name="reservationDate"
                  class="form-control ${fieldErrors.reservationDate ? 'is-invalid' : ''}"
                  aria-invalid="${Boolean(fieldErrors.reservationDate)}"
                  min="${minEligibleDate}"
                  value="${escapeHtml(initialDate)}"
                  required
                />
                <span class="field-hint">Earliest eligible date: ${escapeHtml(formatDisplayDate(minEligibleDate))}</span>
                ${renderFieldError('reservationDate')}
              </div>

              <div class="form-field">
                <label class="form-label" for="res-start-time">Start Time <span class="required-mark">*</span></label>
                <input
                  type="time"
                  id="res-start-time"
                  name="startTime"
                  class="form-control ${fieldErrors.startTime ? 'is-invalid' : ''}"
                  aria-invalid="${Boolean(fieldErrors.startTime)}"
                  value="08:00"
                  required
                />
                ${renderFieldError('startTime')}
              </div>

              <div class="form-field">
                <label class="form-label" for="res-end-time">End Time <span class="required-mark">*</span></label>
                <input
                  type="time"
                  id="res-end-time"
                  name="endTime"
                  class="form-control ${fieldErrors.endTime ? 'is-invalid' : ''}"
                  aria-invalid="${Boolean(fieldErrors.endTime)}"
                  value="12:00"
                  required
                />
                ${renderFieldError('endTime')}
              </div>

              <div class="form-field form-field--full" id="reserve-date-preview"></div>

              <div class="form-field form-field--full">
                <label class="form-label" for="res-purpose">Event Purpose <span class="required-mark">*</span></label>
                <input
                  type="text"
                  id="res-purpose"
                  name="eventPurpose"
                  class="form-control ${fieldErrors.eventPurpose ? 'is-invalid' : ''}"
                  aria-invalid="${Boolean(fieldErrors.eventPurpose)}"
                  placeholder="e.g., Recognition Day, Student Seminar, Science Fair"
                  required
                />
                ${renderFieldError('eventPurpose')}
              </div>

              <div class="form-field">
                <label class="form-label" for="res-attendees">Estimated Attendees <span class="required-mark">*</span></label>
                <input
                  type="number"
                  id="res-attendees"
                  name="estimatedAttendees"
                  class="form-control ${fieldErrors.estimatedAttendees ? 'is-invalid' : ''}"
                  aria-invalid="${Boolean(fieldErrors.estimatedAttendees)}"
                  min="1"
                  step="1"
                  placeholder="e.g., 150"
                  required
                />
                ${renderFieldError('estimatedAttendees')}
              </div>

              <div class="form-field">
                <label class="form-label" for="res-other-equipment">Other Equipment (Optional)</label>
                <input
                  type="text"
                  id="res-other-equipment"
                  name="otherEquipment"
                  class="form-control"
                  placeholder="e.g., Projector screen, extension cords"
                />
              </div>

              <div class="form-field form-field--full">
                <span class="form-label">Equipment Needed <span class="required-mark">*</span></span>
                <div class="checkbox-grid ${fieldErrors.equipmentNeeded ? 'is-invalid' : ''}" role="group" aria-label="Equipment Needed">
                  ${EQUIPMENT_OPTIONS.map(
                    (eq, i) => `
                    <label class="checkbox-card" for="eq-${i}">
                      <input type="checkbox" id="eq-${i}" name="equipment" value="${escapeHtml(eq)}" />
                      <span>${escapeHtml(eq)}</span>
                    </label>
                  `
                  ).join('')}
                </div>
                ${renderFieldError('equipmentNeeded')}
              </div>
            </div>

            <div style="margin-top:24px; padding-top:18px; border-top:1px solid var(--border-hairline); display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap;">
              <span style="font-size:13px; color:var(--text-muted);">
                Requests start as <strong>PENDING</strong> until approved.
              </span>
              <div style="display:flex; gap:10px;">
                <button type="button" id="res-btn-cancel" class="btn btn-outline">Calendar</button>
                <button type="submit" class="btn btn-primary" ${isSubmitting ? 'disabled' : ''}>
                  ${isSubmitting ? 'Submitting...' : 'Submit Request'}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    `;

    const dateInput = container.querySelector('#res-date');
    renderSchedulePreview(dateInput?.value);

    dateInput?.addEventListener('change', () => {
      renderSchedulePreview(dateInput.value);
    });

    container.querySelector('#res-btn-cancel')?.addEventListener('click', () => navigate(calendarRoute));

    const form = container.querySelector('#reservation-request-form');
    form?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (isSubmitting) return;

      const schoolName = container.querySelector('#res-school').value.trim();
      const contactPerson = container.querySelector('#res-contact-person').value.trim();
      const contactNumber = container.querySelector('#res-contact-number').value.trim();
      const reservationDate = container.querySelector('#res-date').value;
      const startTime = container.querySelector('#res-start-time').value;
      const endTime = container.querySelector('#res-end-time').value;
      const eventPurpose = container.querySelector('#res-purpose').value.trim();
      const attendeesRaw = container.querySelector('#res-attendees').value.trim();
      const otherEq = container.querySelector('#res-other-equipment').value.trim();

      const checkedEquipment = Array.from(
        container.querySelectorAll('input[name="equipment"]:checked')
      ).map((cb) => cb.value);

      if (otherEq) {
        checkedEquipment.push(`Other: ${otherEq}`);
      }

      const snapshot = {
        schoolName,
        contactPerson,
        contactNumber,
        reservationDate,
        startTime,
        endTime,
        eventPurpose,
        attendeesRaw,
        otherEq,
        checkedEquipment: Array.from(
          container.querySelectorAll('input[name="equipment"]:checked')
        ).map((cb) => cb.value),
      };

      const restoreSnapshot = () => {
        container.querySelector('#res-school').value = snapshot.schoolName;
        container.querySelector('#res-contact-person').value = snapshot.contactPerson;
        container.querySelector('#res-contact-number').value = snapshot.contactNumber;
        container.querySelector('#res-date').value = snapshot.reservationDate;
        container.querySelector('#res-start-time').value = snapshot.startTime;
        container.querySelector('#res-end-time').value = snapshot.endTime;
        container.querySelector('#res-purpose').value = snapshot.eventPurpose;
        container.querySelector('#res-attendees').value = snapshot.attendeesRaw;
        container.querySelector('#res-other-equipment').value = snapshot.otherEq;
        container.querySelectorAll('input[name="equipment"]').forEach((cb) => {
          cb.checked = snapshot.checkedEquipment.includes(cb.value);
        });
        renderSchedulePreview(snapshot.reservationDate);
      };

      const nextErrors = {};

      if (!schoolName || schoolName.length < 2) {
        nextErrors.schoolName = 'School Name is required (min 2 chars).';
      }
      if (!contactPerson || contactPerson.length < 2) {
        nextErrors.contactPerson = 'Contact Person is required.';
      }
      const cleanedContact = contactNumber.replace(/[^0-9-]/g, '');
      if (!contactNumber) {
        nextErrors.contactNumber = 'Contact Number is required.';
      } else if (!/^[0-9-]{11,15}$/.test(cleanedContact)) {
        nextErrors.contactNumber = 'Contact Number must be 11 digits (e.g., 09171234567).';
      }
      if (!eventPurpose || eventPurpose.length < 3) {
        nextErrors.eventPurpose = 'Purpose of Reservation / Event is required (min 3 chars).';
      }

      if (!reservationDate) {
        nextErrors.reservationDate = 'Reservation Date is required.';
      } else if (reservationDate < todayStr) {
        nextErrors.reservationDate = 'Past dates cannot be reserved. Select a future date.';
      } else if (diffDaysBetween(todayStr, reservationDate) < 7) {
        nextErrors.reservationDate = `One-week advance filing required. Earliest eligible date is ${formatDisplayDate(minEligibleDate)}.`;
      }

      if (!startTime) {
        nextErrors.startTime = 'Start Time is required.';
      }
      if (!endTime) {
        nextErrors.endTime = 'End Time is required.';
      } else if (startTime && timeToMinutes(endTime) <= timeToMinutes(startTime)) {
        nextErrors.endTime = 'End Time must be later than Start Time.';
      }

      if (!attendeesRaw) {
        nextErrors.estimatedAttendees = 'Estimated Number of Attendees is required.';
      } else {
        const attendeesNum = Number(attendeesRaw);
        if (!Number.isInteger(attendeesNum) || attendeesNum <= 0) {
          nextErrors.estimatedAttendees = 'Estimated attendees must be a positive whole number.';
        }
      }

      if (checkedEquipment.length === 0) {
        nextErrors.equipmentNeeded =
          'Select at least one equipment item or specify Other Equipment.';
      }

      if (Object.keys(nextErrors).length > 0) {
        fieldErrors = nextErrors;
        formError = 'Please complete or fix the fields marked below before submitting.';
        conflictList = [];
        render();
        restoreSnapshot();
        return;
      }

      const conflicts = findConflictingReservations(reservationDate, startTime, endTime, {
        statuses: [RESERVATION_STATUS.PENDING, RESERVATION_STATUS.APPROVED],
      });

      if (conflicts.length > 0) {
        fieldErrors = {
          startTime: 'Requested time overlaps an existing booking.',
          endTime: 'Choose a non-overlapping end time or another date.',
        };
        formError =
          'Your requested time slot conflicts with an existing Pending or Approved reservation on the same date.';
        conflictList = conflicts;
        render();
        restoreSnapshot();
        return;
      }

      isSubmitting = true;
      render();
      restoreSnapshot();

      try {
        const result = await createReservation(
          {
            schoolName,
            contactPerson,
            contactNumber: cleanedContact,
            reservationDate,
            startTime,
            endTime,
            eventPurpose,
            estimatedAttendees: Number(attendeesRaw),
            equipmentNeeded: checkedEquipment,
          },
          currentUser
        );

        isSubmitting = false;

        if (!result.ok) {
          fieldErrors = {};
          formError = result.error;
          conflictList = result.conflicts || [];
          render();
          restoreSnapshot();
          return;
        }

        submittedReservation = result.reservation;
        formError = '';
        fieldErrors = {};
        conflictList = [];
        showToast(`Reservation ${result.reservation.id} submitted as PENDING.`, 'success');
        render();
      } catch (err) {
        isSubmitting = false;
        fieldErrors = {};
        formError = err?.message || 'Unable to submit reservation. Please verify your connection.';
        render();
        restoreSnapshot();
      }
    });
  }

  render();
}
