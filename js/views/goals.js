/**
 * SWBCS Goals View
 * Personal development targets management
 */
import { t } from '../i18n.js';
import { getSession } from '../storage.js';
import { goalRepo } from '../store.js';
import { showToast, showModal, confirmDialog, escapeHtml } from '../ui.js';

const CATEGORIES = [
  { key: 'productivity', label: 'catProductivity' },
  { key: 'academic', label: 'catAcademic' },
  { key: 'career', label: 'catCareer' },
  { key: 'wellbeing', label: 'catWellbeing' }
];

const STATUSES = [
  { key: 'all', label: 'allStatuses' },
  { key: 'active', label: 'statusActive' },
  { key: 'completed', label: 'statusCompleted' }
];

let currentFilterStatus = 'all';
let currentFilterCategory = 'all';
let editingGoalId = null;

export async function render(container, route) {
  const session = getSession();
  const studentId = session?.user?.studentId || '20240001';

  const goals = goalRepo.getByStudent(studentId)
    .sort((a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0));

  const filteredGoals = goals.filter(g => {
    const progress = Number(g.currentProgress ?? g.progress ?? 0);
    const status = progress >= 100 ? 'completed' : (g.status || 'active');
    const cat = g.category || 'productivity';
    return (currentFilterStatus === 'all' || status === currentFilterStatus) &&
           (currentFilterCategory === 'all' || cat === currentFilterCategory);
  });

  const totalGoals = goals.length;
  const activeGoals = goals.filter(g => (Number(g.currentProgress ?? g.progress ?? 0) < 100)).length;
  const avgProgress = totalGoals > 0
    ? Math.round(goals.reduce((sum, g) => sum + Number(g.currentProgress ?? g.progress ?? 0), 0) / totalGoals)
    : 0;

  container.innerHTML = `
    <style>
      .goals-page { font-family: var(--font-ui); }
      .goals-header { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; margin-bottom: 20px; }
      .goals-title { margin: 0; font-size: 1.5rem; font-weight: 600; color: var(--color-ink); }
      .goals-stats { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; margin-bottom: 20px; }
      @media (max-width: 768px) { .goals-stats { grid-template-columns: 1fr; } }
      .goals-stat-card { background: var(--color-card); border: 1px solid var(--color-border); border-radius: 12px; padding: 16px 20px; display: flex; flex-direction: column; gap: 4px; }
      .goals-stat-label { font-size: 0.75rem; color: var(--color-ink-muted); text-transform: uppercase; letter-spacing: 0.04em; font-weight: 500; }
      .goals-stat-value { font-size: 1.5rem; font-weight: 700; font-family: var(--font-mono); color: var(--color-ink); line-height: 1.2; }
      .goals-filters { display: flex; flex-wrap: wrap; gap: 12px; margin-bottom: 20px; padding: 16px; background: var(--color-bg); border: 1px solid var(--color-border); border-radius: 12px; }
      .goals-filter-group { display: flex; align-items: center; gap: 8px; }
      .goals-filter-label { font-size: 0.8rem; color: var(--color-ink-muted); font-weight: 500; white-space: nowrap; }
      .goals-filter-select { padding: 8px 12px; border: 1px solid var(--color-border); border-radius: 8px; background: var(--color-card); color: var(--color-ink); font-size: 0.85rem; cursor: pointer; min-width: 160px; }
      .goals-filter-select:focus { outline: none; border-color: var(--color-accent); box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.15); }
      .goals-list { display: flex; flex-direction: column; gap: 12px; }
      .goal-card { background: var(--color-card); border: 1px solid var(--color-border); border-radius: 12px; padding: 16px 20px; display: grid; grid-template-columns: 1fr auto; gap: 16px; align-items: start; transition: box-shadow 0.2s, border-color 0.2s; }
      .goal-card:hover { box-shadow: var(--shadow-md); border-color: var(--color-border-strong); }
      @media (max-width: 640px) { .goal-card { grid-template-columns: 1fr; } }
      .goal-main { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
      .goal-title-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
      .goal-title { font-size: 1rem; font-weight: 600; color: var(--color-ink); margin: 0; }
      .goal-badges { display: flex; flex-wrap: wrap; gap: 6px; }
      .goal-badge { font-size: 0.65rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; padding: 3px 8px; border-radius: 999px; }
      .goal-badge-category { background: var(--color-bg); border: 1px solid var(--color-border); color: var(--color-ink-muted); }
      .goal-badge-status.active { background: rgba(16, 185, 129, 0.12); color: #10B981; border: 1px solid rgba(16, 185, 129, 0.3); }
      .goal-badge-status.completed { background: rgba(99, 102, 241, 0.12); color: #6366F1; border: 1px solid rgba(99, 102, 241, 0.3); }
      .goal-meta { display: flex; flex-wrap: wrap; gap: 16px; font-size: 0.8rem; color: var(--color-ink-muted); }
      .goal-meta-item { display: flex; align-items: center; gap: 6px; }
      .goal-meta-item svg { width: 14px; height: 14px; flex-shrink: 0; opacity: 0.7; }
      .goal-progress { display: flex; flex-direction: column; gap: 6px; width: 100%; }
      .goal-progress-bar { height: 8px; background: var(--color-bg); border-radius: 999px; overflow: hidden; }
      .goal-progress-fill { height: 100%; border-radius: 999px; background: linear-gradient(90deg, var(--color-accent), #8B5CF6); transition: width 0.3s ease; }
      .goal-progress-controls { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
      .goal-progress-slider { flex: 1; min-width: 120px; accent-color: var(--color-accent); }
      .goal-progress-value { font-size: 0.85rem; font-weight: 600; font-family: var(--font-mono); color: var(--color-ink); min-width: 48px; text-align: right; }
      .goal-notes { font-size: 0.8rem; color: var(--color-ink-muted); line-height: 1.5; margin: 4px 0 0; padding-top: 8px; border-top: 1px solid var(--color-border); }
      .goal-actions { display: flex; flex-direction: column; gap: 8px; flex-shrink: 0; }
      @media (max-width: 640px) { .goal-actions { flex-direction: row; } }
      .goal-btn { padding: 8px 12px; border-radius: 8px; font-size: 0.8rem; font-weight: 500; cursor: pointer; transition: all 0.15s; border: 1px solid transparent; }
      .goal-btn-edit { background: var(--color-bg); color: var(--color-ink); border-color: var(--color-border); }
      .goal-btn-edit:hover { background: var(--color-border); }
      .goal-btn-delete { background: transparent; color: var(--color-high); border-color: var(--color-high); }
      .goal-btn-delete:hover { background: rgba(224, 90, 74, 0.1); }
      .goals-empty { text-align: center; padding: 48px 24px; color: var(--color-ink-muted); }
      .goals-empty svg { width: 64px; height: 64px; margin-bottom: 16px; opacity: 0.5; }
      .goals-empty p { margin: 0 0 8px; font-size: 1rem; color: var(--color-ink); font-weight: 500; }
      .goals-empty small { font-size: 0.85rem; }
      @media (prefers-color-scheme: dark) {
        .goals-filter-select { background: var(--color-card); border-color: var(--color-border); color: var(--color-ink); }
        .goal-badge-category { background: var(--color-bg); border-color: var(--color-border); color: var(--color-ink-muted); }
        .goal-btn-edit { background: var(--color-bg); border-color: var(--color-border); color: var(--color-ink); }
        .goal-btn-edit:hover { background: var(--color-border); }
      }
      [data-theme="light"] .goals-filter-select { background: var(--color-card); border-color: var(--color-border); color: var(--color-ink); }
      [data-theme="light"] .goal-badge-category { background: var(--color-bg); border-color: var(--color-border); color: var(--color-ink-muted); }
      [data-theme="light"] .goal-btn-edit { background: var(--color-bg); border-color: var(--color-border); color: var(--color-ink); }
      [data-theme="light"] .goal-btn-edit:hover { background: var(--color-border); }
    </style>
    <div class="goals-page">
      <header class="goals-header">
        <h1 class="goals-title">${t('goalsTitle')}</h1>
        <button class="btn btn-primary" data-action="add-goal">${t('addGoal')}</button>
      </header>

      <section class="goals-stats" aria-labelledby="stats-title">
        <h2 id="stats-title" class="sr-only">${t('goalsSubtitle')}</h2>
        <article class="goals-stat-card">
          <span class="goals-stat-label">${t('totalGoals')}</span>
          <span class="goals-stat-value">${totalGoals}</span>
        </article>
        <article class="goals-stat-card">
          <span class="goals-stat-label">${t('activeGoals')}</span>
          <span class="goals-stat-value">${activeGoals}</span>
        </article>
        <article class="goals-stat-card">
          <span class="goals-stat-label">${t('avgProgress')}</span>
          <span class="goals-stat-value">${avgProgress}%</span>
        </article>
      </section>

      <div class="goals-filters" role="group" aria-label="${t('filterGoals') || 'Filter Target'}">
        <div class="goals-filter-group">
          <span class="goals-filter-label">${t('goalStatus') || 'Status'}</span>
          <select class="goals-filter-select" data-filter="status">
            ${STATUSES.map(s => `<option value="${s.key}" ${s.key === currentFilterStatus ? 'selected' : ''}>${t(s.label)}</option>`).join('')}
          </select>
        </div>
        <div class="goals-filter-group">
          <span class="goals-filter-label">${t('goalCategory') || 'Kategori'}</span>
          <select class="goals-filter-select" data-filter="category">
            ${CATEGORIES.map(c => `<option value="${c.key}" ${c.key === currentFilterCategory ? 'selected' : ''}>${t(c.label)}</option>`).join('')}
            <option value="all" ${currentFilterCategory === 'all' ? 'selected' : ''}>${t('allCategories')}</option>
          </select>
        </div>
      </div>

      <section class="goals-list" aria-label="${t('goalsList') || 'Daftar Target'}">
        ${filteredGoals.length > 0 ? filteredGoals.map(goal => {
          const progress = Number(goal.currentProgress ?? goal.progress ?? 0);
          const status = progress >= 100 ? 'completed' : (goal.status || 'active');
          const cat = goal.category || 'productivity';
          const catLabel = CATEGORIES.find(c => c.key === cat)?.label || 'catProductivity';
          const targetDate = goal.targetDate ? new Date(goal.targetDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '-';
          return `
            <article class="goal-card" data-goal-id="${goal.id}">
              <div class="goal-main">
                <div class="goal-title-row">
                  <h3 class="goal-title">${escapeHtml(goal.title)}</h3>
                  <div class="goal-badges">
                    <span class="goal-badge goal-badge-category">${t(catLabel)}</span>
                    <span class="goal-badge goal-badge-status ${status}">${t(status === 'completed' ? 'statusCompleted' : 'statusActive')}</span>
                  </div>
                </div>
                <div class="goal-meta">
                  <span class="goal-meta-item">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
                    ${targetDate}
                  </span>
                </div>
                <div class="goal-progress">
                  <div class="goal-progress-bar" role="progressbar" aria-valuenow="${progress}" aria-valuemin="0" aria-valuemax="100" aria-label="${t('goalProgress')}: ${progress}%">
                    <div class="goal-progress-fill" style="width: ${progress}%"></div>
                  </div>
                  <div class="goal-progress-controls">
                    <input type="range" class="goal-progress-slider" min="0" max="100" step="5" value="${progress}" data-action="update-progress" aria-label="${t('goalProgress')}">
                    <span class="goal-progress-value">${progress}%</span>
                  </div>
                </div>
                ${goal.notes ? `<p class="goal-notes">${escapeHtml(goal.notes)}</p>` : ''}
              </div>
              <div class="goal-actions">
                <button class="goal-btn goal-btn-edit" data-action="edit-goal">${t('editGoal')}</button>
                <button class="goal-btn goal-btn-delete" data-action="delete-goal">${t('deleteGoal')}</button>
              </div>
            </article>
          `;
        }).join('') : `
          <div class="goals-empty">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z"></path><path d="M12 6v6l4 2"></path></svg>
            <p>${t('noGoalsYet')}</p>
            <small>${t('goalsEmptyDesc') || 'Mulai dengan menambah target pengembangan diri pertama Anda'}</small>
          </div>
        `}
      </section>
    </div>
  `;

  addEventListeners(container, studentId);
}

