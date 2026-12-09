/**
 * SWBCS - Counselor Portal View (Tahap 5B)
 * Manage consultation bookings: confirm schedules, write counselor notes,
 * and mark sessions as completed.
 */

import { t } from '../i18n.js';
import { getSession } from '../storage.js';
import { bookingRepo, supportResourceRepo, initStore } from '../store.js';
import { loadSampleData } from '../services/SeedData.js';
import { showToast, showModal, confirmDialog, escapeHtml } from '../ui.js';

let statusFilter = 'all'; // 'all' | 'need_confirm' | 'confirmed' | 'completed'
let searchQuery = '';
let autoSeeded = false;

const STATUS_META = {
  pending_admin: { key: 'statusPendingAdmin', bg: 'rgba(245, 158, 11, 0.14)', border: 'rgba(245, 158, 11, 0.35)', text: '#FBBF24' },
  assigned_counselor: { key: 'statusAssignedCounselor', bg: 'rgba(14, 165, 233, 0.14)', border: 'rgba(14, 165, 233, 0.35)', text: '#38BDF8' },
  confirmed: { key: 'statusConfirmed', bg: 'rgba(16, 185, 129, 0.14)', border: 'rgba(16, 185, 129, 0.35)', text: '#34D399' },
  completed: { key: 'statusCompleted', bg: 'rgba(99, 102, 241, 0.14)', border: 'rgba(99, 102, 241, 0.35)', text: '#818CF8' }
};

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

function defaultScheduleString(booking) {
  if (booking.confirmedSchedule) return booking.confirmedSchedule;
  const datePart = booking.preferredDate ? formatDateDisplay(booking.preferredDate) : '';
  const timePart = booking.preferredTime || '10:00';
  return datePart ? `${datePart}, ${timePart}` : timePart;
}

