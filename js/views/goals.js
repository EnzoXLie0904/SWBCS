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

const CATEGORY_COLORS = {
  productivity: { bg: 'rgba(99, 102, 241, 0.12)', border: 'rgba(99, 102, 241, 0.3)', text: '#6366F1' },
  academic: { bg: 'rgba(14, 165, 233, 0.12)', border: 'rgba(14, 165, 233, 0.3)', text: '#0EA5E9' },
  career: { bg: 'rgba(249, 115, 22, 0.12)', border: 'rgba(249, 115, 22, 0.3)', text: '#F97316' },
  wellbeing: { bg: 'rgba(16, 185, 129, 0.12)', border: 'rgba(16, 185, 129, 0.3)', text: '#10B981' }
};

let currentFilterStatus = 'all';
let currentFilterCategory = 'all';
let currentSort = 'recent';
let currentSearch = '';
let editingGoalId = null;
let searchDebounceTimer = null;

function isEnglishUI() {
  return t('navTasks') === 'Tasks';
}

function formatGoalText(text) {
  const raw = String(text || '').trim();
  if (!raw || !isEnglishUI()) return raw;

  const exactMap = new Map([
    ['Menguasai Struktur Data Lanjutan', 'Master Advanced Data Structures'],
    ['Tree, Graph, Dynamic Programming - target latihan 5 soal/minggu', 'Trees, Graphs, Dynamic Programming — target 5 practice problems/week'],
    ['Menyelesaikan Project Portfolio', 'Complete Portfolio Project'],
    ['Portfolio website + 3 project showcase sudah selesai', 'Portfolio website + 3 project showcases completed'],
    ['Meningkatkan Manajemen Waktu', 'Improve Time Management'],
    ['Fokus pada Pomodoro dan time-blocking setiap hari', 'Focus on daily Pomodoro sessions and time-blocking']
  ]);
  if (exactMap.has(raw)) return exactMap.get(raw);

  return raw
    .replace(/^Menguasai Struktur Data Lanjutan$/i, 'Master Advanced Data Structures')
    .replace(/^Menyelesaikan Project Portfolio$/i, 'Complete Portfolio Project')
    .replace(/^Meningkatkan Manajemen Waktu$/i, 'Improve Time Management');
}

function getDeadlineBadgeHtml(targetDateStr, isCompleted) {
  if (!targetDateStr || isCompleted) return '';
  const target = new Date(targetDateStr);
  if (Number.isNaN(target.getTime())) return '';

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  target.setHours(0, 0, 0, 0);
  const diffDays = Math.round((target - today) / 86400000);
  const en = isEnglishUI();

  if (diffDays < 0) {
    const days = Math.abs(diffDays);
    const label = en ? `Overdue (${days}d)` : `Terlambat (${days}h)`;
    return `<span class="goal-deadline-pill overdue">${label}</span>`;
  }
  if (diffDays === 0) {
    return `<span class="goal-deadline-pill soon">${en ? 'Due today' : 'Hari ini'}</span>`;
  }
  if (diffDays <= 14) {
    const label = en ? `${diffDays}d left` : `${diffDays} hari lagi`;
    return `<span class="goal-deadline-pill soon">${label}</span>`;
  }
  const label = en ? `${diffDays}d left` : `${diffDays} hari lagi`;
  return `<span class="goal-deadline-pill normal">${label}</span>`;
}

