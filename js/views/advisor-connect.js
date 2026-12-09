/**
 * SWBCS - Academic Advisor Connection View
 * Manage student data-sharing permissions and view advisor recommendations
 */

import { t } from '../i18n.js';
import { getSession } from '../storage.js';
import { shareRepo, advisorRecRepo, initStore } from '../store.js';
import { loadSampleData } from '../services/SeedData.js';
import { showToast, escapeHtml } from '../ui.js';

let recFilter = 'all'; // 'all' | 'unread' | 'acknowledged'
let autoSeeded = false;

const PRIORITY_STYLES = {
  high: { bg: 'rgba(239, 68, 68, 0.14)', border: 'rgba(239, 68, 68, 0.35)', text: '#F87171' },
  medium: { bg: 'rgba(245, 158, 11, 0.14)', border: 'rgba(245, 158, 11, 0.35)', text: '#FBBF24' },
  low: { bg: 'rgba(16, 185, 129, 0.14)', border: 'rgba(16, 185, 129, 0.35)', text: '#34D399' },
  default: { bg: 'rgba(99, 102, 241, 0.14)', border: 'rgba(99, 102, 241, 0.35)', text: '#818CF8' }
};

function getShareRecord(studentId) {
  const byStudent = typeof shareRepo.getByStudent === 'function'
    ? shareRepo.getByStudent(studentId)
    : shareRepo.getAll().filter(s => s.studentId === studentId);
  if (Array.isArray(byStudent) && byStudent.length > 0) return byStudent[0];
  if (byStudent && !Array.isArray(byStudent)) return byStudent;
  return shareRepo.getAll()[0] || null;
}

