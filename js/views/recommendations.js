/**
 * SWBCS Recommendations View
 * General, per-task (latest start date, priority order), study plan
 */

import { t, getLanguage } from '../i18n.js';
import { navigate } from '../router.js';
import { getSession } from '../storage.js';
import { taskRepo, courseRepo, availabilityRepo, settingsRepo } from '../store.js';
import { analyzeWorkload } from '../services/WorkloadAnalyzer.js';
import { getAllRecommendations, formatStudyPlan, getDashboardSummary } from '../services/RecommendationEngine.js';
import { addDays, startOfDay, formatDate, formatHours, fmtHours, getDatesInRange, isSameDay } from '../utils/date.js';

function formatLocaleDate(dateInput, opts = { day: 'numeric', month: 'short', year: 'numeric' }) {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '';
  const locale = t('navTasks') === 'Tasks' ? 'en-US' : 'id-ID';
  return d.toLocaleDateString(locale, opts);
}
import { showToast } from '../ui.js';

// Module-level state for per-task filter and toggle
let taskRecFilter = 'all'; // 'all', 'urgent', 'soon', 'normal'
let taskRecShowAll = false;

export async function render(container, route) {
  const session = getSession();
  const studentId = session?.user?.studentId;
  
  if (!studentId) {
    navigate('/login');
    return;
  }

  const tasks = taskRepo.getByStudent(studentId);
  const courses = courseRepo.getByStudent(studentId);
  const availability = availabilityRepo.getByStudent(studentId);
  const settings = settingsRepo.getAll();
  const now = new Date();
  
  const windowDays = settings.analysisWindowDays || 7;

  // Use getAllRecommendations to get everything including per-task and study plan
  const allRecs = getAllRecommendations({
    tasks,
    availability,
    now,
    windowDays,
    courses
  });

  const analysis = allRecs.analysis;
  const dashboardSummary = getDashboardSummary(analysis);
  const generalRecs = allRecs.general ? [allRecs.general] : [];
  const perTaskRecs = allRecs.perTask || [];
  const studyPlan = allRecs.studyPlan || [];
  const prioritizedTasks = allRecs.prioritizedTasks || [];

  // Format study plan for display
  const formattedPlan = formatStudyPlan(studyPlan);

  // Get focus task (most urgent)
  const focusTask = prioritizedTasks[0] || null;

  // Calculate daily capacity for study plan grid
  const dailyCapacity = analysis.availableHours > 0 ? analysis.availableHours / windowDays : 0;

  // Calculate scheduled hours for unscheduled card
  const scheduledHours = formattedPlan.reduce((sum, day) => sum + day.totalHours, 0);
  const unscheduledHours = Math.max(0, analysis.totalTaskHours - scheduledHours);

  container.innerHTML = `
    <div class="recommendations-page">
      <!-- Header -->
      <header class="page-header">
        <div>
          <h1 class="page-title">${t('recommendations')}</h1>
          <p class="page-subtitle">${t('recommendationsSubtitle')}</p>
        </div>
        <div class="page-actions">
          <button class="btn btn-primary" data-action="refresh" style="height: 40px; min-height: 40px;">
            <svg class="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polyline points="23 4 23 10 17 10"></polyline><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path></svg>
            ${t('refresh')}
          </button>
        </div>
      </header>

      <!-- 4 Stat Cards -->
      <div class="rec-stats-grid">
        <div class="stat-card risk-${analysis.riskLevel.toLowerCase()}">
          <span class="stat-label">${t('currentRisk')}</span>
          <span class="stat-value risk-badge risk-${analysis.riskLevel.toLowerCase()}">${t(`risk${analysis.riskLevel}`)}</span>
        </div>
        <div class="stat-card">
          <span class="stat-label">${t('workloadRatio')}</span>
          <span class="stat-value">${analysis.workloadRatio !== null ? Math.round(analysis.workloadRatio) + '%' : t('infinite')}</span>
        </div>
        <div class="stat-card">
          <span class="stat-label">${t('availableHours')}</span>
          <span class="stat-value">${fmtHours(analysis.availableHours)}</span>
        </div>
        <div class="stat-card">
          <span class="stat-label">${t('totalTaskHours')}</span>
          <span class="stat-value">${fmtHours(analysis.totalTaskHours)}</span>
        </div>
      </div>

      <!-- Focus Priority Banner -->
      ${focusTask ? renderFocusBanner(focusTask, courses, dailyCapacity, tasks, analysis) : ''}

      <!-- General Recommendations -->
      <section class="card" aria-labelledby="general-recs-title">
        <header class="card-header">
          <h3 id="general-recs-title" class="card-title">
            <svg class="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>
            ${t('recGeneralTitle')}
          </h3>
        </header>
        <div class="card-body">
          ${generalRecs.length > 0 ? `
            <div class="rec-action-cards">
              ${generalRecs.map(rec => renderGeneralActionCard(rec)).join('')}
            </div>
          ` : `
            <p class="empty-state">${t('noGeneralRecommendations')}</p>
          `}
        </div>
      </section>

      <!-- Per-Task Recommendations -->
      <section class="card" aria-labelledby="task-recs-title">
        <header class="card-header">
          <div class="card-header-content">
            <h3 id="task-recs-title" class="card-title">
              <svg class="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 11l3 3L22 4"></path><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"></path></svg>
              ${t('recTaskTitle')}
            </h3>
            <div class="task-rec-filter" role="group" aria-label="${t('filterByUrgency')}">
              ${['all', 'urgent', 'soon', 'normal'].map(filter => {
                const filteredCount = filter === 'all' ? perTaskRecs.length : perTaskRecs.filter(r => getUrgencyFilterLabel(r) === filter).length;
                return `
                  <button class="filter-pill ${taskRecFilter === filter ? 'active' : ''}" data-filter="${filter}" ${filteredCount === 0 ? 'disabled' : ''}>
                    ${t(`filter${filter.charAt(0).toUpperCase() + filter.slice(1)}`)} <span class="filter-count">${filteredCount}</span>
                  </button>
                `;
              }).join('')}
            </div>
          </div>
        </header>
        <div class="card-body">
          ${perTaskRecs.length > 0 ? `
            <ul class="task-rec-list">
              ${renderFilteredTaskRecs(perTaskRecs, courses, tasks, analysis)}
            </ul>
            ${renderTaskRecToggle(perTaskRecs)}
          ` : `
            <p class="empty-state">${t('noTaskRecommendations')}</p>
          `}
        </div>
      </section>

      <!-- Weekly Study Plan Grid -->
      <section class="card" aria-labelledby="study-plan-title">
        <header class="card-header">
          <h3 id="study-plan-title" class="card-title">
            <svg class="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
            ${t('recStudyPlanTitle')}
          </h3>
        </header>
        <div class="card-body">
          ${formattedPlan.length > 0 ? `
            <div class="study-plan-grid">
              ${formattedPlan.map(day => renderStudyPlanDayCard(day, dailyCapacity)).join('')}
              ${renderUnscheduledCard(unscheduledHours, dailyCapacity, analysis.totalTaskHours)}
            </div>
          ` : `
            <p class="empty-state">${t('noStudyPlan')}</p>
          `}
        </div>
      </section>

      <!-- Latest Start Dates Table -->
      <section class="card" aria-labelledby="latest-start-title">
        <header class="card-header">
          <h3 id="latest-start-title" class="card-title">
            <svg class="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="12" y1="20" x2="12" y2="10"></line><line x1="18" y1="20" x2="18" y2="4"></line><line x1="6" y1="20" x2="6" y2="14"></line></svg>
            ${t('recLatestStartTitle')}
          </h3>
        </header>
        <div class="card-body">
          ${renderLatestStartDatesTable(tasks, courses, now)}
        </div>
      </section>
    </div>
  `;

  addEventListeners(container);
}

