/**
 * SWBCS Dashboard View
 * Clean rebuild with dash- prefixed classes
 * Gauge, stat cards, bar chart, deadline list, collision banner, top recommendation, quick-add task
 */

import { t } from '../i18n.js';
import { navigate } from '../router.js';
import { getSession } from '../storage.js';
import { taskRepo, courseRepo, availabilityRepo, settingsRepo, workloadReportRepo, goalRepo, bookingRepo, advisorRecRepo } from '../store.js';
import { analyzeWorkload } from '../services/WorkloadAnalyzer.js';
import { getRecommendations, getGeneralRecommendation } from '../services/RecommendationEngine.js';
import { addDays, startOfDay, endOfDay, formatDate, formatTime, isOverdue, isDueSoon } from '../utils/date.js';
import { renderBarChart, riskLabel, riskMeterSvg } from '../charts.js';
import { showToast, showModal, confirmDialog } from '../ui.js';

let refreshInterval = null;

// Helper: format hours with locale (integer without decimals, otherwise one decimal, locale comma)
function formatHours(n, locale = (t('navTasks') === 'Tasks' ? 'en-US' : 'id-ID')) {
  const num = Number(n);
  if (!Number.isFinite(num)) return '0';
  if (Number.isInteger(num)) return new Intl.NumberFormat(locale).format(num);
  return new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(num);
}

