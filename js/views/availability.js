/**
 * SWBCS Availability View
 * Period form + weekly template (Mon-Sun hours → availability records)
 */

import { t } from '../i18n.js';
import { navigate } from '../router.js';
import { getSession } from '../storage.js';
import { availabilityRepo, settingsRepo } from '../store.js';
import { addDays, startOfDay, endOfDay, formatDate, formatDateISO, getWeekStart, getWeekEnd } from '../utils/date.js';
import { showToast, showModal, confirmDialog } from '../ui.js';

const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
// Single language day labels (Indonesian)
const DAY_LABELS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];

export async function render(container, route) {
  const session = getSession();
  const studentId = session?.user?.studentId;

  if (!studentId) {
    navigate('/login');
    return;
  }

  const availability = availabilityRepo.getByStudent(studentId);
  const settings = settingsRepo.get(); // Returns object, not array
  const weeklyTemplate = settings.weeklyTemplate || {};

  const totalAvailableHours = availability.reduce((sum, p) => sum + p.availableHours, 0);
  const periodsCount = availability.length;
  const weeklyTemplateHours = Object.values(weeklyTemplate).reduce((a, b) => a + (b || 0), 0);

  container.innerHTML = `
    <div class="availability-page">
      <!-- Header -->
      <header class="page-header">
        <div>
          <h1 class="page-title">${t('availability')}</h1>
          <p class="page-subtitle">${t('availabilitySubtitle')}</p>
        </div>
      </header>

      <!-- Stats Cards (3 cards) -->
      <div class="stats-cards" role="region" aria-label="${t('availabilityStats')}">
        <article class="stat-card">
          <div class="stat-card-icon" aria-hidden="true">
            <svg class="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
          </div>
          <div class="stat-card-content">
            <span class="stat-card-value" id="stat-total-hours">${totalAvailableHours}</span>
            <span class="stat-card-label">${t('totalAvailableHours')}</span>
          </div>
        </article>
        <article class="stat-card">
          <div class="stat-card-icon" aria-hidden="true">
            <svg class="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
          </div>
          <div class="stat-card-content">
            <span class="stat-card-value" id="stat-periods-count">${periodsCount}</span>
            <span class="stat-card-label">${t('periodsCount')}</span>
          </div>
        </article>
        <article class="stat-card">
          <div class="stat-card-icon" aria-hidden="true">
            <svg class="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"></polyline></svg>
          </div>
          <div class="stat-card-content">
            <span class="stat-card-value" id="stat-weekly-hours">${weeklyTemplateHours}</span>
            <span class="stat-card-label">${t('weeklyTemplateHours')}</span>
          </div>
        </article>
      </div>

      <!-- Weekly Template Card -->
      <section class="template-card" aria-labelledby="template-title">
        <header class="template-card-header">
          <h3 id="template-title" class="template-card-title">${t('weeklyTemplate')}</h3>
        </header>
        <form id="template-form" class="template-form">
          <div class="template-grid" role="group" aria-label="${t('weeklyTemplate')}">
            ${DAYS.map((day, i) => `
              <div class="day-input-card">
                <label class="day-label" for="template-${day}">${DAY_LABELS[i]}</label>
                <div class="day-input-wrapper">
                  <input type="number" id="template-${day}" name="${day}" class="form-input" min="0" max="24" step="0.5" value="${weeklyTemplate[day] || 0}" aria-label="${t('hoursFor', { day: DAY_LABELS[i] })}">
                  <span class="day-unit">${t('hours')}</span>
                </div>
              </div>
            `).join('')}
          </div>
          <footer class="template-card-footer">
            <div class="template-summary" id="template-summary" aria-live="polite">
              <strong>${t('weeklyTotal')}:</strong> <span id="template-summary-value">${weeklyTemplateHours}</span> ${t('hours')}
            </div>
            <div class="template-actions">
              <button type="submit" class="btn btn-primary">${t('saveTemplate')}</button>
              <button type="button" class="btn btn-secondary" data-action="apply-template">${t('applyToPeriod')}</button>
            </div>
          </footer>
        </form>
      </section>

      <!-- Period Availability Card -->
      <section class="period-card" aria-labelledby="period-title">
        <header class="card-header">
          <h3 id="period-title" class="card-title">${t('studyPeriods')}</h3>
        </header>
        <div class="card-body">
          <form id="period-form" class="period-form">
            <div class="period-form-grid">
              <div class="form-group">
                <label for="period-start" class="form-label">${t('periodStart')} <span class="required" aria-hidden="true">*</span></label>
                <input type="date" id="period-start" name="periodStart" class="form-input" value="${formatDateISO(startOfDay(new Date()))}" required aria-required="true">
              </div>
              <div class="form-group">
                <label for="period-end" class="form-label">${t('periodEnd')} <span class="required" aria-hidden="true">*</span></label>
                <input type="date" id="period-end" name="periodEnd" class="form-input" value="${formatDateISO(addDays(startOfDay(new Date()), 6))}" required aria-required="true">
              </div>
              <div class="form-group">
                <label for="period-hours" class="form-label">${t('availableHours')} <span class="required" aria-hidden="true">*</span></label>
                <input type="number" id="period-hours" name="availableHours" class="form-input" min="0.5" max="200" step="0.5" value="12" required aria-required="true">
              </div>
              <div class="form-actions">
                <button type="submit" class="btn btn-primary">${t('addPeriod')}</button>
              </div>
            </div>

            <!-- Form hint moved to its own row spanning all columns -->
            <p class="form-hint" id="period-hours-hint">${t('totalHoursForPeriod')}</p>

            <!-- Existing Periods -->
            <div class="periods-list-section">
              <h4 class="periods-list-title">${t('existingPeriods')}</h4>
              ${availability.length > 0 ? `
                <div class="periods-list" role="list" aria-label="${t('existingPeriods')}">
                  ${availability.map(period => `
                    <div class="period-item" role="listitem" data-period-id="${period.id}">
                      <div class="period-info">
                        <span class="period-date">${formatDate(new Date(period.periodStart))} – ${formatDate(new Date(period.periodEnd))}</span>
                      </div>
                      <div class="period-actions">
                        <span class="period-hours-badge">${period.availableHours} ${t('hours')}</span>
                        <button class="period-delete-btn" data-action="delete-period" data-period-id="${period.id}" aria-label="${t('deletePeriod')}">
                          <svg class="icon icon--sm" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                        </button>
                      </div>
                    </div>
                  `).join('')}
                </div>
              ` : `
                <div class="empty-state">
                  <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="48" height="48" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
                  <p>${t('noPeriodsYet')}</p>
                </div>
              `}
            </div>
          </form>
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
    const summaryValueEl = container.querySelector('#template-summary-value');
    const statWeeklyHoursEl = container.querySelector('#stat-weekly-hours');

    inputs.forEach(input => {
      input.addEventListener('input', () => {
        const total = Array.from(inputs).reduce((sum, inp) => sum + (parseFloat(inp.value) || 0), 0);
        if (summaryValueEl) summaryValueEl.textContent = total;
      });
    });

    // Validate each input on blur (0-24 hours)
    inputs.forEach(input => {
      input.addEventListener('blur', () => {
        const val = parseFloat(input.value);
        if (isNaN(val) || val < 0) input.value = 0;
        if (val > 24) input.value = 24;
        // Recalculate total after validation
        const total = Array.from(inputs).reduce((sum, inp) => sum + (parseFloat(inp.value) || 0), 0);
        if (summaryValueEl) summaryValueEl.textContent = total;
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
        // Update stat card immediately
        const totalHours = Object.values(template).reduce((a, b) => a + (b || 0), 0);
        if (statWeeklyHoursEl) statWeeklyHoursEl.textContent = totalHours;
        if (summaryValueEl) summaryValueEl.textContent = totalHours;
        showToast('success', t('success'), t('templateSaved'));
      } catch (error) {
        console.error('Template save error:', error);
        showToast('error', t('error'), `${t('templateSaveError')}: ${error?.message || error}`);
      }
    });
  }

  // Apply template to period - saves as new availability period
  container.querySelector('[data-action="apply-template"]')?.addEventListener('click', async () => {
    const settings = settingsRepo.get();
    const template = settings.weeklyTemplate || {};
    const totalWeeklyHours = Object.values(template).reduce((a, b) => a + (b || 0), 0);

    if (totalWeeklyHours === 0) {
      showToast('warning', t('warning'), t('templateEmpty'));
      return;
    }

    const startInput = container.querySelector('#period-start');
    const endInput = container.querySelector('#period-end');
    const hoursInput = container.querySelector('#period-hours');

    if (startInput && endInput && hoursInput) {
      // Validate date inputs are filled
      if (!startInput.value || !endInput.value) {
        showToast('error', t('error'), t('requiredField'));
        return;
      }

      const start = new Date(startInput.value);
      const end = new Date(endInput.value);

      if (isNaN(start.getTime()) || isNaN(end.getTime())) {
        showToast('error', t('error'), t('invalidDateRange'));
        return;
      }

      if (start > end) {
        showToast('error', t('error'), t('invalidDateRange'));
        return;
      }

      // Calculate weeks: minimum 1 week, inclusive of both start and end dates
      const days = Math.floor((end - start) / 86400000) + 1;
      const weeks = Math.max(1, Math.ceil(days / 7));
      const totalHours = totalWeeklyHours * weeks;
      hoursInput.value = totalHours.toFixed(1);

      // Save as new availability period
      try {
        const periodData = {
          studentId,
          periodStart: formatDateISO(start),
          periodEnd: formatDateISO(end),
          availableHours: totalHours
        };
        availabilityRepo.create(periodData);
        showToast('success', t('success'), t('templateAppliedAndSaved', { hours: totalHours }));
        // Re-render to update period list and stats
        render(container);
      } catch (error) {
        console.error('Apply template error:', error);
        showToast('error', t('error'), t('periodAddError'));
      }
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

      // Validate hours > 0
      if (periodData.availableHours <= 0) {
        showToast('error', t('error'), t('hoursMustBePositive'));
        return;
      }

      try {
        availabilityRepo.create(periodData);
        showToast('success', t('success'), t('periodAdded'));
        // Re-render without reload
        render(container);
      } catch (error) {
        console.error('Period add error:', error);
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
          // Re-render without reload
          render(container);
        } catch (error) {
          console.error('Period delete error:', error);
          showToast('error', t('error'), t('periodDeleteError'));
        }
      }
    });
  });
}

export async function init(container, route) {
  // No additional initialization needed
}