/**
 * studentReservePage.js
 * Student Reservation Submission page wrapping reservationFormWidget.
 */

import { mountReservationFormWidget } from '../../components/reservationFormWidget.js';

export function renderStudentReservePage(
  container,
  { currentUser, prefilledDate = null, navigate, showToast }
) {
  mountReservationFormWidget(container, {
    currentUser,
    prefilledDate,
    navigate,
    showToast,
    pageTitle: 'Submit Reservation',
    pageSubtitle: 'File a school event request at least 7 calendar days ahead.',
    calendarRoute: 'student-calendar',
    listRoute: 'student-reservations',
    listButtonLabel: 'My Reservations',
  });
}
