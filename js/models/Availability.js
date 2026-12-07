/**
 * AOEWS Availability Model
 * Availability(availabilityId, periodStart, periodEnd, availableHours)
 */

export class Availability {
  constructor(data = {}) {
    this.id = data.id || data.availabilityId || '';
    this.studentId = data.studentId || '';
    this.periodStart = data.periodStart || ''; // ISO date string (YYYY-MM-DD)
    this.periodEnd = data.periodEnd || ''; // ISO date string (YYYY-MM-DD)
    this.availableHours = Number(data.availableHours) || 0;
    this.createdAt = data.createdAt || new Date().toISOString();
    this.updatedAt = data.updatedAt || new Date().toISOString();
  }

  validate() {
    const errors = [];
    if (!this.studentId) {
      errors.push('Student ID is required');
    }
    if (!this.periodStart) {
      errors.push('Period start is required');
    }
    if (!this.periodEnd) {
      errors.push('Period end is required');
    }
    if (this.periodStart && this.periodEnd) {
      const start = new Date(this.periodStart);
      const end = new Date(this.periodEnd);
      if (isNaN(start.getTime()) || isNaN(end.getTime())) {
        errors.push('Invalid date format');
      } else if (start > end) {
        errors.push('Period start must be before period end');
      }
    }
    if (this.availableHours < 0) {
      errors.push('Available hours cannot be negative');
    }
    return { valid: errors.length === 0, errors };
  }

  get durationDays() {
    const start = new Date(this.periodStart);
    const end = new Date(this.periodEnd);
    if (isNaN(start.getTime()) || isNaN(end.getTime())) return 0;
    return Math.ceil((end - start) / (1000 * 60 * 60 * 24)) + 1;
  }

  get hoursPerDay() {
    const days = this.durationDays;
    return days > 0 ? this.availableHours / days : 0;
  }

  overlaps(periodStart, periodEnd) {
    const start = new Date(this.periodStart);
    const end = new Date(this.periodEnd);
    const otherStart = new Date(periodStart);
    const otherEnd = new Date(periodEnd);
    return start <= otherEnd && end >= otherStart;
  }

  getOverlapDays(periodStart, periodEnd) {
    const start = new Date(Math.max(new Date(this.periodStart), new Date(periodStart)));
    const end = new Date(Math.min(new Date(this.periodEnd), new Date(periodEnd)));
    if (start > end) return 0;
    return Math.ceil((end - start) / (1000 * 60 * 60 * 24)) + 1;
  }
}

export default Availability;