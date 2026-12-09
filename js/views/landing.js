/**
 * SWBCS Landing View
 * Public landing page with hero, pillars, steps, preview, disclaimer, CTA
 */

import { t } from '../i18n.js';
import { navigate } from '../router.js';
import { riskMeterSvg } from '../charts.js';

export async function render(container, route) {
  // Generate risk meter SVG for landing preview (HIGH risk demo: 150%)
  const previewGauge = riskMeterSvg({
    ratio: 150,
    level: 'HIGH',
    label: t('riskHigh')
  });

  container.innerHTML = `
    <div class="landing-page">
      <!-- NAVBAR -->
      <header class="landing-nav" role="banner">
      <div class="container landing-nav-inner">
        <!-- Left: Logo -->
        <a href="#/" class="landing-nav-logo" data-nav="/">
          <svg class="icon icon--lg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="32" height="32" aria-hidden="true">
            <path d="M9 11l3 3L22 4"></path>
            <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"></path>
          </svg>
          <span>SWBCS</span>
        </a>

        <!-- Center: Nav links (desktop only) -->
        <nav class="landing-nav-center" aria-label="Main navigation">
          <a href="#landing-pillars" class="landing-nav-link" data-scroll-to="landing-pillars">${t('navFeatures')}</a>
          <a href="#landing-steps" class="landing-nav-link" data-scroll-to="landing-steps">${t('navHowItWorks')}</a>
        </nav>

        <!-- Right: Actions + Theme + Language -->
        <div class="landing-nav-right">
          <a href="#/login" class="btn btn-ghost btn-sm" data-nav="/login">${t('login')}</a>
          <a href="#/register" class="btn btn-primary btn-sm" data-nav="/register">${t('register')}</a>
          <button class="btn btn-ghost btn-icon btn-sm" data-action="toggle-theme" aria-label="Toggle theme" data-theme-icon>
            ${document.documentElement.getAttribute('data-theme') === 'light'
              ? '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20" aria-hidden="true"><circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line></svg>'
              : '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>'}
          </button>
          <button class="btn btn-ghost btn-sm landing-lang-btn" data-action="toggle-lang" aria-label="Toggle language" data-lang-display>${t('navTasks') === 'Tasks' ? 'EN' : 'ID'}</button>
        </div>
      </div>
    </header>

    <!-- HERO SECTION -->
    <section class="landing hero" aria-labelledby="hero-title">
      <div class="container hero-inner">
        <!-- Left: Content -->
        <div class="hero-content">
          <span class="hero-eyebrow">${t('landingHeroEyebrow')}</span>
          <h1 id="hero-title" class="hero-title">${String(t('landingHeroTitle'))
            .replace(/(academic workload)/i, '<span class="hero-highlight">$1</span>')
            .replace(/(beban akademik)/i, '<span class="hero-highlight">$1</span>')}</h1>
          <p class="hero-description">${t('landingHeroDesc')}</p>
          <div class="hero-actions">
            <a href="#/register" class="btn btn-primary btn-lg" data-nav="/register">
              <svg class="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path>
                <circle cx="9" cy="7" r="4"></circle>
                <path d="M22 21v-2a4 4 0 0 0-3-3.87"></path>
                <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
              </svg>
              ${t('landingGetStarted')}
            </a>
            <a href="#/login" class="btn btn-secondary btn-lg" data-nav="/login">
              <svg class="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <polygon points="23 7 16 12 23 17 23 7"></polygon>
                <rect x="1" y="5" width="15" height="14" rx="2" ry="2"></rect>
              </svg>
              ${t('landingViewDemo')}
            </a>
          </div>
          <div class="hero-micro-badges">
            <span class="micro-badge">${t('landingMicroBadge1')}</span>
            <span class="micro-badge">${t('landingMicroBadge2')}</span>
            <span class="micro-badge">${t('landingMicroBadge3')}</span>
          </div>
        </div>

        <!-- Right: Visual Mockup -->
        <div class="hero-visual" aria-hidden="true">
          <div class="dashboard-preview">
            <div class="preview-header">
              <div class="preview-dots"><span></span><span></span><span></span></div>
              <span class="preview-title">${t('dashboard')}</span>
            </div>
            <div class="preview-content">
              <div class="preview-gauge">${previewGauge}</div>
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
              <div class="preview-focus-strip">
                <div class="focus-strip-main">
                  <span class="focus-strip-label">${t('landingMockupFocusTask')}</span>
                  <span class="focus-strip-desc">${t('landingMockupFocusDesc')}</span>
                </div>
                <span class="focus-strip-badge badge-urgent">${t('landingMockupUrgencyBadge')}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- THREE PILLARS -->
    <section id="landing-pillars" class="landing-pillars" aria-labelledby="pillars-title">
      <div class="container">
        <header class="section-header">
          <h2 id="pillars-title" class="section-title">${t('landingPillarsTitle')}</h2>
          <p class="section-subtitle">${t('landingPillarsDesc')}</p>
        </header>
        <div class="pillars-grid">
          <article class="pillar-card" data-accent="green">
            <div class="pillar-icon" aria-hidden="true">
              <svg class="icon icon--lg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="44" height="44">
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
          <article class="pillar-card" data-accent="amber">
            <div class="pillar-icon" aria-hidden="true">
              <svg class="icon icon--lg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="44" height="44">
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
          <article class="pillar-card" data-accent="coral">
            <div class="pillar-icon" aria-hidden="true">
              <svg class="icon icon--lg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="44" height="44">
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

    <!-- THREE STEPS -->
    <section id="landing-steps" class="landing-steps" aria-labelledby="steps-title">
      <div class="container">
        <header class="section-header">
          <h2 id="steps-title" class="section-title">${t('landingStepsTitle')}</h2>
          <p class="section-subtitle">${t('landingStepsDesc')}</p>
        </header>
        <div class="steps-grid">
          <article class="step-card">
            <span class="step-badge" aria-hidden="true">01</span>
            <h3 class="step-title">${t('landingStep1Title')}</h3>
            <p class="step-desc">${t('landingStep1Desc')}</p>
          </article>
          <article class="step-card">
            <span class="step-badge" aria-hidden="true">02</span>
            <h3 class="step-title">${t('landingStep2Title')}</h3>
            <p class="step-desc">${t('landingStep2Desc')}</p>
          </article>
          <article class="step-card">
            <span class="step-badge" aria-hidden="true">03</span>
            <h3 class="step-title">${t('landingStep3Title')}</h3>
            <p class="step-desc">${t('landingStep3Desc')}</p>
          </article>
        </div>
        <!-- Decorative connecting line (desktop only, via CSS) -->
        <div class="steps-connector" aria-hidden="true"></div>
      </div>
    </section>

    <!-- DISCLAIMER CALLOUT -->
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
          <div class="disclaimer-content">
            <h3 id="disclaimer-title" class="disclaimer-title">${t('disclaimerTitle')}</h3>
            <p class="disclaimer-text">${t('landingDisclaimerText')}</p>
          </div>
        </div>
      </div>
    </section>

    <!-- CTA -->
    <section class="landing-cta" aria-labelledby="cta-title">
      <div class="container">
        <div class="cta-card">
          <h2 id="cta-title" class="cta-title">${t('landingCtaTitle')}</h2>
          <p class="cta-desc">${t('landingCtaDesc')}</p>
          <div class="cta-actions">
            <a href="#/register" class="btn btn-primary btn-lg" data-nav="/register">
              <svg class="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path>
                <circle cx="9" cy="7" r="4"></circle>
                <path d="M22 21v-2a4 4 0 0 0-3-3.87"></path>
                <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
              </svg>
              ${t('landingGetStarted')}
            </a>
            <a href="#/login" class="btn btn-secondary btn-lg" data-nav="/login">
              <svg class="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <polygon points="23 7 16 12 23 17 23 7"></polygon>
                <rect x="1" y="5" width="15" height="14" rx="2" ry="2"></rect>
              </svg>
              ${t('landingViewDemo')}
            </a>
          </div>
        </div>
      </div>
    </section>

    <!-- FOOTER -->
    <footer class="landing-footer" role="contentinfo">
      <div class="container landing-footer-inner">
        <div class="landing-footer-left">
          <p class="footer-brand">${t('footerBrand')}</p>
          <p class="footer-copyright">&copy; ${t('copyrightYear')} SWBCS</p>
        </div>
        <nav class="landing-footer-right" aria-label="Footer navigation">
          <a href="#/about" class="footer-link" data-nav="/about">${t('footerAbout')}</a>
          <a href="#/login" class="footer-link" data-nav="/login">${t('footerLogin')}</a>
          <a href="#/register" class="footer-link" data-nav="/register">${t('footerRegister')}</a>
        </nav>
      </div>
    </footer>
    </div>
  `;

  // Add event listeners
  addEventListeners(container);
}

function addEventListeners(container) {
  // Smooth scroll for nav links (prevent hash router conflict)
  container.querySelectorAll('.landing-nav-link[data-scroll-to]').forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const targetId = link.getAttribute('data-scroll-to');
      const targetEl = document.getElementById(targetId);
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  });

  // Get Started buttons
  container.querySelectorAll('[data-action="get-started"], [data-nav="/register"]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      // Let router handle data-nav links
      if (!btn.hasAttribute('data-nav')) {
        e.preventDefault();
        navigate('/register');
      }
    });
  });

  // View Demo buttons
  container.querySelectorAll('[data-action="view-demo"], [data-nav="/login"]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      if (!btn.hasAttribute('data-nav')) {
        e.preventDefault();
        navigate('/login');
      }
    });
  });

  // Theme toggle ditangani secara global oleh js/app.js

  // Language toggle ditangani secara global oleh js/app.js; re-render landing setelah bahasa diperbarui
  container.querySelector('[data-action="toggle-lang"]')?.addEventListener('click', () => {
    setTimeout(() => render(container, { path: '/' }), 0);
  });
}

export async function init(container, route) {
  // No additional initialization needed
}