/**
 * SWBCS - Academic Advisor Portal View (Tahap 5A)
 * View shared student academic/well-being data (respecting privacy toggles)
 * and send/manage guidance recommendations.
 */

import { t } from '../i18n.js';
import { getSession } from '../storage.js';
import {
  taskRepo,
  reflectionRepo,
  goalRepo,
  shareRepo,
  advisorRecRepo,
  initStore
} from '../store.js';
import { loadSampleData } from '../services/SeedData.js';
import { showToast, showModal, confirmDialog, escapeHtml } from '../ui.js';

let activeTab = 'overview'; // 'overview' | 'recommendations'
let recFilter = 'all'; // 'all' | 'unread' | 'acknowledged'
let autoSeeded = false;

const PRIORITY_STYLES = {
  high: { bg: 'rgba(239, 68, 68, 0.14)', border: 'rgba(239, 68, 68, 0.35)', text: '#F87171', labelKey: 'advPriorityHigh' },
  medium: { bg: 'rgba(245, 158, 11, 0.14)', border: 'rgba(245, 158, 11, 0.35)', text: '#FBBF24', labelKey: 'advPriorityMedium' },
  low: { bg: 'rgba(16, 185, 129, 0.14)', border: 'rgba(16, 185, 129, 0.35)', text: '#34D399', labelKey: 'advPriorityLow' }
};

function formatRupiah(amount) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0
  }).format(Number(amount) || 0);
}

