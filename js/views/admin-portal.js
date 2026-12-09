/**
 * SWBCS - Student Support Admin Portal View (Tahap 5C)
 * Verify & assign consultation bookings, manage support services (CRUD),
 * and manage competency programs (CRUD).
 */

import { t } from '../i18n.js';
import { getSession } from '../storage.js';
import {
  bookingRepo,
  supportResourceRepo,
  programRepo,
  initStore
} from '../store.js';
import { loadSampleData } from '../services/SeedData.js';
import { showToast, showModal, confirmDialog, escapeHtml } from '../ui.js';

let activeTab = 'bookings'; // 'bookings' | 'services' | 'programs'
let bookingFilter = 'all'; // 'all' | 'pending_admin' | 'assigned_counselor' | 'done'
let searchQuery = '';
let autoSeeded = false;

const COUNSELORS = [
  { id: 'counselor-1', name: 'Rina Wijaya, M.Psi.' },
  { id: 'counselor-2', name: 'Dr. Hendra Kusuma, M.Psi.' },
  { id: 'counselor-3', name: 'Siti Rahma, M.Psi.' }
];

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

function getCounselorName(counselorId) {
  if (!counselorId) return '';
  return COUNSELORS.find(c => c.id === counselorId)?.name || counselorId;
}

export async function render(container) {
  const session = getSession();
  const admin = session?.user || { id: 'admin-1', name: 'Admin Kemahasiswaan', role: 'admin' };

  if (
    !autoSeeded &&
    supportResourceRepo.getAll().length === 0 &&
    programRepo.getAll().length === 0 &&
    bookingRepo.getAll().length === 0
  ) {
    autoSeeded = true;
    try {
      await loadSampleData('20240001');
      await initStore();
    } catch (err) {
      console.warn('[AdminPortal] Auto-seed skipped:', err);
    }
  }

  const allBookings = bookingRepo.getAll()
    .slice()
    .sort((a, b) => new Date(b.createdAt || b.updatedAt || 0) - new Date(a.createdAt || a.updatedAt || 0));
  const allServices = supportResourceRepo.getAll();
  const allPrograms = programRepo.getAll();

  const serviceMap = new Map(allServices.map(s => [s.id, s]));
  const pendingBookingsCount = allBookings.filter(b => b.status === 'pending_admin').length;
  const assignedCount = allBookings.filter(b => b.status === 'assigned_counselor').length;
  const doneCount = allBookings.filter(b => b.status === 'confirmed' || b.status === 'completed').length;
  const activeServicesCount = allServices.filter(s => s.isActive !== false).length;
  const activeProgramsCount = allPrograms.filter(p => p.isActive !== false).length;

  const q = searchQuery.trim().toLowerCase();

  const filteredBookings = allBookings.filter(b => {
    const matchStatus =
      bookingFilter === 'all' ||
      (bookingFilter === 'done' && (b.status === 'confirmed' || b.status === 'completed')) ||
      b.status === bookingFilter;
    const svcName = (serviceMap.get(b.resourceId)?.name || b.serviceName || '').toLowerCase();
    const matchQuery = !q ||
      (b.studentName || '').toLowerCase().includes(q) ||
      (b.verifiedNim || b.studentId || '').toLowerCase().includes(q) ||
      (b.topic || '').toLowerCase().includes(q) ||
      svcName.includes(q);
    return matchStatus && matchQuery;
  });

  const filteredServices = allServices.filter(s => {
    if (!q) return true;
    return (
      (s.name || '').toLowerCase().includes(q) ||
      (s.category || '').toLowerCase().includes(q) ||
      (s.description || '').toLowerCase().includes(q)
    );
  });

  const filteredPrograms = allPrograms.filter(p => {
    if (!q) return true;
    return (
      (p.title || '').toLowerCase().includes(q) ||
      (p.competencyArea || '').toLowerCase().includes(q) ||
      (p.description || '').toLowerCase().includes(q)
    );
  });

  container.innerHTML = `
    <style>
      .adm-portal { font-family: var(--font-ui); }
      .adm-header { display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 12px; margin-bottom: 20px; }
      .adm-header-left { display: flex; flex-direction: column; gap: 4px; }
      .adm-title { margin: 0; font-size: 1.5rem; font-weight: 700; color: var(--color-ink); line-height: 1.3; }
      .adm-subtitle { margin: 0; font-size: 0.875rem; color: var(--color-ink-muted); }
      .adm-header-actions { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
      .adm-btn-icon-text { display: inline-flex; align-items: center; gap: 7px; }

      .adm-stats-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; margin-bottom: 20px; }
      @media (max-width: 1024px) { .adm-stats-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
      @media (max-width: 600px) { .adm-stats-grid { grid-template-columns: 1fr; } }
      .adm-stat-card { background: var(--color-card); border: 1px solid var(--color-border); border-radius: 12px; padding: 16px 18px; display: flex; align-items: center; gap: 12px; cursor: pointer; text-align: left; transition: border-color 0.2s, box-shadow 0.2s, transform 0.15s; }
      .adm-stat-card:hover { border-color: var(--color-border-strong); box-shadow: var(--shadow-sm); transform: translateY(-1px); }
      .adm-stat-card.is-active { border-color: #6366F1; }
      .adm-stat-icon { width: 40px; height: 40px; border-radius: 10px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
      .adm-stat-icon svg { width: 20px; height: 20px; }
      .adm-stat-content { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
      .adm-stat-label { font-size: 0.68rem; color: var(--color-ink-muted); text-transform: uppercase; letter-spacing: 0.05em; font-weight: 600; }
      .adm-stat-value { font-size: 1.6rem; font-weight: 700; font-family: var(--font-mono); color: var(--color-ink); line-height: 1.15; }
      .adm-stat-sub { font-size: 0.72rem; color: var(--color-ink-muted); }

      .adm-tabs-row { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; margin-bottom: 16px; }
      .adm-tabs { display: inline-flex; flex-wrap: wrap; gap: 6px; padding: 4px; background: var(--color-card); border: 1px solid var(--color-border); border-radius: 10px; }
      .adm-tab { display: inline-flex; align-items: center; gap: 8px; padding: 8px 14px; border: 1px solid transparent; border-radius: 8px; background: transparent; color: var(--color-ink-muted); font-size: 0.85rem; font-weight: 500; cursor: pointer; transition: all 0.15s; }
      .adm-tab:hover { color: var(--color-ink); background: var(--color-bg); }
      .adm-tab.active { background: rgba(99, 102, 241, 0.16); border-color: rgba(99, 102, 241, 0.35); color: var(--color-ink); font-weight: 600; }
      .adm-tab-badge { font-size: 0.7rem; font-family: var(--font-mono); font-weight: 700; padding: 2px 7px; border-radius: 999px; background: var(--color-bg); color: var(--color-ink-muted); }
      .adm-tab.active .adm-tab-badge { background: rgba(99, 102, 241, 0.25); color: #818CF8; }

      .adm-toolbar { background: var(--color-card); border: 1px solid var(--color-border); border-radius: 12px; padding: 12px 16px; margin-bottom: 20px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; }
      .adm-subfilters { display: inline-flex; flex-wrap: wrap; gap: 4px; padding: 4px; background: var(--color-bg); border: 1px solid var(--color-border); border-radius: 9px; }
      .adm-subfilter { padding: 6px 11px; border: 1px solid transparent; border-radius: 6px; background: transparent; color: var(--color-ink-muted); font-size: 0.8rem; font-weight: 500; cursor: pointer; }
      .adm-subfilter.active { background: rgba(99, 102, 241, 0.16); border-color: rgba(99, 102, 241, 0.35); color: var(--color-ink); font-weight: 600; }

      .adm-search { flex: 1; min-width: 220px; max-width: 340px; }
      .adm-search input { width: 100%; height: 36px; padding: 0 12px; border: 1px solid var(--color-border); border-radius: 8px; background-color: var(--color-bg); color: var(--color-ink); font-size: 0.85rem; box-sizing: border-box; }
      .adm-search input:focus { outline: none; border-color: #6366F1; box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.16); }

      .adm-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(340px, 1fr)); gap: 16px; }
      @media (max-width: 640px) { .adm-grid { grid-template-columns: 1fr; } }

      .adm-card { background: var(--color-card); border: 1px solid var(--color-border); border-radius: 12px; padding: 18px 20px; display: flex; flex-direction: column; gap: 12px; transition: border-color 0.2s, box-shadow 0.2s; }
      .adm-card:hover { border-color: var(--color-border-strong); box-shadow: var(--shadow-sm); }
      .adm-card.is-pending { border-left: 3px solid #F59E0B; }
      .adm-card.is-inactive { opacity: 0.72; }

      .adm-card-top { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; }
      .adm-badges { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
      .adm-pill { font-size: 0.65rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; padding: 3px 9px; border-radius: 999px; border: 1px solid transparent; display: inline-flex; align-items: center; gap: 4px; }
      .adm-pill-active { background: rgba(16, 185, 129, 0.14); border-color: rgba(16, 185, 129, 0.35); color: #34D399; }
      .adm-pill-inactive { background: var(--color-bg); border-color: var(--color-border); color: var(--color-ink-muted); }
      .adm-pill-accent { background: rgba(99, 102, 241, 0.14); border-color: rgba(99, 102, 241, 0.35); color: #818CF8; }
      .adm-pill-info { background: rgba(14, 165, 233, 0.14); border-color: rgba(14, 165, 233, 0.35); color: #38BDF8; }

      .adm-card-title { margin: 0; font-size: 1rem; font-weight: 600; color: var(--color-ink); line-height: 1.35; }
      .adm-card-desc { margin: 0; font-size: 0.84rem; color: var(--color-ink-muted); line-height: 1.5; flex: 1; }
      .adm-topic-box { margin: 0; font-size: 0.84rem; color: var(--color-ink); line-height: 1.5; background: var(--color-bg); border: 1px solid var(--color-border); border-radius: 8px; padding: 10px 12px; }

      .adm-meta-list { display: flex; flex-direction: column; gap: 5px; font-size: 0.78rem; color: var(--color-ink-muted); padding-top: 8px; border-top: 1px solid var(--color-border); }
      .adm-meta-item { display: flex; align-items: center; gap: 7px; }
      .adm-meta-item svg { width: 14px; height: 14px; opacity: 0.75; flex-shrink: 0; }

      .adm-card-footer { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; padding-top: 10px; border-top: 1px solid var(--color-border); margin-top: auto; }
      .adm-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-left: auto; }

      .adm-btn-soft { padding: 6px 11px; border-radius: 8px; border: 1px solid var(--color-border); background: var(--color-bg); color: var(--color-ink); font-size: 0.78rem; font-weight: 500; cursor: pointer; transition: all 0.15s; }
      .adm-btn-soft:hover { border-color: var(--color-border-strong); background: var(--color-border); }
      .adm-btn-danger { padding: 6px 10px; border-radius: 8px; border: 1px solid rgba(239, 68, 68, 0.35); background: rgba(239, 68, 68, 0.1); color: #F87171; font-size: 0.78rem; font-weight: 600; cursor: pointer; }
      .adm-btn-danger:hover { background: rgba(239, 68, 68, 0.2); }

      .adm-empty { grid-column: 1 / -1; text-align: center; padding: 48px 20px; background: var(--color-card); border: 1px dashed var(--color-border); border-radius: 12px; color: var(--color-ink-muted); }
      .adm-empty p { margin: 0; font-size: 0.94rem; font-weight: 600; color: var(--color-ink); }

      .adm-modal-form { display: flex; flex-direction: column; gap: 14px; }
      .adm-modal-form .form-group { display: flex; flex-direction: column; gap: 6px; }
      .adm-modal-form .form-row { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
      @media (max-width: 480px) { .adm-modal-form .form-row { grid-template-columns: 1fr; } }
      .adm-modal-form .form-label { font-size: 0.85rem; font-weight: 500; color: var(--color-ink); }
      .adm-modal-form .form-input { width: 100%; padding: 9px 12px; border: 1px solid var(--color-border); border-radius: 8px; background-color: var(--color-bg); color: var(--color-ink); font-size: 0.9rem; font-family: var(--font-ui); box-sizing: border-box; }
      .adm-modal-form select.form-input { padding-right: 34px; appearance: none; -webkit-appearance: none; -moz-appearance: none; background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='14' viewBox='0 0 24 24' fill='none' stroke='%2394a3b8' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E"); background-repeat: no-repeat; background-position: right 10px center; background-size: 14px 14px; }
      .adm-modal-form textarea.form-input { min-height: 84px; resize: vertical; }
      .adm-modal-form .form-input:focus { outline: none; border-color: #6366F1; box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.16); }
      .adm-verify-box { background: var(--color-bg); border: 1px solid var(--color-border); border-radius: 10px; padding: 12px 14px; font-size: 0.84rem; color: var(--color-ink-muted); display: flex; flex-direction: column; gap: 4px; }
      .adm-verify-box strong { color: var(--color-ink); }
    </style>

    <div class="adm-portal">
      <header class="adm-header">
        <div class="adm-header-left">
          <h1 class="adm-title">${t('adminPortalTitle')}</h1>
          <p class="adm-subtitle">${t('adminPortalSubtitle')}</p>
        </div>
        <div class="adm-header-actions">
          <button type="button" class="btn btn-secondary adm-btn-icon-text" data-action="add-service">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
            ${t('adminAddServiceBtn')}
          </button>
          <button type="button" class="btn btn-primary adm-btn-icon-text" data-action="add-program">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
            ${t('adminAddProgramBtn')}
          </button>
        </div>
      </header>

      <section class="adm-stats-grid">
        <button type="button" class="adm-stat-card ${activeTab === 'bookings' && bookingFilter === 'pending_admin' ? 'is-active' : ''}" data-tab="bookings" data-stat-filter="pending_admin">
          <div class="adm-stat-icon" style="background: rgba(245, 158, 11, 0.14); color: #FBBF24;">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
          </div>
          <div class="adm-stat-content">
            <span class="adm-stat-label">${t('adminPendingBookings')}</span>
            <span class="adm-stat-value">${pendingBookingsCount}</span>
          </div>
        </button>

        <button type="button" class="adm-stat-card ${activeTab === 'bookings' && bookingFilter === 'all' ? 'is-active' : ''}" data-tab="bookings" data-stat-filter="all">
          <div class="adm-stat-icon" style="background: rgba(99, 102, 241, 0.14); color: #818CF8;">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
          </div>
          <div class="adm-stat-content">
            <span class="adm-stat-label">${t('totalBookings')}</span>
            <span class="adm-stat-value">${allBookings.length}</span>
          </div>
        </button>

        <button type="button" class="adm-stat-card ${activeTab === 'services' ? 'is-active' : ''}" data-tab="services">
          <div class="adm-stat-icon" style="background: rgba(16, 185, 129, 0.14); color: #34D399;">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"></path><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>
          </div>
          <div class="adm-stat-content">
            <span class="adm-stat-label">${t('activeSupportServices')}</span>
            <span class="adm-stat-value">${activeServicesCount}<span class="adm-stat-sub">/${allServices.length}</span></span>
          </div>
        </button>

        <button type="button" class="adm-stat-card ${activeTab === 'programs' ? 'is-active' : ''}" data-tab="programs">
          <div class="adm-stat-icon" style="background: rgba(14, 165, 233, 0.14); color: #38BDF8;">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 10v6M2 10l10-5 10 5-10 5z"></path><path d="M6 12v5c3 3 9 3 12 0v-5"></path></svg>
          </div>
          <div class="adm-stat-content">
            <span class="adm-stat-label">${t('competencyPrograms')}</span>
            <span class="adm-stat-value">${activeProgramsCount}<span class="adm-stat-sub">/${allPrograms.length}</span></span>
          </div>
        </button>
      </section>

      <div class="adm-tabs-row">
        <div class="adm-tabs" role="tablist">
          <button type="button" class="adm-tab ${activeTab === 'bookings' ? 'active' : ''}" data-tab="bookings">
            ${t('adminTabBookings')} <span class="adm-tab-badge">${allBookings.length}</span>
          </button>
          <button type="button" class="adm-tab ${activeTab === 'services' ? 'active' : ''}" data-tab="services">
            ${t('adminTabServices')} <span class="adm-tab-badge">${allServices.length}</span>
          </button>
          <button type="button" class="adm-tab ${activeTab === 'programs' ? 'active' : ''}" data-tab="programs">
            ${t('adminTabPrograms')} <span class="adm-tab-badge">${allPrograms.length}</span>
          </button>
        </div>
      </div>

      <div class="adm-toolbar">
        ${activeTab === 'bookings' ? `
          <div class="adm-subfilters" role="group">
            <button type="button" class="adm-subfilter ${bookingFilter === 'all' ? 'active' : ''}" data-booking-filter="all">${t('counselorFilterAll')} (${allBookings.length})</button>
            <button type="button" class="adm-subfilter ${bookingFilter === 'pending_admin' ? 'active' : ''}" data-booking-filter="pending_admin">${t('statusPendingAdmin')} (${pendingBookingsCount})</button>
            <button type="button" class="adm-subfilter ${bookingFilter === 'assigned_counselor' ? 'active' : ''}" data-booking-filter="assigned_counselor">${t('statusAssignedCounselor')} (${assignedCount})</button>
            <button type="button" class="adm-subfilter ${bookingFilter === 'done' ? 'active' : ''}" data-booking-filter="done">${t('adminFilterConfirmedDone')} (${doneCount})</button>
          </div>
        ` : `
          <div style="font-size: 0.84rem; color: var(--color-ink-muted); font-weight: 500;">
            ${activeTab === 'services'
              ? `${activeServicesCount} ${t('adminActiveCountLabel')} / ${allServices.length}`
              : `${activeProgramsCount} ${t('adminActiveCountLabel')} / ${allPrograms.length}`}
          </div>
        `}

        <div class="adm-search">
          <input type="search" data-filter="search" value="${escapeHtml(searchQuery)}" placeholder="${t('search')}" aria-label="${t('search')}">
        </div>
      </div>

      ${activeTab === 'bookings' ? renderBookingsTab(filteredBookings, serviceMap) : ''}
      ${activeTab === 'services' ? renderServicesTab(filteredServices) : ''}
      ${activeTab === 'programs' ? renderProgramsTab(filteredPrograms) : ''}
    </div>
  `;

  bindEvents(container, admin);
}

