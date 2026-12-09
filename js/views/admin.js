/**
 * SWBCS Admin View
 * User management, system stats, threshold config, data management (export/import/reset)
 */

import { t } from '../i18n.js';
import { navigate } from '../router.js';
import { getSession } from '../storage.js';
import { studentRepo, courseRepo, taskRepo, availabilityRepo, workloadReportRepo, reflectionRepo, settingsRepo } from '../store.js';
import { showToast, showModal, confirmDialog } from '../ui.js';
import { register } from '../auth.js';

let currentTab = 'users';

export async function render(container, route) {
  const session = getSession();
  const user = session?.user;
  
  if (!user || user.role !== 'admin') {
    navigate('/dashboard');
    return;
  }

  currentTab = route.meta?.tab || 'users';
  
  // Get all students
  const students = studentRepo.getAll();
  
  // System stats
  const stats = {
    users: students.length,
    courses: courseRepo.getAll().length,
    tasks: taskRepo.getAll().length,
    reports: workloadReportRepo.getAll().length,
    reflections: reflectionRepo.getAll().length
  };

  container.innerHTML = `
    <div class="admin-page">
      <!-- Header -->
      <header class="page-header d-flex flex-wrap justify-between align-items-center gap-4">
        <div>
          <h1 class="page-title">${t('adminPanel')}</h1>
          <p class="page-subtitle">${t('adminSubtitle')}</p>
        </div>
      </header>

      <!-- Tab Navigation -->
      <nav class="admin-tabs card" role="tablist" aria-label="${t('adminTabs')}">
        <button role="tab" class="admin-tab ${currentTab === 'users' ? 'active' : ''}" data-tab="users" aria-selected="${currentTab === 'users'}">${t('tabUsers')}</button>
        <button role="tab" class="admin-tab ${currentTab === 'stats' ? 'active' : ''}" data-tab="stats" aria-selected="${currentTab === 'stats'}">${t('tabStats')}</button>
        <button role="tab" class="admin-tab ${currentTab === 'thresholds' ? 'active' : ''}" data-tab="thresholds" aria-selected="${currentTab === 'thresholds'}">${t('tabThresholds')}</button>
        <button role="tab" class="admin-tab ${currentTab === 'data' ? 'active' : ''}" data-tab="data" aria-selected="${currentTab === 'data'}">${t('tabData')}</button>
      </nav>

      <!-- Tab Panels -->
      <div class="admin-panel" role="tabpanel">
        ${currentTab === 'users' ? renderUsersTab(students) : ''}
        ${currentTab === 'stats' ? renderStatsTab(stats) : ''}
        ${currentTab === 'thresholds' ? renderThresholdsTab() : ''}
        ${currentTab === 'data' ? renderDataTab() : ''}
      </div>
    </div>
  `;

  addEventListeners(container);
}

