/**
 * SWBCS Auth View
 * Login and Registration forms with validation
 */

import { t } from '../i18n.js';
import { navigate } from '../router.js';
import { register, login, isAuthenticated, switchDemoRole, initDemoAccounts, ROLES } from '../auth.js';
import { showToast } from '../ui.js';
import { loadSampleData, resetAllData } from '../services/SeedData.js';
import { initStore } from '../store.js';

let currentMode = 'login';

export async function render(container, route) {
  currentMode = route.meta?.mode || 'login';
  const isEn = t('navTasks') === 'Tasks';
  const emailPlaceholder = isEn ? 'name@university.edu' : 'nama@universitas.ac.id';
  const passwordPlaceholder = currentMode === 'register'
    ? (isEn ? 'Minimum 8 characters' : 'Minimal 8 karakter')
    : (isEn ? 'Enter your password' : 'Masukkan kata sandi');
  const namePlaceholder = isEn ? 'e.g. Alex Pratama' : 'cth. Alex Pratama';
  const confirmPlaceholder = isEn ? 'Re-enter your password' : 'Ulangi kata sandi';
  const backHomeLabel = isEn ? 'Back to Home' : 'Kembali ke Beranda';
  const demoHint = isEn
    ? 'Explore SWBCS instantly with pre-loaded sample data'
    : 'Jelajahi SWBCS langsung dengan data contoh siap pakai';

  container.innerHTML = `
    <div class="auth-page">
      <div class="auth-shell">
        <div class="auth-top-nav">
          <a href="#/" class="auth-back-link">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="19" y1="12" x2="5" y2="12"></line><polyline points="12 19 5 12 12 5"></polyline></svg>
            <span>${backHomeLabel}</span>
          </a>
        </div>

        <div class="auth-card">
          <div class="auth-header">
            <div class="auth-logo" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" width="26" height="26">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
                <polyline points="9 12 11 14 15 10"></polyline>
              </svg>
            </div>
            <h1 class="auth-title">${currentMode === 'register' ? t('register') : t('login')}</h1>
            <p class="auth-subtitle">${currentMode === 'register' ? t('registerSubtitle') : t('loginSubtitle')}</p>
          </div>

          <form class="auth-form" id="auth-form" novalidate>
            ${currentMode === 'register' ? `
              <div class="form-group">
                <label for="name" class="form-label">${t('fullName')}</label>
                <input type="text" id="name" name="name" class="form-input" placeholder="${namePlaceholder}" autocomplete="name" required aria-required="true" aria-describedby="name-error">
                <span class="form-error" id="name-error" aria-live="polite"></span>
              </div>
            ` : ''}
            
            <div class="form-group">
              <label for="email" class="form-label">${t('email')}</label>
              <input type="email" id="email" name="email" class="form-input" placeholder="${emailPlaceholder}" autocomplete="email" required aria-required="true" aria-describedby="email-error">
              <span class="form-error" id="email-error" aria-live="polite"></span>
            </div>

            <div class="form-group">
              <label for="password" class="form-label">${t('password')}</label>
              <div class="password-input-wrapper">
                <input type="password" id="password" name="password" class="form-input" placeholder="${passwordPlaceholder}" autocomplete="${currentMode === 'register' ? 'new-password' : 'current-password'}" required aria-required="true" aria-describedby="password-error">
                <button type="button" class="password-toggle" aria-label="${t('togglePasswordVisibility')}" aria-pressed="false">
                  <svg class="icon icon-eye" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
                  <svg class="icon icon-eye-off" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18" style="display:none;"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>
                </button>
              </div>
              <span class="form-error" id="password-error" aria-live="polite"></span>
              ${currentMode === 'register' ? `
                <div class="password-strength" id="password-strength" aria-live="polite" hidden>
                  <div class="strength-bar"><div class="strength-fill"></div></div>
                  <span class="strength-text"></span>
                </div>
              ` : ''}
            </div>

            ${currentMode === 'register' ? `
              <div class="form-group">
                <label for="confirmPassword" class="form-label">${t('confirmPassword')}</label>
                <input type="password" id="confirmPassword" name="confirmPassword" class="form-input" placeholder="${confirmPlaceholder}" autocomplete="new-password" required aria-required="true" aria-describedby="confirm-error">
                <span class="form-error" id="confirm-error" aria-live="polite"></span>
              </div>
            ` : ''}

            <div class="form-group form-submit-group">
              <button type="submit" class="btn btn-primary btn-block auth-submit-btn" id="submit-btn">
                <span class="btn-text">${currentMode === 'register' ? t('register') : t('login')}</span>
                <span class="btn-loading" hidden>
                  <svg class="icon spinner" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18" aria-hidden="true"><circle cx="12" cy="12" r="10" stroke-opacity="0.25"></circle><path d="M12 2a10 10 0 0 1 10 10" stroke-linecap="round"></path></svg>
                  ${t('loading')}
                </span>
              </button>
            </div>
          </form>

          <div class="auth-divider">
            <span>${t('or')}</span>
          </div>

          <div class="auth-alternatives">
            ${currentMode === 'login' ? `
              <div class="demo-roles-box">
                <div class="demo-roles-header">
                  <p class="demo-roles-label">${t('quickDemoRoles')}</p>
                  <span class="demo-roles-hint">${demoHint}</span>
                </div>
                <div class="demo-roles-grid">
                  <button type="button" class="demo-role-card" data-demo-role="student">
                    <span class="demo-role-icon student">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
                    </span>
                    <span class="demo-role-name">${t('roleStudent')}</span>
                  </button>
                  <button type="button" class="demo-role-card" data-demo-role="advisor">
                    <span class="demo-role-icon advisor">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg>
                    </span>
                    <span class="demo-role-name">${t('roleAdvisor')}</span>
                  </button>
                  <button type="button" class="demo-role-card" data-demo-role="counselor">
                    <span class="demo-role-icon counselor">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>
                    </span>
                    <span class="demo-role-name">${t('roleCounselor')}</span>
                  </button>
                  <button type="button" class="demo-role-card" data-demo-role="admin">
                    <span class="demo-role-icon admin">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"></rect><line x1="8" y1="21" x2="16" y2="21"></line><line x1="12" y1="17" x2="12" y2="21"></line></svg>
                    </span>
                    <span class="demo-role-name">${t('roleAdmin')}</span>
                  </button>
                </div>
              </div>
            ` : `
              <div class="auth-register-tools">
                <button type="button" class="btn btn-outline btn-block" id="load-sample-btn">
                  <svg class="icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                    <polyline points="17 8 12 3 7 8"></polyline>
                    <line x1="12" y1="3" x2="12" y2="15"></line>
                  </svg>
                  ${t('loadSampleData')}
                </button>
                <button type="button" class="btn btn-ghost btn-block" id="reset-data-btn">
                  <svg class="icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                    <path d="M3 6h18"></path>
                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"></path>
                    <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                  </svg>
                  ${t('resetAllData')}
                </button>
              </div>
            `}
          </div>

          <p class="auth-switch">
            ${currentMode === 'login' ? t('noAccount') : t('hasAccount')} 
            <a href="#/${currentMode === 'login' ? 'register' : 'login'}" class="auth-switch-link" data-action="switch-mode">
              ${currentMode === 'login' ? t('register') : t('login')}
            </a>
          </p>
        </div>
      </div>
    </div>
  `;

  // Add event listeners
  const form = container.querySelector('#auth-form');
  const submitBtn = container.querySelector('#submit-btn');
  const passwordInput = container.querySelector('#password');
  const passwordToggle = container.querySelector('.password-toggle');
  const switchLink = container.querySelector('[data-action="switch-mode"]');

  // Password visibility toggle
  if (passwordToggle && passwordInput) {
    passwordToggle.addEventListener('click', () => {
      const isPassword = passwordInput.type === 'password';
      passwordInput.type = isPassword ? 'text' : 'password';
      passwordToggle.setAttribute('aria-pressed', isPassword);
      passwordToggle.querySelector('.icon-eye').style.display = isPassword ? 'none' : 'block';
      passwordToggle.querySelector('.icon-eye-off').style.display = isPassword ? 'block' : 'none';
    });
  }

  // Password strength meter (registration only)
  if (currentMode === 'register' && passwordInput) {
    const strengthContainer = container.querySelector('#password-strength');
    const strengthFill = container.querySelector('.strength-fill');
    const strengthText = container.querySelector('.strength-text');
    
    passwordInput.addEventListener('input', () => {
      const strength = calculatePasswordStrength(passwordInput.value);
      strengthContainer.hidden = false;
      strengthFill.style.width = `${strength.percent}%`;
      strengthFill.style.backgroundColor = strength.color;
      strengthText.textContent = strength.label;
      strengthText.style.color = strength.color;
    });
  }

  // Form submission
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const formData = new FormData(form);
    const data = Object.fromEntries(formData.entries());
    
    // Clear previous errors
    clearErrors(form);
    
    // Validate
    const errors = validateForm(data, currentMode);
    if (Object.keys(errors).length > 0) {
      showErrors(form, errors);
      return;
    }
    
    // Submit
    setLoading(submitBtn, true);
    
    try {
      let result;
      if (currentMode === 'register') {
        result = await register(data.name, data.email, data.password);
      } else {
        result = await login(data.email, data.password);
      }
      
      if (result.success) {
        showToast('success', t('success'), currentMode === 'register' ? t('registerSuccess') : t('loginSuccess'));
        navigate('/dashboard');
      } else {
        showToast('error', t('error'), result.message || t('authFailed'));
        if (result.field) {
          showFieldError(form, result.field, result.message);
        }
      }
    } catch (error) {
      console.error('[Auth] Error:', error);
      showToast('error', t('error'), t('unexpectedError'));
    } finally {
      setLoading(submitBtn, false);
    }
  });

  // Switch mode
  switchLink.addEventListener('click', (e) => {
    e.preventDefault();
    navigate(currentMode === 'login' ? '/register' : '/login');
  });

  // Demo login buttons
  const demoLoginBtn = container.querySelector('#demo-login-btn');
  if (demoLoginBtn) {
    demoLoginBtn.addEventListener('click', async () => {
      setLoading(demoLoginBtn, true);
      try {
        const result = await login('student@demo.com', 'demo123');
        if (result.success) {
          showToast('success', t('success'), t('loginSuccess'));
          navigate('/dashboard');
        } else {
          showToast('error', t('error'), result.message || t('authFailed'));
        }
      } catch (error) {
        showToast('error', t('error'), t('unexpectedError'));
      } finally {
        setLoading(demoLoginBtn, false);
      }
    });
  }

  const demoAdminBtn = container.querySelector('#demo-admin-btn');
  if (demoAdminBtn) {
    demoAdminBtn.addEventListener('click', async () => {
      setLoading(demoAdminBtn, true);
      try {
        const result = await login('admin@demo.com', 'admin123');
        if (result.success) {
          showToast('success', t('success'), t('loginSuccess'));
          navigate('/dashboard');
        } else {
          showToast('error', t('error'), result.message || t('authFailed'));
        }
      } catch (error) {
        showToast('error', t('error'), t('unexpectedError'));
      } finally {
        setLoading(demoAdminBtn, false);
      }
    });
  }

  // Demo role quick buttons
  const demoRoleButtons = container.querySelectorAll('[data-demo-role]');
  demoRoleButtons.forEach(btn => {
    btn.addEventListener('click', async () => {
      const role = btn.dataset.demoRole;
      setLoading(btn, true);
      try {
        await switchDemoRole(role);

        // Ensure demo accounts exist and seed data if needed
        await initDemoAccounts();
        const supportResourceRepo = (await import('../store.js')).supportResourceRepo;
        if (supportResourceRepo.getAll().length === 0) {
          await loadSampleData('20240001');
        }

        await initStore();

        const defaultRoutes = {
          'student': '/dashboard',
          'advisor': '/advisor',
          'counselor': '/counselor',
          'admin': '/admin'
        };
        // switchDemoRole() already shows a toast
        navigate(defaultRoutes[role] || '/dashboard');
      } catch (error) {
        console.error('[Auth] Demo role switch error:', error);
        showToast('error', t('error'), t('unexpectedError'));
      } finally {
        setLoading(btn, false);
      }
    });
  });

  // Load sample data
  const loadSampleBtn = container.querySelector('#load-sample-btn');
  if (loadSampleBtn) {
    loadSampleBtn.addEventListener('click', async () => {
      const session = await import('../storage.js').then(m => m.getSession());
      if (session?.user) {
        setLoading(loadSampleBtn, true);
        try {
          await loadSampleData(session.user.id);
          showToast('success', t('success'), t('sampleDataLoaded'));
        } catch (error) {
          showToast('error', t('error'), t('sampleDataError'));
        } finally {
          setLoading(loadSampleBtn, false);
        }
      }
    });
  }

  // Reset data
  const resetDataBtn = container.querySelector('#reset-data-btn');
  if (resetDataBtn) {
    resetDataBtn.addEventListener('click', async () => {
      if (confirm(t('confirmResetData'))) {
        setLoading(resetDataBtn, true);
        try {
          resetAllData();
          showToast('success', t('success'), t('dataReset'));
        } catch (error) {
          showToast('error', t('error'), t('resetError'));
        } finally {
          setLoading(resetDataBtn, false);
        }
      }
    });
  }
}

