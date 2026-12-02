/**
 * studentGuidelinesPage.js
 * Student Guidelines & Rules page.
 */

export function renderStudentGuidelinesPage(container, { navigate }) {
  container.innerHTML = `
    <div class="section-stack">
      <div class="page-header">
        <div>
          <h1 class="page-title">Guidelines &amp; Rules</h1>
          <p class="page-subtitle">
            Key rules for student and school organization hall bookings.
          </p>
        </div>
        <div class="hero-cta-row">
          <button type="button" id="stu-guide-calendar" class="btn btn-outline">Availability</button>
          <button type="button" id="stu-guide-reserve" class="btn btn-primary">
            New Reservation <span class="btn-arrow" aria-hidden="true">&rarr;</span>
          </button>
        </div>
      </div>

      <div class="alert alert--warning" role="note">
        <div class="alert-title">Off-System Requirements</div>
        <div>
          Deliver the signed <strong>Official Request Letter</strong> and settle applicable fees directly at the LGU Office. Portal approval reserves the calendar slot only.
        </div>
      </div>

      <section class="guidelines-grid" aria-label="Core Rules">
        <article class="guideline-card">
          <div class="guideline-num">Rule 01</div>
          <h2 class="guideline-title">7-Day Advance Filing</h2>
          <p class="guideline-body">Submit requests at least 7 calendar days prior to the event date.</p>
        </article>

        <article class="guideline-card">
          <div class="guideline-num">Rule 02</div>
          <h2 class="guideline-title">Official Request Letter</h2>
          <p class="guideline-body">Coordinate with your School Head to deliver the signed letter to the LGU Office.</p>
        </article>

        <article class="guideline-card">
          <div class="guideline-num">Rule 03</div>
          <h2 class="guideline-title">Coordinator &amp; LGU Review</h2>
          <p class="guideline-body">Requests start as PENDING, receive coordinator endorsement, and await LGU approval.</p>
        </article>

        <article class="guideline-card">
          <div class="guideline-num">Rule 04</div>
          <h2 class="guideline-title">Municipal Fees</h2>
          <p class="guideline-body">Any utility or venue fees are assessed and paid at the Municipal Treasurer's Office.</p>
        </article>
      </section>

      <section class="card" aria-label="Student Workflow">
        <h2 class="card-title">Reservation Steps</h2>
        <div class="workflow-list">
          <div class="workflow-step">
            <div class="workflow-step-num">01</div>
            <div class="workflow-step-title">Check Calendar</div>
            <div class="workflow-step-desc">Pick an available date and non-overlapping slot.</div>
          </div>
          <div class="workflow-step">
            <div class="workflow-step-num">02</div>
            <div class="workflow-step-title">Submit Form</div>
            <div class="workflow-step-desc">Fill in event details and equipment needs.</div>
          </div>
          <div class="workflow-step">
            <div class="workflow-step-num">03</div>
            <div class="workflow-step-title">Coordinator Endorsement</div>
            <div class="workflow-step-desc">Your school coordinator verifies the request.</div>
          </div>
          <div class="workflow-step">
            <div class="workflow-step-num">04</div>
            <div class="workflow-step-title">LGU Decision</div>
            <div class="workflow-step-desc">Track approval status in My Reservations.</div>
          </div>
          <div class="workflow-step">
            <div class="workflow-step-num">05</div>
            <div class="workflow-step-title">Submit Letter &amp; Fees</div>
            <div class="workflow-step-desc">Complete physical requirements at the LGU Office.</div>
          </div>
        </div>
      </section>
    </div>
  `;

  container.querySelector('#stu-guide-calendar')?.addEventListener('click', () => navigate('student-calendar'));
  container.querySelector('#stu-guide-reserve')?.addEventListener('click', () => navigate('student-reserve'));
}
