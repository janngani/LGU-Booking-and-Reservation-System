/**
 * facilityEditorModal.js
 * Shared modal dialog for editing Hall Facility Info & Equipment Inventory.
 */

import { getFacilitiesInfo, saveFacilitiesInfo } from '../services/facilityService.js';
import { escapeHtml } from '../utils/dom.js';

export function openFacilityEditorModal({ openModal, closeModal, showToast, onSaved = null }) {
  const currentInfo = getFacilitiesInfo();
  const itemsRows = currentInfo.items
    .map(
      (item, idx) => `
      <div class="summary-inset" style="margin-bottom:12px;">
        <div class="form-grid" style="gap:10px;">
          <div class="form-field">
            <label class="form-label" for="fac-name-${idx}">Facility / Equipment Name</label>
            <input type="text" id="fac-name-${idx}" class="form-control" value="${escapeHtml(item.name)}" />
          </div>
          <div class="form-field">
            <label class="form-label" for="fac-avail-${idx}">Availability Note</label>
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
    title: 'Edit Facility Details',
    bodyHtml: `
      <p style="font-size:13px; color:var(--text-secondary); margin-bottom:14px;">
        Update verified venue capacity, hours, and equipment details.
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
            capacityNote:
              modalRoot.querySelector('#edit-cap-note').value.trim() || currentInfo.capacityNote,
            operatingHours:
              modalRoot.querySelector('#edit-hours-note').value.trim() || currentInfo.operatingHours,
            items: updatedItems,
          });
          closeModal();
          showToast('Facility information saved.', 'success');
          if (typeof onSaved === 'function') onSaved();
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
}
