/**
 * SWBCS Router
 * Hash-based SPA router with route guards
 * Features: try/catch/finally, 8-second timeout, error card, logging
 * Shell switching: rebuilds root when layout type changes (public vs auth)
 */

import { getSession } from './storage.js';
import { t, translateDOM, getLanguage } from './i18n.js';
import { escapeHtml } from './ui.js';
import { getAppVersion } from './app.js';

/**
 * Central ICONS map - Lucide-style inline SVGs (24x24, stroke currentColor, stroke-width 2)
 * All nav icons for sidebar and topbar page title
 */
const ICONS = {
  users: `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>`,
  // Lucide-style icons for navigation (24x24, stroke currentColor, stroke-width 2, linecap round, linejoin round, fill none)
  // dashboard: layout-grid (4 squares)
  dashboard: `<svg class="icon sidebar-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="20" height="20" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1"></rect><rect x="14" y="3" width="7" height="7" rx="1"></rect><rect x="3" y="14" width="7" height="7" rx="1"></rect><rect x="14" y="14" width="7" height="7" rx="1"></rect></svg>`,
  // tasks: clipboard-check
  tasks: `<svg class="icon sidebar-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="20" height="20" aria-hidden="true"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"></path><polyline points="9 14 13 18 21 10"></polyline></svg>`,
  courses: `<svg class="icon sidebar-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="20" height="20" aria-hidden="true"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"></path><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"></path></svg>`,
  availability: `<svg class="icon sidebar-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="20" height="20" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>`,
  analysis: `<svg class="icon sidebar-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="20" height="20" aria-hidden="true"><line x1="18" y1="20" x2="18" y2="10"></line><line x1="12" y1="20" x2="12" y2="4"></line><line x1="6" y1="20" x2="6" y2="14"></line></svg>`,
  calendar: `<svg class="icon sidebar-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="20" height="20" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>`,
  // recommendations: lightbulb
  recommendations: `<svg class="icon sidebar-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="20" height="20" aria-hidden="true"><path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1.3.5 2.6 1.5 3.5.7.7 1.3 1.5 1.5 2.5"></path><path d="M9 18h6"></path><path d="M10 22h4"></path></svg>`,
  // history: history (clock with counter-clockwise arrow)
  history: `<svg class="icon sidebar-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="20" height="20" aria-hidden="true"><path d="M13 3.6a2 2 0 0 1 1.4.6l3 3.8M13 21a8 8 0 0 0 0-16 8 8 0 0 0 0 16Z"></path><path d="M13 12h7a1 1 0 0 1 0 2h-7"></path></svg>`,
  reflection: `<svg class="icon sidebar-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="20" height="20" aria-hidden="true"><path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"></path></svg>`,
  target: `<svg class="icon sidebar-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="20" height="20" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><circle cx="12" cy="12" r="6"></circle><circle cx="12" cy="12" r="2"></circle></svg>`,
  // help: question mark in circle (help/support services)
  help: `<svg class="icon sidebar-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="20" height="20" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"></path><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>`,
  admin: `<svg class="icon sidebar-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="20" height="20" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg>`,
  about: `<svg class="icon sidebar-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="20" height="20" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>`,
  logout: `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="20" height="20" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><polyline points="16 17 21 12 16 7"></polyline><line x1="21" y1="12" x2="9" y2="12"></line></svg>`,
  // Logo mark (used in sidebar header and topbar)
  logo: `<svg class="icon icon--lg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="32" height="32" aria-hidden="true"><path d="M9 11l3 3L22 4"></path><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"></path></svg>`,
  // Topbar hamburger menu
  menu: `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="24" height="24" aria-hidden="true"><line x1="3" y1="6" x2="21" y2="6"></line><line x1="3" y1="12" x2="21" y2="12"></line><line x1="3" y1="18" x2="21" y2="18"></line></svg>`,
  // Theme toggle icons
  sun: `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="20" height="20" aria-hidden="true"><circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line></svg>`,
  moon: `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="20" height="20" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>`,
};

/**
 * Get icon by key
 * @param {string} key - Icon key
 * @returns {string} SVG string
 */
function getIcon(key) {
  if (!ICONS[key]) {
    console.warn(`[Router] Icon "${key}" not found in ICONS map, falling back to dashboard`);
  }
  return ICONS[key] || ICONS.dashboard;
}

// showToast imported dynamically to avoid circular dependency with ui.js
async function showToast(type, title, message, duration = 5000) {
  const { showToast: toast } = await import('./ui.js');
  return toast(type, title, message, duration);
}

/**
 * Render timeout in milliseconds (8 seconds)
 */
const RENDER_TIMEOUT_MS = 8000;

/**
 * Create a timeout promise that rejects after specified ms
 * @param {number} ms - Timeout in milliseconds
 * @param {string} message - Error message
 * @returns {Promise} Promise that rejects on timeout
 */
function createRenderTimeout(ms, message) {
  return new Promise((_, reject) => {
    setTimeout(() => reject(new Error(message)), ms);
  });
}