function formatDateDisplay(dateStr) {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  const isEnglish = t('navTasks') === 'Tasks';
  return d.toLocaleDateString(isEnglish ? 'en-US' : 'id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
}

function getShareRecord(studentId) {
  const all = shareRepo.getAll();
  return all.find(s => s.studentId === studentId) || all[0] || null;
}

function readPermissions(record) {
  if (!record) return { workload: true, tasks: true, reflection: false, goals: true };
  const perms = record.permissions || {};
  const scopes = Array.isArray(record.sharedScopes)
    ? record.sharedScopes
    : (Array.isArray(record.scopes) ? record.scopes : []);

  const pick = (directKey, permKey, scopeKey, fallback) => {
    if (typeof record[directKey] === 'boolean') return record[directKey];
    if (typeof perms[permKey] === 'boolean') return perms[permKey];
    if (scopes.length > 0) return scopes.includes(scopeKey);
    return fallback;
  };

  return {
    workload: pick('shareWorkload', 'workload', 'workload', true),
    tasks: pick('shareTasks', 'tasks', 'tasks', true),
    reflection: pick('shareReflection', 'reflection', 'reflection', false),
    goals: pick('shareGoals', 'goals', 'goals', true)
  };
}

function isRecAcknowledged(rec) {
  return rec?.isRead === true || ['acknowledged', 'read', 'completed'].includes(rec?.status);
}

function extractRecBody(rec) {
  const candidates = [
    rec.description,
    rec.message,
    rec.detail,
    rec.content,
    rec.recommendation,
    rec.notes
  ];
  const found = candidates.find(v => typeof v === 'string' && v.trim().length > 0);
  return found ? found.trim() : '';
}

function renderLockedCard(title, iconSvg) {
  return `
    <article class="adv-card adv-card-locked">
      <div class="adv-card-header">
        <h3 class="adv-card-title">${iconSvg}<span>${title}</span></h3>
        <span class="adv-pill adv-pill-muted">${t('sharedDataPrivate')}</span>
      </div>
      <div class="adv-locked-body">
        <svg class="adv-locked-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
        <p>${t('sharedDataPrivate')}</p>
        <small>${t('sharedDataPrivateHint')}</small>
      </div>
    </article>
  `;
}

export async function render(container) {
  const session = getSession();
  const advisor = session?.user || { id: 'advisor-1', name: 'Dr. Budi Santoso', role: 'advisor' };
  const studentId = session?.demoWorkspaceId || '20240001';

  if (!autoSeeded && shareRepo.getAll().length === 0 && taskRepo.getAll().length === 0) {
    autoSeeded = true;
    try {
      await loadSampleData('20240001');
      await initStore();
    } catch (err) {
      console.warn('[AdvisorPortal] Auto-seed skipped:', err);
    }
  }

  const shareRecord = getShareRecord(studentId);
  const studentName = shareRecord?.studentName || 'Demo Student';
  const targetStudentId = shareRecord?.studentId || studentId;
  const perms = readPermissions(shareRecord);
  const sharedCount = Object.values(perms).filter(Boolean).length;

  const byStudentTasks = typeof taskRepo.getByStudent === 'function' ? taskRepo.getByStudent(targetStudentId) : [];
  const tasks = byStudentTasks.length > 0 ? byStudentTasks : taskRepo.getAll();

  const byStudentReflections = typeof reflectionRepo.getByStudent === 'function' ? reflectionRepo.getByStudent(targetStudentId) : [];
  const reflections = (byStudentReflections.length > 0 ? byStudentReflections : reflectionRepo.getAll())
    .slice()
    .sort((a, b) => new Date(b.createdAt || b.weekStart || 0) - new Date(a.createdAt || a.weekStart || 0));

  const byStudentGoals = typeof goalRepo.getByStudent === 'function' ? goalRepo.getByStudent(targetStudentId) : [];
  const goals = byStudentGoals.length > 0 ? byStudentGoals : goalRepo.getAll();

  const allRecs = advisorRecRepo.getAll()
    .slice()
    .sort((a, b) => new Date(b.createdAt || b.updatedAt || 0) - new Date(a.createdAt || a.updatedAt || 0));
  const unreadRecs = allRecs.filter(r => !isRecAcknowledged(r)).length;
  const filteredRecs = allRecs.filter(r => {
    if (recFilter === 'unread') return !isRecAcknowledged(r);
    if (recFilter === 'acknowledged') return isRecAcknowledged(r);
    return true;
  });

  const activeTasks = tasks.filter(item => item.status !== 'Completed');
  const overdueTasks = activeTasks.filter(item => item.dueDate && new Date(item.dueDate) < new Date());
  const totalEstHours = activeTasks.reduce((sum, item) => sum + (Number(item.estimatedHours) || 0), 0);
  const totalActiveFunds = activeTasks.reduce((sum, item) => sum + (Number(item.fundsNeeded) || 0), 0);

  container.innerHTML = `
    <style>
      .adv-portal { font-family: var(--font-ui); }
      .adv-header { display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 12px; margin-bottom: 20px; }
      .adv-header-left { display: flex; flex-direction: column; gap: 4px; }
      .adv-title { margin: 0; font-size: 1.5rem; font-weight: 700; color: var(--color-ink); line-height: 1.3; }
      .adv-subtitle { margin: 0; font-size: 0.875rem; color: var(--color-ink-muted); }
      .adv-btn-primary { display: inline-flex; align-items: center; gap: 8px; }

      .adv-stats-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; margin-bottom: 20px; }
      @media (max-width: 1024px) { .adv-stats-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
      @media (max-width: 600px) { .adv-stats-grid { grid-template-columns: 1fr; } }
      .adv-stat-card { background: var(--color-card); border: 1px solid var(--color-border); border-radius: 12px; padding: 16px 18px; display: flex; align-items: center; gap: 12px; }
      .adv-stat-icon { width: 40px; height: 40px; border-radius: 10px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
      .adv-stat-icon svg { width: 20px; height: 20px; }
      .adv-stat-content { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
      .adv-stat-label { font-size: 0.68rem; color: var(--color-ink-muted); text-transform: uppercase; letter-spacing: 0.05em; font-weight: 600; }
      .adv-stat-value { font-size: 1.6rem; font-weight: 700; font-family: var(--font-mono); color: var(--color-ink); line-height: 1.15; }

      .adv-student-bar { background: var(--color-card); border: 1px solid var(--color-border); border-radius: 12px; padding: 14px 18px; margin-bottom: 18px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; }
      .adv-student-id { display: flex; align-items: center; gap: 12px; }
      .adv-student-avatar { width: 38px; height: 38px; border-radius: 999px; background: rgba(99, 102, 241, 0.16); border: 1px solid rgba(99, 102, 241, 0.32); color: #818CF8; font-weight: 700; display: flex; align-items: center; justify-content: center; }
      .adv-student-name { font-size: 0.95rem; font-weight: 600; color: var(--color-ink); }
      .adv-student-meta { font-size: 0.78rem; color: var(--color-ink-muted); font-family: var(--font-mono); }
      .adv-scope-pills { display: flex; flex-wrap: wrap; gap: 6px; }

      .adv-tabs-row { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; margin-bottom: 16px; }
      .adv-tabs { display: inline-flex; flex-wrap: wrap; gap: 6px; padding: 4px; background: var(--color-card); border: 1px solid var(--color-border); border-radius: 10px; }
      .adv-tab { display: inline-flex; align-items: center; gap: 8px; padding: 8px 14px; border: 1px solid transparent; border-radius: 8px; background: transparent; color: var(--color-ink-muted); font-size: 0.85rem; font-weight: 500; cursor: pointer; transition: all 0.15s; }
      .adv-tab:hover { color: var(--color-ink); background: var(--color-bg); }
      .adv-tab.active { background: rgba(99, 102, 241, 0.16); border-color: rgba(99, 102, 241, 0.35); color: var(--color-ink); font-weight: 600; }
      .adv-tab-badge { font-size: 0.7rem; font-family: var(--font-mono); font-weight: 700; padding: 2px 7px; border-radius: 999px; background: var(--color-bg); color: var(--color-ink-muted); }
      .adv-tab.active .adv-tab-badge { background: rgba(99, 102, 241, 0.25); color: #818CF8; }

      .adv-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
      @media (max-width: 900px) { .adv-grid { grid-template-columns: 1fr; } }

      .adv-card { background: var(--color-card); border: 1px solid var(--color-border); border-radius: 12px; padding: 18px 20px; display: flex; flex-direction: column; gap: 14px; }
      .adv-card-locked { border-style: dashed; opacity: 0.88; }
      .adv-card-header { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; }
      .adv-card-title { margin: 0; font-size: 1rem; font-weight: 600; color: var(--color-ink); display: inline-flex; align-items: center; gap: 8px; }
      .adv-card-title svg { width: 18px; height: 18px; color: #818CF8; flex-shrink: 0; }

      .adv-pill { font-size: 0.65rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; padding: 3px 9px; border-radius: 999px; border: 1px solid transparent; display: inline-flex; align-items: center; gap: 4px; }
      .adv-pill-on { background: rgba(16, 185, 129, 0.14); border-color: rgba(16, 185, 129, 0.35); color: #34D399; }
      .adv-pill-muted { background: var(--color-bg); border-color: var(--color-border); color: var(--color-ink-muted); }

      .adv-mini-metrics { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
      .adv-mini-box { background: var(--color-bg); border: 1px solid var(--color-border); border-radius: 10px; padding: 12px; display: flex; flex-direction: column; gap: 3px; }
      .adv-mini-label { font-size: 0.72rem; color: var(--color-ink-muted); }
      .adv-mini-val { font-size: 1.15rem; font-weight: 700; font-family: var(--font-mono); color: var(--color-ink); }

      .adv-list { display: flex; flex-direction: column; gap: 8px; max-height: 290px; overflow-y: auto; }
      .adv-row { background: var(--color-bg); border: 1px solid var(--color-border); border-radius: 10px; padding: 10px 12px; display: flex; justify-content: space-between; align-items: center; gap: 10px; }
      .adv-row-main { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
      .adv-row-title { font-size: 0.86rem; font-weight: 600; color: var(--color-ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .adv-row-sub { font-size: 0.75rem; color: var(--color-ink-muted); }

      .adv-goal-row { background: var(--color-bg); border: 1px solid var(--color-border); border-radius: 10px; padding: 12px; display: flex; flex-direction: column; gap: 8px; }
      .adv-goal-top { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
      .adv-progress-bar { height: 7px; background: var(--color-card); border-radius: 999px; overflow: hidden; }
      .adv-progress-fill { height: 100%; border-radius: 999px; background: linear-gradient(90deg, #6366F1, #8B5CF6); }
      .adv-progress-fill.done { background: linear-gradient(90deg, #10B981, #34D399); }

      .adv-reflection-scores { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
      .adv-score-chip { background: var(--color-bg); border: 1px solid var(--color-border); border-radius: 8px; padding: 8px; text-align: center; }
      .adv-score-chip span { display: block; font-size: 0.68rem; color: var(--color-ink-muted); }
      .adv-score-chip strong { font-size: 1rem; font-family: var(--font-mono); color: var(--color-ink); }
      .adv-reflection-note { margin: 0; font-size: 0.82rem; color: var(--color-ink-muted); background: var(--color-bg); border: 1px solid var(--color-border); border-radius: 8px; padding: 10px 12px; line-height: 1.5; }

      .adv-locked-body { text-align: center; padding: 28px 16px; color: var(--color-ink-muted); }
      .adv-locked-icon { width: 38px; height: 38px; margin: 0 auto 10px; opacity: 0.55; display: block; }
      .adv-locked-body p { margin: 0 0 4px; font-size: 0.9rem; font-weight: 600; color: var(--color-ink); }
      .adv-locked-body small { font-size: 0.78rem; }

      .adv-rec-filters { display: inline-flex; flex-wrap: wrap; gap: 4px; padding: 4px; background: var(--color-card); border: 1px solid var(--color-border); border-radius: 10px; }
      .adv-rec-filter { padding: 6px 12px; border: 1px solid transparent; border-radius: 7px; background: transparent; color: var(--color-ink-muted); font-size: 0.8rem; font-weight: 500; cursor: pointer; }
      .adv-rec-filter.active { background: rgba(99, 102, 241, 0.16); border-color: rgba(99, 102, 241, 0.35); color: var(--color-ink); font-weight: 600; }

      .adv-rec-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(340px, 1fr)); gap: 16px; }
      @media (max-width: 640px) { .adv-rec-grid { grid-template-columns: 1fr; } }
      .adv-rec-card { background: var(--color-card); border: 1px solid var(--color-border); border-radius: 12px; padding: 18px 20px; display: flex; flex-direction: column; gap: 10px; }
      .adv-rec-card.is-unread { border-left: 3px solid #6366F1; }
      .adv-rec-title { margin: 0; font-size: 1rem; font-weight: 600; color: var(--color-ink); }
      .adv-rec-body { margin: 0; font-size: 0.85rem; color: var(--color-ink-muted); line-height: 1.55; flex: 1; white-space: pre-line; }
      .adv-rec-footer { display: flex; justify-content: space-between; align-items: center; gap: 10px; padding-top: 10px; border-top: 1px solid var(--color-border); font-size: 0.76rem; color: var(--color-ink-muted); }
      .adv-btn-danger { padding: 6px 10px; border-radius: 8px; border: 1px solid rgba(239, 68, 68, 0.35); background: rgba(239, 68, 68, 0.1); color: #F87171; font-size: 0.76rem; font-weight: 600; cursor: pointer; }
      .adv-btn-danger:hover { background: rgba(239, 68, 68, 0.2); }

      .adv-empty { grid-column: 1 / -1; text-align: center; padding: 48px 20px; background: var(--color-card); border: 1px dashed var(--color-border); border-radius: 12px; color: var(--color-ink-muted); }
      .adv-empty p { margin: 0 0 12px; font-weight: 600; color: var(--color-ink); }

      #adv-rec-form { display: flex; flex-direction: column; gap: 14px; }
      #adv-rec-form .form-group { display: flex; flex-direction: column; gap: 6px; }
      #adv-rec-form .form-row { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
      @media (max-width: 480px) { #adv-rec-form .form-row { grid-template-columns: 1fr; } }
      #adv-rec-form .form-label { font-size: 0.85rem; font-weight: 500; color: var(--color-ink); }
      #adv-rec-form .form-input { width: 100%; padding: 9px 12px; border: 1px solid var(--color-border); border-radius: 8px; background-color: var(--color-bg); color: var(--color-ink); font-size: 0.9rem; font-family: var(--font-ui); box-sizing: border-box; }
      #adv-rec-form select.form-input { padding-right: 34px; appearance: none; -webkit-appearance: none; -moz-appearance: none; background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='14' viewBox='0 0 24 24' fill='none' stroke='%2394a3b8' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E"); background-repeat: no-repeat; background-position: right 10px center; background-size: 14px 14px; }
      #adv-rec-form textarea.form-input { min-height: 92px; resize: vertical; }
      #adv-rec-form .form-input:focus { outline: none; border-color: #6366F1; box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.16); }
    </style>

    <div class="adv-portal">
      <header class="adv-header">
        <div class="adv-header-left">
          <h1 class="adv-title">${t('advisorPortalTitle')}</h1>
          <p class="adv-subtitle">${t('advisorPortalSubtitle')}</p>
        </div>
        <button type="button" class="btn btn-primary adv-btn-primary" data-action="send-rec">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
          ${t('sendRecommendationBtn')}
        </button>
      </header>

      <section class="adv-stats-grid">
        <article class="adv-stat-card">
          <div class="adv-stat-icon" style="background: rgba(99, 102, 241, 0.14); color: #818CF8;">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
          </div>
          <div class="adv-stat-content">
            <span class="adv-stat-label">${t('studentsSharingData')}</span>
            <span class="adv-stat-value">${sharedCount > 0 ? 1 : 0}</span>
          </div>
        </article>

        <article class="adv-stat-card">
          <div class="adv-stat-icon" style="background: rgba(16, 185, 129, 0.14); color: #34D399;">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg>
          </div>
          <div class="adv-stat-content">
            <span class="adv-stat-label">${t('advisorSharedCategories')}</span>
            <span class="adv-stat-value">${sharedCount}/4</span>
          </div>
        </article>

        <article class="adv-stat-card">
          <div class="adv-stat-icon" style="background: rgba(14, 165, 233, 0.14); color: #38BDF8;">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>
          </div>
          <div class="adv-stat-content">
            <span class="adv-stat-label">${t('totalRecommendations')}</span>
            <span class="adv-stat-value">${allRecs.length}</span>
          </div>
        </article>

        <article class="adv-stat-card">
          <div class="adv-stat-icon" style="background: rgba(245, 158, 11, 0.14); color: #FBBF24;">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><circle cx="12" cy="12" r="4"></circle></svg>
          </div>
          <div class="adv-stat-content">
            <span class="adv-stat-label">${t('totalStudentGoals')}</span>
            <span class="adv-stat-value">${perms.goals ? goals.length : '-'}</span>
          </div>
        </article>
      </section>

      <div class="adv-student-bar">
        <div class="adv-student-id">
          <div class="adv-student-avatar">${escapeHtml(studentName.charAt(0).toUpperCase())}</div>
          <div>
            <div class="adv-student-name">${escapeHtml(studentName)}</div>
            <div class="adv-student-meta">NIM ${escapeHtml(targetStudentId)}</div>
          </div>
        </div>
        <div class="adv-scope-pills">
          <span class="adv-pill ${perms.workload ? 'adv-pill-on' : 'adv-pill-muted'}">${t('shareWorkloadLabel')}</span>
          <span class="adv-pill ${perms.tasks ? 'adv-pill-on' : 'adv-pill-muted'}">${t('shareTasksLabel')}</span>
          <span class="adv-pill ${perms.reflection ? 'adv-pill-on' : 'adv-pill-muted'}">${t('shareReflectionLabel')}</span>
          <span class="adv-pill ${perms.goals ? 'adv-pill-on' : 'adv-pill-muted'}">${t('shareGoalsLabel')}</span>
        </div>
      </div>

      <div class="adv-tabs-row">
        <div class="adv-tabs" role="tablist">
          <button type="button" class="adv-tab ${activeTab === 'overview' ? 'active' : ''}" data-tab="overview">
            ${t('tabStudentOverview')}
            <span class="adv-tab-badge">${sharedCount}/4</span>
          </button>
          <button type="button" class="adv-tab ${activeTab === 'recommendations' ? 'active' : ''}" data-tab="recommendations">
            ${t('tabSentRecs')}
            <span class="adv-tab-badge">${allRecs.length}</span>
          </button>
        </div>

        ${activeTab === 'recommendations' ? `
          <div class="adv-rec-filters" role="group">
            <button type="button" class="adv-rec-filter ${recFilter === 'all' ? 'active' : ''}" data-rec-filter="all">${t('advisorFilterAll')} (${allRecs.length})</button>
            <button type="button" class="adv-rec-filter ${recFilter === 'unread' ? 'active' : ''}" data-rec-filter="unread">${t('advisorFilterUnread')} (${unreadRecs})</button>
            <button type="button" class="adv-rec-filter ${recFilter === 'acknowledged' ? 'active' : ''}" data-rec-filter="acknowledged">${t('advisorFilterAck')} (${allRecs.length - unreadRecs})</button>
          </div>
        ` : ''}
      </div>

      ${activeTab === 'overview'
        ? renderOverviewTab({ perms, activeTasks, overdueTasks, totalEstHours, totalActiveFunds, tasks, reflections, goals })
        : renderRecommendationsTab(filteredRecs)}
    </div>
  `;

  bindEvents(container, advisor, targetStudentId);
}

export function init() {
  // Events are bound inside render() to stay synced on tab/filter updates
}

function renderOverviewTab({ perms, activeTasks, overdueTasks, totalEstHours, totalActiveFunds, tasks, reflections, goals }) {
  const workloadIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"></polyline></svg>';
  const tasksIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 11l3 3L22 4"></path><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"></path></svg>';
  const reflIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"></path><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>';
  const goalsIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><circle cx="12" cy="12" r="4"></circle></svg>';

  const workloadCard = perms.workload ? `
    <article class="adv-card">
      <div class="adv-card-header">
        <h3 class="adv-card-title">${workloadIcon}<span>${t('shareWorkloadLabel')}</span></h3>
        <span class="adv-pill adv-pill-on">${t('sharingActiveBadge')}</span>
      </div>
      <div class="adv-mini-metrics">
        <div class="adv-mini-box">
          <span class="adv-mini-label">${t('advisorWorkloadActiveTasks')}</span>
          <span class="adv-mini-val">${activeTasks.length}</span>
        </div>
        <div class="adv-mini-box">
          <span class="adv-mini-label">${t('advisorWorkloadOverdue')}</span>
          <span class="adv-mini-val" style="color: ${overdueTasks.length > 0 ? '#F87171' : 'var(--color-ink)'};">${overdueTasks.length}</span>
        </div>
        <div class="adv-mini-box">
          <span class="adv-mini-label">${t('advisorWorkloadEstHours')}</span>
          <span class="adv-mini-val">${totalEstHours.toFixed(1)}h</span>
        </div>
        <div class="adv-mini-box">
          <span class="adv-mini-label">${t('advisorWorkloadFunds')}</span>
          <span class="adv-mini-val" style="font-size: 0.95rem;">${formatRupiah(totalActiveFunds)}</span>
        </div>
      </div>
    </article>
  ` : renderLockedCard(t('shareWorkloadLabel'), workloadIcon);

  const tasksCard = perms.tasks ? `
    <article class="adv-card">
      <div class="adv-card-header">
        <h3 class="adv-card-title">${tasksIcon}<span>${t('shareTasksLabel')}</span></h3>
        <span class="adv-pill adv-pill-on">${tasks.length}</span>
      </div>
      ${tasks.length > 0 ? `
        <div class="adv-list">
          ${tasks.slice(0, 6).map(item => `
            <div class="adv-row">
              <div class="adv-row-main">
                <span class="adv-row-title">${escapeHtml(item.title)}</span>
                <span class="adv-row-sub">${formatDateDisplay(item.dueDate)} · ${Number(item.estimatedHours) || 0}h${Number(item.fundsNeeded) > 0 ? ` · ${formatRupiah(item.fundsNeeded)}` : ''}</span>
              </div>
              <span class="adv-pill ${item.status === 'Completed' ? 'adv-pill-on' : 'adv-pill-muted'}">${escapeHtml(item.status || 'Active')}</span>
            </div>
          `).join('')}
        </div>
      ` : `<p class="adv-row-sub">${t('advisorNoTasks')}</p>`}
    </article>
  ` : renderLockedCard(t('shareTasksLabel'), tasksIcon);

  const latestRefl = reflections[0];
  const avgRefl = latestRefl
    ? (((Number(latestRefl.q1) || 0) + (Number(latestRefl.q2) || 0) + (Number(latestRefl.q3) || 0) + (Number(latestRefl.q4) || 0)) / 4).toFixed(1)
    : null;

  const reflectionCard = perms.reflection ? `
    <article class="adv-card">
      <div class="adv-card-header">
        <h3 class="adv-card-title">${reflIcon}<span>${t('shareReflectionLabel')}</span></h3>
        <span class="adv-pill adv-pill-on">${latestRefl ? `${t('advisorAvgScore')}: ${avgRefl}/5` : '0'}</span>
      </div>
      ${latestRefl ? `
        <div class="adv-reflection-scores">
          <div class="adv-score-chip"><span>Q1</span><strong>${latestRefl.q1 ?? '-'}</strong></div>
          <div class="adv-score-chip"><span>Q2</span><strong>${latestRefl.q2 ?? '-'}</strong></div>
          <div class="adv-score-chip"><span>Q3</span><strong>${latestRefl.q3 ?? '-'}</strong></div>
          <div class="adv-score-chip"><span>Q4</span><strong>${latestRefl.q4 ?? '-'}</strong></div>
        </div>
        <p class="adv-reflection-note"><strong>${t('advisorLatestReflection')} (${formatDateDisplay(latestRefl.createdAt || latestRefl.weekStart)}):</strong><br>${escapeHtml(latestRefl.notes || latestRefl.comment || '-')}</p>
      ` : `<p class="adv-row-sub">${t('advisorNoReflections')}</p>`}
    </article>
  ` : renderLockedCard(t('shareReflectionLabel'), reflIcon);

  const goalsCard = perms.goals ? `
    <article class="adv-card">
      <div class="adv-card-header">
        <h3 class="adv-card-title">${goalsIcon}<span>${t('shareGoalsLabel')}</span></h3>
        <span class="adv-pill adv-pill-on">${goals.length}</span>
      </div>
      ${goals.length > 0 ? `
        <div class="adv-list">
          ${goals.map(g => {
            const prog = Number(g.currentProgress ?? g.progress ?? 0);
            const done = prog >= 100 || g.status === 'completed';
            return `
              <div class="adv-goal-row">
                <div class="adv-goal-top">
                  <span class="adv-row-title">${escapeHtml(g.title)}</span>
                  <span class="adv-pill ${done ? 'adv-pill-on' : 'adv-pill-muted'}">${prog}%</span>
                </div>
                <div class="adv-progress-bar">
                  <div class="adv-progress-fill ${done ? 'done' : ''}" style="width: ${Math.min(100, Math.max(0, prog))}%;"></div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      ` : `<p class="adv-row-sub">${t('advisorNoGoals')}</p>`}
    </article>
  ` : renderLockedCard(t('shareGoalsLabel'), goalsIcon);

  return `<section class="adv-grid">${workloadCard}${tasksCard}${reflectionCard}${goalsCard}</section>`;
}

function renderRecommendationsTab(recs) {
  return `
    <section class="adv-rec-grid">
      ${recs.length > 0 ? recs.map(rec => {
        const ack = isRecAcknowledged(rec);
        const pKey = (rec.priority || 'medium').toLowerCase();
        const pStyle = PRIORITY_STYLES[pKey] || PRIORITY_STYLES.medium;
        const body = extractRecBody(rec);
        return `
          <article class="adv-rec-card ${ack ? '' : 'is-unread'}">
            <div class="adv-card-header">
              <div style="display: flex; flex-wrap: wrap; gap: 6px;">
                <span class="adv-pill" style="background: ${ack ? 'rgba(16, 185, 129, 0.14)' : 'rgba(99, 102, 241, 0.16)'}; border-color: ${ack ? 'rgba(16, 185, 129, 0.35)' : 'rgba(99, 102, 241, 0.35)'}; color: ${ack ? '#34D399' : '#818CF8'};">
                  ${ack ? t('acknowledgedBadge') : t('unreadBadge')}
                </span>
                ${rec.category ? `<span class="adv-pill adv-pill-muted">${escapeHtml(rec.category)}</span>` : ''}
                <span class="adv-pill" style="background: ${pStyle.bg}; border-color: ${pStyle.border}; color: ${pStyle.text};">${t(pStyle.labelKey)}</span>
              </div>
              <span style="font-size: 0.74rem; color: var(--color-ink-muted);">${formatDateDisplay(rec.createdAt || rec.updatedAt)}</span>
            </div>
            <h3 class="adv-rec-title">${escapeHtml(rec.title || '-')}</h3>
            ${body ? `<p class="adv-rec-body">${escapeHtml(body)}</p>` : ''}
            <div class="adv-rec-footer">
              <span>${escapeHtml(rec.advisorName || 'Dr. Budi Santoso')}</span>
              <button type="button" class="adv-btn-danger" data-action="delete-rec" data-rec-id="${escapeHtml(rec.id)}">${t('deleteRecBtn')}</button>
            </div>
          </article>
        `;
      }).join('') : `
        <div class="adv-empty">
          <p>${t('noSentRecs')}</p>
          <button type="button" class="btn btn-primary" data-action="send-rec">${t('sendRecommendationBtn')}</button>
        </div>
      `}
    </section>
  `;
}

function bindEvents(container, advisor, targetStudentId) {
  container.querySelectorAll('[data-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      const next = btn.dataset.tab;
      if (next && next !== activeTab) {
        activeTab = next;
        render(container);
      }
    });
  });

  container.querySelectorAll('[data-rec-filter]').forEach(btn => {
    btn.addEventListener('click', () => {
      recFilter = btn.dataset.recFilter || 'all';
      render(container);
    });
  });

  container.querySelectorAll('[data-action="send-rec"]').forEach(btn => {
    btn.addEventListener('click', () => openRecommendationModal(container, advisor, targetStudentId));
  });

  container.querySelectorAll('[data-action="delete-rec"]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const recId = btn.dataset.recId;
      if (!recId) return;
      const confirmed = await confirmDialog(t('confirmDeleteRec'), t('deleteRecBtn'));
      if (confirmed) {
        advisorRecRepo.delete(recId);
        showToast('success', t('success'), t('recDeletedSuccess'));
        render(container);
      }
    });
  });
}

function openRecommendationModal(container, advisor, targetStudentId) {
  const modalHtml = `
    <form id="adv-rec-form">
      <div class="form-group">
        <label for="rec-title" class="form-label">${t('recTitleLabel')} *</label>
        <input type="text" id="rec-title" name="title" class="form-input" required maxlength="140" placeholder="${t('recTitleLabel')}">
      </div>
      <div class="form-row">
        <div class="form-group">
          <label for="rec-category" class="form-label">${t('recCategoryLabel')}</label>
          <select id="rec-category" name="category" class="form-input">
            <option value="Academic">Academic</option>
            <option value="Course">Course</option>
            <option value="Career">Career</option>
            <option value="Well-being">Well-being</option>
            <option value="Support Service">Support Service</option>
          </select>
        </div>
        <div class="form-group">
          <label for="rec-priority" class="form-label">${t('recPriorityLabel')}</label>
          <select id="rec-priority" name="priority" class="form-input">
            <option value="high">${t('advPriorityHigh')}</option>
            <option value="medium" selected>${t('advPriorityMedium')}</option>
            <option value="low">${t('advPriorityLow')}</option>
          </select>
        </div>
      </div>
      <div class="form-group">
        <label for="rec-desc" class="form-label">${t('recDescLabel')} *</label>
        <textarea id="rec-desc" name="description" class="form-input" required maxlength="600" placeholder="${t('recDescLabel')}"></textarea>
      </div>
    </form>
  `;

  showModal({
    title: t('sendRecommendationBtn'),
    body: modalHtml,
    size: 'md',
    actions: [
      { label: t('cancel'), action: 'cancel', variant: 'secondary' },
      { label: t('sendRecommendationBtn'), action: 'submit', variant: 'primary' }
    ],
    onAction: async (action) => {
      if (action === 'cancel') return true;
      if (action !== 'submit') return false;

      const form = document.querySelector('.modal-overlay .modal #adv-rec-form');
      if (!form) return false;

      const fd = new FormData(form);
      const title = (fd.get('title') || '').toString().trim();
      const category = (fd.get('category') || 'Academic').toString().trim();
      const priority = (fd.get('priority') || 'medium').toString().trim();
      const description = (fd.get('description') || '').toString().trim();

      if (!title || !description) {
        showToast('error', t('error'), t('required'));
        return false;
      }

      const now = new Date().toISOString();
      advisorRecRepo.create({
        studentId: targetStudentId,
        advisorId: advisor.id || 'advisor-1',
        advisorName: advisor.name || 'Dr. Budi Santoso',
        title,
        category,
        priority,
        description,
        message: description,
        status: 'unread',
        isRead: false,
        createdAt: now,
        updatedAt: now
      });

      showToast('success', t('success'), t('recSentSuccess'));
      activeTab = 'recommendations';
      await render(container);
      return true;
    }
  });
}
