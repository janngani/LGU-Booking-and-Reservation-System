/**
 * coordinatorReservePage.js
 * Coordinator Reservation Request Form page wrapping reservationFormWidget.
 */

import { mountReservationFormWidget } from '../../components/reservationFormWidget.js';

export function renderCoordinatorReservePage(
  container,
  { currentUser, prefilledDate = null, navigate, showToast }
) {
  mountReservationFormWidget(container, {
    currentUser,
    prefilledDate,
    navigate,
    showToast,
    pageTitle: 'Submit School Request',
    pageSubtitle: 'File a hall booking request at least 7 calendar days ahead.',
    calendarRoute: 'coordinator-calendar',
    listRoute: 'coordinator-reservations',
    listButtonLabel: 'School Reservations',
  });
}
