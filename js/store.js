/**
 * AOEWS Store - Repository Pattern
 * Centralized data access layer for all models
 * Uses storage.js for persistence
 */

import {
  getItem,
  setItem,
  removeItem,
  generateId,
  deepClone
} from './storage.js';

// Store keys
const STORES = {
  STUDENTS: 'students',
  COURSES: 'courses',
  TASKS: 'tasks',
  AVAILABILITY: 'availability',
  WORKLOAD_REPORTS: 'workloadReports',
  REFLECTIONS: 'reflections',
  SETTINGS: 'settings',
  GOALS: 'goals',
  SUPPORT_RESOURCES: 'supportResources',
  BOOKINGS: 'bookings',
  SHARES: 'shares',
  ADVISOR_RECS: 'advisorRecs',
  PROGRAMS: 'programs',
  CONTENTS: 'contents',
  NOTIFICATIONS: 'notifications'
};

// Default empty data
const DEFAULTS = {
  [STORES.STUDENTS]: [],
  [STORES.COURSES]: [],
  [STORES.TASKS]: [],
  [STORES.AVAILABILITY]: [],
  [STORES.WORKLOAD_REPORTS]: [],
  [STORES.REFLECTIONS]: [],
  [STORES.SETTINGS]: {},
  [STORES.GOALS]: [],
  [STORES.SUPPORT_RESOURCES]: [],
  [STORES.BOOKINGS]: [],
  [STORES.SHARES]: [],
  [STORES.ADVISOR_RECS]: [],
  [STORES.PROGRAMS]: [],
  [STORES.CONTENTS]: [],
  [STORES.NOTIFICATIONS]: []
};

/**
 * Base Repository Class
 */
class BaseRepository {
  constructor(storeKey) {
    this.storeKey = storeKey;
    this._cache = null;
    this._listeners = new Set();
  }

  /**
   * Get all items from storage (with caching)
   */
  getAll() {
    if (this._cache === null) {
      this._cache = getItem(this.storeKey, DEFAULTS[this.storeKey] || []);
    }
    return deepClone(this._cache);
  }

  /**
   * Get item by ID
   * @param {string} id - Item ID
   */
  getById(id) {
    const items = this.getAll();
    return deepClone(items.find(item => item.id === id || item.studentId === id || item.courseId === id || item.taskId === id || item.availabilityId === id || item.reportId === id || item.reflectionId === id)) || null;
  }

  /**
   * Find items matching predicate
   * @param {Function} predicate - Filter function
   */
  find(predicate) {
    const items = this.getAll();
    return deepClone(items.filter(predicate));
  }

  /**
   * Find first item matching predicate
   * @param {Function} predicate - Filter function
   */
  findOne(predicate) {
    const items = this.getAll();
    const found = items.find(predicate);
    return found ? deepClone(found) : null;
  }