function renderFocusBanner(focusTask, courses, dailyCapacity, allTasks, analysis) {
  const course = courses.find(c => c.id === focusTask.courseId);
  const task = allTasks.find(t => t.id === focusTask.taskId);
  if (!task) return '';
  
  const remaining = focusTask.remainingHours;
  const isOverdue = focusTask.dueDate < new Date();
  const isInCollision = analysis.collisionDetails && analysis.collisionDetails.tasks.some(t => t.id === focusTask.taskId);
  
  // Suggest first session: min(2h, remaining) but at least 1h
  const suggestedSession = Math.min(Math.max(remaining, 1), 2);
  
  let actionAdvice = '';
  if (isOverdue) {
    actionAdvice = t('taskRecOverdue');
  } else if (isInCollision) {
    actionAdvice = t('taskRecCollision');
  } else if (remaining >= 4) {
    actionAdvice = t('taskRecLongTask');
  } else {
    actionAdvice = t('allocateSession', { hours: suggestedSession });
  }

  return `
    <div class="rec-focus-banner" style="--course-color: ${course?.color || '#3B82F6'}">
      <div class="focus-banner-left">
        <div class="focus-banner-header">
          <span class="focus-banner-badge">#1 ${t('focusPriorityBanner')}</span>
        </div>
        <h4 class="focus-task-title">${focusTask.title}</h4>
        <div class="focus-task-meta">
          <span class="focus-course-pill" style="--course-color: ${course?.color || '#3B82F6'}">
            <span class="focus-course-dot"></span>
            ${course?.courseCode || course?.courseName || 'MK'}
          </span>
          <span class="focus-due-date">${formatLocaleDate(new Date(focusTask.dueDate), { weekday: 'long', day: 'numeric', month: 'long' })}</span>
          <span class="focus-remaining-hours">${formatHours(remaining)} ${t('remaining')}</span>
        </div>
        <p class="focus-action-advice-inline">${actionAdvice}</p>
      </div>
      <div class="focus-banner-right">
        <button class="btn btn-primary" data-action="view-tasks">${t('viewTasks')}</button>
        <button class="btn btn-secondary" data-action="view-availability">${t('adjustAvailability')}</button>
      </div>
    </div>
  `;
}