function addEventListeners(container, studentId) {
  // Filter status
  container.querySelector('[data-filter="status"]')?.addEventListener('change', e => {
    currentFilterStatus = e.target.value;
    render(container);
  });

  // Filter category
  container.querySelector('[data-filter="category"]')?.addEventListener('change', e => {
    currentFilterCategory = e.target.value;
    render(container);
  });

  // Add goal button
  container.querySelector('[data-action="add-goal"]')?.addEventListener('click', () => {
    openGoalModal(null, studentId, container);
  });

  // Edit goal buttons
  container.querySelectorAll('[data-action="edit-goal"]').forEach(btn => {
    btn.addEventListener('click', e => {
      const card = e.target.closest('.goal-card');
      const goalId = card?.dataset.goalId;
      if (goalId) openGoalModal(goalId, studentId, container);
    });
  });

  // Delete goal buttons
  container.querySelectorAll('[data-action="delete-goal"]').forEach(btn => {
    btn.addEventListener('click', async e => {
      const card = e.target.closest('.goal-card');
      const goalId = card?.dataset.goalId;
      if (!goalId) return;
      const confirmed = await confirmDialog(t('confirmDeleteGoal'), t('deleteGoal'));
      if (confirmed) {
        goalRepo.delete(goalId);
        showToast('success', t('success'), t('goalDeleted'));
        render(container);
      }
    });
  });

  // Progress slider
  container.querySelectorAll('[data-action="update-progress"]').forEach(slider => {
    slider.addEventListener('input', e => {
      const card = e.target.closest('.goal-card');
      const goalId = card?.dataset.goalId;
      if (!goalId) return;
      const val = parseInt(e.target.value);
      e.target.nextElementSibling.textContent = `${val}%`;
      const goal = goalRepo.getById ? goalRepo.getById(goalId) : goalRepo.getByStudent(studentId).find(g => g.id === goalId);
      if (goal) {
        const newStatus = val >= 100 ? 'completed' : 'active';
        goalRepo.update(goalId, { currentProgress: val, status: newStatus });
      }
    });
    slider.addEventListener('change', () => {
      showToast('info', t('info'), t('goalSaved'));
      render(container);
    });
  });
}

