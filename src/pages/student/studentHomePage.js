/**
 * studentHomePage.js
 * Student Portal Home: personal KPI summary, concise 3-step guide,
 * and Bulan Community Multi-Purpose Hall facility details.
 */

import { HALL_IMAGE_PATH, RESERVATION_STATUS } from '../../config/constants.js';
import { getFacilitiesInfo } from '../../services/facilityService.js';
import { getReservations } from '../../services/reservationService.js';
import { escapeHtml } from '../../utils/dom.js';

export function renderStudentHomePage(container, { currentUser, navigate }) {
  const facilities = getFacilitiesInfo();
  const myReservations = getReservations().filter((r) => r.userId === currentUser.id);

  const totalCount = myReservations.length;
  const pendingCount = myReservations.filter((r) => r.status === RESERVATION_STATUS.PENDING).length;
  const approvedCount = myReservations.filter((r) => r.status === RESERVATION_STATUS.APPROVED).length;
  const rejectedCount = myReservations.filter((r) => r.status === RESERVATION_STATUS.REJECTED).length;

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
      <section class="hero-split" aria-label="Student Portal Overview">
        <div class="hero-content-card">
          <div>
            <div class="hero-kicker">Student Portal · ${escapeHtml(currentUser.schoolName)}</div>
            <h1 class="hero-title">Welcome, ${escapeHtml(currentUser.fullName)}</h1>
            <p class="hero-desc">
              Check open hall dates, file event requests 7+ days ahead, and track approvals.
            </p>
          </div>

          <div class="hero-cta-row">
            <button type="button" id="stu-home-calendar" class="btn btn-primary">
              Availability <span class="btn-arrow" aria-hidden="true">&rarr;</span>
            </button>
            <button type="button" id="stu-home-reserve" class="btn btn-success">
              New Reservation
            </button>
            <button type="button" id="stu-home-list" class="btn btn-outline">
              My Reservations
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

      <section class="stats-grid stagger-children" aria-label="Reservation Summary">
        <div class="stat-card">
          <div class="stat-label">Submitted</div>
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

      <section class="card" aria-label="Quick Start">
        <div class="card-header" style="margin-bottom:8px;">
          <h2 class="card-title">How It Works</h2>
          <button type="button" id="stu-home-guidelines" class="btn btn-outline btn-sm">
            Guidelines <span class="btn-arrow" aria-hidden="true">&rarr;</span>
          </button>
        </div>

        <div class="workflow-list">
          <div class="workflow-step">
            <div class="workflow-step-num">01</div>
            <div class="workflow-step-title">Check Calendar</div>
            <div class="workflow-step-desc">Find open dates and non-overlapping slots.</div>
          </div>
          <div class="workflow-step">
            <div class="workflow-step-num">02</div>
            <div class="workflow-step-title">Submit 7+ Days Ahead</div>
            <div class="workflow-step-desc">Enter event details and equipment needs.</div>
          </div>
          <div class="workflow-step">
            <div class="workflow-step-num">03</div>
            <div class="workflow-step-title">Track &amp; Finalize</div>
            <div class="workflow-step-desc">Submit signed letter and fees at LGU Office upon approval.</div>
          </div>
        </div>
      </section>

      <section aria-label="Hall Specifications">
        <div class="info-kv-grid">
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
      </section>

      <section aria-label="Facilities and Equipment">
        <div class="card-header" style="margin-bottom:14px;">
          <h2 class="card-title" style="font-size:19px;">Facilities &amp; Equipment</h2>
        </div>

        <div class="facility-grid">
          ${facilityCardsHtml}
        </div>
      </section>
    </div>
  `;

  container.querySelector('#stu-home-calendar')?.addEventListener('click', () => navigate('student-calendar'));
  container.querySelector('#stu-home-reserve')?.addEventListener('click', () => navigate('student-reserve'));
  container.querySelector('#stu-home-list')?.addEventListener('click', () => navigate('student-reservations'));
  container.querySelector('#stu-home-guidelines')?.addEventListener('click', () => navigate('student-guidelines'));
}
