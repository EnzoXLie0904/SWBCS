/**
 * AOEWS Recommendations View
 * General, per-task (latest start date, priority order), study plan
 */

import { t } from '../i18n.js';
import { navigate } from '../router.js';
import { getSession } from '../storage.js';
import { taskRepo, courseRepo, availabilityRepo, settingsRepo } from '../store.js';
import { analyzeWorkload } from '../services/WorkloadAnalyzer.js';
import { getRecommendations } from '../services/RecommendationEngine.js';
import { addDays, startOfDay, formatDate, formatDateTimeLocal } from '../utils/date.js';
import { showToast } from '../ui.js';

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
  
  const analysis = analyzeWorkload({ tasks, availability, now, windowDays: settings.analysisWindowDays || 7 });
  const recommendations = getRecommendations(analysis, tasks, courses, availability, settings);

  // Group recommendations by type
  const generalRecs = recommendations.filter(r => r.type === 'general' || r.type === 'availability' || r.type === 'collision');
  const taskRecs = recommendations.filter(r => r.type === 'prioritize' || r.type === 'schedule' || r.type === 'break_task');
  const studyPlanRecs = recommendations.filter(r => r.type === 'study_plan');

  container.innerHTML = `
    <div class="recommendations-page">
      <!-- Header -->
      <header class="page-header d-flex flex-wrap justify-between align-items-center gap-4">
        <div>
          <h1 class="page-title">${t('recommendations')}</h1>
          <p class="page-subtitle">${t('recommendationsSubtitle')}</p>
        </div>
        <div class="page-actions d-flex gap-2">
          <button class="btn btn-primary" data-action="refresh">
            <svg class="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polyline points="23 4 23 10 17 10"></polyline><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path></svg>
            ${t('refresh')}
          </button>
        </div>
      </header>

      <!-- Risk Context -->
      <div class="recommendations-context card">
        <div class="context-grid">
          <div class="context-item">
            <span class="context-label">${t('currentRisk')}</span>
            <span class="context-value risk-badge risk-${analysis.riskLevel.toLowerCase()}">${t(`risk${analysis.riskLevel}`)}</span>
          </div>
          <div class="context-item">
            <span class="context-label">${t('workloadRatio')}</span>
            <span class="context-value">${analysis.workloadRatio !== null ? Math.round(analysis.workloadRatio) + '%' : t('infinite')}</span>
          </div>
          <div class="context-item">
            <span class="context-label">${t('availableHours')}</span>
            <span class="context-value">${analysis.availableHours}h</span>
          </div>
          <div class="context-item">
            <span class="context-label">${t('totalTaskHours')}</span>
            <span class="context-value">${analysis.totalTaskHours}h</span>
          </div>
        </div>
      </div>

      <!-- General Recommendations -->
      <section class="card" aria-labelledby="general-recs-title">
        <header class="card-header">
          <h3 id="general-recs-title" class="card-title">
            <svg class="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>
            ${t('generalRecommendations')}
          </h3>
        </header>
        <div class="card-body">
          ${generalRecs.length > 0 ? `
            <ul class="recommendations-list">
              ${generalRecs.map(rec => renderRecommendationCard(rec)).join('')}
            </ul>
          ` : `
            <p class="empty-state">${t('noGeneralRecommendations')}</p>
          `}
        </div>
      </section>

      <!-- Per-Task Recommendations -->
      <section class="card" aria-labelledby="task-recs-title">
        <header class="card-header">
          <h3 id="task-recs-title" class="card-title">
            <svg class="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 11l3 3L22 4"></path><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"></path></svg>
            ${t('taskRecommendations')}
          </h3>
        </header>
        <div class="card-body">
          ${taskRecs.length > 0 ? `
            <ul class="recommendations-list">
              ${taskRecs.map(rec => renderRecommendationCard(rec, true)).join('')}
            </ul>
          ` : `
            <p class="empty-state">${t('noTaskRecommendations')}</p>
          `}
        </div>
      </section>

      <!-- Study Plan -->
      <section class="card" aria-labelledby="study-plan-title">
        <header class="card-header">
          <h3 id="study-plan-title" class="card-title">
            <svg class="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
            ${t('studyPlan')}
          </h3>
        </header>
        <div class="card-body">
          ${studyPlanRecs.length > 0 ? `
            <div class="study-plan">
              ${studyPlanRecs.map(rec => renderStudyPlanCard(rec)).join('')}
            </div>
          ` : `
            <p class="empty-state">${t('noStudyPlan')}</p>
          `}
        </div>
      </section>

      <!-- Latest Start Dates -->
      <section class="card" aria-labelledby="latest-start-title">
        <header class="card-header">
          <h3 id="latest-start-title" class="card-title">
            <svg class="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="12" y1="20" x2="12" y2="10"></line><line x1="18" y1="20" x2="18" y2="4"></line><line x1="6" y1="20" x2="6" y2="14"></line></svg>
            ${t('latestStartDates')}
          </h3>
        </header>
        <div class="card-body">
          ${renderLatestStartDates(tasks, courses, now)}
        </div>
      </section>
    </div>
  `;

  addEventListeners(container, studentId);
}