// Route definitions
const ROUTES = {
  // Public routes
  '/': { view: 'landing', public: true },
  '/login': { view: 'auth', public: true, meta: { mode: 'login' } },
  '/register': { view: 'auth', public: true, meta: { mode: 'register' } },
  '/about': { view: 'about', public: true },

  // Protected routes (require authentication) - Student routes
  '/dashboard': { view: 'dashboard', auth: true },
  '/tasks': { view: 'tasks', auth: true },
  '/courses': { view: 'courses', auth: true },
  '/availability': { view: 'availability', auth: true },
  '/analysis': { view: 'analysis', auth: true },
  '/calendar': { view: 'calendar', auth: true },
  '/recommendations': { view: 'recommendations', auth: true },
  '/history': { view: 'history', auth: true },
  '/reflection': { view: 'reflection', auth: true },
  '/goals': { view: 'goals', auth: true },
  '/support': { view: 'support', auth: true },
  '/advisor-connect': { view: 'advisor-connect', auth: true },

  // Role-specific portal routes (advisor-portal, counselor-portal, admin-portal)
  '/advisor': { view: 'advisor-portal', auth: true, role: 'advisor', title: 'Portal Academic Advisor' },
  '/counselor': { view: 'counselor-portal', auth: true, role: 'counselor', title: 'Portal Counselor' },
  '/admin': { view: 'admin-portal', auth: true, role: 'admin', title: 'Portal Student Support Admin' },

  // Admin routes (require admin role) - legacy admin panel
  '/admin/legacy': { view: 'admin', auth: true, role: 'admin' },
  '/admin/users': { view: 'admin', auth: true, role: 'admin', meta: { tab: 'users' } },
  '/admin/settings': { view: 'admin', auth: true, role: 'admin', meta: { tab: 'settings' } },
  '/admin/data': { view: 'admin', auth: true, role: 'admin', meta: { tab: 'data' } }
};

// Current route state
let currentRoute = null;
let currentView = null;
let routeListeners = new Set();
let isNavigating = false;

/**
 * Parse hash to route path
 * @param {string} hash - Window location hash
 * @returns {string} Normalized path
 */