export function init() {
  // Events are bound inside render() to stay synced on tab/filter updates
}

function renderBookingsTab(bookings, serviceMap) {
  return `
    <section class="adm-grid">
      ${bookings.length > 0 ? bookings.map(b => {
        const status = STATUS_META[b.status] || STATUS_META.pending_admin;
        const svc = serviceMap.get(b.resourceId);
        const counselorName = getCounselorName(b.counselorId);
        const nimLabel = b.verifiedNim || b.studentId || '-';
        return `
          <article class="adm-card ${b.status === 'pending_admin' ? 'is-pending' : ''}">
            <div class="adm-card-top">
              <div class="adm-badges">
                <span class="adm-pill" style="background: ${status.bg}; border-color: ${status.border}; color: ${status.text};">
                  ${t(status.key)}
                </span>
                <span class="adm-pill adm-pill-inactive">NIM ${escapeHtml(nimLabel)}</span>
              </div>
              <span style="font-size: 0.74rem; color: var(--color-ink-muted);">${formatDateDisplay(b.createdAt)}</span>
            </div>

            <div>
              <h3 class="adm-card-title">${escapeHtml(b.studentName || 'Demo Student')}</h3>
              <div style="font-size: 0.8rem; color: var(--color-ink-muted); margin-top: 2px;">
                ${escapeHtml(svc?.name || b.serviceName || t('tabServices'))}
              </div>
            </div>

            <p class="adm-topic-box">${escapeHtml(b.topic || '-')}</p>

            <div class="adm-meta-list">
              <div class="adm-meta-item">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
                <span>${formatDateDisplay(b.preferredDate)}${b.preferredTime ? ` · ${escapeHtml(b.preferredTime)}` : ''}</span>
              </div>
              ${counselorName ? `
                <div class="adm-meta-item">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
                  <span>${t('adminAssignedCounselorLabel')}: <strong>${escapeHtml(counselorName)}</strong></span>
                </div>` : ''}
            </div>

            <div class="adm-card-footer">
              <div class="adm-actions">
                ${(b.status === 'pending_admin' || b.status === 'assigned_counselor') ? `
                  <button type="button" class="btn btn-primary btn-sm" data-action="assign-booking" data-id="${escapeHtml(b.id)}">
                    ${b.status === 'pending_admin' ? t('adminVerifyAssignBtn') : t('adminReassignBtn')}
                  </button>
                ` : ''}
                <button type="button" class="adm-btn-danger" data-action="delete-booking" data-id="${escapeHtml(b.id)}">${t('deleteRecBtn')}</button>
              </div>
            </div>
          </article>
        `;
      }).join('') : `
        <div class="adm-empty"><p>${t('counselorNoBookings')}</p></div>
      `}
    </section>
  `;
}

