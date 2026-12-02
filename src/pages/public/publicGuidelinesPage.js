/**
 * publicGuidelinesPage.js
 * Guest Guidelines & Requirements page explaining booking policies and workflow.
 */

export function renderPublicGuidelinesPage(container, { navigate }) {
  container.innerHTML = `
    <div class="section-stack">
      <div class="page-header">
        <div>
          <h1 class="page-title">Guidelines &amp; Requirements</h1>
          <p class="page-subtitle">
            Booking rules for school events at the Bulan Community Multi-Purpose Hall.
          </p>
        </div>
        <div class="hero-cta-row">
          <button type="button" id="guide-btn-calendar" class="btn btn-outline">Availability</button>
          <button type="button" id="guide-btn-auth" class="btn btn-primary">
            Sign In <span class="btn-arrow" aria-hidden="true">&rarr;</span>
          </button>
        </div>
      </div>

      <div class="alert alert--warning" role="note">
        <div class="alert-title">Off-System Requirements</div>
        <div>
          Submit the signed <strong>Official Request Letter</strong> and settle any applicable fees directly at the Municipality of Bulan LGU Office. Online approval reserves the calendar slot only.
        </div>
      </div>

      <section class="guidelines-grid" aria-label="Core Rules">
        <article class="guideline-card">
          <div class="guideline-num">Rule 01</div>
          <h2 class="guideline-title">7-Day Advance Filing</h2>
          <p class="guideline-body">Submit requests at least 7 calendar days before your event date.</p>
        </article>

        <article class="guideline-card">
          <div class="guideline-num">Rule 02</div>
          <h2 class="guideline-title">Official Request Letter</h2>
          <p class="guideline-body">Deliver a Principal-signed request letter to the LGU Office after filing online.</p>
        </article>

        <article class="guideline-card">
          <div class="guideline-num">Rule 03</div>
          <h2 class="guideline-title">LGU Approval</h2>
          <p class="guideline-body">New requests start as PENDING until reviewed and approved by an LGU Admin.</p>
        </article>

        <article class="guideline-card">
          <div class="guideline-num">Rule 04</div>
          <h2 class="guideline-title">Municipal Fees</h2>
          <p class="guideline-body">Any applicable utility or venue fees are assessed and paid at the Treasurer's Office.</p>
        </article>
      </section>

      <section class="card" aria-label="Workflow">
        <h2 class="card-title">Reservation Workflow</h2>
        <div class="workflow-list">
          <div class="workflow-step">
            <div class="workflow-step-num">01</div>
            <div class="workflow-step-title">Sign In</div>
            <div class="workflow-step-desc">Access your school or coordinator account.</div>
          </div>
          <div class="workflow-step">
            <div class="workflow-step-num">02</div>
            <div class="workflow-step-title">Check Calendar</div>
            <div class="workflow-step-desc">Select an open date and non-overlapping slot.</div>
          </div>
          <div class="workflow-step">
            <div class="workflow-step-num">03</div>
            <div class="workflow-step-title">Submit Request</div>
            <div class="workflow-step-desc">Complete event, equipment, and contact details.</div>
          </div>
          <div class="workflow-step">
            <div class="workflow-step-num">04</div>
            <div class="workflow-step-title">School Endorsement</div>
            <div class="workflow-step-desc">School Coordinator reviews and endorses your request.</div>
          </div>
          <div class="workflow-step">
            <div class="workflow-step-num">05</div>
            <div class="workflow-step-title">LGU Approval</div>
            <div class="workflow-step-desc">Hall Manager evaluates and approves the booking.</div>
          </div>
          <div class="workflow-step">
            <div class="workflow-step-num">06</div>
            <div class="workflow-step-title">Submit Letter &amp; Fees</div>
            <div class="workflow-step-desc">Complete physical requirements at the LGU Office.</div>
          </div>
        </div>
      </section>
    </div>
  `;

  container.querySelector('#guide-btn-calendar')?.addEventListener('click', () => navigate('calendar'));
  container.querySelector('#guide-btn-auth')?.addEventListener('click', () => navigate('auth'));
}