  /**
   * Create new item
   * @param {Object} data - Item data (without ID)
   */
  create(data) {
    const items = this.getAll();
    const newItem = {
      ...data,
      id: data.id || generateId(),
      createdAt: data.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    items.push(newItem);
    this._save(items);
    this._notify('create', newItem);
    return deepClone(newItem);
  }

  /**
   * Update existing item
   * @param {string} id - Item ID
   * @param {Object} data - Partial data to update
   */
  update(id, data) {
    const items = this.getAll();
    const index = items.findIndex(item =>
      item.id === id ||
      item.studentId === id ||
      item.courseId === id ||
      item.taskId === id ||
      item.availabilityId === id ||
      item.reportId === id ||
      item.reflectionId === id
    );

    if (index === -1) return null;

    const updated = {
      ...items[index],
      ...data,
      updatedAt: new Date().toISOString()
    };
    items[index] = updated;
    this._save(items);
    this._notify('update', updated);
    return deepClone(updated);
  }

  /**
   * Delete item by ID
   * @param {string} id - Item ID
   */
  delete(id) {
    const items = this.getAll();
    const index = items.findIndex(item =>
      item.id === id ||
      item.studentId === id ||
      item.courseId === id ||
      item.taskId === id ||
      item.availabilityId === id ||
      item.reportId === id ||
      item.reflectionId === id
    );

    if (index === -1) return false;

    const deleted = items.splice(index, 1)[0];
    this._save(items);
    this._notify('delete', deleted);
    return true;
  }

  /**
   * Save items to storage and update cache
   * @param {Array} items - Items to save
   */
  _save(items) {
    setItem(this.storeKey, items);
    this._cache = deepClone(items);
  }

  /**
   * Invalidate cache (force reload on next getAll)
   */
  invalidateCache() {
    this._cache = null;
  }

  /**
   * Subscribe to changes
   * @param {Function} listener - Callback function
   * @returns {Function} Unsubscribe function
   */
  subscribe(listener) {
    this._listeners.add(listener);
    return () => this._listeners.delete(listener);
  }

  /**
   * Notify listeners of changes
   * @param {string} action - Action type (create, update, delete)
   * @param {Object} item - Affected item
   */
  _notify(action, item) {
    this._listeners.forEach(listener => {
      try {
        listener({ action, item, store: this.storeKey });
      } catch (e) {
        console.error('[Store] Listener error:', e);
      }
    });
  }

  /**
   * Count items
   */
  count() {
    return this.getAll().length;
  }

  /**
   * Clear all items
   */
  clear() {
    this._save([]);
    this._notify('clear', null);
  }
}

/**
 * Student Repository
 */
class StudentRepository extends BaseRepository {
  constructor() {
    super(STORES.STUDENTS);
  }

  getByEmail(email) {
    return this.findOne(s => s.email.toLowerCase() === email.toLowerCase());
  }

  getByStudentId(studentId) {
    return this.findOne(s => s.studentId === studentId);
  }

  authenticate(email, passwordHash) {
    const student = this.getByEmail(email);
    if (student && student.passwordHash === passwordHash) {
      return student;
    }
    return null;
  }
}

/**
 * Course Repository
 */
class CourseRepository extends BaseRepository {
  constructor() {
    super(STORES.COURSES);
  }

  getByStudent(studentId) {
    return this.find(c => c.studentId === studentId);
  }

  getByCode(studentId, courseCode) {
    return this.findOne(c => c.studentId === studentId && c.courseCode === courseCode);
  }

  hasTasks(courseId, taskRepo) {
    const tasks = taskRepo.find(t => t.courseId === courseId && t.status !== 'Completed');
    return tasks.length > 0;
  }
}

/**
 * Task Repository
 */
class TaskRepository extends BaseRepository {
  constructor() {
    super(STORES.TASKS);
  }

  getByStudent(studentId) {
    return this.find(t => t.studentId === studentId);
  }

  getByCourse(courseId) {
    return this.find(t => t.courseId === courseId);
  }

  getPending(studentId) {
    return this.find(t => t.studentId === studentId && t.status !== 'Completed');
  }

  getCompleted(studentId) {
    return this.find(t => t.studentId === studentId && t.status === 'Completed');
  }

  getOverdue(studentId, now = new Date()) {
    return this.find(t =>
      t.studentId === studentId &&
      t.status !== 'Completed' &&
      new Date(t.dueDate) < now
    );
  }

  getDueInWindow(studentId, windowStart, windowEnd) {
    return this.find(t => {
      if (t.studentId !== studentId || t.status === 'Completed') return false;
      const due = new Date(t.dueDate);
      return due >= windowStart && due <= windowEnd;
    });
  }

  getByStatus(studentId, status) {
    return this.find(t => t.studentId === studentId && t.status === status);
  }

  search(studentId, query) {
    const lowerQuery = query.toLowerCase();
    return this.find(t =>
      t.studentId === studentId &&
      (t.title.toLowerCase().includes(lowerQuery) ||
        t.description?.toLowerCase().includes(lowerQuery))
    );
  }

  filter(studentId, filters) {
    return this.find(t => {
      if (t.studentId !== studentId) return false;
      if (filters.courseId && t.courseId !== filters.courseId) return false;
      if (filters.status && t.status !== filters.status) return false;
      if (filters.priority && t.priority !== filters.priority) return false;
      return true;
    });
  }

