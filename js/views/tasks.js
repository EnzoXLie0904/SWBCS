/**
 * AOEWS Tasks View
 * List/Board view with CRUD, search, filter, sort, drag-drop + keyboard alternative
 */

import { t } from '../i18n.js';
import { navigate } from '../router.js';
import { getSession } from '../storage.js';
import { taskRepo, courseRepo } from '../store.js';
import { formatDate, formatDateTimeLocal, formatTime, isOverdue, isDueSoon, parseDateTimeLocal } from '../utils/date.js';
import { showToast, showModal, confirmDialog } from '../ui.js';

let currentView = 'list'; // 'list' or 'board'
let currentFilter = { status: '', priority: '', course: '', search: '' };
let currentSort = { field: 'dueDate', direction: 'asc' };
let draggedItem = null;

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
      if (!title.includes(search) && !desc.includes(search) && !courseName.includes(search)) return false;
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

  container.innerHTML = `
    <div class="tasks-page">
      <!-- Header -->
      <header class="page-header d-flex flex-wrap justify-between align-items-center gap-4">
        <div>
          <h1 class="page-title">${t('tasks')}</h1>
          <p class="page-subtitle">${t('tasksSubtitle')}</div>
        </div>
        <div class="page-actions d-flex gap-2">
          <button class="btn btn-primary" data-action="add-task">
            <svg class="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
            ${t('addTask')}
          </button>
        </div>
      </header>

      <!-- Toolbar -->
      <div class="tasks-toolbar card">
        <div class="toolbar-row d-flex flex-wrap gap-3 align-items-center">
          <!-- View Toggle -->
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

          <!-- Search -->
          <div class="search-wrapper flex-1" style="max-width: 400px;">
            <svg class="icon search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18" aria-hidden="true"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
            <input type="search" class="form-input search-input" placeholder="${t('searchTasks')}" value="${currentFilter.search}" aria-label="${t('searchTasks')}" id="task-search">
          </div>

          <!-- Filters -->
          <div class="filters d-flex gap-2">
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
              ${courses.map(c => `<option value="${c.id}" ${currentFilter.course === c.id ? 'selected' : ''}>${c.courseCode}</option>`).join('')}
            </select>
          </div>

          <!-- Sort -->
          <div class="sort d-flex gap-2">
            <select class="form-select form-select-sm" id="sort-field" aria-label="${t('sortBy')}">
              <option value="dueDate" ${currentSort.field === 'dueDate' ? 'selected' : ''}>${t('sortByDueDate')}</option>
              <option value="priority" ${currentSort.field === 'priority' ? 'selected' : ''}>${t('sortByPriority')}</option>
              <option value="title" ${currentSort.field === 'title' ? 'selected' : ''}>${t('sortByTitle')}</option>
              <option value="createdAt" ${currentSort.field === 'createdAt' ? 'selected' : ''}>${t('sortByCreated')}</option>
            </select>
            <button class="btn btn-ghost btn-icon ${currentSort.direction === 'desc' ? 'active' : ''}" id="sort-direction" aria-label="${t('toggleSortDirection')}" aria-pressed="${currentSort.direction === 'desc'}">
              <svg class="icon icon--sm" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="3" y1="12" x2="21" y2="12"></line><polyline points="18 6 12 12 18 18"></polyline></svg>
            </button>
          </div>
        </div>
      </div>

      <!-- Task List View -->
      <div class="tasks-list-view ${currentView !== 'list' ? 'hidden' : ''}" role="region" aria-label="${t('taskList')}">
        ${filteredTasks.length > 0 ? `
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
                  <th scope="col"><span class="sr-only">${t('actions')}</span></th>
                </tr>
              </thead>
              <tbody>
                ${filteredTasks.map(task => {
                  const course = courses.find(c => c.id === task.courseId);
                  const dueDate = new Date(task.dueDate);
                  const overdue = isOverdue(task.dueDate) && task.status !== 'Completed';
                  const dueSoon = isDueSoon(task.dueDate) && task.status !== 'Completed';
                  return `
                    <tr class="${overdue ? 'overdue' : ''} ${dueSoon ? 'due-soon' : ''}" data-task-id="${task.id}">
                      <td>
                        <div class="task-title-cell">
                          <span class="task-course-dot" style="--course-color: ${course?.color || '#3B82F6'}" aria-hidden="true"></span>
                          <strong>${task.title}</strong>
                          ${task.description ? `<span class="task-desc">${task.description}</span>` : ''}
                        </div>
                      </td>
                      <td>${course?.courseName || t('unknownCourse')}</td>
                      <td class="${overdue ? 'overdue' : ''} ${dueSoon ? 'due-soon' : ''}">
                        ${formatDate(dueDate)}
                        ${formatTime(dueDate) !== '00:00' ? `<span class="task-time">${formatTime(dueDate)}</span>` : ''}
                      </td>
                      <td><span class="badge badge-${task.priority}">${t(`priority${task.priority.charAt(0).toUpperCase() + task.priority.slice(1)}`)}</span></td>
                      <td><span class="badge badge-${task.status.toLowerCase().replace(' ', '-')}">${t(`status${task.status.charAt(0).toUpperCase() + task.status.slice(1)}`)}</span></td>
                      <td>${task.estimatedHours - task.actualHours}h / ${task.estimatedHours}h</td>
                      <td>
                        <div class="task-actions">
                          <button class="btn btn-ghost btn-icon btn-sm" data-action="edit" data-task-id="${task.id}" aria-label="${t('editTask')}">
                            <svg class="icon icon--sm" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                          </button>
                          <button class="btn btn-ghost btn-icon btn-sm" data-action="delete" data-task-id="${task.id}" aria-label="${t('deleteTask')}">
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
            <h3>${t('noTasksFound')}</h3>
            <p>${t('noTasksFoundDesc')}</p>
            <button class="btn btn-primary" data-action="add-task">${t('addFirstTask')}</button>
          </div>
        `}
      </div>

      <!-- Task Board View -->
      <div class="tasks-board-view ${currentView !== 'board' ? 'hidden' : ''}" role="region" aria-label="${t('taskBoard')}">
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
                  return `
                    <article class="task-card ${overdue ? 'overdue' : ''}" draggable="true" data-task-id="${task.id}" role="listitem" tabindex="0">
                      <div class="task-card-header">
                        <span class="task-card-course" style="--course-color: ${course?.color || '#3B82F6'}" aria-hidden="true"></span>
                        <h4 class="task-card-title">${task.title}</h4>
                      </div>
                      ${task.description ? `<p class="task-card-desc">${task.description}</p>` : ''}
                      <div class="task-card-meta">
                        <span class="task-card-course-name">${course?.courseCode || ''}</span>
                        <span class="task-card-date ${overdue ? 'overdue' : ''}">${formatDate(dueDate)}</span>
                      </div>
                      <div class="task-card-footer">
                        <span class="badge badge-${task.priority}">${t(`priority${task.priority.charAt(0).toUpperCase() + task.priority.slice(1)}`)}</span>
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
    </div>
  `;

  // If editing, open modal
  if (editTaskId) {
    setTimeout(() => openTaskModal(editTaskId, true), 100);
  }

  addEventListeners(container, studentId, courses);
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
      container.querySelector('.tasks-list-view').classList.toggle('hidden', currentView !== 'list');
      container.querySelector('.tasks-board-view').classList.toggle('hidden', currentView !== 'board');
    });
  });

  // Search
  const searchInput = container.querySelector('#task-search');
  if (searchInput) {
    let searchTimeout;
    searchInput.addEventListener('input', (e) => {
      clearTimeout(searchTimeout);
      searchTimeout = setTimeout(() => {
        currentFilter.search = e.target.value;
        window.location.reload();
      }, 300);
    });
  }

  // Filters
  container.querySelector('#filter-status')?.addEventListener('change', (e) => {
    currentFilter.status = e.target.value;
    window.location.reload();
  });
  container.querySelector('#filter-priority')?.addEventListener('change', (e) => {
    currentFilter.priority = e.target.value;
    window.location.reload();
  });
  container.querySelector('#filter-course')?.addEventListener('change', (e) => {
    currentFilter.course = e.target.value;
    window.location.reload();
  });

  // Sort
  container.querySelector('#sort-field')?.addEventListener('change', (e) => {
    currentSort.field = e.target.value;
    window.location.reload();
  });
  container.querySelector('#sort-direction')?.addEventListener('click', () => {
    currentSort.direction = currentSort.direction === 'asc' ? 'desc' : 'asc';
    window.location.reload();
  });

  // Add task
  container.querySelectorAll('[data-action="add-task"]').forEach(btn => {
    btn.addEventListener('click', () => openTaskModal(null, false));
  });

  // Edit task
  container.querySelectorAll('[data-action="edit"]').forEach(btn => {
    btn.addEventListener('click', () => openTaskModal(btn.dataset.taskId, true));
  });

  // Delete task
  container.querySelectorAll('[data-action="delete"]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const confirmed = await confirmDialog(t('confirmDeleteTask'), t('deleteTask'));
      if (confirmed) {
        try {
          taskRepo.delete(btn.dataset.taskId);
          showToast('success', t('success'), t('taskDeleted'));
          window.location.reload();
        } catch (error) {
          showToast('error', t('error'), t('taskDeleteError'));
        }
      }
    });
  });

  // Board drag and drop
  setupDragAndDrop(container);

  // Keyboard support for board
  container.querySelectorAll('.task-card').forEach(card => {
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openTaskModal(card.dataset.taskId, true);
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

async function openTaskModal(taskId, isEdit) {
  const { taskRepo, courseRepo } = await import('../store.js');
  const task = taskId ? taskRepo.getById(taskId) : null;
  const courses = courseRepo.getAll(); // getByStudent would need studentId

  const { showModal } = await import('../ui.js');
  
  showModal({
    title: isEdit ? t('editTask') : t('addTask'),
    size: 'lg',
    body: `
      <form id="task-form" novalidate>
        <input type="hidden" name="id" value="${taskId || ''}">
        <div class="form-group">
          <label for="task-title" class="form-label">${t('taskTitle')} <span class="required" aria-hidden="true">*</span></label>
          <input type="text" id="task-title" name="title" class="form-input" value="${task?.title || ''}" required aria-required="true" maxlength="200">
        </div>
        <div class="form-group">
          <label for="task-description" class="form-label">${t('description')}</label>
          <textarea id="task-description" name="description" class="form-input" rows="3" maxlength="1000">${task?.description || ''}</textarea>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label for="task-course" class="form-label">${t('course')} <span class="required" aria-hidden="true">*</span></label>
            <select id="task-course" name="courseId" class="form-select" required aria-required="true">
              <option value="">${t('selectCourse')}</option>
              ${courses.map(c => `<option value="${c.id}" ${task?.courseId === c.id ? 'selected' : ''}>${c.courseName} (${c.courseCode})</option>`).join('')}
            </select>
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
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label for="task-actual" class="form-label">${t('actualHours')}</label>
            <input type="number" id="task-actual" name="actualHours" class="form-input" min="0" max="100" step="0.5" value="${task?.actualHours || 0}">
          </div>
          <div class="form-group">
            <label for="task-due" class="form-label">${t('dueDate')} <span class="required" aria-hidden="true">*</span></label>
            <input type="datetime-local" id="task-due" name="dueDate" class="form-input" value="${task ? formatDateTimeLocal(new Date(task.dueDate)) : formatDateTimeLocal(new Date(Date.now() + 86400000))}" required aria-required="true">
          </div>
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
        const formData = new FormData(form);
        const taskData = {
          studentId,
          courseId: formData.get('courseId'),
          title: formData.get('title'),
          description: formData.get('description'),
          dueDate: new Date(formData.get('dueDate')).toISOString(),
          estimatedHours: parseFloat(formData.get('estimatedHours')),
          actualHours: parseFloat(formData.get('actualHours') || 0),
          priority: formData.get('priority'),
          status: formData.get('status')
        };

        try {
          if (isEdit) {
            taskRepo.update(taskId, taskData);
            showToast('success', t('success'), t('taskUpdated'));
          } else {
            taskRepo.create(taskData);
            showToast('success', t('success'), t('taskAdded'));
          }
          // Navigate back to clean URL
          navigate('/tasks');
        } catch (error) {
          showToast('error', t('error'), isEdit ? t('taskUpdateError') : t('taskAddError'));
        }
      }
    }
  });
}

export async function init(container, route) {
  // Focus search input
  const searchInput = container.querySelector('#task-search');
  if (searchInput) searchInput.focus();
}
