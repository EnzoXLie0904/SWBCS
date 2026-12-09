/**
 * SWBCS Tasks View
 * List/Board view with CRUD, search, filter, sort, drag-drop + keyboard alternative
 */

import { t } from '../i18n.js';
import { navigate } from '../router.js';
import { getSession } from '../storage.js';
import { taskRepo, courseRepo } from '../store.js';
import { formatDate, formatDateTimeLocal, formatTime, isOverdue, isDueSoon } from '../utils/date.js';
import { showToast, showModal, confirmDialog, debounce, escapeHtml } from '../ui.js';

function formatRupiah(amount) {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(amount);
}

let currentView = 'list'; // 'list' or 'board'
let currentFilter = { status: '', priority: '', course: '', search: '' };
let currentSort = { field: 'dueDate', direction: 'asc' };
let draggedItem = null;
let renderTasksContentRef = null; // Will hold the re-render function

export async function render(container, route) {
  const session = getSession();
  const studentId = session?.user?.studentId;

  if (!studentId) {
    navigate('/login');
    return;
  }

  // Get query params for editing
  const urlParams = new URLSearchParams(route.path.split('?')[1] || '');
  const editTaskId = urlParams.get('edit');

  const tasks = taskRepo.getByStudent(studentId);
  const courses = courseRepo.getByStudent(studentId);

  // Full page render (includes toolbar)
  container.innerHTML = `
    <div class="tasks-page">
      <!-- Header -->
      <header class="page-header">
        <div>
          <h1 class="page-title">${t('tasks')}</h1>
          <p class="page-subtitle">${t('tasksSubtitle')}</p>
        </div>
        <div class="page-actions">
          <div class="task-funds-summary" aria-live="polite">
            ${(() => {
              const allTasks = taskRepo.getByStudent(studentId);
              const activeTasks = allTasks.filter(t => t.status !== 'Completed');
              const totalFunds = activeTasks.reduce((sum, t) => sum + (Number(t.fundsNeeded) || 0), 0);
              return totalFunds > 0 ? `
                <div class="funds-summary-pill">
                  <span class="funds-summary-icon" aria-hidden="true">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"></path><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"></path><path d="M18 12a2 2 0 0 0 0 4h4v-4Z"></path></svg>
                  </span>
                  <div class="funds-summary-meta">
                    <span class="funds-summary-label">${t('totalActiveFunds')}</span>
                    <span class="funds-summary-value">${formatRupiah(totalFunds)}</span>
                  </div>
                </div>
              ` : '';
            })()}
          </div>
          <button class="btn btn-primary" data-action="add-task">
            <svg class="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
            ${t('addTask')}
          </button>
        </div>
      </header>

      <!-- Toolbar Card -->
      <div class="tasks-toolbar">
        <!-- Row 1: Search + View Toggle -->
        <div class="toolbar-row toolbar-row-1">
          <div class="search-wrapper">
            <svg class="icon search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18" aria-hidden="true"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
            <input type="search" class="form-input search-input" placeholder="${t('searchTasks')}" value="${escapeHtml(currentFilter.search)}" aria-label="${t('searchTasks')}" id="task-search">
          </div>
          <div class="view-toggle" role="tablist" aria-label="${t('viewMode')}">
            <button role="tab" class="view-toggle-btn ${currentView === 'list' ? 'active' : ''}" data-view="list" aria-selected="${currentView === 'list'}">
              <svg class="icon icon--sm" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="3" y1="6" x2="21" y2="6"></line><line x1="3" y1="12" x2="21" y2="12"></line><line x1="3" y1="18" x2="21" y2="18"></line></svg>
              <span>${t('listView')}</span>
            </button>
            <button role="tab" class="view-toggle-btn ${currentView === 'board' ? 'active' : ''}" data-view="board" aria-selected="${currentView === 'board'}">
              <svg class="icon icon--sm" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1"></rect><rect x="14" y="3" width="7" height="7" rx="1"></rect><rect x="3" y="14" width="7" height="7" rx="1"></rect><rect x="14" y="14" width="7" height="7" rx="1"></rect></svg>
              <span>${t('boardView')}</span>
            </button>
          </div>
        </div>

        <!-- Row 2: Filters + Sort -->
        <div class="toolbar-row toolbar-row-2">
          <div class="filter-group">
            <select class="form-select form-select-sm" id="filter-status" aria-label="${t('filterByStatus')}">
              <option value="">${t('allStatuses')}</option>
              <option value="Not Started" ${currentFilter.status === 'Not Started' ? 'selected' : ''}>${t('statusNotStarted')}</option>
              <option value="In Progress" ${currentFilter.status === 'In Progress' ? 'selected' : ''}>${t('statusInProgress')}</option>
              <option value="Completed" ${currentFilter.status === 'Completed' ? 'selected' : ''}>${t('statusCompleted')}</option>
            </select>
            <select class="form-select form-select-sm" id="filter-priority" aria-label="${t('filterByPriority')}">
              <option value="">${t('allPriorities')}</option>
              <option value="high" ${currentFilter.priority === 'high' ? 'selected' : ''}>${t('priorityHigh')}</option>
              <option value="medium" ${currentFilter.priority === 'medium' ? 'selected' : ''}>${t('priorityMedium')}</option>
              <option value="low" ${currentFilter.priority === 'low' ? 'selected' : ''}>${t('priorityLow')}</option>
            </select>
            <select class="form-select form-select-sm" id="filter-course" aria-label="${t('filterByCourse')}">
              <option value="">${t('allCourses')}</option>
              ${courses.map(c => `<option value="${c.id}" ${currentFilter.course === c.id ? 'selected' : ''}>${escapeHtml(c.courseCode)}</option>`).join('')}
            </select>
          </div>
          <div class="sort-group">
            <select class="form-select form-select-sm" id="sort-field" aria-label="${t('sortBy')}">
              <option value="dueDate" ${currentSort.field === 'dueDate' ? 'selected' : ''}>${t('sortByDueDate')}</option>
              <option value="priority" ${currentSort.field === 'priority' ? 'selected' : ''}>${t('sortByPriority')}</option>
              <option value="title" ${currentSort.field === 'title' ? 'selected' : ''}>${t('sortByTitle')}</option>
              <option value="createdAt" ${currentSort.field === 'createdAt' ? 'selected' : ''}>${t('sortByCreated')}</option>
            </select>
            <button class="btn btn-icon ${currentSort.direction === 'desc' ? 'active' : ''}" id="sort-direction" aria-label="${t('toggleSortDirection')}" aria-pressed="${currentSort.direction === 'desc'}">
              <svg class="icon icon--sm sort-arrow" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true" style="transform: ${currentSort.direction === 'desc' ? 'rotate(180deg)' : 'rotate(0deg)'}; transition: transform 0.2s ease;"><polyline points="18 15 12 9 6 15"></polyline></svg>
            </button>
          </div>
        </div>
      </div>

      <!-- Task Content Area (List or Board) - This will be re-rendered independently -->
      <div id="tasks-content-area" role="region" aria-label="${currentView === 'list' ? t('taskList') : t('taskBoard')}">
        ${renderTasksContentHtml(studentId, courses)}
      </div>
    </div>
  `;

  // If editing, open modal
  if (editTaskId) {
    setTimeout(() => openTaskModal(editTaskId, true, studentId), 100);
  }

  // Set up the re-render function reference for partial updates
  renderTasksContentRef = (newStudentId, newCourses) => renderTasksContent(newStudentId, newCourses);

  addEventListeners(container, studentId, courses);
}

