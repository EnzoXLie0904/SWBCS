/**
 * SWBCS - Student Support Directory, Competency Programs & Consultation Booking
 */

import { t } from '../i18n.js';
import { getSession } from '../storage.js';
import { supportResourceRepo, programRepo, bookingRepo, initStore } from '../store.js';
import { loadSampleData } from '../services/SeedData.js';
import { showToast, showModal, escapeHtml } from '../ui.js';

let activeTab = 'services';
let selectedCategory = 'all';
let searchQuery = '';
let autoSeeded = false;

const CATEGORY_STYLES = {
  counseling: { bg: 'rgba(139, 92, 246, 0.14)', border: 'rgba(139, 92, 246, 0.32)', text: '#A78BFA' },
  academic: { bg: 'rgba(14, 165, 233, 0.14)', border: 'rgba(14, 165, 233, 0.32)', text: '#38BDF8' },
  financial: { bg: 'rgba(16, 185, 129, 0.14)', border: 'rgba(16, 185, 129, 0.32)', text: '#34D399' },
  career: { bg: 'rgba(249, 115, 22, 0.14)', border: 'rgba(249, 115, 22, 0.32)', text: '#FB923C' },
  wellbeing: { bg: 'rgba(236, 72, 153, 0.14)', border: 'rgba(236, 72, 153, 0.32)', text: '#F472B6' },
  default: { bg: 'rgba(99, 102, 241, 0.14)', border: 'rgba(99, 102, 241, 0.32)', text: '#818CF8' }
};

const STATUS_META = {
  pending_admin: { key: 'statusPendingAdmin', bg: 'rgba(245, 158, 11, 0.14)', border: 'rgba(245, 158, 11, 0.35)', text: '#FBBF24' },
  assigned_counselor: { key: 'statusAssignedCounselor', bg: 'rgba(14, 165, 233, 0.14)', border: 'rgba(14, 165, 233, 0.35)', text: '#38BDF8' },
  confirmed: { key: 'statusConfirmed', bg: 'rgba(16, 185, 129, 0.14)', border: 'rgba(16, 185, 129, 0.35)', text: '#34D399' },
  completed: { key: 'statusCompleted', bg: 'rgba(99, 102, 241, 0.14)', border: 'rgba(99, 102, 241, 0.35)', text: '#818CF8' }
};

function getCategoryStyle(category) {
  const key = (category || '').toLowerCase();
  if (key.includes('counsel') || key.includes('konsel') || key.includes('mental') || key.includes('psiko')) return CATEGORY_STYLES.counseling;
  if (key.includes('academ') || key.includes('akadem') || key.includes('tutor')) return CATEGORY_STYLES.academic;
  if (key.includes('finan') || key.includes('keuang') || key.includes('beasiswa')) return CATEGORY_STYLES.financial;
  if (key.includes('career') || key.includes('karir') || key.includes('karier')) return CATEGORY_STYLES.career;
  if (key.includes('well') || key.includes('kesehat') || key.includes('sejahtera')) return CATEGORY_STYLES.wellbeing;
  return CATEGORY_STYLES.default;
}

