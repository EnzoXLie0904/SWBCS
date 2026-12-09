/**
 * AOEWS Workload Analyzer
 * Core algorithm for calculating academic workload and early warnings
 * Implements exact specification from project requirements
 */

import { settingsRepo } from '../store.js';
import { formatHours, fmtHours, startOfDay, endOfDay, addDays, diffHours, isSameDay, getDatesInRange } from '../utils/date.js';

/**
 * Parse ISO date string (YYYY-MM-DD) as local date (not UTC)
 * @param {string} isoDate - Date string in YYYY-MM-DD format
 * @returns {Date} Local date at midnight
 */
function parseLocalDate(isoDate) {
  const [year, month, day] = isoDate.split('-').map(Number);
  return new Date(year, month - 1, day);
}

/**
 * Default thresholds (can be overridden by Admin settings)
 */
const DEFAULT_THRESHOLDS = {
  ratioModerate: 75,      // Ratio >= 75% = Moderate
  ratioHigh: 100,         // Ratio > 100% = High
  collisionModerate: 2,   // Collision >= 2 = Moderate
  collisionHigh: 3,       // Collision >= 3 = High
  collisionWindowHours: 48, // Sliding window in hours
  analysisWindowDays: 7   // Default analysis window
};

/**
 * Get current thresholds from settings
 * @returns {Object} Current thresholds
 */
function getThresholds() {
  const settings = settingsRepo.get();
  return {
    ratioModerate: settings.thresholds?.ratioModerate ?? DEFAULT_THRESHOLDS.ratioModerate,
    ratioHigh: settings.thresholds?.ratioHigh ?? DEFAULT_THRESHOLDS.ratioHigh,
    collisionModerate: settings.thresholds?.collisionModerate ?? DEFAULT_THRESHOLDS.collisionModerate,
    collisionHigh: settings.thresholds?.collisionHigh ?? DEFAULT_THRESHOLDS.collisionHigh,
    collisionWindowHours: settings.thresholds?.collisionWindowHours ?? DEFAULT_THRESHOLDS.collisionWindowHours,
    analysisWindowDays: settings.analysisWindowDays ?? DEFAULT_THRESHOLDS.analysisWindowDays
  };
}

/**
 * Calculate remaining hours for a task
 * @param {Object} task - Task object
 * @returns {number} Remaining hours (min 0)
 */
function calculateRemainingHours(task) {
  if (task.status === 'Completed') return 0;
  const estimated = Number(task.estimatedHours) || 0;
  const actual = Number(task.actualHours) || 0;
  return Math.max(estimated - actual, 0);
}

/**
 * Check if task is overdue
 * @param {Object} task - Task object
 * @param {Date} now - Current time
 * @returns {boolean}
 */
function isOverdue(task, now) {
  if (task.status === 'Completed') return false;
  const due = startOfDay(parseLocalDate(task.dueDate.split('T')[0]));
  return due < startOfDay(now);
}

/**
 * Check if task due date falls within window
 * @param {Object} task - Task object
 * @param {Date} windowStart - Window start
 * @param {Date} windowEnd - Window end
 * @returns {boolean}
 */
function isDueInWindow(task, windowStart, windowEnd) {
  if (task.status === 'Completed') return false;
  const due = startOfDay(parseLocalDate(task.dueDate.split('T')[0]));
  return due >= windowStart && due <= windowEnd;
}

/**
 * Calculate total task hours for pending tasks in window + overdue
 * @param {Array} tasks - Array of task objects
 * @param {Date} now - Current time
 * @param {number} windowDays - Analysis window in days
 * @returns {Object} { totalTaskHours, overdueTasks, tasksInWindow }
 */
function calculateTaskHours(tasks, now, windowDays) {
  const windowStart = startOfDay(now);
  const windowEnd = endOfDay(addDays(now, windowDays));

  let totalTaskHours = 0;
  const overdueTasks = [];
  const tasksInWindow = [];

  tasks.forEach(task => {
    const remaining = calculateRemainingHours(task);
    if (remaining <= 0) return;

    if (isOverdue(task, now)) {
      totalTaskHours += remaining;
      overdueTasks.push({
        ...task,
        remainingHours: remaining
      });
    } else if (isDueInWindow(task, windowStart, windowEnd)) {
      totalTaskHours += remaining;
      tasksInWindow.push({
        ...task,
        remainingHours: remaining
      });
    }
  });

  return { totalTaskHours, overdueTasks, tasksInWindow };
}

/**
 * Calculate available hours from availability records
 * @param {Array} availability - Array of availability records
 * @param {Date} now - Current time
 * @param {number} windowDays - Analysis window in days
 * @returns {number} Available hours (prorated)
 */