function renderRecommendationCard(rec, isTaskRec = false) {
  const priorityColors = {
    high: 'risk-high',
    medium: 'risk-moderate',
    low: 'risk-low'
  };
  
  return `
    <li class="recommendation-card priority-${rec.priority}">
      <div class="recommendation-header">
        <div class="recommendation-icon ${priorityColors[rec.priority] || ''}" aria-hidden="true">
          <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="24" height="24">
            ${rec.type === 'general' ? '<circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line>' : ''}
            ${rec.type === 'availability' ? '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="17 8 12 3 7 8"></polyline><line x1="12" y1="3" x2="12" y2="15"></line>' : ''}
            ${rec.type === 'collision' ? '<path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"></path>' : ''}
            ${rec.type === 'prioritize' ? '<path d="M3 12h18"></path><path d="M12 3v18"></path>' : ''}
            ${rec.type === 'schedule' ? '<circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline>' : ''}
            ${rec.type === 'break_task' ? '<path d="M12 5v14"></path><path d="M5 12h14"></path>' : ''}
            ${rec.type === 'study_plan' ? '<path d="M9 11l3 3L22 4"></path><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"></path>' : ''}
          </svg>
        </div>
        <div class="recommendation-content">
          <h4 class="recommendation-title">${rec.title}</h4>
          <p class="recommendation-desc">${rec.description}</p>
          ${isTaskRec && rec.taskId ? `
            <span class="recommendation-task-badge">${rec.taskTitle}</span>
          ` : ''}
        </div>
      </div>
      ${rec.action ? `
        <div class="recommendation-actions">
          <button class="btn btn-primary btn-sm" data-rec-action="${rec.action}" data-rec-data='${JSON.stringify(rec.actionData || {})}'>
            ${rec.actionLabel}
          </button>
        </div>
      ` : ''}
    </li>
  `;
}

function renderStudyPlanCard(rec) {
  return `
    <div class="study-plan-card">
      <h4 class="study-plan-title">${rec.title}</h4>
      <p class="study-plan-desc">${rec.description}</p>
      ${rec.plan ? `
        <div class="study-plan-schedule">
          ${rec.plan.map((day, i) => `
            <div class="study-day">
              <span class="study-day-name">${t(['monday','tuesday','wednesday','thursday','friday','saturday','sunday'][i])}</span>
              <span class="study-day-hours">${day.hours}h</span>
              <span class="study-day-focus">${day.focus || ''}</span>
            </div>
          `).join('')}
        </div>
      ` : ''}
      ${rec.action ? `
        <div class="study-plan-actions">
          <button class="btn btn-primary btn-sm" data-rec-action="${rec.action}" data-rec-data='${JSON.stringify(rec.actionData || {})}'>
            ${rec.actionLabel}
          </button>
        </div>
      ` : ''}
    </div>
  `;
}

function renderLatestStartDates(tasks, courses, now) {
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
            <th>${t('remainingHours')}</th>
            <th>${t('latestStartDate')}</th>
            <th>${t('daysUntilDue')}</th>
            <th>${t('urgency')}</th>
          </tr>
        </thead>
        <tbody>
          ${pendingTasks.map(task => {
            const course = courses.find(c => c.id === task.courseId);
            const dueDate = new Date(task.dueDate);
            const remainingHours = task.estimatedHours - task.actualHours;
            const daysUntilDue = Math.ceil((dueDate - startOfDay(now)) / 86400000);
            const latestStart = addDays(dueDate, -Math.ceil(remainingHours / 2)); // Assume 2h/day
            const isUrgent = daysUntilDue <= 2;
            const isSoon = daysUntilDue <= 5;
            
            return `
              <tr class="${isUrgent ? 'urgent' : ''} ${isSoon ? 'soon' : ''}">
                <td>${task.title}</td>
                <td><span class="course-badge" style="--course-color: ${course?.color || '#3B82F6'}">${course?.courseCode || ''}</span></td>
                <td>${formatDate(dueDate)}</td>
                <td>${remainingHours}h</td>
                <td class="${latestStart < startOfDay(now) ? 'overdue' : ''}">${latestStart < startOfDay(now) ? t('started') : formatDate(latestStart)}</td>
                <td>${daysUntilDue} ${t('days')}</td>
                <td>
                  <span class="badge ${isUrgent ? 'badge-danger' : isSoon ? 'badge-warning' : 'badge-success'}">
                    ${isUrgent ? t('urgent') : isSoon ? t('soon') : t('normal')}
                  </span>
                </td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function addEventListeners(container, studentId) {
  // Refresh
  container.querySelector('[data-action="refresh"]')?.addEventListener('click', () => {
    window.location.reload();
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
          navigate('/availability');
          break;
      }
    });
  });
}

export async function init(container, route) {
  // No additional initialization needed
}