  sort(tasks, sortBy = 'dueDate', sortOrder = 'asc') {
    const sorted = [...tasks];
    sorted.sort((a, b) => {
      let aVal = a[sortBy];
      let bVal = b[sortBy];

      if (sortBy === 'dueDate' || sortBy === 'createdAt') {
        aVal = new Date(aVal).getTime();
        bVal = new Date(bVal).getTime();
      }

      if (aVal < bVal) return sortOrder === 'asc' ? -1 : 1;
      if (aVal > bVal) return sortOrder === 'asc' ? 1 : -1;
      return 0;
    });
    return sorted;
  }
}

/**
 * Availability Repository
 */
class AvailabilityRepository extends BaseRepository {
  constructor() {
    super(STORES.AVAILABILITY);
  }

  getByStudent(studentId) {
    return this.find(a => a.studentId === studentId);
  }

  getOverlapping(studentId, periodStart, periodEnd) {
    return this.find(a => {
      if (a.studentId !== studentId) return false;
      const start = new Date(a.periodStart);
      const end = new Date(a.periodEnd);
      const windowStart = new Date(periodStart);
      const windowEnd = new Date(periodEnd);
      return start <= windowEnd && end >= windowStart;
    });
  }

  getForDate(studentId, date) {
    const target = new Date(date);
    target.setHours(0, 0, 0, 0);
    return this.find(a => {
      if (a.studentId !== studentId) return false;
      const start = new Date(a.periodStart);
      const end = new Date(a.periodEnd);
      start.setHours(0, 0, 0, 0);
      end.setHours(0, 0, 0, 0);
      return start <= target && end >= target;
    });
  }
}

/**
 * WorkloadReport Repository
 */
class WorkloadReportRepository extends BaseRepository {
  constructor() {
    super(STORES.WORKLOAD_REPORTS);
  }

  getByStudent(studentId) {
    return this.find(r => r.studentId === studentId);
  }

  getLatest(studentId, limit = 10) {
    const reports = this.getByStudent(studentId);
    return reports
      .sort((a, b) => new Date(b.analysisDate) - new Date(a.analysisDate))
      .slice(0, limit);
  }

  getByDateRange(studentId, startDate, endDate) {
    return this.find(r => {
      if (r.studentId !== studentId) return false;
      const date = new Date(r.analysisDate);
      return date >= startDate && date <= endDate;
    });
  }
}

/**
 * Reflection Repository
 */
class ReflectionRepository extends BaseRepository {
  constructor() {
    super(STORES.REFLECTIONS);
  }

  getByStudent(studentId) {
    return this.find(r => r.studentId === studentId);
  }

  getByWeek(studentId, weekStart) {
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekEnd.getDate() + 6);
    weekEnd.setHours(23, 59, 59, 999);
    return this.findOne(r => {
      if (r.studentId !== studentId) return false;
      const date = new Date(r.weekStart);
      return date >= weekStart && date <= weekEnd;
    });
  }

  getLatest(studentId, limit = 12) {
    const reflections = this.getByStudent(studentId);
    return reflections
      .sort((a, b) => new Date(b.weekStart) - new Date(a.weekStart))
      .slice(0, limit);
  }
}

/**
 * Settings Repository (singleton per user)
 * Stores settings as a single object (not an array like other repositories)
 */
class SettingsRepository extends BaseRepository {
  constructor() {
    super(STORES.SETTINGS);
  }

  /**
   * Get settings from storage as a single object
   * Handles both object and array (legacy bug) formats
   */
  get() {
    // Use parent's getAll to bypass our overridden getAll() and avoid recursion
    const stored = super.getAll();
    // If stored is an array (legacy bug), take first element
    // If stored is an object, use it directly
    // If null/undefined, return defaults
    if (Array.isArray(stored)) {
      return stored[0] ? deepClone(stored[0]) : this.getDefaults();
    }
    if (stored && typeof stored === 'object') {
      return deepClone(stored);
    }
    return this.getDefaults();
  }

  getDefaults() {
    return {
      analysisWindowDays: 7,
      thresholds: {
        ratioModerate: 75,
        ratioHigh: 100,
        collisionModerate: 2,
        collisionHigh: 3,
        collisionWindowHours: 48
      },
      notifications: {
        deadlineReminder: true,
        statusChangeAlert: true
      },
      theme: 'system',
      language: 'id'
    };
  }

