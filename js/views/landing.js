/**
 * AOEWS Landing View
 * Public landing page with hero, pillars, steps, preview, disclaimer, CTA
 */

import { t } from '../i18n.js';
import { navigate } from '../router.js';
import { gaugeSvg } from '../charts.js';

export async function render(container, route) {
  // Generate gauge SVG for landing preview (HIGH risk demo: 150%)
  const previewGauge = gaugeSvg({
    ratio: 150,
    level: 'HIGH',
    label: t('riskHigh'),
    ariaLabel: t('workloadGaugeLabel', { level: t('riskHigh'), ratio: '150%' })
  });

  container.innerHTML = `
    <section class="landing hero" aria-labelledby="hero-title">
      <div class="container">
        <div class="hero-content">
          <h1 id="hero-title" class="hero-title">
            <span class="hero-title-main">${t('appName')}</span>
            <span class="hero-title-sub">${t('landingHeroSubtitle')}</span>
          </h1>
          <p class="hero-description">${t('landingHeroDesc')}</p>
          <div class="hero-actions">
            <button class="btn btn-primary btn-lg" data-action="get-started">
              <svg class="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path>
                <circle cx="9" cy="7" r="4"></circle>
                <path d="M22 21v-2a4 4 0 0 0-3-3.87"></path>
                <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
              </svg>
              ${t('landingGetStarted')}
            </button>
            <button class="btn btn-secondary btn-lg" data-action="view-demo">
              <svg class="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <polygon points="23 7 16 12 23 17 23 7"></polygon>
                <rect x="1" y="5" width="15" height="14" rx="2" ry="2"></rect>
              </svg>
              ${t('landingViewDemo')}
            </button>
          </div>
          <p class="hero-disclaimer">${t('disclaimerShort')}</p>
        </div>
        <div class="hero-visual" aria-hidden="true">
          <div class="dashboard-preview">
            <div class="preview-header">
              <div class="preview-dots">
                <span></span><span></span><span></span>
              </div>
              <span class="preview-title">${t('dashboard')}</span>
            </div>
            <div class="preview-content">
              <div class="preview-gauge">
                ${previewGauge}
              </div>
              <div class="preview-stats">
                <div class="preview-stat">
                  <span class="preview-stat-value">18h</span>
                  <span class="preview-stat-label">${t('totalTaskHours')}</span>
                </div>
                <div class="preview-stat">
                  <span class="preview-stat-value">12h</span>
                  <span class="preview-stat-label">${t('availableHours')}</span>
                </div>
                <div class="preview-stat">
                  <span class="preview-stat-value">3</span>
                  <span class="preview-stat-label">${t('deadlineCollisions')}</span>
                </div>
                <div class="preview-stat">
                  <span class="preview-stat-value">1</span>
                  <span class="preview-stat-label">${t('overdueTasks')}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="landing-pillars" aria-labelledby="pillars-title">
      <div class="container">
        <header class="section-header">
          <h2 id="pillars-title" class="section-title">${t('landingPillarsTitle')}</h2>
          <p class="section-subtitle">${t('landingPillarsDesc')}</p>
        </header>
        <div class="pillars-grid">
          <article class="pillar-card">
            <div class="pillar-icon" aria-hidden="true">
              <svg class="icon icon--lg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="48" height="48">
                <path d="M9 11l3 3L22 4"></path>
                <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"></path>
              </svg>
            </div>
            <h3 class="pillar-title">${t('landingPillar1Title')}</h3>
            <p class="pillar-desc">${t('landingPillar1Desc')}</p>
            <ul class="pillar-features">
              <li>${t('landingPillar1Feature1')}</li>
              <li>${t('landingPillar1Feature2')}</li>
              <li>${t('landingPillar1Feature3')}</li>
            </ul>
          </article>
          <article class="pillar-card">
            <div class="pillar-icon" aria-hidden="true">
              <svg class="icon icon--lg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="48" height="48">
                <circle cx="12" cy="12" r="10"></circle>
                <polyline points="12 6 12 12 16 14"></polyline>
              </svg>
            </div>
            <h3 class="pillar-title">${t('landingPillar2Title')}</h3>
            <p class="pillar-desc">${t('landingPillar2Desc')}</p>
            <ul class="pillar-features">
              <li>${t('landingPillar2Feature1')}</li>
              <li>${t('landingPillar2Feature2')}</li>
              <li>${t('landingPillar2Feature3')}</li>
            </ul>
          </article>
          <article class="pillar-card">
            <div class="pillar-icon" aria-hidden="true">
              <svg class="icon icon--lg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="48" height="48">
                <line x1="18" y1="20" x2="18" y2="10"></line>
                <line x1="12" y1="20" x2="12" y2="4"></line>
                <line x1="6" y1="20" x2="6" y2="14"></line>
              </svg>
            </div>
            <h3 class="pillar-title">${t('landingPillar3Title')}</h3>
            <p class="pillar-desc">${t('landingPillar3Desc')}</p>
            <ul class="pillar-features">
              <li>${t('landingPillar3Feature1')}</li>
              <li>${t('landingPillar3Feature2')}</li>
              <li>${t('landingPillar3Feature3')}</li>
            </ul>
          </article>
        </div>
      </div>
    </section>

    <section class="landing-steps" aria-labelledby="steps-title">
      <div class="container">
        <header class="section-header">
          <h2 id="steps-title" class="section-title">${t('landingStepsTitle')}</h2>
          <p class="section-subtitle">${t('landingStepsDesc')}</p>
        </header>
        <ol class="steps-list">
          <li class="step-item">
            <span class="step-number" aria-hidden="true">01</span>
            <div class="step-content">
              <h3 class="step-title">${t('landingStep1Title')}</h3>
              <p class="step-desc">${t('landingStep1Desc')}</p>
            </div>
          </li>
          <li class="step-item">
            <span class="step-number" aria-hidden="true">02</span>
            <div class="step-content">
              <h3 class="step-title">${t('landingStep2Title')}</h3>
              <p class="step-desc">${t('landingStep2Desc')}</p>
            </div>
          </li>
          <li class="step-item">
            <span class="step-number" aria-hidden="true">03</span>
            <div class="step-content">
              <h3 class="step-title">${t('landingStep3Title')}</h3>
              <p class="step-desc">${t('landingStep3Desc')}</p>
            </div>
          </li>
        </ol>
      </div>
    </section>

    <section class="landing-disclaimer" aria-labelledby="disclaimer-title">
      <div class="container">
        <div class="disclaimer-card">
          <div class="disclaimer-icon" aria-hidden="true">
            <svg class="icon icon--lg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="48" height="48">
              <circle cx="12" cy="12" r="10"></circle>
              <line x1="12" y1="16" x2="12" y2="12"></line>
              <line x1="12" y1="8" x2="12.01" y2="8"></line>
            </svg>
          </div>
          <h3 id="disclaimer-title" class="disclaimer-title">${t('disclaimerTitle')}</h3>
          <p class="disclaimer-text">${t('landingDisclaimerText')}</p>
        </div>
      </div>
    </section>

    <section class="landing-cta" aria-labelledby="cta-title">
      <div class="container">
        <h2 id="cta-title" class="cta-title">${t('landingCtaTitle')}</h2>
        <p class="cta-desc">${t('landingCtaDesc')}</p>
        <div class="cta-actions">
          <button class="btn btn-primary btn-lg" data-action="get-started-bottom">
            <svg class="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path>
              <circle cx="9" cy="7" r="4"></circle>
              <path d="M22 21v-2a4 4 0 0 0-3-3.87"></path>
              <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
            </svg>
            ${t('landingGetStarted')}
          </button>
        </div>
      </div>
    </section>
  `;

  // Add event listeners
  container.querySelectorAll('[data-action="get-started"], [data-action="get-started-bottom"]').forEach(btn => {
    btn.addEventListener('click', () => navigate('/register'));
  });

  container.querySelectorAll('[data-action="view-demo"]').forEach(btn => {
    btn.addEventListener('click', () => navigate('/login'));
  });
}

export async function init(container, route) {
  // No additional initialization needed
}