function getFormatStyle(format) {
  const val = (format || '').toLowerCase();
  if (val.includes('online')) return { bg: 'rgba(14, 165, 233, 0.14)', border: 'rgba(14, 165, 233, 0.32)', text: '#38BDF8' };
  if (val.includes('hybrid')) return { bg: 'rgba(139, 92, 246, 0.14)', border: 'rgba(139, 92, 246, 0.32)', text: '#A78BFA' };
  return { bg: 'rgba(16, 185, 129, 0.14)', border: 'rgba(16, 185, 129, 0.32)', text: '#34D399' };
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

  if (!autoSeeded && isDemo && supportResourceRepo.getAll().length === 0 && programRepo.getAll().length === 0) {
    autoSeeded = true;
    try {
      await loadSampleData('20240001');
      await initStore();
    } catch (err) {
      console.warn('[Support] Auto-seed skipped:', err);
    }
  }

  const activeServices = typeof supportResourceRepo.getActive === 'function'
    ? supportResourceRepo.getActive()
    : supportResourceRepo.getAll().filter(r => r.isActive !== false);
  const services = activeServices.length > 0 ? activeServices : supportResourceRepo.getAll();

  const activePrograms = typeof programRepo.getActive === 'function'
    ? programRepo.getActive()
    : programRepo.getAll().filter(p => p.isActive !== false);
  const programs = activePrograms.length > 0 ? activePrograms : programRepo.getAll();

  const byStudent = typeof bookingRepo.getByStudent === 'function'
    ? bookingRepo.getByStudent(studentId)
    : bookingRepo.getAll().filter(b => b.studentId === studentId);
  const bookings = (byStudent.length > 0 ? byStudent : bookingRepo.getAll())
    .slice()
    .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

  const categories = [...new Set(services.map(s => s.category).filter(Boolean))];
  const queryLower = searchQuery.trim().toLowerCase();
  const filteredServices = services.filter(s => {
    const matchCat = selectedCategory === 'all' || s.category === selectedCategory;
    const matchSearch = !queryLower ||
      (s.name || '').toLowerCase().includes(queryLower) ||
      (s.description || '').toLowerCase().includes(queryLower) ||
      (s.category || '').toLowerCase().includes(queryLower);
    return matchCat && matchSearch;
  });

  const serviceMap = new Map(supportResourceRepo.getAll().map(s => [s.id, s]));

  container.innerHTML = `
    <style>
      .support-page { font-family: var(--font-ui); }
      .support-header { display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 12px; margin-bottom: 20px; }
      .support-header-left { display: flex; flex-direction: column; gap: 4px; }
      .support-title { margin: 0; font-size: 1.5rem; font-weight: 700; color: var(--color-ink); line-height: 1.3; }
      .support-subtitle { margin: 0; font-size: 0.875rem; color: var(--color-ink-muted); }
      .support-btn-primary { display: inline-flex; align-items: center; gap: 8px; }

      .support-stats-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; margin-bottom: 20px; }
      @media (max-width: 768px) { .support-stats-grid { grid-template-columns: 1fr; } }
      .support-stat-card { background: var(--color-card); border: 1px solid var(--color-border); border-radius: 12px; padding: 16px 20px; display: flex; align-items: center; gap: 14px; cursor: pointer; text-align: left; transition: box-shadow 0.2s, border-color 0.2s, transform 0.15s; }
      .support-stat-card:hover { box-shadow: var(--shadow-md); border-color: var(--color-border-strong); transform: translateY(-1px); }
      .support-stat-card.is-active { border-color: var(--color-accent); }
      .support-stat-icon { width: 42px; height: 42px; border-radius: 10px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
      .support-stat-icon svg { width: 20px; height: 20px; }
      .support-stat-content { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
      .support-stat-label { font-size: 0.7rem; color: var(--color-ink-muted); text-transform: uppercase; letter-spacing: 0.06em; font-weight: 600; }
      .support-stat-value { font-size: 1.75rem; font-weight: 700; font-family: var(--font-mono); color: var(--color-ink); line-height: 1.15; }

      .support-tabs-row { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; margin-bottom: 16px; }
      .support-tabs { display: inline-flex; flex-wrap: wrap; gap: 6px; padding: 4px; background: var(--color-card); border: 1px solid var(--color-border); border-radius: 10px; }
      .support-tab { display: inline-flex; align-items: center; gap: 8px; padding: 8px 14px; border: 1px solid transparent; border-radius: 8px; background: transparent; color: var(--color-ink-muted); font-size: 0.85rem; font-weight: 500; cursor: pointer; transition: all 0.15s; }
      .support-tab:hover { color: var(--color-ink); background: var(--color-bg); }
      .support-tab.active { background: rgba(99, 102, 241, 0.14); border-color: rgba(99, 102, 241, 0.3); color: var(--color-ink); font-weight: 600; }
      .support-tab-badge { font-size: 0.7rem; font-family: var(--font-mono); font-weight: 700; padding: 2px 7px; border-radius: 999px; background: var(--color-bg); color: var(--color-ink-muted); }
      .support-tab.active .support-tab-badge { background: rgba(99, 102, 241, 0.22); color: var(--color-accent); }

      .support-toolbar { background: var(--color-card); border: 1px solid var(--color-border); border-radius: 12px; padding: 12px 16px; margin-bottom: 20px; display: flex; flex-wrap: wrap; align-items: center; gap: 12px; }
      .support-toolbar-group { display: flex; align-items: center; gap: 8px; }
      .support-select { min-width: 180px; height: 36px; padding: 0 34px 0 12px; border: 1px solid var(--color-border); border-radius: 8px; background-color: var(--color-bg); color: var(--color-ink); font-size: 0.85rem; cursor: pointer; box-sizing: border-box; appearance: none; -webkit-appearance: none; -moz-appearance: none; background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='14' viewBox='0 0 24 24' fill='none' stroke='%2394a3b8' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E"); background-repeat: no-repeat; background-position: right 10px center; background-size: 14px 14px; }
      .support-select:focus { outline: none; border-color: var(--color-accent); box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.15); }
      .support-search { flex: 1; min-width: 220px; max-width: 380px; }
      .support-search input { width: 100%; height: 36px; padding: 0 12px; border: 1px solid var(--color-border); border-radius: 8px; background-color: var(--color-bg); color: var(--color-ink); font-size: 0.85rem; box-sizing: border-box; }
      .support-search input:focus { outline: none; border-color: var(--color-accent); box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.15); }
      .support-search input::placeholder { color: var(--color-ink-muted); opacity: 0.75; }

      .support-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 16px; }
      @media (max-width: 640px) { .support-grid { grid-template-columns: 1fr; } }

      .support-card { background: var(--color-card); border: 1px solid var(--color-border); border-radius: 12px; padding: 18px 20px; display: flex; flex-direction: column; gap: 12px; transition: box-shadow 0.2s, border-color 0.2s; }
      .support-card:hover { box-shadow: var(--shadow-md); border-color: var(--color-border-strong); }
      .support-card-top { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px; }
      .support-pill { font-size: 0.65rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; padding: 3px 9px; border-radius: 999px; border: 1px solid transparent; display: inline-flex; align-items: center; gap: 4px; }
      .support-card-title { margin: 0; font-size: 1.02rem; font-weight: 600; color: var(--color-ink); line-height: 1.35; }
      .support-card-desc { margin: 0; font-size: 0.85rem; color: var(--color-ink-muted); line-height: 1.55; flex: 1; }
      .support-meta-list { display: flex; flex-direction: column; gap: 6px; padding-top: 8px; border-top: 1px solid var(--color-border); font-size: 0.8rem; color: var(--color-ink-muted); }
      .support-meta-item { display: flex; align-items: center; gap: 8px; }
      .support-meta-item svg { width: 14px; height: 14px; flex-shrink: 0; opacity: 0.75; }
      .support-card-footer { padding-top: 8px; display: flex; justify-content: flex-end; }

      .booking-note-box { background: rgba(99, 102, 241, 0.08); border: 1px solid rgba(99, 102, 241, 0.25); border-radius: 8px; padding: 10px 12px; font-size: 0.8rem; color: var(--color-ink); display: flex; flex-direction: column; gap: 4px; }
      .booking-note-label { font-size: 0.7rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; color: var(--color-accent); }

      .support-empty { grid-column: 1 / -1; text-align: center; padding: 56px 24px; color: var(--color-ink-muted); background: var(--color-card); border: 1px dashed var(--color-border); border-radius: 12px; }
      .support-empty-icon { width: 56px; height: 56px; margin: 0 auto 14px; opacity: 0.45; color: var(--color-accent); display: block; }
      .support-empty p { margin: 0 0 8px; font-size: 1rem; font-weight: 600; color: var(--color-ink); }
      .support-empty .btn { margin-top: 12px; display: inline-flex; align-items: center; gap: 8px; }

      #booking-form { display: flex; flex-direction: column; gap: 14px; }
      #booking-form .form-group { display: flex; flex-direction: column; gap: 6px; }
      #booking-form .form-row { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
      @media (max-width: 480px) { #booking-form .form-row { grid-template-columns: 1fr; } }
      #booking-form .form-label { font-size: 0.85rem; font-weight: 500; color: var(--color-ink); }
      #booking-form .form-hint { font-size: 0.75rem; color: var(--color-ink-muted); }
      #booking-form .form-input { width: 100%; padding: 9px 12px; border: 1px solid var(--color-border); border-radius: 8px; background-color: var(--color-bg); color: var(--color-ink); font-size: 0.9rem; font-family: var(--font-ui); box-sizing: border-box; }
      #booking-form select.form-input { padding-right: 34px; appearance: none; -webkit-appearance: none; -moz-appearance: none; background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='14' viewBox='0 0 24 24' fill='none' stroke='%2394a3b8' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E"); background-repeat: no-repeat; background-position: right 10px center; background-size: 14px 14px; }
      #booking-form .form-input:focus { outline: none; border-color: var(--color-accent); box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.15); }
      #booking-form textarea.form-input { min-height: 84px; resize: vertical; }

      [data-theme="light"] .support-select,
      [data-theme="light"] .support-search input,
      [data-theme="light"] #booking-form .form-input { background-color: var(--color-bg); border-color: var(--color-border); color: var(--color-ink); }
    </style>

    <div class="support-page">
      <header class="support-header">
        <div class="support-header-left">
          <h1 class="support-title">${t('supportTitle')}</h1>
          <p class="support-subtitle">${t('supportSubtitle')}</p>
        </div>
        <button type="button" class="btn btn-primary support-btn-primary" data-action="new-booking">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
          ${t('newBooking')}
        </button>
      </header>

      <section class="support-stats-grid" aria-label="${t('supportTitle')}">
        <button type="button" class="support-stat-card ${activeTab === 'services' ? 'is-active' : ''}" data-tab="services">
          <div class="support-stat-icon" style="background: rgba(99, 102, 241, 0.14); color: #818CF8;">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"></path><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>
          </div>
          <div class="support-stat-content">
            <span class="support-stat-label">${t('activeSupportServices')}</span>
            <span class="support-stat-value">${services.length}</span>
          </div>
        </button>

        <button type="button" class="support-stat-card ${activeTab === 'programs' ? 'is-active' : ''}" data-tab="programs">
          <div class="support-stat-icon" style="background: rgba(16, 185, 129, 0.14); color: #34D399;">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M22 10v6M2 10l10-5 10 5-10 5z"></path><path d="M6 12v5c3 3 9 3 12 0v-5"></path></svg>
          </div>
          <div class="support-stat-content">
            <span class="support-stat-label">${t('competencyPrograms')}</span>
            <span class="support-stat-value">${programs.length}</span>
          </div>
        </button>

        <button type="button" class="support-stat-card ${activeTab === 'bookings' ? 'is-active' : ''}" data-tab="bookings">
          <div class="support-stat-icon" style="background: rgba(245, 158, 11, 0.14); color: #FBBF24;">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
          </div>
          <div class="support-stat-content">
            <span class="support-stat-label">${t('tabMyBookings')}</span>
            <span class="support-stat-value">${bookings.length}</span>
          </div>
        </button>
      </section>

      <div class="support-tabs-row">
        <div class="support-tabs" role="tablist">
          <button type="button" class="support-tab ${activeTab === 'services' ? 'active' : ''}" role="tab" aria-selected="${activeTab === 'services'}" data-tab="services">
            ${t('tabServices')}
            <span class="support-tab-badge">${services.length}</span>
          </button>
          <button type="button" class="support-tab ${activeTab === 'programs' ? 'active' : ''}" role="tab" aria-selected="${activeTab === 'programs'}" data-tab="programs">
            ${t('tabPrograms')}
            <span class="support-tab-badge">${programs.length}</span>
          </button>
          <button type="button" class="support-tab ${activeTab === 'bookings' ? 'active' : ''}" role="tab" aria-selected="${activeTab === 'bookings'}" data-tab="bookings">
            ${t('tabMyBookings')}
            <span class="support-tab-badge">${bookings.length}</span>
          </button>
        </div>
      </div>

      ${activeTab === 'services' ? renderServicesTab(filteredServices, categories) : ''}
      ${activeTab === 'programs' ? renderProgramsTab(programs) : ''}
      ${activeTab === 'bookings' ? renderBookingsTab(bookings, serviceMap) : ''}
    </div>
  `;

  bindEvents(container, studentId, user, services);
}