function calculateAvailableHours(availability, now, windowDays) {
  const windowStart = startOfDay(now);
  const windowEnd = endOfDay(addDays(now, windowDays));

  let totalHours = 0;

  availability.forEach(record => {
    const recordStart = startOfDay(parseLocalDate(record.periodStart));
    const recordEnd = endOfDay(parseLocalDate(record.periodEnd));

    // Check overlap
    const overlapStart = new Date(Math.max(recordStart, windowStart));
    const overlapEnd = new Date(Math.min(recordEnd, windowEnd));

    if (overlapStart <= overlapEnd) {
      const overlapDays = Math.ceil((overlapEnd - overlapStart) / (1000 * 60 * 60 * 24)) + 1;
      const recordDays = Math.ceil((recordEnd - recordStart) / (1000 * 60 * 60 * 24)) + 1;

      // Prorate hours based on overlap ratio
      const proratedHours = (record.availableHours / recordDays) * overlapDays;
      totalHours += proratedHours;
    }
  });

  return totalHours;
}

/**
 * Detect deadline collision using sliding window
 * @param {Array} tasks - Pending tasks (not completed)
 * @param {number} windowHours - Sliding window in hours (default 48)
 * @returns {Object} { maxCollisions, collisionDetails }
 */
function detectDeadlineCollision(tasks, windowHours = 48) {
  // Filter pending tasks with due dates
  const pendingTasks = tasks
    .filter(t => t.status !== 'Completed' && t.dueDate)
    .map(t => ({
      ...t,
      dueDate: new Date(t.dueDate),
      remainingHours: calculateRemainingHours(t)
    }))
    .sort((a, b) => a.dueDate - b.dueDate);

  if (pendingTasks.length < 2) {
    return { maxCollisions: 0, collisionDetails: [] };
  }

  let maxCollisions = 0;
  let worstWindow = null;

  // Sliding window: check each task as window start
  for (let i = 0; i < pendingTasks.length; i++) {
    const windowStart = pendingTasks[i].dueDate;
    const windowEnd = new Date(windowStart.getTime() + windowHours * 60 * 60 * 1000);

    const tasksInWindow = pendingTasks.filter(t =>
      t.dueDate >= windowStart && t.dueDate <= windowEnd
    );

    if (tasksInWindow.length > maxCollisions) {
      maxCollisions = tasksInWindow.length;
      worstWindow = {
        start: windowStart,
        end: windowEnd,
        tasks: tasksInWindow.map(t => ({
          id: t.id || t.taskId,
          title: t.title,
          dueDate: t.dueDate,
          remainingHours: t.remainingHours,
          priority: t.priority
        }))
      };
    }
  }

  return {
    maxCollisions,
    collisionDetails: worstWindow ? {
      windowStart: worstWindow.start,
      windowEnd: worstWindow.end,
      taskCount: worstWindow.tasks.length,
      tasks: worstWindow.tasks
    } : null
  };
}

/**
 * Determine risk level based on ratio and collision
 * @param {number} workloadRatio - Workload ratio percentage
 * @param {number} collisionCount - Max collisions in window
 * @param {Object} thresholds - Threshold config
 * @returns {string} Risk level: 'LOW', 'MODERATE', 'HIGH'
 */
function determineRiskLevel(workloadRatio, collisionCount, thresholds) {
  const { ratioHigh, ratioModerate, collisionHigh, collisionModerate } = thresholds;

  // HIGH: ratio > 100% OR collision >= 3
  if (workloadRatio > ratioHigh || collisionCount >= collisionHigh) {
    return 'HIGH';
  }

  // MODERATE: ratio 75-100% OR collision == 2
  if ((workloadRatio >= ratioModerate && workloadRatio <= ratioHigh) || collisionCount >= collisionModerate) {
    return 'MODERATE';
  }

  // LOW: ratio < 75% AND collision <= 1
  return 'LOW';
}

/**
 * Generate human-readable reasons for the risk level
 * @param {Object} params - Analysis parameters
 * @returns {Array<string>} Array of reason strings
 */
