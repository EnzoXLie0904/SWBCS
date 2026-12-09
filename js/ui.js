/**
 * AOEWS UI Utilities
 * Toast notifications, modals, confirm dialogs, and helpers
 */

import { navigate } from './router.js';

// Toast container
let toastContainer = null;

/**
 * Initialize toast container
 */
function initToastContainer() {
  if (toastContainer) return toastContainer;

  toastContainer = document.createElement('div');
  toastContainer.id = 'toast-container';
  toastContainer.className = 'toast-container';
  toastContainer.setAttribute('role', 'region');
  toastContainer.setAttribute('aria-label', 'Notifications');
  toastContainer.setAttribute('aria-live', 'polite');
  document.body.appendChild(toastContainer);

  return toastContainer;
}

/**
 * Show toast notification
 * @param {string} type - Toast type: success, error, warning, info
 * @param {string} title - Toast title
 * @param {string} message - Toast message
 * @param {number} duration - Duration in ms (0 = persistent)
 * @returns {HTMLElement} Toast element
 */
export function showToast(type, title, message, duration = 5000) {
  const container = initToastContainer();

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.setAttribute('role', 'alert');
  toast.setAttribute('aria-live', 'assertive');

  const icons = {
    success: `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="24" height="24"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>`,
    error: `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="24" height="24"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg>`,
    warning: `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="24" height="24"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>`,
    info: `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="24" height="24"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>`
  };

  toast.innerHTML = `
    <div class="toast-icon">${icons[type] || icons.info}</div>
    <div class="toast-content">
      <div class="toast-title">${escapeHtml(title)}</div>
      <p class="toast-message">${escapeHtml(message)}</p>
    </div>
    <button class="toast-close" aria-label="Dismiss">
      <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
    </button>
  `;

  const closeBtn = toast.querySelector('.toast-close');
  closeBtn.addEventListener('click', () => removeToast(toast));

  container.appendChild(toast);

  // Trigger animation
  requestAnimationFrame(() => {
    toast.style.animation = 'slideInRight 0.3s cubic-bezier(0.34, 1.56, 0.64, 1) forwards';
  });

  // Auto remove
  if (duration > 0) {
    setTimeout(() => removeToast(toast), duration);
  }

  return toast;
}

/**
 * Remove toast with animation
 * @param {HTMLElement} toast - Toast element
 */
function removeToast(toast) {
  if (toast.classList.contains('removing')) return;

  toast.classList.add('removing');
  toast.style.animation = 'fadeOut 0.2s forwards';

  toast.addEventListener('animationend', () => {
    toast.remove();
  }, { once: true });
}

/**
 * Show confirmation dialog
 * Can be called with either:
 * - confirmDialog(message, title) - positional args (legacy)
 * - confirmDialog({ title, message, confirmText, cancelText, type }) - options object
 * @returns {Promise<boolean>} User confirmed
 */
export function confirmDialog(messageOrOptions, titleOrUndefined) {
  return new Promise((resolve) => {
    let options;

    // Support both positional args (message, title) and options object
    if (typeof messageOrOptions === 'object' && messageOrOptions !== null) {
      options = messageOrOptions;
    } else {
      // Legacy: confirmDialog(message, title)
      options = {
        title: titleOrUndefined || 'Confirm',
        message: messageOrOptions || 'Are you sure?',
        confirmText: 'Confirm',
        cancelText: 'Cancel',
        type: 'warning'
      };
    }

    const {
      title = 'Confirm',
      message = 'Are you sure?',
      confirmText = 'Confirm',
      cancelText = 'Cancel',
      type = 'warning' // warning, danger, info
    } = options;

    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.innerHTML = `
      <div class="modal modal-sm">
        <div class="modal-header">
          <h3 class="modal-title">${escapeHtml(title)}</h3>
        </div>
        <div class="modal-body">
          <p>${escapeHtml(message)}</p>
        </div>
        <div class="modal-footer">
          <button class="btn btn-secondary" data-action="cancel">${escapeHtml(cancelText)}</button>
          <button class="btn btn-${type === 'danger' ? 'danger' : 'primary'}" data-action="confirm">${escapeHtml(confirmText)}</button>
        </div>
      </div>
    `;

    const close = (result) => {
      overlay.classList.remove('open');
      setTimeout(() => overlay.remove(), 200);
      resolve(result);
    };

    overlay.querySelector('[data-action="confirm"]').addEventListener('click', () => close(true));
    overlay.querySelector('[data-action="cancel"]').addEventListener('click', () => close(false));

    // Close on overlay click
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) close(false);
    });

    // Close on Escape
    const handleEscape = (e) => {
      if (e.key === 'Escape') {
        close(false);
        document.removeEventListener('keydown', handleEscape);
      }
    };
    document.addEventListener('keydown', handleEscape);

    document.body.appendChild(overlay);

    // Trigger animation
    requestAnimationFrame(() => overlay.classList.add('open'));

    // Focus confirm button
    setTimeout(() => {
      overlay.querySelector('[data-action="confirm"]').focus();
    }, 100);
  });
}