export async function render(container, route) {
  console.log('[Dashboard] render start');
  const session = getSession();
  const studentId = session?.user?.studentId;

  if (!studentId) {
    navigate('/login');
    return;
  }

  // Load data
  const tasks = taskRepo.getByStudent(studentId);
  const courses = courseRepo.getByStudent(studentId);
  const availability = availabilityRepo.getByStudent(studentId);
  const settings = settingsRepo.getAll();

  // Check if user has no data (no courses and no tasks)
  const hasNoData = courses.length === 0 && tasks.length === 0;
  if (hasNoData) {
    container.innerHTML = `
      <div class="dash-container">
        <div class="empty-state card" style="text-align: center; max-width: 480px; margin: var(--space-8) auto;">
          <div class="empty-state-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="64" height="64" style="opacity: 0.5;">
              <path d="M9 11l3 3L22 4"></path>
              <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"></path>
            </svg>
          </div>
          <h2 class="empty-state-title" style="margin-top: var(--space-4); font-size: var(--text-xl);">${t('noData')}</h2>
          <p class="empty-state-message" style="margin-top: var(--space-2); color: var(--color-ink-muted);">${t('noDataDesc')}</p>
          <div class="empty-state-actions" style="display: flex; gap: var(--space-3); justify-content: center; margin-top: var(--space-6); flex-wrap: wrap;">
            <button type="button" class="btn btn-primary" id="load-sample-btn" data-action="load-sample">
              <svg class="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                <polyline points="17 8 12 3 7 8"></polyline>
                <line x1="12" y1="3" x2="12" y2="15"></line>
              </svg>
              ${t('loadSampleData')}
            </button>
            <button type="button" class="btn btn-secondary" id="add-first-task-btn" data-action="add-first-task">
              ${t('addFirstTask')}
            </button>
          </div>
        </div>
      </div>
    `;

    // Add event listeners for empty state
    container.querySelector('#load-sample-btn')?.addEventListener('click', async () => {
      const { loadSampleData } = await import('../services/SeedData.js');
      try {
        await loadSampleData(studentId);
        showToast('success', t('success'), t('sampleDataLoaded'));
        window.location.reload();
      } catch (error) {
        showToast('error', t('error'), t('sampleDataError'));
      }
    });

    container.querySelector('#add-first-task-btn')?.addEventListener('click', () => {
      navigate('/tasks?new=1');
    });

    return;
  }

  // Analyze workload
  const now = new Date();
  const windowDays = settings.analysisWindowDays || 7;
  const analysis = analyzeWorkload({ tasks, availability, now, windowDays });

  // Get recommendations - use general recommendation for dashboard
  const generalRec = getGeneralRecommendation(analysis.riskLevel || 'LOW', analysis);
  const topRecommendation = generalRec;

  // Get upcoming tasks (next 7 days, not completed) - max 5 for display
  const upcomingTasks = tasks
    .filter(t => t.status !== 'Completed')
    .filter(t => {
      const due = new Date(t.dueDate);
      const future = addDays(startOfDay(now), 7);
      return due >= startOfDay(now) && due <= future;
    })
    .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate))
    .slice(0, 5);

  // Get all overdue tasks (for stat count)
  const allOverdueTasks = tasks
    .filter(t => t.status !== 'Completed' && isOverdue(t.dueDate))
    .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));
  // Get overdue tasks for display (limit to 5 for Row A card)
  const overdueTasksDisplay = allOverdueTasks.slice(0, 5);

  const riskLevel = analysis.riskLevel || 'LOW';
  const riskLevelLower = riskLevel.toLowerCase();
  const workloadRatio = analysis.workloadRatio !== null ? Math.round(analysis.workloadRatio) : null;
  const ratioDisplay = workloadRatio !== null ? `${workloadRatio}%` : t('infinite');

  // Build collision banner - parse structured reasons
  let collisionBannerHtml = '';
  if (analysis.collisionCount > 0) {
    const collisionReason = analysis.reasons?.find(r => r.startsWith('collision:'));
    let collisionDetail = '';
    if (collisionReason) {
      // Parse: collision:count:windowHours:taskNames
      const parts = collisionReason.split(':');
      if (parts.length >= 4) {
        const count = parts[1];
        const windowHours = parts[2];
        const tasks = parts.slice(3).join(':');
        collisionDetail = t('collisionBannerDesc', { count, hours: windowHours, tasks });
      } else {
        const windowHours = settings.thresholds?.collisionWindowHours || 48;
        collisionDetail = t('collisionBannerDesc', { count: analysis.collisionCount, hours: windowHours, tasks: '' });
      }
    } else {
      const windowHours = settings.thresholds?.collisionWindowHours || 48;
      collisionDetail = t('collisionBannerDesc', { count: analysis.collisionCount, hours: windowHours, tasks: '' });
    }

    collisionBannerHtml = `
      <div class="dash-collision-banner ${riskLevelLower === 'high' ? 'high' : ''}" role="alert" aria-live="assertive" data-collision-banner>
        <svg class="dash-collision-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="28" height="28" aria-hidden="true">
          <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon>
        </svg>
        <div class="dash-collision-content">
          <strong class="dash-collision-title">${t('collisionBannerTitle', { count: analysis.collisionCount })}</strong>
          <p class="dash-collision-desc">${collisionDetail}</p>
        </div>
        <div class="dash-collision-actions">
          <button type="button" class="btn btn-sm dash-collision-action" data-action="view-analysis">${t('viewAnalysis')}</button>
          <button type="button" class="btn btn-ghost btn-sm dash-collision-dismiss" data-action="dismiss-collision" aria-label="${t('dismiss')}">&times;</button>
        </div>
      </div>
    `;
  }

  // Helper to format relative date label
  function getRelativeLabel(dueDate) {
    const due = startOfDay(new Date(dueDate));
    const today = startOfDay(now);
    const diffDays = Math.round((due - today) / (1000 * 60 * 60 * 24));
    if (diffDays === 0) return t('today');
    if (diffDays === 1) return t('tomorrow');
    if (diffDays === -1) return t('yesterday');
    if (diffDays > 1 && diffDays <= 7) return t('inDays', { days: diffDays });
    return '';
  }

  // Build deadline rows (upcoming) - max 5, no scrollbar
  const deadlineRows = upcomingTasks.map(task => {
    const course = courses.find(c => c.id === task.courseId);
    const dueDate = new Date(task.dueDate);
    const isOverdueTask = isOverdue(task.dueDate);
    const isDue = isDueSoon(task.dueDate);
    const day = dueDate.getDate();
    const month = dueDate.toLocaleDateString(t('locale') || 'id-ID', { month: 'short' });
    const remainingHours = Math.max(task.estimatedHours - task.actualHours, 0);
    const relativeLabel = getRelativeLabel(task.dueDate);
    const priorityColors = { high: 'var(--color-high)', medium: 'var(--color-moderate)', low: 'var(--color-low)' };
    const accentColor = priorityColors[task.priority] || 'var(--color-accent)';

    return `
      <a href="#/tasks?task=${task.id}" class="dash-deadline-row" data-task-id="${task.id}" style="--accent-color: ${accentColor}">
        <div class="dash-deadline-badge">
          <span class="dash-deadline-day">${day}</span>
          <span class="dash-deadline-month">${month}</span>
        </div>
        <div class="dash-deadline-main">
          <span class="dash-deadline-title">${task.title}</span>
          <span class="dash-deadline-course">${course?.courseName || t('unknownCourse')}</span>
        </div>
        <div class="dash-deadline-meta">
          <span class="dash-deadline-hours">${remainingHours}h</span>
          ${relativeLabel ? `<span class="dash-deadline-relative">${relativeLabel}</span>` : ''}
        </div>
      </a>
    `;
  }).join('');

  // Build overdue rows (for Row A card) - max 5, neutral bg with 4px high-color left border
  const overdueRows = overdueTasksDisplay.map(task => {
    const course = courses.find(c => c.id === task.courseId);
    const dueDate = new Date(task.dueDate);
    const formattedDate = dueDate.toLocaleDateString(t('locale') || 'id-ID', { day: 'numeric', month: 'short', year: 'numeric' });

    return `
      <li class="dash-overdue-row-simple">
        <span class="dash-overdue-row-title">${task.title}</span>
        <span class="dash-overdue-row-course" style="--course-color: ${course?.color || '#3B82F6'}">${course?.courseCode || ''}</span>
        <span class="dash-overdue-row-date">${t('wasDueShort', { date: formattedDate })}</span>
      </li>
    `;
  }).join('');

  // Build recommendation action bullets (2-3 DIFFERENT action bullets from RecommendationEngine)
  // Use the general recommendation's description to generate distinct steps
  let recActionBullets = '';
  if (topRecommendation) {
    // Get distinct action bullets from the general recommendation description
    const desc = topRecommendation.description || '';
    // Split by common separators and take first 3 meaningful parts
    const steps = desc
      .split(/[.;]|,\s+(?=[a-zA-Z])/)
      .map(s => s.trim())
      .filter(s => s.length > 12)
      .map(s => s.charAt(0).toUpperCase() + s.slice(1))
      .slice(0, 3);

    if (steps.length > 0) {
      recActionBullets = `
        <div class="dash-rec-bullets" role="list">
          ${steps.map(step => `
            <div class="dash-rec-bullet" role="listitem">
              <svg class="dash-rec-bullet-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>
              <span>${step}${step.endsWith('.') ? '' : '.'}</span>
            </div>
          `).join('')}
        </div>
      `;
    }
  }

  container.innerHTML = `
    <div class="dash-container">
      ${collisionBannerHtml}

      <!-- PAGE HEADER: Greeting + Date + Add Task Button -->
      <header class="dash-page-header dash-reveal" role="banner">
        <div class="dash-page-header-content">
          <div class="dash-page-header-greeting">
            <span class="dash-greeting" data-i18n="hello">${t('hello')}</span>,
            <span class="dash-user-name" data-user-name></span>
          </div>
          <time class="dash-page-date" datetime="${formatDate(now)}" aria-live="polite"></time>
        </div>
        <button type="button" class="btn btn-primary dash-page-add-btn" data-action="scroll-to-quick-add" aria-label="${t('quickAddTask')}">
          <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
          <span data-i18n="quickAddTask">${t('quickAddTask')}</span>
        </button>
      </header>

      <!-- HERO: Risk Meter + Stats (2x2 grid) -->
      <section class="dash-hero dash-reveal" aria-labelledby="risk-title">
        <article class="card dash-risk" aria-labelledby="risk-title">
          <h2 id="risk-title" class="dash-card-title">${t('currentRiskLevel')}</h2>
          <div class="dash-risk-meter" role="img" aria-label="${t('workloadGaugeLabel', { level: riskLabel(riskLevel), ratio: ratioDisplay })}">
            <!-- Risk meter rendered by JS -->
          </div>
          <p class="dash-risk-meta">${t('gaugeDetails', { taskHours: formatHours(analysis.totalTaskHours), availableHours: formatHours(analysis.availableHours) })}</p>
        </article>
        <div class="dash-stats" role="list" aria-label="${t('statistics')}">
          <article class="dash-stat" role="listitem">
            <div class="dash-stat-icon ${allOverdueTasks.length > 0 ? 'high' : ''}" aria-hidden="true">
              <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20"><path d="M9 11l3 3L22 4"></path><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"></path></svg>
            </div>
            <div class="dash-stat-content">
              <span class="dash-stat-value" data-count-up="${tasks.filter(t => t.status !== 'Completed').length}">0</span>
              <span class="dash-stat-label">${t('activeTasks')}</span>
            </div>
          </article>
          <article class="dash-stat" role="listitem">
            <div class="dash-stat-icon" aria-hidden="true">
              <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
            </div>
            <div class="dash-stat-content">
              <span class="dash-stat-value" data-count-up="${analysis.totalTaskHours}">0</span>
              <span class="dash-stat-label">${t('totalTaskHours')}</span>
            </div>
          </article>
          <article class="dash-stat" role="listitem">
            <div class="dash-stat-icon" aria-hidden="true">
              <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
            </div>
            <div class="dash-stat-content">
              <span class="dash-stat-value">${formatHours(analysis.availableHours)}</span>
              <span class="dash-stat-label">${t('availableHours')}</span>
            </div>
          </article>
          <article class="dash-stat ${allOverdueTasks.length > 0 ? 'high' : ''}" role="listitem">
            <div class="dash-stat-icon ${allOverdueTasks.length > 0 ? 'high' : ''}" aria-hidden="true">
              <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>
            </div>
            <div class="dash-stat-content">
              <span class="dash-stat-value" data-count-up="${allOverdueTasks.length}">0</span>
              <span class="dash-stat-label">${t('overdueTasks')}</span>
            </div>
          </article>
        </div>
      </section>

      <!-- SWBCS OVERVIEW STRIP -->
      ${(() => {
        const activeFunds = tasks.filter(item => item.status !== 'Completed').reduce((sum, item) => sum + (Number(item.fundsNeeded) || 0), 0);
        const fundsText = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(activeFunds);

        const allGoals = (typeof goalRepo.getByStudent === 'function' ? goalRepo.getByStudent(studentId) : []).length > 0
          ? goalRepo.getByStudent(studentId) : goalRepo.getAll();
        const avgGoalProg = allGoals.length > 0
          ? Math.round(allGoals.reduce((s, g) => s + Number(g.currentProgress ?? g.progress ?? 0), 0) / allGoals.length)
          : 0;

        const allBookings = (typeof bookingRepo.getByStudent === 'function' ? bookingRepo.getByStudent(studentId) : []).length > 0
          ? bookingRepo.getByStudent(studentId) : bookingRepo.getAll();
        const activeBookings = allBookings.filter(b => b.status !== 'completed').length;

        const allAdvRecs = (typeof advisorRecRepo.getByStudent === 'function' ? advisorRecRepo.getByStudent(studentId) : []).length > 0
          ? advisorRecRepo.getByStudent(studentId) : advisorRecRepo.getAll();
        const unreadAdvRecs = allAdvRecs.filter(r => r.isRead !== true && !['acknowledged', 'read', 'completed'].includes(r.status)).length;

        return `
          <section class="dash-swbcs-strip dash-reveal" aria-label="SWBCS Overview">
            <a href="#/tasks" class="dash-swbcs-card">
              <span class="dash-swbcs-icon" style="background: rgba(16, 185, 129, 0.14); color: #34D399;">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18"><path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"></path><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"></path><path d="M18 12a2 2 0 0 0 0 4h4v-4Z"></path></svg>
              </span>
              <div class="dash-swbcs-info">
                <span class="dash-swbcs-label">${t('totalActiveFunds')}</span>
                <span class="dash-swbcs-value">${fundsText}</span>
              </div>
            </a>

            <a href="#/goals" class="dash-swbcs-card">
              <span class="dash-swbcs-icon" style="background: rgba(99, 102, 241, 0.14); color: #818CF8;">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18"><circle cx="12" cy="12" r="10"></circle><circle cx="12" cy="12" r="4"></circle></svg>
              </span>
              <div class="dash-swbcs-info">
                <span class="dash-swbcs-label">${t('navGoals')}</span>
                <span class="dash-swbcs-value">${allGoals.length} <small>(${avgGoalProg}%)</small></span>
              </div>
            </a>

            <a href="#/support" class="dash-swbcs-card">
              <span class="dash-swbcs-icon" style="background: rgba(14, 165, 233, 0.14); color: #38BDF8;">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18"><rect x="3" y="4" width="18" height="18" rx="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
              </span>
              <div class="dash-swbcs-info">
                <span class="dash-swbcs-label">${t('tabMyBookings')}</span>
                <span class="dash-swbcs-value">${activeBookings} <small>/ ${allBookings.length}</small></span>
              </div>
            </a>

            <a href="#/advisor-connect" class="dash-swbcs-card ${unreadAdvRecs > 0 ? 'has-alert' : ''}">
              <span class="dash-swbcs-icon" style="background: rgba(245, 158, 11, 0.14); color: #FBBF24;">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path></svg>
              </span>
              <div class="dash-swbcs-info">
                <span class="dash-swbcs-label">${t('advisorRecSectionTitle')}</span>
                <span class="dash-swbcs-value">${allAdvRecs.length}${unreadAdvRecs > 0 ? ` <span class="dash-swbcs-badge">${unreadAdvRecs} ${t('unreadBadge')}</span>` : ''}</span>
              </div>
            </a>
          </section>
        `;
      })()}

      <!-- CHART -->
      <section class="dash-chart-card dash-reveal" aria-labelledby="chart-title">
        <header class="dash-chart-header">
          <h3 id="chart-title" class="dash-chart-title">${t('workloadChart')}</h3>
          <div class="dash-chart-actions">
            <select class="dash-form-select" id="chart-window" aria-label="${t('analysisWindow')}">
              <option value="7" ${windowDays === 7 ? 'selected' : ''}>${t('window7Days')}</option>
              <option value="14" ${windowDays === 14 ? 'selected' : ''}>${t('window14Days')}</option>
            </select>
          </div>
        </header>
        <div class="dash-chart-body">
          <div class="dash-chart-wrapper">
            <div id="workload-chart" class="dash-chart-container" role="img" aria-label="${t('workloadChartAria')}"></div>
          </div>
        </div>
      </section>

      <!-- ROW A: Deadline Mendatang | Tugas Terlewat (two equal cards) -->
      <section class="dash-row-a dash-reveal" aria-label="${t('deadlineMendatang')} & ${t('tugasTerlewat')}">
        <!-- Deadline Mendatang Card -->
        <article class="card dash-deadlines" aria-labelledby="deadlines-title">
          <header class="dash-deadlines-header">
            <h3 id="deadlines-title" class="dash-deadlines-title">${t('deadlineMendatang')}</h3>
            <a href="#/tasks" class="dash-deadlines-link" data-nav="/tasks">${t('viewAllDeadlines')}</a>
          </header>
          <div class="dash-deadlines-body">
            ${upcomingTasks.length > 0 ? `
              <ul class="dash-deadline-list" role="list">
                ${deadlineRows}
              </ul>
              <p class="dash-deadline-hint">${t('deadline5Items')}</p>
            ` : `
              <p class="dash-deadline-empty">${t('noDeadlinesYet')}</p>
            `}
          </div>
        </article>

        <!-- Tugas Terlewat Card -->
        <article class="card dash-overdue-card" aria-labelledby="overdue-title">
          <header class="dash-overdue-header">
            <span class="dash-overdue-badge">${t('overdue')}</span>
            <h3 id="overdue-title" class="dash-overdue-title">${t('tugasTerlewat')}</h3>
          </header>
          <div class="dash-overdue-body">
            ${overdueTasksDisplay.length > 0 ? `
              <ul class="dash-overdue-list-simple" role="list">
                ${overdueRows}
              </ul>
              <p class="dash-deadline-hint">${t('deadline5Items')}</p>
            ` : `
              <p class="dash-overdue-empty">${t('noOverdueTasksList')}</p>
            `}
          </div>
        </article>
      </section>

      <!-- ROW B: Recommendation Card (full width, horizontal) -->
      <section class="dash-row-b dash-reveal">
        <article class="card dash-rec ${topRecommendation?.riskLevel === 'HIGH' ? 'high' : ''}" aria-labelledby="rec-title">
          <header class="dash-rec-header">
            <h3 id="rec-title" class="dash-rec-title">${t('recommendationTitle')}</h3>
          </header>
          <div class="dash-rec-body">
            ${topRecommendation ? `
              <div class="dash-rec-content-horizontal">
                <div class="dash-rec-icon" aria-hidden="true">
                  <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="24" height="24"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2z"></path><path d="M12 6v6l4 2"></path></svg>
                </div>
                <div class="dash-rec-text">
                  <h4 class="dash-rec-item-title">${topRecommendation.title}</h4>
                  <p class="dash-rec-desc">${topRecommendation.description}</p>
                  ${recActionBullets}
                </div>
                <div class="dash-rec-footer">
                  <a href="#/recommendations" class="btn btn-primary btn-sm">${t('viewStudyPlan')}</a>
                </div>
              </div>
            ` : `
              <p class="dash-rec-empty">${t('noRecommendations')}</p>
            `}
          </div>
        </article>
      </section>

      <!-- ROW C: Quick Add Form (full width, flex row) -->
      <section class="dash-row-c dash-reveal" aria-labelledby="quick-add-title">
        <article class="card dash-quick">
          <header class="dash-quick-header">
            <h3 id="quick-add-title" class="dash-quick-title">${t('quickAddFormTitle')}</h3>
          </header>
          <form class="dash-quick-form" id="quick-add-form">
            <div class="dash-form-group">
              <label for="quick-title" class="dash-form-label">${t('taskTitle')}</label>
              <input type="text" id="quick-title" name="title" class="dash-form-input" placeholder="${t('taskTitlePlaceholder')}" required aria-required="true">
            </div>
            <div class="dash-form-group">
              <label for="quick-course" class="dash-form-label">${t('course')}</label>
              <select id="quick-course" name="courseId" class="dash-form-select" required aria-required="true">
                <option value="">${t('selectCourse')}</option>
                ${courses.map(c => `<option value="${c.id}">${c.courseName}</option>`).join('')}
              </select>
            </div>
            <div class="dash-form-group">
              <label for="quick-hours" class="dash-form-label">${t('estimatedHours')}</label>
              <input type="number" id="quick-hours" name="estimatedHours" class="dash-form-input" min="0.5" max="50" step="0.5" value="2" required aria-required="true">
            </div>
            <div class="dash-form-group">
              <label for="quick-due" class="dash-form-label">${t('dueDate')}</label>
              <input type="date" id="quick-due" name="dueDate" class="dash-form-input" min="${formatDate(startOfDay(now))}" required aria-required="true">
            </div>
            <div class="dash-form-group">
              <label for="quick-priority" class="dash-form-label">${t('priority')}</label>
              <select id="quick-priority" name="priority" class="dash-form-select">
                <option value="low">${t('priorityLow')}</option>
                <option value="medium" selected>${t('priorityMedium')}</option>
                <option value="high">${t('priorityHigh')}</option>
              </select>
            </div>
            <button type="submit" class="btn btn-primary dash-form-submit">${t('addTask')}</button>
          </form>
        </article>
      </section>
    </div>
  `;

  // Populate page header: greeting + date
  if (session?.user) {
    const firstName = session.user.name.split(' ')[0];
    const greetingEl = container.querySelector('.dash-user-name');
    if (greetingEl) greetingEl.textContent = firstName;

    const dateEl = container.querySelector('.dash-page-date');
    if (dateEl) {
      dateEl.textContent = now.toLocaleDateString(t('navTasks') === 'Tasks' ? 'en-US' : 'id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
      dateEl.setAttribute('datetime', formatDate(now));
    }
  }

  // Scroll to quick-add form
  const addBtn = container.querySelector('[data-action="scroll-to-quick-add"]');
  const quickAddForm = container.querySelector('#quick-add-form');
  if (addBtn && quickAddForm) {
    addBtn.addEventListener('click', () => {
      quickAddForm.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const titleInput = quickAddForm.querySelector('#quick-title');
      if (titleInput) titleInput.focus();
    });
  }

  // Render risk meter using riskMeterSvg (semicircle with ticks at 75% and 100%)
  const riskMeterContainer = container.querySelector('.dash-risk-meter');
  if (riskMeterContainer) {
    const ratio = analysis.workloadRatio !== null ? analysis.workloadRatio : 0;
    riskMeterContainer.innerHTML = riskMeterSvg({
      ratio,
      level: riskLevel,
      label: riskLabel(riskLevel)
    });
  }

  // Render bar chart
  renderBarChart('workload-chart', {
    tasks: tasks.filter(t => t.status !== 'Completed'),
    availability,
    windowDays,
    now
  });

  // Animate count-up
  animateCountUp();

  // Add event listeners
  addEventListeners(container, studentId, tasks, courses, availability, settings);
  console.log('[Dashboard] render done');
}

