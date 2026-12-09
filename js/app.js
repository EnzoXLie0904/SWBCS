/**
 * SWBCS Application Bootstrap
 * Initializes all core systems and starts the app
 */

import { initRouter } from './router.js';
import { initAuth } from './auth.js';
import { initStore } from './store.js';
import { initLanguage, toggleLanguage, getLanguage, t, translateDOM } from './i18n.js';
import { initUI, initTheme, toggleTheme, getTheme } from './ui.js';
import { showToast } from './ui.js';

// Global error handler
window.addEventListener('error', (event) => {
  console.error('[App] Global error:', event.error);
  // Don't show toast for every error to avoid spam
});

window.addEventListener('unhandledrejection', (event) => {
  console.error('[App] Unhandled rejection:', event.reason);
  event.preventDefault();
});

/**
 * Initialize application
 */
export async function initApp() {
  console.log('[App] Initializing SWBCS...');

  try {
    // 1. Initialize core systems
    initStore();
    await initAuth();
    initRouter();
    initTheme();
    initLanguage();
    initUI();

    // 2. Setup global event listeners
    setupGlobalListeners();

    // 3. Setup theme toggle
    setupThemeToggle();

    // 4. Setup language toggle
    setupLanguageToggle();

    // 5. Setup sidebar toggle (app-shell)
    setupAppSidebarToggle();

    // 6. Setup bottom navigation (mobile)
    setupBottomNav();

    // 7. Setup keyboard shortcuts
    setupKeyboardShortcuts();

    // 8. Check for storage quota warnings
    setupStorageMonitor();

    // 9. Announce app ready
    announceAppReady();

    console.log('[App] SWBCS initialized successfully');

    // Dispatch custom event for views to listen
    window.dispatchEvent(new CustomEvent('app:ready'));

  } catch (error) {
    console.error('[App] Initialization failed:', error);
    showToast('error', 'Initialization Error', 'Failed to start application. Please refresh the page.');
  }
}

/**
 * Setup global event listeners
 */