function renderGeneralActionCard(rec) {
  const priorityColors = {
    high: 'risk-high',
    medium: 'risk-moderate',
    low: 'risk-low'
  };
  
  const actionConfig = {
    'view-analysis': { label: t('viewAnalysis'), icon: '📊' },
    'view-tasks': { label: t('viewTasks'), icon: '📝' },
    'view-availability': { label: t('setAvailability'), icon: '📅' },
    'view-calendar': { label: t('viewCalendar'), icon: '🗓️' },
    'add-availability': { label: t('setAvailability'), icon: '📅' },
    'adjust-availability': { label: t('adjustAvailability'), icon: '📅' }
  };
  
  const action = actionConfig[rec.action] || { label: rec.actionLabel, icon: '🔧' };

  return `
    <div class="rec-action-card priority-${rec.priority}">
      <div class="rec-action-row">
        <div class="rec-action-icon ${priorityColors[rec.priority] || ''}" aria-hidden="true">${action.icon}</div>
        <div class="rec-action-content">
          <h4 class="rec-action-title">${rec.title}</h4>
          <p class="rec-action-desc">${rec.description}</p>
        </div>
        ${rec.action ? `
          <div class="rec-action-btn-group">
            <button class="btn btn-primary btn-sm" data-rec-action="${rec.action}" data-rec-data='${JSON.stringify(rec.actionData || {})}'>
              ${action.label}
            </button>
          </div>
        ` : ''}
      </div>
    </div>
  `;
}

function getUrgencyFilterLabel(rec) {
  const isOverdue = rec.dueDate < new Date();
  const isInCollision = rec.isInCollision || false;
  const remaining = rec.remainingHours;
  if (isOverdue) return 'urgent';
  if (isInCollision) return 'soon';
  if (remaining >= 4) return 'soon';
  const latestStart = new Date(rec.latestStartDate);
  const today = startOfDay(new Date());
  if (latestStart <= today) return 'urgent';
  const daysDiff = Math.ceil((latestStart - today) / 86400000);
  if (daysDiff <= 2) return 'urgent';
  if (daysDiff <= 5) return 'soon';
  return 'normal';
}

