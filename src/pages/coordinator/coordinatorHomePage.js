/**
 * coordinatorHomePage.js
 * School Coordinator Overview: school KPIs, endorsement alert, and hall facilities.
 */

import { openFacilityEditorModal } from '../../components/facilityEditorModal.js';
import { HALL_IMAGE_PATH, RESERVATION_STATUS } from '../../config/constants.js';
import { getFacilitiesInfo } from '../../services/facilityService.js';
import { getReservations } from '../../services/reservationService.js';
import { escapeHtml } from '../../utils/dom.js';

export function renderCoordinatorHomePage(
  container,
  { currentUser, navigate, openModal, closeModal, showToast }
) {
  const facilities = getFacilitiesInfo();
  const schoolReservations = getReservations().filter(
    (r) => r.schoolName === currentUser.schoolName
  );

  const totalCount = schoolReservations.length;
  const awaitingEndorsementCount = schoolReservations.filter(
    (r) => r.status === RESERVATION_STATUS.PENDING && !r.coordinatorEndorsed
  ).length;
  const pendingLguCount = schoolReservations.filter(
    (r) => r.status === RESERVATION_STATUS.PENDING
  ).length;
  const approvedCount = schoolReservations.filter(
    (r) => r.status === RESERVATION_STATUS.APPROVED
  ).length;

  const facilityCardsHtml = facilities.items
    .map(
      (item) => `
      <article class="facility-item">
        <h3 class="facility-item-title">${escapeHtml(item.name)}</h3>
        <div class="facility-item-meta">${escapeHtml(item.availability)}</div>
        <p class="facility-item-desc">${escapeHtml(item.description)}</p>
      </article>
    `
    )
    .join('');

  container.innerHTML = `
    <div class="section-stack">
      <section class="hero-split" aria-label="Coordinator Overview">
        <div class="hero-content-card">
          <div>
            <div class="hero-kicker">Coordinator Portal · ${escapeHtml(currentUser.schoolName)}</div>
            <h1 class="hero-title">Welcome, ${escapeHtml(currentUser.fullName)}</h1>
            <p class="hero-desc">
              Review and endorse event requests from <strong>${escapeHtml(currentUser.schoolName)}</strong> before LGU evaluation.
            </p>
          </div>

          <div class="hero-cta-row">
            <button type="button" id="coord-home-endorse" class="btn btn-primary">
              Endorsement Queue (${awaitingEndorsementCount}) <span class="btn-arrow" aria-hidden="true">&rarr;</span>
            </button>
            <button type="button" id="coord-home-reserve" class="btn btn-success">
              New Request
            </button>
            <button type="button" id="coord-home-calendar" class="btn btn-outline">
              Availability
            </button>
          </div>
        </div>

        <div class="hero-media-card">
          <div class="hero-media-frame">
            <img
              src="${HALL_IMAGE_PATH}"
              alt="Bulan Community Multi-Purpose Hall"
              referrerPolicy="no-referrer"
              onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';"
            />
            <div style="display:none; flex-direction:column; align-items:center; justify-content:center; padding:28px; text-align:center; gap:10px; color:var(--bulan-blue-dark);">
              <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M3 21h18"></path>
                <path d="M5 21V7l7-4 7 4v14"></path>
                <path d="M9 21v-6h6v6"></path>
              </svg>
              <div style="font-family:var(--font-display); font-weight:700; font-size:15px;">
                ${escapeHtml(facilities.hallName)}
              </div>
            </div>
          </div>
          <div class="hero-media-caption">
            ${escapeHtml(facilities.hallName)} · ${escapeHtml(facilities.location)}
          </div>
        </div>
      </section>

      ${
        awaitingEndorsementCount > 0
          ? `
        <div class="alert alert--info" style="margin-bottom:0; display:flex; align-items:center; justify-content:space-between; gap:16px; flex-wrap:wrap;">
          <div>
            <div class="alert-title">${awaitingEndorsementCount} Request(s) Awaiting Endorsement</div>
            <div>Verify pending proposals from ${escapeHtml(currentUser.schoolName)}.</div>
          </div>
          <button type="button" id="coord-banner-endorse" class="btn btn-primary btn-sm">Review Queue</button>
        </div>
      `
          : ''
      }

      <section class="stats-grid stagger-children" aria-label="School Metrics">
        <div class="stat-card">
          <div class="stat-label">Total Requests</div>
          <div class="stat-value stat-value--blue">${totalCount}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Needs Endorsement</div>
          <div class="stat-value stat-value--pending">${awaitingEndorsementCount}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Pending LGU</div>
          <div class="stat-value stat-value--blue">${pendingLguCount}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Approved</div>
          <div class="stat-value stat-value--approved">${approvedCount}</div>
        </div>
      </section>

      <section aria-label="Facility Specifications">
        <div class="page-header" style="margin-bottom:14px;">
          <h2 class="card-title" style="font-size:19px;">Facilities &amp; Equipment</h2>
          <button type="button" id="coord-btn-edit-facilities" class="btn btn-outline btn-sm">
            Edit Facilities
          </button>
        </div>

        <div class="info-kv-grid" style="margin-bottom:18px;">
          <div class="info-kv-box">
            <div class="info-kv-label">Venue</div>
            <div class="info-kv-value">${escapeHtml(facilities.hallName)}</div>
          </div>
          <div class="info-kv-box">
            <div class="info-kv-label">Location</div>
            <div class="info-kv-value">${escapeHtml(facilities.location)}</div>
          </div>
          <div class="info-kv-box">
            <div class="info-kv-label">Capacity</div>
            <div class="info-kv-value" style="font-size:13px; color:var(--text-secondary);">
              ${escapeHtml(facilities.capacityNote)}
            </div>
          </div>
          <div class="info-kv-box">
            <div class="info-kv-label">Hours</div>
            <div class="info-kv-value" style="font-size:14px;">
              ${escapeHtml(facilities.operatingHours)}
            </div>
          </div>
        </div>

        <div class="facility-grid">
          ${facilityCardsHtml}
        </div>
      </section>
    </div>
  `;

  container.querySelector('#coord-home-endorse')?.addEventListener('click', () => navigate('coordinator-endorsements'));
  container.querySelector('#coord-banner-endorse')?.addEventListener('click', () => navigate('coordinator-endorsements'));
  container.querySelector('#coord-home-reserve')?.addEventListener('click', () => navigate('coordinator-reserve'));
  container.querySelector('#coord-home-calendar')?.addEventListener('click', () => navigate('coordinator-calendar'));

  container.querySelector('#coord-btn-edit-facilities')?.addEventListener('click', () => {
    openFacilityEditorModal({
      openModal,
      closeModal,
      showToast,
      onSaved: () =>
        renderCoordinatorHomePage(container, {
          currentUser,
          navigate,
          openModal,
          closeModal,
          showToast,
        }),
    });
  });
}