function readPermissionFlags(record) {
  if (!record) {
    return { workload: true, tasks: true, reflection: false, goals: true };
  }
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

function formatDateDisplay(dateStr) {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}

export async function render(container) {
  const session = getSession();
  const user = session?.user || { studentId: '20240001', name: 'Demo Student' };
  const studentId = session?.demoWorkspaceId || user.studentId || '20240001';
  const isDemo = Boolean(session?.isDemo || session?.demoWorkspaceId || user.email?.includes('demo'));

  if (!autoSeeded && isDemo && shareRepo.getAll().length === 0 && advisorRecRepo.getAll().length === 0) {
    autoSeeded = true;
    try {
      await loadSampleData('20240001');
      await initStore();
    } catch (err) {
      console.warn('[AdvisorConnect] Auto-seed skipped:', err);
    }
  }

  const shareRecord = getShareRecord(studentId);
  const perms = readPermissionFlags(shareRecord);
  const sharedCount = Object.values(perms).filter(Boolean).length;
  const advisorName = shareRecord?.advisorName || 'Dr. Budi Santoso';

  const byStudentRecs = typeof advisorRecRepo.getByStudent === 'function'
    ? advisorRecRepo.getByStudent(studentId)
    : advisorRecRepo.getAll().filter(r => r.studentId === studentId);
  const allRecs = (Array.isArray(byStudentRecs) && byStudentRecs.length > 0 ? byStudentRecs : advisorRecRepo.getAll())
    .slice()
    .sort((a, b) => new Date(b.createdAt || b.updatedAt || 0) - new Date(a.createdAt || a.updatedAt || 0));

  const unreadCount = allRecs.filter(r => !isRecAcknowledged(r)).length;
  const filteredRecs = allRecs.filter(r => {
    if (recFilter === 'unread') return !isRecAcknowledged(r);
    if (recFilter === 'acknowledged') return isRecAcknowledged(r);
    return true;
  });

  const toggleItems = [
    { key: 'workload', label: t('shareWorkloadLabel'), desc: t('shareWorkloadDesc'), checked: perms.workload },
    { key: 'tasks', label: t('shareTasksLabel'), desc: t('shareTasksDesc'), checked: perms.tasks },
    { key: 'reflection', label: t('shareReflectionLabel'), desc: t('shareReflectionDesc'), checked: perms.reflection },
    { key: 'goals', label: t('shareGoalsLabel'), desc: t('shareGoalsDesc'), checked: perms.goals }
  ];

  container.innerHTML = `
    <style>
      .advisor-page { font-family: var(--font-ui); }
      .advisor-header { display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 12px; margin-bottom: 20px; }
      .advisor-header-left { display: flex; flex-direction: column; gap: 4px; }
      .advisor-title { margin: 0; font-size: 1.5rem; font-weight: 700; color: var(--color-ink); line-height: 1.3; }
      .advisor-subtitle { margin: 0; font-size: 0.875rem; color: var(--color-ink-muted); }

      .advisor-chip { display: inline-flex; align-items: center; gap: 10px; padding: 8px 14px; background: var(--color-card); border: 1px solid var(--color-border); border-radius: 12px; }
      .advisor-chip-avatar { width: 34px; height: 34px; border-radius: 999px; background: rgba(99, 102, 241, 0.16); color: #818CF8; font-weight: 700; font-size: 0.85rem; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
      .advisor-chip-info { display: flex; flex-direction: column; gap: 2px; }
      .advisor-chip-name { font-size: 0.85rem; font-weight: 600; color: var(--color-ink); }
      .advisor-chip-status { font-size: 0.7rem; font-weight: 600; display: inline-flex; align-items: center; gap: 5px; }
      .advisor-status-dot { width: 7px; height: 7px; border-radius: 999px; display: inline-block; }

      .advisor-stats-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; margin-bottom: 20px; }
      @media (max-width: 768px) { .advisor-stats-grid { grid-template-columns: 1fr; } }
      .advisor-stat-card { background: var(--color-card); border: 1px solid var(--color-border); border-radius: 12px; padding: 16px 20px; display: flex; align-items: center; gap: 14px; }
      .advisor-stat-icon { width: 42px; height: 42px; border-radius: 10px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
      .advisor-stat-icon svg { width: 20px; height: 20px; }
      .advisor-stat-content { display: flex; flex-direction: column; gap: 2px; }
      .advisor-stat-label { font-size: 0.7rem; color: var(--color-ink-muted); text-transform: uppercase; letter-spacing: 0.06em; font-weight: 600; }
      .advisor-stat-value { font-size: 1.75rem; font-weight: 700; font-family: var(--font-mono); color: var(--color-ink); line-height: 1.15; }

      .advisor-layout { display: grid; grid-template-columns: minmax(300px, 420px) minmax(0, 1fr); gap: 20px; align-items: start; }
      @media (max-width: 960px) { .advisor-layout { grid-template-columns: 1fr; } }

      .advisor-panel { background: var(--color-card); border: 1px solid var(--color-border); border-radius: 12px; padding: 20px; display: flex; flex-direction: column; gap: 16px; }
      .advisor-panel-header { display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 12px; }
      .advisor-panel-title { margin: 0 0 4px; font-size: 1.05rem; font-weight: 600; color: var(--color-ink); }
      .advisor-panel-desc { margin: 0; font-size: 0.82rem; color: var(--color-ink-muted); line-height: 1.5; }

      .share-list { display: flex; flex-direction: column; gap: 10px; }
      .share-item { display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 12px 14px; background: var(--color-bg); border: 1px solid var(--color-border); border-radius: 10px; cursor: pointer; transition: border-color 0.15s; }
      .share-item:hover { border-color: var(--color-border-strong); }
      .share-item-text { display: flex; flex-direction: column; gap: 3px; }
      .share-item-title { font-size: 0.88rem; font-weight: 600; color: var(--color-ink); }
      .share-item-desc { font-size: 0.78rem; color: var(--color-ink-muted); line-height: 1.4; }

      .advisor-switch { position: relative; display: inline-block; width: 42px; height: 24px; flex-shrink: 0; }
      .advisor-switch input { opacity: 0; width: 0; height: 0; position: absolute; }
      .advisor-switch-track { position: absolute; inset: 0; background: var(--color-border-strong, #475569); border-radius: 999px; transition: background-color 0.2s; }
      .advisor-switch-track::before { content: ''; position: absolute; width: 18px; height: 18px; left: 3px; top: 3px; background: #FFFFFF; border-radius: 999px; transition: transform 0.2s; }
      .advisor-switch input:checked + .advisor-switch-track { background: var(--color-accent, #6366F1); }
      .advisor-switch input:checked + .advisor-switch-track::before { transform: translateX(18px); }
      .advisor-switch input:focus-visible + .advisor-switch-track { box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.35); }

      .advisor-panel-footer { display: flex; justify-content: flex-end; padding-top: 4px; }

      .rec-filters { display: inline-flex; flex-wrap: wrap; gap: 6px; padding: 4px; background: var(--color-bg); border: 1px solid var(--color-border); border-radius: 10px; }
      .rec-filter-btn { padding: 6px 12px; border: 1px solid transparent; border-radius: 7px; background: transparent; color: var(--color-ink-muted); font-size: 0.8rem; font-weight: 500; cursor: pointer; transition: all 0.15s; }
      .rec-filter-btn:hover { color: var(--color-ink); }
      .rec-filter-btn.active { background: rgba(99, 102, 241, 0.16); border-color: rgba(99, 102, 241, 0.35); color: var(--color-ink); font-weight: 600; }

      .rec-list { display: flex; flex-direction: column; gap: 12px; }
      .rec-card { background: var(--color-bg); border: 1px solid var(--color-border); border-radius: 12px; padding: 16px; display: flex; flex-direction: column; gap: 10px; transition: border-color 0.15s; }
      .rec-card.is-unread { border-left: 3px solid var(--color-accent, #6366F1); }
      .rec-card-top { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px; }
      .rec-badges { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
      .rec-pill { font-size: 0.65rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; padding: 3px 9px; border-radius: 999px; border: 1px solid transparent; }
      .rec-date { font-size: 0.75rem; color: var(--color-ink-muted); }
      .rec-title { margin: 0; font-size: 0.98rem; font-weight: 600; color: var(--color-ink); }
      .rec-body { margin: 0; font-size: 0.85rem; color: var(--color-ink-muted); line-height: 1.55; white-space: pre-line; }
      .rec-footer { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 10px; padding-top: 8px; border-top: 1px solid var(--color-border); }
      .rec-author { font-size: 0.78rem; color: var(--color-ink-muted); font-weight: 500; }

      .advisor-empty { text-align: center; padding: 48px 20px; color: var(--color-ink-muted); border: 1px dashed var(--color-border); border-radius: 12px; }
      .advisor-empty-icon { width: 52px; height: 52px; margin: 0 auto 12px; opacity: 0.45; color: var(--color-accent); display: block; }
      .advisor-empty p { margin: 0; font-size: 0.92rem; font-weight: 500; color: var(--color-ink); }
    </style>

    <div class="advisor-page">
      <header class="advisor-header">
        <div class="advisor-header-left">
          <h1 class="advisor-title">${t('advisorConnectTitle')}</h1>
          <p class="advisor-subtitle">${t('advisorConnectSubtitle')}</p>
        </div>
        <div class="advisor-chip">
          <div class="advisor-chip-avatar">${escapeHtml(advisorName.charAt(0).toUpperCase())}</div>
          <div class="advisor-chip-info">
            <span class="advisor-chip-name">${escapeHtml(advisorName)}</span>
            <span class="advisor-chip-status" style="color: ${sharedCount > 0 ? '#34D399' : '#94A3B8'};">
              <span class="advisor-status-dot" style="background: ${sharedCount > 0 ? '#34D399' : '#94A3B8'};"></span>
              ${sharedCount > 0 ? t('sharingActiveBadge') : t('sharingPausedBadge')}
            </span>
          </div>
        </div>
      </header>

      <section class="advisor-stats-grid" aria-label="${t('advisorConnectTitle')}">
        <article class="advisor-stat-card">
          <div class="advisor-stat-icon" style="background: rgba(16, 185, 129, 0.14); color: #34D399;">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg>
          </div>
          <div class="advisor-stat-content">
            <span class="advisor-stat-label">${t('advisorSharedCategories')}</span>
            <span class="advisor-stat-value">${sharedCount}/4</span>
          </div>
        </article>

        <article class="advisor-stat-card">
          <div class="advisor-stat-icon" style="background: rgba(99, 102, 241, 0.14); color: #818CF8;">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>
          </div>
          <div class="advisor-stat-content">
            <span class="advisor-stat-label">${t('advisorRecTotal')}</span>
            <span class="advisor-stat-value">${allRecs.length}</span>
          </div>
        </article>

        <article class="advisor-stat-card">
          <div class="advisor-stat-icon" style="background: rgba(245, 158, 11, 0.14); color: #FBBF24;">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>
          </div>
          <div class="advisor-stat-content">
            <span class="advisor-stat-label">${t('advisorRecUnread')}</span>
            <span class="advisor-stat-value">${unreadCount}</span>
          </div>
        </article>
      </section>

      <div class="advisor-layout">
        <section class="advisor-panel" aria-labelledby="sharing-title">
          <div>
            <h2 id="sharing-title" class="advisor-panel-title">${t('advisorSharingTitle')}</h2>
            <p class="advisor-panel-desc">${t('advisorSharingDesc')}</p>
          </div>

          <form id="advisor-share-form" class="share-list">
            ${toggleItems.map(item => `
              <label class="share-item">
                <span class="share-item-text">
                  <span class="share-item-title">${item.label}</span>
                  <span class="share-item-desc">${item.desc}</span>
                </span>
                <span class="advisor-switch">
                  <input type="checkbox" name="${item.key}" ${item.checked ? 'checked' : ''}>
                  <span class="advisor-switch-track"></span>
                </span>
              </label>
            `).join('')}

            <div class="advisor-panel-footer">
              <button type="submit" class="btn btn-primary">${t('saveSharingBtn')}</button>
            </div>
          </form>
        </section>

        <section class="advisor-panel" aria-labelledby="advisor-recs-title">
          <div class="advisor-panel-header">
            <div>
              <h2 id="advisor-recs-title" class="advisor-panel-title">${t('advisorRecSectionTitle')}</h2>
            </div>
            <div class="rec-filters" role="group">
              <button type="button" class="rec-filter-btn ${recFilter === 'all' ? 'active' : ''}" data-rec-filter="all">${t('advisorFilterAll')} (${allRecs.length})</button>
              <button type="button" class="rec-filter-btn ${recFilter === 'unread' ? 'active' : ''}" data-rec-filter="unread">${t('advisorFilterUnread')} (${unreadCount})</button>
              <button type="button" class="rec-filter-btn ${recFilter === 'acknowledged' ? 'active' : ''}" data-rec-filter="acknowledged">${t('advisorFilterAck')} (${allRecs.length - unreadCount})</button>
            </div>
          </div>

          <div class="rec-list">
            ${filteredRecs.length > 0 ? filteredRecs.map(rec => {
              const ack = isRecAcknowledged(rec);
              const priorityKey = (rec.priority || '').toLowerCase();
              const pStyle = PRIORITY_STYLES[priorityKey] || PRIORITY_STYLES.default;
              const title = rec.title || rec.subject || rec.category || t('advisorRecSectionTitle');
              const message = rec.message || rec.content || rec.recommendation || rec.notes || '-';
              const author = rec.advisorName || advisorName;
              return `
                <article class="rec-card ${ack ? '' : 'is-unread'}">
                  <div class="rec-card-top">
                    <div class="rec-badges">
                      <span class="rec-pill" style="background: ${ack ? 'rgba(16, 185, 129, 0.14)' : 'rgba(99, 102, 241, 0.16)'}; border-color: ${ack ? 'rgba(16, 185, 129, 0.32)' : 'rgba(99, 102, 241, 0.35)'}; color: ${ack ? '#34D399' : '#818CF8'};">
                        ${ack ? t('acknowledgedBadge') : t('unreadBadge')}
                      </span>
                      ${rec.category ? `
                        <span class="rec-pill" style="background: ${pStyle.bg}; border-color: ${pStyle.border}; color: ${pStyle.text};">
                          ${escapeHtml(rec.category)}
                        </span>` : ''}
                    </div>
                    <span class="rec-date">${formatDateDisplay(rec.createdAt || rec.updatedAt)}</span>
                  </div>
                  <h3 class="rec-title">${escapeHtml(title)}</h3>
                  <p class="rec-body">${escapeHtml(message)}</p>
                  <div class="rec-footer">
                    <span class="rec-author">${escapeHtml(author)}</span>
                    ${!ack ? `
                      <button type="button" class="btn btn-secondary btn-sm" data-action="mark-read" data-rec-id="${escapeHtml(rec.id)}">
                        ${t('markAsReadBtn')}
                      </button>` : ''}
                  </div>
                </article>
              `;
            }).join('') : `
              <div class="advisor-empty">
                <svg class="advisor-empty-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>
                <p>${t('noAdvisorRecs')}</p>
              </div>
            `}
          </div>
        </section>
      </div>
    </div>
  `;

  bindEvents(container, studentId, user, shareRecord);
}

export function init() {
  // Events are bound inside render() so internal filter/toggle re-renders stay reactive
}

function bindEvents(container, studentId, user, shareRecord) {
  const form = container.querySelector('#advisor-share-form');
  if (form) {
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const nextPerms = {
        workload: Boolean(form.querySelector('input[name="workload"]')?.checked),
        tasks: Boolean(form.querySelector('input[name="tasks"]')?.checked),
        reflection: Boolean(form.querySelector('input[name="reflection"]')?.checked),
        goals: Boolean(form.querySelector('input[name="goals"]')?.checked)
      };
      const sharedScopes = Object.entries(nextPerms).filter(([, v]) => v).map(([k]) => k);
      const anyShared = sharedScopes.length > 0;
      const now = new Date().toISOString();

      const payload = {
        studentId,
        studentName: user.name || 'Demo Student',
        advisorId: shareRecord?.advisorId || 'advisor-1',
        advisorName: shareRecord?.advisorName || 'Dr. Budi Santoso',
        shareWorkload: nextPerms.workload,
        shareTasks: nextPerms.tasks,
        shareReflection: nextPerms.reflection,
        shareGoals: nextPerms.goals,
        permissions: nextPerms,
        sharedScopes,
        isActive: anyShared,
        enabled: anyShared,
        updatedAt: now
      };

      if (shareRecord?.id) {
        shareRepo.update(shareRecord.id, payload);
      } else {
        shareRepo.create({ ...payload, createdAt: now });
      }

      showToast('success', t('success'), t('sharingSavedMsg'));
      await render(container);
    });
  }

  container.querySelectorAll('[data-rec-filter]').forEach(btn => {
    btn.addEventListener('click', () => {
      recFilter = btn.dataset.recFilter || 'all';
      render(container);
    });
  });

  container.querySelectorAll('[data-action="mark-read"]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const recId = btn.dataset.recId;
      if (!recId) return;
      advisorRecRepo.update(recId, {
        status: 'acknowledged',
        isRead: true,
        updatedAt: new Date().toISOString()
      });
      showToast('success', t('success'), t('advisorRecMarkedRead'));
      await render(container);
    });
  });
}
