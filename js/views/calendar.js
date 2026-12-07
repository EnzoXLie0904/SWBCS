/**
 * AOEWS Calendar View
 * Monthly heatmap, click day → task list modal
 */

import { t } from '../i18n.js';
import { navigate } from '../router.js';
import { getSession } from '../storage.js';
import { taskRepo, courseRepo } from '../store.js';
import { startOfMonth, endOfMonth, startOfWeek, endOfWeek, addDays, addMonths, formatDate, isSameDay, isToday, isOverdue, isDueSoon } from '../utils/date.js';
import { showModal } from '../ui.js';

let currentDate = new Date();

export async function render(container, route) {
  const session = getSession();
  const studentId = session?.user?.studentId;
  
  if (!studentId) {
    navigate('/login');
    return;
  }

  const tasks = taskRepo.getByStudent(studentId);
  const courses = courseRepo.getByStudent(studentId);

  // Generate calendar
  const monthStart = startOfMonth(currentDate);
  const monthEnd = endOfMonth(currentDate);
  const calendarStart = startOfWeek(monthStart);
  const calendarEnd = endOfWeek(monthEnd);

  const weeks = [];
  let weekStart = calendarStart;
  while (weekStart <= calendarEnd) {
    const week = [];
    for (let i = 0; i < 7; i++) {
      const day = addDays(weekStart, i);
      week.push(day);
    }
    weeks.push(week);
    weekStart = addDays(weekStart, 7);
  }

  container.innerHTML = `
    <div class="calendar-page">
      <!-- Header -->
      <header class="page-header d-flex flex-wrap justify-between align-items-center gap-4">
        <div>
          <h1 class="page-title">${t('calendar')}</h1>
          <p class="page-subtitle">${t('calendarSubtitle')}</p>
        </div>
        <div class="page-actions d-flex gap-2">
          <button class="btn btn-secondary" data-action="prev-month">
            <svg class="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polyline points="15 18 9 12 15 6"></polyline></svg>
          </button>
          <button class="btn btn-secondary" data-action="next-month">
            <svg class="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polyline points="9 18 15 12 9 6"></polyline></svg>
          </button>
          <button class="btn btn-primary" data-action="today">${t('today')}</button>
        </div>
      </header>

      <!-- Month Header -->
      <div class="calendar-header">
        <h2 class="calendar-month">${currentDate.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}</h2>
      </div>

      <!-- Calendar Grid -->
      <div class="calendar-grid" role="grid" aria-label="${t('calendar')} ${currentDate.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}">
        <!-- Day Headers -->
        <div class="calendar-weekdays" role="row">
          ${['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'].map((day, i) => `
            <div class="calendar-weekday" role="columnheader" aria-label="${t(day)}">${t(day).charAt(0)}</div>
          `).join('')}
        </div>

        <!-- Weeks -->
        <div class="calendar-weeks" role="rowgroup">
          ${weeks.map((week, weekIndex) => `
            <div class="calendar-week" role="row">
              ${week.map((day, dayIndex) => {
                const dayTasks = tasks.filter(task => isSameDay(new Date(task.dueDate), day));
                const dayTaskCount = dayTasks.length;
                const hasOverdue = dayTasks.some(t => isOverdue(t.dueDate) && t.status !== 'Completed');
                const hasDueSoon = dayTasks.some(t => isDueSoon(t.dueDate) && t.status !== 'Completed');
                const isCurrentMonth = day.getMonth() === currentDate.getMonth();
                const isTodayDay = isToday(day);
                
                // Calculate intensity for heatmap (0-3)
                let intensity = 0;
                if (dayTaskCount > 0) {
                  const activeTasks = dayTasks.filter(t => t.status !== 'Completed');
                  if (activeTasks.length >= 4) intensity = 3;
                  else if (activeTasks.length >= 2) intensity = 2;
                  else intensity = 1;
                }
                
                return `
                  <button class="calendar-day ${!isCurrentMonth ? 'other-month' : ''} ${isTodayDay ? 'today' : ''} intensity-${intensity} ${hasOverdue ? 'has-overdue' : ''} ${hasDueSoon ? 'has-due-soon' : ''}" 
                          data-date="${formatDate(day)}"
                          role="gridcell"
                          aria-label="${t('dayLabel', { date: formatDate(day), count: dayTaskCount })}"
                          tabindex="0">
                    <span class="calendar-day-number">${day.getDate()}</span>
                    ${dayTaskCount > 0 ? `
                      <div class="calendar-day-indicators">
                        ${Array.from({ length: Math.min(dayTaskCount, 4) }, (_, i) => `
                          <span class="calendar-day-dot" style="--dot-color: ${dayTasks[i]?.courseId ? courses.find(c => c.id === dayTasks[i].courseId)?.color || '#3B82F6' : '#3B82F6'}"></span>
                        `).join('')}
                        ${dayTaskCount > 4 ? `<span class="calendar-day-more">+${dayTaskCount - 4}</span>` : ''}
                      </div>
                    ` : ''}
                  </button>
                `;
              }).join('')}
            </div>
          `).join('')}
        </div>
      </div>

      <!-- Legend -->
      <div class="calendar-legend">
        <div class="legend-item">
          <span class="legend-color intensity-1"></span>
          <span>${t('legendLight')}</span>
        </div>
        <div class="legend-item">
          <span class="legend-color intensity-2"></span>
          <span>${t('legendMedium')}</span>
        </div>
        <div class="legend-item">
          <span class="legend-color intensity-3"></span>
          <span>${t('legendHeavy')}</span>
        </div>
        <div class="legend-item">
          <span class="legend-color today-marker"></span>
          <span>${t('legendToday')}</span>
        </div>
        <div class="legend-item">
          <span class="legend-icon has-overdue"></span>
          <span>${t('legendOverdue')}</span>
        </div>
      </div>

      <!-- Day Detail Panel (hidden by default) -->
      <div class="calendar-detail-panel hidden" id="day-detail-panel" role="region" aria-label="${t('dayDetails')}" aria-hidden="true">
        <div class="detail-panel-header">
          <h3 id="detail-date" class="detail-date"></h3>
          <button class="btn btn-ghost btn-icon" data-action="close-detail" aria-label="${t('close')}">
            <svg class="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
          </button>
        </div>
        <div class="detail-panel-body" id="detail-body"></div>
      </div>
    </div>
  `;

  addEventListeners(container, studentId, tasks, courses);
}

