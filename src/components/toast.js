/**
 * toast.js
 * Global notification toast controller.
 */

const toastRegion = document.getElementById('toast-region');

export function showToast(message, variant = 'info') {
  if (!toastRegion) return;
  const toast = document.createElement('div');
  toast.className = `toast ${
    variant === 'success' ? 'toast--success' : variant === 'error' ? 'toast--error' : ''
  }`;
  toast.textContent = message;
  toastRegion.appendChild(toast);

  window.setTimeout(() => {
    toast.remove();
  }, 4200);
}