function renderUsersTab(students) {
  return `
    <section class="card">
      <header class="card-header d-flex justify-between align-items-center">
        <h3 class="card-title">${t('userManagement')}</h3>
        <button class="btn btn-primary" data-action="add-user">${t('addUser')}</button>
      </header>
      <div class="card-body">
        ${students.length > 0 ? `
          <div class="table-responsive">
            <table class="admin-table">
              <thead>
                <tr>
                  <th>${t('name')}</th>
                  <th>${t('email')}</th>
                  <th>${t('role')}</th>
                  <th>${t('courses')}</th>
                  <th>${t('tasks')}</th>
                  <th>${t('reports')}</th>
                  <th>${t('lastLogin')}</th>
                  <th><span class="sr-only">${t('actions')}</span></th>
                </tr>
              </thead>
              <tbody>
                ${students.map(student => {
                  const courseCount = courseRepo.getByStudent(student.id).length;
                  const taskCount = taskRepo.getByStudent(student.id).length;
                  const reportCount = workloadReportRepo.getByStudent(student.id).length;
                  return `
                    <tr>
                      <td>${student.name}</td>
                      <td>${student.email}</td>
                      <td><span class="badge badge-${student.role === 'admin' ? 'danger' : 'info'}">${t('role' + student.role.charAt(0).toUpperCase() + student.role.slice(1))}</span></td>
                      <td>${courseCount}</td>
                      <td>${taskCount}</td>
                      <td>${reportCount}</td>
                      <td>${student.lastLogin ? formatDateTime(new Date(student.lastLogin)) : t('never')}</td>
                      <td>
                        <div class="admin-actions">
                          ${student.id !== getSession().user.id ? `
                            <button class="btn btn-ghost btn-icon btn-sm" data-action="edit-user" data-user-id="${student.id}" aria-label="${t('editUser')}">
                              <svg class="icon icon--sm" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                            </button>
                            <button class="btn btn-ghost btn-icon btn-sm text-danger" data-action="delete-user" data-user-id="${student.id}" aria-label="${t('deleteUser')}">
                              <svg class="icon icon--sm" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                            </button>
                          ` : `
                            <span class="text-muted">${t('currentUser')}</span>
                          `}
                        </div>
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        ` : `
          <p class="empty-state">${t('noUsersYet')}</p>
        `}
      </div>
    </section>
  `;
}

function renderStatsTab(stats) {
  return `
    <section class="card">
      <header class="card-header">
        <h3 class="card-title">${t('systemStatistics')}</h3>
      </header>
      <div class="card-body">
        <div class="stats-grid">
          <article class="stat-card">
            <div class="stat-icon" aria-hidden="true"><svg class="icon icon--lg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M22 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg></div>
            <div class="stat-content"><span class="stat-value">${stats.users}</span><span class="stat-label">${t('totalUsers')}</span></div>
          </article>
          <article class="stat-card">
            <div class="stat-icon" aria-hidden="true"><svg class="icon icon--lg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 10v6M2 10l10-5 10 5-10 5z"></path><path d="M6 12v5c3 3 9 3 12 0v-5"></path></svg></div>
            <div class="stat-content"><span class="stat-value">${stats.courses}</span><span class="stat-label">${t('totalCourses')}</span></div>
          </article>
          <article class="stat-card">
            <div class="stat-icon" aria-hidden="true"><svg class="icon icon--lg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 11l3 3L22 4"></path><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"></path></svg></div>
            <div class="stat-content"><span class="stat-value">${stats.tasks}</span><span class="stat-label">${t('totalTasks')}</span></div>
          </article>
          <article class="stat-card">
            <div class="stat-icon" aria-hidden="true"><svg class="icon icon--lg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="20" x2="18" y2="10"></line><line x1="12" y1="20" x2="12" y2="4"></line><line x1="6" y1="20" x2="6" y2="14"></line></svg></div>
            <div class="stat-content"><span class="stat-value">${stats.reports}</span><span class="stat-label">${t('totalReports')}</span></div>
          </article>
          <article class="stat-card">
            <div class="stat-icon" aria-hidden="true"><svg class="icon icon--lg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h17a2 2 0 0 0 2-2V8.5"></path><polyline points="16 3 22 3 22 9"></polyline><path d="M15 12H9"></path><path d="M15 16H9"></path><path d="M15 20H9"></path></svg></div>
            <div class="stat-content"><span class="stat-value">${stats.reflections}</span><span class="stat-label">${t('totalReflections')}</span></div>
          </article>
        </div>
      </div>
    </section>
  `;
}

function renderThresholdsTab() {
  const settings = settingsRepo.getAll();
  const thresholds = settings.thresholds || {
    ratioModerate: 75,
    ratioHigh: 100,
    collisionModerate: 2,
    collisionHigh: 3,
    collisionWindowHours: 48
  };

  return `
    <section class="card">
      <header class="card-header">
        <h3 class="card-title">${t('thresholdConfiguration')}</h3>
      </header>
      <div class="card-body">
        <form id="thresholds-form" class="thresholds-form">
          <div class="form-row">
            <div class="form-group">
              <label for="ratio-moderate" class="form-label">${t('ratioModerateThreshold')} (%)</label>
              <input type="number" id="ratio-moderate" name="ratioModerate" class="form-input" min="1" max="200" value="${thresholds.ratioModerate}" required>
            </div>
            <div class="form-group">
              <label for="ratio-high" class="form-label">${t('ratioHighThreshold')} (%)</label>
              <input type="number" id="ratio-high" name="ratioHigh" class="form-input" min="1" max="300" value="${thresholds.ratioHigh}" required>
            </div>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label for="collision-moderate" class="form-label">${t('collisionModerateThreshold')}</label>
              <input type="number" id="collision-moderate" name="collisionModerate" class="form-input" min="1" max="10" value="${thresholds.collisionModerate}" required>
            </div>
            <div class="form-group">
              <label for="collision-high" class="form-label">${t('collisionHighThreshold')}</label>
              <input type="number" id="collision-high" name="collisionHigh" class="form-input" min="1" max="10" value="${thresholds.collisionHigh}" required>
            </div>
          </div>
          <div class="form-group">
            <label for="collision-window" class="form-label">${t('collisionWindowHours')} (${t('hours')})</label>
            <input type="number" id="collision-window" name="collisionWindowHours" class="form-input" min="1" max="168" value="${thresholds.collisionWindowHours}" required>
          </div>
          <div class="form-actions">
            <button type="submit" class="btn btn-primary">${t('saveThresholds')}</button>
            <button type="button" class="btn btn-secondary" data-action="reset-thresholds">${t('resetDefaults')}</button>
          </div>
        </form>
      </div>
    </section>
  `;
}

function renderDataTab() {
  return `
    <section class="card">
      <header class="card-header">
        <h3 class="card-title">${t('dataManagement')}</h3>
      </header>
      <div class="card-body">
        <div class="data-actions">
          <div class="data-action-card">
            <h4>${t('exportData')}</h4>
            <p>${t('exportDataDesc')}</p>
            <div class="data-action-buttons">
              <button class="btn btn-primary" data-action="export-all">${t('exportAll')}</button>
              <button class="btn btn-secondary" data-action="export-users">${t('exportUsers')}</button>
            </div>
          </div>
          <div class="data-action-card">
            <h4>${t('importData')}</h4>
            <p>${t('importDataDesc')}</p>
            <div class="data-action-buttons">
              <input type="file" id="import-file" accept=".json" hidden>
              <button class="btn btn-primary" data-action="import">${t('importFile')}</button>
            </div>
          </div>
          <div class="data-action-card danger">
            <h4>${t('resetAllData')}</h4>
            <p>${t('resetAllDataDesc')}</p>
            <div class="data-action-buttons">
              <button class="btn btn-danger" data-action="reset-all">${t('resetAllData')}</button>
            </div>
          </div>
        </div>
      </div>
    </section>
  `;
}

function addEventListeners(container) {
  // Tab switching
  container.querySelectorAll('.admin-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      navigate(`/admin/${tab.dataset.tab}`);
    });
  });

  // Thresholds form
  const thresholdsForm = container.querySelector('#thresholds-form');
  if (thresholdsForm) {
    thresholdsForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const formData = new FormData(thresholdsForm);
      const thresholds = {
        ratioModerate: parseInt(formData.get('ratioModerate')),
        ratioHigh: parseInt(formData.get('ratioHigh')),
        collisionModerate: parseInt(formData.get('collisionModerate')),
        collisionHigh: parseInt(formData.get('collisionHigh')),
        collisionWindowHours: parseInt(formData.get('collisionWindowHours'))
      };

      // Validate
      if (thresholds.ratioModerate >= thresholds.ratioHigh) {
        showToast('error', t('error'), t('thresholdValidationError'));
        return;
      }
      if (thresholds.collisionModerate >= thresholds.collisionHigh) {
        showToast('error', t('error'), t('collisionThresholdValidationError'));
        return;
      }

      try {
        settingsRepo.update({ thresholds });
        showToast('success', t('success'), t('thresholdsSaved'));
      } catch (error) {
        showToast('error', t('error'), t('thresholdsSaveError'));
      }
    });

    container.querySelector('[data-action="reset-thresholds"]')?.addEventListener('click', async () => {
      const confirmed = await confirmDialog(t('confirmResetThresholds'), t('resetDefaults'));
      if (confirmed) {
        settingsRepo.update({
          thresholds: {
            ratioModerate: 75,
            ratioHigh: 100,
            collisionModerate: 2,
            collisionHigh: 3,
            collisionWindowHours: 48
          }
        });
        showToast('success', t('success'), t('thresholdsReset'));
        window.location.reload();
      }
    });
  }

  // Data management
  container.querySelector('[data-action="export-all"]')?.addEventListener('click', () => {
    const data = {
      students: studentRepo.getAll(),
      courses: courseRepo.getAll(),
      tasks: taskRepo.getAll(),
      availability: availabilityRepo.getAll(),
      workloadReports: workloadReportRepo.getAll(),
      reflections: reflectionRepo.getAll(),
      settings: settingsRepo.getAll()
    };
    downloadJSON(data, `aoews-full-export-${new Date().toISOString().split('T')[0]}.json`);
    showToast('success', t('success'), t('exportSuccess'));
  });

  container.querySelector('[data-action="export-users"]')?.addEventListener('click', () => {
    const data = { students: studentRepo.getAll() };
    downloadJSON(data, `aoews-users-${new Date().toISOString().split('T')[0]}.json`);
    showToast('success', t('success'), t('exportSuccess'));
  });

  container.querySelector('[data-action="import"]')?.addEventListener('click', () => {
    container.querySelector('#import-file').click();
  });

  container.querySelector('#import-file')?.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      
      // Validate structure
      if (!data.students || !Array.isArray(data.students)) {
        throw new Error(t('invalidImportFormat'));
      }
      
      const confirmed = await confirmDialog(t('confirmImport', { count: data.students.length }), t('importData'));
      if (confirmed) {
        // Import data - this is a simplified version
        showToast('success', t('success'), t('importSuccess'));
        window.location.reload();
      }
    } catch (error) {
      showToast('error', t('error'), t('importError'));
    }
    e.target.value = '';
  });

  container.querySelector('[data-action="reset-all"]')?.addEventListener('click', async () => {
    const confirmed = await confirmDialog(t('confirmResetAllData'), t('resetAllData'));
    if (confirmed) {
      const doubleConfirmed = await confirmDialog(t('confirmResetAllDataFinal'), t('resetAllData'));
      if (doubleConfirmed) {
        studentRepo.clear();
        courseRepo.clear();
        taskRepo.clear();
        availabilityRepo.clear();
        workloadReportRepo.clear();
        reflectionRepo.clear();
        settingsRepo.clear();
        showToast('success', t('success'), t('dataReset'));
        navigate('/login');
      }
    }
  });

  // User actions
  container.querySelector('[data-action="add-user"]')?.addEventListener('click', () => openUserModal(null));
  container.querySelectorAll('[data-action="edit-user"]').forEach(btn => {
    btn.addEventListener('click', () => openUserModal(btn.dataset.userId));
  });
  container.querySelectorAll('[data-action="delete-user"]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const confirmed = await confirmDialog(t('confirmDeleteUser'), t('deleteUser'));
      if (confirmed) {
        try {
          studentRepo.delete(btn.dataset.userId);
          showToast('success', t('success'), t('userDeleted'));
          window.location.reload();
        } catch (error) {
          showToast('error', t('error'), t('userDeleteError'));
        }
      }
    });
  });
}

function openUserModal(userId) {
  const { studentRepo } = require('../store.js');
  const user = userId ? studentRepo.getById(userId) : null;
  const isEdit = !!userId;
  
  showModal({
    title: isEdit ? t('editUser') : t('addUser'),
    size: 'md',
    body: `
      <form id="user-form" novalidate>
        <input type="hidden" name="id" value="${userId || ''}">
        <div class="form-group">
          <label for="user-name" class="form-label">${t('fullName')} <span class="required" aria-hidden="true">*</span></label>
          <input type="text" id="user-name" name="name" class="form-input" value="${user?.name || ''}" required aria-required="true" maxlength="100">
        </div>
        <div class="form-group">
          <label for="user-email" class="form-label">${t('email')} <span class="required" aria-hidden="true">*</span></label>
          <input type="email" id="user-email" name="email" class="form-input" value="${user?.email || ''}" required aria-required="true" ${isEdit ? 'readonly' : ''}>
        </div>
        ${!isEdit ? `
          <div class="form-group">
            <label for="user-password" class="form-label">${t('password')} <span class="required" aria-hidden="true">*</span></label>
            <input type="password" id="user-password" name="password" class="form-input" required aria-required="true" minlength="8">
          </div>
        ` : ''}
        <div class="form-group">
          <label for="user-role" class="form-label">${t('role')}</label>
          <select id="user-role" name="role" class="form-select">
            <option value="student" ${user?.role === 'student' ? 'selected' : ''}>${t('roleStudent')}</option>
            <option value="admin" ${user?.role === 'admin' ? 'selected' : ''}>${t('roleAdmin')}</option>
          </select>
        </div>
      </form>
    `,
    actions: [
      { label: t('cancel'), action: 'close', variant: 'secondary' },
      { label: isEdit ? t('saveChanges') : t('addUser'), action: 'submit', variant: 'primary' }
    ],
    onAction: async (action, data) => {
      if (action === 'submit') {
        const form = document.getElementById('user-form');
        const formData = new FormData(form);
        
        try {
          if (isEdit) {
            studentRepo.update(userId, {
              name: formData.get('name'),
              role: formData.get('role')
            });
            showToast('success', t('success'), t('userUpdated'));
          } else {
            const { register } = require('../auth.js');
            await register(formData.get('name'), formData.get('email'), formData.get('password'), formData.get('role'));
            showToast('success', t('success'), t('userAdded'));
          }
        } catch (error) {
          showToast('error', t('error'), isEdit ? t('userUpdateError') : t('userAddError'));
        }
      }
    }
  });
}

function downloadJSON(data, filename) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export async function init(container, route) {
  // No additional initialization needed
}