function renderServicesTab(services) {
  return `
    <section class="adm-grid">
      ${services.length > 0 ? services.map(s => {
        const isActive = s.isActive !== false;
        return `
          <article class="adm-card ${isActive ? '' : 'is-inactive'}">
            <div class="adm-card-top">
              <div class="adm-badges">
                <span class="adm-pill adm-pill-accent">${escapeHtml(s.category || 'Support')}</span>
                <span class="adm-pill ${isActive ? 'adm-pill-active' : 'adm-pill-inactive'}">
                  ${isActive ? t('adminStatusActive') : t('adminStatusInactive')}
                </span>
              </div>
            </div>
            <h3 class="adm-card-title">${escapeHtml(s.name)}</h3>
            <p class="adm-card-desc">${escapeHtml(s.description || '')}</p>
            <div class="adm-meta-list">
              ${s.schedule ? `<div class="adm-meta-item"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg><span>${escapeHtml(s.schedule)}</span></div>` : ''}
              ${s.location ? `<div class="adm-meta-item"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg><span>${escapeHtml(s.location)}</span></div>` : ''}
              ${s.contact ? `<div class="adm-meta-item"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path><polyline points="22,6 12,13 2,6"></polyline></svg><span>${escapeHtml(s.contact)}</span></div>` : ''}
            </div>
            <div class="adm-card-footer">
              <button type="button" class="adm-btn-soft" data-action="toggle-service" data-id="${escapeHtml(s.id)}">
                ${isActive ? t('adminDeactivateBtn') : t('adminActivateBtn')}
              </button>
              <div class="adm-actions">
                <button type="button" class="adm-btn-soft" data-action="edit-service" data-id="${escapeHtml(s.id)}">${t('adminEditBtn')}</button>
                <button type="button" class="adm-btn-danger" data-action="delete-service" data-id="${escapeHtml(s.id)}">${t('deleteRecBtn')}</button>
              </div>
            </div>
          </article>
        `;
      }).join('') : `
        <div class="adm-empty"><p>${t('adminNoServices')}</p></div>
      `}
    </section>
  `;
}

