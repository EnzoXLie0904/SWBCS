/**
 * SWBCS Courses View
 * CRUD with color labels, confirm delete if tasks exist
 */

import { t } from '../i18n.js';
import { navigate } from '../router.js';
import { getSession } from '../storage.js';
import { courseRepo, taskRepo } from '../store.js';
import { showToast, showModal, confirmDialog } from '../ui.js';

// Predefined colors for courses
const COURSE_COLORS = [
  '#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6',
  '#EC4899', '#06B6D4', '#84CC16', '#F97316', '#6366F1'
];

export async function render(container, route) {
  const session = getSession();
  const studentId = session?.user?.studentId;

  if (!studentId) {
    navigate('/login');
    return;
  }

  const courses = courseRepo.getByStudent(studentId);

  container.innerHTML = `
    <div class="courses-page">
      <!-- Header -->
      <header class="page-header d-flex flex-wrap justify-between align-items-center gap-4">
        <div>
          <h1 class="page-title">${t('courses')}</h1>
          <p class="page-subtitle">${t('coursesSubtitle')}</p>
        </div>
        <button class="btn btn-primary" data-action="add-course">
          <svg class="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
          ${t('addCourse')}
        </button>
      </header>

      <!-- Courses Grid -->
      <div class="courses-grid" role="list" aria-label="${t('coursesList')}">
        ${courses.length > 0 ? courses.map(course => {
          const taskCount = taskRepo.getByStudent(studentId).filter(t => t.courseId === course.id).length;
          const activeTaskCount = taskRepo.getByStudent(studentId).filter(t => t.courseId === course.id && t.status !== 'Completed').length;

          return `
            <article class="course-card" role="listitem" data-course-id="${course.id}" style="--course-color: ${course.color}">
              <div class="course-card-header">
                <div class="course-color-indicator" aria-hidden="true"></div>
                <div class="course-info">
                  <h3 class="course-name">${course.courseName}</h3>
                  <span class="course-code">${course.courseCode}</span>
                </div>
              </div>
              <div class="course-stats">
                <div class="course-stat">
                  <span class="course-stat-value">${taskCount}</span>
                  <span class="course-stat-label">${t('totalTasks')}</span>
                </div>
                <div class="course-stat">
                  <span class="course-stat-value">${activeTaskCount}</span>
                  <span class="course-stat-label">${t('activeTasks')}</span>
                </div>
              </div>
              <div class="course-actions">
                <button class="btn btn-ghost btn-sm" data-action="edit" data-course-id="${course.id}" aria-label="${t('editCourse', { name: course.courseName })}">
                  <svg class="icon icon--sm" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                  ${t('edit')}
                </button>
                <button class="btn btn-ghost btn-sm ${activeTaskCount > 0 ? 'text-danger' : ''}" data-action="delete" data-course-id="${course.id}" aria-label="${t('deleteCourse', { name: course.courseName })}">
                  <svg class="icon icon--sm" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                  ${t('delete')}
                </button>
              </div>
            </article>
          `;
        }).join('') : `
          <div class="empty-state-card" style="grid-column: 1 / -1;">
            <svg class="icon icon--xl" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="64" height="64" aria-hidden="true"><path d="M22 10v6M2 10l10-5 10 5-10 5z"></path><path d="M6 12v5c3 3 9 3 12 0v-5"></path></svg>
            <h3>${t('noCoursesFound')}</h3>
            <p>${t('noCoursesFoundDesc')}</p>
            <button class="btn btn-primary" data-action="add-course">${t('addFirstCourse')}</button>
          </div>
        `}
      </div>
    </div>
  `;

  addEventListeners(container, studentId);
}

function addEventListeners(container, studentId) {
  // Add course
  container.querySelectorAll('[data-action="add-course"]').forEach(btn => {
    btn.addEventListener('click', () => openCourseModal(studentId, null, false, container));
  });

  // Edit course
  container.querySelectorAll('[data-action="edit"]').forEach(btn => {
    btn.addEventListener('click', () => openCourseModal(studentId, btn.dataset.courseId, true, container));
  });

  // Delete course
  container.querySelectorAll('[data-action="delete"]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const courseId = btn.dataset.courseId;
      const course = courseRepo.getById(courseId);
      const tasks = taskRepo.getByStudent(studentId).filter(t => t.courseId === courseId);
      const activeTasks = tasks.filter(t => t.status !== 'Completed');

      let message = t('confirmDeleteCourse', { name: course?.courseName || '' });
      if (activeTasks.length > 0) {
        message += '\n\n' + t('courseHasActiveTasks', { count: activeTasks.length });
      } else if (tasks.length > 0) {
        message += '\n\n' + t('courseHasCompletedTasks', { count: tasks.length });
      }

      const confirmed = await confirmDialog(message, t('deleteCourse'));
      if (confirmed) {
        try {
          // Delete associated tasks first
          tasks.forEach(t => taskRepo.delete(t.id));
          courseRepo.delete(courseId);
          showToast('success', t('success'), t('courseDeleted'));
          // Re-render without reload
          render(container);
        } catch (error) {
          showToast('error', t('error'), t('courseDeleteError'));
        }
      }
    });
  });
}