/**
 * Render only the task list/board content (for partial re-renders)
 * @param {string} studentId - Student ID
 * @param {Array} courses - Course list
 * @returns {string} HTML string
 */
function renderTasksContentHtml(studentId, courses) {
  const tasks = taskRepo.getByStudent(studentId);

  // Apply filters
  let filteredTasks = tasks.filter(task => {
    if (currentFilter.status && task.status !== currentFilter.status) return false;
    if (currentFilter.priority && task.priority !== currentFilter.priority) return false;
    if (currentFilter.course && task.courseId !== currentFilter.course) return false;
    if (currentFilter.search) {
      const search = currentFilter.search.toLowerCase();
      const title = task.title.toLowerCase();
      const desc = (task.description || '').toLowerCase();
      const course = courses.find(c => c.id === task.courseId);
      const courseName = course?.courseName.toLowerCase() || '';
      const courseCode = course?.courseCode.toLowerCase() || '';
      if (!title.includes(search) && !desc.includes(search) && !courseName.includes(search) && !courseCode.includes(search)) return false;
    }
    return true;
  });

  // Apply sort
  filteredTasks.sort((a, b) => {
    let aVal = a[currentSort.field];
    let bVal = b[currentSort.field];

    if (currentSort.field === 'dueDate') {
      aVal = new Date(aVal).getTime();
      bVal = new Date(bVal).getTime();
    } else if (currentSort.field === 'createdAt') {
      aVal = new Date(aVal).getTime();
      bVal = new Date(bVal).getTime();
    } else if (currentSort.field === 'priority') {
      const priorityOrder = { high: 3, medium: 2, low: 1 };
      aVal = priorityOrder[aVal] || 0;
      bVal = priorityOrder[bVal] || 0;
    } else if (typeof aVal === 'string') {
      aVal = aVal.toLowerCase();
      bVal = bVal.toLowerCase();
    }

    if (aVal < bVal) return currentSort.direction === 'asc' ? -1 : 1;
    if (aVal > bVal) return currentSort.direction === 'asc' ? 1 : -1;
    return 0;
  });

  // Separate tasks by status for board view
  const statuses = ['Not Started', 'In Progress', 'Completed'];
  const boardColumns = statuses.map(status => ({
    status,
    tasks: filteredTasks.filter(t => t.status === status)
  }));

  // Check if empty
  const isEmpty = filteredTasks.length === 0;
  const hasActiveFilters = currentFilter.status || currentFilter.priority || currentFilter.course || currentFilter.search;

  if (currentView === 'list') {
    return `
      <div class="tasks-list-view" role="region" aria-label="${t('taskList')}">
        ${!isEmpty ? `
          <div class="table-responsive">
            <table class="tasks-table" role="grid">
              <thead>
                <tr>
                  <th scope="col">${t('task')}</th>
                  <th scope="col">${t('course')}</th>
                  <th scope="col">${t('dueDate')}</th>
                  <th scope="col">${t('priority')}</th>
                  <th scope="col">${t('status')}</th>
                  <th scope="col">${t('hours')}</th>
                  <th scope="col">${t('actions')}</th>
                </tr>
              </thead>
              <tbody>
                ${filteredTasks.map(task => {
                  const course = courses.find(c => c.id === task.courseId);
                  const dueDate = new Date(task.dueDate);
                  const overdue = isOverdue(task.dueDate) && task.status !== 'Completed';
                  const dueSoon = isDueSoon(task.dueDate) && task.status !== 'Completed';
                  const fundsNeeded = Number(task.fundsNeeded) || 0;
                  const fundsBadge = fundsNeeded > 0 ? `<span class="funds-badge funds-badge--inline"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="6" width="20" height="12" rx="2"></rect><circle cx="12" cy="12" r="2"></circle><path d="M6 12h.01M18 12h.01"></path></svg>${formatRupiah(fundsNeeded)}</span>` : '';
                  return `
                    <tr class="${overdue ? 'overdue' : ''} ${dueSoon ? 'due-soon' : ''}" data-task-id="${task.id}">
                      <td>
                        <div class="task-title-cell">
                          <strong>${escapeHtml(task.title)}</strong>
                          ${task.description ? `<span class="task-desc">${escapeHtml(task.description)}</span>` : ''}
                          ${fundsBadge}
                        </div>
                      </td>
                      <td>
                        <div class="task-course-inner">
                          <span class="task-course-dot" style="--course-color: ${course?.color || '#3B82F6'}" aria-hidden="true"></span>
                          <span>${escapeHtml(course?.courseName || t('unknownCourse'))}</span>
                        </div>
                      </td>
                      <td class="${overdue ? 'overdue' : ''} ${dueSoon ? 'due-soon' : ''}">
                        ${formatDate(dueDate)}
                        ${formatTime(dueDate) !== '00:00' ? `<span class="task-time">${formatTime(dueDate)}</span>` : ''}
                      </td>
                      <td><span class="badge badge-${task.priority === 'medium' ? 'moderate' : task.priority}">${t(`priority${task.priority.charAt(0).toUpperCase() + task.priority.slice(1)}`)}</span></td>
                      <td><span class="badge badge-${task.status.toLowerCase().replace(' ', '-')}">${t(`status${task.status.charAt(0).toUpperCase() + task.status.slice(1).replace(' ', '')}`)}</span></td>
                      <td>${task.estimatedHours - task.actualHours}h / ${task.estimatedHours}h</td>
                      <td>
                        <div class="task-actions">
                          <button class="btn btn-ghost btn-icon" data-action="edit" data-task-id="${task.id}" aria-label="${t('editTask')}">
                            <svg class="icon icon--sm" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                          </button>
                          <button class="btn btn-ghost btn-icon" data-action="delete" data-task-id="${task.id}" aria-label="${t('deleteTask')}">
                            <svg class="icon icon--sm" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                          </button>
                        </div>
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        ` : `
          <div class="empty-state-card">
            <svg class="icon icon--xl" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="64" height="64" aria-hidden="true"><path d="M9 11l3 3L22 4"></path><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"></path></svg>
            <h3>${hasActiveFilters ? t('noTasksFoundFiltered') : t('noTasksFound')}</h3>
            <p>${hasActiveFilters ? t('noTasksFoundFilteredDesc') : t('noTasksFoundDesc')}</p>
            ${hasActiveFilters ? `<button class="btn btn-secondary" data-action="reset-filters">${t('resetFilters')}</button>` : `<button class="btn btn-primary" data-action="add-task">${t('addFirstTask')}</button>`}
          </div>
        `}
      </div>
    `;
  } else {
    // Board view
    return `
      <div class="tasks-board-view" role="region" aria-label="${t('taskBoard')}">
        <div class="board-columns" role="list">
          ${boardColumns.map(column => `
            <section class="board-column" data-status="${column.status}" role="listitem" aria-label="${t(`status${column.status.charAt(0).toUpperCase() + column.status.slice(1).replace(' ', '')}`)}">
              <header class="board-column-header">
                <h3 class="board-column-title">${t(`status${column.status.charAt(0).toUpperCase() + column.status.slice(1).replace(' ', '')}`)}</h3>
                <span class="board-column-count">${column.tasks.length}</span>
              </header>
              <div class="board-column-content" role="list" data-status="${column.status}">
                ${column.tasks.map(task => {
                  const course = courses.find(c => c.id === task.courseId);
                  const dueDate = new Date(task.dueDate);
                  const overdue = isOverdue(task.dueDate) && task.status !== 'Completed';
                  const fundsNeeded = Number(task.fundsNeeded) || 0;
                  const fundsBadge = fundsNeeded > 0 ? `<span class="funds-badge funds-badge--card"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="6" width="20" height="12" rx="2"></rect><circle cx="12" cy="12" r="2"></circle><path d="M6 12h.01M18 12h.01"></path></svg>${formatRupiah(fundsNeeded)}</span>` : '';
                  return `
                    <article class="task-card ${overdue ? 'overdue' : ''}" draggable="true" data-task-id="${task.id}" role="listitem" tabindex="0">
                      <div class="task-card-header">
                        <span class="task-card-course" style="--course-color: ${course?.color || '#3B82F6'}" aria-hidden="true"></span>
                        <h4 class="task-card-title">${escapeHtml(task.title)}</h4>
                        ${fundsBadge}
                      </div>
                      ${task.description ? `<p class="task-card-desc">${escapeHtml(task.description)}</p>` : ''}
                      <div class="task-card-meta">
                        <span class="task-card-course-name">${escapeHtml(course?.courseCode || '')}</span>
                        <span class="task-card-date ${overdue ? 'overdue' : ''}">${formatDate(dueDate)}</span>
                      </div>
                      <div class="task-card-footer">
                        <span class="badge badge-${task.priority === 'medium' ? 'moderate' : task.priority}">${t(`priority${task.priority.charAt(0).toUpperCase() + task.priority.slice(1)}`)}</span>
                        <span class="task-card-hours">${task.estimatedHours - task.actualHours}h</span>
                      </div>
                    </article>
                  `;
                }).join('')}
              </div>
            </section>
          `).join('')}
        </div>
      </div>
    `;
  }
}

/**
 * Re-render only the task content area (list or board) without touching toolbar
 * @param {string} studentId - Student ID
 * @param {Array} courses - Course list
 */
function renderTasksContent(studentId, courses) {
  const contentArea = document.getElementById('tasks-content-area');
  if (!contentArea) return;

  const newHtml = renderTasksContentHtml(studentId, courses);
  contentArea.innerHTML = newHtml;
  contentArea.setAttribute('aria-label', currentView === 'list' ? t('taskList') : t('taskBoard'));

  // Re-attach event listeners for the new content
  // We need to re-bind: edit/delete buttons, drag-drop, keyboard support
  const container = contentArea.closest('.tasks-page') || document.querySelector('.tasks-page');
  if (container) {
    // Re-bind edit/delete buttons
    container.querySelectorAll('[data-action="edit"]').forEach(btn => {
      btn.addEventListener('click', () => openTaskModal(btn.dataset.taskId, true, studentId));
    });
    container.querySelectorAll('[data-action="delete"]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const confirmed = await confirmDialog(t('confirmDeleteTask'), t('deleteTask'));
        if (confirmed) {
          try {
            taskRepo.delete(btn.dataset.taskId);
            showToast('success', t('success'), t('taskDeleted'));
            renderTasksContent(studentId, courses);
          } catch (error) {
            showToast('error', t('error'), t('taskDeleteError'));
          }
        }
      });
    });

    // Re-setup drag and drop for board view
    if (currentView === 'board') {
      setupDragAndDrop(container);
    }

    // Keyboard support for board
    container.querySelectorAll('.task-card').forEach(card => {
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openTaskModal(card.dataset.taskId, true, studentId);
        }
      });
    });

    // Reset filters button
    container.querySelector('[data-action="reset-filters"]')?.addEventListener('click', () => {
      currentFilter = { status: '', priority: '', course: '', search: '' };
      // Reset toolbar inputs
      const searchInput = document.getElementById('task-search');
      if (searchInput) searchInput.value = '';
      document.getElementById('filter-status').value = '';
      document.getElementById('filter-priority').value = '';
      document.getElementById('filter-course').value = '';
      renderTasksContent(studentId, courses);
    });

    // Add task button in empty state
    container.querySelectorAll('[data-action="add-task"]').forEach(btn => {
      btn.addEventListener('click', () => openTaskModal(null, false, studentId));
    });
  }
}

function addEventListeners(container, studentId, courses) {
  // View toggle
  container.querySelectorAll('[data-view]').forEach(btn => {
    btn.addEventListener('click', () => {
      currentView = btn.dataset.view;
      container.querySelectorAll('[data-view]').forEach(b => {
        b.classList.toggle('active', b.dataset.view === currentView);
        b.setAttribute('aria-selected', b.dataset.view === currentView);
      });
      // Update content area aria-label
      const contentArea = container.querySelector('#tasks-content-area');
      if (contentArea) {
        contentArea.setAttribute('aria-label', currentView === 'list' ? t('taskList') : t('taskBoard'));
      }
      renderTasksContent(studentId, courses);
    });
  });

  // Search with debounce (~150ms)
  const searchInput = container.querySelector('#task-search');
  if (searchInput) {
    const debouncedSearch = debounce((value) => {
      currentFilter.search = value;
      renderTasksContent(studentId, courses);
    }, 150);

    searchInput.addEventListener('input', (e) => {
      debouncedSearch(e.target.value);
    });
  }

  // Filters - immediate re-render on change
  container.querySelector('#filter-status')?.addEventListener('change', (e) => {
    currentFilter.status = e.target.value;
    renderTasksContent(studentId, courses);
  });
  container.querySelector('#filter-priority')?.addEventListener('change', (e) => {
    currentFilter.priority = e.target.value;
    renderTasksContent(studentId, courses);
  });
  container.querySelector('#filter-course')?.addEventListener('change', (e) => {
    currentFilter.course = e.target.value;
    renderTasksContent(studentId, courses);
  });

  // Sort field
  container.querySelector('#sort-field')?.addEventListener('change', (e) => {
    currentSort.field = e.target.value;
    renderTasksContent(studentId, courses);
  });

  // Sort direction toggle
  container.querySelector('#sort-direction')?.addEventListener('click', () => {
    currentSort.direction = currentSort.direction === 'asc' ? 'desc' : 'asc';
    const btn = container.querySelector('#sort-direction');
    const arrow = btn?.querySelector('.sort-arrow');
    if (btn) {
      btn.classList.toggle('active', currentSort.direction === 'desc');
      btn.setAttribute('aria-pressed', currentSort.direction === 'desc');
    }
    if (arrow) {
      arrow.style.transform = currentSort.direction === 'desc' ? 'rotate(180deg)' : 'rotate(0deg)';
    }
    renderTasksContent(studentId, courses);
  });

  // Add task
  container.querySelectorAll('[data-action="add-task"]').forEach(btn => {
    btn.addEventListener('click', () => openTaskModal(null, false, studentId));
  });

  // Edit task
  container.querySelectorAll('[data-action="edit"]').forEach(btn => {
    btn.addEventListener('click', () => openTaskModal(btn.dataset.taskId, true, studentId));
  });

  // Delete task
  container.querySelectorAll('[data-action="delete"]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const confirmed = await confirmDialog(t('confirmDeleteTask'), t('deleteTask'));
      if (confirmed) {
        try {
          taskRepo.delete(btn.dataset.taskId);
          showToast('success', t('success'), t('taskDeleted'));
          renderTasksContent(studentId, courses);
        } catch (error) {
          showToast('error', t('error'), t('taskDeleteError'));
        }
      }
    });
  });

  // Board drag and drop
  if (currentView === 'board') {
    setupDragAndDrop(container);
  }

  // Keyboard support for board
  container.querySelectorAll('.task-card').forEach(card => {
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openTaskModal(card.dataset.taskId, true, studentId);
      }
    });
  });
}

function setupDragAndDrop(container) {
  const columns = container.querySelectorAll('.board-column-content');

  columns.forEach(column => {
    column.addEventListener('dragstart', (e) => {
      const card = e.target.closest('.task-card');
      if (card) {
        draggedItem = card;
        card.classList.add('dragging');
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', card.dataset.taskId);
      }
    });

    column.addEventListener('dragend', (e) => {
      const card = e.target.closest('.task-card');
      if (card) {
        card.classList.remove('dragging');
        draggedItem = null;
      }
    });

    column.addEventListener('dragover', (e) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';

      const afterElement = getDragAfterElement(column, e.clientY);
      const dragging = column.querySelector('.dragging');
      if (afterElement == null) {
        column.appendChild(dragging);
      } else {
        column.insertBefore(dragging, afterElement);
      }
    });

    column.addEventListener('drop', async (e) => {
      e.preventDefault();
      const taskId = e.dataTransfer.getData('text/plain');
      const newStatus = column.dataset.status;

      if (taskId && newStatus) {
        try {
          const task = taskRepo.getById(taskId);
          if (task && task.status !== newStatus) {
            taskRepo.update(taskId, { status: newStatus });
            showToast('success', t('success'), t('taskMoved', { status: t(`status${newStatus.charAt(0).toUpperCase() + newStatus.slice(1).replace(' ', '')}`) }));
            // Re-render to update board columns
            const session = getSession();
            const studentId = session?.user?.studentId;
            const courses = courseRepo.getByStudent(studentId);
            renderTasksContent(studentId, courses);
          }
        } catch (error) {
          showToast('error', t('error'), t('taskMoveError'));
        }
      }
    });
  });
}

function getDragAfterElement(container, y) {
  const draggableElements = [...container.querySelectorAll('.task-card:not(.dragging)')];
  return draggableElements.reduce((closest, child) => {
    const box = child.getBoundingClientRect();
    const offset = y - box.top - box.height / 2;
    if (offset < 0 && offset > closest.offset) {
      return { offset, element: child };
    }
    return closest;
  }, { offset: Number.NEGATIVE_INFINITY, element: null }).element;
}

async function openTaskModal(taskId, isEdit, studentId) {
  const task = taskId ? taskRepo.getById(taskId) : null;
  const courses = courseRepo.getByStudent(studentId);

  // Validate that student has courses
  if (courses.length === 0) {
    showToast('warning', t('warning'), t('noCoursesForTask'));
    return;
  }

  // Default due date: tomorrow at 23:59 (local time, no timezone shift)
  const defaultDueDate = new Date();
  defaultDueDate.setDate(defaultDueDate.getDate() + 1);
  defaultDueDate.setHours(23, 59, 0, 0);

  // Format date for datetime-local input (YYYY-MM-DDTHH:MM)
  const formatForInput = (date) => {
    const d = new Date(date);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const hours = String(d.getHours()).padStart(2, '0');
    const minutes = String(d.getMinutes()).padStart(2, '0');
    return `${year}-${month}-${day}T${hours}:${minutes}`;
  };

  const dueDateValue = task ? formatForInput(new Date(task.dueDate)) : formatForInput(defaultDueDate);

  showModal({
    title: isEdit ? t('editTask') : t('addTask'),
    size: 'lg',
    body: `
      <form id="task-form" novalidate>
        <input type="hidden" name="id" value="${taskId || ''}">
        <div class="form-group">
          <label for="task-title" class="form-label">${t('taskTitle')} <span class="required" aria-hidden="true">*</span></label>
          <input type="text" id="task-title" name="title" class="form-input" value="${escapeHtml(task?.title || '')}" required aria-required="true" maxlength="200">
          <div class="form-error" id="title-error" style="display:none;"></div>
        </div>
        <div class="form-group">
          <label for="task-description" class="form-label">${t('description')}</label>
          <textarea id="task-description" name="description" class="form-input" rows="3" maxlength="1000">${escapeHtml(task?.description || '')}</textarea>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label for="task-course" class="form-label">${t('course')} <span class="required" aria-hidden="true">*</span></label>
            <select id="task-course" name="courseId" class="form-select" required aria-required="true">
              <option value="">${t('selectCourse')}</option>
              ${courses.map(c => `<option value="${c.id}" ${task?.courseId === c.id ? 'selected' : ''}>${escapeHtml(c.courseName)} (${escapeHtml(c.courseCode)})</option>`).join('')}
            </select>
            <div class="form-error" id="courseId-error" style="display:none;"></div>
          </div>
          <div class="form-group">
            <label for="task-priority" class="form-label">${t('priority')}</label>
            <select id="task-priority" name="priority" class="form-select">
              <option value="low" ${task?.priority === 'low' ? 'selected' : ''}>${t('priorityLow')}</option>
              <option value="medium" ${task?.priority === 'medium' ? 'selected' : ''}>${t('priorityMedium')}</option>
              <option value="high" ${task?.priority === 'high' ? 'selected' : ''}>${t('priorityHigh')}</option>
            </select>
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label for="task-status" class="form-label">${t('status')}</label>
            <select id="task-status" name="status" class="form-select">
              <option value="Not Started" ${task?.status === 'Not Started' ? 'selected' : ''}>${t('statusNotStarted')}</option>
              <option value="In Progress" ${task?.status === 'In Progress' ? 'selected' : ''}>${t('statusInProgress')}</option>
              <option value="Completed" ${task?.status === 'Completed' ? 'selected' : ''}>${t('statusCompleted')}</option>
            </select>
          </div>
          <div class="form-group">
            <label for="task-hours" class="form-label">${t('estimatedHours')} <span class="required" aria-hidden="true">*</span></label>
            <input type="number" id="task-hours" name="estimatedHours" class="form-input" min="0.5" max="50" step="0.5" value="${task?.estimatedHours || 2}" required aria-required="true">
            <div class="form-error" id="estimatedHours-error" style="display:none;"></div>
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label for="task-actual" class="form-label">${t('actualHours')}</label>
            <input type="number" id="task-actual" name="actualHours" class="form-input" min="0" max="100" step="0.5" value="${task?.actualHours || 0}">
          </div>
          <div class="form-group">
            <label for="task-due" class="form-label">${t('dueDate')} <span class="required" aria-hidden="true">*</span></label>
            <input type="datetime-local" id="task-due" name="dueDate" class="form-input" value="${dueDateValue}" required aria-required="true">
            <div class="form-error" id="dueDate-error" style="display:none;"></div>
          </div>
        </div>
        <div class="form-group">
          <label for="task-funds" class="form-label">${t('taskFundsNeeded')}</label>
          <input type="number" id="task-funds" name="fundsNeeded" class="form-input" min="0" step="1000" value="${Number(task?.fundsNeeded) || 0}" placeholder="0">
          <small class="form-hint">${t('taskFundsHint')}</small>
        </div>
      </form>
    `,
    actions: [
      { label: t('cancel'), action: 'close', variant: 'secondary' },
      { label: isEdit ? t('saveChanges') : t('addTask'), action: 'submit', variant: 'primary' }
    ],
    onAction: async (action) => {
      if (action === 'submit') {
        const form = document.getElementById('task-form');
        if (!form) return;

        // Client-side validation
        const title = form.title.value.trim();
        const courseId = form.courseId.value;
        const estimatedHours = parseFloat(form.estimatedHours.value);
        const dueDate = form.dueDate.value;

        let hasError = false;

        // Clear previous errors
        form.querySelectorAll('.form-error').forEach(el => {
          el.style.display = 'none';
          el.textContent = '';
        });
        form.querySelectorAll('.form-input, .form-select').forEach(el => {
          el.classList.remove('error');
        });

        // Validate required fields
        if (!title) {
          showFieldError(form, 'title', t('requiredField'));
          hasError = true;
        }
        if (!courseId) {
          showFieldError(form, 'courseId', t('requiredField'));
          hasError = true;
        }
        if (isNaN(estimatedHours) || estimatedHours < 0.5 || estimatedHours > 50) {
          showFieldError(form, 'estimatedHours', t('invalidHours'));
          hasError = true;
        }
        if (!dueDate) {
          showFieldError(form, 'dueDate', t('requiredField'));
          hasError = true;
        }

        if (hasError) {
          return false; // Keep modal open
        }

        const taskData = {
          studentId,
          courseId,
          title,
          description: form.description.value.trim(),
          dueDate: new Date(dueDate).toISOString(),
          estimatedHours,
          actualHours: parseFloat(form.actualHours.value || 0),
          priority: form.priority.value,
          status: form.status.value,
          fundsNeeded: Math.max(0, Number(form.fundsNeeded.value) || 0)
        };

        try {
          if (isEdit) {
            taskRepo.update(taskId, taskData);
            showToast('success', t('success'), t('taskUpdated'));
          } else {
            taskRepo.create(taskData);
            showToast('success', t('success'), t('taskAdded'));
          }
          // Re-render task list without full page reload
          const session = getSession();
          const newStudentId = session?.user?.studentId;
          const newCourses = courseRepo.getByStudent(newStudentId);
          renderTasksContent(newStudentId, newCourses);
          // Navigate back to clean URL (no ?edit=)
          navigate('/tasks');
        } catch (error) {
          showToast('error', t('error'), isEdit ? t('taskUpdateError') : t('taskAddError'));
        }
      }
    }
  });

  // Focus first input after modal opens
  setTimeout(() => {
    const titleInput = document.getElementById('task-title');
    if (titleInput) titleInput.focus();
  }, 100);
}

function showFieldError(form, fieldName, message) {
  const input = form.querySelector(`[name="${fieldName}"]`);
  const errorEl = form.querySelector(`#${fieldName}-error`);
  if (input) {
    input.classList.add('error');
    input.setAttribute('aria-invalid', 'true');
  }
  if (errorEl) {
    errorEl.textContent = message;
    errorEl.style.display = 'block';
  }
}

export async function init(container, route) {
  // Focus search input
  const searchInput = container.querySelector('#task-search');
  if (searchInput) searchInput.focus();
}