function renderProgramsTab(programs) {
  return `
    <section class="adm-grid">
      ${programs.length > 0 ? programs.map(p => {
        const isActive = p.isActive !== false;
        return `
          <article class="adm-card ${isActive ? '' : 'is-inactive'}">
            <div class="adm-card-top">
              <div class="adm-badges">
                <span class="adm-pill adm-pill-accent">${escapeHtml(p.competencyArea || 'Competency')}</span>
                ${p.format ? `<span class="adm-pill adm-pill-info">${escapeHtml(p.format)}</span>` : ''}
                <span class="adm-pill ${isActive ? 'adm-pill-active' : 'adm-pill-inactive'}">
                  ${isActive ? t('adminStatusActive') : t('adminStatusInactive')}
                </span>
              </div>
            </div>
            <h3 class="adm-card-title">${escapeHtml(p.title)}</h3>
            <p class="adm-card-desc">${escapeHtml(p.description || '')}</p>
            ${p.schedule ? `
              <div class="adm-meta-list">
                <div class="adm-meta-item"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg><span>${escapeHtml(p.schedule)}</span></div>
              </div>` : ''}
            <div class="adm-card-footer">
              <button type="button" class="adm-btn-soft" data-action="toggle-program" data-id="${escapeHtml(p.id)}">
                ${isActive ? t('adminDeactivateBtn') : t('adminActivateBtn')}
              </button>
              <div class="adm-actions">
                <button type="button" class="adm-btn-soft" data-action="edit-program" data-id="${escapeHtml(p.id)}">${t('adminEditBtn')}</button>
                <button type="button" class="adm-btn-danger" data-action="delete-program" data-id="${escapeHtml(p.id)}">${t('deleteRecBtn')}</button>
              </div>
            </div>
          </article>
        `;
      }).join('') : `
        <div class="adm-empty"><p>${t('noProgramsYet')}</p></div>
      `}
    </section>
  `;
}

