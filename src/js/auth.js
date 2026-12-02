/**
 * auth.js
 * PAGE 1: LOGIN / REGISTRATION (Firebase Auth + Firestore User Profiles)
 * Handles Google Sign-In (signInWithPopup), Email/Password login & registration,
 * post-sign-in school profile onboarding, 11-digit contact number validation,
 * password eye visibility toggles, and password combination & security progress indicator.
 */

import {
  BULAN_SCHOOLS,
  SEAL_IMAGE_PATH,
  USER_ROLES,
  completeLocalPasswordReset,
  escapeHtml,
  getFirebaseAuthUser,
  isBootstrappedAdminEmail,
  isPendingEmailVerification,
  isPendingProfileSetup,
  loginWithEmailPassword,
  loginWithGoogle,
  logoutUser,
  refreshVerificationAndProfile,
  registerWithEmailPassword,
  requestPasswordReset,
  resendVerificationEmail,
  resetDemoData,
  saveUserProfile,
} from './storage.js';

const EYE_OPEN_SVG = `
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
    <circle cx="12" cy="12" r="3"></circle>
  </svg>
`;

const EYE_CLOSED_SVG = `
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"></path>
    <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"></path>
    <line x1="1" y1="1" x2="23" y2="23"></line>
  </svg>
`;

const GOOGLE_ICON_SVG = `
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
    <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"/>
    <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"/>
    <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"/>
    <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"/>
  </svg>
`;

function evaluatePasswordStrength(password) {
  const rules = {
    len8: password.length >= 8,
    upper: /[A-Z]/.test(password),
    lower: /[a-z]/.test(password),
    number: /[0-9]/.test(password),
    special: /[^A-Za-z0-9]/.test(password),
  };

  const metCount = Object.values(rules).filter(Boolean).length;
  const percent = password.length === 0 ? 0 : Math.round((metCount / 5) * 100);

  let tier = 'weak';
  let label = 'Enter password';
  if (password.length > 0) {
    if (metCount <= 2) {
      tier = 'weak';
      label = 'Weak';
    } else if (metCount === 3) {
      tier = 'fair';
      label = 'Fair';
    } else if (metCount === 4) {
      tier = 'good';
      label = 'Good';
    } else {
      tier = 'strong';
      label = 'Strong';
    }
  }

  return { rules, metCount, percent, tier, label, isComplete: metCount === 5 };
}

