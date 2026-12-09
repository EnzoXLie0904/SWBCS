/**
 * SWBCS Calendar View
 * Monthly heatmap, click day -> task list panel (2-col desktop)
 */

import { t, getLanguage, formatDate } from '../i18n.js';
import { navigate } from '../router.js';
import { getSession } from '../storage.js';
import { taskRepo, courseRepo } from '../store.js';
import { startOfMonth, endOfMonth, startOfWeek, endOfWeek, addDays, addMonths, isSameDay, isToday, isOverdue, isDueSoon } from '../utils/date.js';

let currentDate = new Date();
// Module-level state for selected date (persists across re-renders)
let selectedDateKey = null;

// Local date key: YYYY-MM-DD (no UTC shift) - module scope for use in helpers
const localDateKey = (d) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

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
  const monthEnd = endOfMonth(monthStart);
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

  // Auto-select today on first render or when navigating to current month
  const todayKey = localDateKey(new Date());
  const isCurrentMonthView = currentDate.getMonth() === new Date().getMonth() &&
                              currentDate.getFullYear() === new Date().getFullYear();
  if (selectedDateKey === null || (isCurrentMonthView && selectedDateKey === todayKey)) {
    selectedDateKey = todayKey;
  }
  // Clear selection if selected date not in current view
  const isSelectedInView = weeks.some(week => week.some(day => localDateKey(day) === selectedDateKey));
  if (!isSelectedInView) {
    selectedDateKey = isCurrentMonthView ? todayKey : null;
  }

  // Calculate task hours per day for badges
  const dayHoursMap = new Map();
  tasks.forEach(task => {
    if (task.status === 'Completed') return;
    const dueDate = new Date(task.dueDate);
    const key = localDateKey(dueDate);
    const remaining = Math.max((Number(task.estimatedHours) || 0) - (Number(task.actualHours) || 0), 0);
    if (remaining > 0) {
      dayHoursMap.set(key, (dayHoursMap.get(key) || 0) + remaining);
    }
  });

  // Count tasks per day for mini chips - group by course code
  const dayTasksMap = new Map();
  tasks.forEach(task => {
    if (task.status === 'Completed') return;
    const dueDate = new Date(task.dueDate);
    const key = localDateKey(dueDate);
    if (!dayTasksMap.has(key)) dayTasksMap.set(key, []);
    dayTasksMap.get(key).push(task);
  });

  // Get locale for date formatting
  const locale = getLanguage() === 'id' ? 'id-ID' : 'en-US';

  container.innerHTML = `
    <div class="calendar-page">
      <!-- Header -->
      <header class="page-header">
        <div>
          <h1 class="page-title">${t('calendar')}</h1>
          <p class="page-subtitle">${t('calendarSubtitle')}</p>
        </div>
        <div class="page-actions">
          <button class="btn btn-secondary btn-icon" data-action="prev-month" aria-label="${t('previousMonth')}">
            <svg class="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polyline points="15 18 9 12 15 6"></polyline></svg>
          </button>
          <button class="btn btn-secondary btn-icon" data-action="next-month" aria-label="${t('nextMonth')}">
            <svg class="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polyline points="9 18 15 12 9 6"></polyline></svg>
          </button>
          <button class="btn btn-primary" data-action="today">${t('today')}</button>
        </div>
      </header>

      <!-- 2-Column Layout: Calendar (left) + Detail Panel (right) -->
      <div class="calendar-layout">
        <!-- Calendar Card (Left Column) -->
        <div class="calendar-card">
          <!-- Month Header inside card -->
          <div class="calendar-month-header">
            <h2 class="calendar-month-title">${currentDate.toLocaleDateString(locale, { month: 'long', year: 'numeric' }).toUpperCase()}</h2>
            <span class="calendar-month-summary">${tasks.filter(t => {
              const d = new Date(t.dueDate);
              return d.getMonth() === currentDate.getMonth() && d.getFullYear() === currentDate.getFullYear();
            }).length} ${t('tasksThisMonth')}</span>
          </div>

          <!-- Calendar Grid -->
          <div class="calendar-grid" role="grid" aria-label="${t('calendar')} ${currentDate.toLocaleDateString(locale, { month: 'long', year: 'numeric' })}">
            <!-- Day Headers -->
            <div class="calendar-weekdays" role="row">
              ${['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'].map((day, i) => `
                <div class="calendar-weekday" role="columnheader" aria-label="${t(day)}">${t(day).slice(0, 3)}</div>
              `).join('')}
            </div>

            <!-- Weeks -->
            <div class="calendar-weeks" role="rowgroup">
              ${weeks.map((week, weekIndex) => `
                <div class="calendar-week" role="row">
                  ${week.map((day, dayIndex) => {
                    const dayKey = localDateKey(day);
                    const dayTasks = dayTasksMap.get(dayKey) || [];
                    const dayTaskCount = dayTasks.length;
                    const dayHours = dayHoursMap.get(dayKey) || 0;
                    const hasOverdue = dayTasks.some(t => isOverdue(t.dueDate) && t.status !== 'Completed');
                    const hasDueSoon = dayTasks.some(t => isDueSoon(t.dueDate) && t.status !== 'Completed');
                    const isCurrentMonth = day.getMonth() === currentDate.getMonth();
                    const isTodayDay = isToday(day);
                    const isSelected = selectedDateKey === dayKey;

                    // Calculate intensity for heatmap (0-3)
                    // Heavy: activeTasks >= 3 OR dayHours >= 6
                    // Medium: activeTasks >= 2 OR dayHours >= 3
                    // Light: activeTasks >= 1
                    let intensity = 0;
                    const activeTasks = dayTasks.filter(t => t.status !== 'Completed');
                    if (activeTasks.length >= 3 || dayHours >= 6) {
                      intensity = 3;
                    } else if (activeTasks.length >= 2 || dayHours >= 3) {
                      intensity = 2;
                    } else if (activeTasks.length >= 1) {
                      intensity = 1;
                    }

                    // Build course code pills for this day (max 2, then +N)
                    const courseCodes = [...new Set(dayTasks.map(t => {
                      const c = courses.find(c => c.id === t.courseId);
                      return c?.courseCode || c?.courseName || 'MK';
                    }))].slice(0, 2);
                    const moreCount = courseCodes.length < [...new Set(dayTasks.map(t => {
                      const c = courses.find(c => c.id === t.courseId);
                      return c?.courseCode || c?.courseName || 'MK';
                    }))].length ? [...new Set(dayTasks.map(t => {
                      const c = courses.find(c => c.id === t.courseId);
                      return c?.courseCode || c?.courseName || 'MK';
                    }))].length - 2 : 0;

                    return `
                      <button class="calendar-day ${!isCurrentMonth ? 'other-month' : ''} ${isTodayDay ? 'today' : ''} intensity-${intensity} ${hasOverdue ? 'has-overdue' : ''} ${hasDueSoon ? 'has-due-soon' : ''} ${isSelected ? 'is-selected' : ''}"
                              data-date="${dayKey}"
                              role="gridcell"
                              aria-label="${t('dayLabel', { date: formatDate(day), count: dayTaskCount })}"
                              aria-selected="${isSelected}"
                              tabindex="0">
                        <div class="calendar-day-top">
                          <span class="calendar-day-number">${day.getDate()}</span>
                          <span class="calendar-day-meta">
                            ${dayHours > 0 ? `
                              <span class="calendar-day-hours-badge intensity-${intensity}">${dayHours % 1 === 0 ? dayHours + 'h' : dayHours.toFixed(1).replace('.0', '') + 'h'}</span>
                            ` : ''}
                            ${hasOverdue || hasDueSoon ? `<span class="calendar-day-overdue-dot" aria-label="${hasOverdue ? t('legendOverdue') : t('dueSoon')}"></span>` : ''}
                          </span>
                        </div>
                        <div class="calendar-day-tasks">
                          ${courseCodes.length > 0 ? `
                            ${courseCodes.map((code, i) => {
                              // Find first task with this course code for color
                              const task = dayTasks.find(t => {
                                const c = courses.find(c => c.id === t.courseId);
                                return (c?.courseCode || c?.courseName || 'MK') === code;
                              });
                              const course = task ? courses.find(c => c.id === task.courseId) : null;
                              return `
                                <span class="calendar-day-task-chip" style="--task-color: ${course?.color || '#3B82F6'}" title="${dayTasks.filter(t => {
                                  const c = courses.find(c => c.id === t.courseId);
                                  return (c?.courseCode || c?.courseName || 'MK') === code;
                                }).map(t => t.title).join('; ')}">
                                  <span class="calendar-day-task-dot"></span>
                                  <span class="calendar-day-task-title">${code}</span>
                                </span>
                              `;
                            }).join('')}
                            ${moreCount > 0 ? `<span class="calendar-day-more">+${moreCount} ${t('moreTasks')}</span>` : ''}
                          ` : ''}
                        </div>
                      </button>
                    `;
                  }).join('')}
                </div>
              `).join('')}
            </div>
          </div>

          <!-- Legend (inside card) -->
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
            <div class="legend-item">
              <span class="legend-color selected-marker"></span>
              <span>${t('legendSelected')}</span>
            </div>
          </div>
        </div>

        <!-- Day Detail Panel (Right Column - Desktop) -->
        <aside class="calendar-detail-panel" id="day-detail-panel" role="region" aria-label="${t('dayDetails')}" aria-hidden="${selectedDateKey ? 'false' : 'true'}">
          <div class="detail-panel-header">
            <div class="detail-panel-title-group">
              <h3 id="detail-date" class="detail-date">${selectedDateKey ? new Date(selectedDateKey + 'T00:00:00').toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : ''}</h3>
              <span id="detail-summary" class="detail-summary">${selectedDateKey ? renderDetailSummary(selectedDateKey, tasks, courses) : t('selectDateToView')}</span>
            </div>
            <button class="btn btn-ghost btn-icon detail-close-btn" data-action="close-detail" aria-label="${t('close')}">
              <svg class="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
            </button>
          </div>
          <div class="detail-panel-body" id="detail-body">
            ${selectedDateKey ? renderDayTasks(selectedDateKey, tasks, courses) : ''}
          </div>
        </aside>
      </div>
    </div>
  `;

  addEventListeners(container, studentId, tasks, courses);
}