function setupGlobalListeners() {
  // Handle navigation links (both shells)
  document.addEventListener('click', (e) => {
    const link = e.target.closest('[data-nav]');
    if (link) {
      e.preventDefault();
      const path = link.getAttribute('data-nav');
      if (path) {
        window.navigate(path);
      }
    }
  });

  // Handle logout buttons
  document.addEventListener('click', (e) => {
    if (e.target.matches('[data-action="logout"]') || e.target.closest('[data-action="logout"]')) {
      e.preventDefault();
      import('./auth.js').then(({ logout }) => logout());
    }
  });

  // Handle load sample data
  document.addEventListener('click', (e) => {
    if (e.target.matches('[data-action="load-sample-data"]') || e.target.closest('[data-action="load-sample-data"]')) {
      e.preventDefault();
      const user = getCurrentUser();
      if (user) {
        import('./services/SeedData.js').then(({ loadSampleData }) => {
          loadSampleData(user.studentId).then(() => {
                        import('./ui.js').then(({ showToast }) => showToast('success', t('sampleDataLoaded'), t('sampleDataLoaded')));
            window.location.reload();
          });
        });
      }
    }
  });

  // Handle reset data
  document.addEventListener('click', async (e) => {
    if (e.target.matches('[data-action="reset-data"]') || e.target.closest('[data-action="reset-data"]')) {
      e.preventDefault();
      const user = getCurrentUser();
      if (user) {
        const confirmed = confirm(t('confirmResetData'));
        if (!confirmed) return;
        const { resetData } = await import('./auth.js');
        await resetData(user.studentId);
        const { showToast } = await import('./ui.js');
        showToast('success', t('dataReset'), t('dataResetDesc'));
        window.location.reload();
      }
    }
  });

  // Handle theme toggle
  document.addEventListener('click', (e) => {
    if (e.target.matches('[data-action="toggle-theme"]') || e.target.closest('[data-action="toggle-theme"]')) {
      e.preventDefault();
      toggleTheme();
      updateThemeIcons();
    }
  });

  // Handle language toggle
  document.addEventListener('click', (e) => {
    if (e.target.matches('[data-action="toggle-lang"]') || e.target.closest('[data-action="toggle-lang"]')) {
      e.preventDefault();
      toggleLanguage();
      updateLanguageDisplay();
      translateDOM();
      // Update topbar page title after language change
      import('./router.js').then(({ updateTopbarPageTitle }) => updateTopbarPageTitle());
    }
  });

  // Handle app sidebar toggle (auth shell)
  document.addEventListener('click', (e) => {
    if (e.target.matches('[data-action="toggle-sidebar"]') || e.target.closest('[data-action="toggle-sidebar"]')) {
      e.preventDefault();
      toggleAppSidebar();
    }
  });

  // Handle public header menu toggle (public shell, mobile)
  document.addEventListener('click', (e) => {
    if (e.target.matches('[data-action="toggle-public-menu"]') || e.target.closest('[data-action="toggle-public-menu"]')) {
      e.preventDefault();
      togglePublicMenu();
    }
  });

  // Close mobile sidebar when clicking overlay, close button, or nav link on mobile
  document.addEventListener('click', (e) => {
    if (
      e.target.matches('.sidebar-overlay') ||
      e.target.matches('[data-action="close-sidebar"]') ||
      e.target.closest('[data-action="close-sidebar"]') ||
      (window.innerWidth < 1024 && e.target.closest('#app-sidebar [data-nav]'))
    ) {
      closeAppSidebar();
    }
  });

  
  // Enable smooth pointer drag-to-scroll for wide charts on mobile/desktop DevTools
  if (!window.__swbcsChartDragScroll) {
    window.__swbcsChartDragScroll = true;
    let dragTarget = null;
    let startX = 0;
    let startScrollLeft = 0;

    document.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') return; // native touch swipe handles touch smoothly
      const scroller = e.target.closest('.dash-chart-wrapper, .analysis-page .chart-container, .history-page .chart-container, .reflection-page .chart-container');
      if (!scroller || scroller.scrollWidth <= scroller.clientWidth) return;
      dragTarget = scroller;
      startX = e.clientX;
      startScrollLeft = scroller.scrollLeft;
    });

    document.addEventListener('pointermove', (e) => {
      if (!dragTarget) return;
      const dx = e.clientX - startX;
      dragTarget.scrollLeft = startScrollLeft - dx;
    });

    const stopDrag = () => { dragTarget = null; };
    document.addEventListener('pointerup', stopDrag);
    document.addEventListener('pointercancel', stopDrag);
  }

  // Handle modal close on escape
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      import('./ui.js').then(({ closeAllModals }) => closeAllModals());
      closeAppSidebar();
      closePublicMenu();
    }
  });

  // Handle form submissions with data-submit
  document.addEventListener('submit', (e) => {
    const form = e.target.closest('[data-submit]');
    if (form) {
      e.preventDefault();
      const action = form.getAttribute('data-submit');
      window.dispatchEvent(new CustomEvent('form:submit', {
        detail: { form, action, formData: new FormData(form) }
      }));
    }
  });

  // Close mobile sidebar on navigation (hash change)
  window.addEventListener('hashchange', () => {
    closeAppSidebar();
    closePublicMenu();
  });

  // Handle resize: close mobile drawer when switching to desktop
  window.addEventListener('resize', () => {
    if (window.innerWidth >= 1024) {
      closeAppSidebar();
    }
  });
}

/**
 * Setup theme toggle button
 */
function setupThemeToggle() {
  const toggleBtn = document.querySelector('[data-action="toggle-theme"]');
  if (toggleBtn) {
    updateThemeIcons();
  }
}

function updateThemeIcons() {
  const theme = getTheme();
  const icons = document.querySelectorAll('[data-theme-icon]');
  icons.forEach(icon => {
    icon.innerHTML = theme === 'dark'
      ? `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20"><circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line></svg>`
      : `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>`;
  });
}

/**
 * Setup language toggle
 */
function setupLanguageToggle() {
  updateLanguageDisplay();
}

function updateLanguageDisplay() {
  const lang = getLanguage();
  const displays = document.querySelectorAll('[data-lang-display]');
  displays.forEach(el => {
    el.textContent = lang.toUpperCase();
  });
}

/**
 * Setup app sidebar toggle (auth shell)
 */