function validateForm(data, mode) {
  const errors = {};

  if (mode === 'register') {
    if (!data.name || data.name.trim().length < 2) {
      errors.name = t('nameTooShort');
    }
  }

  if (!data.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
    errors.email = t('invalidEmail');
  }

  if (!data.password) {
    errors.password = t('requiredField');
  } else if (mode === 'register' && data.password.length < 8) {
    errors.password = t('passwordTooShort');
  }

  if (mode === 'register') {
    if (data.password !== data.confirmPassword) {
      errors.confirmPassword = t('passwordsDontMatch');
    }
  }

  return errors;
}

function calculatePasswordStrength(password) {
  let score = 0;
  if (password.length >= 8) score++;
  if (password.length >= 12) score++;
  if (/[A-Z]/.test(password)) score++;
  if (/[a-z]/.test(password)) score++;
  if (/[0-9]/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;
  
  const percent = Math.min((score / 6) * 100, 100);
  
  if (score <= 2) return { percent, color: '#E05A4A', label: t('passwordWeak') };
  if (score <= 4) return { percent, color: '#E8A838', label: t('passwordFair') };
  return { percent, color: '#7AA874', label: t('passwordStrong') };
}

function showErrors(form, errors) {
  Object.entries(errors).forEach(([field, message]) => {
    showFieldError(form, field, message);
  });
}

function showFieldError(form, field, message) {
  const input = form.querySelector(`[name="${field}"]`);
  const errorEl = form.querySelector(`#${field}-error`);
  
  if (input) {
    input.setAttribute('aria-invalid', 'true');
    input.classList.add('input-error');
  }
  if (errorEl) {
    errorEl.textContent = message;
    errorEl.hidden = false;
  }
}

function clearErrors(form) {
  form.querySelectorAll('.input-error').forEach(input => {
    input.classList.remove('input-error');
    input.removeAttribute('aria-invalid');
  });
  form.querySelectorAll('.form-error').forEach(error => {
    error.textContent = '';
    error.hidden = true;
  });
}

function setLoading(button, loading) {
  if (!button) return;
  const btnText = button.querySelector('.btn-text');
  const btnLoading = button.querySelector('.btn-loading');
  
  if (loading) {
    button.disabled = true;
    if (btnText) btnText.hidden = true;
    if (btnLoading) btnLoading.hidden = false;
  } else {
    button.disabled = false;
    if (btnText) btnText.hidden = false;
    if (btnLoading) btnLoading.hidden = true;
  }
}

export async function init(container, route) {
  // Focus first input
  const firstInput = container.querySelector('input');
  if (firstInput) {
    firstInput.focus();
  }
}