function bindEvents(container, admin) {
  container.querySelectorAll('[data-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      const next = btn.dataset.tab;
      const nextFilter = btn.dataset.statFilter;
      let changed = false;
      if (next && next !== activeTab) {
        activeTab = next;
        searchQuery = '';
        changed = true;
      }
      if (nextFilter && nextFilter !== bookingFilter) {
        bookingFilter = nextFilter;
        changed = true;
      }
      if (changed) {
        render(container);
      }
    });
  });

  container.querySelectorAll('[data-booking-filter]').forEach(btn => {
    btn.addEventListener('click', () => {
      bookingFilter = btn.dataset.bookingFilter || 'all';
      render(container);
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

  // Booking actions
  container.querySelectorAll('[data-action="assign-booking"]').forEach(btn => {
    btn.addEventListener('click', () => {
      const booking = bookingRepo.getAll().find(b => b.id === btn.dataset.id);
      if (booking) openAssignModal(container, booking, admin);
    });
  });

  container.querySelectorAll('[data-action="delete-booking"]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.id;
      if (!id) return;
      if (await confirmDialog(t('adminConfirmDeleteBooking'), t('deleteRecBtn'))) {
        bookingRepo.delete(id);
        showToast('success', t('success'), t('adminBookingDeletedMsg'));
        render(container);
      }
    });
  });

  // Service CRUD actions
  container.querySelectorAll('[data-action="add-service"]').forEach(btn => {
    btn.addEventListener('click', () => openServiceModal(container, null));
  });
  container.querySelectorAll('[data-action="edit-service"]').forEach(btn => {
    btn.addEventListener('click', () => {
      const svc = supportResourceRepo.getAll().find(s => s.id === btn.dataset.id);
      if (svc) openServiceModal(container, svc);
    });
  });
  container.querySelectorAll('[data-action="toggle-service"]').forEach(btn => {
    btn.addEventListener('click', () => {
      const svc = supportResourceRepo.getAll().find(s => s.id === btn.dataset.id);
      if (!svc) return;
      supportResourceRepo.update(svc.id, { isActive: svc.isActive === false });
      showToast('success', t('success'), t('adminServiceSavedMsg'));
      render(container);
    });
  });
  container.querySelectorAll('[data-action="delete-service"]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.id;
      if (!id) return;
      if (await confirmDialog(t('adminConfirmDeleteService'), t('deleteRecBtn'))) {
        supportResourceRepo.delete(id);
        showToast('success', t('success'), t('adminServiceDeletedMsg'));
        render(container);
      }
    });
  });

  // Program CRUD actions
  container.querySelectorAll('[data-action="add-program"]').forEach(btn => {
    btn.addEventListener('click', () => openProgramModal(container, null));
  });
  container.querySelectorAll('[data-action="edit-program"]').forEach(btn => {
    btn.addEventListener('click', () => {
      const prog = programRepo.getAll().find(p => p.id === btn.dataset.id);
      if (prog) openProgramModal(container, prog);
    });
  });
  container.querySelectorAll('[data-action="toggle-program"]').forEach(btn => {
    btn.addEventListener('click', () => {
      const prog = programRepo.getAll().find(p => p.id === btn.dataset.id);
      if (!prog) return;
      programRepo.update(prog.id, { isActive: prog.isActive === false });
      showToast('success', t('success'), t('adminProgramSavedMsg'));
      render(container);
    });
  });
  container.querySelectorAll('[data-action="delete-program"]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.id;
      if (!id) return;
      if (await confirmDialog(t('adminConfirmDeleteProgram'), t('deleteRecBtn'))) {
        programRepo.delete(id);
        showToast('success', t('success'), t('adminProgramDeletedMsg'));
        render(container);
      }
    });
  });
}