// Helper to render detail panel summary - show "0 tugas" badge instead of full sentence
function renderDetailSummary(dateKey, tasks, courses) {
  const date = new Date(dateKey + 'T00:00:00');
  const dayTasks = tasks.filter(task => {
    const taskDate = new Date(task.dueDate);
    return taskDate.toDateString() === date.toDateString();
  });
  if (dayTasks.length === 0) return `<span class="detail-summary-empty">${t('noTasksOnDay')}</span>`;
  const activeTasks = dayTasks.filter(t => t.status !== 'Completed');
  const totalHours = activeTasks.reduce((sum, t) => sum + Math.max((Number(t.estimatedHours) || 0) - (Number(t.actualHours) || 0), 0), 0);
  return `${dayTasks.length} ${t(dayTasks.length === 1 ? 'task' : 'tasks')} · ${totalHours % 1 === 0 ? totalHours + 'h' : totalHours.toFixed(1).replace('.0', '') + 'h'} ${t('total')}`;
}

// Helper to render day tasks in detail panel
function renderDayTasks(dateKey, tasks, courses) {
  const date = new Date(dateKey + 'T00:00:00');
  const dayTasks = tasks.filter(task => {
    const taskDate = new Date(task.dueDate);
    return taskDate.toDateString() === date.toDateString();
  });

  // Get upcoming deadlines this month (excluding selected date)
  const monthStart = startOfMonth(currentDate);
  const monthEnd = endOfMonth(currentDate);
  const otherTasksThisMonth = tasks.filter(task => {
    if (task.status === 'Completed') return false;
    const taskDate = new Date(task.dueDate);
    if (taskDate.toDateString() === date.toDateString()) return false;
    return taskDate >= monthStart && taskDate <= monthEnd;
  }).sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));

  const locale = getLanguage() === 'id' ? 'id-ID' : 'en-US';

  let html = '';

  // Tasks for selected date
  if (dayTasks.length > 0) {
    html += `
      <ul class="detail-task-list">
        ${dayTasks.map(task => {
          const course = courses.find(c => c.id === task.courseId);
          const overdue = isOverdue(task.dueDate) && task.status !== 'Completed';
          const dueSoon = isDueSoon(task.dueDate) && task.status !== 'Completed';
          const remaining = Math.max((Number(task.estimatedHours) || 0) - (Number(task.actualHours) || 0), 0);
          return `
            <li class="detail-task-card ${overdue ? 'overdue' : ''} ${dueSoon ? 'due-soon' : ''}" style="--course-color: ${course?.color || '#3B82F6'}" data-task-id="${task.id}">
              <div class="detail-task-header">
                <strong class="detail-task-title">${task.title}</strong>
                ${overdue ? `<span class="detail-task-status-badge overdue">${t('overdue')}</span>` : ''}
                ${dueSoon && !overdue ? `<span class="detail-task-status-badge due-soon">${t('dueSoon')}</span>` : ''}
              </div>
              <div class="detail-task-course">
                <span class="detail-task-course-dot"></span>
                <span class="detail-task-course-name">${course?.courseName || t('unknownCourse')}</span>
              </div>
              <div class="detail-task-footer">
                <div class="detail-task-badges">
                  <span class="badge badge-${task.priority}">${t(`priority${task.priority.charAt(0).toUpperCase() + task.priority.slice(1)}`)}</span>
                  <span class="badge badge-${task.status.toLowerCase().replace(' ', '-')}">${t(`status${task.status.charAt(0).toUpperCase() + task.status.slice(1)}`)}</span>
                </div>
                <div class="detail-task-hours-group">
                  ${remaining > 0 ? `<span class="detail-task-hours-pill">${remaining % 1 === 0 ? remaining + 'h' : remaining.toFixed(1).replace('.0', '') + 'h'}</span>` : ''}
                </div>
              </div>
            </li>
          `;
        }).join('')}
      </ul>
    `;
  } else {
    // Empty state with Add Task button - no duplicate "no deadlines" text here
    html += `
      <div class="empty-state">
        <button class="btn btn-primary btn-sm" data-action="add-task-from-calendar" data-date="${dateKey}" style="margin-top: 12px;">
          <svg class="icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
          ${t('addTask')}
        </button>
      </div>
    `;
  }

  // Upcoming Deadlines This Month section - COMPACT CLICKABLE ROWS
  if (otherTasksThisMonth.length > 0) {
    const displayTasks = otherTasksThisMonth.slice(0, 4);
    html += `
      <div class="upcoming-deadlines-section">
        <h4>${t('upcomingDeadlines')}</h4>
        <ul class="upcoming-deadlines-list">
          ${displayTasks.map(task => {
            const course = courses.find(c => c.id === task.courseId);
            const overdue = isOverdue(task.dueDate) && task.status !== 'Completed';
            const dueSoon = isDueSoon(task.dueDate) && task.status !== 'Completed';
            const taskDate = new Date(task.dueDate);
            const dateStr = taskDate.toLocaleDateString(locale, { day: 'numeric', month: 'short' });
            const remaining = Math.max((Number(task.estimatedHours) || 0) - (Number(task.actualHours) || 0), 0);
            return `
              <li class="upcoming-row ${overdue ? 'overdue' : ''} ${dueSoon ? 'due-soon' : ''}" 
                  data-jump-date="${localDateKey(taskDate)}" 
                  style="--course-color: ${course?.color || '#3B82F6'}"
                  role="button" 
                  tabindex="0"
                  aria-label="${t('jumpToDate', { date: dateStr, title: task.title })}">
                <div class="upcoming-row-title">
                  <span class="upcoming-row-task-title" title="${task.title}">${task.title}</span>
                  ${overdue ? `<span class="upcoming-row-status overdue">${t('overdue')}</span>` : ''}
                  ${dueSoon && !overdue ? `<span class="upcoming-row-status due-soon">${t('dueSoon')}</span>` : ''}
                </div>
                <div class="upcoming-row-meta">
                  <div class="upcoming-row-left">
                    <span class="upcoming-row-date">${dateStr}</span>
                    <span class="upcoming-row-course">${course?.courseCode || course?.courseName || 'MK'}</span>
                  </div>
                  <span class="upcoming-row-hours">${remaining % 1 === 0 ? remaining + 'h' : remaining.toFixed(1).replace('.0', '') + 'h'}</span>
                </div>
              </li>
            `;
          }).join('')}
        </ul>
        ${otherTasksThisMonth.length > 4 ? `
          <p class="upcoming-more">${otherTasksThisMonth.length - 4} ${t('moreTasks')}</p>
        ` : ''}
      </div>
    `;
  } else if (dayTasks.length === 0) {
    // No tasks on selected day and no upcoming deadlines
    html += `
      <div class="upcoming-deadlines-section">
        <h4>${t('upcomingDeadlines')}</h4>
        <p class="empty-state" style="padding: 16px;">${t('noUpcomingDeadlinesThisMonth')}</p>
      </div>
    `;
  }

  return html;
}