export function init() {
  // Events are bound inside render() to stay in sync across internal tab/filter re-renders
}

function renderServicesTab(services, categories) {
  return `
    <div class="support-toolbar">
      <div class="support-toolbar-group">
        <select class="support-select" data-filter="category" aria-label="${t('allCategories')}">
          <option value="all" ${selectedCategory === 'all' ? 'selected' : ''}>${t('allCategories')}</option>
          ${categories.map(cat => `<option value="${escapeHtml(cat)}" ${selectedCategory === cat ? 'selected' : ''}>${escapeHtml(cat)}</option>`).join('')}
        </select>
      </div>
      <div class="support-search">
        <input type="search" data-filter="search" value="${escapeHtml(searchQuery)}" placeholder="${t('search')}" aria-label="${t('search')}">
      </div>
    </div>

    <section class="support-grid">
      ${services.length > 0 ? services.map(service => {
        const style = getCategoryStyle(service.category);
        return `
          <article class="support-card">
            <div class="support-card-top">
              <span class="support-pill" style="background: ${style.bg}; border-color: ${style.border}; color: ${style.text};">
                ${escapeHtml(service.category || 'Support')}
              </span>
            </div>
            <h3 class="support-card-title">${escapeHtml(service.name)}</h3>
            <p class="support-card-desc">${escapeHtml(service.description || '')}</p>
            <div class="support-meta-list">
              ${service.schedule ? `
                <div class="support-meta-item">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
                  <span>${escapeHtml(service.schedule)}</span>
                </div>` : ''}
              ${service.location ? `
                <div class="support-meta-item">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>
                  <span>${escapeHtml(service.location)}</span>
                </div>` : ''}
              ${service.contact ? `
                <div class="support-meta-item">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path><polyline points="22,6 12,13 2,6"></polyline></svg>
                  <span>${escapeHtml(service.contact)}</span>
                </div>` : ''}
            </div>
            <div class="support-card-footer">
              <button type="button" class="btn btn-primary btn-sm" data-action="book-service" data-service-id="${escapeHtml(service.id)}">
                ${t('requestConsultation')}
              </button>
            </div>
          </article>
        `;
      }).join('') : `
        <div class="support-empty">
          <svg class="support-empty-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"></path><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>
          <p>${t('activeSupportServices')}: 0</p>
        </div>
      `}
    </section>
  `;
}

