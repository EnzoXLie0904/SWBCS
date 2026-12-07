/**
 * AOEWS Analysis View
 * Step-by-step calculation breakdown, window selector (7/14 days), print button
 */

import { t } from '../i18n.js';
import { navigate } from '../router.js';
import { getSession } from '../storage.js';
import { taskRepo, courseRepo, availabilityRepo, settingsRepo, workloadReportRepo } from '../store.js';
import { analyzeWorkload, calculateRemainingHours, detectDeadlineCollision, getDailyBreakdown, DEFAULT_THRESHOLDS } from '../services/WorkloadAnalyzer.js';
import { addDays, startOfDay, endOfDay, formatDate, formatDateTime } from '../utils/date.js';
import { showToast } from '../ui.js';
import { renderGauge, renderBarChart, renderHeatmap } from '../charts.js';

let currentWindowDays = 7;

export async function render(container, route) {
  const session = getSession();
  const studentId = session?.user?.studentId;
  
  if (!studentId) {
    navigate('/login');
    return;
  }

  const tasks = taskRepo.getByStudent(studentId);
  const courses = courseRepo.getByStudent(studentId);
  const availability = availabilityRepo.getByStudent(studentId);
  const settings = settingsRepo.getAll();
  
  currentWindowDays = settings.analysisWindowDays || 7;
  const now = new Date();
  
  // Analyze workload
  const analysis = analyzeWorkload({ tasks, availability, now, windowDays: currentWindowDays });
  const dailyBreakdown = getDailyBreakdown(tasks, availability, now, currentWindowDays);
  const collision = detectDeadlineCollision(tasks, settings.thresholds?.collisionWindowHours || 48);

  container.innerHTML = `
    <div class="analysis-page">
      <!-- Header -->
      <header class="page-header d-flex flex-wrap justify-between align-items-center gap-4">
        <div>
          <h1 class="page-title">${t('workloadAnalysis')}</h1>
          <p class="page-subtitle">${t('analysisSubtitle')}</p>
        </div>
        <div class="page-actions d-flex gap-2">
          <button class="btn btn-secondary" data-action="print" id="print-btn">
            <svg class="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polyline points="6 9 6 2 18 2 18 9"></polyline><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path><rect x="6" y="14" width="12" height="8"></rect></svg>
            ${t('print')}
          </button>
          <button class="btn btn-primary" data-action="save-report">
            <svg class="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"></path><polyline points="17 21 17 13 7 13 7 21"></polyline><polyline points="7 3 7 8 15 8"></polyline></svg>
            ${t('saveReport')}
          </button>
        </div>
      </header>

      <!-- Window Selector -->
      <div class="analysis-window-selector card">
        <div class="window-selector-content d-flex flex-wrap align-items-center gap-4">
          <span class="window-selector-label">${t('analysisWindow')}:</span>
          <div class="window-selector-buttons" role="radiogroup" aria-label="${t('analysisWindow')}">
            <button role="radio" class="window-btn ${currentWindowDays === 7 ? 'active' : ''}" data-window="7" aria-checked="${currentWindowDays === 7}">${t('window7Days')}</button>
            <button role="radio" class="window-btn ${currentWindowDays === 14 ? 'active' : ''}" data-window="14" aria-checked="${currentWindowDays === 14}">${t('window14Days')}</button>
          </div>
          <span class="window-selector-date">${t('analysisAsOf', { date: formatDateTime(now) })}</span>
        </div>
      </div>

      <!-- Risk Summary -->
      <section class="analysis-summary" aria-labelledby="risk-summary-title">
        <div class="summary-grid">
          <div class="summary-gauge">
            <h2 id="risk-summary-title" class="summary-title">${t('riskAssessment')}</h2>
            <div id="analysis-gauge" class="gauge-wrapper large" role="img" aria-label="${t('workloadGaugeLabel', { level: t(`risk${analysis.riskLevel}`), ratio: analysis.workloadRatio !== null ? Math.round(analysis.workloadRatio) + '%' : t('infinite') })}"></div>
            <div class="risk-badge-container">
              <span class="risk-badge risk-${analysis.riskLevel.toLowerCase()} large">${t(`risk${analysis.riskLevel}`)}</span>
            </div>
            <p class="summary-ratio">${t('workloadRatioLabel')}: <strong>${analysis.workloadRatio !== null ? Math.round(analysis.workloadRatio) + '%' : t('infinite')}</strong></p>
          </div>
          <div class="summary-stats">
            <div class="summary-stat">
              <span class="summary-stat-value">${analysis.totalTaskHours}h</span>
              <span class="summary-stat-label">${t('totalTaskHours')}</span>
            </div>
            <div class="summary-stat">
              <span class="summary-stat-value">${analysis.availableHours}h</span>
              <span class="summary-stat-label">${t('availableHours')}</span>
            </div>
            <div class="summary-stat">
              <span class="summary-stat-value">${analysis.collisionCount}</span>
              <span class="summary-stat-label">${t('deadlineCollisions')}</span>
            </div>
            <div class="summary-stat">
              <span class="summary-stat-value">${analysis.overdueTasks.length}</span>
              <span class="summary-stat-label">${t('overdueTasks')}</span>
            </div>
          </div>
        </div>
      </section>

      <!-- Reasons -->
      <section class="card" aria-labelledby="reasons-title">
        <header class="card-header">
          <h3 id="reasons-title" class="card-title">${t('riskReasons')}</h3>
        </header>
        <div class="card-body">
          <ul class="reasons-list" role="list">
            ${analysis.reasons.map(reason => `
              <li class="reason-item">
                <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>
                <span>${reason}</span>
              </li>
            `).join('')}
          </ul>
        </div>
      </section>

      <!-- Calculation Breakdown -->
      <section class="card" aria-labelledby="breakdown-title">
        <header class="card-header">
          <h3 id="breakdown-title" class="card-title">${t('calculationBreakdown')}</h3>
        </header>
        <div class="card-body">
          <div class="breakdown-steps">
            <div class="breakdown-step">
              <div class="step-number">1</div>
              <div class="step-content">
                <h4>${t('step1Title')}</h4>
                <p>${t('step1Desc')}</p>
                <div class="step-detail">
                  <table class="breakdown-table">
                    <thead>
                      <tr><th>${t('task')}</th><th>${t('course')}</th><th>${t('dueDate')}</th><th>${t('estimatedHours')}</th><th>${t('actualHours')}</th><th>${t('remainingHours')}</th><th>${t('status')}</th></tr>
                    </thead>
                    <tbody>
                      ${tasks.filter(t => t.status !== 'Completed').map(task => {
                        const course = courses.find(c => c.id === task.courseId);
                        const remaining = calculateRemainingHours(task);
                        const dueDate = new Date(task.dueDate);
                        const inWindow = dueDate >= startOfDay(now) && dueDate <= addDays(startOfDay(now), currentWindowDays);
                        const isOverdue = dueDate < startOfDay(now);
                        return `
                          <tr class="${!inWindow && !isOverdue ? 'excluded' : ''} ${isOverdue ? 'overdue' : ''}">
                            <td>${task.title}</td>
                            <td><span class="course-badge" style="--course-color: ${course?.color || '#3B82F6'}">${course?.courseCode || ''}</span></td>
                            <td class="${isOverdue ? 'overdue' : ''}">${formatDate(dueDate)}${isOverdue ? ` (${t('overdue')})` : ''}</td>
                            <td>${task.estimatedHours}</td>
                            <td>${task.actualHours}</td>
                            <td><strong>${remaining}</strong></td>
                            <td><span class="badge badge-${task.status.toLowerCase().replace(' ', '-')}">${t(`status${task.status.charAt(0).toUpperCase() + task.status.slice(1)}`)}</span></td>
                          </tr>
                        `;
                      }).join('')}
                    </tbody>
                  </table>
                  <p class="step-summary">${t('step1Summary', { total: analysis.totalTaskHours })}</p>
                </div>
              </div>
            </div>

            <div class="breakdown-step">
              <div class="step-number">2</div>
              <div class="step-content">
                <h4>${t('step2Title')}</h4>
                <p>${t('step2Desc')}</p>
                <div class="step-detail">
                  <div class="availability-breakdown">
                    ${availability.map(avail => {
                      const start = new Date(avail.periodStart);
                      const end = new Date(avail.periodEnd);
                      const days = Math.ceil((end - start) / 86400000) + 1;
                      return `
                        <div class="availability-item">
                          <span class="availability-period">${formatDate(start)} – ${formatDate(end)} (${days} ${t('days')})</span>
                          <span class="availability-hours">${avail.availableHours} ${t('hours')}</span>
                        </div>
                      `;
                    }).join('')}
                  </div>
                  <p class="step-summary">${t('step2Summary', { total: analysis.availableHours })}</p>
                </div>
              </div>
            </div>

            <div class="breakdown-step">
              <div class="step-number">3</div>
              <div class="step-content">
                <h4>${t('step3Title')}</h4>
                <p>${t('step3Desc')}</p>
                <div class="step-detail">
                  <div class="ratio-calculation">
                    ${analysis.workloadRatio !== null ? `
                      <div class="calc-row">
                        <span class="calc-label">${t('totalTaskHours')}</span>
                        <span class="calc-value">${analysis.totalTaskHours}h</span>
                      </div>
                      <div class="calc-row">
                        <span class="calc-label">${t('availableHours')}</span>
                        <span class="calc-value">${analysis.availableHours}h</span>
                      </div>
                      <div class="calc-row calc-divider">
                        <span class="calc-label">${t('workloadRatio')}</span>
                        <span class="calc-value">${Math.round(analysis.workloadRatio)}%</span>
                      </div>
                    ` : `
                      <div class="calc-row">
                        <span class="calc-label">${t('totalTaskHours')}</span>
                        <span class="calc-value">${analysis.totalTaskHours}h</span>
                      </div>
                      <div class="calc-row">
                        <span class="calc-label">${t('availableHours')}</span>
                        <span class="calc-value">0h</span>
                      </div>
                      <div class="calc-row calc-divider">
                        <span class="calc-label">${t('workloadRatio')}</span>
                        <span class="calc-value">${t('infinite')}</span>
                      </div>
                    `}
                  </div>
                  <p class="step-summary">${analysis.workloadRatio !== null ? t('step3SummaryRatio', { ratio: Math.round(analysis.workloadRatio) }) : t('step3SummaryNoAvail')}</p>
                </div>
              </div>
            </div>

            <div class="breakdown-step">
              <div class="step-number">4</div>
              <div class="step-content">
                <h4>${t('step4Title')}</h4>
                <p>${t('step4Desc')}</p>
                <div class="step-detail">
                  <div class="collision-detail">
                    <div class="collision-stats">
                      <span class="collision-stat">
                        <strong>${collision.maxCollisions}</strong>
                        <span>${t('maxCollisionsInWindow', { hours: settings.thresholds?.collisionWindowHours || 48 })}</span>
                      </span>
                      <span class="collision-stat">
                        <strong>${analysis.collisionCount}</strong>
                        <span>${t('totalCollisions')}</span>
                      </span>
                    </div>
                    ${analysis.collisionDetails ? `
                      <div class="collision-window">
                        <strong>${t('collisionWindow')}:</strong>
                        ${formatDate(new Date(analysis.collisionDetails.windowStart))} – ${formatDate(new Date(analysis.collisionDetails.windowEnd))}
                      </div>
                      <div class="collision-tasks">
                        ${analysis.collisionDetails.tasks.map(ct => `
                          <span class="collision-task-badge">${ct.title} (${formatDate(new Date(ct.dueDate))})</span>
                        `).join('')}
                      </div>
                    ` : ''}
                  </div>
                  <p class="step-summary">${t('step4Summary', { count: analysis.collisionCount })}</p>
                </div>
              </div>
            </div>

            <div class="breakdown-step">
              <div class="step-number">5</div>
              <div class="step-content">
                <h4>${t('step5Title')}</h4>
                <p>${t('step5Desc')}</p>
                <div class="step-detail">
                  <div class="thresholds-table">
                    <table>
                      <thead>
                        <tr><th>${t('threshold')}</th><th>${t('value')}</th><th>${t('current')}</th><th>${t('result')}</th></tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td>${t('ratioModerateThreshold')}</td>
                          <td>>= ${settings.thresholds?.ratioModerate || 75}%</td>
                          <td>${analysis.workloadRatio !== null ? Math.round(analysis.workloadRatio) + '%' : t('infinite')}</td>
                          <td><span class="badge ${analysis.workloadRatio !== null && analysis.workloadRatio >= (settings.thresholds?.ratioModerate || 75) ? 'badge-warning' : 'badge-success'}">${analysis.workloadRatio !== null && analysis.workloadRatio >= (settings.thresholds?.ratioModerate || 75) ? t('exceeded') : t('notExceeded')}</span></td>
                        </tr>
                        <tr>
                          <td>${t('ratioHighThreshold')}</td>
                          <td>>= ${settings.thresholds?.ratioHigh || 100}%</td>
                          <td>${analysis.workloadRatio !== null ? Math.round(analysis.workloadRatio) + '%' : t('infinite')}</td>
                          <td><span class="badge ${analysis.workloadRatio !== null && analysis.workloadRatio >= (settings.thresholds?.ratioHigh || 100) ? 'badge-danger' : 'badge-success'}">${analysis.workloadRatio !== null && analysis.workloadRatio >= (settings.thresholds?.ratioHigh || 100) ? t('exceeded') : t('notExceeded')}</span></td>
                        </tr>
                        <tr>
                          <td>${t('collisionModerateThreshold')}</td>
                          <td>>= ${settings.thresholds?.collisionModerate || 2}</td>
                          <td>${analysis.collisionCount}</td>
                          <td><span class="badge ${analysis.collisionCount >= (settings.thresholds?.collisionModerate || 2) ? 'badge-warning' : 'badge-success'}">${analysis.collisionCount >= (settings.thresholds?.collisionModerate || 2) ? t('exceeded') : t('notExceeded')}</span></td>
                        </tr>
                        <tr>
                          <td>${t('collisionHighThreshold')}</td>
                          <td>>= ${settings.thresholds?.collisionHigh || 3}</td>
                          <td>${analysis.collisionCount}</td>
                          <td><span class="badge ${analysis.collisionCount >= (settings.thresholds?.collisionHigh || 3) ? 'badge-danger' : 'badge-success'}">${analysis.collisionCount >= (settings.thresholds?.collisionHigh || 3) ? t('exceeded') : t('notExceeded')}</span></td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                  <p class="step-summary">${t('step5Summary', { level: t(`risk${analysis.riskLevel}`) })}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- Daily Breakdown Chart -->
      <section class="card" aria-labelledby="daily-title">
        <header class="card-header">
          <h3 id="daily-title" class="card-title">${t('dailyBreakdown')}</h3>
        </header>
        <div class="card-body">
          <div id="daily-chart" class="chart-container" role="img" aria-label="${t('dailyBreakdownAria')}"></div>
        </div>
      </section>

      <!-- Task Details -->
      <section class="card" aria-labelledby="tasks-detail-title">
        <header class="card-header">
          <h3 id="tasks-detail-title" class="card-title">${t('taskDetails')}</h3>
        </header>
        <div class="card-body">
          <div class="table-responsive">
            <table class="analysis-task-table">
              <thead>
                <tr>
                  <th>${t('task')}</th>
                  <th>${t('course')}</th>
                  <th>${t('dueDate')}</th>
                  <th>${t('estimatedHours')}</th>
                  <th>${t('actualHours')}</th>
                  <th>${t('remainingHours')}</th>
                  <th>${t('priority')}</th>
                  <th>${t('status')}</th>
                  <th>${t('includedInAnalysis')}</th>
                </tr>
              </thead>
              <tbody>
                ${tasks.map(task => {
                  const course = courses.find(c => c.id === task.courseId);
                  const remaining = calculateRemainingHours(task);
                  const dueDate = new Date(task.dueDate);
                  const inWindow = dueDate >= startOfDay(now) && dueDate <= addDays(startOfDay(now), currentWindowDays);
                  const isOverdue = dueDate < startOfDay(now);
                  const included = task.status !== 'Completed' && (inWindow || isOverdue);
                  return `
                    <tr class="${!included ? 'excluded' : ''} ${isOverdue ? 'overdue' : ''}">
                      <td>${task.title}</td>
                      <td><span class="course-badge" style="--course-color: ${course?.color || '#3B82F6'}">${course?.courseCode || ''}</span></td>
                      <td class="${isOverdue ? 'overdue' : ''}">${formatDate(dueDate)}</td>
                      <td>${task.estimatedHours}</td>
                      <td>${task.actualHours}</td>
                      <td><strong>${remaining}</strong></td>
                      <td><span class="badge badge-${task.priority}">${t(`priority${task.priority.charAt(0).toUpperCase() + task.priority.slice(1)}`)}</span></td>
                      <td><span class="badge badge-${task.status.toLowerCase().replace(' ', '-')}">${t(`status${task.status.charAt(0).toUpperCase() + task.status.slice(1)}`)}</span></td>
                      <td>
                        ${included ? 
                          `<span class="badge badge-success">${t('yes')}</span>` : 
                          `<span class="badge badge-muted">${t('no')}</span>`
                        }
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <!-- Disclaimer -->
      <section class="card disclaimer-card" aria-labelledby="analysis-disclaimer-title">
        <header class="card-header">
          <h3 id="analysis-disclaimer-title" class="card-title">${t('disclaimerTitle')}</h3>
        </header>
        <div class="card-body">
          <p>${t('analysisDisclaimer')}</p>
        </div>
      </section>
    </div>
  `;

  // Render gauge
  renderGauge('analysis-gauge', {
    value: analysis.workloadRatio !== null ? Math.min(analysis.workloadRatio, 200) : 200,
    max: 200,
    thresholds: {
      low: settings.thresholds?.ratioModerate || 75,
      high: settings.thresholds?.ratioHigh || 100
    },
    label: `${analysis.workloadRatio !== null ? Math.round(analysis.workloadRatio) : '∞'}%`,
    size: 'large'
  });

  // Render daily breakdown chart
  renderBarChart('daily-chart', {
    dailyBreakdown,
    type: 'daily'
  });

  addEventListeners(container, studentId);
}

function addEventListeners(container, studentId) {
  // Window selector
  container.querySelectorAll('.window-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      currentWindowDays = parseInt(btn.dataset.window);
      settingsRepo.update({ analysisWindowDays: currentWindowDays });
      window.location.reload();
    });
  });

  // Print button
  container.querySelector('#print-btn')?.addEventListener('click', () => {
    window.print();
  });

  // Save report
  container.querySelector('[data-action="save-report"]')?.addEventListener('click', async () => {
    const tasks = taskRepo.getByStudent(studentId);
    const availability = availabilityRepo.getByStudent(studentId);
    const settings = settingsRepo.getAll();
    const now = new Date();
    
    const analysis = analyzeWorkload({ tasks, availability, now, windowDays: currentWindowDays });
    
    const report = {
      studentId,
      totalTaskHours: analysis.totalTaskHours,
      availableHours: analysis.availableHours,
      workloadRatio: analysis.workloadRatio,
      riskLevel: analysis.riskLevel,
      reasons: analysis.reasons,
      collisionCount: analysis.collisionCount,
      collisionDetails: analysis.collisionDetails,
      overdueTasks: analysis.overdueTasks,
      analysisDate: now.toISOString(),
      analysisWindowDays: currentWindowDays
    };

    try {
      workloadReportRepo.create(report);
      showToast('success', t('success'), t('reportSaved'));
    } catch (error) {
      showToast('error', t('error'), t('reportSaveError'));
    }
  });
}

export async function init(container, route) {
  // No additional initialization needed
}