  /**
   * Update settings - saves as single object to storage
   * Does NOT call super.create() or super.update() (those assume array storage)
   */
  update(settings) {
    const current = this.get();
    const merged = { ...current, ...settings };
    // Save directly as object (not array) using storage setItem
    setItem(this.storeKey, merged);
    // Invalidate cache so next getAll() fetches fresh
    this.invalidateCache();
    this._notify('update', merged);
    return deepClone(merged);
  }

  /**
   * Reset settings to defaults - saves as single object
   */
  reset() {
    const defaults = this.getDefaults();
    setItem(this.storeKey, defaults);
    this.invalidateCache();
    this._notify('update', defaults);
    return deepClone(defaults);
  }

  /**
   * Override getAll to return settings as object (not array)
   * This prevents parent methods from breaking if accidentally called
   */
  getAll() {
    return this.get();
  }
}

/**
 * Goal Repository
 */
class GoalRepository extends BaseRepository {
  constructor() {
    super(STORES.GOALS);
  }

  getByStudent(studentId) {
    return this.find(g => g.studentId === studentId);
  }
}

/**
 * SupportResource Repository
 */
class SupportResourceRepository extends BaseRepository {
  constructor() {
    super(STORES.SUPPORT_RESOURCES);
  }

  getActive() {
    return this.find(r => r.isActive === true);
  }
}

/**
 * Booking Repository
 */
class BookingRepository extends BaseRepository {
  constructor() {
    super(STORES.BOOKINGS);
  }

  getByStudent(studentId) {
    return this.find(b => b.studentId === studentId);
  }

  getByCounselor(counselorId) {
    return this.find(b => b.counselorId === counselorId);
  }

  getByStatus(status) {
    return this.find(b => b.status === status);
  }
}

/**
 * Share Repository
 */
class ShareRepository extends BaseRepository {
  constructor() {
    super(STORES.SHARES);
  }

  getByStudent(studentId) {
    return this.findOne(s => s.studentId === studentId);
  }

  upsertForStudent(studentId, config) {
    const existing = this.getByStudent(studentId);
    if (existing) {
      return this.update(existing.id, config);
    }
    return this.create({ studentId, ...config });
  }
}

/**
 * AdvisorRec Repository
 */
class AdvisorRecRepository extends BaseRepository {
  constructor() {
    super(STORES.ADVISOR_RECS);
  }

  getByStudent(studentId) {
    return this.find(r => r.studentId === studentId);
  }

  getByAdvisor(advisorId) {
    return this.find(r => r.advisorId === advisorId);
  }
}

/**
 * Program Repository
 */
class ProgramRepository extends BaseRepository {
  constructor() {
    super(STORES.PROGRAMS);
  }

  getActive() {
    return this.find(p => p.isActive === true);
  }
}

/**
 * Content Repository
 */
class ContentRepository extends BaseRepository {
  constructor() {
    super(STORES.CONTENTS);
  }

  getByType(type) {
    return this.find(c => c.type === type);
  }
}

/**
 * Notification Repository
 */
class NotificationRepository extends BaseRepository {
  constructor() {
    super(STORES.NOTIFICATIONS);
  }

  getByUser(userId) {
    return this.find(n => n.userId === userId);
  }

  markRead(id) {
    return this.update(id, { isRead: true, readAt: new Date().toISOString() });
  }

  markAllRead(userId) {
    const notifications = this.getByUser(userId);
    const unread = notifications.filter(n => !n.isRead);
    unread.forEach(n => this.update(n.id, { isRead: true, readAt: new Date().toISOString() }));
    return unread.length;
  }
}

// Singleton instances
export const studentRepo = new StudentRepository();
export const courseRepo = new CourseRepository();
export const taskRepo = new TaskRepository();
export const availabilityRepo = new AvailabilityRepository();
export const workloadReportRepo = new WorkloadReportRepository();
export const reflectionRepo = new ReflectionRepository();
export const settingsRepo = new SettingsRepository();
export const goalRepo = new GoalRepository();
export const supportResourceRepo = new SupportResourceRepository();
export const bookingRepo = new BookingRepository();
export const shareRepo = new ShareRepository();
export const advisorRecRepo = new AdvisorRecRepository();
export const programRepo = new ProgramRepository();
export const contentRepo = new ContentRepository();
export const notificationRepo = new NotificationRepository();