export function renderAuthPage(container, { onLoginSuccess, navigate, showToast }) {
  let activeTab = 'login';
  let errorMessage = '';
  let successMessage = '';
  let fieldErrors = {};
  let isBusy = false;
  let forgotState = {
    step: 'request',
    email: '',
    demoCode: '',
  };

  function renderFieldError(key) {
    if (!fieldErrors[key]) return '';
    return `<span class="field-error" role="alert">${escapeHtml(fieldErrors[key])}</span>`;
  }

  function updatePasswordStrengthUI(password, prefix = 'reg') {
    const evaluation = evaluatePasswordStrength(password);
    const labelEl = container.querySelector(`#${prefix}-strength-label`);
    const barEl = container.querySelector(`#${prefix}-strength-bar`);

    if (labelEl) {
      labelEl.textContent =
        password.length > 0
          ? `${evaluation.label} (${evaluation.metCount}/5 · ${evaluation.percent}%)`
          : 'Enter password';
      labelEl.className = `password-strength-label password-strength-label--${evaluation.tier}`;
    }

    if (barEl) {
      barEl.style.width = `${evaluation.percent}%`;
      barEl.className = `password-progress-fill password-progress-fill--${evaluation.tier}`;
      barEl.setAttribute('aria-valuenow', String(evaluation.percent));
    }

    const ruleEntries = ['len8', 'upper', 'lower', 'number', 'special'];
    for (const key of ruleEntries) {
      const itemEl = container.querySelector(`#${prefix}-rule-${key}`);
      const markEl = itemEl?.querySelector('.password-rule-mark');
      if (itemEl) {
        const met = evaluation.rules[key];
        itemEl.classList.toggle('is-met', met);
        if (markEl) markEl.textContent = met ? '[OK]' : '[ ]';
      }
    }

    updateConfirmPasswordMatchUI(prefix);
  }

  function updateConfirmPasswordMatchUI(prefix = 'reg') {
    const passInputId = prefix === 'reset' ? '#reset-new-password' : '#reg-password';
    const confirmInputId = prefix === 'reset' ? '#reset-confirm-password' : '#reg-confirm-password';
    const passVal = container.querySelector(passInputId)?.value || '';
    const confirmVal = container.querySelector(confirmInputId)?.value || '';
    const matchEl = container.querySelector(`#${prefix}-confirm-match`);
    if (!matchEl) return;

    if (!confirmVal) {
      matchEl.textContent = '';
      matchEl.className = 'password-match-status';
      return;
    }

    if (passVal === confirmVal) {
      matchEl.textContent = 'Passwords match';
      matchEl.className = 'password-match-status password-match-status--ok';
    } else {
      matchEl.textContent = 'Passwords do not match';
      matchEl.className = 'password-match-status password-match-status--err';
    }
  }

  function renderAuthRightPanel() {
    const fbUser = getFirebaseAuthUser();

    if (isPendingEmailVerification() && fbUser) {
      return `
        <div class="section-stack" style="gap:18px;">
          <div>
            <h2 style="font-size:22px; margin-bottom:6px;">Verify Your Email Address</h2>
            <p style="font-size:14px; color:var(--text-secondary);">
              A verification link was sent to <strong>${escapeHtml(fbUser.email || '')}</strong>. Open the link in your inbox, then click Continue below.
            </p>
          </div>
          ${
            errorMessage
              ? `<div class="alert alert--error" role="alert"><div class="alert-title">Verification Pending</div><div>${escapeHtml(errorMessage)}</div></div>`
              : ''
          }
          ${
            successMessage
              ? `<div class="alert alert--success" role="status"><div class="alert-title">Sent</div><div>${escapeHtml(successMessage)}</div></div>`
              : ''
          }
          <div style="display:flex; flex-direction:column; gap:10px;">
            <button type="button" id="btn-check-verified" class="btn btn-primary" ${isBusy ? 'disabled' : ''}>
              ${isBusy ? 'Checking Status...' : "I've Verified My Email — Continue"}
            </button>
            <button type="button" id="btn-resend-verify" class="btn btn-outline" ${isBusy ? 'disabled' : ''}>
              Resend Verification Email
            </button>
            <button type="button" id="btn-auth-signout" class="btn btn-outline">
              Sign Out &amp; Switch Account
            </button>
          </div>
        </div>
      `;
    }

    if (isPendingProfileSetup() && fbUser) {
      const isAdminEmail = isBootstrappedAdminEmail(fbUser.email);
      const schoolOptions = BULAN_SCHOOLS.map(
        (s) => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`
      ).join('');

      return `
        <form id="complete-profile-form" novalidate>
          <h2 style="font-size:22px; margin-bottom:6px;">Complete Your Portal Profile</h2>
          <p style="font-size:14px; color:var(--text-secondary); margin-bottom:18px;">
            Signed in as <strong>${escapeHtml(fbUser.email || '')}</strong>. Confirm your school details and 11-digit contact number to save your profile in Cloud Firestore.
          </p>

          ${
            errorMessage
              ? `<div class="alert alert--error" role="alert"><div class="alert-title">Profile Validation Error</div><div>${escapeHtml(errorMessage)}</div></div>`
              : ''
          }

          <div class="form-grid">
            <div class="form-field form-field--full">
              <label class="form-label" for="prof-fullname">Full Name <span class="required-mark">*</span></label>
              <input
                type="text"
                id="prof-fullname"
                class="form-control ${fieldErrors.fullName ? 'is-invalid' : ''}"
                value="${escapeHtml(fbUser.displayName || '')}"
                placeholder="e.g., Ana Marie G. Mendoza"
                required
              />
              ${renderFieldError('fullName')}
            </div>

            <div class="form-field form-field--full">
              <label class="form-label" for="prof-contact">Contact Number (11 Digits) <span class="required-mark">*</span></label>
              <input
                type="tel"
                id="prof-contact"
                class="form-control tabular-nums ${fieldErrors.contactNumber ? 'is-invalid' : ''}"
                inputmode="numeric"
                maxlength="11"
                pattern="[0-9]{11}"
                placeholder="09XXXXXXXXX"
                required
              />
              <span class="field-hint tabular-nums" id="prof-contact-counter">0 / 11 digits (digits only)</span>
              ${renderFieldError('contactNumber')}
            </div>

            <div class="form-field">
              <label class="form-label" for="prof-school">School / Office Name <span class="required-mark">*</span></label>
              <select id="prof-school" class="form-control ${fieldErrors.schoolName ? 'is-invalid' : ''}" required>
                ${
                  isAdminEmail
                    ? `<option value="Municipality of Bulan LGU" selected>Municipality of Bulan LGU</option>`
                    : `<option value="">Select public school in Bulan</option>`
                }
                ${schoolOptions}
                <option value="__other__">Other Public School / Office (Specify below)</option>
              </select>
              ${renderFieldError('schoolName')}
            </div>

            <div class="form-field">
              <label class="form-label" for="prof-role">User Role <span class="required-mark">*</span></label>
              <select id="prof-role" class="form-control" required>
                ${
                  isAdminEmail
                    ? `<option value="${escapeHtml(USER_ROLES.ADMIN)}" selected>${escapeHtml(USER_ROLES.ADMIN)}</option>`
                    : ''
                }
                <option value="${escapeHtml(USER_ROLES.STUDENT)}">${escapeHtml(USER_ROLES.STUDENT)}</option>
                <option value="${escapeHtml(USER_ROLES.COORDINATOR)}">${escapeHtml(USER_ROLES.COORDINATOR)}</option>
              </select>
            </div>

            <div class="form-field form-field--full hidden" id="prof-custom-school-wrap">
              <label class="form-label" for="prof-custom-school">Specify School / Office Name <span class="required-mark">*</span></label>
              <input
                type="text"
                id="prof-custom-school"
                class="form-control ${fieldErrors.customSchool ? 'is-invalid' : ''}"
                placeholder="Enter complete school or office name"
              />
              ${renderFieldError('customSchool')}
            </div>

            <div class="form-field form-field--full" style="display:flex; flex-direction:column; gap:10px;">
              <button type="submit" class="btn btn-primary" style="width:100%;" ${isBusy ? 'disabled' : ''}>
                ${isBusy ? 'Saving Profile...' : 'Save Profile & Enter Portal'}
              </button>
              <button type="button" id="btn-auth-signout" class="btn btn-outline" style="width:100%;" ${isBusy ? 'disabled' : ''}>
                Use a Different Account
              </button>
            </div>
          </div>
        </form>
      `;
    }

    const schoolOptions = BULAN_SCHOOLS.map(
      (s) => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`
    ).join('');

    return `
      <div class="segmented-tabs" role="tablist" aria-label="Authentication Mode">
        <button
          type="button"
          role="tab"
          aria-selected="${activeTab === 'login'}"
          class="segmented-tab ${activeTab === 'login' ? 'is-active' : ''}"
          id="tab-login"
        >
          Log In
        </button>
        <button
          type="button"
          role="tab"
          aria-selected="${activeTab === 'register'}"
          class="segmented-tab ${activeTab === 'register' ? 'is-active' : ''}"
          id="tab-register"
        >
          Register Account
        </button>
      </div>

      ${
        errorMessage
          ? `<div class="alert alert--error" role="alert"><div class="alert-title">Authentication Notice</div><div>${escapeHtml(errorMessage)}</div></div>`
          : ''
      }
      ${
        successMessage
          ? `<div class="alert alert--success" role="status"><div class="alert-title">Success</div><div>${escapeHtml(successMessage)}</div></div>`
          : ''
      }

      <div style="margin-bottom:18px;">
        <button
          type="button"
          id="btn-google-signin"
          class="btn btn-outline"
          style="width:100%; gap:10px; background:#fff; border-color:var(--border-strong); color:var(--text-primary);"
          ${isBusy ? 'disabled' : ''}
        >
          ${GOOGLE_ICON_SVG}
          <span>${isBusy ? 'Connecting to Google...' : 'Continue with Google (Firebase Auth)'}</span>
        </button>
      </div>

      <div style="display:flex; align-items:center; gap:12px; margin-bottom:18px; color:var(--text-muted); font-size:12px; font-weight:600;">
        <span style="flex:1; height:1px; background:var(--border-hairline);"></span>
        <span>OR USE EMAIL &amp; PASSWORD</span>
        <span style="flex:1; height:1px; background:var(--border-hairline);"></span>
      </div>

      ${
        activeTab === 'login'
          ? `
        <form id="login-form" novalidate>
          <h2 style="font-size:20px; margin-bottom:6px;">Sign In with Email</h2>
          <p style="font-size:14px; color:var(--text-secondary); margin-bottom:16px;">
            Enter your registered school or LGU email address and password.
          </p>

          <div class="section-stack" style="gap:16px;">
            <div class="form-field">
              <label class="form-label" for="login-email">Email Address <span class="required-mark">*</span></label>
              <input
                type="email"
                id="login-email"
                name="email"
                class="form-control ${fieldErrors.loginEmail ? 'is-invalid' : ''}"
                aria-invalid="${Boolean(fieldErrors.loginEmail)}"
                placeholder="name@school.edu.ph"
                autocomplete="email"
                required
              />
              ${renderFieldError('loginEmail')}
            </div>

            <div class="form-field">
              <div class="form-label-row">
                <label class="form-label" for="login-password">Password <span class="required-mark">*</span></label>
                <button type="button" id="btn-forgot-password" class="auth-link-btn">
                  Forgot Password?
                </button>
              </div>
              <div class="password-input-wrap">
                <input
                  type="password"
                  id="login-password"
                  name="password"
                  class="form-control ${fieldErrors.loginPassword ? 'is-invalid' : ''}"
                  aria-invalid="${Boolean(fieldErrors.loginPassword)}"
                  placeholder="Enter your password"
                  autocomplete="current-password"
                  required
                />
                <button
                  type="button"
                  class="password-toggle-btn js-toggle-password"
                  data-target="login-password"
                  aria-label="Show password"
                  aria-pressed="false"
                >
                  ${EYE_OPEN_SVG}
                </button>
              </div>
              ${renderFieldError('loginPassword')}
            </div>

            <button type="submit" class="btn btn-primary" style="width:100%;" ${isBusy ? 'disabled' : ''}>
              ${isBusy ? 'Signing In...' : 'Log In'}
            </button>
          </div>
        </form>
      `
          : activeTab === 'forgot'
          ? `
        <div class="section-stack" style="gap:16px;">
          <div style="display:flex; align-items:center; justify-content:space-between; gap:12px;">
            <h2 style="font-size:20px; margin:0;">Forgot Password</h2>
            <button type="button" id="btn-back-to-login" class="auth-link-btn">
              &larr; Back to Log In
            </button>
          </div>

          ${
            forgotState.step === 'request'
              ? `
            <p style="font-size:14px; color:var(--text-secondary);">
              Enter your Google / Gmail or registered school email address. Firebase will send a password reset code/link to your Google inbox (or provide a Demo Mode verification code for local accounts).
            </p>
            <form id="forgot-request-form" novalidate>
              <div class="section-stack" style="gap:16px;">
                <div class="form-field">
                  <label class="form-label" for="forgot-email">Google / School Email Address <span class="required-mark">*</span></label>
                  <input
                    type="email"
                    id="forgot-email"
                    class="form-control ${fieldErrors.forgotEmail ? 'is-invalid' : ''}"
                    value="${escapeHtml(forgotState.email)}"
                    placeholder="name@gmail.com or name@school.edu.ph"
                    autocomplete="email"
                    required
                  />
                  ${renderFieldError('forgotEmail')}
                </div>

                <button type="submit" id="btn-send-reset" class="btn btn-primary" style="width:100%;" ${isBusy ? 'disabled' : ''}>
                  ${isBusy ? 'Sending Code...' : 'Send Reset Code to Google / Email'}
                </button>
              </div>
            </form>
          `
              : forgotState.step === 'firebase-sent'
              ? `
            <div class="alert alert--success" role="status">
              <div class="alert-title">Reset Link &amp; Code Dispatched</div>
              <div>
                A password reset email has been sent to <strong>${escapeHtml(forgotState.email)}</strong>. Open your Google / Gmail inbox (and Spam folder) and follow the link to choose a new password.
              </div>
            </div>
            <div style="display:flex; flex-direction:column; gap:10px;">
              <button type="button" id="btn-resend-reset" class="btn btn-outline" ${isBusy ? 'disabled' : ''}>
                ${isBusy ? 'Sending...' : 'Resend Reset Email'}
              </button>
              <button type="button" id="btn-back-to-login-done" class="btn btn-primary">
                Return to Log In
              </button>
            </div>
          `
              : `
            <div class="reset-code-banner" role="status">
              <div>
                <strong>Demo Mode Verification Code:</strong> Since <strong>${escapeHtml(forgotState.email)}</strong> is stored in local Demo Mode, enter this 6-digit recovery code below to reset your password:
              </div>
              <div class="reset-code-value">${escapeHtml(forgotState.demoCode)}</div>
            </div>

            <form id="forgot-demo-reset-form" novalidate>
              <div class="section-stack" style="gap:14px;">
                <div class="form-field">
                  <label class="form-label" for="reset-code">6-Digit Verification Code <span class="required-mark">*</span></label>
                  <input
                    type="text"
                    id="reset-code"
                    class="form-control tabular-nums ${fieldErrors.resetCode ? 'is-invalid' : ''}"
                    inputmode="numeric"
                    maxlength="6"
                    placeholder="Enter 6-digit code"
                    required
                  />
                  ${renderFieldError('resetCode')}
                </div>

                <div class="form-field">
                  <label class="form-label" for="reset-new-password">New Password <span class="required-mark">*</span></label>
                  <div class="password-input-wrap">
                    <input
                      type="password"
                      id="reset-new-password"
                      class="form-control ${fieldErrors.resetNewPassword ? 'is-invalid' : ''}"
                      placeholder="Use uppercase, lowercase, number & symbol"
                      autocomplete="new-password"
                      required
                    />
                    <button
                      type="button"
                      class="password-toggle-btn js-toggle-password"
                      data-target="reset-new-password"
                      aria-label="Show new password"
                      aria-pressed="false"
                    >
                      ${EYE_OPEN_SVG}
                    </button>
                  </div>
                  ${renderFieldError('resetNewPassword')}

                  <div class="password-strength-box" aria-live="polite">
                    <div class="password-strength-header">
                      <span>Password Strength</span>
                      <span id="reset-strength-label" class="password-strength-label password-strength-label--weak">Enter password</span>
                    </div>
                    <div class="password-progress-track">
                      <div
                        id="reset-strength-bar"
                        class="password-progress-fill password-progress-fill--weak"
                        role="progressbar"
                        aria-label="New password strength progress"
                        aria-valuemin="0"
                        aria-valuemax="100"
                        aria-valuenow="0"
                      ></div>
                    </div>
                    <ul class="password-checklist">
                      <li id="reset-rule-len8" class="password-rule"><span class="password-rule-mark">[ ]</span> 8+ characters</li>
                      <li id="reset-rule-upper" class="password-rule"><span class="password-rule-mark">[ ]</span> Uppercase (A-Z)</li>
                      <li id="reset-rule-lower" class="password-rule"><span class="password-rule-mark">[ ]</span> Lowercase (a-z)</li>
                      <li id="reset-rule-number" class="password-rule"><span class="password-rule-mark">[ ]</span> Number (0-9)</li>
                      <li id="reset-rule-special" class="password-rule"><span class="password-rule-mark">[ ]</span> Special symbol (!@#$)</li>
                    </ul>
                  </div>
                </div>

                <div class="form-field">
                  <label class="form-label" for="reset-confirm-password">Confirm New Password <span class="required-mark">*</span></label>
                  <div class="password-input-wrap">
                    <input
                      type="password"
                      id="reset-confirm-password"
                      class="form-control ${fieldErrors.resetConfirmPassword ? 'is-invalid' : ''}"
                      placeholder="Re-enter new password"
                      autocomplete="new-password"
                      required
                    />
                    <button
                      type="button"
                      class="password-toggle-btn js-toggle-password"
                      data-target="reset-confirm-password"
                      aria-label="Show confirm password"
                      aria-pressed="false"
                    >
                      ${EYE_OPEN_SVG}
                    </button>
                  </div>
                  <div id="reset-confirm-match" class="password-match-status" aria-live="polite"></div>
                  ${renderFieldError('resetConfirmPassword')}
                </div>

                <button type="submit" class="btn btn-primary" style="width:100%;" ${isBusy ? 'disabled' : ''}>
                  ${isBusy ? 'Updating Password...' : 'Verify Code & Update Password'}
                </button>
              </div>
            </form>
          `
          }
        </div>
      `
          : `
        <form id="register-form" novalidate>
          <h2 style="font-size:20px; margin-bottom:6px;">Create School Account</h2>
          <p style="font-size:14px; color:var(--text-secondary); margin-bottom:16px;">
            Register as a School Representative / Student or School Head / Coordinator.
          </p>

          <div class="form-grid">
            <div class="form-field form-field--full">
              <label class="form-label" for="reg-fullname">Full Name <span class="required-mark">*</span></label>
              <input
                type="text"
                id="reg-fullname"
                name="fullName"
                class="form-control ${fieldErrors.fullName ? 'is-invalid' : ''}"
                placeholder="e.g., Ana Marie G. Mendoza"
                required
              />
              ${renderFieldError('fullName')}
            </div>

            <div class="form-field">
              <label class="form-label" for="reg-email">Email Address <span class="required-mark">*</span></label>
              <input
                type="email"
                id="reg-email"
                name="email"
                class="form-control ${fieldErrors.email ? 'is-invalid' : ''}"
                placeholder="name@school.edu.ph"
                required
              />
              ${renderFieldError('email')}
            </div>

            <div class="form-field">
              <label class="form-label" for="reg-contact">Contact Number (11 Digits) <span class="required-mark">*</span></label>
              <input
                type="tel"
                id="reg-contact"
                name="contactNumber"
                class="form-control tabular-nums ${fieldErrors.contactNumber ? 'is-invalid' : ''}"
                inputmode="numeric"
                maxlength="11"
                pattern="[0-9]{11}"
                placeholder="09XXXXXXXXX"
                required
              />
              <span class="field-hint tabular-nums" id="reg-contact-counter">0 / 11 digits (digits only)</span>
              ${renderFieldError('contactNumber')}
            </div>

            <div class="form-field">
              <label class="form-label" for="reg-school">School Name <span class="required-mark">*</span></label>
              <select
                id="reg-school"
                name="schoolSelect"
                class="form-control ${fieldErrors.schoolName ? 'is-invalid' : ''}"
                required
              >
                <option value="">Select public school in Bulan</option>
                ${schoolOptions}
                <option value="__other__">Other Public School (Specify below)</option>
              </select>
              ${renderFieldError('schoolName')}
            </div>

            <div class="form-field">
              <label class="form-label" for="reg-role">User Role <span class="required-mark">*</span></label>
              <select id="reg-role" name="role" class="form-control" required>
                <option value="${escapeHtml(USER_ROLES.STUDENT)}">${escapeHtml(USER_ROLES.STUDENT)}</option>
                <option value="${escapeHtml(USER_ROLES.COORDINATOR)}">${escapeHtml(USER_ROLES.COORDINATOR)}</option>
              </select>
            </div>

            <div class="form-field form-field--full hidden" id="reg-custom-school-wrap">
              <label class="form-label" for="reg-custom-school">Specify Public School Name <span class="required-mark">*</span></label>
              <input
                type="text"
                id="reg-custom-school"
                name="customSchool"
                class="form-control ${fieldErrors.customSchool ? 'is-invalid' : ''}"
                placeholder="Enter complete school name"
              />
              ${renderFieldError('customSchool')}
            </div>

            <div class="form-field form-field--full">
              <label class="form-label" for="reg-password">Password <span class="required-mark">*</span></label>
              <div class="password-input-wrap">
                <input
                  type="password"
                  id="reg-password"
                  name="password"
                  class="form-control ${fieldErrors.password ? 'is-invalid' : ''}"
                  placeholder="Use uppercase, lowercase, number & symbol"
                  autocomplete="new-password"
                  required
                />
                <button
                  type="button"
                  class="password-toggle-btn js-toggle-password"
                  data-target="reg-password"
                  aria-label="Show password"
                  aria-pressed="false"
                >
                  ${EYE_OPEN_SVG}
                </button>
              </div>
              ${renderFieldError('password')}

              <div class="password-strength-box" aria-live="polite">
                <div class="password-strength-header">
                  <span>Password Strength</span>
                  <span id="reg-strength-label" class="password-strength-label password-strength-label--weak">Enter password</span>
                </div>
                <div class="password-progress-track">
                  <div
                    id="reg-strength-bar"
                    class="password-progress-fill password-progress-fill--weak"
                    role="progressbar"
                    aria-label="Password strength progress"
                    aria-valuemin="0"
                    aria-valuemax="100"
                    aria-valuenow="0"
                  ></div>
                </div>
                <ul class="password-checklist">
                  <li id="reg-rule-len8" class="password-rule"><span class="password-rule-mark">[ ]</span> 8+ characters</li>
                  <li id="reg-rule-upper" class="password-rule"><span class="password-rule-mark">[ ]</span> Uppercase (A-Z)</li>
                  <li id="reg-rule-lower" class="password-rule"><span class="password-rule-mark">[ ]</span> Lowercase (a-z)</li>
                  <li id="reg-rule-number" class="password-rule"><span class="password-rule-mark">[ ]</span> Number (0-9)</li>
                  <li id="reg-rule-special" class="password-rule"><span class="password-rule-mark">[ ]</span> Special symbol (!@#$)</li>
                </ul>
              </div>
            </div>

            <div class="form-field form-field--full">
              <label class="form-label" for="reg-confirm-password">Confirm Password <span class="required-mark">*</span></label>
              <div class="password-input-wrap">
                <input
                  type="password"
                  id="reg-confirm-password"
                  name="confirmPassword"
                  class="form-control ${fieldErrors.confirmPassword ? 'is-invalid' : ''}"
                  placeholder="Re-enter password"
                  autocomplete="new-password"
                  required
                />
                <button
                  type="button"
                  class="password-toggle-btn js-toggle-password"
                  data-target="reg-confirm-password"
                  aria-label="Show confirm password"
                  aria-pressed="false"
                >
                  ${EYE_OPEN_SVG}
                </button>
              </div>
              <div id="reg-confirm-match" class="password-match-status" aria-live="polite"></div>
              ${renderFieldError('confirmPassword')}
            </div>

            <div class="form-field form-field--full">
              <button type="submit" class="btn btn-primary" style="width:100%;" ${isBusy ? 'disabled' : ''}>
                ${isBusy ? 'Creating Account...' : 'Create Account'}
              </button>
            </div>
          </div>
        </form>
      `
      }
    `;
  }

  function render() {
    container.innerHTML = `
      <div class="auth-page page-enter">
        <header class="auth-header-bar">
          <div class="auth-header-lockup">
            <div class="seal-frame seal-frame--sm seal-frame--logo">
              <img src="${SEAL_IMAGE_PATH}" alt="Official Seal of the Municipality of Bulan, Sorsogon" />
            </div>
            <div>
              <div class="auth-header-title">Bulan Community Multi-Purpose Hall</div>
              <div class="auth-header-sub">Student &amp; School Event Reservation System · Municipality of Bulan, Sorsogon</div>
            </div>
          </div>
          ${
            navigate
              ? `<button type="button" id="auth-back-landing" class="btn btn-outline btn-sm" style="background:rgba(255,255,255,0.14); color:#fff; border-color:rgba(255,255,255,0.35);">Landing Page</button>`
              : ''
          }
        </header>

        <main class="auth-main">
          <section class="auth-info-panel" aria-label="Portal Overview and Firebase Authentication">
            <div>
              <div style="display:flex; align-items:center; gap:16px; margin-bottom:20px;">
                <div class="seal-frame seal-frame--lg seal-frame--logo">
                  <img src="${SEAL_IMAGE_PATH}" alt="Municipality of Bulan Official Seal" />
                </div>
                <div>
                  <div style="font-size:13px; font-weight:700; color:var(--bulan-yellow);">Official LGU Reservation Portal</div>
                  <h1>Bulan Community Multi-Purpose Hall Student &amp; School Event Reservation System</h1>
                </div>
              </div>
              <p class="auth-info-lead">
                Connected to Firebase Authentication and Cloud Firestore so public schools in Bulan, Sorsogon can check real-time hall availability, submit reservation requests, and track LGU approval across devices.
              </p>
            </div>

            <div class="auth-demo-box">
              <h3>Prototype Demonstration Accounts (Quick Test)</h3>
              <p class="auth-demo-note">
                Use Google Sign-In for live Cloud Firestore persistence, or click any demo account below to test all three system roles immediately.
              </p>
              <div class="demo-account-list">
                <div class="demo-account-row">
                  <div class="demo-account-info">
                    <div class="demo-account-role">LGU Admin / Hall Manager (Demo)</div>
                    <div class="demo-account-creds">admin@bulan.gov.ph / admin123</div>
                  </div>
                  <button type="button" class="btn btn-accent btn-sm js-demo-fill" data-email="admin@bulan.gov.ph" data-pass="admin123">
                    Use Admin
                  </button>
                </div>
                <div class="demo-account-row">
                  <div class="demo-account-info">
                    <div class="demo-account-role">School Representative / Student (Demo)</div>
                    <div class="demo-account-creds">maria.santos@bulan-nhs.edu.ph / student123</div>
                  </div>
                  <button type="button" class="btn btn-secondary btn-sm js-demo-fill" data-email="maria.santos@bulan-nhs.edu.ph" data-pass="student123">
                    Use Student
                  </button>
                </div>
                <div class="demo-account-row">
                  <div class="demo-account-info">
                    <div class="demo-account-role">School Head / Coordinator (Demo)</div>
                    <div class="demo-account-creds">elena.reyes@bulan-nhs.edu.ph / coord123</div>
                  </div>
                  <button type="button" class="btn btn-secondary btn-sm js-demo-fill" data-email="elena.reyes@bulan-nhs.edu.ph" data-pass="coord123">
                    Use Coordinator
                  </button>
                </div>
              </div>
              <div style="margin-top:12px; display:flex; justify-content:flex-end;">
                <button type="button" id="btn-reset-demo" class="btn btn-outline btn-sm" style="background:rgba(255,255,255,0.12); color:#fff; border-color:rgba(255,255,255,0.35);">
                  Restore Sample Demo Data
                </button>
              </div>
            </div>
          </section>

          <section class="auth-form-panel" aria-label="Account Authentication">
            ${renderAuthRightPanel()}
          </section>
        </main>
      </div>
    `;

    attachHandlers();
  }

  function attachHandlers() {
    container.querySelector('#auth-back-landing')?.addEventListener('click', () => {
      if (navigate) navigate('landing');
    });

    container.querySelector('#tab-login')?.addEventListener('click', () => {
      activeTab = 'login';
      errorMessage = '';
      successMessage = '';
      fieldErrors = {};
      render();
    });

    container.querySelector('#tab-register')?.addEventListener('click', () => {
      activeTab = 'register';
      errorMessage = '';
      successMessage = '';
      fieldErrors = {};
      render();
    });

    container.querySelector('#btn-forgot-password')?.addEventListener('click', () => {
      const prefillEmail = container.querySelector('#login-email')?.value.trim() || '';
      activeTab = 'forgot';
      forgotState = { step: 'request', email: prefillEmail, demoCode: '' };
      errorMessage = '';
      successMessage = '';
      fieldErrors = {};
      render();
    });

    const goBackToLogin = () => {
      activeTab = 'login';
      errorMessage = '';
      fieldErrors = {};
      render();
      if (forgotState.email && container.querySelector('#login-email')) {
        container.querySelector('#login-email').value = forgotState.email;
      }
    };

    container.querySelector('#btn-back-to-login')?.addEventListener('click', goBackToLogin);
    container.querySelector('#btn-back-to-login-done')?.addEventListener('click', goBackToLogin);

    container.querySelector('#btn-auth-signout')?.addEventListener('click', async () => {
      await logoutUser();
      errorMessage = '';
      successMessage = '';
      fieldErrors = {};
      render();
    });

    container.querySelector('#btn-check-verified')?.addEventListener('click', async () => {
      isBusy = true;
      errorMessage = '';
      render();
      const res = await refreshVerificationAndProfile();
      isBusy = false;
      if (!res.ok) {
        errorMessage = res.error;
        render();
        return;
      }
      if (res.user) {
        showToast(`Welcome, ${res.user.fullName}.`, 'success');
        onLoginSuccess(res.user);
      } else {
        render();
      }
    });

    container.querySelector('#btn-resend-verify')?.addEventListener('click', async () => {
      isBusy = true;
      render();
      const res = await resendVerificationEmail();
      isBusy = false;
      if (res.ok) {
        successMessage = 'Verification email sent! Please check your inbox and spam folder.';
      } else {
        errorMessage = res.error;
      }
      render();
    });

    container.querySelector('#btn-google-signin')?.addEventListener('click', async () => {
      isBusy = true;
      errorMessage = '';
      successMessage = '';
      fieldErrors = {};
      render();

      const res = await loginWithGoogle();
      isBusy = false;

      if (!res.ok) {
        errorMessage = res.error;
        render();
        return;
      }

      if (res.user) {
        showToast(`Welcome, ${res.user.fullName}.`, 'success');
        onLoginSuccess(res.user);
      } else {
        render();
      }
    });

    // Eye icon toggle for all password fields
    container.querySelectorAll('.js-toggle-password').forEach((btn) => {
      btn.addEventListener('click', () => {
        const targetId = btn.getAttribute('data-target');
        const input = container.querySelector(`#${targetId}`);
        if (!input) return;
        const isCurrentlyHidden = input.type === 'password';
        input.type = isCurrentlyHidden ? 'text' : 'password';
        btn.innerHTML = isCurrentlyHidden ? EYE_CLOSED_SVG : EYE_OPEN_SVG;
        btn.setAttribute('aria-pressed', String(isCurrentlyHidden));
        btn.setAttribute('aria-label', isCurrentlyHidden ? 'Hide password' : 'Show password');
      });
    });

    container.querySelectorAll('.js-demo-fill').forEach((btn) => {
      btn.addEventListener('click', () => {
        const email = btn.getAttribute('data-email') || '';
        const pass = btn.getAttribute('data-pass') || '';
        if (activeTab !== 'login') {
          activeTab = 'login';
          errorMessage = '';
          successMessage = '';
          fieldErrors = {};
          render();
        }
        const emailInput = container.querySelector('#login-email');
        const passInput = container.querySelector('#login-password');
        if (emailInput) emailInput.value = email;
        if (passInput) passInput.value = pass;
        emailInput?.focus();
      });
    });

    container.querySelector('#btn-reset-demo')?.addEventListener('click', () => {
      resetDemoData();
      errorMessage = '';
      fieldErrors = {};
      successMessage = 'Sample demonstration accounts and reservation records have been restored.';
      render();
      showToast('Sample demo data restored.', 'success');
    });

    // Complete Profile Form (after Google / verified Auth login)
    const completeProfileForm = container.querySelector('#complete-profile-form');
    if (completeProfileForm) {
      const schoolSelect = container.querySelector('#prof-school');
      const customWrap = container.querySelector('#prof-custom-school-wrap');
      const contactInput = container.querySelector('#prof-contact');
      const contactCounter = container.querySelector('#prof-contact-counter');

      contactInput?.addEventListener('input', () => {
        const digitsOnly = contactInput.value.replace(/\D/g, '').slice(0, 11);
        if (contactInput.value !== digitsOnly) {
          contactInput.value = digitsOnly;
        }
        if (contactCounter) {
          contactCounter.textContent = `${digitsOnly.length} / 11 digits (digits only)`;
        }
      });

      schoolSelect?.addEventListener('change', () => {
        if (schoolSelect.value === '__other__') {
          customWrap?.classList.remove('hidden');
        } else {
          customWrap?.classList.add('hidden');
        }
      });

      completeProfileForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const fullName = container.querySelector('#prof-fullname').value.trim();
        const contactNumber = container.querySelector('#prof-contact').value.replace(/\D/g, '').slice(0, 11);
        const schoolSel = container.querySelector('#prof-school').value;
        const customSchool = container.querySelector('#prof-custom-school').value.trim();
        const schoolName = schoolSel === '__other__' ? customSchool : schoolSel;
        const role = container.querySelector('#prof-role').value;

        const nextErrors = {};
        if (!fullName || fullName.length < 2) nextErrors.fullName = 'Full Name is required (min 2 chars).';
        if (!/^\d{11}$/.test(contactNumber)) {
          nextErrors.contactNumber = 'Contact Number must be exactly 11 digits (e.g., 09171234567).';
        }
        if (!schoolSel) {
          nextErrors.schoolName = 'Please select your school or office.';
        } else if (schoolSel === '__other__' && customSchool.length < 2) {
          nextErrors.customSchool = 'Please specify your school or office name.';
        }

        if (Object.keys(nextErrors).length > 0) {
          fieldErrors = nextErrors;
          errorMessage = 'Please complete the highlighted profile fields.';
          render();
          container.querySelector('#prof-fullname').value = fullName;
          container.querySelector('#prof-contact').value = contactNumber;
          const cnt = container.querySelector('#prof-contact-counter');
          if (cnt) cnt.textContent = `${contactNumber.length} / 11 digits (digits only)`;
          container.querySelector('#prof-school').value = schoolSel;
          container.querySelector('#prof-role').value = role;
          if (schoolSel === '__other__') {
            container.querySelector('#prof-custom-school-wrap')?.classList.remove('hidden');
            container.querySelector('#prof-custom-school').value = customSchool;
          }
          return;
        }

        isBusy = true;
        errorMessage = '';
        fieldErrors = {};
        render();

        try {
          const res = await saveUserProfile({ fullName, contactNumber, schoolName, role });
          isBusy = false;
          if (!res.ok) {
            errorMessage = res.error;
            render();
            return;
          }
          showToast(`Welcome, ${res.user.fullName}.`, 'success');
          onLoginSuccess(res.user);
        } catch (err) {
          isBusy = false;
          errorMessage = err?.message || 'Unable to save profile.';
          render();
        }
      });
    }

    const loginForm = container.querySelector('#login-form');
    if (loginForm) {
      loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = container.querySelector('#login-email').value.trim();
        const password = container.querySelector('#login-password').value;

        const nextErrors = {};
        if (!email) nextErrors.loginEmail = 'Email address is required.';
        if (!password) nextErrors.loginPassword = 'Password is required.';

        if (Object.keys(nextErrors).length > 0) {
          fieldErrors = nextErrors;
          errorMessage = 'Please enter both your email address and password.';
          render();
          if (container.querySelector('#login-email')) {
            container.querySelector('#login-email').value = email;
          }
          return;
        }

        isBusy = true;
        errorMessage = '';
        fieldErrors = {};
        render();

        const result = await loginWithEmailPassword(email, password);
        isBusy = false;

        if (!result.ok) {
          errorMessage = result.error;
          render();
          if (container.querySelector('#login-email')) {
            container.querySelector('#login-email').value = email;
          }
          return;
        }

        if (result.user) {
          showToast(`Welcome, ${result.user.fullName}.`, 'success');
          onLoginSuccess(result.user);
        } else {
          render();
        }
      });
    }

    const forgotRequestForm = container.querySelector('#forgot-request-form');
    if (forgotRequestForm) {
      forgotRequestForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = container.querySelector('#forgot-email')?.value.trim() || '';
        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          fieldErrors = { forgotEmail: 'Please enter a valid Google or school email address.' };
          errorMessage = 'Please enter a valid email address.';
          forgotState.email = email;
          render();
          return;
        }

        isBusy = true;
        errorMessage = '';
        successMessage = '';
        fieldErrors = {};
        forgotState.email = email;
        render();

        const res = await requestPasswordReset(email);
        isBusy = false;

        if (!res.ok) {
          errorMessage = res.error;
          render();
          return;
        }

        if (res.mode === 'demo-preset') {
          successMessage = `Demo account (${res.email}) uses the quick-test password shown in the Prototype Demonstration Accounts box on the left.`;
          render();
          return;
        }

        if (res.mode === 'demo-code') {
          forgotState = {
            step: 'demo-code',
            email: res.email,
            demoCode: res.demoCode,
          };
          showToast('6-digit Demo Mode verification code generated.', 'success');
          render();
          return;
        }

        forgotState = {
          step: 'firebase-sent',
          email: res.email,
          demoCode: '',
        };
        showToast('Password reset email sent to your Google / email inbox.', 'success');
        render();
      });
    }

    container.querySelector('#btn-resend-reset')?.addEventListener('click', async () => {
      if (!forgotState.email) return;
      isBusy = true;
      errorMessage = '';
      render();
      const res = await requestPasswordReset(forgotState.email);
      isBusy = false;
      if (res.ok) {
        successMessage = `Reset instructions re-sent to ${forgotState.email}.`;
        showToast('Reset email sent.', 'success');
      } else {
        errorMessage = res.error;
      }
      render();
    });

    const forgotDemoResetForm = container.querySelector('#forgot-demo-reset-form');
    if (forgotDemoResetForm) {
      const codeInput = container.querySelector('#reset-code');
      const newPassInput = container.querySelector('#reset-new-password');
      const confirmPassInput = container.querySelector('#reset-confirm-password');

      codeInput?.addEventListener('input', () => {
        codeInput.value = codeInput.value.replace(/\D/g, '').slice(0, 6);
      });

      newPassInput?.addEventListener('input', () => {
        updatePasswordStrengthUI(newPassInput.value, 'reset');
      });

      confirmPassInput?.addEventListener('input', () => {
        updateConfirmPasswordMatchUI('reset');
      });

      forgotDemoResetForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const code = codeInput?.value.replace(/\D/g, '').slice(0, 6) || '';
        const newPassword = newPassInput?.value || '';
        const confirmPassword = confirmPassInput?.value || '';

        const nextErrors = {};
        if (code.length !== 6) nextErrors.resetCode = 'Enter the 6-digit verification code.';
        const strength = evaluatePasswordStrength(newPassword);
        if (!newPassword) {
          nextErrors.resetNewPassword = 'New password is required.';
        } else if (!strength.isComplete) {
          nextErrors.resetNewPassword =
            'Password must include 8+ characters with uppercase, lowercase, number, and special symbol.';
        }
        if (!confirmPassword) {
          nextErrors.resetConfirmPassword = 'Please confirm your new password.';
        } else if (newPassword && newPassword !== confirmPassword) {
          nextErrors.resetConfirmPassword = 'Passwords do not match.';
        }

        if (Object.keys(nextErrors).length > 0) {
          fieldErrors = nextErrors;
          errorMessage = 'Please fix the highlighted fields.';
          render();
          if (container.querySelector('#reset-code')) container.querySelector('#reset-code').value = code;
          if (container.querySelector('#reset-new-password')) {
            container.querySelector('#reset-new-password').value = newPassword;
          }
          if (container.querySelector('#reset-confirm-password')) {
            container.querySelector('#reset-confirm-password').value = confirmPassword;
          }
          updatePasswordStrengthUI(newPassword, 'reset');
          return;
        }

        isBusy = true;
        errorMessage = '';
        fieldErrors = {};
        render();

        const res = await completeLocalPasswordReset({
          email: forgotState.email,
          code,
          newPassword,
        });
        isBusy = false;

        if (!res.ok) {
          errorMessage = res.error;
          render();
          if (container.querySelector('#reset-code')) container.querySelector('#reset-code').value = code;
          return;
        }

        activeTab = 'login';
        successMessage = `Password updated for ${forgotState.email}. You can now log in with your new password.`;
        showToast('Password updated successfully.', 'success');
        const savedEmail = forgotState.email;
        forgotState = { step: 'request', email: '', demoCode: '' };
        render();
        if (container.querySelector('#login-email')) {
          container.querySelector('#login-email').value = savedEmail;
        }
      });
    }

    const regForm = container.querySelector('#register-form');
    if (regForm) {
      const schoolSelect = container.querySelector('#reg-school');
      const customWrap = container.querySelector('#reg-custom-school-wrap');
      const contactInput = container.querySelector('#reg-contact');
      const contactCounter = container.querySelector('#reg-contact-counter');
      const regPasswordInput = container.querySelector('#reg-password');

      contactInput?.addEventListener('input', () => {
        const digitsOnly = contactInput.value.replace(/\D/g, '').slice(0, 11);
        if (contactInput.value !== digitsOnly) {
          contactInput.value = digitsOnly;
        }
        if (contactCounter) {
          contactCounter.textContent = `${digitsOnly.length} / 11 digits (digits only)`;
        }
      });

      const regConfirmInput = container.querySelector('#reg-confirm-password');

      regPasswordInput?.addEventListener('input', () => {
        updatePasswordStrengthUI(regPasswordInput.value);
      });

      regConfirmInput?.addEventListener('input', () => {
        updateConfirmPasswordMatchUI();
      });

      schoolSelect?.addEventListener('change', () => {
        if (schoolSelect.value === '__other__') {
          customWrap?.classList.remove('hidden');
        } else {
          customWrap?.classList.add('hidden');
        }
      });

      regForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const fullName = container.querySelector('#reg-fullname').value.trim();
        const email = container.querySelector('#reg-email').value.trim();
        const contactNumber = container.querySelector('#reg-contact').value.replace(/\D/g, '').slice(0, 11);
        const schoolSel = container.querySelector('#reg-school').value;
        const customSchool = container.querySelector('#reg-custom-school').value.trim();
        const schoolName = schoolSel === '__other__' ? customSchool : schoolSel;
        const role = container.querySelector('#reg-role').value;
        const password = container.querySelector('#reg-password').value;
        const confirmPassword = container.querySelector('#reg-confirm-password').value;

        const restoreRegSnapshot = () => {
          const elName = container.querySelector('#reg-fullname');
          if (!elName) return;
          elName.value = fullName;
          container.querySelector('#reg-email').value = email;
          container.querySelector('#reg-contact').value = contactNumber;
          const cnt = container.querySelector('#reg-contact-counter');
          if (cnt) cnt.textContent = `${contactNumber.length} / 11 digits (digits only)`;
          container.querySelector('#reg-school').value = schoolSel;
          container.querySelector('#reg-role').value = role;
          if (schoolSel === '__other__') {
            container.querySelector('#reg-custom-school-wrap')?.classList.remove('hidden');
            container.querySelector('#reg-custom-school').value = customSchool;
          }
          container.querySelector('#reg-password').value = password;
          container.querySelector('#reg-confirm-password').value = confirmPassword;
          updatePasswordStrengthUI(password);
        };

        const nextErrors = {};
        if (!fullName || fullName.length < 2) nextErrors.fullName = 'Full Name is required.';
        if (!email) {
          nextErrors.email = 'Email address is required.';
        } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          nextErrors.email = 'Please enter a valid email address.';
        }

        if (!contactNumber) {
          nextErrors.contactNumber = 'Contact Number is required.';
        } else if (!/^\d{11}$/.test(contactNumber)) {
          nextErrors.contactNumber = 'Contact Number must be exactly 11 digits (e.g., 09171234567).';
        }

        if (!schoolSel) {
          nextErrors.schoolName = 'Please select your school.';
        } else if (schoolSel === '__other__' && customSchool.length < 2) {
          nextErrors.customSchool = 'Please specify your school name.';
        }

        const strength = evaluatePasswordStrength(password);
        if (!password) {
          nextErrors.password = 'Password is required.';
        } else if (!strength.isComplete) {
          nextErrors.password =
            'Password must include 8+ characters with uppercase, lowercase, number, and special symbol.';
        }

        if (!confirmPassword) {
          nextErrors.confirmPassword = 'Please confirm your password.';
        } else if (password && password !== confirmPassword) {
          nextErrors.confirmPassword = 'Passwords do not match.';
        }

        if (Object.keys(nextErrors).length > 0) {
          fieldErrors = nextErrors;
          errorMessage = 'Please complete or fix the highlighted registration fields.';
          render();
          restoreRegSnapshot();
          return;
        }

        isBusy = true;
        errorMessage = '';
        fieldErrors = {};
        render();

        const res = await registerWithEmailPassword({
          fullName,
          email,
          password,
          schoolName,
          contactNumber,
          role,
        });

        isBusy = false;

        if (!res.ok) {
          errorMessage = res.error;
          render();
          restoreRegSnapshot();
          return;
        }

        if (res.user) {
          showToast(
            res.isDemoFallback
              ? 'Account created in local Demo Mode. Enable Email/Password in Firebase Console for cloud sync.'
              : 'Account created and signed in successfully.',
            'success'
          );
          onLoginSuccess(res.user);
        } else {
          render();
        }
      });
    }
  }

  render();
}