/**
 * Show prompt dialog
 * @param {Object} options - Dialog options
 * @returns {Promise<string|null>} User input or null if cancelled
 */
export function promptDialog(options) {
  return new Promise((resolve) => {
    const {
      title = 'Input',
      message = '',
      placeholder = '',
      defaultValue = '',
      confirmText = 'OK',
      cancelText = 'Cancel',
      inputType = 'text',
      validator = null
    } = options;

    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.innerHTML = `
      <div class="modal modal-sm">
        <div class="modal-header">
          <h3 class="modal-title">${escapeHtml(title)}</h3>
        </div>
        <div class="modal-body">
          ${message ? `<p>${escapeHtml(message)}</p>` : ''}
          <div class="form-group">
            <input type="${inputType}" class="form-input" id="prompt-input" placeholder="${escapeHtml(placeholder)}" value="${escapeHtml(defaultValue)}" autofocus>
            <div class="form-error" id="prompt-error" style="display:none;"></div>
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn btn-secondary" data-action="cancel">${escapeHtml(cancelText)}</button>
          <button class="btn btn-primary" data-action="confirm" disabled>${escapeHtml(confirmText)}</button>
        </div>
      </div>
    `;

    const input = overlay.querySelector('#prompt-input');
    const errorEl = overlay.querySelector('#prompt-error');
    const confirmBtn = overlay.querySelector('[data-action="confirm"]');

    const validate = () => {
      const value = input.value.trim();
      if (validator) {
        const result = validator(value);
        if (result !== true) {
          errorEl.textContent = result;
          errorEl.style.display = 'block';
          confirmBtn.disabled = true;
          return false;
        }
      }
      errorEl.style.display = 'none';
      confirmBtn.disabled = !value;
      return true;
    };

    input.addEventListener('input', validate);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !confirmBtn.disabled) {
        confirmBtn.click();
      }
    });

    const close = (result) => {
      overlay.classList.remove('open');
      setTimeout(() => overlay.remove(), 200);
      resolve(result);
    };

    overlay.querySelector('[data-action="confirm"]').addEventListener('click', () => close(input.value.trim()));
    overlay.querySelector('[data-action="cancel"]').addEventListener('click', () => close(null));

    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) close(null);
    });

    const handleEscape = (e) => {
      if (e.key === 'Escape') {
        close(null);
        document.removeEventListener('keydown', handleEscape);
      }
    };
    document.addEventListener('keydown', handleEscape);

    document.body.appendChild(overlay);

    requestAnimationFrame(() => overlay.classList.add('open'));

    setTimeout(() => {
      input.focus();
      validate();
    }, 100);
  });
}

/**
 * Show modal with custom content
 * Supports both legacy API (content) and extended API (body, actions, onAction)
 * @param {Object} options - Modal options
 * @returns {Promise<HTMLElement>} Modal element
 */