export async function render(container) {
  const session = getSession();
  const counselor = session?.user || { id: 'counselor-1', name: 'Rina Wijaya, M.Psi.', role: 'counselor' };

  if (!autoSeeded && bookingRepo.getAll().length === 0 && supportResourceRepo.getAll().length === 0) {
    autoSeeded = true;
    try {
      await loadSampleData('20240001');
      await initStore();
    } catch (err) {
      console.warn('[CounselorPortal] Auto-seed skipped:', err);
    }
  }

  const allBookings = bookingRepo.getAll()
    .slice()
    .sort((a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0));

  const serviceMap = new Map(supportResourceRepo.getAll().map(s => [s.id, s]));

  const needConfirmCount = allBookings.filter(b => b.status === 'pending_admin' || b.status === 'assigned_counselor').length;
  const confirmedCount = allBookings.filter(b => b.status === 'confirmed').length;
  const completedCount = allBookings.filter(b => b.status === 'completed').length;

  const q = searchQuery.trim().toLowerCase();
  const filteredBookings = allBookings.filter(b => {
    const matchStatus =
      statusFilter === 'all' ||
      (statusFilter === 'need_confirm' && (b.status === 'pending_admin' || b.status === 'assigned_counselor')) ||
      b.status === statusFilter;

    const serviceName = (serviceMap.get(b.resourceId)?.name || b.serviceName || '').toLowerCase();
    const matchQuery = !q ||
      (b.studentName || '').toLowerCase().includes(q) ||
      (b.verifiedNim || b.studentId || '').toLowerCase().includes(q) ||
      (b.topic || '').toLowerCase().includes(q) ||
      serviceName.includes(q);

    return matchStatus && matchQuery;
  });

  container.innerHTML = `
    <style>
      .cns-portal { font-family: var(--font-ui); }
      .cns-header { display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 12px; margin-bottom: 20px; }
      .cns-header-left { display: flex; flex-direction: column; gap: 4px; }
      .cns-title { margin: 0; font-size: 1.5rem; font-weight: 700; color: var(--color-ink); line-height: 1.3; }
      .cns-subtitle { margin: 0; font-size: 0.875rem; color: var(--color-ink-muted); }

      .cns-chip { display: inline-flex; align-items: center; gap: 10px; padding: 8px 14px; background: var(--color-card); border: 1px solid var(--color-border); border-radius: 12px; }
      .cns-chip-avatar { width: 34px; height: 34px; border-radius: 999px; background: rgba(16, 185, 129, 0.16); border: 1px solid rgba(16, 185, 129, 0.35); color: #34D399; font-weight: 700; font-size: 0.85rem; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
      .cns-chip-name { font-size: 0.86rem; font-weight: 600; color: var(--color-ink); }
      .cns-chip-role { font-size: 0.72rem; color: var(--color-ink-muted); }

      .cns-stats-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; margin-bottom: 20px; }
      @media (max-width: 1024px) { .cns-stats-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
      @media (max-width: 600px) { .cns-stats-grid { grid-template-columns: 1fr; } }
      .cns-stat-card { background: var(--color-card); border: 1px solid var(--color-border); border-radius: 12px; padding: 16px 18px; display: flex; align-items: center; gap: 12px; cursor: pointer; text-align: left; transition: border-color 0.2s, box-shadow 0.2s, transform 0.15s; }
      .cns-stat-card:hover { border-color: var(--color-border-strong); box-shadow: var(--shadow-sm); transform: translateY(-1px); }
      .cns-stat-card.is-active { border-color: #6366F1; }
      .cns-stat-icon { width: 40px; height: 40px; border-radius: 10px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
      .cns-stat-icon svg { width: 20px; height: 20px; }
      .cns-stat-content { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
      .cns-stat-label { font-size: 0.68rem; color: var(--color-ink-muted); text-transform: uppercase; letter-spacing: 0.05em; font-weight: 600; }
      .cns-stat-value { font-size: 1.6rem; font-weight: 700; font-family: var(--font-mono); color: var(--color-ink); line-height: 1.15; }

      .cns-toolbar { background: var(--color-card); border: 1px solid var(--color-border); border-radius: 12px; padding: 12px 16px; margin-bottom: 20px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; }
      .cns-tabs { display: inline-flex; flex-wrap: wrap; gap: 6px; padding: 4px; background: var(--color-bg); border: 1px solid var(--color-border); border-radius: 10px; }
      .cns-tab { display: inline-flex; align-items: center; gap: 7px; padding: 7px 12px; border: 1px solid transparent; border-radius: 7px; background: transparent; color: var(--color-ink-muted); font-size: 0.82rem; font-weight: 500; cursor: pointer; transition: all 0.15s; }
      .cns-tab:hover { color: var(--color-ink); }
      .cns-tab.active { background: rgba(99, 102, 241, 0.16); border-color: rgba(99, 102, 241, 0.35); color: var(--color-ink); font-weight: 600; }
      .cns-tab-badge { font-size: 0.7rem; font-family: var(--font-mono); font-weight: 700; padding: 2px 6px; border-radius: 999px; background: var(--color-card); color: var(--color-ink-muted); }
      .cns-tab.active .cns-tab-badge { background: rgba(99, 102, 241, 0.25); color: #818CF8; }

      .cns-search { flex: 1; min-width: 220px; max-width: 340px; }
      .cns-search input { width: 100%; height: 36px; padding: 0 12px; border: 1px solid var(--color-border); border-radius: 8px; background-color: var(--color-bg); color: var(--color-ink); font-size: 0.85rem; box-sizing: border-box; }
      .cns-search input:focus { outline: none; border-color: #6366F1; box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.16); }

      .cns-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(360px, 1fr)); gap: 16px; }
      @media (max-width: 640px) { .cns-grid { grid-template-columns: 1fr; } }

      .cns-card { background: var(--color-card); border: 1px solid var(--color-border); border-radius: 12px; padding: 18px 20px; display: flex; flex-direction: column; gap: 12px; transition: border-color 0.2s, box-shadow 0.2s; }
      .cns-card:hover { border-color: var(--color-border-strong); box-shadow: var(--shadow-sm); }
      .cns-card.is-assigned { border-left: 3px solid #38BDF8; }
      .cns-card.is-confirmed { border-left: 3px solid #10B981; }
      .cns-card-top { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; }
      .cns-badges { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
      .cns-pill { font-size: 0.65rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; padding: 3px 9px; border-radius: 999px; border: 1px solid transparent; display: inline-flex; align-items: center; gap: 4px; }

      .cns-student-row { display: flex; align-items: center; gap: 10px; }
      .cns-student-avatar { width: 34px; height: 34px; border-radius: 999px; background: rgba(99, 102, 241, 0.14); color: #818CF8; font-weight: 700; font-size: 0.82rem; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
      .cns-student-name { font-size: 0.96rem; font-weight: 600; color: var(--color-ink); }
      .cns-service-name { font-size: 0.78rem; color: var(--color-ink-muted); }

      .cns-topic { margin: 0; font-size: 0.86rem; color: var(--color-ink); line-height: 1.5; background: var(--color-bg); border: 1px solid var(--color-border); border-radius: 8px; padding: 10px 12px; }
      .cns-meta-row { display: flex; flex-wrap: wrap; gap: 14px; font-size: 0.78rem; color: var(--color-ink-muted); }
      .cns-meta-item { display: inline-flex; align-items: center; gap: 6px; }
      .cns-meta-item svg { width: 14px; height: 14px; opacity: 0.75; flex-shrink: 0; }

      .cns-info-box { background: rgba(16, 185, 129, 0.09); border: 1px solid rgba(16, 185, 129, 0.28); border-radius: 8px; padding: 10px 12px; font-size: 0.8rem; color: var(--color-ink); display: flex; flex-direction: column; gap: 3px; }
      .cns-info-box.note { background: rgba(99, 102, 241, 0.08); border-color: rgba(99, 102, 241, 0.26); }
      .cns-info-label { font-size: 0.68rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; color: #34D399; }
      .cns-info-box.note .cns-info-label { color: #818CF8; }

      .cns-card-footer { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; padding-top: 10px; border-top: 1px solid var(--color-border); margin-top: auto; }
      .cns-hint { font-size: 0.74rem; color: var(--color-ink-muted); }
      .cns-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-left: auto; }
      .cns-btn-success { padding: 7px 12px; border-radius: 8px; border: 1px solid rgba(16, 185, 129, 0.4); background: rgba(16, 185, 129, 0.14); color: #34D399; font-size: 0.8rem; font-weight: 600; cursor: pointer; transition: background-color 0.15s; }
      .cns-btn-success:hover { background: rgba(16, 185, 129, 0.24); }

      .cns-empty { grid-column: 1 / -1; text-align: center; padding: 52px 20px; background: var(--color-card); border: 1px dashed var(--color-border); border-radius: 12px; color: var(--color-ink-muted); }
      .cns-empty-icon { width: 52px; height: 52px; margin: 0 auto 12px; opacity: 0.45; color: #818CF8; display: block; }
      .cns-empty p { margin: 0; font-size: 0.95rem; font-weight: 600; color: var(--color-ink); }

      #cns-modal-form { display: flex; flex-direction: column; gap: 14px; }
      #cns-modal-form .form-group { display: flex; flex-direction: column; gap: 6px; }
      #cns-modal-form .form-label { font-size: 0.85rem; font-weight: 500; color: var(--color-ink); }
      #cns-modal-form .form-input { width: 100%; padding: 9px 12px; border: 1px solid var(--color-border); border-radius: 8px; background-color: var(--color-bg); color: var(--color-ink); font-size: 0.9rem; font-family: var(--font-ui); box-sizing: border-box; }
      #cns-modal-form textarea.form-input { min-height: 92px; resize: vertical; }
      #cns-modal-form .form-input:focus { outline: none; border-color: #6366F1; box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.16); }
    </style>

    <div class="cns-portal">
      <header class="cns-header">
        <div class="cns-header-left">
          <h1 class="cns-title">${t('counselorPortalTitle')}</h1>
          <p class="cns-subtitle">${t('counselorPortalSubtitle')}</p>
        </div>
        <div class="cns-chip">
          <div class="cns-chip-avatar">${escapeHtml((counselor.name || 'C').charAt(0).toUpperCase())}</div>
          <div>
            <div class="cns-chip-name">${escapeHtml(counselor.name || 'Rina Wijaya, M.Psi.')}</div>
            <div class="cns-chip-role">${t('roleCounselor')}</div>
          </div>
        </div>
      </header>

      <section class="cns-stats-grid">
        <button type="button" class="cns-stat-card ${statusFilter === 'all' ? 'is-active' : ''}" data-filter-status="all">
          <div class="cns-stat-icon" style="background: rgba(99, 102, 241, 0.14); color: #818CF8;">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
          </div>
          <div class="cns-stat-content">
            <span class="cns-stat-label">${t('totalBookings')}</span>
            <span class="cns-stat-value">${allBookings.length}</span>
          </div>
        </button>

        <button type="button" class="cns-stat-card ${statusFilter === 'need_confirm' ? 'is-active' : ''}" data-filter-status="need_confirm">
          <div class="cns-stat-icon" style="background: rgba(245, 158, 11, 0.14); color: #FBBF24;">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
          </div>
          <div class="cns-stat-content">
            <span class="cns-stat-label">${t('pendingConfirmation')}</span>
            <span class="cns-stat-value">${needConfirmCount}</span>
          </div>
        </button>

        <button type="button" class="cns-stat-card ${statusFilter === 'confirmed' ? 'is-active' : ''}" data-filter-status="confirmed">
          <div class="cns-stat-icon" style="background: rgba(16, 185, 129, 0.14); color: #34D399;">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>
          </div>
          <div class="cns-stat-content">
            <span class="cns-stat-label">${t('confirmedBookings')}</span>
            <span class="cns-stat-value">${confirmedCount}</span>
          </div>
        </button>

        <button type="button" class="cns-stat-card ${statusFilter === 'completed' ? 'is-active' : ''}" data-filter-status="completed">
          <div class="cns-stat-icon" style="background: rgba(139, 92, 246, 0.14); color: #A78BFA;">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"></polyline></svg>
          </div>
          <div class="cns-stat-content">
            <span class="cns-stat-label">${t('counselorCompletedBookings')}</span>
            <span class="cns-stat-value">${completedCount}</span>
          </div>
        </button>
      </section>

      <div class="cns-toolbar">
        <div class="cns-tabs" role="tablist">
          <button type="button" class="cns-tab ${statusFilter === 'all' ? 'active' : ''}" data-filter-status="all">
            ${t('counselorFilterAll')} <span class="cns-tab-badge">${allBookings.length}</span>
          </button>
          <button type="button" class="cns-tab ${statusFilter === 'need_confirm' ? 'active' : ''}" data-filter-status="need_confirm">
            ${t('counselorFilterNeedConfirm')} <span class="cns-tab-badge">${needConfirmCount}</span>
          </button>
          <button type="button" class="cns-tab ${statusFilter === 'confirmed' ? 'active' : ''}" data-filter-status="confirmed">
            ${t('counselorFilterConfirmed')} <span class="cns-tab-badge">${confirmedCount}</span>
          </button>
          <button type="button" class="cns-tab ${statusFilter === 'completed' ? 'active' : ''}" data-filter-status="completed">
            ${t('counselorFilterCompleted')} <span class="cns-tab-badge">${completedCount}</span>
          </button>
        </div>

        <div class="cns-search">
          <input type="search" data-filter="search" value="${escapeHtml(searchQuery)}" placeholder="${t('search')}" aria-label="${t('search')}">
        </div>
      </div>

      <section class="cns-grid">
        ${filteredBookings.length > 0 ? filteredBookings.map(booking => {
          const service = serviceMap.get(booking.resourceId);
          const status = STATUS_META[booking.status] || STATUS_META.pending_admin;
          const cardStateClass = booking.status === 'assigned_counselor'
            ? 'is-assigned'
            : (booking.status === 'confirmed' ? 'is-confirmed' : '');
          const studentLabel = booking.studentName || 'Demo Student';
          const nimLabel = booking.verifiedNim || booking.studentId || '-';

          return `
            <article class="cns-card ${cardStateClass}">
              <div class="cns-card-top">
                <div class="cns-badges">
                  <span class="cns-pill" style="background: ${status.bg}; border-color: ${status.border}; color:${status.text};">
                    ${t(status.key)}
                  </span>
                  <span class="cns-pill" style="background: var(--color-bg); border-color: var(--color-border); color: var(--color-ink-muted);">
                    NIM ${escapeHtml(nimLabel)}
                  </span>
                </div>
                <span style="font-size: 0.74rem; color: var(--color-ink-muted);">${formatDateDisplay(booking.createdAt)}</span>
              </div>

              <div class="cns-student-row">
                <div class="cns-student-avatar">${escapeHtml(studentLabel.charAt(0).toUpperCase())}</div>
                <div>
                  <div class="cns-student-name">${escapeHtml(studentLabel)}</div>
                  <div class="cns-service-name">${escapeHtml(service?.name || booking.serviceName || t('tabServices'))}</div>
                </div>
              </div>

              <p class="cns-topic">${escapeHtml(booking.topic || '-')}</p>

              <div class="cns-meta-row">
                <span class="cns-meta-item">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
                  ${t('counselorPreferredLabel')}: ${formatDateDisplay(booking.preferredDate)}${booking.preferredTime ? ` · ${escapeHtml(booking.preferredTime)}` : ''}
                </span>
              </div>

              ${booking.confirmedSchedule ? `
                <div class="cns-info-box">
                  <span class="cns-info-label">${t('confirmedScheduleLabel')}</span>
                  <span>${escapeHtml(booking.confirmedSchedule)}</span>
                </div>` : ''}

              ${booking.counselorNote ? `
                <div class="cns-info-box note">
                  <span class="cns-info-label">${t('counselorNoteLabel')}</span>
                  <span>${escapeHtml(booking.counselorNote)}</span>
                </div>` : ''}

              <div class="cns-card-footer">
                ${booking.status === 'pending_admin' ? `<span class="cns-hint">${t('counselorWaitingAdminHint')}</span>` : ''}
                <div class="cns-actions">
                  ${(booking.status === 'pending_admin' || booking.status === 'assigned_counselor') ? `
                    <button type="button" class="btn btn-primary btn-sm" data-action="confirm-booking" data-booking-id="${escapeHtml(booking.id)}">
                      ${t('counselorConfirmBtn')}
                    </button>
                  ` : ''}

                  ${booking.status === 'confirmed' ? `
                    <button type="button" class="btn btn-secondary btn-sm" data-action="edit-note" data-booking-id="${escapeHtml(booking.id)}">
                      ${t('counselorUpdateNoteBtn')}
                    </button>
                    <button type="button" class="cns-btn-success" data-action="complete-booking" data-booking-id="${escapeHtml(booking.id)}">
                      ${t('counselorCompleteBtn')}
                    </button>
                  ` : ''}

                  ${booking.status === 'completed' ? `
                    <button type="button" class="btn btn-secondary btn-sm" data-action="edit-note" data-booking-id="${escapeHtml(booking.id)}">
                      ${t('counselorUpdateNoteBtn')}
                    </button>
                  ` : ''}
                </div>
              </div>
            </article>
          `;
        }).join('') : `
          <div class="cns-empty">
            <svg class="cns-empty-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="4" width="18" height="18" rx="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
            <p>${t('counselorNoBookings')}</p>
          </div>
        `}
      </section>
    </div>
  `;

  bindEvents(container, counselor);
}