async function openCourseModal(studentId, courseId, isEdit, container) {
  const course = courseId ? courseRepo.getById(courseId) : null;
  const usedColors = courseRepo.getAll().map(c => c.color).filter(c => c !== course?.color);
  const availableColors = COURSE_COLORS.filter(c => !usedColors.includes(c));
  // In Add mode, pre-select first available color
  const defaultColor = course?.color || availableColors[0] || COURSE_COLORS[0];

  const modal = await showModal({
    title: isEdit ? t('editCourse') : t('addCourse'),
    size: 'md',
    body: `
      <form id="course-form" novalidate>
        <input type="hidden" name="id" value="${courseId || ''}">
        <div class="form-group">
          <label for="course-code" class="form-label">${t('courseCode')} <span class="required" aria-hidden="true">*</span></label>
          <input type="text" id="course-code" name="courseCode" class="form-input" value="${course?.courseCode || ''}" required aria-required="true" maxlength="10" placeholder="e.g., CS101">
          <div class="form-error" id="courseCode-error" aria-live="polite"></div>
        </div>
        <div class="form-group">
          <label for="course-name" class="form-label">${t('courseName')} <span class="required" aria-hidden="true">*</span></label>
          <input type="text" id="course-name" name="courseName" class="form-input" value="${course?.courseName || ''}" required aria-required="true" maxlength="100" placeholder="e.g., Pemrograman Dasar">
          <div class="form-error" id="courseName-error" aria-live="polite"></div>
        </div>
        <div class="form-group">
          <label class="form-label">${t('color')} <span class="required" aria-hidden="true">*</span></label>
          <div class="color-picker" role="radiogroup" aria-label="${t('selectColor')}">
            ${[...availableColors, ...usedColors].map(color => `
              <button type="button" class="color-option ${defaultColor === color ? 'selected' : ''}"
                      data-color="${color}"
                      role="radio"
                      aria-checked="${defaultColor === color}"
                      aria-label="${color}"
                      style="background-color: ${color}"
                      ${usedColors.includes(color) && defaultColor !== color ? 'disabled' : ''}>
                ${defaultColor === color ? '<svg class="icon icon--sm" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="3"><polyline points="20 6 9 17 4 12"></polyline></svg>' : ''}
              </button>
            `).join('')}
          </div>
          <input type="hidden" name="color" id="course-color" value="${defaultColor}" required>
          <div class="form-error" id="color-error" aria-live="polite"></div>
        </div>
      </form>
    `,
    actions: [
      { label: t('cancel'), action: 'close', variant: 'secondary' },
      { label: isEdit ? t('saveChanges') : t('addCourse'), action: 'submit', variant: 'primary' }
    ],
    onAction: async (action) => {
      if (action === 'submit') {
        try {
          const form = document.getElementById('course-form');
          const formData = new FormData(form);
          const courseCode = formData.get('courseCode').toUpperCase().trim();
          const courseName = formData.get('courseName').trim();
          const color = formData.get('color');

          // Clear previous errors
          form.querySelectorAll('.form-error').forEach(el => el.textContent = '');
          form.querySelectorAll('.form-input').forEach(el => el.classList.remove('input-error'));

          let hasError = false;

          // Validate courseCode
          if (!courseCode) {
            showFieldError(form, 'courseCode', t('requiredField'));
            hasError = true;
          } else {
            // Check duplicate course code for same student (excluding current course in edit mode)
            const existing = courseRepo.getByCode(studentId, courseCode);
            if (existing && (!isEdit || existing.id !== courseId)) {
              showFieldError(form, 'courseCode', t('courseCodeExists'));
              hasError = true;
            }
          }

          // Validate courseName
          if (!courseName) {
            showFieldError(form, 'courseName', t('requiredField'));
            hasError = true;
          }

          // Validate color
          if (!color) {
            showFieldError(form, 'color', t('requiredField'));
            hasError = true;
          }

          if (hasError) {
            return false; // Keep modal open
          }

          const courseData = { studentId, courseCode, courseName, color };

          if (isEdit) {
            courseRepo.update(courseId, courseData);
            showToast('success', t('success'), t('courseUpdated'));
          } else {
            courseRepo.create(courseData);
            showToast('success', t('success'), t('courseAdded'));
          }
          // Re-render the courses page
          if (container) render(container);
        } catch (error) {
          console.error('Course modal error:', error);
          showToast('error', t('error'), isEdit ? t('courseUpdateError') : t('courseAddError'));
          return false;
        }
      }
    }
  });

  // Color picker event delegation - use the modal returned by showModal
  modal.querySelectorAll('.color-option').forEach(btn => {
    btn.addEventListener('click', () => {
      if (btn.disabled) return;
      modal.querySelectorAll('.color-option').forEach(b => {
        b.classList.remove('selected');
        b.setAttribute('aria-checked', 'false');
        b.innerHTML = '';
      });
      btn.classList.add('selected');
      btn.setAttribute('aria-checked', 'true');
      btn.innerHTML = '<svg class="icon icon--sm" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="3"><polyline points="20 6 9 17 4 12"></polyline></svg>';
      modal.querySelector('#course-color').value = btn.dataset.color;
    });
  });

  // Prevent form submission on Enter key (let onAction handle it)
  const form = modal.querySelector('#course-form');
  if (form) {
    form.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target.tagName !== 'TEXTAREA') {
        e.preventDefault();
      }
    });
  }
}

// Helper to show field error
function showFieldError(form, fieldName, message) {
  const errorEl = form.querySelector(`#${fieldName}-error`);
  const inputEl = form.querySelector(`[name="${fieldName}"]`);
  if (errorEl) errorEl.textContent = message;
  if (inputEl) inputEl.classList.add('input-error');
}

export async function init(container, route) {
  // No additional initialization needed
}