function setupAppSidebarToggle() {
  const sidebar = document.getElementById('app-sidebar');
  const overlay = document.getElementById('sidebar-overlay');
  const toggleBtn = document.querySelector('[data-action="toggle-sidebar"]');

  if (sidebar && toggleBtn) {
    // Check saved collapsed state (desktop only)
    const collapsed = localStorage.getItem('aoews_sidebar_collapsed') === 'true';
    if (collapsed && window.innerWidth >= 1024) {
      sidebar.classList.add('collapsed');
    }

    // Overlay click closes mobile drawer
    if (overlay) {
      overlay.addEventListener('click', closeAppSidebar);
    }
  }
}

function toggleAppSidebar() {
  const sidebar = document.getElementById('app-sidebar');
  const overlay = document.getElementById('sidebar-overlay');
  const toggleBtn = document.querySelector('[data-action="toggle-sidebar"]');

  if (!sidebar) return;

  const isMobile = window.innerWidth < 1024;

  if (isMobile) {
    // Mobile: toggle drawer
    const isOpen = sidebar.classList.toggle('open');
    if (overlay) {
      overlay.classList.toggle('open', isOpen);
    }
    document.body.classList.toggle('sidebar-drawer-open', isOpen);
    // Update aria-expanded on toggle button
    if (toggleBtn) {
      toggleBtn.setAttribute('aria-expanded', isOpen);
    }
    // Trap focus when open (basic)
    if (isOpen) {
      sidebar.focus();
    }
  } else {
    // Desktop: toggle collapsed state
    sidebar.classList.toggle('collapsed');
    localStorage.setItem('aoews_sidebar_collapsed', sidebar.classList.contains('collapsed'));
  }
}

/**
 * Close app sidebar drawer (mobile)
 */
function closeAppSidebar() {
  document.body.classList.remove('sidebar-drawer-open');
  const sidebar = document.getElementById('app-sidebar');
  const overlay = document.getElementById('sidebar-overlay');
  const toggleBtn = document.querySelector('[data-action="toggle-sidebar"]');

  if (sidebar?.classList.contains('open')) {
    sidebar.classList.remove('open');
    if (overlay) overlay.classList.remove('open');
    if (toggleBtn) toggleBtn.setAttribute('aria-expanded', 'false');
  }
}

/**
 * Toggle public header mobile menu
 */
function togglePublicMenu() {
  const panel = document.querySelector('.public-header-menu-panel');
  const toggleBtn = document.querySelector('[data-action="toggle-public-menu"]');

  if (panel && toggleBtn) {
    const isOpen = panel.toggleAttribute('hidden') === false; // Returns true if attribute was removed (now visible)
    toggleBtn.setAttribute('aria-expanded', isOpen);
  }
}

function closePublicMenu() {
  const panel = document.querySelector('.public-header-menu-panel');
  const toggleBtn = document.querySelector('[data-action="toggle-public-menu"]');

  if (panel && !panel.hasAttribute('hidden')) {
    panel.setAttribute('hidden', '');
    if (toggleBtn) toggleBtn.setAttribute('aria-expanded', 'false');
  }
}

/**
 * Setup bottom navigation (mobile)
 */
function setupBottomNav() {
  const bottomNav = document.getElementById('bottom-nav');
  if (!bottomNav) return;

  const items = bottomNav.querySelectorAll('.bottom-nav-item');
  items.forEach(item => {
    item.addEventListener('click', () => {
      items.forEach(i => i.classList.remove('active'));
      item.classList.add('active');
    });
  });

  // Update active state on route change
  window.addEventListener('hashchange', updateBottomNavActive);
  updateBottomNavActive();
}