export async function render(container, route) {
  const session = getSession();
  const studentId = session?.demoWorkspaceId || session?.user?.studentId || '20240001';

  const byStudent = goalRepo.getByStudent(studentId);
  const goals = byStudent.length > 0 ? byStudent : goalRepo.getAll();

  const sortedGoals = [...goals].sort((a, b) => {
    const progA = Number(a.currentProgress ?? a.progress ?? 0);
    const progB = Number(b.currentProgress ?? b.progress ?? 0);
    if (currentSort === 'deadline') {
      const dateA = a.targetDate ? new Date(a.targetDate).getTime() : Number.MAX_SAFE_INTEGER;
      const dateB = b.targetDate ? new Date(b.targetDate).getTime() : Number.MAX_SAFE_INTEGER;
      return dateA - dateB;
    }
    if (currentSort === 'progress-desc') return progB - progA;
    if (currentSort === 'progress-asc') return progA - progB;
    return new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0);
  });

  const filteredGoals = sortedGoals.filter(g => {
    const progress = Number(g.currentProgress ?? g.progress ?? 0);
    const status = progress >= 100 ? 'completed' : (g.status || 'active');
    const cat = g.category || 'productivity';
    const rawTitle = (g.title || '').toLowerCase();
    const rawNotes = (g.notes || '').toLowerCase();
    const locTitle = formatGoalText(g.title).toLowerCase();
    const locNotes = formatGoalText(g.notes).toLowerCase();
    const searchLower = currentSearch.trim().toLowerCase();
    return (currentFilterStatus === 'all' || status === currentFilterStatus) &&
           (currentFilterCategory === 'all' || cat === currentFilterCategory) &&
           (searchLower === '' ||
             rawTitle.includes(searchLower) ||
             rawNotes.includes(searchLower) ||
             locTitle.includes(searchLower) ||
             locNotes.includes(searchLower));
  });

  const totalGoals = goals.length;
  const activeGoals = goals.filter(g => (Number(g.currentProgress ?? g.progress ?? 0) < 100)).length;
  const completedGoals = totalGoals - activeGoals;
  const avgProgress = totalGoals > 0
    ? Math.round(goals.reduce((sum, g) => sum + Number(g.currentProgress ?? g.progress ?? 0), 0) / totalGoals)
    : 0;

  container.innerHTML = `
    <style>
      .goals-page { font-family: var(--font-ui); }
      .goals-header { display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 12px; margin-bottom: 20px; }
      .goals-header-left { display: flex; flex-direction: column; gap: 4px; }
      .goals-title { margin: 0; font-size: 1.5rem; font-weight: 700; color: var(--color-ink); line-height: 1.3; }
      .goals-subtitle { margin: 0; font-size: 0.875rem; color: var(--color-ink-muted); }
      .goals-stats-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; margin-bottom: 20px; }
      @media (max-width: 768px) { .goals-stats-grid { grid-template-columns: 1fr; } }
      .goals-stat-card { background: var(--color-card); border: 1px solid var(--color-border); border-radius: 12px; padding: 16px 20px; display: flex; align-items: flex-start; gap: 12px; transition: box-shadow 0.2s, border-color 0.2s; }
      .goals-stat-card:hover { box-shadow: var(--shadow-md); border-color: var(--color-border-strong); }
      .goals-stat-icon { width: 40px; height: 40px; border-radius: 10px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
      .goals-stat-icon svg { width: 20px; height: 20px; }
      .goals-stat-content { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
      .goals-stat-label { font-size: 0.7rem; color: var(--color-ink-muted); text-transform: uppercase; letter-spacing: 0.06em; font-weight: 600; }
      .goals-stat-value { font-size: 1.75rem; font-weight: 700; font-family: var(--font-mono); color: var(--color-ink); line-height: 1.1; }
      .goals-stat-sub { font-size: 0.7rem; color: var(--color-ink-muted); display: flex; align-items: center; gap: 4px; }
      .goals-stat-sub svg { width: 12px; height: 12px; }
      .goals-stat-progress { height: 4px; background: var(--color-bg); border-radius: 2px; overflow: hidden; margin-top: 4px; width: 100%; max-width: 120px; }
      .goals-stat-progress-fill { height: 100%; border-radius: 2px; background: linear-gradient(90deg, var(--color-accent), #8B5CF6); transition: width 0.3s ease; }
      .goals-toolbar { background: var(--color-card); border: 1px solid var(--color-border); border-radius: 12px; padding: 12px 16px; margin-bottom: 20px; display: flex; flex-wrap: wrap; align-items: center; gap: 12px; }
      .goals-toolbar-group { display: flex; align-items: center; gap: 8px; }
      .goals-toolbar-label { font-size: 0.75rem; color: var(--color-ink-muted); font-weight: 500; white-space: nowrap; }
      .goals-toolbar-select {
        appearance: none; -webkit-appearance: none; -moz-appearance: none; box-sizing: border-box;
        padding: 0 34px 0 12px; border: 1px solid var(--color-border); border-radius: 8px;
        background-color: var(--color-bg);
        background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='14' viewBox='0 0 24 24' fill='none' stroke='%2394a3b8' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E");
        background-repeat: no-repeat; background-position: right 10px center; background-size: 14px 14px;
        color: var(--color-ink); font-size: 0.85rem; cursor: pointer; min-width: 150px; height: 36px; line-height: normal;
      }
      .goals-toolbar-select:focus { outline: none; border-color: var(--color-accent); box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.15); }
      .goals-toolbar-search { position: relative; flex: 1; min-width: 220px; max-width: 380px; }
      .goals-toolbar-search-icon { position: absolute; left: 11px; top: 50%; transform: translateY(-50%); width: 15px; height: 15px; color: var(--color-ink-muted); pointer-events: none; }
      .goals-toolbar-search input { width: 100%; box-sizing: border-box; height: 36px; padding: 0 12px 0 34px; border: 1px solid var(--color-border); border-radius: 8px; background-color: var(--color-bg); color: var(--color-ink); font-size: 0.85rem; }
      .goals-toolbar-search input:focus { outline: none; border-color: var(--color-accent); box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.15); }
      .goals-toolbar-search input::placeholder { color: var(--color-ink-muted); opacity: 0.7; }
      .goals-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 16px; }
      @media (max-width: 640px) { .goals-grid { grid-template-columns: 1fr; } }
      .goal-card { position: relative; background: var(--color-card); border: 1px solid var(--color-border); border-radius: 12px; padding: 16px 20px; display: flex; flex-direction: column; gap: 12px; transition: box-shadow 0.2s, border-color 0.2s; }
      .goal-card:hover { box-shadow: var(--shadow-md); border-color: var(--color-border-strong); }
      .goal-card-header { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
      .goal-badges { display: flex; flex-wrap: wrap; gap: 6px; flex: 1; }
      .goal-badge { font-size: 0.6rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; padding: 3px 8px; border-radius: 999px; border: 1px solid transparent; }
      .goal-actions-top { display: flex; gap: 6px; flex-shrink: 0; }
      .goal-btn-icon { width: 32px; height: 32px; border-radius: 8px; display: flex; align-items: center; justify-content: center; border: 1px solid transparent; background: var(--color-bg); color: var(--color-ink-muted); cursor: pointer; transition: all 0.15s; }
      .goal-btn-icon:hover { background: var(--color-border); color: var(--color-ink); }
      .goal-btn-icon.delete:hover { background: rgba(224, 90, 74, 0.1); color: var(--color-high); border-color: rgba(224, 90, 74, 0.3); }
      .goal-btn-icon svg { width: 16px; height: 16px; }
      .goal-title { margin: 0; font-size: 1rem; font-weight: 600; color: var(--color-ink); line-height: 1.4; }
      .goal-meta { display: flex; flex-wrap: wrap; gap: 16px; font-size: 0.8rem; color: var(--color-ink-muted); }
      .goal-meta-item { display: flex; align-items: center; gap: 6px; }
      .goal-meta-item svg { width: 14px; height: 14px; flex-shrink: 0; opacity: 0.7; }
      .goal-progress { display: flex; flex-direction: column; gap: 8px; }
      .goal-progress-header { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
      .goal-progress-label { font-size: 0.8rem; font-weight: 500; color: var(--color-ink-muted); }
      .goal-progress-badge { font-size: 0.75rem; font-weight: 700; font-family: var(--font-mono); color: var(--color-accent); background: rgba(99, 102, 241, 0.12); padding: 2px 8px; border-radius: 999px; }
      .goal-deadline-pill { display: inline-flex; align-items: center; padding: 2px 8px; border-radius: 999px; font-size: 0.7rem; font-weight: 600; font-family: var(--font-mono); }
      .goal-deadline-pill.normal { background: var(--color-bg); color: var(--color-ink-muted); border: 1px solid var(--color-border); }
      .goal-deadline-pill.soon { background: rgba(245, 158, 11, 0.14); color: #F59E0B; border: 1px solid rgba(245, 158, 11, 0.3); }
      .goal-deadline-pill.overdue { background: rgba(239, 68, 68, 0.14); color: #EF4444; border: 1px solid rgba(239, 68, 68, 0.3); }
      .goal-progress-badge.complete { color: #10B981; background: rgba(16, 185, 129, 0.14); }
      .goal-progress-controls { display: flex; align-items: center; gap: 8px; flex-wrap: nowrap; }
      .goal-progress-slider {
        -webkit-appearance: none; appearance: none;
        flex: 1; min-width: 110px; height: 8px; border-radius: 999px; cursor: pointer; outline: none;
        --thumb-pos: calc(8px + (100% - 16px) * var(--progress-val, 0) / 100);
        margin: 0; padding: 0;
        background: linear-gradient(90deg, var(--slider-fill, var(--color-accent)) 0%, var(--slider-fill-end, #8B5CF6) var(--thumb-pos), var(--color-bg) var(--thumb-pos), var(--color-bg) 100%);
        border: 1px solid var(--color-border);
      }
      .goal-progress-slider.complete {
        --slider-fill: #10B981;
        --slider-fill-end: #34D399;
      }
      .goal-progress-slider::-webkit-slider-thumb {
        -webkit-appearance: none; appearance: none;
        width: 16px; height: 16px; border-radius: 50%;
        background: #ffffff; border: 2px solid var(--slider-fill, var(--color-accent));
        box-shadow: 0 1px 4px rgba(0,0,0,0.35); cursor: pointer; transition: transform 0.15s ease;
      }
      .goal-progress-slider::-webkit-slider-thumb:hover { transform: scale(1.12); }
      .goal-progress-slider::-moz-range-thumb {
        width: 16px; height: 16px; border-radius: 50%;
        background: #ffffff; border: 2px solid var(--slider-fill, var(--color-accent));
        box-shadow: 0 1px 4px rgba(0,0,0,0.35); cursor: pointer;
      }
      .goal-btn-quick { padding: 6px 10px; border-radius: 6px; font-size: 0.72rem; font-weight: 600; cursor: pointer; transition: all 0.15s; border: 1px solid var(--color-border); background: var(--color-bg); color: var(--color-ink); white-space: nowrap; }
      .goal-btn-quick:hover:not(:disabled) { background: var(--color-border); }
      .goal-btn-quick:disabled { opacity: 0.42; cursor: not-allowed; }
      .goal-btn-quick.complete { background: rgba(16, 185, 129, 0.14); color: #10B981; border-color: rgba(16, 185, 129, 0.35); }
      .goal-btn-quick.complete:hover { background: rgba(16, 185, 129, 0.22); }
      .goal-notes { font-size: 0.8rem; color: var(--color-ink-muted); line-height: 1.5; margin: auto 0 0 0; padding-top: 10px; border-top: 1px solid var(--color-border); min-height: 2.6rem; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
      .goals-empty { text-align: center; padding: 60px 24px; color: var(--color-ink-muted); grid-column: 1 / -1; }
      .goals-empty-icon { width: 72px; height: 72px; margin-bottom: 16px; opacity: 0.4; color: var(--color-accent); }
      .goals-empty p { margin: 0 0 8px; font-size: 1rem; color: var(--color-ink); font-weight: 500; }
      .goals-empty small { font-size: 0.85rem; display: block; margin-bottom: 16px; }
      .goals-empty .btn { margin-top: 8px; }
      @media (prefers-color-scheme: dark) {
        .goals-toolbar-select, .goals-toolbar-search input { background-color: var(--color-bg); border-color: var(--color-border); color: var(--color-ink); }
        .goal-btn-icon { background: var(--color-bg); color: var(--color-ink-muted); }
        .goal-btn-icon:hover { background: var(--color-border); color: var(--color-ink); }
        .goal-btn-quick { background: var(--color-bg); border-color: var(--color-border); color: var(--color-ink); }
        .goal-btn-quick:hover { background: var(--color-border); }
      }
      [data-theme="light"] .goals-toolbar-select,
      [data-theme="light"] .goals-toolbar-search input { background-color: var(--color-bg); border-color: var(--color-border); color: var(--color-ink); }
      [data-theme="light"] .goal-btn-icon { background: var(--color-bg); color: var(--color-ink-muted); }
      [data-theme="light"] .goal-btn-icon:hover { background: var(--color-border); color: var(--color-ink); }
      [data-theme="light"] .goal-btn-quick { background: var(--color-bg); border-color: var(--color-border); color: var(--color-ink); }
      [data-theme="light"] .goal-btn-quick:hover { background: var(--color-border); }
      /* Modal form styling */
      #goal-form { display: flex; flex-direction: column; gap: 14px; }
      #goal-form .form-group { display: flex; flex-direction: column; gap: 6px; }
      #goal-form .form-label { font-size: 0.85rem; font-weight: 500; color: var(--color-ink); display: flex; align-items: center; gap: 6px; }
      #goal-form .form-label .required { color: var(--color-high); }
      #goal-form .form-label .optional { font-size: 0.75rem; color: var(--color-ink-muted); font-weight: 400; }
      #goal-form .form-input { padding: 10px 12px; border: 1px solid var(--color-border); border-radius: 8px; background: var(--color-card); color: var(--color-ink); font-size: 0.9rem; font-family: var(--font-ui); transition: border-color 0.15s, box-shadow 0.15s; }
      #goal-form .form-input:focus { outline: none; border-color: var(--color-accent); box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.15); }
      #goal-form .form-row { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
      @media (max-width: 480px) { #goal-form .form-row { grid-template-columns: 1fr; } }
      #goal-form .form-range { width: 100%; accent-color: var(--color-accent); height: 6px; }
      #goal-form textarea.form-input { min-height: 80px; resize: vertical; }
      @media (prefers-color-scheme: dark) {
        #goal-form .form-input { background: var(--color-card); border-color: var(--color-border); color: var(--color-ink); }
      }
      [data-theme="light"] #goal-form .form-input { background: var(--color-card); border-color: var(--color-border); color: var(--color-ink); }
    </style>
    <div class="goals-page">
      <header class="goals-header">
        <div class="goals-header-left">
          <h1 class="goals-title">${t('goalsTitle')}</h1>
          <p class="goals-subtitle">${t('goalsSubtitle')}</p>
        </div>
        <button class="btn btn-primary" data-action="add-goal" style="display: inline-flex; align-items: center; gap: 8px;">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
          ${t('addGoal')}
        </button>
      </header>

      <section class="goals-stats-grid" aria-labelledby="stats-title">
        <h2 id="stats-title" class="sr-only">${t('goalsSubtitle')}</h2>
        <article class="goals-stat-card">
          <div class="goals-stat-icon" style="background: rgba(99, 102, 241, 0.12); color: #6366F1;">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 11l3 3L22 4"></path><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"></path></svg>
          </div>
          <div class="goals-stat-content">
            <span class="goals-stat-label">${t('totalGoals')}</span>
            <span class="goals-stat-value">${totalGoals}</span>
            <span class="goals-stat-sub">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>
              ${completedGoals} ${t('statusCompleted')?.toLowerCase() || 'selesai'}
            </span>
          </div>
        </article>
        <article class="goals-stat-card">
          <div class="goals-stat-icon" style="background: rgba(16, 185, 129, 0.12); color: #10B981;">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>
          </div>
          <div class="goals-stat-content">
            <span class="goals-stat-label">${t('activeGoals')}</span>
            <span class="goals-stat-value">${activeGoals}</span>
            <span class="goals-stat-sub" style="color: #10B981;">${t('statusActive') || 'Aktif'}</span>
          </div>
        </article>
        <article class="goals-stat-card">
          <div class="goals-stat-icon" style="background: rgba(249, 115, 22, 0.12); color: #F97316;">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M12 6v6l4 2"></path></svg>
          </div>
          <div class="goals-stat-content">
            <span class="goals-stat-label">${t('avgProgress')}</span>
            <span class="goals-stat-value">${avgProgress}%</span>
            <div class="goals-stat-progress">
              <div class="goals-stat-progress-fill" style="width: ${avgProgress}%"></div>
            </div>
          </div>
        </article>
      </section>

      <div class="goals-toolbar" role="group" aria-label="${t('filterGoals') || 'Filter Target'}">
        <div class="goals-toolbar-group">
          <span class="goals-toolbar-label">${t('goalStatus') || 'Status'}</span>
          <select class="goals-toolbar-select" data-filter="status">
            ${STATUSES.map(s => `<option value="${s.key}" ${s.key === currentFilterStatus ? 'selected' : ''}>${t(s.label)}</option>`).join('')}
          </select>
        </div>
        <div class="goals-toolbar-group">
          <span class="goals-toolbar-label">${t('goalCategory') || 'Kategori'}</span>
          <select class="goals-toolbar-select" data-filter="category">
            ${CATEGORIES.map(c => `<option value="${c.key}" ${c.key === currentFilterCategory ? 'selected' : ''}>${t(c.label)}</option>`).join('')}
            <option value="all" ${currentFilterCategory === 'all' ? 'selected' : ''}>${t('allCategories')}</option>
          </select>
        </div>
        <div class="goals-toolbar-group">
          <span class="goals-toolbar-label">${isEnglishUI() ? 'Sort' : 'Urutkan'}</span>
          <select class="goals-toolbar-select" data-filter="sort">
            <option value="recent" ${currentSort === 'recent' ? 'selected' : ''}>${isEnglishUI() ? 'Recently Updated' : 'Terbaru Diperbarui'}</option>
            <option value="deadline" ${currentSort === 'deadline' ? 'selected' : ''}>${isEnglishUI() ? 'Nearest Deadline' : 'Tenggat Terdekat'}</option>
            <option value="progress-asc" ${currentSort === 'progress-asc' ? 'selected' : ''}>${isEnglishUI() ? 'Lowest Progress' : 'Progres Terendah'}</option>
            <option value="progress-desc" ${currentSort === 'progress-desc' ? 'selected' : ''}>${isEnglishUI() ? 'Highest Progress' : 'Progres Tertinggi'}</option>
          </select>
        </div>
        <div class="goals-toolbar-group goals-toolbar-search">
          <svg class="goals-toolbar-search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
          <input type="search" placeholder="${isEnglishUI() ? 'Search goals or notes...' : 'Cari target atau catatan...'}" value="${escapeHtml(currentSearch)}" data-filter="search" aria-label="${t('search')}">
        </div>
      </div>

      <section class="goals-grid" aria-label="${t('goalsList') || 'Daftar Target'}">
        ${filteredGoals.length > 0 ? filteredGoals.map(goal => {
          const progress = Number(goal.currentProgress ?? goal.progress ?? 0);
          const status = progress >= 100 ? 'completed' : (goal.status || 'active');
          const cat = goal.category || 'productivity';
          const catLabel = CATEGORIES.find(c => c.key === cat)?.label || 'catProductivity';
          const catColors = CATEGORY_COLORS[cat] || CATEGORY_COLORS.productivity;
          const targetDate = goal.targetDate
            ? new Date(goal.targetDate).toLocaleDateString(isEnglishUI() ? 'en-GB' : 'id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
            : '-';
          const deadlineBadge = getDeadlineBadgeHtml(goal.targetDate, status === 'completed');
          const displayTitle = formatGoalText(goal.title);
          const displayNotes = formatGoalText(goal.notes);
          const doneLabel = progress >= 100
            ? (isEnglishUI() ? '✓ Done' : '✓ Selesai')
            : (isEnglishUI() ? 'Complete' : 'Selesai');
          return `
            <article class="goal-card" data-goal-id="${goal.id}">
              <div class="goal-card-header">
                <div class="goal-badges">
                  <span class="goal-badge" style="background: ${catColors.bg}; border-color: ${catColors.border}; color: ${catColors.text};">${t(catLabel)}</span>
                  <span class="goal-badge" style="background: ${status === 'completed' ? 'rgba(16, 185, 129, 0.12)' : 'rgba(99, 102, 241, 0.12)'}; border-color: ${status === 'completed' ? 'rgba(16, 185, 129, 0.3)' : 'rgba(99, 102, 241, 0.3)'}; color: ${status === 'completed' ? '#10B981' : '#6366F1'};">${t(status === 'completed' ? 'statusCompleted' : 'statusActive')}</span>
                </div>
                <div class="goal-actions-top">
                  <button class="goal-btn-icon" data-action="edit-goal" aria-label="${t('editGoal')}">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                  </button>
                  <button class="goal-btn-icon delete" data-action="delete-goal" aria-label="${t('deleteGoal')}">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                  </button>
                </div>
              </div>
              <h3 class="goal-title">${escapeHtml(displayTitle)}</h3>
              <div class="goal-meta">
                <span class="goal-meta-item">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
                  ${targetDate}
                </span>
                ${deadlineBadge}
              </div>
              <div class="goal-progress">
                <div class="goal-progress-header">
                  <span class="goal-progress-label">${t('goalProgress')}</span>
                  <span class="goal-progress-badge ${progress >= 100 ? 'complete' : ''}">${progress}%</span>
                </div>
                <div class="goal-progress-controls">
                  <input type="range" class="goal-progress-slider ${progress >= 100 ? 'complete' : ''}" style="--progress-val: ${progress}" min="0" max="100" step="5" value="${progress}" data-action="update-progress" aria-label="${t('goalProgress')}: ${progress}%">
                  <button class="goal-btn-quick" data-action="quick-plus10" aria-label="+10%" ${progress >= 100 ? 'disabled' : ''}>+10%</button>
                  <button class="goal-btn-quick ${progress >= 100 ? 'complete' : ''}" data-action="quick-complete" aria-label="${doneLabel}">${doneLabel}</button>
                </div>
              </div>
              ${displayNotes ? `<p class="goal-notes">${escapeHtml(displayNotes)}</p>` : ''}
            </article>
          `;
        }).join('') : `
          <div class="goals-empty">
            <svg class="goals-empty-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M12 2v20M2 12h20"></path><circle cx="12" cy="12" r="4"></circle><path d="M12 8v4M10 12h4"></path></svg>
            <p>${t('noGoalsYet')}</p>
            <small>${t('goalsEmptyDesc') || 'Mulai dengan menambah target pengembangan diri pertama Anda'}</small>
            <button class="btn btn-primary" data-action="add-goal" style="display: inline-flex; align-items: center; gap: 8px; margin-top: 8px;">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
              ${t('addGoal')}
            </button>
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

  // Sort goals
  container.querySelector('[data-filter="sort"]')?.addEventListener('change', e => {
    currentSort = e.target.value;
    render(container);
  });

  // Search (debounced to preserve input focus)
  container.querySelector('[data-filter="search"]')?.addEventListener('input', e => {
    currentSearch = e.target.value;
    clearTimeout(searchDebounceTimer);
    searchDebounceTimer = setTimeout(() => render(container), 300);
  });

  // Add goal button (header + empty state)
  container.querySelectorAll('[data-action="add-goal"]').forEach(btn => {
    btn.addEventListener('click', () => {
      openGoalModal(null, studentId, container);
    });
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
      const confirmed = await confirmDialog(t('confirmDeleteGoal') || 'Hapus target ini?', t('deleteGoal'));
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
      e.target.style.setProperty('--progress-val', val);
      if (val >= 100) e.target.classList.add('complete');
      else e.target.classList.remove('complete');
      const badge = card.querySelector('.goal-progress-badge');
      if (badge) {
        badge.textContent = `${val}%`;
        badge.classList.toggle('complete', val >= 100);
      }
      const plus10Btn = card.querySelector('[data-action="quick-plus10"]');
      if (plus10Btn) plus10Btn.disabled = val >= 100;
      const completeBtn = card.querySelector('[data-action="quick-complete"]');
      if (completeBtn) {
        completeBtn.classList.toggle('complete', val >= 100);
        completeBtn.textContent = val >= 100
          ? (isEnglishUI() ? '✓ Done' : '✓ Selesai')
          : (isEnglishUI() ? 'Complete' : 'Selesai');
      }
    });
    slider.addEventListener('change', async e => {
      const card = e.target.closest('.goal-card');
      const goalId = card?.dataset.goalId;
      if (!goalId) return;
      const val = parseInt(e.target.value);
      const goal = goalRepo.getById ? goalRepo.getById(goalId) : goalRepo.getByStudent(studentId).find(g => g.id === goalId);
      if (goal) {
        const newStatus = val >= 100 ? 'completed' : 'active';
        goalRepo.update(goalId, { currentProgress: val, status: newStatus });
      }
      showToast('info', t('info'), t('goalSaved'));
      render(container);
    });
  });

  // Quick +10% button
  container.querySelectorAll('[data-action="quick-plus10"]').forEach(btn => {
    btn.addEventListener('click', e => {
      const card = e.target.closest('.goal-card');
      const goalId = card?.dataset.goalId;
      if (!goalId) return;
      const slider = card.querySelector('[data-action="update-progress"]');
      if (!slider) return;
      const currentVal = parseInt(slider.value);
      const newVal = Math.min(100, currentVal + 10);
      slider.value = newVal;
      slider.dispatchEvent(new Event('input'));
      slider.dispatchEvent(new Event('change'));
    });
  });

  // Quick complete button
  container.querySelectorAll('[data-action="quick-complete"]').forEach(btn => {
    btn.addEventListener('click', e => {
      const card = e.target.closest('.goal-card');
      const goalId = card?.dataset.goalId;
      if (!goalId) return;
      const slider = card.querySelector('[data-action="update-progress"]');
      if (!slider) return;
      slider.value = 100;
      slider.dispatchEvent(new Event('input'));
      slider.dispatchEvent(new Event('change'));
    });
  });
}

