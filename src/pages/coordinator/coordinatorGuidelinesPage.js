/**
 * coordinatorGuidelinesPage.js
 * Coordinator Guidelines & Protocol page.
 */

export function renderCoordinatorGuidelinesPage(container, { navigate }) {
  container.innerHTML = `
    <div class="section-stack">
      <div class="page-header">
        <div>
          <h1 class="page-title">Guidelines &amp; Protocol</h1>
          <p class="page-subtitle">
            School Coordinator responsibilities for hall bookings and endorsements.
          </p>
        </div>
        <div class="hero-cta-row">
          <button type="button" id="coord-guide-endorse" class="btn btn-outline">Endorsement Queue</button>
          <button type="button" id="coord-guide-reserve" class="btn btn-primary">
            New Request <span class="btn-arrow" aria-hidden="true">&rarr;</span>
          </button>
        </div>
      </div>

      <div class="alert alert--warning" role="note">
        <div class="alert-title">Off-System Requirements</div>
        <div>
          Online endorsement does not replace delivering the signed <strong>Official Request Letter</strong> and settling applicable fees at the LGU Office.
        </div>
      </div>

      <section class="guidelines-grid" aria-label="Coordinator Rules">
        <article class="guideline-card">
          <div class="guideline-num">Protocol 01</div>
          <h2 class="guideline-title">Verify Requests</h2>
          <p class="guideline-body">Review school proposals in the Endorsement Queue before LGU evaluation.</p>
        </article>

        <article class="guideline-card">
          <div class="guideline-num">Protocol 02</div>
          <h2 class="guideline-title">7-Day Filing Window</h2>
          <p class="guideline-body">Ensure school requests are submitted at least 7 calendar days ahead.</p>
        </article>

        <article class="guideline-card">
          <div class="guideline-num">Protocol 03</div>
          <h2 class="guideline-title">Signed Request Letter</h2>
          <p class="guideline-body">Prepare and deliver the signed physical letter to the LGU Office.</p>
        </article>

        <article class="guideline-card">
          <div class="guideline-num">Protocol 04</div>
          <h2 class="guideline-title">Fee Settlement</h2>
          <p class="guideline-body">Coordinate with the Municipal Treasurer's Office for applicable venue fees.</p>
        </article>
      </section>

      <section class="card" aria-label="Coordinator Workflow">
        <h2 class="card-title">Coordinator Workflow</h2>
        <div class="workflow-list">
          <div class="workflow-step">
            <div class="workflow-step-num">01</div>
            <div class="workflow-step-title">Monitor Queue</div>
            <div class="workflow-step-desc">Inspect pending requests from your school.</div>
          </div>
          <div class="workflow-step">
            <div class="workflow-step-num">02</div>
            <div class="workflow-step-title">Verify &amp; Endorse</div>
            <div class="workflow-step-desc">Endorse valid requests for LGU review.</div>
          </div>
          <div class="workflow-step">
            <div class="workflow-step-num">03</div>
            <div class="workflow-step-title">Track Decision</div>
            <div class="workflow-step-desc">Follow LGU approval updates in School Reservations.</div>
          </div>
          <div class="workflow-step">
            <div class="workflow-step-num">04</div>
            <div class="workflow-step-title">Submit Letter &amp; Fees</div>
            <div class="workflow-step-desc">Complete physical requirements at the LGU Office.</div>
          </div>
        </div>
      </section>
    </div>
  `;

  container.querySelector('#coord-guide-endorse')?.addEventListener('click', () => navigate('coordinator-endorsements'));
  container.querySelector('#coord-guide-reserve')?.addEventListener('click', () => navigate('coordinator-reserve'));
}
