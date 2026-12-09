/**
 * SWBCS Role Portal View
 * Temporary landing pages for Advisor, Counselor, Admin roles
 * Shows summary stats from repositories to verify cross-role data sync
 */

import { t } from '../i18n.js';
import { navigate } from '../router.js';
import { getCurrentUser, getCurrentRole, DEMO_PROFILES, ROLES, switchDemoRole } from '../auth.js';
import { initStore } from '../store.js';
import {
  shareRepo,
  advisorRecRepo,
  goalRepo,
  bookingRepo,
  supportResourceRepo,
  programRepo,
  contentRepo
} from '../store.js';

function getRoleConfig(path) {
  const roleMap = {
    '/advisor': {
      title: 'Portal Academic Advisor',
      role: ROLES.ADVISOR,
      label: DEMO_PROFILES[ROLES.ADVISOR].label,
      icon: `<svg class="icon icon--xl" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="64" height="64" aria-hidden="true"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>`
    },
    '/counselor': {
      title: 'Portal Counselor',
      role: ROLES.COUNSELOR,
      label: DEMO_PROFILES[ROLES.COUNSELOR].label,
      icon: `<svg class="icon icon--xl" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="64" height="64" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg>`
    },
    '/admin': {
      title: 'Portal Student Support Admin',
      role: ROLES.ADMIN,
      label: DEMO_PROFILES[ROLES.ADMIN].label,
      icon: `<svg class="icon icon--xl" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="64" height="64" aria-hidden="true"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"></rect><line x1="8" y1="21" x2="16" y2="21"></line><line x1="12" y1="17" x2="12" y2="21"></line></svg>`
    }
  };
  return roleMap[path] || roleMap['/advisor'];
}

function getStatsForRole(role) {
  switch (role) {
    case ROLES.ADVISOR: {
      const sharedStudents = shareRepo.getAll().filter(s => s.shareWorkload || s.shareGoals || s.shareCheckIn).length;
      const totalRecs = advisorRecRepo.getAll().length;
      const totalGoals = goalRepo.getAll().length;
      return [
        { label: t('studentsSharingData'), value: sharedStudents, icon: 'users' },
        { label: t('totalRecommendations'), value: totalRecs, icon: 'lightbulb' },
        { label: t('totalStudentGoals'), value: totalGoals, icon: 'target' }
      ];
    }
    case ROLES.COUNSELOR: {
      const allBookings = bookingRepo.getAll();
      const pending = allBookings.filter(b => b.status === 'pending_admin').length;
      const confirmed = allBookings.filter(b => b.status === 'confirmed').length;
      return [
        { label: t('totalBookings'), value: allBookings.length, icon: 'calendar' },
        { label: t('pendingConfirmation'), value: pending, icon: 'clock' },
        { label: t('confirmedBookings'), value: confirmed, icon: 'check-circle' }
      ];
    }
    case ROLES.ADMIN: {
      const totalBookings = bookingRepo.getAll().length;
      const activeResources = supportResourceRepo.getActive().length;
      const activePrograms = programRepo.getActive().length;
      const totalContents = contentRepo.getAll().length;
      return [
        { label: t('totalBookings'), value: totalBookings, icon: 'calendar' },
        { label: t('activeSupportServices'), value: activeResources, icon: 'building' },
        { label: t('competencyPrograms'), value: activePrograms, icon: 'graduation-cap' },
        { label: t('contentItems'), value: totalContents, icon: 'file-text' }
      ];
    }
    default:
      return [];
  }
}

function getStatIcon(iconName) {
  const icons = {
    users: `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="24" height="24" aria-hidden="true"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>`,
    lightbulb: `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="24" height="24" aria-hidden="true"><path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1.3.5 2.6 1.5 3.5.7.7 1.3 1.5 1.5 2.5"></path><path d="M9 18h6"></path><path d="M10 22h4"></path></svg>`,
    target: `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="24" height="24" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><circle cx="12" cy="12" r="6"></circle><circle cx="12" cy="12" r="2"></circle></svg>`,
    calendar: `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="24" height="24" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>`,
    clock: `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="24" height="24" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>`,
    'check-circle': `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="24" height="24" aria-hidden="true"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>`,
    building: `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="24" height="24" aria-hidden="true"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"></rect><line x1="8" y1="21" x2="16" y2="21"></line><line x1="12" y1="17" x2="12" y2="21"></line></svg>`,
    'graduation-cap': `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="24" height="24" aria-hidden="true"><path d="M21.42 10.922a1.123 1.123 0 0 0-1.617-1.71L12 9.19l-7.8 0.01a1.13 1.13 0 0 0-1.293 1.557l1.32 4.245a1.125 1.125 0 0 0 1.59.87l5.216-1.042 5.216 1.042a1.12 1.12 0 0 0 1.573-.922l1.31-4.21Z"></path><path d="M22 10v6"></path><path d="M6 10v6"></path></svg>`,
    'file-text': `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="24" height="24" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>`
  };
  return icons[iconName] || icons.users;
}

export async function render(container, route) {
  const config = getRoleConfig(route.path);
  const stats = getStatsForRole(config.role);

  container.innerHTML = `
    <div class="role-portal">
      <header class="role-portal-header">
        <div class="role-portal-icon" aria-hidden="true">${config.icon}</div>
        <h1 class="role-portal-title">${config.title}</h1>
        <p class="role-portal-role">${config.label}</p>
      </header>

      <section class="role-portal-stats" aria-labelledby="stats-heading">
        <h2 id="stats-heading" class="visually-hidden">${t('summaryStats')}</h2>
        <div class="stats-grid">
          ${stats.map(stat => `
            <article class="stat-card">
              <div class="stat-icon" aria-hidden="true">${getStatIcon(stat.icon)}</div>
              <div class="stat-content">
                <p class="stat-value">${stat.value}</p>
                <p class="stat-label">${stat.label}</p>
              </div>
            </article>
          `).join('')}
        </div>
      </section>

      <section class="role-portal-notice">
        <p>${t('portalUnderConstruction')}</p>
        <p>${t('portalFullVersionNextPhase')}</p>
      </section>

      <footer class="role-portal-footer">
        <button type="button" class="btn btn-secondary" id="back-to-student-btn">
          <svg class="icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <line x1="19" y1="12" x2="5" y2="12"></line>
            <polyline points="12 19 5 12 12 5"></polyline>
          </svg>
          ${t('backToStudentRole')}
        </button>
      </footer>
    </div>
  `;

  // Event listeners
  const backBtn = container.querySelector('#back-to-student-btn');
  if (backBtn) {
    backBtn.addEventListener('click', async () => {
      await switchDemoRole(ROLES.STUDENT);
      await initStore();
      navigate('/dashboard');
    });
  }
}

export async function init(container, route) {
  // Nothing to initialize for now
}