function animateCountUp() {
  const elements = document.querySelectorAll('[data-count-up]');
  elements.forEach(el => {
    const target = parseInt(el.dataset.countUp);
    const duration = 800;
    const start = 0;
    const startTime = performance.now();

    function update(currentTime) {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = Math.round(start + (target - start) * eased);
      el.textContent = current;

      if (progress < 1) {
        requestAnimationFrame(update);
      }
    }

    requestAnimationFrame(update);
  });
}

function addEventListeners(container, studentId, tasks, courses, availability, settings) {
  // Chart window selector
  const chartWindow = container.querySelector('#chart-window');
  if (chartWindow) {
    chartWindow.addEventListener('change', async (e) => {
      const newWindowDays = parseInt(e.target.value, 10);
      settingsRepo.update({ analysisWindowDays: newWindowDays });

      const scrollY = window.scrollY;
      await render(container);
      window.scrollTo(0, scrollY);
      requestAnimationFrame(() => window.scrollTo(0, scrollY));

      showToast('info', t('info'), t('windowChanged'));
    });
  }

  // View analysis button
  container.querySelectorAll('[data-action="view-analysis"]').forEach(btn => {
    btn.addEventListener('click', () => navigate('/analysis'));
  });

  // Dismiss collision banner
  container.querySelectorAll('[data-action="dismiss-collision"]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const banner = e.currentTarget.closest('[data-collision-banner]');
      if (banner) {
        banner.style.animation = 'slide-up 200ms ease-in forwards';
        setTimeout(() => banner.remove(), 200);
      }
    });
  });

  // Quick add form
  const quickAddForm = container.querySelector('#quick-add-form');
  if (quickAddForm) {
    quickAddForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const formData = new FormData(quickAddForm);
      const taskData = {
        studentId,
        courseId: formData.get('courseId'),
        title: formData.get('title'),
        description: '',
        dueDate: new Date(formData.get('dueDate') + 'T23:59:59').toISOString(),
        estimatedHours: parseFloat(formData.get('estimatedHours')),
        actualHours: 0,
        priority: formData.get('priority'),
        status: 'Not Started'
      };

      try {
        taskRepo.create(taskData);
        showToast('success', t('success'), t('taskAdded'));
        quickAddForm.reset();
        // Refresh dashboard
        window.location.reload();
      } catch (error) {
        showToast('error', t('error'), t('taskAddError'));
      }
    });
  }

  // Recommendation actions
  container.querySelectorAll('[data-rec-action]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const action = e.currentTarget.dataset.recAction;
      const data = JSON.parse(e.currentTarget.dataset.recData || '{}');

      switch (action) {
        case 'view-tasks':
          navigate('/tasks');
          break;
        case 'view-availability':
          navigate('/availability');
          break;
        case 'view-analysis':
          navigate('/analysis');
          break;
        case 'view-calendar':
          navigate('/calendar');
          break;
      }
    });
  });

  // View tasks from overdue
  container.querySelectorAll('[data-action="view-tasks"]').forEach(btn => {
    btn.addEventListener('click', () => navigate('/tasks'));
  });

  // Deadline item click
  container.querySelectorAll('.dash-deadline-item[data-task-id]').forEach(item => {
    item.addEventListener('click', () => {
      const taskId = item.dataset.taskId;
      showTaskDetailModal(taskId);
    });
  });

  // View task button in deadline actions
  container.querySelectorAll('[data-action="view-task"]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const taskId = btn.dataset.taskId;
      showTaskDetailModal(taskId);
    });
  });
}

