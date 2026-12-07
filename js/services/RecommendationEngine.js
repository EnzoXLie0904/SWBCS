/**
 * AOEWS Recommendation Engine
 * Rule-based recommendations based on risk level and task analysis
 * No AI/ML - purely deterministic rules
 */

import { t } from '../i18n.js';
import { formatDate, formatHours, startOfDay } from '../utils/date.js';
import { analyzeWorkload, getTaskRecommendations, generateStudyPlan } from './WorkloadAnalyzer.js';

/**
 * Get general recommendation based on risk level
 * @param {string} riskLevel - Risk level: LOW, MODERATE, HIGH
 * @param {Object} analysis - Full analysis result
 * @returns {Object} General recommendation
 */
export function getGeneralRecommendation(riskLevel, analysis) {
  const recommendations = {
    LOW: {
      id: {
        title: 'Pertahankan jadwal belajar yang sudah direncanakan',
        description: 'Beban akademik Anda saat ini terkendali dengan baik. Lanjutkan pola belajar yang konsisten dan tetap pantau deadline mendatang.'
      },
      en: {
        title: 'Maintain your planned study schedule',
        description: 'Your academic workload is currently well-managed. Continue consistent study patterns and keep monitoring upcoming deadlines.'
      }
    },
    MODERATE: {
      id: {
        title: 'Prioritaskan tugas dengan deadline terdekat dan bagi pekerjaan ke beberapa sesi belajar',
        description: 'Beban akademik mulai menumpuk. Fokus pada tugas yang paling mendesak terlebih dahulu, dan pecah pekerjaan besar menjadi sesi-sesi belajar yang lebih kecil.'
      },
      en: {
        title: 'Prioritize tasks with nearest deadlines and split work into multiple study sessions',
        description: 'Academic workload is starting to pile up. Focus on most urgent tasks first, and break large work into smaller study sessions.'
      }
    },
    HIGH: {
      id: {
        title: 'Tinjau kembali jadwal mingguan, mulai tugas paling mendesak, pertimbangkan menyesuaikan alokasi waktu belajar',
        description: 'Beban akademik melebihi kapasitas waktu tersedia. Segera tinjau jadwal Anda, mulailah tugas yang paling kritis, dan pertimbangkan untuk menambah jam belajar atau mengurangi beban lain.'
      },
      en: {
        title: 'Review your weekly schedule, start most urgent tasks, consider adjusting study time allocation',
        description: 'Academic workload exceeds available time capacity. Immediately review your schedule, start the most critical tasks, and consider increasing study hours or reducing other commitments.'
      }
    }
  };

  const lang = recommendations[riskLevel]?.[t('').includes('Stay') ? 'en' : 'id'] || recommendations[riskLevel].id;
  const currentLang = t('appName') === 'AOEWS' ? 'id' : 'en'; // Simple detection
  const rec = recommendations[riskLevel]?.[currentLang] || recommendations[riskLevel].id;

  return {
    type: 'general',
    riskLevel,
    title: rec.title,
    description: rec.description,
    icon: getRiskIcon(riskLevel)
  };
}

/**
 * Get per-task recommendations
 * @param {Array} tasks - All tasks
 * @param {Object} analysis - Analysis result
 * @param {number} dailyCapacity - Average daily capacity
 * @returns {Array} Task recommendations
 */
export function getPerTaskRecommendations(tasks, analysis, dailyCapacity) {
  const taskRecs = getTaskRecommendations(analysis, tasks, dailyCapacity);

  return taskRecs.map(rec => ({
    ...rec,
    latestStartDateFormatted: formatDate(rec.latestStartDate),
    isUrgent: rec.daysNeeded <= 1,
    isOverdue: rec.dueDate < new Date(),
    recommendedAction: getTaskAction(rec)
  }));
}

/**
 * Get recommended action for a task
 * @param {Object} rec - Task recommendation
 * @returns {string} Action description
 */
function getTaskAction(rec) {
  if (rec.isOverdue) {
    return 'OVERDUE - Complete immediately';
  }
  if (rec.isUrgent) {
    return 'Start today - deadline approaching';
  }
  if (rec.daysNeeded <= 3) {
    return `Start by ${formatDate(rec.latestStartDate)}`;
  }
  return `Schedule before ${formatDate(rec.latestStartDate)}`;
}

/**
 * Generate study plan
 * @param {Array} tasks - All tasks
 * @param {Object} analysis - Analysis result
 * @param {number} dailyCapacity - Daily capacity
 * @param {number} windowDays - Analysis window
 * @returns {Array} Daily study plan
 */
export function getStudyPlan(tasks, analysis, dailyCapacity, windowDays = 7) {
  const taskRecs = getTaskRecommendations(analysis, tasks, dailyCapacity);
  const windowStart = startOfDay(new Date());

  return generateStudyPlan(taskRecs, dailyCapacity, windowStart, windowDays);
}

/**
 * Get risk level icon
 * @param {string} riskLevel - Risk level
 * @returns {string} Icon
 */
function getRiskIcon(riskLevel) {
  const icons = {
    LOW: '☀️',
    MODERATE: '⛅',
    HIGH: '⛈️'
  };
  return icons[riskLevel] || '❓';
}

/**
 * Get priority order for tasks
 * @param {Array} tasks - Tasks
 * @param {Object} analysis - Analysis result
 * @param {number} dailyCapacity - Daily capacity
 * @returns {Array} Tasks sorted by priority
 */