/**
 * Initialize all repositories (load cache)
 */
export function initStore() {
  // Pre-load all caches
  studentRepo.getAll();
  courseRepo.getAll();
  taskRepo.getAll();
  availabilityRepo.getAll();
  workloadReportRepo.getAll();
  reflectionRepo.getAll();
  settingsRepo.getAll();
  goalRepo.getAll();
  supportResourceRepo.getAll();
  bookingRepo.getAll();
  shareRepo.getAll();
  advisorRecRepo.getAll();
  programRepo.getAll();
  contentRepo.getAll();
  notificationRepo.getAll();

  console.log('[Store] Initialized all repositories');
}

/**
 * Clear all user data (for logout/reset)
 */
export function clearAllData() {
  studentRepo.clear();
  courseRepo.clear();
  taskRepo.clear();
  availabilityRepo.clear();
  workloadReportRepo.clear();
  reflectionRepo.clear();
  settingsRepo.clear();
  goalRepo.clear();
  supportResourceRepo.clear();
  bookingRepo.clear();
  shareRepo.clear();
  advisorRecRepo.clear();
  programRepo.clear();
  contentRepo.clear();
  notificationRepo.clear();
  console.log('[Store] All data cleared');
}

/**
 * Export all data for backup
 */
export function exportAllData() {
  return {
    students: studentRepo.getAll(),
    courses: courseRepo.getAll(),
    tasks: taskRepo.getAll(),
    availability: availabilityRepo.getAll(),
    workloadReports: workloadReportRepo.getAll(),
    reflections: reflectionRepo.getAll(),
    settings: settingsRepo.getAll(),
    goals: goalRepo.getAll(),
    supportResources: supportResourceRepo.getAll(),
    bookings: bookingRepo.getAll(),
    shares: shareRepo.getAll(),
    advisorRecs: advisorRecRepo.getAll(),
    programs: programRepo.getAll(),
    contents: contentRepo.getAll(),
    notifications: notificationRepo.getAll()
  };
}

/**
 * Import data from backup
 */
export function importAllData(data) {
  if (data.students) setItem(STORES.STUDENTS, data.students);
  if (data.courses) setItem(STORES.COURSES, data.courses);
  if (data.tasks) setItem(STORES.TASKS, data.tasks);
  if (data.availability) setItem(STORES.AVAILABILITY, data.availability);
  if (data.workloadReports) setItem(STORES.WORKLOAD_REPORTS, data.workloadReports);
  if (data.reflections) setItem(STORES.REFLECTIONS, data.reflections);
  if (data.settings) setItem(STORES.SETTINGS, data.settings);
  if (data.goals) setItem(STORES.GOALS, data.goals);
  if (data.supportResources) setItem(STORES.SUPPORT_RESOURCES, data.supportResources);
  if (data.bookings) setItem(STORES.BOOKINGS, data.bookings);
  if (data.shares) setItem(STORES.SHARES, data.shares);
  if (data.advisorRecs) setItem(STORES.ADVISOR_RECS, data.advisorRecs);
  if (data.programs) setItem(STORES.PROGRAMS, data.programs);
  if (data.contents) setItem(STORES.CONTENTS, data.contents);
  if (data.notifications) setItem(STORES.NOTIFICATIONS, data.notifications);

  // Invalidate all caches
  studentRepo.invalidateCache();
  courseRepo.invalidateCache();
  taskRepo.invalidateCache();
  availabilityRepo.invalidateCache();
  workloadReportRepo.invalidateCache();
  reflectionRepo.invalidateCache();
  settingsRepo.invalidateCache();
  goalRepo.invalidateCache();
  supportResourceRepo.invalidateCache();
  bookingRepo.invalidateCache();
  shareRepo.invalidateCache();
  advisorRecRepo.invalidateCache();
  programRepo.invalidateCache();
  contentRepo.invalidateCache();
  notificationRepo.invalidateCache();

  console.log('[Store] Data imported, caches invalidated');
}