export function showModal(options) {
  return new Promise((resolve) => {
    const {
      title = '',
      content = '',           // Legacy: raw HTML content for modal-body
      body = '',              // Extended: form/body HTML content
      size = 'md',            // sm, md, lg, xl, full
      showClose = true,
      onClose = null,
      actions = [],           // Extended: array of {label, action, variant, data}
      onAction = null         // Extended: callback(action, data)
    } = options;

    // Use body if provided (extended API), otherwise fall back to content (legacy)
    const modalBody = body || content;

    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';

    // Build footer with actions if provided
    let footerHtml = '';
    if (actions.length > 0) {
      footerHtml = `
        <div class="modal-footer">
          ${actions.map(action => `
            <button class="btn btn-${action.variant || 'secondary'}"
                    data-action="${escapeHtml(action.action)}"
                    ${action.data ? `data-action-data='${escapeHtml(JSON.stringify(action.data))}'` : ''}>
              ${escapeHtml(action.label)}
            </button>
          `).join('')}
        </div>
      `;
    }

    overlay.innerHTML = `
      <div class="modal modal-${size}">
        ${title ? `
        <div class="modal-header">
          <h3 class="modal-title">${escapeHtml(title)}</h3>
          ${showClose ? '<button class="modal-close" aria-label="Close"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg></button>' : ''}
        </div>` : ''}
        <div class="modal-body">${modalBody}</div>
        ${footerHtml}
      </div>
    `;

    const modal = overlay.querySelector('.modal');

    const close = () => {
      overlay.classList.remove('open');
      setTimeout(() => overlay.remove(), 200);
      if (onClose) onClose();
    };

    // Handle close button
    const closeBtn = overlay.querySelector('.modal-close');
    if (closeBtn) {
      closeBtn.addEventListener('click', close);
    }

    // Handle action buttons
    if (actions.length > 0 && onAction) {
      overlay.querySelectorAll('[data-action]').forEach(btn => {
        btn.addEventListener('click', async (e) => {
          const action = e.currentTarget.dataset.action;
          let data = null;
          try {
            data = e.currentTarget.dataset.actionData ? JSON.parse(e.currentTarget.dataset.actionData) : null;
          } catch (err) {
            data = null;
          }
          const result = await onAction(action, data);
          // Only close modal if onAction doesn't return false (e.g., validation failed)
          if (result !== false && action !== 'close') {
            close();
          }
        });
      });
    } else if (actions.length > 0) {
      // If no onAction, just close on any action button click
      overlay.querySelectorAll('[data-action]').forEach(btn => {
        btn.addEventListener('click', () => close());
      });
    }

    // Close on overlay click
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) close();
    });

    // Close on Escape
    const handleEscape = (e) => {
      if (e.key === 'Escape') {
        close();
        document.removeEventListener('keydown', handleEscape);
      }
    };
    document.addEventListener('keydown', handleEscape);

    document.body.appendChild(overlay);

    requestAnimationFrame(() => overlay.classList.add('open'));

    resolve(modal);
  });
}

/**
 * Close all modals
 */
export function closeAllModals() {
  document.querySelectorAll('.modal-overlay').forEach(overlay => {
    overlay.classList.remove('open');
    setTimeout(() => overlay.remove(), 200);
  });
}

/**
 * Escape HTML to prevent XSS
 * @param {string} str - String to escape
 * @returns {string} Escaped string
 */
export function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Create element with attributes and children
 * @param {string} tag - Tag name
 * @param {Object} attrs - Attributes
 * @param {Array|string|HTMLElement} children - Children
 * @returns {HTMLElement} Created element
 */
export function createElement(tag, attrs = {}, children = []) {
  const el = document.createElement(tag);

  Object.entries(attrs).forEach(([key, value]) => {
    if (key === 'class') {
      el.className = value;
    } else if (key === 'style' && typeof value === 'object') {
      Object.assign(el.style, value);
    } else if (key.startsWith('on') && typeof value === 'function') {
      el.addEventListener(key.slice(2).toLowerCase(), value);
    } else if (key === 'dataset') {
      Object.entries(value).forEach(([k, v]) => el.dataset[k] = v);
    } else {
      el.setAttribute(key, value);
    }
  });

  const childArray = Array.isArray(children) ? children : [children];
  childArray.forEach(child => {
    if (child instanceof HTMLElement) {
      el.appendChild(child);
    } else if (child !== null && child !== undefined) {
      el.appendChild(document.createTextNode(String(child)));
    }
  });

  return el;
}

/**
 * Format number with thousand separators
 * @param {number} num - Number
 * @param {string} locale - Locale
 * @returns {string} Formatted number
 */
export function formatNumber(num, locale = 'id-ID') {
  return new Intl.NumberFormat(locale).format(num);
}

/**
 * Debounce function
 * @param {Function} fn - Function to debounce
 * @param {number} delay - Delay in ms
 * @returns {Function} Debounced function
 */
export function debounce(fn, delay) {
  let timeoutId;
  return (...args) => {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => fn(...args), delay);
  };
}

/**
 * Throttle function
 * @param {Function} fn - Function to throttle
 * @param {number} limit - Limit in ms
 * @returns {Function} Throttled function
 */
export function throttle(fn, limit) {
  let inThrottle;
  return (...args) => {
    if (!inThrottle) {
      fn(...args);
      inThrottle = true;
      setTimeout(() => inThrottle = false, limit);
    }
  };
}

/**
 * Generate unique ID for DOM elements
 * @returns {string} Unique ID
 */
let idCounter = 0;
export function uniqueId(prefix = 'id') {
  return `${prefix}-${++idCounter}-${Date.now().toString(36)}`;
}