function addEventListeners(container, studentId, tasks, courses) {
  // Navigation - replace window.location.reload() with await render(container)
  container.querySelector('[data-action="prev-month"]')?.addEventListener('click', async () => {
    currentDate = addMonths(currentDate, -1);
    selectedDateKey = null; // Reset selection on month change
    await render(container);
  });

  container.querySelector('[data-action="next-month"]')?.addEventListener('click', async () => {
    currentDate = addMonths(currentDate, 1);
    selectedDateKey = null; // Reset selection on month change
    await render(container);
  });

  container.querySelector('[data-action="today"]')?.addEventListener('click', async () => {
    currentDate = new Date();
    selectedDateKey = null; // Will auto-select today in render
    await render(container);
  });

  // Day click
  container.querySelectorAll('.calendar-day').forEach(dayBtn => {
    dayBtn.addEventListener('click', () => handleDayClick(dayBtn, container, tasks, courses));
    dayBtn.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleDayClick(dayBtn, container, tasks, courses);
      }
    });
  });

  // UPCOMING ROW CLICK - jump to that date in calendar
  container.querySelectorAll('.upcoming-row').forEach(row => {
    const jumpDate = row.dataset.jumpDate;
    const handleJump = () => {
      // Update selectedDateKey and re-render
      selectedDateKey = jumpDate;
      // Also navigate to that month if needed
      const targetDate = new Date(jumpDate + 'T00:00:00');
      if (targetDate.getMonth() !== currentDate.getMonth() || targetDate.getFullYear() !== currentDate.getFullYear()) {
        currentDate = targetDate;
      }
      render(container, {}); // re-render with new selection
    };
    row.addEventListener('click', handleJump);
    row.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleJump();
      }
    });
  });

  // Close detail panel (mobile only - hides panel)
  container.querySelector('[data-action="close-detail"]')?.addEventListener('click', () => {
    const panel = container.querySelector('#day-detail-panel');
    panel.classList.add('hidden');
    panel.setAttribute('aria-hidden', 'true');
    // Clear selection on close (optional - keeps selection but hides panel)
    // selectedDateKey = null;
  });

  // Add task from calendar empty state
  container.querySelector('[data-action="add-task-from-calendar"]')?.addEventListener('click', (e) => {
    const dateKey = e.currentTarget.dataset.date;
    navigate('/tasks');
    // Store the date to pre-fill in tasks page
    sessionStorage.setItem('aoews_prefill_due_date', dateKey);
  });

  // View task from upcoming deadlines section (legacy button, may not be used now)
  container.querySelectorAll('[data-action="view-task"]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const taskId = e.currentTarget.dataset.taskId;
      navigate('/tasks');
      // Store the task ID to highlight in tasks page
      sessionStorage.setItem('aoews_highlight_task', taskId);
    });
  });

  // Make task cards clickable to view in tasks page
  container.querySelectorAll('.detail-task-card[data-task-id]').forEach(card => {
    card.style.cursor = 'pointer';
    card.addEventListener('click', (e) => {
      // Don't trigger if clicking on a button
      if (e.target.closest('button')) return;
      const taskId = card.dataset.taskId;
      navigate('/tasks');
      sessionStorage.setItem('aoews_highlight_task', taskId);
    });
  });
}