function generateReasons(params) {
  const { totalTaskHours, availableHours, workloadRatio, collisionCount, collisionDetails, overdueTasks, thresholds } = params;
  const reasons = [];

  // Ratio reason
  if (availableHours > 0) {
    const ratioText = `${fmtHours(totalTaskHours)} vs ${fmtHours(availableHours)} (${workloadRatio.toFixed(1)}%)`;
    if (workloadRatio > thresholds.ratioHigh) {
      reasons.push(`ratio_high:${ratioText}:${thresholds.ratioHigh}`);
    } else if (workloadRatio >= thresholds.ratioModerate) {
      reasons.push(`ratio_moderate:${ratioText}:${thresholds.ratioModerate}`);
    } else {
      reasons.push(`ratio_low:${ratioText}:${thresholds.ratioModerate}`);
    }
  } else if (totalTaskHours > 0) {
    reasons.push(`no_availability:${fmtHours(totalTaskHours)}`);
  }

  // Collision reason - store as structured data for i18n
  if (collisionCount >= thresholds.collisionModerate) {
    const taskNames = collisionDetails.tasks.slice(0, 2).map(t => t.title).join(', ');
    const more = collisionDetails.tasks.length > 2 ? '...' : '';
    reasons.push(`collision:${collisionCount}:${thresholds.collisionWindowHours}:${taskNames}${more}`);
  }

  // Overdue reason
  if (overdueTasks.length > 0) {
    reasons.push(`overdue:${overdueTasks.length}`);
  }

  // No tasks reason
  if (totalTaskHours === 0 && overdueTasks.length === 0) {
    reasons.push('no_tasks');
  }

  return reasons;
}

/**
 * Main analysis function
 * @param {Object} options - Analysis options
 * @returns {Object} Complete analysis result
 */
export function analyzeWorkload(options = {}) {
  const {
    tasks = [],
    availability = [],
    now = new Date(),
    windowDays = null
  } = options;

  const thresholds = getThresholds();
  const analysisWindow = windowDays ?? thresholds.analysisWindowDays;

  // Calculate task hours
  const { totalTaskHours, overdueTasks, tasksInWindow } = calculateTaskHours(tasks, now, analysisWindow);

  // Calculate available hours
  const availableHours = calculateAvailableHours(availability, now, analysisWindow);

  // Calculate ratio
  let workloadRatio = 0;
  if (availableHours > 0) {
    workloadRatio = (totalTaskHours / availableHours) * 100;
  } else if (totalTaskHours > 0) {
    workloadRatio = Infinity; // Will be treated as HIGH
  }

  // Detect collision
  const allPendingTasks = tasks.filter(t => t.status !== 'Completed');
  const { maxCollisions, collisionDetails } = detectDeadlineCollision(allPendingTasks, thresholds.collisionWindowHours);

  // Determine risk level
  const riskLevel = determineRiskLevel(workloadRatio, maxCollisions, thresholds);

  // Generate reasons
  const reasons = generateReasons({
    totalTaskHours,
    availableHours,
    workloadRatio: workloadRatio === Infinity ? 999 : workloadRatio,
    collisionCount: maxCollisions,
    collisionDetails,
    overdueTasks,
    thresholds
  });

  return {
    // Core metrics
    totalTaskHours,
    availableHours,
    workloadRatio: workloadRatio === Infinity ? null : Math.round(workloadRatio * 10) / 10,
    riskLevel,

    // Details
    reasons,
    collisionCount: maxCollisions,
    collisionDetails,
    overdueTasks,
    tasksInWindow,

    // Metadata
    analysisDate: now.toISOString(),
    analysisWindowDays: analysisWindow,
    thresholds: { ...thresholds },

    // For debugging
    _debug: {
      pendingTaskCount: allPendingTasks.length,
      availabilityRecordCount: availability.length
    }
  };
}

/**
 * Get workload status label for display
 * @param {string} riskLevel - Risk level
 * @param {string} lang - Language
 * @returns {Object} { label, description, icon }
 */
export function getStatusInfo(riskLevel, lang = 'id') {
  const labels = {
    id: {
      LOW: { label: 'Rendah', description: 'Cerah', icon: '☀️' },
      MODERATE: { label: 'Sedang', description: 'Berawan', icon: '⛅' },
      HIGH: { label: 'Tinggi', description: 'Badai', icon: '⛈️' }
    },
    en: {
      LOW: { label: 'Low', description: 'Clear', icon: '☀️' },
      MODERATE: { label: 'Moderate', description: 'Cloudy', icon: '⛅' },
      HIGH: { label: 'High', description: 'Storm', icon: '⛈️' }
    }
  };
  return labels[lang]?.[riskLevel] || labels.id[riskLevel];
}

/**
 * Calculate daily workload breakdown for chart
 * @param {Array} tasks - Tasks
 * @param {Array} availability - Availability
 * @param {Date} now - Current date
 * @param {number} windowDays - Window days
 * @returns {Array} Daily data [{ date, workload, capacity, label }]
 */