function renderFilteredTaskRecs(perTaskRecs, courses, allTasks, analysis) {
  // Filter based on current filter
  let filtered = perTaskRecs;
  if (taskRecFilter !== 'all') {
    filtered = perTaskRecs.filter(r => getUrgencyFilterLabel(r) === taskRecFilter);
  }
  
  // Show top 5 by default, all if showAll is true
  const displayRecs = taskRecShowAll ? filtered : filtered.slice(0, 5);
  
  return displayRecs.map((rec, index) => {
    // Find original index in full array for numbering
    const originalIndex = perTaskRecs.findIndex(r => r.taskId === rec.taskId);
    return renderTaskRecCard(rec, originalIndex + 1, courses, allTasks, analysis);
  }).join('');
}

function renderTaskRecToggle(perTaskRecs) {
  const filtered = taskRecFilter === 'all' ? perTaskRecs : perTaskRecs.filter(r => getUrgencyFilterLabel(r) === taskRecFilter);
  const total = filtered.length;
  const showing = taskRecShowAll ? total : Math.min(5, total);
  
  if (total <= 5) return '';
  
  return `
    <div class="task-rec-toggle">
      <button class="btn btn-ghost btn-sm" data-action="toggle-task-recs">
        ${taskRecShowAll ? t('showLess', { count: total }) : t('showAll', { count: total })}
      </button>
    </div>
  `;
}

function renderTaskRecCard(rec, index, courses, allTasks, analysis) {
  const course = courses.find(c => c.id === rec.courseId);
  const task = allTasks.find(t => t.id === rec.taskId);
  if (!task) return '';
  
  const isOverdue = rec.dueDate < new Date();
  const isInCollision = analysis.collisionDetails && analysis.collisionDetails.tasks.some(t => t.id === rec.taskId);
  const remaining = rec.remainingHours;
  const actual = task.actualHours || 0;
  const estimated = task.estimatedHours || 0;
  const progress = estimated > 0 ? Math.min((actual / estimated) * 100, 100) : 0;
  
  // Determine action advice
  let actionAdvice = '';
  let actionClass = '';
  if (isOverdue) {
    actionAdvice = t('taskRecOverdue');
    actionClass = 'urgent';
  } else if (isInCollision) {
    actionAdvice = t('taskRecCollision');
    actionClass = 'collision';
  } else if (remaining >= 4) {
    actionAdvice = t('taskRecLongTask');
    actionClass = 'long-task';
  } else {
    const latestStartDate = new Date(rec.latestStartDate);
    const today = startOfDay(new Date());
    if (latestStartDate <= today) {
      actionAdvice = t('taskRecStartToday');
      actionClass = 'start-today';
    } else {
      actionAdvice = `${t('navTasks') === 'Tasks' ? 'Start before' : 'Mulai sebelum'} ${formatLocaleDate(latestStartDate)}`;
      actionClass = 'normal';
    }
  }

  return `
    <li class="task-rec-card" style="--course-color: ${course?.color || '#3B82F6'}">
      <div class="task-rec-row1">
        <span class="task-rec-number">#${index}</span>
        <div class="task-rec-title-group">
          <h4 class="task-rec-title task-rec-title-link" data-action="view-tasks" role="link" tabindex="0" title="${rec.title}">${rec.title}</h4>
          <span class="task-rec-course-pill" style="--course-color: ${course?.color || '#3B82F6'}">
            <span class="task-rec-course-dot"></span>
            ${course?.courseCode || course?.courseName || 'MK'}
          </span>
        </div>
        <div class="task-rec-meta-right">
          ${progress > 0 ? `
            <div class="task-rec-progress-wrap" title="${t('taskRecProgress')}: ${Math.round(progress)}%">
              <div class="task-rec-progress">
                <div class="task-rec-progress-bar" style="width: ${progress}%"></div>
              </div>
              <span class="task-rec-progress-pct">${Math.round(progress)}%</span>
            </div>
          ` : ''}
          <span class="task-rec-urgency-badge ${actionClass}">${getUrgencyLabel(rec, isOverdue, isInCollision, remaining)}</span>
        </div>
      </div>
      <div class="task-rec-row2">
        <span class="task-rec-due-date">
          <svg class="icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
          ${formatLocaleDate(new Date(rec.dueDate), { weekday: 'short', day: 'numeric', month: 'short' })}
        </span>
        <span class="task-rec-remaining-hours">${formatHours(remaining)} ${t('remaining')}</span>
      </div>
      <div class="task-rec-advice ${actionClass}">
        <svg class="icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>
        <span>${actionAdvice}</span>
      </div>
    </li>
  `;
}

