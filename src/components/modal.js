/**
 * modal.js
 * Global accessible modal dialog controller.
 */

const modalRoot = document.getElementById('modal-root');
const modalTitleEl = document.getElementById('modal-title');
const modalBodyEl = document.getElementById('modal-body');
const modalFooterEl = document.getElementById('modal-footer');
const modalCloseBtn = document.getElementById('modal-close-btn');

let initialized = false;

export function initModalController() {
  if (initialized) return;
  initialized = true;

  modalCloseBtn?.addEventListener('click', closeModal);
  modalRoot?.addEventListener('click', (e) => {
    if (e.target === modalRoot) {
      closeModal();
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modalRoot && !modalRoot.classList.contains('hidden')) {
      closeModal();
    }
  });
}

export function isModalOpen() {
  return Boolean(modalRoot && !modalRoot.classList.contains('hidden'));
}

export function closeModal() {
  if (!modalRoot) return;
  modalRoot.classList.add('hidden');
  modalBodyEl.innerHTML = '';
  modalFooterEl.innerHTML = '';
}

export function openModal({ title, bodyHtml, footerHtml = '', onMount = null }) {
  if (!modalRoot) return;
  modalTitleEl.textContent = title;
  modalBodyEl.innerHTML = bodyHtml;
  modalFooterEl.innerHTML = footerHtml;
  modalRoot.classList.remove('hidden');

  if (typeof onMount === 'function') {
    onMount(modalRoot);
  }
}