function renderProgramsTab(programs) {
  return `
    <section class="support-grid">
      ${programs.length > 0 ? programs.map(program => {
        const formatStyle = getFormatStyle(program.format);
        return `
          <article class="support-card">
            <div class="support-card-top">
              <span class="support-pill" style="background: rgba(99, 102, 241, 0.14); border-color: rgba(99, 102, 241, 0.32); color: #818CF8;">
                ${escapeHtml(program.competencyArea || 'Competency')}
              </span>
              ${program.format ? `
                <span class="support-pill" style="background: ${formatStyle.bg}; border-color: ${formatStyle.border}; color: ${formatStyle.text};">
                  ${escapeHtml(program.format)}
                </span>` : ''}
            </div>
            <h3 class="support-card-title">${escapeHtml(program.title)}</h3>
            <p class="support-card-desc">${escapeHtml(program.description || '')}</p>
            ${program.schedule ? `
              <div class="support-meta-list">
                <div class="support-meta-item">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
                  <span>${escapeHtml(program.schedule)}</span>
                </div>
              </div>` : ''}
          </article>
        `;
      }).join('') : `
        <div class="support-empty">
          <svg class="support-empty-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M22 10v6M2 10l10-5 10 5-10 5z"></path><path d="M6 12v5c3 3 9 3 12 0v-5"></path></svg>
          <p>${t('noProgramsYet')}</p>
        </div>
      `}
    </section>
  `;
}