async function showTaskDetailModal(taskId) {
  const { taskRepo, courseRepo } = await import('../store.js');
  const task = taskRepo.getById(taskId);
  if (!task) return;

  const course = courseRepo.getById(task.courseId);

  const { showModal } = await import('../ui.js');

  showModal({
    title: task.title,
    size: 'md',
    body: `
      <div class="task-detail">
        <div class="detail-row">
          <span class="detail-label">${t('course')}:</span>
          <span class="detail-value" style="--course-color: ${course?.color || '#3B82F6'}">${course?.courseName || t('unknownCourse')}</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">${t('dueDate')}:</span>
          <span class="detail-value">${formatDate(new Date(task.dueDate))} ${formatTime(new Date(task.dueDate))}</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">${t('estimatedHours')}:</span>
          <span class="detail-value">${task.estimatedHours}h</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">${t('actualHours')}:</span>
          <span class="detail-value">${task.actualHours}h</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">${t('remainingHours')}:</span>
          <span class="detail-value">${Math.max(task.estimatedHours - task.actualHours, 0)}h</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">${t('priority')}:</span>
          <span class="detail-value">
            <span class="badge badge-${task.priority}">${t(`priority${task.priority.charAt(0).toUpperCase() + task.priority.slice(1)}`)}</span>
          </span>
        </div>
        <div class="detail-row">
          <span class="detail-label">${t('status')}:</span>
          <span class="detail-value">
            <span class="badge badge-${task.status.toLowerCase().replace(' ', '-')}">${t(`status${task.status.charAt(0).toUpperCase() + task.status.slice(1)}`)}</span>
          </span>
        </div>
        ${task.description ? `
          <div class="detail-row">
            <span class="detail-label">${t('description')}:</span>
            <span class="detail-value">${task.description}</span>
          </div>
        ` : ''}
      </div>
    `,
    actions: [
      { label: t('close'), action: 'close', variant: 'secondary' },
      { label: t('editTask'), action: 'edit', variant: 'primary', data: { taskId } }
    ],
    onAction: async (action, data) => {
      if (action === 'edit') {
        navigate(`/tasks?edit=${data.taskId}`);
      }
    }
  });
}

export async function init(container, route) {
  console.log('[Dashboard] init start');
  // Start auto-refresh for real-time updates
  if (refreshInterval) clearInterval(refreshInterval);
  refreshInterval = setInterval(() => {
    // Check if data changed and update if needed
    // For now, just reload every 30 seconds
  }, 30000);
  console.log('[Dashboard] init done');
}