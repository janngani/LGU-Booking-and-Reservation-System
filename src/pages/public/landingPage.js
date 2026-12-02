/**
 * landingPage.js
 * Public Municipality of Bulan landing portal with streamlined copy,
 * logo-free header, live schedule metrics, amenities, policies, and role overview.
 */

import { HALL_IMAGE_PATH, RESERVATION_STATUS } from '../../config/constants.js';
import { getFacilitiesInfo } from '../../services/facilityService.js';
import { getReservations } from '../../services/reservationService.js';
import { escapeHtml } from '../../utils/dom.js';

export function renderLandingPage(container, { currentUser, navigate }) {
  const facilities = getFacilitiesInfo();
  const reservations = getReservations();

  const approvedCount = reservations.filter((r) => r.status === RESERVATION_STATUS.APPROVED).length;
  const pendingCount = reservations.filter((r) => r.status === RESERVATION_STATUS.PENDING).length;
  const isLoggedIn = Boolean(currentUser);

  const amenitiesHtml = facilities.items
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
    <div class="landing-page">
      <header class="landing-topbar">
        <a href="#landing" class="landing-brand" id="land-brand-link">Bulan Multi-Purpose Hall</a>

        <nav class="landing-nav" aria-label="Landing Navigation">
          <a href="#land-amenities" class="landing-nav-link js-scroll-link" data-target="land-amenities">Amenities</a>
          <a href="#land-policies" class="landing-nav-link js-scroll-link" data-target="land-policies">Policies</a>
          <button type="button" class="landing-nav-link js-land-nav" data-route="calendar">Availability</button>
          <button type="button" class="landing-nav-link js-land-nav" data-route="guidelines">Guidelines</button>
        </nav>

        <div class="landing-topbar-cta">
          <button
            type="button"
            class="btn btn-primary btn-sm js-land-nav"
            data-route="${isLoggedIn ? 'home' : 'auth'}"
          >
            ${isLoggedIn ? 'Open Portal' : 'Portal Login'}
            <span class="btn-arrow" aria-hidden="true">&rarr;</span>
          </button>
        </div>
      </header>

      <main class="landing-main">
        <section class="landing-hero" aria-label="Hall Reservation Overview">
          <div class="landing-hero-copy hero-copy-enter">
            <div>
              <div class="landing-kicker">Municipality of Bulan · Province of Sorsogon</div>
              <h1 class="landing-title">School Event &amp; Hall Reservation Portal</h1>
              <p class="landing-lead">
                Check real-time availability, file school event requests, and track LGU approval status in one portal.
              </p>
            </div>

            <div class="landing-hero-actions">
              <button type="button" class="btn btn-primary js-land-nav" data-route="calendar">
                Check Availability <span class="btn-arrow" aria-hidden="true">&rarr;</span>
              </button>
              ${
                isLoggedIn
                  ? `<button type="button" class="btn btn-outline js-land-nav" data-route="reserve">Submit Request</button>`
                  : `<button type="button" class="btn btn-outline js-land-nav" data-route="auth">Sign In / Register</button>`
              }
            </div>
          </div>

          <div class="landing-hero-media hero-media-enter">
            <div class="landing-media-card">
              <div class="hero-media-frame">
                <img
                  src="${HALL_IMAGE_PATH}"
                  alt="Bulan Community Multi-Purpose Hall"
                  referrerPolicy="no-referrer"
                  onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';"
                />
                <div style="display:none; flex-direction:column; align-items:center; justify-content:center; padding:32px; text-align:center; gap:10px; color:var(--bulan-blue-dark);">
                  <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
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
          </div>
        </section>

        <section class="landing-kpi-strip stagger-children landing-section-anim landing-delay-1" aria-label="Schedule Snapshot">
          <div class="stat-card">
            <div class="stat-label">Approved Bookings</div>
            <div class="stat-value stat-value--approved">${approvedCount}</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Pending Review</div>
            <div class="stat-value stat-value--pending">${pendingCount}</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Advance Filing</div>
            <div class="stat-value stat-value--blue">7 Days</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Same-Day Slots</div>
            <div class="stat-value" style="font-size:20px; padding-top:6px; color:var(--text-primary);">Non-Overlapping</div>
          </div>
        </section>

        <section id="land-amenities" class="landing-section landing-section-anim landing-delay-2" aria-label="Venue Amenities">
          <div class="landing-section-header">
            <div>
              <div class="hero-kicker">Venue Resources</div>
              <h2 class="landing-section-title">Facility &amp; Equipment</h2>
            </div>
            <p class="landing-section-desc">
              ${escapeHtml(facilities.lastUpdatedNote)} · ${escapeHtml(facilities.capacityNote)}
            </p>
          </div>

          <div class="info-kv-grid stagger-children">
            <div class="info-kv-box">
              <div class="info-kv-label">Managed By</div>
              <div class="info-kv-value">Municipality of Bulan</div>
            </div>
            <div class="info-kv-box">
              <div class="info-kv-label">Operating Hours</div>
              <div class="info-kv-value" style="font-size:14px;">${escapeHtml(facilities.operatingHours)}</div>
            </div>
            <div class="info-kv-box">
              <div class="info-kv-label">Eligible Users</div>
              <div class="info-kv-value" style="font-size:14px;">Bulan Public Schools</div>
            </div>
            <div class="info-kv-box">
              <div class="info-kv-label">Capacity</div>
              <div class="info-kv-value" style="font-size:13px; color:var(--text-secondary);">${escapeHtml(facilities.capacityNote)}</div>
            </div>
          </div>

          <div class="facility-grid stagger-children">
            ${amenitiesHtml}
          </div>
        </section>

        <section id="land-policies" class="landing-section landing-section-anim landing-delay-3" aria-label="Booking Policies">
          <div class="landing-section-header">
            <div>
              <div class="hero-kicker">Booking Rules</div>
              <h2 class="landing-section-title">Key Requirements</h2>
            </div>
            <button type="button" class="btn btn-outline btn-sm js-land-nav" data-route="guidelines">
              Full Guidelines <span class="btn-arrow" aria-hidden="true">&rarr;</span>
            </button>
          </div>

          <div class="landing-policy-grid stagger-children">
            <article class="landing-policy-card">
              <div class="guideline-num">01 · Advance Notice</div>
              <h3 class="guideline-title">7-Day Filing Window</h3>
              <p class="guideline-body">Submit requests at least 7 calendar days before the event date.</p>
            </article>

            <article class="landing-policy-card">
              <div class="guideline-num">02 · Slot Control</div>
              <h3 class="guideline-title">Conflict Prevention</h3>
              <p class="guideline-body">Overlapping times are blocked; separate slots on the same day are allowed.</p>
            </article>

            <article class="landing-policy-card">
              <div class="guideline-num">03 · Off-System Document</div>
              <h3 class="guideline-title">Signed Request Letter</h3>
              <p class="guideline-body">Submit a Principal-signed request letter directly to the LGU Office.</p>
            </article>

            <article class="landing-policy-card">
              <div class="guideline-num">04 · Confirmation</div>
              <h3 class="guideline-title">Approval &amp; Fees</h3>
              <p class="guideline-body">Requests require LGU approval. Applicable municipal fees are settled on-site.</p>
            </article>
          </div>
        </section>

        <section id="land-overview" class="landing-section landing-section-anim landing-delay-4" aria-label="Role Portals">
          <div class="landing-section-header">
            <div>
              <div class="hero-kicker">Role Workspaces</div>
              <h2 class="landing-section-title">Dedicated Portals by Role</h2>
            </div>
          </div>

          <div class="landing-bento-grid">
            <article class="landing-bento-card">
              <div class="guideline-num">Student Portal</div>
              <h3 class="guideline-title">Book &amp; Track Events</h3>
              <p class="guideline-body">View open dates, submit event requests, and monitor status updates.</p>
            </article>

            <article class="landing-bento-card">
              <div class="guideline-num">Coordinator Portal</div>
              <h3 class="guideline-title">Verify &amp; Endorse</h3>
              <p class="guideline-body">Review student requests from your school and endorse official events.</p>
            </article>

            <article class="landing-bento-card">
              <div class="guideline-num">LGU Admin Portal</div>
              <h3 class="guideline-title">Approve &amp; Manage</h3>
              <p class="guideline-body">Evaluate requests, oversee the master calendar, and update hall details.</p>
            </article>
          </div>
        </section>

        <section class="landing-cta-band landing-section-anim landing-delay-5" aria-label="Get Started">
          <div class="landing-cta-band-inner">
            <div>
              <h2 style="color:var(--bulan-white); font-size:21px;">Ready to Schedule a School Event?</h2>
              <p style="color:rgba(255,255,255,0.85); font-size:14px; margin-top:4px;">
                Check open hall dates or sign in to submit your reservation request.
              </p>
            </div>
            <div class="hero-cta-row">
              <button type="button" class="btn btn-accent js-land-nav" data-route="calendar">Check Availability</button>
              <button
                type="button"
                class="btn btn-outline js-land-nav"
                data-route="${isLoggedIn ? 'home' : 'auth'}"
                style="background:rgba(255,255,255,0.14); color:#fff; border-color:rgba(255,255,255,0.35);"
              >
                ${isLoggedIn ? 'Open Portal' : 'Sign In'}
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer class="portal-footer">
        <span>Bulan Community Multi-Purpose Hall · Municipality of Bulan, Sorsogon</span>
        <span>Official request letters &amp; fees are handled at the LGU Office.</span>
      </footer>
    </div>
  `;

  container.querySelectorAll('.js-land-nav').forEach((btn) => {
    btn.addEventListener('click', () => {
      const route = btn.getAttribute('data-route');
      if (route) navigate(route);
    });
  });

  container.querySelector('#land-brand-link')?.addEventListener('click', (e) => {
    e.preventDefault();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  container.querySelectorAll('.js-scroll-link').forEach((link) => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const targetId = link.getAttribute('data-target');
      document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth' });
    });
  });
}
