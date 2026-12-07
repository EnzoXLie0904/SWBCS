/**
 * AOEWS Recommendation Model
 * Recommendation(recommendationId, description, category)
 */

export const RECOMMENDATION_CATEGORY = {
  GENERAL: 'general',
  PER_TASK: 'per_task',
  STUDY_PLAN: 'study_plan',
  PRIORITY: 'priority'
};

export class Recommendation {
  constructor(data = {}) {
    this.id = data.id || data.recommendationId || '';
    this.studentId = data.studentId || '';
    this.description = data.description || '';
    this.category = data.category || RECOMMENDATION_CATEGORY.GENERAL;
    this.riskLevel = data.riskLevel || 'LOW';
    this.relatedTaskId = data.relatedTaskId || null;
    this.metadata = data.metadata || {}; // For additional data like latestStartDate, priorityOrder, etc.
    this.createdAt = data.createdAt || new Date().toISOString();
    this.dismissed = data.dismissed || false;
  }

  validate() {
    const errors = [];
    if (!this.studentId) {
      errors.push('Student ID is required');
    }
    if (!this.description) {
      errors.push('Description is required');
    }
    if (!Object.values(RECOMMENDATION_CATEGORY).includes(this.category)) {
      errors.push('Invalid category');
    }
    return { valid: errors.length === 0, errors };
  }

  dismiss() {
    this.dismissed = true;
  }
}

export default Recommendation;