/**
 * Check if element is in viewport
 * @param {HTMLElement} el - Element
 * @param {number} threshold - Threshold (0-1)
 * @returns {boolean}
 */
export function isInViewport(el, threshold = 0) {
  const rect = el.getBoundingClientRect();
  const windowHeight = window.innerHeight || document.documentElement.clientHeight;
  const windowWidth = window.innerWidth || document.documentElement.clientWidth;

  const vertInView = (rect.top <= windowHeight * (1 - threshold)) && ((rect.top + rect.height) >= windowHeight * threshold);
  const horInView = (rect.left <= windowWidth * (1 - threshold)) && ((rect.left + rect.width) >= windowWidth * threshold);

  return vertInView && horInView;
}

/**
 * Smooth scroll to element
 * @param {HTMLElement|string} target - Element or selector
 * @param {number} offset - Offset in px
 */
export function scrollToElement(target, offset = 0) {
  const el = typeof target === 'string' ? document.querySelector(target) : target;
  if (!el) return;

  const top = el.getBoundingClientRect().top + window.pageYOffset - offset;
  window.scrollTo({ top, behavior: 'smooth' });
}

/**
 * Copy text to clipboard
 * @param {string} text - Text to copy
 * @returns {Promise<boolean>} Success
 */
export async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    showToast('success', 'Copied', 'Text copied to clipboard');
    return true;
  } catch (e) {
    console.error('Copy failed:', e);
    showToast('error', 'Failed', 'Could not copy to clipboard');
    return false;
  }
}

/**
 * Download JSON file
 * @param {Object} data - Data to download
 * @param {string} filename - Filename
 */
export function downloadJSON(data, filename) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Trigger file input for import
 * @param {Function} callback - Callback with parsed JSON
 * @param {string} accept - Accept attribute
 */
export function importJSON(callback, accept = '.json') {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = accept;
  input.style.display = 'none';

  input.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    try {
      const text = await file.text();
      const data = JSON.parse(text);
      callback(data, null);
    } catch (error) {
      callback(null, error);
    }
  });

  document.body.appendChild(input);
  input.click();
  document.body.removeChild(input);
}

/**
 * Animate number counting up
 * @param {HTMLElement} element - Target element
 * @param {number} start - Start value
 * @param {number} end - End value
 * @param {number} duration - Duration in ms
 * @param {Function} formatter - Format function
 */
export function animateCountUp(element, start, end, duration = 1000, formatter = (n) => n) {
  const startTime = performance.now();

  function update(currentTime) {
    const elapsed = currentTime - startTime;
    const progress = Math.min(elapsed / duration, 1);

    // Easing: ease-out
    const eased = 1 - Math.pow(1 - progress, 3);

    const current = start + (end - start) * eased;
    element.textContent = formatter(current);

    if (progress < 1) {
      requestAnimationFrame(update);
    } else {
      element.textContent = formatter(end);
    }
  }

  requestAnimationFrame(update);
}

/**
 * Intersection Observer for scroll animations
 * @param {NodeList|HTMLElement[]} elements - Elements to observe
 * @param {Function} callback - Callback when visible
 * @param {Object} options - Observer options
 */
export function observeElements(elements, callback, options = {}) {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        callback(entry.target);
        observer.unobserve(entry.target);
      }
    });
  }, {
    rootMargin: '0px 0px -50px 0px',
    threshold: 0.1,
    ...options
  });

  const elArray = elements instanceof NodeList ? Array.from(elements) : elements;
  elArray.forEach(el => observer.observe(el));

  return observer;
}

/**
 * Get current theme
 * @returns {string} 'light' or 'dark'
 */
export function getTheme() {
  return document.documentElement.dataset.theme ||
    (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
}

/**
 * Set theme
 * @param {string} theme - 'light', 'dark', or 'system'
 */
export function setTheme(theme) {
  const root = document.documentElement;

  if (theme === 'system') {
    root.removeAttribute('data-theme');
  } else {
    root.setAttribute('data-theme', theme);
  }

  localStorage.setItem('aoews_theme', theme);
}

/**
 * Initialize theme from localStorage
 */
export function initTheme() {
  const saved = localStorage.getItem('aoews_theme') || 'system';
  setTheme(saved);
}

/**
 * Toggle theme
 */
export function toggleTheme() {
  const current = getTheme();
  const next = current === 'dark' ? 'light' : 'dark';
  setTheme(next);
  return next;
}

/**
 * Initialize UI components
 */
export function initUI() {
  // Initialize toast container
  initToastContainer();
  console.log('[UI] Initialized');
}