export function init() {
  // Events are bound inside render() so filter/search re-renders stay reactive
}

function bindEvents(container, counselor) {
  container.querySelectorAll('[data-filter-status]').forEach(btn => {
    btn.addEventListener('click', () => {
      const next = btn.dataset.filterStatus || 'all';
      if (next !== statusFilter) {
        statusFilter = next;
        render(container);
      }
    });
  });

  const searchInput = container.querySelector('[data-filter="search"]');
  if (searchInput) {
    searchInput.addEventListener('input', e => {
      const pos = e.target.selectionStart || 0;
      searchQuery = e.target.value;
      render(container).then(() => {
        const nextInput = container.querySelector('[data-filter="search"]');
        if (nextInput) {
          nextInput.focus();
          nextInput.setSelectionRange(pos, pos);
        }
      });
    });
  }

  container.querySelectorAll('[data-action="confirm-booking"]').forEach(btn => {
    btn.addEventListener('click', () => {
      const booking = bookingRepo.getAll().find(b => b.id === btn.dataset.bookingId);
      if (booking) openBookingModal(container, booking, counselor, 'confirm');
    });
  });

  container.querySelectorAll('[data-action="edit-note"]').forEach(btn => {
    btn.addEventListener('click', () => {
      const booking = bookingRepo.getAll().find(b => b.id === btn.dataset.bookingId);
      if (booking) openBookingModal(container, booking, counselor, 'note');
    });
  });

  container.querySelectorAll('[data-action="complete-booking"]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const bookingId = btn.dataset.bookingId;
      if (!bookingId) return;
      const ok = await confirmDialog(t('counselorCompleteBtn') + '?', t('counselorCompleteBtn'));
      if (ok) {
        bookingRepo.update(bookingId, {
          status: 'completed',
          counselorId: counselor.id || 'counselor-1',
          updatedAt: new Date().toISOString()
        });
        showToast('success', t('success'), t('counselorBookingCompletedMsg'));
        render(container);
      }
    });
  });
}