function openAssignModal(container, booking) {
  const modalHtml = `
    <form id="adm-assign-form" class="adm-modal-form">
      <div class="adm-verify-box">
        <div><strong>${escapeHtml(booking.studentName || 'Demo Student')}</strong> · NIM ${escapeHtml(booking.verifiedNim || booking.studentId || '-')}</div>
        <div>${escapeHtml(booking.topic || '-')}</div>
        <div>${formatDateDisplay(booking.preferredDate)}${booking.preferredTime ? ` · ${escapeHtml(booking.preferredTime)}` : ''}</div>
      </div>

      <div class="form-group">
        <label for="adm-counselor" class="form-label">${t('adminSelectCounselorLabel')} *</label>
        <select id="adm-counselor" name="counselorId" class="form-input" required>
          ${COUNSELORS.map(c => `<option value="${c.id}" ${booking.counselorId === c.id ? 'selected' : ''}>${escapeHtml(c.name)}</option>`).join('')}
        </select>
      </div>
    </form>
  `;

  showModal({
    title: t('adminVerifyAssignBtn'),
    body: modalHtml,
    size: 'md',
    actions: [
      { label: t('cancel'), action: 'cancel', variant: 'secondary' },
      { label: t('adminVerifyAssignBtn'), action: 'submit', variant: 'primary' }
    ],
    onAction: async (action) => {
      if (action === 'cancel') return true;
      if (action !== 'submit') return false;

      const form = document.querySelector('.modal-overlay .modal #adm-assign-form');
      if (!form) return false;
      const fd = new FormData(form);
      const counselorId = (fd.get('counselorId') || 'counselor-1').toString().trim();

      bookingRepo.update(booking.id, {
        counselorId,
        status: 'assigned_counselor',
        nimVerifiedByAdmin: true,
        updatedAt: new Date().toISOString()
      });

      showToast('success', t('success'), t('adminBookingAssignedMsg'));
      await render(container);
      return true;
    }
  });
}