function addEventListeners(container, studentId, tasks, courses) {
  // Navigation
  container.querySelector('[data-action="prev-month"]')?.addEventListener('click', () => {
    currentDate = addMonths(currentDate, -1);
    window.location.reload();
  });

  container.querySelector('[data-action="next-month"]')?.addEventListener('click', () => {
    currentDate = addMonths(currentDate, 1);
    window.location.reload();
  });

  container.querySelector('[data-action="today"]')?.addEventListener('click', () => {
    currentDate = new Date();
    window.location.reload();
  });

  // Day click
  container.querySelectorAll('.calendar-day').forEach(dayBtn => {
    dayBtn.addEventListener('click', () => showDayDetail(dayBtn.dataset.date, tasks, courses));
    dayBtn.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        showDayDetail(dayBtn.dataset.date, tasks, courses);
      }
    });
  });

  // Close detail panel
  container.querySelector('[data-action="close-detail"]')?.addEventListener('click', () => {
    const panel = container.querySelector('#day-detail-panel');
    panel.classList.add('hidden');
    panel.setAttribute('aria-hidden', 'true');
  });
}

function showDayDetail(dateStr, tasks, courses) {
  const panel = document.getElementById('day-detail-panel');
  const date = new Date(dateStr + 'T00:00:00');
  const dayTasks = tasks.filter(task => {
    const taskDate = new Date(task.dueDate);
    return taskDate.toDateString() === date.toDateString();
  });

  const dateEl = panel.querySelector('#detail-date');
  const bodyEl = panel.querySelector('#detail-body');

  dateEl.textContent = date.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  if (dayTasks.length === 0) {
    bodyEl.innerHTML = `<p class="empty-state">${t('noTasksOnDay')}</p>`;
  } else {
    bodyEl.innerHTML = `
      <ul class="detail-task-list">
        ${dayTasks.map(task => {
          const course = courses.find(c => c.id === task.courseId);
          const overdue = isOverdue(task.dueDate) && task.status !== 'Completed';
          const dueSoon = isDueSoon(task.dueDate) && task.status !== 'Completed';
          return `
            <li class="detail-task-item ${overdue ? 'overdue' : ''} ${dueSoon ? 'due-soon' : ''}">
              <div class="detail-task-main">
                <span class="detail-task-course" style="--course-color: ${course?.color || '#3B82F6'}" aria-hidden="true"></span>
                <div class="detail-task-info">
                  <strong class="detail-task-title">${task.title}</strong>
                  <span class="detail-task-course-name">${course?.courseName || t('unknownCourse')}</span>
                </div>
              </div>
              <div class="detail-task-meta">
                <span class="badge badge-${task.priority}">${t(`priority${task.priority.charAt(0).toUpperCase() + task.priority.slice(1)}`)}</span>
                <span class="badge badge-${task.status.toLowerCase().replace(' ', '-')}">${t(`status${task.status.charAt(0).toUpperCase() + task.status.slice(1)}`)}</span>
                <span class="detail-task-hours">${task.estimatedHours - task.actualHours}h ${t('remaining')}</span>
                ${overdue ? `<span class="detail-task-overdue">${t('overdue')}</span>` : ''}
                ${dueSoon && !overdue ? `<span class="detail-task-due-soon">${t('dueSoon')}</span>` : ''}
              </div>
            </li>
          `;
        }).join('')}
      </ul>
    `;
  }

  panel.classList.remove('hidden');
  panel.setAttribute('aria-hidden', 'false');
  panel.focus();
}

export async function init(container, route) {
  // No additional initialization needed
}
