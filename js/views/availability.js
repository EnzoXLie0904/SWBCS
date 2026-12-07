/**
 * AOEWS Availability View
 * Period form + weekly template (Mon-Sun hours → availability records)
 */

import { t } from '../i18n.js';
import { navigate } from '../router.js';
import { getSession } from '../storage.js';
import { availabilityRepo, settingsRepo } from '../store.js';
import { addDays, startOfDay, endOfDay, formatDate, getWeekStart, getWeekEnd } from '../utils/date.js';
import { showToast, showModal } from '../ui.js';

const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
const DAY_LABELS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'].map(d => t(d));
const DAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export async function render(container, route) {
  const session = getSession();
  const studentId = session?.user?.studentId;
  
  if (!studentId) {
    navigate('/login');
    return;
  }

  const availability = availabilityRepo.getByStudent(studentId);
  const settings = settingsRepo.getAll();
  const weeklyTemplate = settings.weeklyTemplate || {};

  container.innerHTML = `
    <div class="availability-page">
      <!-- Header -->
      <header class="page-header d-flex flex-wrap justify-between align-items-center gap-4">
        <div>
          <h1 class="page-title">${t('availability')}</h1>
          <p class="page-subtitle">${t('availabilitySubtitle')}</p>
        </div>
      </header>

      <!-- Weekly Template Section -->
      <section class="card" aria-labelledby="template-title">
        <header class="card-header d-flex justify-between align-items-center">
          <h3 id="template-title" class="card-title">${t('weeklyTemplate')}</h3>
          <span class="badge badge-info">${t('templateTotal', { total: Object.values(weeklyTemplate).reduce((a, b) => a + (b || 0), 0) })}</span>
        </header>
        <div class="card-body">
          <form id="template-form" class="template-form">
            <div class="template-grid">
              ${DAYS.map((day, i) => `
                <div class="template-day">
                  <label for="template-${day}" class="template-day-label">
                    <span class="template-day-name">${DAY_LABELS[i]}</span>
                    <span class="template-day-short">${DAY_SHORT[i]}</span>
                  </label>
                  <div class="template-day-input">
                    <input type="number" id="template-${day}" name="${day}" class="form-input" min="0" max="12" step="0.5" value="${weeklyTemplate[day] || 0}" aria-label="${t('hoursFor', { day: DAY_LABELS[i] })}">
                    <span class="template-day-unit">${t('hours')}</span>
                  </div>
                </div>
              `).join('')}
            </div>
            <div class="template-total">
              <span class="template-total-label">${t('weeklyTotal')}:</span>
              <span class="template-total-value" id="template-total">${Object.values(weeklyTemplate).reduce((a, b) => a + (b || 0), 0)} ${t('hours')}</span>
            </div>
            <div class="template-actions">
              <button type="submit" class="btn btn-primary">${t('saveTemplate')}</button>
              <button type="button" class="btn btn-secondary" data-action="apply-template">${t('applyToPeriod')}</button>
            </div>
          </form>
        </div>
      </section>

      <!-- Period Availability Section -->
      <section class="card" aria-labelledby="period-title">
        <header class="card-header">
          <h3 id="period-title" class="card-title">${t('studyPeriods')}</h3>
        </header>
        <div class="card-body">
          <form id="period-form" class="period-form">
            <div class="form-row">
              <div class="form-group">
                <label for="period-start" class="form-label">${t('periodStart')} <span class="required" aria-hidden="true">*</span></label>
                <input type="date" id="period-start" name="periodStart" class="form-input" value="${formatDate(startOfDay(new Date()))}" required aria-required="true">
              </div>
              <div class="form-group">
                <label for="period-end" class="form-label">${t('periodEnd')} <span class="required" aria-hidden="true">*</span></label>
                <input type="date" id="period-end" name="periodEnd" class="form-input" value="${formatDate(addDays(startOfDay(new Date()), 6))}" required aria-required="true">
              </div>
            </div>
            <div class="form-group">
              <label for="period-hours" class="form-label">${t('availableHours')} <span class="required" aria-hidden="true">*</span></label>
              <input type="number" id="period-hours" name="availableHours" class="form-input" min="0.5" max="200" step="0.5" value="12" required aria-required="true" aria-describedby="period-hours-hint">
              <span class="form-hint" id="period-hours-hint">${t('totalHoursForPeriod')}</span>
            </div>
            <div class="form-actions">
              <button type="submit" class="btn btn-primary">${t('addPeriod')}</button>
            </div>
          </form>

          <!-- Existing Periods -->
          ${availability.length > 0 ? `
            <div class="periods-list" role="list" aria-label="${t('existingPeriods')}">
              <h4 class="periods-list-title">${t('existingPeriods')}</h4>
              ${availability.map(period => `
                <div class="period-item" role="listitem" data-period-id="${period.id}">
                  <div class="period-info">
                    <span class="period-date">${formatDate(new Date(period.periodStart))} – ${formatDate(new Date(period.periodEnd))}</span>
                    <span class="period-hours">${period.availableHours} ${t('hours')}</span>
                  </div>
                  <button class="btn btn-ghost btn-icon btn-sm" data-action="delete-period" data-period-id="${period.id}" aria-label="${t('deletePeriod')}">
                    <svg class="icon icon--sm" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                  </button>
                </div>
              `).join('')}
            </div>
          ` : `
            <p class="empty-state">${t('noPeriodsYet')}</p>
          `}
        </div>
      </section>

      <!-- Quick Stats -->
      <section class="card" aria-labelledby="stats-title">
        <header class="card-header">
          <h3 id="stats-title" class="card-title">${t('availabilityStats')}</h3>
        </header>
        <div class="card-body">
          <div class="stats-grid">
            <div class="stat-item">
              <span class="stat-item-value">${availability.reduce((sum, p) => sum + p.availableHours, 0)}</span>
              <span class="stat-item-label">${t('totalAvailableHours')}</span>
            </div>
            <div class="stat-item">
              <span class="stat-item-value">${availability.length}</span>
              <span class="stat-item-label">${t('periodsCount')}</span>
            </div>
            <div class="stat-item">
              <span class="stat-item-value">${Object.values(weeklyTemplate).reduce((a, b) => a + (b || 0), 0)}</span>
              <span class="stat-item-label">${t('weeklyTemplateHours')}</span>
            </div>
          </div>
        </div>
      </section>
    </div>
  `;

  addEventListeners(container, studentId);
}