function parseHash(hash) {
  if (!hash || hash === '#') return '/';
  const path = hash.replace(/^#/, '').split('?')[0];
  return path.startsWith('/') ? path : '/' + path;
}

/**
 * Match route to definition
 * @param {string} path - Route path
 * @returns {Object|null} Route definition or null
 */
function matchRoute(path) {
  // Exact match first
  if (ROUTES[path]) return { ...ROUTES[path], path };

  // Check for parameterized routes (future extensibility)
  for (const [routePath, config] of Object.entries(ROUTES)) {
    const regex = routePathToRegex(routePath);
    const match = path.match(regex);
    if (match) {
      const params = {};
      const paramNames = (routePath.match(/:(\w+)/g) || []).map(p => p.slice(1));
      paramNames.forEach((name, i) => {
        params[name] = match[i + 1];
      });
      return { ...config, path, params };
    }
  }

  return null;
}

/**
 * Convert route path to regex
 * @param {string} routePath - Route path with params
 * @returns {RegExp} Regex for matching
 */
function routePathToRegex(routePath) {
  const regexPath = routePath
    .replace(/:(\w+)/g, '([^/]+)')
    .replace(/\//g, '\\/');
  return new RegExp(`^${regexPath}$`);
}

/**
 * Check if user has access to route
 * @param {Object} route - Route definition
 * @returns {boolean} Access granted
 */
function checkAccess(route) {
  const session = getSession();
  const user = session?.user;

  // Public route
  if (route.public) return true;

  // Requires authentication
  if (route.auth && !user) return false;

  // Requires specific role
  if (route.role && user?.role !== route.role) return false;

  return true;
}

/**
 * Get redirect path for unauthorized access
 * @param {Object} route - Route definition
 * @returns {string} Redirect path
 */
function getRedirectPath(route) {
  const session = getSession();
  const user = session?.user;

  if (route.auth && !user) {
    return '/login';
  }

  if (route.role && user?.role !== route.role) {
    return '/dashboard';
  }

  return '/';
}

/**
 * Build shell HTML based on layout type
 * @param {string} layoutType - 'public' or 'auth'
 * @returns {string} Shell HTML
 */
function buildShell(layoutType) {
  if (layoutType === 'public') {
    return `
      <div class="public-shell" id="app-shell">
        <!-- Public Header -->
        <header class="public-header" role="banner">
          <div class="public-header-inner">
            <a href="#/" class="public-header-logo" data-nav="/">
              <svg class="icon icon--lg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="32" height="32" aria-hidden="true">
                <path d="M9 11l3 3L22 4"></path>
                <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"></path>
              </svg>
              <span>SWBCS</span>
            </a>
            <nav class="public-header-menu" aria-label="Main navigation">
              <button
                class="public-header-menu-btn"
                data-action="toggle-public-menu"
                aria-expanded="false"
                aria-controls="public-menu-panel"
                aria-label="Toggle menu"
              >
                <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="24" height="24" aria-hidden="true">
                  <line x1="3" y1="6" x2="21" y2="6"></line>
                  <line x1="3" y1="12" x2="21" y2="12"></line>
                  <line x1="3" y1="18" x2="21" y2="18"></line>
                </svg>
              </button>
              <div class="public-header-menu-panel" id="public-menu-panel" hidden>
                <a href="#/about" class="public-header-menu-link" data-nav="/about">About</a>
                <a href="#/login" class="public-header-menu-link" data-nav="/login">Login</a>
                <a href="#/register" class="public-header-menu-link" data-nav="/register">Register</a>
              </div>
            </nav>
          </div>
        </header>

        <!-- Main Content -->
        <main class="public-main" role="main">
          <div id="app-view" class="view-container"></div>
        </main>
        <!-- Public Footer -->
        <footer class="public-footer" role="contentinfo">
          <div class="public-footer-inner">
            <p>&copy; <span id="copyright-year-public"></span> SWBCS - Student Well-being & Behavioral Competency Support System</p>
            <nav class="public-footer-links" aria-label="Footer navigation">
              <a href="#/about" class="public-footer-link" data-nav="/about" data-i18n="navAbout">About</a>
              <a href="#/login" class="public-footer-link" data-nav="/login" data-i18n="login">Login</a>
              <a href="#/register" class="public-footer-link" data-nav="/register" data-i18n="register">Register</a>
            </nav>
          </div>
        </footer>
      </div>
    `;
  } else {
    return `
      <div class="app-shell" id="app-shell">
        <!-- Sidebar Overlay (mobile) -->
        <div class="sidebar-overlay" id="sidebar-overlay" aria-hidden="true"></div>

        <!-- App Sidebar -->
        <aside class="app-sidebar" id="app-sidebar" role="navigation" aria-label="Main navigation">
          <div class="sidebar-header">
            <a href="#/dashboard" class="sidebar-logo" data-nav="/dashboard" aria-label="Go to dashboard">
              ${ICONS.logo}
              <span>SWBCS</span>
            </a>
            <button type="button" class="sidebar-close-btn" data-action="close-sidebar" aria-label="Close navigation">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
            </button>
          </div>

          <nav class="sidebar-nav" role="navigation" aria-label="Main navigation">
            <!-- Authenticated Navigation - Dynamic based on role -->
            <ul id="auth-nav" class="sidebar-nav-list" role="list" style="display: none;"></ul>

            <!-- Public Navigation (when not logged in) -->
            <ul id="public-nav" class="sidebar-nav-list" role="list" style="display: none;">
              <li>
                <a href="#/about" class="sidebar-link" data-nav="/about" role="menuitem">
                  ${ICONS.about}
                  <span data-i18n="navAbout">Tentang</span>
                </a>
              </li>
            </ul>
          </nav>

          <!-- Demo Role Switcher (only in demo mode) -->
          <div id="demo-role-switcher" class="demo-role-switcher hidden" role="region" aria-label="Demo role switcher" style="display: none;"></div>

          <!-- User Menu (direct child of .app-sidebar for margin-top: auto) -->
          <div id="user-menu" class="sb-user hidden" role="region" aria-label="User menu">
            <div class="sb-user-row">
              <span id="user-avatar" class="sb-avatar" aria-hidden="true"></span>
              <div class="sb-user-info" style="min-width: 0;">
                <strong id="user-name"></strong>
                <small id="user-role"></small>
              </div>
              <button type="button" class="sb-icon-btn" data-action="logout" aria-label="Keluar" title="Keluar">
                ${ICONS.logout.replace('width="20" height="20"', 'width="18" height="18"')}
              </button>
            </div>
            <div class="sb-user-actions">
              <button type="button" class="btn btn-sm btn-secondary" data-action="load-sample" data-i18n="sampleDataShort" title="${t('sampleDataShort')}">${t('sampleDataShort')}</button>
              <button type="button" class="btn btn-sm" data-action="reset-data" title="${t('resetShort')}">${t('resetShort')}</button>
            </div>
          </div>

          <div id="login-prompt" class="login-prompt hidden">
            <p data-i18n="loginPrompt">Sign in to access your dashboard</p>
            <div class="login-prompt-actions">
              <a href="#/login" class="btn btn-primary btn-sm btn-block" data-nav="/login" data-i18n="login">Masuk</a>
              <a href="#/register" class="btn btn-secondary btn-sm btn-block" data-nav="/register" data-i18n="register">Daftar</a>
            </div>
          </div>
        </aside>

        <!-- App Column (Topbar + Main + Footer) -->
        <div class="app-column" id="app-column">
          <!-- Topbar -->
          <header class="app-topbar" role="banner">
            <div class="app-topbar-inner">
              <!-- Left: Logo + hamburger (mobile) OR Page title (desktop) -->
              <div class="topbar-start">
                <button
                  class="topbar-menu"
                  data-action="toggle-sidebar"
                  aria-expanded="false"
                  aria-controls="app-sidebar"
                  aria-label="Toggle navigation"
                >
                  ${ICONS.menu}
                </button>
                <a href="#/dashboard" class="topbar-logo" data-nav="/dashboard" aria-label="SWBCS - Dashboard">
                  ${ICONS.logo}
                  <span class="topbar-logo-text">SWBCS</span>
                </a>
                <div class="topbar-page-title" aria-live="polite"></div>
              </div>

              <!-- Right: Theme + Language toggles -->
              <div class="topbar-actions" role="group" aria-label="User settings">
                <button
                  class="btn btn-ghost btn-icon"
                  data-action="toggle-theme"
                  aria-label="Toggle dark mode"
                  data-theme-icon
                >
                  <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20" aria-hidden="true">
                    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>
                  </svg>
                </button>
                <button
                  class="btn btn-ghost btn-icon"
                  data-action="toggle-lang"
                  aria-label="Toggle language"
                  data-lang-display
                >ID</button>
              </div>
            </div>
          </header>

          <!-- Main Content -->
          <main class="app-main" role="main" id="main-content">
            <div id="app-view" class="view-container"></div>
          </main>


          <!-- App Footer (inside app-column) -->
          <footer class="app-footer" role="contentinfo">
            <div class="app-footer-inner">
              <p class="app-footer-disclaimer" data-i18n="disclaimer"></p>
              <nav class="app-footer-links" aria-label="Footer navigation">
                <a href="#/about" class="app-footer-link" data-nav="/about" data-i18n="navAbout"></a>
                <span class="app-footer-separator" aria-hidden="true">·</span>
                <span class="app-footer-version"><span data-i18n="version"></span> <span id="app-version">1.0.0</span></span>
                <span class="app-footer-separator" aria-hidden="true">·</span>
                <span class="app-footer-copyright">&copy; <span id="copyright-year"></span> <span data-i18n="appFullName"></span></span>
              </nav>
            </div>
          </footer>
        </div>
    `;
  }
}

/**
 * Determine layout type for a route
 * @param {Object} route - Route definition
 * @returns {string} 'public' or 'auth'
 */
function getLayoutType(route) {
  const session = getSession();
  const isLoggedIn = !!session?.user;
  const isPublicRoute = route.public === true;
  // Public layout ONLY for public routes when NOT logged in
  return (isPublicRoute && !isLoggedIn) ? 'public' : 'auth';
}

/**
 * Apply shell if needed (rebuild root when layout type changes)
 * @param {Object} route - Route definition
 * @returns {boolean} True if shell was rebuilt
 */
function applyShell(route) {
  const layoutType = getLayoutType(route);
  const root = document.getElementById('app-root');
  const currentShell = root?.dataset.layout;

  if (currentShell !== layoutType) {
    console.log(`[Router] Switching shell: ${currentShell} -> ${layoutType}`);
    root.innerHTML = buildShell(layoutType);
    root.dataset.layout = layoutType;
    translateDOM();
    // Set dynamic copyright year and version
    const yearEl = document.getElementById("copyright-year");
    if (yearEl) yearEl.textContent = new Date().getFullYear();
    const versionEl = document.getElementById("app-version");
    if (versionEl) versionEl.textContent = getAppVersion();
    const yearElPublic = document.getElementById("copyright-year-public");
    if (yearElPublic) yearElPublic.textContent = new Date().getFullYear();

    // Setup user menu event delegation for auth shell
    if (layoutType === 'auth') {
      setupUserMenuEvents();
    }
  }

  // Mark root when on landing page to hide public shell header/footer
  const isLanding = route.path === '/';
  root.dataset.page = isLanding ? 'landing' : '';

  return false;
}

/**
 * Setup event delegation for user menu actions
 * Handles: logout, load sample data, reset data (with confirm)
 */
function setupUserMenuEvents() {
  const userMenu = document.querySelector('.sb-user');
  if (!userMenu) return;

  // Remove any existing listener to avoid duplicates
  userMenu.removeEventListener('click', handleUserMenuClick);
  userMenu.addEventListener('click', handleUserMenuClick);
}

async function handleUserMenuClick(e) {
  const btn = e.target.closest('button[data-action]');
  if (!btn) return;

  const action = btn.dataset.action;
  const { showToast, confirmDialog } = await import('./ui.js');
  const { getSession } = await import('./storage.js');
  const { navigate } = await import('./router.js');
  const session = getSession();
  const studentId = session?.user?.studentId;

  switch (action) {
    case 'logout': {
      const { logout } = await import('./auth.js');
      await logout();
      navigate('/login');
      break;
    }
    case 'load-sample': {
      if (!studentId) return;
      const { loadSampleData } = await import('./services/SeedData.js');
      try {
        await loadSampleData(studentId);
        showToast('success', t('success'), t('sampleDataLoaded'));
        window.location.reload();
      } catch (error) {
        showToast('error', t('error'), t('sampleDataError'));
      }
      break;
    }
    case 'reset-data': {
      if (!studentId) return;
      const confirmed = await confirmDialog(
        t('confirmResetData'),
        t('resetData'),
        { confirmText: t('resetShort'), variant: 'danger' }
      );
      if (!confirmed) return;
      const { resetData: resetUserData } = await import('./auth.js');
      await resetUserData(studentId);
      showToast('success', t('success'), t('sampleDataLoaded'));
      window.location.reload();
      break;
    }
  }
}

/**
 * Update sidebar nav visibility based on auth state and role
 * @param {boolean} isLoggedIn - Whether user is logged in
 * @param {string} role - User role ('student' or 'admin')
 */
function updateSidebarNav(isLoggedIn, role) {
  const authNav = document.getElementById('auth-nav');
  const publicNav = document.getElementById('public-nav');
  const userMenu = document.getElementById('user-menu');
  const loginPrompt = document.getElementById('login-prompt');
  const adminNavItems = document.querySelectorAll('[data-admin-only]');
  const demoRoleSwitcher = document.getElementById('demo-role-switcher');

  if (authNav) {
    authNav.hidden = !isLoggedIn;
    authNav.classList.toggle('hidden', !isLoggedIn);
    authNav.style.display = '';
  }
  if (publicNav) {
    publicNav.hidden = isLoggedIn;
    publicNav.classList.toggle('hidden', isLoggedIn);
    publicNav.style.display = '';
  }
  if (userMenu) {
    userMenu.hidden = !isLoggedIn;
    userMenu.classList.toggle('hidden', !isLoggedIn);
    userMenu.style.display = '';
  }
  if (loginPrompt) {
    loginPrompt.hidden = isLoggedIn;
    loginPrompt.classList.toggle('hidden', isLoggedIn);
    loginPrompt.style.display = '';
  }

  // Build dynamic sidebar navigation based on role
  if (isLoggedIn && authNav) {
    buildSidebarNav(authNav, role);
  }

  // Render Demo Role Switcher (only for demo accounts)
  if (isLoggedIn && demoRoleSwitcher) {
    renderDemoRoleSwitcher(demoRoleSwitcher, role);
  }

  // Update user info in sidebar
  if (isLoggedIn) {
    const session = getSession();
    if (session?.user) {
      const userName = document.getElementById('user-name');
      const userAvatar = document.getElementById('user-avatar');
      const userRole = document.getElementById('user-role');
      if (userName) userName.textContent = session.user.name;
      if (userAvatar) {
        userAvatar.textContent = session.user.name.charAt(0).toUpperCase();
      }
      if (userRole) {
        const roleLabels = {
          student: t('roleStudent'),
          advisor: t('roleAdvisor'),
          counselor: t('roleCounselor'),
          admin: t('roleAdmin')
        };
        userRole.textContent = roleLabels[session.user.role] || t('roleStudent');
      }
    }
  }

  syncSidebarRoleLabels();

  // Update active nav item
  updateActiveNavItem();
}

/**
 * Build sidebar navigation items based on user role
 * @param {HTMLElement} authNav - Auth nav ul element
 * @param {string} role - User role
 */

function syncSidebarRoleLabels() {
  const isEn = t('navTasks') === 'Tasks' || getLanguage() === 'en';
  const demoSelect = document.getElementById('demo-role-select');
  if (demoSelect) {
    const studentOpt = demoSelect.querySelector('option[value="student"]');
    const targetOptText = isEn ? 'Demo Student' : 'Mahasiswa Demo';
    if (studentOpt && studentOpt.textContent.trim() !== targetOptText) {
      studentOpt.textContent = targetOptText;
    }
  }
  const userRoleEl = document.getElementById('user-role');
  if (userRoleEl) {
    const raw = (userRoleEl.textContent || '').trim();
    if (/^(mahasiswa(\s+demo)?|student|demo\s+student)$/i.test(raw)) {
      const targetRoleText = isEn ? 'Student' : 'Mahasiswa';
      if (raw !== targetRoleText) {
        userRoleEl.textContent = targetRoleText;
      }
    }
  }
}

function buildSidebarNav(authNav, role) {
  const navConfigs = {
    student: [
      { path: '/dashboard', icon: 'dashboard', label: 'navDashboard', fallback: 'Dashboard' },
      { path: '/tasks', icon: 'tasks', label: 'navTasks', fallback: 'Tugas' },
      { path: '/courses', icon: 'courses', label: 'navCourses', fallback: 'Mata Kuliah' },
      { path: '/availability', icon: 'availability', label: 'navAvailability', fallback: 'Ketersediaan' },
      { path: '/analysis', icon: 'analysis', label: 'navAnalysis', fallback: 'Analisis Beban' },
      { path: '/calendar', icon: 'calendar', label: 'navCalendar', fallback: 'Kalender' },
      { path: '/recommendations', icon: 'recommendations', label: 'navRecommendations', fallback: 'Rekomendasi' },
      { path: '/history', icon: 'history', label: 'navHistory', fallback: 'Riwayat' },
      { path: '/reflection', icon: 'reflection', label: 'navReflection', fallback: 'Refleksi Mingguan' },
      { path: '/goals', icon: 'target', label: 'navGoals', fallback: 'Target Diri' },
      { path: '/support', icon: 'help', label: 'navSupport', fallback: 'Layanan & Booking' },
      { path: '/advisor-connect', icon: 'users', label: 'navAdvisorConnect', fallback: 'Academic Advisor' }
    ],
    advisor: [
      { path: '/advisor', icon: 'users', label: 'navAdvisorPortal', fallback: 'Portal Advisor' }
    ],
    counselor: [
      { path: '/counselor', icon: 'calendar', label: 'navCounselorPortal', fallback: 'Portal Counselor' }
    ],
    admin: [
      { path: '/admin', icon: 'admin', label: 'navAdminPortal', fallback: 'Portal Admin' }
    ]
  };

  const items = navConfigs[role] || navConfigs.student;

  authNav.innerHTML = items.map(item => `
    <li>
      <a href="#${item.path}" class="sidebar-link" data-nav="${item.path}" role="menuitem">
        ${ICONS[item.icon] || ICONS.dashboard}
        <span data-i18n="${item.label}">${item.fallback}</span>
      </a>
    </li>
  `).join('');

  translateDOM();
}

/**
 * Render Demo Role Switcher widget in sidebar
 * @param {HTMLElement} container - Demo role switcher container
 * @param {string} currentRole - Current user role
 */
function renderDemoRoleSwitcher(container, currentRole) {
  const session = getSession();
  const demoEmails = ['student@demo.com', 'advisor@swbcs.demo', 'counselor@swbcs.demo', 'admin@swbcs.demo'];
  const isDemo = session?.isDemo === true || !!session?.demoWorkspaceId || demoEmails.includes(session?.user?.email);

  if (!isDemo) {
    container.hidden = true;
    container.style.display = 'none';
    container.classList.add('hidden');
    return;
  }

  const roles = [
    { value: 'student', label: getLanguage() === 'en' ? 'Demo Student' : 'Mahasiswa Demo', fallback: getLanguage() === 'en' ? 'Demo Student' : 'Mahasiswa Demo' },
    { value: 'advisor', label: 'Academic Advisor', fallback: 'Academic Advisor' },
    { value: 'counselor', label: 'Counselor', fallback: 'Counselor' },
    { value: 'admin', label: 'Student Support Admin', fallback: 'Student Support Admin' }
  ];

  container.hidden = false;
  container.style.display = 'block';
  container.classList.remove('hidden');
  container.innerHTML = `
    <label for="demo-role-select" class="demo-role-switcher-label" data-i18n="switchDemoRole">Ganti Peran Demo</label>
    <select id="demo-role-select" class="demo-role-select">
      ${roles.map(r => `
        <option value="${r.value}" ${r.value === currentRole ? 'selected' : ''}>${r.fallback}</option>
      `).join('')}
    </select>
  `;

  const select = container.querySelector('#demo-role-select');
  if (select) {
    select.addEventListener('change', async (e) => {
      const selectedRole = e.target.value;
      if (selectedRole !== currentRole) {
        const { switchDemoRole } = await import('./auth.js');
        const { initStore } = await import('./store.js');
        await switchDemoRole(selectedRole);
        await initStore();

        // Update sidebar nav before navigating so menu matches new role
        updateSidebarNav(true, selectedRole);

        // Navigate to default route for the new role
        const defaultRoutes = {
          'student': '/dashboard',
          'advisor': '/advisor',
          'counselor': '/counselor',
          'admin': '/admin'
        };
        navigate(defaultRoutes[selectedRole] || '/dashboard');
      }
    });
  }
}

/**
 * Update active nav item based on current route
 * Uses only aria-current="page" for active indication (no .active class)
 */
function updateActiveNavItem() {
  const path = window.location.hash.replace(/^#/, '').split('?')[0];
  const currentPath = path.startsWith('/') ? path : '/' + path;

  document.querySelectorAll('.sidebar-link').forEach(link => {
    const navPath = link.getAttribute('data-nav');
    const isActive = navPath === currentPath || (currentPath.startsWith(navPath) && navPath !== '/');
    if (isActive) {
      link.setAttribute('aria-current', 'page');
    } else {
      link.removeAttribute('aria-current');
    }
  });
}

/**
 * Update topbar page title based on current route
 * Also sets the icon from ICONS map to match the nav item
 */
export function updateTopbarPageTitle() {
  const titleEl = document.querySelector('.topbar-page-title');
  if (!titleEl) return;

  const route = getCurrentRoute();
  if (!route) {
    titleEl.innerHTML = '';
    return;
  }

  // Map routes to title keys and icon keys
  const titleKeys = {
    '/dashboard': { key: 'navDashboard', icon: 'dashboard' },
    '/tasks': { key: 'navTasks', icon: 'tasks' },
    '/courses': { key: 'navCourses', icon: 'courses' },
    '/availability': { key: 'navAvailability', icon: 'availability' },
    '/analysis': { key: 'navAnalysis', icon: 'analysis' },
    '/calendar': { key: 'navCalendar', icon: 'calendar' },
    '/recommendations': { key: 'navRecommendations', icon: 'recommendations' },
    '/history': { key: 'navHistory', icon: 'history' },
    '/reflection': { key: 'navReflection', icon: 'reflection' },
    '/goals': { key: 'navGoals', icon: 'target' },
    '/support': { key: 'navSupport', icon: 'help' },
    '/advisor-connect': { key: 'navAdvisorConnect', icon: 'users' },
    '/advisor': { key: 'navAdvisorPortal', icon: 'users' },
    '/counselor': { key: 'navCounselorPortal', icon: 'calendar' },
    '/admin': { key: 'navAdminPortal', icon: 'admin' },
    '/admin/users': { key: 'navAdmin', icon: 'admin' },
    '/admin/settings': { key: 'navAdmin', icon: 'admin' },
    '/admin/data': { key: 'navAdmin', icon: 'admin' },
  };

  const match = titleKeys[route.path] || titleKeys[route.path.split('/')[1]] || { key: '', icon: '' };
  const iconHtml = match.icon ? getIcon(match.icon) : '';
  const text = match.key ? t(match.key) : '';
  titleEl.innerHTML = iconHtml ? `<span class="topbar-page-title-icon">${iconHtml}</span><span>${text}</span>` : text;
}

/**
 * Navigate to a route
 * @param {string} path - Target path
 * @param {Object} options - Navigation options
 */
export function navigate(path, options = {}) {
  if (isNavigating && !options.force) return;

  const normalizedPath = path.startsWith('/') ? path : '/' + path;
  const hash = `#${normalizedPath}`;

  if (options.replace) {
    history.replaceState(null, '', hash);
  } else {
    history.pushState(null, '', hash);
  }

  handleRouteChange();
}

/**
 * Handle route change (internal)
 */
async function handleRouteChange() {
  if (isNavigating) return;
  isNavigating = true;

  const hash = window.location.hash;
  const path = parseHash(hash);
  const route = matchRoute(path);

  // Default to landing if no match
  const matchedRoute = route || { ...ROUTES['/'], path: '/' };

  // Check access
  if (!checkAccess(matchedRoute)) {
    const redirectPath = getRedirectPath(matchedRoute);
    if (redirectPath !== path) {
      navigate(redirectPath, { replace: true });
      isNavigating = false;
      return;
    }
  }

  // Redirect logged-in users from landing page to dashboard
  const session = getSession();
  const isLoggedIn = !!session?.user;
  if (isLoggedIn && matchedRoute.path === '/') {
    console.log('[Router] Logged-in user accessing landing, redirecting to dashboard');
    navigate('/dashboard', { replace: true });
    isNavigating = false;
    return;
  }

  // Apply shell (rebuilds root if layout type changed)
  const shellChanged = applyShell(matchedRoute);

  // Update sidebar nav for auth shell
  if (!shellChanged || getLayoutType(matchedRoute) === 'auth') {
    updateSidebarNav(isLoggedIn, session?.user?.role);
  }

  // Store previous route for transition
  const previousRoute = currentRoute;
  currentRoute = matchedRoute;

  // Load and render view
  try {
    await renderView(matchedRoute, previousRoute);
    translateDOM();
  } catch (error) {
    console.error('[Router] View render error:', error);
    showToast('error', 'Navigation Error', 'Failed to load page. Please try again.');
  }

  isNavigating = false;

  // Update topbar page title
  updateTopbarPageTitle();

  // Notify listeners
  routeListeners.forEach(listener => {
    try {
      listener(matchedRoute, previousRoute);
    } catch (e) {
      console.error('[Router] Listener error:', e);
    }
  });
}

/**
 * Render view for route
 * @param {Object} route - Route definition
 * @param {Object} previousRoute - Previous route
 */
async function renderView(route, previousRoute) {
  const viewName = route.view;
  const container = document.getElementById('app-view');

  if (!container) {
    console.error('[Router] View container not found');
    return;
  }

  console.log(`[Router] Rendering view: ${viewName} (${route.path})`);

  // Show loading state
  container.innerHTML = `
    <div class="page-loading view-loading" role="status" aria-label="Loading page">
      <div class="loading-spinner"></div>
      <span>${t('loading')}</span>
    </div>
  `;

  try {
    // Dynamic import view module with timeout
    let viewModule;
    try {
      console.log(`[Router] importing ${viewName}`);
      viewModule = await Promise.race([
        import(`./views/${viewName}.js`),
        createRenderTimeout(RENDER_TIMEOUT_MS, `View import timeout: ${viewName}`)
      ]);
      console.log(`[Router] module loaded, exports: ${Object.keys(viewModule).join(', ')}`);
    } catch (importError) {
      console.error(`[Router] Failed to load view: ${viewName}`, importError);
      throw importError;
    }

    // Call view render function with timeout
    if (typeof viewModule.render === 'function') {
      // Add page transition class
      container.classList.add('page');

      // Small delay for transition
      await new Promise(r => setTimeout(r, 50));

      try {
        console.log(`[Router] calling render for ${viewName}`);
        await Promise.race([
          viewModule.render(container, route, previousRoute),
          createRenderTimeout(RENDER_TIMEOUT_MS, `View render timeout: ${viewName}`)
        ]);
        console.log(`[Router] render done for ${viewName}`);

        // Dev guard: scan for unreplaced i18n placeholders like {count}, {hours}, etc.
        if (typeof process === 'undefined' || process.env.NODE_ENV !== 'production') {
          const unreplaced = container.querySelectorAll('*');
          unreplaced.forEach(el => {
            const text = el.textContent || '';
            const matches = text.match(/\{[A-Za-z_]+\}/g);
            if (matches) {
              matches.forEach(m => console.error(`[i18n] Unreplaced placeholder ${m} in ${viewName} (${route.path})`, el));
            }
          });
        }
      } catch (renderError) {
        console.error(`[Router] View render error: ${viewName}`, renderError);
        throw renderError;
      }

      // Initialize view if needed
      if (typeof viewModule.init === 'function') {
        try {
          console.log(`[Router] calling init for ${viewName}`);
          await Promise.race([
            viewModule.init(container, route),
            createRenderTimeout(RENDER_TIMEOUT_MS, `View init timeout: ${viewName}`)
          ]);
          console.log(`[Router] init done for ${viewName}`);
        } catch (initError) {
          console.error(`[Router] View init error: ${viewName}`, initError);
          // Don't throw for init errors, just log - view is already rendered
        }
      }
    } else {
      const error = new Error(`View ${viewName} has no render function`);
      console.error(`[Router] ${error.message}`);
      throw error;
    }

    currentView = viewName;

    // Scroll to top
    window.scrollTo(0, 0);

    // Announce route change for accessibility
    announceRouteChange(route);

    console.log(`[Router] Rendered: ${viewName} (${route.path})`);
  } catch (error) {
    // Show error state in container
    console.error(`[Router] Error in renderView for ${viewName}:`, error);
    try {
      await showViewError(container, viewName, error, route);
    } catch (e) {
      // Fallback: directly replace spinner with error message
      console.error('[Router] showViewError failed:', e);
      container.innerHTML = `
        <div class="page-error" role="alert">
          <h2>${t('pageLoadError')}</h2>
          <p>${escapeHtml(error.message)}</p>
          <button class="btn btn-primary" onclick="location.reload()">${t('reloadPage')}</button>
        </div>
      `;
    }
    throw error; // Re-throw for handleRouteChange to catch
  } finally {
    // Safety net: if spinner is still there after 100ms, replace it
    setTimeout(() => {
      const spinner = container.querySelector('.page-loading, .view-loading');
      if (spinner) {
        console.warn('[Router] Spinner still present, removing via finally');
        spinner.remove();
      }
    }, 100);
  }
}

/**
 * Show error state in view container
 * @param {HTMLElement} container - View container
 * @param {string} viewName - Name of view that failed
 * @param {Error} error - Error that occurred
 * @param {Object} route - Current route
 */
async function showViewError(container, viewName, error, route) {
  const session = getSession();
  const isLoggedIn = !!session?.user;
  const homeBtnText = isLoggedIn ? t('goToDashboard') : t('goToHome');
  const homeBtnPath = isLoggedIn ? '/dashboard' : '/';

  container.innerHTML = `
    <div class="page-error" role="alert">
      <svg class="page-error-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="64" height="64">
        <circle cx="12" cy="12" r="10"></circle>
        <line x1="15" y1="9" x2="9" y2="15"></line>
        <line x1="9" y1="9" x2="15" y2="15"></line>
      </svg>
      <h2 class="page-error-title">${t('pageLoadError')}</h2>
      <p class="page-error-message">${t('pageLoadErrorDesc')}: <code>${escapeHtml(error.message)}</code></p>
      <details class="error-details">
        <summary>${t('errorDetails')}</summary>
        <pre class="error-stack">${escapeHtml(error.stack || 'No stack trace available')}</pre>
      </details>
      <div class="error-actions">
        <button class="btn btn-primary" onclick="navigate('${homeBtnPath}')">${homeBtnText}</button>
        <button class="btn btn-secondary" onclick="location.reload()">${t('reloadPage')}</button>
      </div>
    </div>
  `;
}

/**
 * Announce route change to screen readers
 * @param {Object} route - Current route
 */
function announceRouteChange(route) {
  const liveRegion = document.getElementById('live-region');
  if (liveRegion) {
    const viewTitles = {
      landing: t('appName'),
      auth: route.meta?.mode === 'register' ? t('register') : t('login'),
      dashboard: t('dashboard'),
      tasks: t('tasks'),
      courses: t('courses'),
      availability: t('availability'),
      analysis: t('workloadAnalysis'),
      calendar: t('calendar'),
      recommendations: t('recommendations'),
      history: t('history'),
      reflection: t('weeklyReflection'),
      admin: t('adminPanel'),
      about: t('about')
    };
    liveRegion.textContent = viewTitles[route.view] || route.view;
  }
}

/**
 * Subscribe to route changes
 * @param {Function} listener - Callback(route, previousRoute)
 * @returns {Function} Unsubscribe function
 */
export function onRouteChange(listener) {
  routeListeners.add(listener);
  return () => routeListeners.delete(listener);
}

/**
 * Get current route
 * @returns {Object|null} Current route
 */
export function getCurrentRoute() {
  return currentRoute;
}

/**
 * Get current view name
 * @returns {string|null} Current view
 */
export function getCurrentView() {
  return currentView;
}

/**
 * Check if current route matches path
 * @param {string} path - Path to check
 * @returns {boolean}
 */
export function isCurrentRoute(path) {
  return currentRoute?.path === path;
}

/**
 * Get route parameter
 * @param {string} name - Parameter name
 * @returns {string|undefined}
 */
export function getRouteParam(name) {
  return currentRoute?.params?.[name];
}

/**
 * Initialize router
 */
export function initRouter() {

  if (!window.__swbcsSidebarRoleObserver) {
    window.__swbcsSidebarRoleObserver = true;
    const obs = new MutationObserver(() => syncSidebarRoleLabels());
    const startObs = () => {
      const sidebar = document.querySelector('.app-sidebar');
      if (sidebar) {
        obs.observe(sidebar, { childList: true, subtree: true, characterData: true });
        syncSidebarRoleLabels();
      }
    };
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', startObs);
    } else {
      startObs();
    }
  }


  if (typeof window !== 'undefined' && !window.__swbcsLangListenerBound) {
    window.__swbcsLangListenerBound = true;
    window.addEventListener('swbcs:language-changed', async () => {
      try {
        translateDOM();
        updateTopbarPageTitle();

        const isEn = getLanguage() === 'en';
        const roleLabels = {
          student: isEn ? 'Demo Student' : 'Mahasiswa Demo',
          advisor: isEn ? 'Demo Advisor' : 'Dosen Wali Demo',
          counselor: isEn ? 'Demo Counselor' : 'Konselor Demo',
          admin: isEn ? 'Demo Admin' : 'Admin Demo'
        };
        document.querySelectorAll('[data-action="load-sample"]').forEach(btn => { const lbl = t('sampleDataShort'); btn.textContent = lbl; btn.title = lbl; });
        document.querySelectorAll('select option').forEach(opt => {
          if (roleLabels[opt.value] && /demo/i.test(opt.textContent || '')) {
            opt.textContent = roleLabels[opt.value];
          }
        });
        const activeRoute = getCurrentRoute();
        if (activeRoute) {
          const scrollY = window.scrollY;
          await renderView(activeRoute, null);
          translateDOM();
          updateTopbarPageTitle();
          window.scrollTo(0, scrollY);
          requestAnimationFrame(() => window.scrollTo(0, scrollY));
        }
      } catch (err) {
        console.error('Language re-render error:', err);
      }
    });
  }

  // Handle hash changes
  window.addEventListener('hashchange', handleRouteChange);

  // Handle initial load
  handleRouteChange();

  // Handle browser back/forward
  window.addEventListener('popstate', handleRouteChange);

  // Expose navigate globally for inline onclick handlers
  window.navigate = navigate;

  console.log('[Router] Initialized');
}

/**
 * Get all defined routes (for navigation menus)
 * @returns {Object} Route definitions
 */
export function getRoutes() {
  return { ...ROUTES };
}

/**
 * Check if route requires auth
 * @param {string} path - Route path
 * @returns {boolean}
 */
export function requiresAuth(path) {
  const route = ROUTES[path];
  return route?.auth === true;
}

/**
 * Check if route requires admin role
 * @param {string} path - Route path
 * @returns {boolean}
 */
export function requiresAdmin(path) {
  const route = ROUTES[path];
  return route?.role === 'admin';
}