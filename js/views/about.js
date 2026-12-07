/**
 * AOEWS About View
 * Purpose, scope table, disclaimer, traceability table
 */

import { t } from '../i18n.js';

export async function render(container, route) {
  container.innerHTML = `
    <div class="about-page">
      <!-- Hero -->
      <section class="about-hero">
        <div class="about-hero-icon" aria-hidden="true">
          <svg class="icon icon--xl" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="64" height="64">
            <path d="M3 3v18h18"></path>
            <path d="M19 9V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h6"></path>
            <line x1="12" y1="9" x2="12" y2="15"></line>
            <line x1="8" y1="13" x2="16" y2="13"></line>
          </svg>
        </div>
        <h1 class="about-title">${t('appName')}</h1>
        <p class="about-version">${t('version')} 1.0.0</p>
        <p class="about-tagline">${t('aboutTagline')}</p>
      </section>

      <!-- Purpose -->
      <section class="card" aria-labelledby="purpose-title">
        <header class="card-header">
          <h3 id="purpose-title" class="card-title">${t('purpose')}</h3>
        </header>
        <div class="card-body">
          <p>${t('aboutPurpose')}</p>
          <ul class="purpose-list">
            <li>${t('purpose1')}</li>
            <li>${t('purpose2')}</li>
            <li>${t('purpose3')}</li>
            <li>${t('purpose4')}</li>
          </ul>
        </div>
      </section>

      <!-- Scope -->
      <section class="card" aria-labelledby="scope-title">
        <header class="card-header">
          <h3 id="scope-title" class="card-title">${t('scope')}</h3>
        </header>
        <div class="card-body">
          <div class="table-responsive">
            <table class="scope-table">
              <thead>
                <tr>
                  <th>${t('feature')}</th>
                  <th>${t('inScope')}</th>
                  <th>${t('outOfScope')}</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>${t('taskManagement')}</td>
                  <td class="in-scope">✓ ${t('inScopeTaskManagement')}</td>
                  <td class="out-of-scope">✗ ${t('outOfScopeExternalTaskMgmt')}</td>
                </tr>
                <tr>
                  <td>${t('deadlineTracking')}</td>
                  <td class="in-scope">✓ ${t('inScopeDeadlineCollision')}</td>
                  <td class="out-of-scope">✗ ${t('outOfScopeDeadlineChange')}</td>
                </tr>
                <tr>
                  <td>${t('workloadAnalysis')}</td>
                  <td class="in-scope">✓ ${t('inScopeWorkloadCalculation')}</td>
                  <td class="out-of-scope">✗ ${t('outOfScopeAutoGrading')}</td>
                </tr>
                <tr>
                  <td>${t('recommendations')}</td>
                  <td class="in-scope">✓ ${t('inScopeStudyRecommendations')}</td>
                  <td class="out-of-scope">✗ ${t('outOfScopeAIPsychAssessment')}</td>
                </tr>
                <tr>
                  <td>${t('weeklyReflection')}</td>
                  <td class="in-scope">✓ ${t('inScopeWeeklyReflection')}</td>
                  <td class="out-of-scope">✗ ${t('outOfScopePsychConsultation')}</td>
                </tr>
                <tr>
                  <td>${t('history')}</td>
                  <td class="in-scope">✓ ${t('inScopeWorkloadHistory')}</td>
                  <td class="out-of-scope">✗ ${t('outOfScopeLMSIntegration')}</td>
                </tr>
                <tr>
                  <td>${t('mentalHealth')}</td>
                  <td class="in-scope">—</td>
                  <td class="out-of-scope">✗ ${t('outOfScopeMentalHealthDiagnosis')}</td>
                </tr>
                <tr>
                  <td>${t('grading')}</td>
                  <td class="in-scope">—</td>
                  <td class="out-of-scope">✗ ${t('outOfScopePsychPrediction')}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <!-- How It Works -->
      <section class="card" aria-labelledby="algorithm-title">
        <header class="card-header">
          <h3 id="algorithm-title" class="card-title">${t('howItWorks')}</h3>
        </header>
        <div class="card-body">
          <h4>${t('algorithmTitle')}</h4>
          <p>${t('algorithmDesc')}</p>
          
          <h4>${t('riskLevels')}</h4>
          <div class="risk-levels-grid">
            <div class="risk-level-card low">
              <div class="risk-level-header">
                <span class="risk-level-icon" aria-hidden="true">☀️</span>
                <h5>${t('riskLow')}</h5>
              </div>
              <ul>
                <li>${t('lowCriteria1')}</li>
                <li>${t('lowCriteria2')}</li>
              </ul>
            </div>
            <div class="risk-level-card moderate">
              <div class="risk-level-header">
                <span class="risk-level-icon" aria-hidden="true">⛅</span>
                <h5>${t('riskModerate')}</h5>
              </div>
              <ul>
                <li>${t('moderateCriteria1')}</li>
                <li>${t('moderateCriteria2')}</li>
              </ul>
            </div>
            <div class="risk-level-card high">
              <div class="risk-level-header">
                <span class="risk-level-icon" aria-hidden="true">⛈️</span>
                <h5>${t('riskHigh')}</h5>
              </div>
              <ul>
                <li>${t('highCriteria1')}</li>
                <li>${t('highCriteria2')}</li>
              </ul>
            </div>
          </div>

          <h4>${t('thresholds')}</h4>
          <p>${t('thresholdsDesc')}</p>
          <ul class="thresholds-list">
            <li>${t('threshold1')}</li>
            <li>${t('threshold2')}</li>
            <li>${t('threshold3')}</li>
            <li>${t('threshold4')}</li>
            <li>${t('threshold5')}</li>
          </ul>
        </div>
      </section>

      <!-- Disclaimer -->
      <section class="card disclaimer-card" aria-labelledby="disclaimer-title">
        <header class="card-header">
          <h3 id="disclaimer-title" class="card-title">
            <svg class="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <circle cx="12" cy="12" r="10"></circle>
              <line x1="12" y1="16" x2="12" y2="12"></line>
              <line x1="12" y1="8" x2="12.01" y2="8"></line>
            </svg>
            ${t('disclaimerTitle')}
          </h3>
        </header>
        <div class="card-body">
          <p class="disclaimer-text">${t('fullDisclaimer')}</p>
          <p class="disclaimer-text">${t('disclaimerNoDiagnosis')}</p>
          <p class="disclaimer-text">${t('disclaimerPlanningOnly')}</p>
        </div>
      </section>

      <!-- Traceability -->
      <section class="card" aria-labelledby="traceability-title">
        <header class="card-header">
          <h3 id="traceability-title" class="card-title">${t('traceability')}</h3>
        </header>
        <div class="card-body">
          <p>${t('traceabilityDesc')}</p>
          <div class="table-responsive">
            <table class="traceability-table">
              <thead>
                <tr>
                  <th>${t('requirement')}</th>
                  <th>${t('component')}</th>
                  <th>${t('test')}</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>REQ-01: Task CRUD</td>
                  <td>tasks.js, Task model, taskRepo</td>
                  <td>Manual: Add/edit/delete/complete tasks</td>
                </tr>
                <tr>
                  <td>REQ-02: Course CRUD</td>
                  <td>courses.js, Course model, courseRepo</td>
                  <td>Manual: Add/edit/delete courses with colors</td>
                </tr>
                <tr>
                  <td>REQ-03: Availability tracking</td>
                  <td>availability.js, Availability model, availabilityRepo</td>
                  <td>Manual: Set periods, weekly template</td>
                </tr>
                <tr>
                  <td>REQ-04: Workload analysis (150% = HIGH)</td>
                  <td>WorkloadAnalyzer.js, analyzeWorkload()</td>
                  <td>analyzer.test.html: Scenario A</td>
                </tr>
                <tr>
                  <td>REQ-05: Deadline collision (2 in 48h = MODERATE)</td>
                  <td>WorkloadAnalyzer.js, detectDeadlineCollision()</td>
                  <td>analyzer.test.html: Scenario B</td>
                </tr>
                <tr>
                  <td>REQ-06: Low risk (40% ratio = LOW)</td>
                  <td>WorkloadAnalyzer.js, determineRiskLevel()</td>
                  <td>analyzer.test.html: Scenario C</td>
                </tr>
                <tr>
                  <td>REQ-07: Boundary (100% = MODERATE)</td>
                  <td>WorkloadAnalyzer.js, determineRiskLevel()</td>
                  <td>analyzer.test.html: Scenario D</td>
                </tr>
                <tr>
                  <td>REQ-08: No availability = HIGH</td>
                  <td>WorkloadAnalyzer.js, analyzeWorkload()</td>
                  <td>analyzer.test.html: Scenario E</td>
                </tr>
                <tr>
                  <td>REQ-09: Recommendations engine</td>
                  <td>RecommendationEngine.js, getRecommendations()</td>
                  <td>Manual: Check each risk level output</td>
                </tr>
                <tr>
                  <td>REQ-10: localStorage persistence</td>
                  <td>storage.js, store.js (repository pattern)</td>
                  <td>Manual: Refresh page, data persists</td>
                </tr>
                <tr>
                  <td>REQ-11: Hash-based SPA routing</td>
                  <td>router.js, navigate()</td>
                  <td>Manual: Browser back/forward, deep links</td>
                </tr>
                <tr>
                  <td>REQ-12: Authentication (SHA-256 + salt)</td>
                  <td>auth.js, register/login/logout</td>
                  <td>Manual: Register, login, session persist</td>
                </tr>
                <tr>
                  <td>REQ-13: Dark mode</td>
                  <td>tokens.css, ui.js theme toggle</td>
                  <td>Manual: Toggle, persists, system pref</td>
                </tr>
                <tr>
                  <td>REQ-14: Responsive (360px-1440px)</td>
                  <td>base.css, components.css, pages.css</td>
                  <td>Manual: Resize browser, dev tools</td>
                </tr>
                <tr>
                  <td>REQ-15: WCAG 2.1 AA</td>
                  <td>All views, base.css focus styles</td>
                  <td>Manual: Keyboard nav, screen reader, contrast</td>
                </tr>
                <tr>
                  <td>REQ-16: Print styles (Analysis)</td>
                  <td>print.css, analysis.js</td>
                  <td>Manual: Ctrl+P on Analysis page</td>
                </tr>
                <tr>
                  <td>REQ-17: No mental health terms</td>
                  <td>i18n.js (ID/EN), all views</td>
                  <td>Manual: Code review, grep check</td>
                </tr>
                <tr>
                  <td>REQ-18: Academic Forecast metaphor</td>
                  <td>tokens.css (weather colors), charts.js</td>
                  <td>Manual: Visual inspection</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <!-- Tech Stack -->
      <section class="card" aria-labelledby="tech-title">
        <header class="card-header">
          <h3 id="tech-title" class="card-title">${t('techStack')}</h3>
        </header>
        <div class="card-body">
          <div class="tech-grid">
            <div class="tech-item">
              <h4>${t('frontend')}</h4>
              <ul>
                <li>HTML5 / CSS3 / ES Modules</li>
                <li>Vanilla JS (no framework)</li>
                <li>CSS Custom Properties (tokens)</li>
                <li>SVG Charts (custom)</li>
              </ul>
            </div>
            <div class="tech-item">
              <h4>${t('architecture')}</h4>
              <ul>
                <li>Repository Pattern</li>
                <li>Hash-based SPA Router</li>
                <li>Service Layer (Analyzer, Recommendations)</li>
                <li>Model Validation</li>
              </ul>
            </div>
            <div class="tech-item">
              <h4>${t('storage')}</h4>
              <ul>
                <li>localStorage with namespace</li>
                <li>JSON serialization</li>
                <li>Error handling (try/catch)</li>
              </ul>
            </div>
            <div class="tech-item">
              <h4>${t('security')}</h4>
              <ul>
                <li>SHA-256 + Salt (Web Crypto)</li>
                <li>Session management</li>
                <li>Route guards (auth, admin)</li>
              </ul>
            </div>
            <div class="tech-item">
              <h4>${t('accessibility')}</h4>
              <ul>
                <li>WCAG 2.1 AA</li>
                <li>ARIA labels, roles</li>
                <li>Keyboard navigation</li>
                <li>Focus management</li>
              </ul>
            </div>
            <div class="tech-item">
              <h4>${t('testing')}</h3>
              <ul>
                <li>analyzer.test.html (5 scenarios)</li>
                <li>Unit tests for all analyzer functions</li>
                <li>Manual QA checklist</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      <!-- Credits -->
      <section class="card" aria-labelledby="credits-title">
        <header class="card-header">
          <h3 id="credits-title" class="card-title">${t('credits')}</h3>
        </header>
        <div class="card-body">
          <p>${t('creditsText')}</p>
          <ul class="credits-list">
            <li>${t('credit1')}</li>
            <li>${t('credit2')}</li>
            <li>${t('credit3')}</li>
            <li>${t('credit4')}</li>
          </ul>
        </div>
      </section>
    </div>
  `;
}

export async function init(container, route) {
  // No additional initialization needed
}
