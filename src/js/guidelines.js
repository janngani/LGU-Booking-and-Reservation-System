/**
 * guidelines.js
 * PAGE 7: GUIDELINES & REQUIREMENTS
 * Explains official reservation rules, outside-system document/fee handling,
 * and the complete reservation workflow.
 */

export function renderGuidelinesPage(container, { navigate }) {
  container.innerHTML = `
    <div class="section-stack">
      <div class="page-header">
        <div>
          <h1 class="page-title">Reservation Guidelines &amp; Requirements</h1>
          <p class="page-subtitle">
            Official rules governing school event reservation requests for the Bulan Community Multi-Purpose Hall, Municipality of Bulan, Sorsogon.
          </p>
        </div>
        <div class="hero-cta-row">
          <button type="button" id="guide-btn-calendar" class="btn btn-secondary">Check Availability</button>
          <button type="button" id="guide-btn-reserve" class="btn btn-primary">Submit a Reservation</button>
        </div>
      </div>

      <div class="alert alert--warning" role="note">
        <div class="alert-title">Important Notice on Official Request Letters &amp; Applicable Fees</div>
        <div>
          The submission of the physical <strong>Official Request Letter</strong> and the settlement of any <strong>Applicable Fees</strong> are handled <strong>outside this system</strong> at the Municipality of Bulan LGU Office.
          An <strong>APPROVED</strong> status in this online reservation portal reserves the requested schedule in the hall calendar, <strong>but does not replace</strong> the submission of the signed official request letter and settlement of applicable municipal fees.
        </div>
      </div>

      <section class="guidelines-grid" aria-label="Core Reservation Rules">
        <article class="guideline-card">
          <div class="guideline-num">Rule 01</div>
          <h2 class="guideline-title">One-Week Advance Filing</h2>
          <p class="guideline-body">
            All school reservation requests must be submitted in this system at least <strong>one week (7 calendar days)</strong> prior to the intended event date. Requests for past dates or dates less than 7 days away are automatically rejected by the reservation form.
          </p>
        </article>

        <article class="guideline-card">
          <div class="guideline-num">Rule 02</div>
          <h2 class="guideline-title">Official Request Letter (Outside System)</h2>
          <p class="guideline-body">
            An official written request letter signed by the School Head or Principal is required by the Local Government Unit. Please deliver the physical letter directly to the Municipality of Bulan office after submitting your online schedule request.
          </p>
        </article>

        <article class="guideline-card">
          <div class="guideline-num">Rule 03</div>
          <h2 class="guideline-title">LGU Approval Required</h2>
          <p class="guideline-body">
            Submitting an online request automatically assigns a <strong>PENDING</strong> status. A booking is not confirmed until the LGU Admin / Hall Manager reviews the request and updates its status to <strong>APPROVED</strong>.
          </p>
        </article>

        <article class="guideline-card">
          <div class="guideline-num">Rule 04</div>
          <h2 class="guideline-title">Possible Fees (Outside System)</h2>
          <p class="guideline-body">
            Usage, electricity, equipment, or maintenance fees may apply depending on the nature of the event and prevailing municipal ordinances. Fee assessment and payment are processed exclusively through the Municipal Treasurer's Office outside this web portal.
          </p>
        </article>
      </section>

      <section class="card" aria-label="Reservation Process Workflow">
        <h2 class="card-title">Step-by-Step Reservation Workflow</h2>
        <p style="font-size:14px; color:var(--text-secondary); margin-top:4px;">
          Follow this sequence from checking availability to completing LGU requirements.
        </p>

        <div class="workflow-list">
          <div class="workflow-step">
            <div class="workflow-step-num">Step 01</div>
            <div class="workflow-step-title">Register &amp; Log In</div>
            <div class="workflow-step-desc">Sign in with your school account so the system identifies your role and school.</div>
          </div>
          <div class="workflow-step">
            <div class="workflow-step-num">Step 02</div>
            <div class="workflow-step-title">Check Availability Calendar</div>
            <div class="workflow-step-desc">Inspect Green (Available), Red (Booked), and Yellow (Pending) dates and time slots.</div>
          </div>
          <div class="workflow-step">
            <div class="workflow-step-num">Step 03</div>
            <div class="workflow-step-title">Submit Reservation Form</div>
            <div class="workflow-step-desc">Enter complete event details. Non-overlapping slots on the same day are allowed.</div>
          </div>
          <div class="workflow-step">
            <div class="workflow-step-num">Step 04</div>
            <div class="workflow-step-title">LGU Admin Review</div>
            <div class="workflow-step-desc">The LGU Hall Manager reviews your PENDING request and approves or rejects it.</div>
          </div>
          <div class="workflow-step">
            <div class="workflow-step-num">Step 05</div>
            <div class="workflow-step-title">Track in My Reservations</div>
            <div class="workflow-step-desc">Monitor your updated status (Pending, Approved, or Rejected) in real time.</div>
          </div>
          <div class="workflow-step">
            <div class="workflow-step-num">Step 06</div>
            <div class="workflow-step-title">Complete Off-System Requirements</div>
            <div class="workflow-step-desc">For APPROVED bookings, submit the signed official request letter and settle applicable fees at the LGU office.</div>
          </div>
        </div>
      </section>
    </div>
  `;

  container.querySelector('#guide-btn-calendar')?.addEventListener('click', () => navigate('calendar'));
  container.querySelector('#guide-btn-reserve')?.addEventListener('click', () => navigate('reserve'));
}