function openServiceModal(container, existing) {
  const isEdit = Boolean(existing);
  const categories = ['Counseling', 'Academic', 'Career', 'Financial', 'Well-being'];
  const currentCat = existing?.category || 'Counseling';

  const modalHtml = `
    <form id="adm-service-form" class="adm-modal-form">
      <div class="form-group">
        <label for="svc-name" class="form-label">${t('adminServiceNameLabel')} *</label>
        <input type="text" id="svc-name" name="name" class="form-input" required value="${escapeHtml(existing?.name || '')}">
      </div>
      <div class="form-row">
        <div class="form-group">
          <label for="svc-category" class="form-label">${t('recCategoryLabel')}</label>
          <select id="svc-category" name="category" class="form-input">
            ${categories.map(c => `<option value="${c}" ${currentCat === c ? 'selected' : ''}>${c}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label for="svc-contact" class="form-label">${t('adminContactLabel')}</label>
          <input type="text" id="svc-contact" name="contact" class="form-input" value="${escapeHtml(existing?.contact || '')}">
        </div>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label for="svc-schedule" class="form-label">${t('adminScheduleLabel')}</label>
          <input type="text" id="svc-schedule" name="schedule" class="form-input" value="${escapeHtml(existing?.schedule || '')}">
        </div>
        <div class="form-group">
          <label for="svc-location" class="form-label">${t('adminLocationLabel')}</label>
          <input type="text" id="svc-location" name="location" class="form-input" value="${escapeHtml(existing?.location || '')}">
        </div>
      </div>
      <div class="form-group">
        <label for="svc-desc" class="form-label">${t('adminDescLabel')} *</label>
        <textarea id="svc-desc" name="description" class="form-input" required>${escapeHtml(existing?.description || '')}</textarea>
      </div>
    </form>
  `;

  showModal({
    title: isEdit ? t('adminEditServiceTitle') : t('adminAddServiceBtn'),
    body: modalHtml,
    size: 'md',
    actions: [
      { label: t('cancel'), action: 'cancel', variant: 'secondary' },
      { label: t('save'), action: 'submit', variant: 'primary' }
    ],
    onAction: async (action) => {
      if (action === 'cancel') return true;
      if (action !== 'submit') return false;

      const form = document.querySelector('.modal-overlay .modal #adm-service-form');
      if (!form) return false;
      const fd = new FormData(form);
      const name = (fd.get('name') || '').toString().trim();
      const description = (fd.get('description') || '').toString().trim();
      if (!name || !description) {
        showToast('error', t('error'), t('required'));
        return false;
      }

      const data = {
        name,
        category: (fd.get('category') || 'Counseling').toString().trim(),
        contact: (fd.get('contact') || '').toString().trim(),
        schedule: (fd.get('schedule') || '').toString().trim(),
        location: (fd.get('location') || '').toString().trim(),
        description,
        isActive: existing ? existing.isActive !== false : true
      };

      if (isEdit) {
        supportResourceRepo.update(existing.id, data);
      } else {
        supportResourceRepo.create(data);
      }

      showToast('success', t('success'), t('adminServiceSavedMsg'));
      activeTab = 'services';
      await render(container);
      return true;
    }
  });
}

function openProgramModal(container, existing) {
  const isEdit = Boolean(existing);
  const formats = ['Online', 'Offline', 'Hybrid'];
  const currentFormat = existing?.format || 'Hybrid';

  const modalHtml = `
    <form id="adm-program-form" class="adm-modal-form">
      <div class="form-group">
        <label for="prog-title" class="form-label">${t('adminProgramTitleLabel')} *</label>
        <input type="text" id="prog-title" name="title" class="form-input" required value="${escapeHtml(existing?.title || '')}">
      </div>
      <div class="form-row">
        <div class="form-group">
          <label for="prog-area" class="form-label">${t('adminCompetencyAreaLabel')} *</label>
          <input type="text" id="prog-area" name="competencyArea" class="form-input" required value="${escapeHtml(existing?.competencyArea || '')}">
        </div>
        <div class="form-group">
          <label for="prog-format" class="form-label">${t('adminFormatLabel')}</label>
          <select id="prog-format" name="format" class="form-input">
            ${formats.map(f => `<option value="${f}" ${currentFormat.toLowerCase() === f.toLowerCase() ? 'selected' : ''}>${f}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="form-group">
        <label for="prog-schedule" class="form-label">${t('adminScheduleLabel')}</label>
        <input type="text" id="prog-schedule" name="schedule" class="form-input" value="${escapeHtml(existing?.schedule || '')}">
      </div>
      <div class="form-group">
        <label for="prog-desc" class="form-label">${t('adminDescLabel')} *</label>
        <textarea id="prog-desc" name="description" class="form-input" required>${escapeHtml(existing?.description || '')}</textarea>
      </div>
    </form>
  `;

  showModal({
    title: isEdit ? t('adminEditProgramTitle') : t('adminAddProgramBtn'),
    body: modalHtml,
    size: 'md',
    actions: [
      { label: t('cancel'), action: 'cancel', variant: 'secondary' },
      { label: t('save'), action: 'submit', variant: 'primary' }
    ],
    onAction: async (action) => {
      if (action === 'cancel') return true;
      if (action !== 'submit') return false;

      const form = document.querySelector('.modal-overlay .modal #adm-program-form');
      if (!form) return false;
      const fd = new FormData(form);
      const title = (fd.get('title') || '').toString().trim();
      const competencyArea = (fd.get('competencyArea') || '').toString().trim();
      const description = (fd.get('description') || '').toString().trim();
      if (!title || !competencyArea || !description) {
        showToast('error', t('error'), t('required'));
        return false;
      }

      const data = {
        title,
        competencyArea,
        format: (fd.get('format') || 'Hybrid').toString().trim(),
        schedule: (fd.get('schedule') || '').toString().trim(),
        description,
        isActive: existing ? existing.isActive !== false : true
      };

      if (isEdit) {
        programRepo.update(existing.id, data);
      } else {
        programRepo.create(data);
      }

      showToast('success', t('success'), t('adminProgramSavedMsg'));
      activeTab = 'programs';
      await render(container);
      return true;
    }
  });
}