function renderBookingsTab(bookings, serviceMap) {
  return `
    <section class="support-grid">
      ${bookings.length > 0 ? bookings.map(booking => {
        const service = serviceMap.get(booking.resourceId);
        const status = STATUS_META[booking.status] || STATUS_META.pending_admin;
        return `
          <article class="support-card">
            <div class="support-card-top">
              <span class="support-pill" style="background: ${status.bg}; border-color: ${status.border}; color: ${status.text};">
                ${t(status.key)}
              </span>
              ${booking.verifiedNim ? `
                <span class="support-pill" style="background: var(--color-bg); border-color: var(--color-border); color: var(--color-ink-muted);">
                  NIM ${escapeHtml(booking.verifiedNim)}
                </span>` : ''}
            </div>
            <h3 class="support-card-title">${escapeHtml(service?.name || booking.serviceName || t('tabServices'))}</h3>
            <p class="support-card-desc">${escapeHtml(booking.topic || '-')}</p>
            <div class="support-meta-list">
              <div class="support-meta-item">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
                <span>${formatDateDisplay(booking.preferredDate)}${booking.preferredTime ? ` · ${escapeHtml(booking.preferredTime)}` : ''}</span>
              </div>
            </div>
            ${booking.confirmedSchedule ? `
              <div class="booking-note-box">
                <span class="booking-note-label">${t('confirmedScheduleLabel')}</span>
                <span>${escapeHtml(booking.confirmedSchedule)}</span>
              </div>` : ''}
            ${booking.counselorNote ? `
              <div class="booking-note-box">
                <span class="booking-note-label">${t('counselorNoteLabel')}</span>
                <span>${escapeHtml(booking.counselorNote)}</span>
              </div>` : ''}
          </article>
        `;
      }).join('') : `
        <div class="support-empty">
          <svg class="support-empty-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
          <p>${t('noBookingsYet')}</p>
          <button type="button" class="btn btn-primary" data-action="new-booking">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
            ${t('newBooking')}
          </button>
        </div>
      `}
    </section>
  `;
}

