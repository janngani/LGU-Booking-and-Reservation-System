/**
 * landing.js
 * PUBLIC LANDING PAGE
 * Official Municipality of Bulan public entry portal featuring:
 * - Hero section with the official Municipality of Bulan PNG seal and clear CTAs
 * - Live schedule snapshot strip
 * - Dedicated Facility Amenities section
 * - Dedicated Reservation Policies section
 * - System Capabilities overview & Conversion CTA band
 * - Subtle CSS fade-in and slide-up entry animations across all main sections
 */

import {
  HALL_IMAGE_PATH,
  RESERVATION_STATUS,
  SEAL_IMAGE_PATH,
  escapeHtml,
  getFacilitiesInfo,
  getReservations,
} from './storage.js';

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
        <a href="#landing" class="landing-brand" id="land-brand-link">
          <span class="seal-frame seal-frame--sm seal-frame--logo">
            <img src="${SEAL_IMAGE_PATH}" alt="Official Seal of the Municipality of Bulan" />
          </span>
          <span class="landing-brand-name">Bulan Multi-Purpose Hall</span>
        </a>

        <nav class="landing-nav" aria-label="Landing Page Navigation">
          <a href="#land-amenities" class="landing-nav-link js-scroll-link" data-target="land-amenities">Amenities</a>
          <a href="#land-policies" class="landing-nav-link js-scroll-link" data-target="land-policies">Policies</a>
          <button type="button" class="landing-nav-link js-land-nav" data-route="calendar">Availability</button>
          ${
            isLoggedIn
              ? `<button type="button" class="landing-nav-link js-land-nav" data-route="home">Portal Home</button>`
              : `<button type="button" class="landing-nav-link js-land-nav" data-route="auth">Sign In</button>`
          }
        </nav>

        <div class="landing-topbar-cta">
          ${
            isLoggedIn
              ? `<button type="button" class="btn btn-accent btn-sm js-land-nav" data-route="reserve">Reserve Hall</button>`
              : `<button type="button" class="btn btn-accent btn-sm js-land-nav" data-route="auth">Portal Login</button>`
          }
        </div>
      </header>

      <main class="landing-main">
        <!-- Hero Section -->
        <section class="landing-hero" aria-label="Introduction and Official Municipal Seal">
          <div class="landing-hero-copy hero-copy-enter">
            <div class="landing-seal-lockup">
              <div class="seal-frame seal-frame--lg seal-frame--logo">
                <img src="${SEAL_IMAGE_PATH}" alt="Municipality of Bulan Official Logo" />
              </div>
              <div>
                <div class="landing-kicker">Municipality of Bulan · Province of Sorsogon</div>
                <div class="landing-sub-kicker">Official Public School Event Reservation Portal</div>
              </div>
            </div>

            <h1 class="landing-title">
              Bulan Community Multi-Purpose Hall Student &amp; School Event Reservation System
            </h1>

            <p class="landing-lead">
              Check real-time hall availability, submit school event reservation requests online, and monitor LGU approval status transparently—replacing walk-in inquiries, paper forms, and manual logbooks for public schools across Bulan, Sorsogon.
            </p>

            <div class="landing-hero-actions">
              <button type="button" class="btn btn-primary js-land-nav" data-route="calendar">
                Check Hall Availability
              </button>
              ${
                isLoggedIn
                  ? `<button type="button" class="btn btn-success js-land-nav" data-route="reserve">Submit a Reservation</button>`
                  : `<button type="button" class="btn btn-secondary js-land-nav" data-route="auth">Sign In / Register Account</button>`
              }
            </div>
          </div>

          <div class="landing-hero-media hero-media-enter">
            <div class="landing-media-card">
              <div class="hero-media-frame">
                <img
                  src="${HALL_IMAGE_PATH}"
                  alt="Bulan Community Multi-Purpose Hall representative view"
                  referrerPolicy="no-referrer"
                  onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';"
                />
                <div style="display:none; flex-direction:column; align-items:center; justify-content:center; padding:24px; text-align:center; gap:12px;">
                  <div class="seal-frame seal-frame--lg seal-frame--logo">
                    <img src="${SEAL_IMAGE_PATH}" alt="Municipality of Bulan Seal" />
                  </div>
                  <div style="font-family:var(--font-display); font-weight:700; color:var(--bulan-blue-dark);">
                    Bulan Community Multi-Purpose Hall
                  </div>
                </div>
              </div>
              <div class="hero-media-caption">
                ${escapeHtml(facilities.hallName)} · ${escapeHtml(facilities.location)} (Representative prototype photo)
              </div>
            </div>
          </div>
        </section>

        <!-- Full-Width Live Snapshot Row -->
        <section class="landing-kpi-strip stagger-children landing-section-anim landing-delay-1" aria-label="Live Schedule Snapshot">
          <div class="stat-card">
            <div class="stat-label">Approved Bookings</div>
            <div class="stat-value stat-value--approved">${approvedCount}</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Pending LGU Review</div>
            <div class="stat-value stat-value--pending">${pendingCount}</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Advance Filing Rule</div>
            <div class="stat-value stat-value--blue">7 Days</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Same-Day Scheduling</div>
            <div class="stat-value" style="font-size:20px; padding-top:6px; color:var(--bulan-blue-dark);">Non-Overlapping Slots Allowed</div>
          </div>
        </section>

        <!-- Dedicated Facility Amenities Section -->
        <section id="land-amenities" class="landing-section landing-section-anim landing-delay-2" aria-label="Facility Amenities and Equipment">
          <div class="landing-section-header">
            <div>
              <div class="hero-kicker">Venue Specifications &amp; Equipment</div>
              <h2 class="landing-section-title">Facility Amenities &amp; Available Resources</h2>
            </div>
            <p class="landing-section-desc">
              ${escapeHtml(facilities.lastUpdatedNote)} · ${escapeHtml(facilities.capacityNote)}
            </p>
          </div>

          <div class="info-kv-grid stagger-children">
            <div class="info-kv-box">
              <div class="info-kv-label">Managed By</div>
              <div class="info-kv-value">Municipality of Bulan LGU</div>
            </div>
            <div class="info-kv-box">
              <div class="info-kv-label">Schedule Window</div>
              <div class="info-kv-value" style="font-size:14px;">${escapeHtml(facilities.operatingHours)}</div>
            </div>
            <div class="info-kv-box">
              <div class="info-kv-label">Eligible Users</div>
              <div class="info-kv-value" style="font-size:14px;">Public Schools in Bulan, Sorsogon</div>
            </div>
            <div class="info-kv-box">
              <div class="info-kv-label">Venue Capacity</div>
              <div class="info-kv-value" style="font-size:13px; color:var(--text-secondary);">${escapeHtml(facilities.capacityNote)}</div>
            </div>
          </div>

          <div class="facility-grid stagger-children">
            ${amenitiesHtml}
          </div>
        </section>

        <!-- Dedicated Reservation Policies Section -->
        <section id="land-policies" class="landing-section landing-section-anim landing-delay-3" aria-label="Official Reservation Policies">
          <div class="landing-section-header">
            <div>
              <div class="hero-kicker">LGU Scheduling Rules</div>
              <h2 class="landing-section-title">Reservation Policies &amp; Filing Requirements</h2>
            </div>
            <button type="button" class="btn btn-outline btn-sm js-land-nav" data-route="guidelines">
              View Complete Guidelines
            </button>
          </div>

          <div class="landing-policy-grid stagger-children">
            <article class="landing-policy-card">
              <div class="guideline-num">Policy 01</div>
              <h3 class="guideline-title">One-Week Advance Filing</h3>
              <p class="guideline-body">
                Reservation requests must be submitted at least <strong>7 calendar days</strong> before the intended school event. Past dates and short-notice dates are automatically blocked.
              </p>
            </article>

            <article class="landing-policy-card">
              <div class="guideline-num">Policy 02</div>
              <h3 class="guideline-title">Overlap Conflict Prevention</h3>
              <p class="guideline-body">
                The system prevents double booking against active <strong>Pending</strong> and <strong>Approved</strong> time windows while permitting separate non-overlapping events on the same day.
              </p>
            </article>

            <article class="landing-policy-card">
              <div class="guideline-num">Policy 03</div>
              <h3 class="guideline-title">Official Request Letter (Outside System)</h3>
              <p class="guideline-body">
                A signed official request letter from the School Head or Principal is required and must be submitted directly to the Municipality of Bulan office.
              </p>
            </article>

            <article class="landing-policy-card">
              <div class="guideline-num">Policy 04</div>
              <h3 class="guideline-title">LGU Approval &amp; Applicable Fees</h3>
              <p class="guideline-body">
                Submitting online assigns a <strong>PENDING</strong> status. Booking confirmation requires LGU Admin approval, and any applicable municipal fees are settled outside the system.
              </p>
            </article>
          </div>

          <div class="alert alert--warning" style="margin-bottom:0;" role="note">
            <div class="alert-title">Important Notice</div>
            <div>
              An <strong>APPROVED</strong> status in this portal reserves your school's schedule on the municipal calendar, but does not replace physical submission of the official request letter and settlement of applicable fees at the LGU office.
            </div>
          </div>
        </section>

        <!-- Core Capabilities Section -->
        <section id="land-overview" class="landing-section landing-section-anim landing-delay-4" aria-label="System Capabilities">
          <div class="landing-section-header">
            <div>
              <div class="hero-kicker">Transparent Public Scheduling</div>
              <h2 class="landing-section-title">Designed for School Leaders, Coordinators, and LGU Staff</h2>
            </div>
          </div>

          <div class="landing-bento-grid">
            <article class="landing-bento-card landing-bento-card--wide">
              <div class="guideline-num">01. Real-Time Availability</div>
              <h3 class="guideline-title">Color-Coded Monthly Calendar</h3>
              <p class="guideline-body">
                Inspect open dates in <strong>Green (Available)</strong>, confirmed bookings in <strong>Red (Booked)</strong>, and awaiting requests in <strong>Yellow (Pending)</strong> before filing a school event request. Click any date to inspect exact booked time ranges.
              </p>
            </article>

            <article class="landing-bento-card">
              <div class="guideline-num">02. Role-Based Access</div>
              <h3 class="guideline-title">Three Dedicated Roles</h3>
              <p class="guideline-body">
                Supports School Representatives / Students, School Heads / Coordinators (with request endorsement), and the LGU Admin / Hall Manager.
              </p>
            </article>
          </div>
        </section>

        <!-- Conversion / CTA Section -->
        <section class="landing-cta-band landing-section-anim landing-delay-5" aria-label="Get Started">
          <div class="landing-cta-band-inner">
            <div style="display:flex; align-items:center; gap:16px;">
              <div class="seal-frame seal-frame--logo">
                <img src="${SEAL_IMAGE_PATH}" alt="Municipality of Bulan Seal" />
              </div>
              <div>
                <h2 style="color:var(--bulan-white); font-size:22px;">Ready to Schedule a School Event in Bulan?</h2>
                <p style="color:rgba(255,255,255,0.88); font-size:14px; margin-top:4px;">
                  View the live availability calendar or sign in with your Google or school account to file and track reservations.
                </p>
              </div>
            </div>
            <div class="hero-cta-row">
              <button type="button" class="btn btn-accent js-land-nav" data-route="calendar">Check Availability</button>
              <button type="button" class="btn btn-outline js-land-nav" data-route="${isLoggedIn ? 'home' : 'auth'}" style="background:rgba(255,255,255,0.14); color:#fff; border-color:rgba(255,255,255,0.35);">
                ${isLoggedIn ? 'Open Portal Home' : 'Log In / Register'}
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer class="portal-footer">
        <span>Bulan Community Multi-Purpose Hall Student &amp; School Event Reservation System · Municipality of Bulan, Sorsogon</span>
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
      const targetEl = document.getElementById(targetId);
      targetEl?.scrollIntoView({ behavior: 'smooth' });
    });
  });
}