function getUrgencyLabel(rec, isOverdue, isInCollision, remaining) {
  if (isOverdue) return t('urgent');
  if (isInCollision) return t('soon');
  if (remaining >= 4) return t('soon');
  const latestStart = new Date(rec.latestStartDate);
  const today = startOfDay(new Date());
  if (latestStart <= today) return t('urgent');
  const daysDiff = Math.ceil((latestStart - today) / 86400000);
  if (daysDiff <= 2) return t('urgent');
  if (daysDiff <= 5) return t('soon');
  return t('normal');
}

function renderStudyPlanDayCard(day, dailyCapacity) {
  const date = new Date(day.date);
  const dayName = date.toLocaleDateString(getLanguage() === 'id' ? 'id-ID' : 'en-US', { weekday: 'short' });
  const dayNum = date.getDate();
  const monthShort = date.toLocaleDateString(getLanguage() === 'id' ? 'id-ID' : 'en-US', { month: 'short' });
  const totalHours = day.totalHours;
  const isOverCapacity = dailyCapacity > 0 && totalHours > dailyCapacity;
  const overBy = isOverCapacity ? (totalHours - dailyCapacity).toFixed(1) : 0;
  const isZeroCapacity = dailyCapacity === 0;
  const capacityPercent = dailyCapacity > 0 ? Math.min((totalHours / dailyCapacity) * 100, 100) : 0;

  return `
    <div class="study-plan-day-card ${isOverCapacity ? 'over-capacity' : ''} ${isZeroCapacity ? 'no-capacity' : ''}" style="--course-color: ${day.tasks[0]?.color || '#3B82F6'}">
      <div class="study-day-header">
        <span class="study-day-name">${dayName}, ${dayNum} ${monthShort}</span>
        <div class="study-day-capacity">
          ${isZeroCapacity ? `
            <span class="study-day-no-capacity">${t('noCapacity')}</span>
          ` : `
            <span class="study-day-capacity-label">${t('studyPlanCapacity', { capacity: formatHours(dailyCapacity) })}</span>
            <span class="study-day-planned ${isOverCapacity ? 'over' : ''}">${t('studyPlanPlanned', { planned: formatHours(totalHours) })}</span>
            ${isOverCapacity ? `<span class="study-day-over">${t('overCapacity')}: ${formatHours(overBy)}</span>` : ''}
          `}
        </div>
      </div>
      <div class="study-day-capacity-bar">
        <div class="study-day-capacity-bar-fill" style="width: ${capacityPercent}%; background: ${isOverCapacity ? 'var(--color-high)' : 'var(--course-color)'}"></div>
      </div>
      <div class="study-day-sessions">
        ${day.tasks.length > 0 ? day.tasks.map(session => `
          <div class="study-session" style="--session-color: ${session.color || '#3B82F6'}">
            <span class="study-session-dot"></span>
            <span class="study-session-title">${session.title}</span>
            <span class="study-session-hours">${formatHours(session.hours)}</span>
          </div>
        `).join('') : `
          <span class="study-day-empty">${t('studyPlanNoTasks')}</span>
        `}
      </div>
    </div>
  `;
}