function bindEvents(container, studentId, user, services) {
  container.querySelectorAll('[data-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      const nextTab = btn.dataset.tab;
      if (nextTab && nextTab !== activeTab) {
        activeTab = nextTab;
        render(container);
      }
    });
  });

  const catSelect = container.querySelector('[data-filter="category"]');
  if (catSelect) {
    catSelect.addEventListener('change', e => {
      selectedCategory = e.target.value;
      render(container);
    });
  }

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

  container.querySelectorAll('[data-action="new-booking"]').forEach(btn => {
    btn.addEventListener('click', () => openBookingModal(null, studentId, user, services, container));
  });

  container.querySelectorAll('[data-action="book-service"]').forEach(btn => {
    btn.addEventListener('click', () => openBookingModal(btn.dataset.serviceId, studentId, user, services, container));
  });
}

function openBookingModal(preselectedServiceId, studentId, user, services, container) {
  const defaultDate = new Date(Date.now() + 86400000).toISOString().split('T')[0];

  const modalHtml = `
    <form id="booking-form">
      <div class="form-group">
        <label for="booking-service" class="form-label">${t('bookingServiceLabel')} *</label>
        <select id="booking-service" name="resourceId" class="form-input" required>
          ${services.map(s => `<option value="${escapeHtml(s.id)}" ${s.id === preselectedServiceId ? 'selected' : ''}>${escapeHtml(s.name)}</option>`).join('')}
        </select>
      </div>

      <div class="form-group">
        <label for="booking-nim" class="form-label">${t('bookingNimLabel')} *</label>
        <input type="text" id="booking-nim" name="verifiedNim" class="form-input" required placeholder="${escapeHtml(studentId)}" value="${escapeHtml(studentId)}">
        <small class="form-hint">${t('bookingNimHint')} (${escapeHtml(studentId)})</small>
      </div>

      <div class="form-row">
        <div class="form-group">
          <label for="booking-date" class="form-label">${t('bookingDateLabel')} *</label>
          <input type="date" id="booking-date" name="preferredDate" class="form-input" required value="${defaultDate}">
        </div>
        <div class="form-group">
          <label for="booking-time" class="form-label">${t('bookingTimeLabel')} *</label>
          <input type="time" id="booking-time" name="preferredTime" class="form-input" required value="10:00">
        </div>
      </div>

      <div class="form-group">
        <label for="booking-topic" class="form-label">${t('bookingTopicLabel')} *</label>
        <textarea id="booking-topic" name="topic" class="form-input" required maxlength="300" placeholder="${t('bookingTopicLabel')}"></textarea>
      </div>
    </form>
  `;

  showModal({
    title: t('requestConsultation'),
    body: modalHtml,
    size: 'md',
    actions: [
      { label: t('cancel'), action: 'cancel', variant: 'secondary' },
      { label: t('bookingSubmit'), action: 'submit', variant: 'primary' }
    ],
    onAction: async (action) => {
      if (action === 'cancel') return true;
      if (action !== 'submit') return false;

      const form = document.querySelector('.modal-overlay .modal #booking-form');
      if (!form) return false;

      const formData = new FormData(form);
      const resourceId = (formData.get('resourceId') || '').toString().trim();
      const verifiedNim = (formData.get('verifiedNim') || '').toString().trim();
      const preferredDate = (formData.get('preferredDate') || '').toString().trim();
      const preferredTime = (formData.get('preferredTime') || '').toString().trim();
      const topic = (formData.get('topic') || '').toString().trim();

      const validNim = verifiedNim === String(studentId) || /^\d{8,}$/.test(verifiedNim);
      if (!validNim) {
        showToast('error', t('error'), t('bookingNimInvalid'));
        return false;
      }

      if (!resourceId || !preferredDate || !preferredTime || !topic) {
        showToast('error', t('error'), t('required'));
        return false;
      }

      const now = new Date().toISOString();
      bookingRepo.create({
        studentId,
        studentName: user.name || 'Demo Student',
        verifiedNim,
        resourceId,
        counselorId: null,
        preferredDate,
        preferredTime,
        topic,
        status: 'pending_admin',
        counselorNote: '',
        confirmedSchedule: null,
        createdAt: now,
        updatedAt: now
      });

      showToast('success', t('success'), t('bookingCreated'));
      activeTab = 'bookings';
      await render(container);
      return true;
    }
  });
}
