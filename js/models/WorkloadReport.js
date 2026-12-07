/**
 * AOEWS WorkloadReport Model
 * WorkloadReport(reportId, totalTaskHours, availableHours, workloadRatio, riskLevel, analysisDate)
 */

export const RISK_LEVELS = {
  LOW: 'LOW',
  MODERATE: 'MODERATE',
  HIGH: 'HIGH'
};

export class WorkloadReport {
  constructor(data = {}) {
    this.id = data.id || data.reportId || '';
    this.studentId = data.studentId || '';
    this.totalTaskHours = Number(data.totalTaskHours) || 0;
    this.availableHours = Number(data.availableHours) || 0;
    this.workloadRatio = data.workloadRatio !== null && data.workloadRatio !== undefined
      ? Number(data.workloadRatio)
      : null; // null means infinite (no available hours but has tasks)
    this.riskLevel = data.riskLevel || RISK_LEVELS.LOW;
    this.reasons = Array.isArray(data.reasons) ? data.reasons : [];
    this.collisionCount = Number(data.collisionCount) || 0;
    this.collisionDetails = data.collisionDetails || null;
    this.overdueTasks = Array.isArray(data.overdueTasks) ? data.overdueTasks : [];
    this.tasksInWindow = Array.isArray(data.tasksInWindow) ? data.tasksInWindow : [];
    this.analysisDate = data.analysisDate || new Date().toISOString();
    this.analysisWindowDays = Number(data.analysisWindowDays) || 7;
    this.thresholds = data.thresholds || {};
    this.createdAt = data.createdAt || new Date().toISOString();
  }

  validate() {
    const errors = [];
    if (!this.studentId) {
      errors.push('Student ID is required');
    }
    if (this.totalTaskHours < 0) {
      errors.push('Total task hours cannot be negative');
    }
    if (this.availableHours < 0) {
      errors.push('Available hours cannot be negative');
    }
    if (!Object.values(RISK_LEVELS).includes(this.riskLevel)) {
      errors.push('Invalid risk level');
    }
    if (this.analysisWindowDays < 1) {
      errors.push('Analysis window must be at least 1 day');
    }
    return { valid: errors.length === 0, errors };
  }

  get hasInfiniteRatio() {
    return this.workloadRatio === null && this.totalTaskHours > 0;
  }

  get ratioDisplay() {
    if (this.hasInfiniteRatio) return '∞%';
    if (this.workloadRatio === null) return 'N/A';
    return `${this.workloadRatio.toFixed(1)}%`;
  }

  get riskLevelLabel() {
    const labels = {
      [RISK_LEVELS.LOW]: 'Rendah',
      [RISK_LEVELS.MODERATE]: 'Sedang',
      [RISK_LEVELS.HIGH]: 'Tinggi'
    };
    return labels[this.riskLevel] || this.riskLevel;
  }

  get riskLevelDescription() {
    const descriptions = {
      [RISK_LEVELS.LOW]: 'Cerah',
      [RISK_LEVELS.MODERATE]: 'Berawan',
      [RISK_LEVELS.HIGH]: 'Badai'
    };
    return descriptions[this.riskLevel] || '';
  }
}

export default WorkloadReport;