function addEventListeners(container, studentId) {
  // Template form - update total on input
  const templateForm = container.querySelector('#template-form');
  if (templateForm) {
    const inputs = templateForm.querySelectorAll('input[type="number"]');
    const totalEl = container.querySelector('#template-total');
    
    inputs.forEach(input => {
      input.addEventListener('input', () => {
        const total = Array.from(inputs).reduce((sum, inp) => sum + (parseFloat(inp.value) || 0), 0);
        if (totalEl) totalEl.textContent = `${total} ${t('hours')}`;
      });
    });

    templateForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const formData = new FormData(templateForm);
      const template = {};
      DAYS.forEach(day => {
        const val = parseFloat(formData.get(day)) || 0;
        if (val > 0) template[day] = val;
      });
      
      try {
        settingsRepo.update({ weeklyTemplate: template });
        showToast('success', t('success'), t('templateSaved'));
      } catch (error) {
        showToast('error', t('error'), t('templateSaveError'));
      }
    });
  }

  // Apply template to period
  container.querySelector('[data-action="apply-template"]')?.addEventListener('click', () => {
    const template = settingsRepo.getAll().weeklyTemplate || {};
    const totalWeeklyHours = Object.values(template).reduce((a, b) => a + (b || 0), 0);
    
    if (totalWeeklyHours === 0) {
      showToast('warning', t('warning'), t('templateEmpty'));
      return;
    }

    // Calculate weeks between start and end
    const startInput = container.querySelector('#period-start');
    const endInput = container.querySelector('#period-end');
    const hoursInput = container.querySelector('#period-hours');
    
    if (startInput && endInput && hoursInput) {
      const start = new Date(startInput.value);
      const end = new Date(endInput.value);
      const weeks = Math.ceil((end - start) / (7 * 86400000));
      const totalHours = totalWeeklyHours * weeks;
      hoursInput.value = totalHours.toFixed(1);
      
      // Trigger input event to update any listeners
      hoursInput.dispatchEvent(new Event('input'));
      
      showToast('success', t('success'), t('templateApplied', { hours: totalHours }));
    }
  });

  // Period form
  const periodForm = container.querySelector('#period-form');
  if (periodForm) {
    periodForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const formData = new FormData(periodForm);
      
      const periodData = {
        studentId,
        periodStart: formData.get('periodStart'),
        periodEnd: formData.get('periodEnd'),
        availableHours: parseFloat(formData.get('availableHours'))
      };

      // Validate dates
      if (new Date(periodData.periodStart) > new Date(periodData.periodEnd)) {
        showToast('error', t('error'), t('invalidDateRange'));
        return;
      }

      try {
        availabilityRepo.create(periodData);
        showToast('success', t('success'), t('periodAdded'));
        periodForm.reset();
        // Reset defaults
        periodForm.querySelector('#period-start').value = formatDate(startOfDay(new Date()));
        periodForm.querySelector('#period-end').value = formatDate(addDays(startOfDay(new Date()), 6));
        periodForm.querySelector('#period-hours').value = '12';
        window.location.reload();
      } catch (error) {
        showToast('error', t('error'), t('periodAddError'));
      }
    });
  }

  // Delete period
  container.querySelectorAll('[data-action="delete-period"]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const confirmed = await confirmDialog(t('confirmDeletePeriod'), t('deletePeriod'));
      if (confirmed) {
        try {
          availabilityRepo.delete(btn.dataset.periodId);
          showToast('success', t('success'), t('periodDeleted'));
          window.location.reload();
        } catch (error) {
          showToast('error', t('error'), t('periodDeleteError'));
        }
      }
    });
  });
}

export async function init(container, route) {
  // No additional initialization needed
}