function openBookingModal(container, booking, counselor, mode) {
  const isConfirm = mode === 'confirm';
  const modalHtml = `
    <form id="cns-modal-form">
      <div class="form-group">
        <label for="cns-schedule" class="form-label">${t('counselorScheduleInputLabel')} *</label>
        <input type="text" id="cns-schedule" name="confirmedSchedule" class="form-input" required placeholder="${t('counselorSchedulePlaceholder')}" value="${escapeHtml(defaultScheduleString(booking))}">
      </div>
      <div class="form-group">
        <label for="cns-note" class="form-label">${t('counselorNoteLabel')}</label>
        <textarea id="cns-note" name="counselorNote" class="form-input" maxlength="500" placeholder="${t('counselorNotePlaceholder')}">${escapeHtml(booking.counselorNote || '')}</textarea>
      </div>
    </form>
  `;

  showModal({
    title: isConfirm ? t('counselorConfirmModalTitle') : t('counselorNoteModalTitle'),
    body: modalHtml,
    size: 'md',
    actions: [
      { label: t('cancel'), action: 'cancel', variant: 'secondary' },
      { label: isConfirm ? t('counselorConfirmBtn') : t('save'), action: 'submit', variant: 'primary' }
    ],
    onAction: async (action) => {
      if (action === 'cancel') return true;
      if (action !== 'submit') return false;

      const form = document.querySelector('.modal-overlay .modal #cns-modal-form');
      if (!form) return false;

      const fd = new FormData(form);
      const confirmedSchedule = (fd.get('confirmedSchedule') || '').toString().trim();
      const counselorNote = (fd.get('counselorNote') || '').toString().trim();

      if (!confirmedSchedule) {
        showToast('error', t('error'), t('required'));
        return false;
      }

      const updates = {
        confirmedSchedule,
        counselorNote,
        counselorId: counselor.id || 'counselor-1',
        updatedAt: new Date().toISOString()
      };
      if (isConfirm) {
        updates.status = 'confirmed';
      }

      bookingRepo.update(booking.id, updates);
      showToast('success', t('success'), isConfirm ? t('counselorBookingConfirmedMsg') : t('counselorBookingUpdatedMsg'));
      await render(container);
      return true;
    }
  });
}