function openGoalModal(goalId, studentId, container) {
  const isEdit = !!goalId;
  const goal = isEdit ? goalRepo.getById(goalId) : null;
  const progress = goal ? Number(goal.currentProgress ?? goal.progress ?? 0) : 0;

  const modalHtml = `
    <form id="goal-form" novalidate>
      <input type="hidden" name="id" value="${goal?.id || ''}">
      <div class="form-group">
        <label for="goal-title" class="form-label">${t('goalTitle')} <span class="required" aria-hidden="true">*</span></label>
        <input type="text" id="goal-title" name="title" class="form-input" required maxlength="120" placeholder="${t('goalTitle')}" value="${escapeHtml(goal?.title || '')}" autofocus>
      </div>
      <div class="form-row">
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
        <label for="goal-progress" class="form-label">${t('goalProgress')}: <span id="modal-progress-value" style="font-weight:700;font-family:var(--font-mono);color:var(--color-accent);background:rgba(99,102,241,0.12);padding:2px 8px;border-radius:999px;font-size:0.75rem;">${progress}%</span></label>
        <input type="range" id="goal-progress" name="currentProgress" min="0" max="100" step="5" value="${progress}" class="form-range" oninput="document.getElementById('modal-progress-value').textContent = this.value + '%'">
      </div>
      <div class="form-group">
        <label for="goal-notes" class="form-label">${t('goalNotes')} <span class="optional">(${t('optional')})</span></label>
        <textarea id="goal-notes" name="notes" class="form-input" rows="3" maxlength="500" placeholder="${t('notesPlaceholder') || 'Catatan...'}">${escapeHtml(goal?.notes || '')}</textarea>
      </div>
    </form>
  `;

  showModal({
    title: isEdit ? t('editGoal') : t('addGoal'),
    body: modalHtml,
    size: 'md',
    actions: [
      { label: t('cancel'), action: 'cancel', variant: 'secondary' },
      { label: t('save'), action: 'save', variant: 'primary' }
    ],
    onAction: async (action) => {
      if (action === 'cancel') return true; // close modal

      if (action === 'save') {
        const modalEl = document.querySelector('.modal-overlay .modal');
        if (!modalEl) return false;
        const form = modalEl.querySelector('#goal-form');
        if (!form) return false;
        const formData = new FormData(form);
        const title = formData.get('title')?.trim();
        if (!title) {
          showToast('error', t('error'), t('required'));
          return false; // don't close modal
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
        return true; // close modal
      }
      return true;
    }
  });
}

export async function init(container, route) {
  // No additional initialization needed
}