function handleDayClick(dayBtn, container, tasks, courses) {
  const newDateKey = dayBtn.dataset.date;

  // Update selection state
  if (selectedDateKey !== newDateKey) {
    // Remove previous selection
    const prevSelected = container.querySelector('.calendar-day.is-selected');
    if (prevSelected) {
      prevSelected.classList.remove('is-selected');
      prevSelected.setAttribute('aria-selected', 'false');
    }
    // Add new selection
    dayBtn.classList.add('is-selected');
    dayBtn.setAttribute('aria-selected', 'true');
    selectedDateKey = newDateKey;
  }
  // If clicking same date, do NOT toggle off - keep selection (fixed)

  // Update detail panel
  updateDetailPanel(container, newDateKey, tasks, courses);
}

function updateDetailPanel(container, dateKey, tasks, courses) {
  const panel = container.querySelector('#day-detail-panel');
  const dateEl = panel.querySelector('#detail-date');
  const summaryEl = panel.querySelector('#detail-summary');
  const bodyEl = panel.querySelector('#detail-body');

  if (!dateKey) {
    dateEl.textContent = '';
    summaryEl.textContent = t('selectDateToView');
    bodyEl.innerHTML = '';
    panel.setAttribute('aria-hidden', 'true');
    return;
  }

  const locale = getLanguage() === 'id' ? 'id-ID' : 'en-US';
  const date = new Date(dateKey + 'T00:00:00');
  dateEl.textContent = date.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  summaryEl.innerHTML = renderDetailSummary(dateKey, tasks, courses);
  bodyEl.innerHTML = renderDayTasks(dateKey, tasks, courses);

  panel.classList.remove('hidden');
  panel.setAttribute('aria-hidden', 'false');
  panel.focus();
}

export async function init(container, route) {
  // No additional initialization needed
}