function renderUnscheduledCard(unscheduledHours, dailyCapacity, totalTaskHours) {
  const hasUnscheduled = unscheduledHours > 0;
  
  if (hasUnscheduled) {
    return `
      <div class="study-plan-day-card unscheduled-card" style="--course-color: var(--color-moderate)">
        <div class="study-day-header">
          <span class="study-day-name">${t('unscheduledTasks')}</span>
          <div class="study-day-capacity">
            <span class="study-day-capacity-label">${t('capacityExceeded')}</span>
          </div>
        </div>
        <div class="study-day-capacity-bar">
          <div class="study-day-capacity-bar-fill" style="width: 100%; background: var(--color-moderate)"></div>
        </div>
        <div class="unscheduled-content">
          <div class="unscheduled-hours">${formatHours(unscheduledHours)}</div>
          <p class="unscheduled-desc">${t('exceedsWeeklyCapacity')}</p>
          <div class="rec-unscheduled-actions">
            <button class="btn btn-primary btn-sm" data-action="view-availability">${t('adjustAvailability')}</button>
            <a href="#/support" class="btn btn-secondary btn-sm">${t('navSupport')}</a>
          </div>
        </div>
      </div>
    `;
  } else {
    return `
      <div class="study-plan-day-card all-scheduled-card" style="--course-color: var(--color-low)">
        <div class="study-day-header">
          <span class="study-day-name">${t('allScheduled')}</span>
          <div class="study-day-capacity">
            <span class="study-day-capacity-label">${t('weeklyCapacityMet')}</span>
          </div>
        </div>
        <div class="study-day-capacity-bar">
          <div class="study-day-capacity-bar-fill" style="width: 100%; background: var(--color-low)"></div>
        </div>
        <div class="all-scheduled-content">
          <p>${t('allTasksFitInSchedule')}</p>
        </div>
      </div>
    `;
  }
}

