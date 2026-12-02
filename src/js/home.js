/**
 * home.js
 * PAGE 2: HOME / ABOUT THE HALL
 * Introduces the Bulan Community Multi-Purpose Hall, displays facility info
 * and editable sample equipment inventory, and links to Availability & Reservation.
 */

import {
  HALL_IMAGE_PATH,
  RESERVATION_STATUS,
  SEAL_IMAGE_PATH,
  USER_ROLES,
  escapeHtml,
  getFacilitiesInfo,
  getReservations,
  saveFacilitiesInfo,
} from './storage.js';

export function renderHomePage(container, { currentUser, navigate, openModal, closeModal, showToast }) {
  const facilities = getFacilitiesInfo();
  const reservations = getReservations();

  // Compute context-relevant summary counts for the logged-in user
  const relevantReservations =
    currentUser.role === USER_ROLES.ADMIN
      ? reservations
      : currentUser.role === USER_ROLES.COORDINATOR
      ? reservations.filter((r) => r.schoolName === currentUser.schoolName)
      : reservations.filter((r) => r.userId === currentUser.id);

  const pendingCount = relevantReservations.filter((r) => r.status === RESERVATION_STATUS.PENDING).length;
  const approvedCount = relevantReservations.filter((r) => r.status === RESERVATION_STATUS.APPROVED).length;

  const scopeLabel =
    currentUser.role === USER_ROLES.ADMIN
      ? 'All Municipal Hall Requests'
      : currentUser.role === USER_ROLES.COORDINATOR
      ? `${currentUser.schoolName} Requests`
      : 'Your Submitted Requests';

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
      <section class="hero-split" aria-label="Hall Introduction">
        <div class="hero-content-card">
          <div>
            <div class="hero-kicker">Municipality of Bulan · Province of Sorsogon</div>
            <h1 class="hero-title">Bulan Community Multi-Purpose Hall Student &amp; School Event Reservation System</h1>
            <p class="hero-desc">
              Welcome, <strong>${escapeHtml(currentUser.fullName)}</strong> (${escapeHtml(currentUser.role)}). This official LGU digital portal replaces walk-in and paper-based scheduling for public schools in Bulan, Sorsogon—making hall availability checking, reservation filing, and LGU approval tracking transparent and accessible.
            </p>
          </div>

          <div>
            <div style="font-size:13px; color:var(--text-secondary); margin-bottom:14px;">
              <strong>${escapeHtml(scopeLabel)}:</strong>
              <span class="tabular-nums">${relevantReservations.length} Total</span>
              <span aria-hidden="true"> · </span>
              <span class="tabular-nums">${pendingCount} Pending</span>
              <span aria-hidden="true"> · </span>
              <span class="tabular-nums">${approvedCount} Approved</span>
            </div>

            <div class="hero-cta-row">
              ${
                currentUser.role === USER_ROLES.ADMIN
                  ? `
                <button type="button" id="home-btn-admin" class="btn btn-primary">
                  Open Admin Dashboard
                </button>
                <button type="button" id="home-btn-availability" class="btn btn-secondary">
                  Check Availability
                </button>
              `
                  : `
                <button type="button" id="home-btn-availability" class="btn btn-primary">
                  Check Availability
                </button>
                <button type="button" id="home-btn-reserve" class="btn btn-success">
                  Submit a Reservation
                </button>
                <button type="button" id="home-btn-guidelines" class="btn btn-secondary">
                  Read Guidelines
                </button>
              `
              }
            </div>
          </div>
        </div>

        <div class="hero-media-card">
          <div class="hero-media-frame">
            <img
              src="${HALL_IMAGE_PATH}"
              alt="Representative view of a community multi-purpose hall facility"
              referrerPolicy="no-referrer"
              onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';"
            />
            <div style="display:none; flex-direction:column; align-items:center; justify-content:center; padding:24px; text-align:center; gap:12px;">
              <div class="seal-frame">
                <img src="${SEAL_IMAGE_PATH}" alt="Municipality of Bulan Seal" />
              </div>
              <div style="font-family:var(--font-display); font-weight:700; color:var(--bulan-blue-dark);">
                Bulan Community Multi-Purpose Hall
              </div>
            </div>
          </div>
          <div class="hero-media-caption">
            Representative facility photo for prototype demonstration · Official hall specifications are subject to LGU verification.
          </div>
        </div>
      </section>

      <section aria-label="Facility Information">
        <div class="page-header" style="margin-bottom:14px;">
          <div>
            <h2 class="card-title" style="font-size:20px;">Facility Information</h2>
            <p style="font-size:14px; color:var(--text-secondary); margin-top:4px;">
              General venue details for school programs, academic assemblies, and student events in Bulan, Sorsogon.
            </p>
          </div>
        </div>

        <div class="info-kv-grid">
          <div class="info-kv-box">
            <div class="info-kv-label">Facility Name</div>
            <div class="info-kv-value">${escapeHtml(facilities.hallName)}</div>
          </div>
          <div class="info-kv-box">
            <div class="info-kv-label">Location &amp; Management</div>
            <div class="info-kv-value">${escapeHtml(facilities.location)}</div>
          </div>
          <div class="info-kv-box">
            <div class="info-kv-label">Venue Capacity</div>
            <div class="info-kv-value" style="font-size:14px; font-weight:600; color:var(--text-secondary);">
              ${escapeHtml(facilities.capacityNote)}
            </div>
          </div>
          <div class="info-kv-box">
            <div class="info-kv-label">General Schedule Window</div>
            <div class="info-kv-value" style="font-size:14px; font-weight:600;">
              ${escapeHtml(facilities.operatingHours)}
            </div>
          </div>
        </div>
      </section>

      <section aria-label="Available Facilities and Equipment">
        <div class="card-header" style="margin-bottom:14px;">
          <div>
            <h2 class="card-title" style="font-size:20px;">Available Facilities &amp; Equipment</h2>
            <p style="font-size:14px; color:var(--text-secondary); margin-top:4px;">
              ${escapeHtml(facilities.lastUpdatedNote)} · Exact quantities and technical availability are confirmed during LGU processing.
            </p>
          </div>
          ${
            currentUser.role === USER_ROLES.ADMIN || currentUser.role === USER_ROLES.COORDINATOR
              ? `<button type="button" id="home-btn-edit-facilities" class="btn btn-outline btn-sm">Edit Sample Facility Info</button>`
              : ''
          }
        </div>

        <div class="facility-grid">
          ${facilityCardsHtml}
        </div>
      </section>

      <section class="card card--soft" aria-label="Community Purpose and SDG Alignment">
        <div class="form-grid" style="align-items:start;">
          <div>
            <h2 class="card-title">Why This Digital System Exists</h2>
            <p style="margin-top:8px; font-size:14px; color:var(--text-secondary); line-height:1.65;">
              Previously, reserving the Bulan Community Multi-Purpose Hall relied on walk-in inquiries, paper forms, and manual logbooks—often taking 2 to 5 working days and risking double bookings or misplaced requests. This portal gives public schools in Bulan, Sorsogon transparent calendar access and real-time status tracking.
            </p>
          </div>
          <div>
            <h2 class="card-title">SDG 11 · Target 11.7 Alignment</h2>
            <p style="margin-top:8px; font-size:14px; color:var(--text-secondary); line-height:1.65;">
              Aligned with <strong>Sustainable Cities and Communities (Target 11.7)</strong>, this system supports universal, fair, and transparent access to a shared municipal public space for all public schools.
            </p>
            <p style="margin-top:8px; font-size:12px; color:var(--text-muted);">
              Midterm Frontend Prototype · Sorsogon State University – Bulan Campus (BSIT 3-4).
            </p>
          </div>
        </div>
      </section>
    </div>
  `;

  container.querySelector('#home-btn-admin')?.addEventListener('click', () => navigate('admin'));
  container.querySelector('#home-btn-availability')?.addEventListener('click', () => navigate('calendar'));
  container.querySelector('#home-btn-reserve')?.addEventListener('click', () => navigate('reserve'));
  container.querySelector('#home-btn-guidelines')?.addEventListener('click', () => navigate('guidelines'));

  container.querySelector('#home-btn-edit-facilities')?.addEventListener('click', () => {
    const currentInfo = getFacilitiesInfo();
    const itemsRows = currentInfo.items
      .map(
        (item, idx) => `
        <div class="card card--soft" style="padding:14px; margin-bottom:12px;">
          <div class="form-grid" style="gap:10px;">
            <div class="form-field">
              <label class="form-label" for="fac-name-${idx}">Facility / Equipment Name</label>
              <input type="text" id="fac-name-${idx}" class="form-control" value="${escapeHtml(item.name)}" />
            </div>
            <div class="form-field">
              <label class="form-label" for="fac-avail-${idx}">Sample Availability Note</label>
              <input type="text" id="fac-avail-${idx}" class="form-control" value="${escapeHtml(item.availability)}" />
            </div>
            <div class="form-field form-field--full">
              <label class="form-label" for="fac-desc-${idx}">Description</label>
              <input type="text" id="fac-desc-${idx}" class="form-control" value="${escapeHtml(item.description)}" />
            </div>
          </div>
        </div>
      `
      )
      .join('');

    openModal({
      title: 'Edit Sample Facility Information',
      bodyHtml: `
        <p style="font-size:13px; color:var(--text-secondary); margin-bottom:14px;">
          Update the facility details stored in <code>Cloud Firestore</code>. Enter official verified capacity only once confirmed by the project group and LGU.
        </p>
        <div class="form-grid" style="margin-bottom:14px;">
          <div class="form-field form-field--full">
            <label class="form-label" for="edit-cap-note">Venue Capacity Note</label>
            <input type="text" id="edit-cap-note" class="form-control" value="${escapeHtml(currentInfo.capacityNote)}" />
          </div>
          <div class="form-field form-field--full">
            <label class="form-label" for="edit-hours-note">General Schedule Window</label>
            <input type="text" id="edit-hours-note" class="form-control" value="${escapeHtml(currentInfo.operatingHours)}" />
          </div>
        </div>
        ${itemsRows}
      `,
      footerHtml: `
        <button type="button" class="btn btn-outline" id="modal-cancel-fac">Cancel</button>
        <button type="button" class="btn btn-primary" id="modal-save-fac">Save Changes</button>
      `,
      onMount: (modalRoot) => {
        modalRoot.querySelector('#modal-cancel-fac')?.addEventListener('click', closeModal);
        modalRoot.querySelector('#modal-save-fac')?.addEventListener('click', async () => {
          const saveBtn = modalRoot.querySelector('#modal-save-fac');
          if (saveBtn) {
            saveBtn.disabled = true;
            saveBtn.textContent = 'Saving...';
          }
          const updatedItems = currentInfo.items.map((item, idx) => ({
            ...item,
            name: modalRoot.querySelector(`#fac-name-${idx}`).value.trim() || item.name,
            availability: modalRoot.querySelector(`#fac-avail-${idx}`).value.trim() || item.availability,
            description: modalRoot.querySelector(`#fac-desc-${idx}`).value.trim() || item.description,
          }));

          try {
            await saveFacilitiesInfo({
              ...currentInfo,
              capacityNote: modalRoot.querySelector('#edit-cap-note').value.trim() || currentInfo.capacityNote,
              operatingHours: modalRoot.querySelector('#edit-hours-note').value.trim() || currentInfo.operatingHours,
              items: updatedItems,
            });
            closeModal();
            showToast('Facility information saved to Firestore.', 'success');
            renderHomePage(container, { currentUser, navigate, openModal, closeModal, showToast });
          } catch (err) {
            if (saveBtn) {
              saveBtn.disabled = false;
              saveBtn.textContent = 'Save Changes';
            }
            showToast(err?.message || 'Failed to save facility info.', 'error');
          }
        });
      },
    });
  });
}
