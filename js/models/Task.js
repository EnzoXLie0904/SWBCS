/**
 * AOEWS Task Model
 * Task(taskId, title, description, dueDate, estimatedHours, actualHours, priority, status)
 */

export const TASK_STATUS = {
  NOT_STARTED: 'Not Started',
  IN_PROGRESS: 'In Progress',
  COMPLETED: 'Completed'
};

export const TASK_PRIORITY = {
  LOW: 'low',
  MEDIUM: 'medium',
  HIGH: 'high'
};

export class Task {
  constructor(data = {}) {
    this.id = data.id || data.taskId || '';
    this.studentId = data.studentId || '';
    this.courseId = data.courseId || '';
    this.title = data.title || '';
    this.description = data.description || '';
    this.dueDate = data.dueDate || ''; // ISO string with time
    this.estimatedHours = Number(data.estimatedHours) || 0;
    this.actualHours = Number(data.actualHours) || 0;
    this.priority = data.priority || TASK_PRIORITY.MEDIUM;
    this.status = data.status || TASK_STATUS.NOT_STARTED;
    this.createdAt = data.createdAt || new Date().toISOString();
    this.updatedAt = data.updatedAt || new Date().toISOString();
  }

  validate() {
    const errors = [];
    if (!this.title || this.title.trim().length < 1) {
      errors.push('Task title is required');
    }
    if (!this.courseId) {
      errors.push('Course is required');
    }
    if (!this.dueDate) {
      errors.push('Due date is required');
    } else if (isNaN(new Date(this.dueDate).getTime())) {
      errors.push('Invalid due date format');
    }
    if (this.estimatedHours < 0) {
      errors.push('Estimated hours cannot be negative');
    }
    if (this.actualHours < 0) {
      errors.push('Actual hours cannot be negative');
    }
    if (!Object.values(TASK_PRIORITY).includes(this.priority)) {
      errors.push('Invalid priority');
    }
    if (!Object.values(TASK_STATUS).includes(this.status)) {
      errors.push('Invalid status');
    }
    return { valid: errors.length === 0, errors };
  }

  get remainingHours() {
    if (this.status === TASK_STATUS.COMPLETED) return 0;
    return Math.max(this.estimatedHours - this.actualHours, 0);
  }

  get isOverdue() {
    if (this.status === TASK_STATUS.COMPLETED) return false;
    return new Date(this.dueDate) < new Date();
  }

  get isDueSoon() {
    if (this.status === TASK_STATUS.COMPLETED) return false;
    const hoursUntilDue = (new Date(this.dueDate) - new Date()) / (1000 * 60 * 60);
    return hoursUntilDue <= 24 && hoursUntilDue > 0;
  }

  get statusLabel() {
    return this.status;
  }

  get priorityLabel() {
    const labels = {
      [TASK_PRIORITY.LOW]: 'Low',
      [TASK_PRIORITY.MEDIUM]: 'Medium',
      [TASK_PRIORITY.HIGH]: 'High'
    };
    return labels[this.priority] || this.priority;
  }
}

export default Task;