export function getPrioritizedTasks(tasks, analysis, dailyCapacity) {
  const taskRecs = getTaskRecommendations(analysis, tasks, dailyCapacity);

  return taskRecs.sort((a, b) => a.priorityOrder - b.priorityOrder);
}

/**
 * Get all recommendations combined
 * @param {Object} options - Options
 * @returns {Object} Complete recommendations
 */
export function getAllRecommendations(options = {}) {
  const {
    tasks = [],
    availability = [],
    analysis = null,
    now = new Date(),
    windowDays = 7
  } = options;

  // Run analysis if not provided
  const workloadAnalysis = analysis || analyzeWorkload({ tasks, availability, now, windowDays });

  // Calculate daily capacity
  const totalAvailable = workloadAnalysis.availableHours;
  const dailyCapacity = totalAvailable > 0 ? totalAvailable / windowDays : 0;

  return {
    general: getGeneralRecommendation(workloadAnalysis.riskLevel, workloadAnalysis),
    perTask: getPerTaskRecommendations(tasks, workloadAnalysis, dailyCapacity),
    studyPlan: getStudyPlan(tasks, workloadAnalysis, dailyCapacity, windowDays),
    prioritizedTasks: getPrioritizedTasks(tasks, workloadAnalysis, dailyCapacity),
    analysis: workloadAnalysis
  };
}

/**
 * Format study plan for display
 * @param {Array} studyPlan - Study plan from generateStudyPlan
 * @returns {Array} Formatted plan
 */
export function formatStudyPlan(studyPlan) {
  return studyPlan.map(day => ({
    date: day.date,
    dateFormatted: formatDate(day.date, { weekday: 'short', day: 'numeric', month: 'short' }),
    tasks: day.tasks.map(t => ({
      ...t,
      hoursFormatted: formatHours(t.hours)
    })),
    totalHours: day.totalHours,
    totalHoursFormatted: formatHours(day.totalHours)
  }));
}

/**
 * Get recommendation summary for dashboard
 * @param {Object} analysis - Analysis result
 * @returns {Object} Summary
 */
export function getDashboardSummary(analysis) {
  const riskInfo = {
    LOW: { color: 'low', label: 'Rendah', desc: 'Cerah' },
    MODERATE: { color: 'moderate', label: 'Sedang', desc: 'Berawan' },
    HIGH: { color: 'high', label: 'Tinggi', desc: 'Badai' }
  };

  const info = riskInfo[analysis.riskLevel] || riskInfo.LOW;
  const mainReason = analysis.reasons[0] || '';

  return {
    riskLevel: analysis.riskLevel,
    color: info.color,
    label: info.label,
    description: info.desc,
    mainReason,
    reasonCount: analysis.reasons.length,
    collisionCount: analysis.collisionCount,
    ratio: analysis.workloadRatio
  };
}

/**
 * Get recommendations array for dashboard (backwards compatibility)
 * @param {Object} analysis - Analysis result
 * @param {Array} tasks - All tasks
 * @param {Array} courses - All courses
 * @param {Array} availability - Availability records
 * @param {Object} settings - Settings
 * @returns {Array} Array of recommendations
 */
export function getRecommendations(analysis, tasks, courses, availability, settings) {
  const recommendations = [];

  // Add general recommendation
  const general = getGeneralRecommendation(analysis.riskLevel, analysis);
  recommendations.push(general);

  // Add collision recommendation if applicable
  if (analysis.collisionCount >= 2) {
    recommendations.push({
      type: 'collision',
      title: analysis.collisionCount >= 3 ? t('recCollisionHigh') : t('recCollisionModerate'),
      description: t('recCollisionDesc', { count: analysis.collisionCount, hours: settings.thresholds?.collisionWindowHours || 48 }),
      priority: analysis.collisionCount >= 3 ? 'high' : 'medium',
      action: 'view-analysis',
      actionLabel: t('viewAnalysis')
    });
  }

  // Add overdue recommendation if applicable
  if (analysis.overdueTasks && analysis.overdueTasks.length > 0) {
    recommendations.push({
      type: 'overdue',
      title: t('recOverdue'),
      description: t('recOverdueDesc', { count: analysis.overdueTasks.length }),
      priority: 'high',
      action: 'view-tasks',
      actionLabel: t('viewTasks')
    });
  }

  // Add availability recommendation if no availability
  if (analysis.availableHours === 0 && analysis.totalTaskHours > 0) {
    recommendations.push({
      type: 'availability',
      title: t('recNoAvailability'),
      description: t('recNoAvailabilityDesc'),
      priority: 'high',
      action: 'view-availability',
      actionLabel: t('setAvailability')
    });
  }

  // Add ratio recommendation
  if (analysis.workloadRatio !== null) {
    if (analysis.workloadRatio >= (settings.thresholds?.ratioHigh || 100)) {
      recommendations.push({
        type: 'ratio_high',
        title: t('recRatioHigh'),
        description: t('recRatioHighDesc', { ratio: Math.round(analysis.workloadRatio) }),
        priority: 'high',
        action: 'view-availability',
        actionLabel: t('adjustAvailability')
      });
    } else if (analysis.workloadRatio >= (settings.thresholds?.ratioModerate || 75)) {
      recommendations.push({
        type: 'ratio_moderate',
        title: t('recRatioModerate'),
        description: t('recRatioModerateDesc', { ratio: Math.round(analysis.workloadRatio) }),
        priority: 'medium',
        action: 'view-availability',
        actionLabel: t('adjustAvailability')
      });
    }
  }

  return recommendations;
}