/**
 * statusBadge.js
 * Semantic status badge markup helpers (always pairs color with explicit text label).
 */

import { RESERVATION_STATUS } from '../config/constants.js';

export function getStatusBadgeHtml(status) {
  if (status === RESERVATION_STATUS.APPROVED) {
    return `<span class="status-badge status-badge--approved">APPROVED</span>`;
  }
  if (status === RESERVATION_STATUS.REJECTED) {
    return `<span class="status-badge status-badge--rejected">REJECTED</span>`;
  }
  return `<span class="status-badge status-badge--pending">PENDING</span>`;
}