function openGoalModal(goalId, studentId, container) {
  const isEdit = !!goalId;
  const goal = isEdit ? goalRepo.getByStudent(studentId).find(g => g.id === goalId) : null;
  const progress = goal ? Number(goal.currentProgress ?? goal.progress ?? 0) : 0;

  const modalHtml = `
    <form id="goal-form" novalidate>
      <input type="hidden" name="id" value="${goal?.id || ''}">
      <div class="form-group">
        <label for="goal-title" class="form-label">${t('goalTitle')} <span class="required" aria-hidden="true">*</span></label>
        <input type="text" id="goal-title" name="title" class="form-input" required maxlength="120" placeholder="${t('goalTitle')}" value="${escapeHtml(goal?.title || '')}" autofocus>
      </div>
      <div class="form-row" style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
        <div class="form-group">
          <label for="goal-category" class="form-label">${t('goalCategory')}</label>
          <select id="goal-category" name="category" class="form-input">
            ${CATEGORIES.map(c => `<option value="${c.key}" ${goal?.category === c.key ? 'selected' : ''}>${t(c.label)}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label for="goal-target-date" class="form-label">${t('goalTargetDate')}</label>
          <input type="date" id="goal-target-date" name="targetDate" class="form-input" value="${goal?.targetDate ? goal.targetDate.split('T')[0] : ''}">
        </div>
      </div>
      <div class="form-group">
        <label for="goal-progress" class="form-label">${t('goalProgress')}: <span id="modal-progress-value">${progress}%</span></label>
        <input type="range" id="goal-progress" name="currentProgress" min="0" max="100" step="5" value="${progress}" class="form-range" style="width: 100%; accent-color: var(--color-accent);" oninput="document.getElementById('modal-progress-value').textContent = this.value + '%'">
      </div>
      <div class="form-group">
        <label for="goal-notes" class="form-label">${t('goalNotes')} <span class="optional">(${t('optional')})</span></label>
        <textarea id="goal-notes" name="notes" class="form-input" rows="3" maxlength="500" placeholder="${t('notesPlaceholder') || 'Catatan...'}">${escapeHtml(goal?.notes || '')}</textarea>
      </div>
    </form>
  `;

  showModal({
    title: isEdit ? t('editGoal') : t('addGoal'),
    content: modalHtml,
    confirmText: t('save'),
    cancelText: t('cancel'),
    onConfirm: async (modalEl) => {
      const form = modalEl.querySelector('#goal-form');
      const formData = new FormData(form);
      const title = formData.get('title')?.trim();
      if (!title) {
        showToast('error', t('error'), t('required'));
        return false;
      }
      const data = {
        studentId,
        title,
        category: formData.get('category') || 'productivity',
        targetDate: formData.get('targetDate') || null,
        currentProgress: parseInt(formData.get('currentProgress')) || 0,
        notes: formData.get('notes') || '',
        status: (parseInt(formData.get('currentProgress')) || 0) >= 100 ? 'completed' : 'active',
        updatedAt: new Date().toISOString()
      };
      if (isEdit) {
        goalRepo.update(goalId, data);
        showToast('success', t('success'), t('goalSaved'));
      } else {
        goalRepo.create(data);
        showToast('success', t('success'), t('goalSaved'));
      }
      render(container);
      return true;
    }
  });
}

export async function init(container, route) {
  // No additional initialization needed
}