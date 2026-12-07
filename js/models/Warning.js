/**
 * AOEWS Warning Model
 * Warning(warningId, message, severity, createdAt)
 */

export const WARNING_SEVERITY = {
  INFO: 'info',
  WARNING: 'warning',
  CRITICAL: 'critical'
};

export class Warning {
  constructor(data = {}) {
    this.id = data.id || data.warningId || '';
    this.studentId = data.studentId || '';
    this.message = data.message || '';
    this.severity = data.severity || WARNING_SEVERITY.WARNING;
    this.type = data.type || 'general'; // 'general', 'collision', 'ratio', 'overdue', 'availability'
    this.relatedTaskIds = Array.isArray(data.relatedTaskIds) ? data.relatedTaskIds : [];
    this.createdAt = data.createdAt || new Date().toISOString();
    this.acknowledged = data.acknowledged || false;
    this.acknowledgedAt = data.acknowledgedAt || null;
  }

  validate() {
    const errors = [];
    if (!this.studentId) {
      errors.push('Student ID is required');
    }
    if (!this.message) {
      errors.push('Message is required');
    }
    if (!Object.values(WARNING_SEVERITY).includes(this.severity)) {
      errors.push('Invalid severity');
    }
    return { valid: errors.length === 0, errors };
  }

  acknowledge() {
    this.acknowledged = true;
    this.acknowledgedAt = new Date().toISOString();
  }
}

export default Warning;