export function getDailyBreakdown(tasks, availability, now, windowDays) {
  const dates = getDatesInRange(startOfDay(now), addDays(now, windowDays - 1));
  const result = [];

  dates.forEach(date => {
    // Workload for this day
    let dayWorkload = 0;
    tasks.forEach(task => {
      if (task.status === 'Completed') return;
      const due = startOfDay(new Date(task.dueDate));
      if (isSameDay(due, date)) {
        dayWorkload += calculateRemainingHours(task);
      }
    });

    // Capacity for this day
    let dayCapacity = 0;
    availability.forEach(record => {
      const recStart = startOfDay(new Date(record.periodStart));
      const recEnd = endOfDay(new Date(record.periodEnd));
      if (date >= recStart && date <= recEnd) {
        const recDays = Math.ceil((recEnd - recStart) / (1000 * 60 * 60 * 24)) + 1;
        dayCapacity += record.availableHours / recDays;
      }
    });

    result.push({
      date,
      workload: Math.round(dayWorkload * 10) / 10,
      capacity: Math.round(dayCapacity * 10) / 10,
      label: date.toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' })
    });
  });

  return result;
}

/**
 * Get per-task recommendations
 * @param {Object} analysis - Analysis result
 * @param {Array} tasks - All tasks
 * @param {number} dailyCapacity - Average daily capacity
 * @returns {Array} Task recommendations
 */
export function getTaskRecommendations(analysis, tasks, dailyCapacity) {
  const pendingTasks = tasks
    .filter(t => t.status !== 'Completed')
    .map(t => ({
      ...t,
      remainingHours: calculateRemainingHours(t),
      dueDate: new Date(t.dueDate)
    }))
    .sort((a, b) => a.dueDate - b.dueDate);

  return pendingTasks.map((task, index) => {
    // Latest start date = due date - remaining hours / daily capacity
    const daysNeeded = Math.ceil(task.remainingHours / Math.max(dailyCapacity, 0.5));
    const latestStart = new Date(task.dueDate);
    latestStart.setDate(latestStart.getDate() - daysNeeded);

    // Priority score: combine due date urgency and priority
    const hoursUntilDue = diffHours(new Date(), task.dueDate);
    const priorityWeight = { high: 3, medium: 2, low: 1 }[task.priority] || 1;
    const urgencyScore = priorityWeight * 10 + Math.max(0, 100 - hoursUntilDue);

    return {
      taskId: task.id || task.taskId,
      title: task.title,
      courseId: task.courseId,
      dueDate: task.dueDate,
      remainingHours: task.remainingHours,
      priority: task.priority,
      latestStartDate: latestStart,
      daysNeeded,
      priorityOrder: index + 1,
      urgencyScore
    };
  });
}

/**
 * Generate suggested study plan
 * @param {Array} taskRecommendations - Task recommendations
 * @param {number} dailyCapacity - Daily capacity in hours
 * @param {Date} windowStart - Window start
 * @param {number} windowDays - Window days
 * @returns {Array} Daily plan [{ date, tasks: [{ taskId, hours }] }]
 */
export function generateStudyPlan(taskRecommendations, dailyCapacity, windowStart, windowDays) {
  const plan = [];
  const dates = getDatesInRange(windowStart, addDays(windowStart, windowDays - 1));

  // Sort by priority order
  const sortedTasks = [...taskRecommendations].sort((a, b) => a.priorityOrder - b.priorityOrder);

  // Remaining hours per task
  const remaining = new Map();
  sortedTasks.forEach(t => remaining.set(t.taskId, t.remainingHours));

  dates.forEach(date => {
    let dayCapacity = dailyCapacity;
    const dayTasks = [];

    sortedTasks.forEach(task => {
      const taskRemaining = remaining.get(task.taskId) || 0;
      if (taskRemaining <= 0) return;
      if (dayCapacity <= 0) return;

      // Check if task is due on or before this date
      if (task.dueDate < date) return; // Already overdue

      const allocate = Math.min(taskRemaining, dayCapacity);
      dayTasks.push({
        taskId: task.taskId,
        title: task.title,
        hours: allocate,
        priority: task.priority
      });

      remaining.set(task.taskId, taskRemaining - allocate);
      dayCapacity -= allocate;
    });

    if (dayTasks.length > 0) {
      plan.push({
        date,
        tasks: dayTasks,
        totalHours: dayTasks.reduce((sum, t) => sum + t.hours, 0)
      });
    }
  });

  return plan;
}

export { DEFAULT_THRESHOLDS, getThresholds, calculateRemainingHours, detectDeadlineCollision, determineRiskLevel };