function updateBottomNavActive() {
  const hash = window.location.hash.replace(/^#/, '').split('?')[0];
  const path = hash.startsWith('/') ? hash : '/' + hash;
  const items = document.querySelectorAll('.bottom-nav-item');
  items.forEach(item => {
    const navPath = item.getAttribute('data-nav');
    if (navPath === path || (path.startsWith(navPath) && navPath !== '/')) {
      item.classList.add('active');
    } else {
      item.classList.remove('active');
    }
  });
}

/**
 * Setup keyboard shortcuts
 */
function setupKeyboardShortcuts() {
  const shortcuts = {
    'Alt+1': () => window.navigate('/dashboard'),
    'Alt+2': () => window.navigate('/tasks'),
    'Alt+3': () => window.navigate('/courses'),
    'Alt+4': () => window.navigate('/availability'),
    'Alt+5': () => window.navigate('/analysis'),
    'Alt+6': () => window.navigate('/calendar'),
    'Alt+7': () => window.navigate('/recommendations'),
    'Alt+8': () => window.navigate('/history'),
    'Alt+9': () => window.navigate('/reflection'),
    'Alt+0': () => window.navigate('/admin'),
    'Alt+h': () => window.navigate('/'),
    'Alt+?': () => showShortcutsHelp()
  };

  document.addEventListener('keydown', (e) => {
    // Don't trigger shortcuts when typing in inputs
    if (e.target.matches('input, textarea, select')) return;

    const key = [
      e.altKey ? 'Alt' : '',
      e.ctrlKey ? 'Ctrl' : '',
      e.shiftKey ? 'Shift' : '',
      e.key.length === 1 ? e.key.toUpperCase() : e.key
    ].filter(Boolean).join('+');

    if (shortcuts[key]) {
      e.preventDefault();
      shortcuts[key]();
    }
  });
}

function showShortcutsHelp() {
  import('./ui.js').then(({ showModal }) => {
    showModal({
      title: 'Keyboard Shortcuts',
      content: `
        <table class="table">
          <thead>
            <tr><th>Shortcut</th><th>Action</th></tr>
          </thead>
          <tbody>
            <tr><td>Alt + 1-9</td><td>Navigate to pages</td></tr>
            <tr><td>Alt + 0</td><td>Admin panel</td></tr>
            <tr><td>Alt + h</td><td>Home/Landing</td></tr>
            <tr><td>Alt + ?</td><td>Show this help</td></tr>
            <tr><td>Escape</td><td>Close modals/drawers</td></tr>
          </tbody>
        </table>
      `,
      size: 'sm'
    });
  });
}

/**
 * Setup storage monitoring
 */
function setupStorageMonitor() {
  // Check storage on data changes
  import('./store.js').then(({ studentRepo, courseRepo, taskRepo, availabilityRepo, workloadReportRepo, reflectionRepo }) => {
    const repos = [studentRepo, courseRepo, taskRepo, availabilityRepo, workloadReportRepo, reflectionRepo];
    repos.forEach(repo => {
      repo.subscribe(() => {
        checkStorageQuota();
      });
    });
  });

  // Initial check
  checkStorageQuota();
}

function checkStorageQuota() {
  import('./storage.js').then(({ getStorageInfo }) => {
    const info = getStorageInfo();
    // Warn at 80% of typical 5MB limit (~4MB)
    if (info.usedKB > 4000) {
      showToast('warning', 'Storage Nearly Full', `Using ${info.usedKB} KB of localStorage. Consider exporting and clearing old data.`, 10000);
    }
  });
}

/**
 * Announce app ready to screen readers
 */
function announceAppReady() {
  const liveRegion = document.getElementById('live-region');
  if (liveRegion) {
    liveRegion.textContent = 'SWBCS loaded successfully';
  }
}

/**
 * Get app version
 */
export function getAppVersion() {
  return '1.0.0';
}

/**
 * Check if running in demo mode
 */
export function isDemoMode() {
  const session = JSON.parse(sessionStorage.getItem('aoews_session') || '{}');
  return session.user?.email === 'student@demo.com' || session.user?.email === 'admin@demo.com';
}

/**
 * Get current user info
 */
export function getCurrentUser() {
  const session = JSON.parse(sessionStorage.getItem('aoews_session') || '{}');
  return session.user || null;
}

/**
 * Refresh current view
 */
export function refreshView() {
  window.dispatchEvent(new CustomEvent('view:refresh'));
}

/**
 * Handle online/offline status
 */
function setupOnlineStatus() {
  window.addEventListener('online', () => {
    showToast('info', 'Back Online', 'Internet connection restored');
  });

  window.addEventListener('offline', () => {
    showToast('warning', 'Offline', 'You are offline. Changes will sync when reconnected.', 10000);
  });
}

// Initialize when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initApp);
} else {
  initApp();
}

// Also setup online status
setupOnlineStatus();

// Export for global access
window.SWBCS = {
  initApp,
  getAppVersion,
  isDemoMode,
  getCurrentUser,
  refreshView
};
