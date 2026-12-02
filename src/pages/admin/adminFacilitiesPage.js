/**
 * adminFacilitiesPage.js
 * LGU Admin Hall & Facilities Management page.
 */

import { openFacilityEditorModal } from '../../components/facilityEditorModal.js';
import { HALL_IMAGE_PATH } from '../../config/constants.js';
import { getFacilitiesInfo } from '../../services/facilityService.js';
import { escapeHtml } from '../../utils/dom.js';

export function renderAdminFacilitiesPage(
  container,
  { openModal, closeModal, showToast }
) {
  function render() {
    const facilities = getFacilitiesInfo();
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
        <div class="page-header">
          <div>
            <h1 class="page-title">Hall &amp; Facilities</h1>
            <p class="page-subtitle">
              Manage venue capacity notes, operating hours, and equipment availability.
            </p>
          </div>
          <button type="button" id="adm-fac-edit-btn" class="btn btn-primary">
            Edit Details
          </button>
        </div>

        <section class="hero-split" aria-label="Venue Profile">
          <div class="hero-content-card">
            <div>
              <div class="hero-kicker">Municipal Venue</div>
              <h2 class="hero-title" style="font-size:23px;">${escapeHtml(facilities.hallName)}</h2>
              <p class="hero-desc">${escapeHtml(facilities.location)}</p>
            </div>

            <div class="detail-list" style="margin-top:8px;">
              <div class="detail-label">Capacity</div>
              <div class="detail-value">${escapeHtml(facilities.capacityNote)}</div>

              <div class="detail-label">Hours</div>
              <div class="detail-value">${escapeHtml(facilities.operatingHours)}</div>

              <div class="detail-label">Status</div>
              <div class="detail-value">${escapeHtml(facilities.lastUpdatedNote)}</div>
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
              Changes sync immediately across all portals.
            </div>
          </div>
        </section>

        <section aria-label="Equipment Inventory">
          <div class="card-header" style="margin-bottom:14px;">
            <h2 class="card-title" style="font-size:19px;">Equipment &amp; Resources</h2>
          </div>
          <div class="facility-grid">
            ${facilityCardsHtml}
          </div>
        </section>
      </div>
    `;

    container.querySelector('#adm-fac-edit-btn')?.addEventListener('click', () => {
      openFacilityEditorModal({
        openModal,
        closeModal,
        showToast,
        onSaved: render,
      });
    });
  }

  render();
}