function renderLatestStartDatesTable(tasks, courses, now) {
  const pendingTasks = tasks
    .filter(t => t.status !== 'Completed')
    .filter(t => new Date(t.dueDate) >= startOfDay(now))
    .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));

  if (pendingTasks.length === 0) {
    return `<p class="empty-state">${t('noPendingTasks')}</p>`;
  }

  return `
    <div class="table-responsive">
      <table class="latest-start-table">
        <thead>
          <tr>
            <th>${t('task')}</th>
            <th>${t('course')}</th>
            <th>${t('dueDate')}</th>
            <th class="text-right">${t('remainingHours')}</th>
            <th>${t('latestStartDate')}</th>
            <th class="text-center">${t('daysUntilDue')}</th>
            <th class="text-center">${t('latestStartUrgency')}</th>
          </tr>
        </thead>
        <tbody>
          ${pendingTasks.map(task => {
            const course = courses.find(c => c.id === task.courseId);
            const dueDate = new Date(task.dueDate);
            const remainingHours = Math.max((Number(task.estimatedHours) || 0) - (Number(task.actualHours) || 0), 0);
            const daysUntilDue = Math.ceil((dueDate - startOfDay(now)) / 86400000);
            // Assume 2h/day for latest start calculation
            const latestStart = addDays(dueDate, -Math.ceil(remainingHours / 2));
            const isStartedDate = latestStart < startOfDay(now);
            const isToday = isSameDay(latestStart, startOfDay(now));
            const isOverdue = dueDate < startOfDay(now);
            
            // Determine start date label and class
            let startDateLabel = '';
            let startDateClass = '';
            if (isStartedDate) {
              if (task.status === 'In Progress') {
                startDateLabel = t('inProgress');
                startDateClass = 'in-progress';
              } else {
                startDateLabel = t('pastStartDate');
                startDateClass = 'past-start';
              }
            } else if (isToday) {
              startDateLabel = formatLocaleDate(latestStart) + ` <span class="today-badge">${t('today')}</span>`;
              startDateClass = 'today';
            } else {
              startDateLabel = formatLocaleDate(latestStart);
            }
            
            let urgency = 'normal';
            let urgencyClass = 'normal';
            if (isOverdue) {
              urgency = t('urgent');
              urgencyClass = 'urgent';
            } else if (daysUntilDue <= 2) {
              urgency = t('urgent');
              urgencyClass = 'urgent';
            } else if (daysUntilDue <= 5) {
              urgency = t('soon');
              urgencyClass = 'soon';
            } else {
              urgency = t('normal');
              urgencyClass = 'normal';
            }

            return `
              <tr class="${startDateClass ? startDateClass : ''} ${isOverdue ? 'overdue' : ''}">
                <td>${task.title}</td>
                <td>
                  <span class="rec-course-pill" style="--course-color: ${course?.color || '#3B82F6'}">
                    <span class="rec-course-dot"></span>
                    ${course?.courseCode || course?.courseName || 'MK'}
                  </span>
                </td>
                <td>${formatLocaleDate(dueDate)}</td>
                <td class="text-right">${formatHours(remainingHours)}</td>
                <td class="${startDateClass}">${startDateLabel}</td>
                <td class="text-center">${daysUntilDue} ${t('days')}</td>
                <td class="text-center">
                  <span class="badge badge-${urgencyClass === 'urgent' ? 'danger' : urgencyClass === 'soon' ? 'warning' : 'success'}">${urgency}</span>
                </td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function addEventListeners(container) {
  // Delegated Show All / Show Less toggle for Per-Task Recommendations
  container.addEventListener('click', (e) => {
    const toggleBtn = e.target.closest('[data-action="toggle-task-recs"]');
    if (!toggleBtn) return;

    taskRecShowAll = !taskRecShowAll;
    const studentId = getSession()?.user?.studentId;
    if (!studentId) return;

    const tasks = taskRepo.getByStudent(studentId);
    const courses = courseRepo.getByStudent(studentId);
    const availability = availabilityRepo.getByStudent(studentId);
    const settings = settingsRepo.getAll();
    const now = new Date();
    const windowDays = settings.analysisWindowDays || 7;
    const allRecs = getAllRecommendations({ tasks, availability, now, windowDays, courses });
    const perTaskRecs = allRecs.perTask || [];

    const listContainer = container.querySelector('.task-rec-list');
    const toggleContainer = container.querySelector('.task-rec-toggle');
    if (listContainer) {
      listContainer.innerHTML = renderFilteredTaskRecs(perTaskRecs, courses, tasks, allRecs.analysis);
    }
    if (toggleContainer) {
      toggleContainer.outerHTML = renderTaskRecToggle(perTaskRecs);
    }
  });

  // Refresh
  container.querySelector('[data-action="refresh"]')?.addEventListener('click', () => {
    window.location.reload();
  });

  // Focus banner actions
  container.addEventListener('click', (e) => { if (e.target.closest('[data-action="view-tasks"]')) navigate('/tasks'); });
  container.querySelector('[data-action="view-availability"]')?.addEventListener('click', () => navigate('/availability'));
  container.querySelector('[data-action="view-calendar"]')?.addEventListener('click', () => navigate('/calendar'));

  // Task rec filter pills
  container.querySelectorAll('.filter-pill').forEach(btn => {
    btn.addEventListener('click', (e) => {
      if (btn.disabled) return;
      taskRecFilter = btn.dataset.filter;
      taskRecShowAll = false; // Reset show all when filter changes
      // Re-render just the task rec section
      const listContainer = container.querySelector('.task-rec-list');
      const toggleContainer = container.querySelector('.task-rec-toggle');
      const allRecsBtns = container.querySelectorAll('.filter-pill');
      allRecsBtns.forEach(b => b.classList.toggle('active', b.dataset.filter === taskRecFilter));
      
      // We need to re-render the filtered list - easiest is to re-render whole page
      // But for now, let's just update the list container
      const tasks = taskRepo.getByStudent(getSession().user.studentId);
      const courses = courseRepo.getByStudent(getSession().user.studentId);
      const availability = availabilityRepo.getByStudent(getSession().user.studentId);
      const settings = settingsRepo.getAll();
      const now = new Date();
      const windowDays = settings.analysisWindowDays || 7;
      const allRecs = getAllRecommendations({ tasks, availability, now, windowDays, courses });
      const perTaskRecs = allRecs.perTask || [];
      
      if (listContainer) {
        listContainer.innerHTML = renderFilteredTaskRecs(perTaskRecs, courses, tasks, allRecs.analysis);
      }
      if (toggleContainer) {
        toggleContainer.outerHTML = renderTaskRecToggle(perTaskRecs);
      }
    });
  });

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
        case 'add-availability':
        case 'adjust-availability':
          navigate('/availability');
          break;
      }
    });
  });
}

export async function init(container, route) {
  // No additional initialization needed
}
