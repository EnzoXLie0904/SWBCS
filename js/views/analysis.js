/**
 * SWBCS Analysis View
 * Step-by-step calculation breakdown, window selector (7/14 days), print button
 */

import { t } from '../i18n.js';
import { navigate } from '../router.js';
import { getSession } from '../storage.js';
import { taskRepo, courseRepo, availabilityRepo, settingsRepo, workloadReportRepo } from '../store.js';
import { analyzeWorkload, calculateRemainingHours, detectDeadlineCollision, getDailyBreakdown, DEFAULT_THRESHOLDS } from '../services/WorkloadAnalyzer.js';
import { addDays, startOfDay, endOfDay, formatDate, formatDateTime, fmtHours } from '../utils/date.js';
import { showToast } from '../ui.js';
import { riskMeterSvg, renderBarChart, renderHeatmap } from '../charts.js';

// Module-level state for window days - persists across re-renders without full page reload
let selectedWindowDays = null;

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

  // Initialize selectedWindowDays from settings ONLY if not already set (persists across re-renders)
  if (selectedWindowDays === null) {
    selectedWindowDays = settings.analysisWindowDays || 7;
  }
  const now = new Date();

  // Analyze workload
  const analysis = analyzeWorkload({ tasks, availability, now, windowDays: selectedWindowDays });
  const dailyBreakdown = getDailyBreakdown(tasks, availability, now, selectedWindowDays);
  const collision = detectDeadlineCollision(tasks, settings.thresholds?.collisionWindowHours || 48);

  const riskLevel = analysis.riskLevel || 'LOW';
  const workloadRatio = analysis.workloadRatio !== null ? Math.round(analysis.workloadRatio) : null;
  const ratioDisplay = workloadRatio !== null ? `${workloadRatio}%` : t('infinite');

  container.innerHTML = `
    <div class="analysis-page">
      <!-- Header -->
      <header class="page-header">
        <div>
          <h1 class="page-title">${t('workloadAnalysis')}</h1>
          <p class="page-subtitle">${t('analysisSubtitle')}</p>
        </div>
        <div class="page-actions">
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

      <!-- Window Selector Bar -->
      <div class="window-selector-bar card">
        <div class="window-selector-content">
          <div class="window-selector-left">
            <span class="window-selector-label">${t('analysisWindow')}:</span>
            <div class="window-selector-buttons" role="radiogroup" aria-label="${t('analysisWindow')}">
              <button type="button" role="radio" class="window-btn ${selectedWindowDays === 7 ? 'active' : ''}" data-window-days="7" aria-checked="${selectedWindowDays === 7}">${t('window7Days')}</button>
              <button type="button" role="radio" class="window-btn ${selectedWindowDays === 14 ? 'active' : ''}" data-window-days="14" aria-checked="${selectedWindowDays === 14}">${t('window14Days')}</button>
            </div>
          </div>
          <span class="window-selector-date">${t('analysisAsOf', { date: formatDateTime(now) })}</span>
        </div>
      </div>

      <!-- Risk Assessment: Gauge + 4 Mini Stats -->
      <section class="card" aria-labelledby="risk-assessment-title">
        <header class="card-header">
          <h3 id="risk-assessment-title" class="card-title">${t('riskAssessment')}</h3>
        </header>
        <div class="card-body">
          <div class="risk-overview-grid">
            <!-- Left: Semi-circle Gauge -->
            <div class="risk-gauge-wrapper">
              <div id="analysis-gauge" class="gauge-container" role="img" aria-label="${t('workloadGaugeLabel', { level: t(`risk${riskLevel}`), ratio: ratioDisplay })}"></div>
            </div>

            <!-- Right: 4 Mini Stat Cards (2x2) -->
            <div class="risk-mini-stats">
              <article class="mini-stat" aria-label="${t('workloadRatio')}">
                <span class="mini-stat-value">${ratioDisplay}</span>
                <span class="mini-stat-label">${t('workloadRatio')}</span>
              </article>
              <article class="mini-stat" aria-label="${t('totalTaskHours')}">
                <span class="mini-stat-value">${fmtHours(analysis.totalTaskHours)}</span>
                <span class="mini-stat-label">${t('totalTaskHours')}</span>
              </article>
              <article class="mini-stat" aria-label="${t('availableHours')}">
                <span class="mini-stat-value">${fmtHours(analysis.availableHours)}</span>
                <span class="mini-stat-label">${t('availableHours')}</span>
              </article>
              <article class="mini-stat" aria-label="${t('deadlineCollisions')}">
                <span class="mini-stat-value">${analysis.collisionCount}</span>
                <span class="mini-stat-label">${t('deadlineCollisions')}</span>
              </article>
            </div>
          </div>
          <div class="an-swbcs-bar">
            <div class="an-swbcs-funds">
              <span class="an-swbcs-funds-icon" aria-hidden="true">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"></path><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"></path><path d="M18 12a2 2 0 0 0 0 4h4v-4Z"></path></svg>
              </span>
              <div>
                <span class="an-swbcs-funds-label">${t('totalActiveFunds')}</span>
                <strong class="an-swbcs-funds-value">${(() => { const list = (typeof taskRepo !== 'undefined' && typeof taskRepo.getByStudent === 'function' && typeof studentId !== 'undefined') ? taskRepo.getByStudent(studentId) : (typeof tasks !== 'undefined' ? tasks : []); const total = list.filter(item => item.status !== 'Completed').reduce((sum, item) => sum + (Number(item.fundsNeeded) || 0), 0); return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(total); })()}</strong>
              </div>
            </div>
            <div class="an-quick-links">
              <a href="#/recommendations" class="btn btn-secondary btn-sm">${t('viewStudyPlan')}</a>
              <a href="#/advisor-connect" class="btn btn-secondary btn-sm">${t('navAdvisorConnect')}</a>
            </div>
          </div>
        </div>
      </section>

      <!-- Risk Reasons -->
      <section class="card" aria-labelledby="reasons-title">
        <header class="card-header">
          <h3 id="reasons-title" class="card-title">${t('riskReasons')}</h3>
        </header>
        <div class="card-body">
          <ul class="reasons-list" role="list">
            ${analysis.reasons.map(reason => {
              // Parse structured reason to get clean text
              let reasonText = reason;
              let reasonType = '';
              if (reason.startsWith('ratio_high:')) {
                reasonType = 'ratio';
                const parts = reason.split(':');
                reasonText = t('reasonRatioHigh', { ratio: parts[1], threshold: parts[2] });
              } else if (reason.startsWith('ratio_moderate:')) {
                reasonType = 'ratio';
                const parts = reason.split(':');
                reasonText = t('reasonRatioModerate', { ratio: parts[1], threshold: parts[2] });
              } else if (reason.startsWith('ratio_low:')) {
                reasonType = 'ratio';
                const parts = reason.split(':');
                reasonText = t('reasonRatioLow', { ratio: parts[1], threshold: parts[2] });
              } else if (reason.startsWith('no_availability:')) {
                reasonType = 'no-availability';
                const parts = reason.split(':');
                reasonText = t('reasonNoAvailability', { hours: fmtHours(parseFloat(parts[1])) });
              } else if (reason.startsWith('collision:')) {
                reasonType = 'collision';
                const parts = reason.split(':');
                reasonText = t('reasonCollision', { count: parts[1], hours: parts[2], tasks: parts[3] });
              } else if (reason.startsWith('overdue:')) {
                reasonType = 'overdue';
                const parts = reason.split(':');
                reasonText = t('reasonOverdue', { count: parts[1] });
              } else if (reason === 'no_tasks') {
                reasonType = '';
                reasonText = t('reasonNoTasks');
              }
              return `
                <li class="reason-item${reasonType ? ` reason-${reasonType}` : ''}"${reasonType ? ` data-reason="${reasonType}"` : ''}>
                  <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>
                  <span>${reasonText}</span>
                </li>
              `;
            }).join('')}
          </ul>
        </div>
      </section>

      <!-- Calculation Breakdown -->
      <section class="card" aria-labelledby="breakdown-title">
        <header class="card-header">
          <div class="an-card-title-row">
            <h3 id="breakdown-title" class="card-title">${t('calculationBreakdown')}</h3>
            <button type="button" class="btn btn-secondary btn-sm" data-an-toggle-all="true">${t('expandAll')}</button>
          </div>
        </header>
        <div class="card-body">
          <div class="breakdown-steps">
            <!-- Step 1: Pending Tasks Table -->
            <div class="breakdown-step is-collapsed">
              <div class="step-header">
                <span class="step-number">1</span>
                <div class="step-header-text">
                  <h4>${t('step1Title')}</h4>
                  <p class="step-desc">${t('step1Desc')}</p>
                </div>
                <div class="an-step-right" data-step-badge="1"><span class="an-step-pill an-pill-indigo">${fmtHours(analysis.totalTaskHours)}</span><span class="an-step-chevron" aria-hidden="true"></span></div>
              </div>
              <div class="step-detail">
                <div class="table-responsive">
                  <table class="breakdown-table">
                    <thead>
                      <tr><th>${t('task')}</th><th>${t('course')}</th><th>${t('dueDate')}</th><th>Est.</th><th>Aktual</th><th>Sisa</th><th>${t('status')}</th></tr>
                    </thead>
                    <tbody>
                      ${tasks.filter(t => t.status !== 'Completed').map(task => {
                        const course = courses.find(c => c.id === task.courseId);
                        const remaining = calculateRemainingHours(task);
                        const dueDate = new Date(task.dueDate);
                        const inWindow = dueDate >= startOfDay(now) && dueDate <= addDays(startOfDay(now), selectedWindowDays);
                        const isOverdue = dueDate < startOfDay(now);
                        return `
                          <tr class="${!inWindow && !isOverdue ? 'excluded' : ''} ${isOverdue && task.status !== 'Completed' ? 'overdue' : ''}">
                            <td>${task.title}</td>
                            <td>
                              ${course ? `
                                <span class="analysis-course-pill" style="--course-color: ${course.color}">
                                  <span class="analysis-course-dot"></span>
                                  <span class="analysis-course-code">${course.courseCode}</span>
                                </span>
                              ` : ''}
                            </td>
                            <td class="${isOverdue ? 'overdue' : ''}">${formatDate(dueDate)}${isOverdue ? ` (${t('overdue')})` : ''}</td>
                            <td><strong>${fmtHours(task.estimatedHours)}</strong></td>
                            <td><strong>${fmtHours(task.actualHours)}</strong></td>
                            <td><strong>${fmtHours(remaining)}</strong></td>
                            <td><span class="badge badge-${task.status.toLowerCase().replace(' ', '-')}">${t(`status${task.status.charAt(0).toUpperCase() + task.status.slice(1)}`)}</span></td>
                          </tr>
                        `;
                      }).join('')}
                    </tbody>
                  </table>
                </div>
                <p class="step-summary">${t('step1Summary', { total: Math.round(analysis.totalTaskHours * 10) / 10 })}</p>
              </div>
            </div>

            <!-- Step 2: Available Study Hours -->
            <div class="breakdown-step is-collapsed">
              <div class="step-header">
                <span class="step-number">2</span>
                <div class="step-header-text">
                  <h4>${t('step2Title')}</h4>
                  <p class="step-desc">${t('step2Desc')}</p>
                </div>
                <div class="an-step-right" data-step-badge="2"><span class="an-step-pill an-pill-emerald">${fmtHours(analysis.availableHours)}</span><span class="an-step-chevron" aria-hidden="true"></span></div>
              </div>
              <div class="step-detail">
                <div class="availability-breakdown">
                  ${availability.map(avail => {
                    const start = new Date(avail.periodStart);
                    const end = new Date(avail.periodEnd);
                    const days = Math.ceil((end - start) / 86400000) + 1;
                    return `
                      <div class="availability-item">
                        <div class="availability-item-inner">
                          <span class="availability-period">${formatDate(start)} – ${formatDate(end)} (${days} ${t('days')})</span>
                          <span class="availability-hours-badge">${fmtHours(avail.availableHours)}</span>
                        </div>
                      </div>
                    `;
                  }).join('')}
                </div>
                <p class="step-summary">${t('step2Summary', { total: Math.round(analysis.availableHours * 10) / 10 })}</p>
              </div>
            </div>

            <!-- Step 3: Workload Ratio Formula -->
            <div class="breakdown-step is-collapsed">
              <div class="step-header">
                <span class="step-number">3</span>
                <div class="step-header-text">
                  <h4>${t('step3Title')}</h4>
                  <p class="step-desc">${t('step3Desc')}</p>
                </div>
                <div class="an-step-right" data-step-badge="3"><span class="an-step-pill an-pill-${riskLevel === 'HIGH' ? 'high' : riskLevel === 'MODERATE' ? 'moderate' : 'emerald'}">${ratioDisplay}</span><span class="an-step-chevron" aria-hidden="true"></span></div>
              </div>
              <div class="step-detail">
                <div class="formula-box">
                  ${analysis.workloadRatio !== null ? `
                    <div class="calc-row">
                      <span class="calc-label">${t('totalTaskHours')}</span>
                      <span class="calc-value">${fmtHours(analysis.totalTaskHours)}</span>
                    </div>
                    <div class="calc-row">
                      <span class="calc-label">${t('availableHours')}</span>
                      <span class="calc-value">${fmtHours(analysis.availableHours)}</span>
                    </div>
                    <div class="calc-row calc-divider">
                      <span class="calc-label">${t('workloadRatioFormula')}</span>
                      <span class="calc-value">${Math.round(analysis.workloadRatio)}%</span>
                    </div>
                  ` : `
                    <div class="calc-row">
                      <span class="calc-label">${t('totalTaskHours')}</span>
                      <span class="calc-value">${fmtHours(analysis.totalTaskHours)}</span>
                    </div>
                    <div class="calc-row">
                      <span class="calc-label">${t('availableHours')}</span>
                      <span class="calc-value">0h</span>
                    </div>
                    <div class="calc-row calc-divider">
                      <span class="calc-label">${t('workloadRatioFormula')}</span>
                      <span class="calc-value">${t('infinite')}</span>
                    </div>
                  `}
                </div>
                <p class="step-summary">${analysis.workloadRatio !== null ? t('step3SummaryRatio', { ratio: Math.round(analysis.workloadRatio) }) : t('step3SummaryNoAvail')}</p>
              </div>
            </div>

            <!-- Step 4: Deadline Collision Detection -->
            <div class="breakdown-step is-collapsed">
              <div class="step-header">
                <span class="step-number">4</span>
                <div class="step-header-text">
                  <h4>${t('step4Title')}</h4>
                  <p class="step-desc">${t('step4Desc', { hours: settings.thresholds?.collisionWindowHours || 48 })}</p>
                </div>
                <div class="an-step-right" data-step-badge="4"><span class="an-step-pill an-pill-${analysis.collisionCount >= 3 ? 'high' : analysis.collisionCount === 2 ? 'moderate' : 'neutral'}">${analysis.collisionCount} ${t('navTasks') === 'Tasks' ? (analysis.collisionCount === 1 ? 'collision' : 'collisions') : 'tabrakan'}</span><span class="an-step-chevron" aria-hidden="true"></span></div>
              </div>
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
                    <span class="collision-stat">
                      <strong>${settings.thresholds?.collisionWindowHours || 48}</strong>
                      <span>${t('collisionWindowHours')}</span>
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

            <!-- Step 5: Risk Level Determination -->
            <div class="breakdown-step" data-step="5">
              <div class="step-header">
                <span class="step-number">5</span>
                <div class="step-header-text">
                  <h4>${t('step5Title')}</h4>
                  <p class="step-desc">${t('step5Desc')}</p>
                </div>
                <div class="an-step-right" data-step-badge="5"><span class="an-step-pill an-pill-${riskLevel === 'HIGH' ? 'high' : riskLevel === 'MODERATE' ? 'moderate' : 'emerald'}">${t(`risk${riskLevel}`)}</span><span class="an-step-chevron" aria-hidden="true"></span></div>
              </div>
              <div class="step-detail">
                <div class="table-responsive">
                  <table class="thresholds-table">
                    <thead>
                      <tr><th>${t('threshold')}</th><th>${t('value')}</th><th>${t('current')}</th><th>${t('result')}</th></tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>${t('ratioModerateThreshold')}</td>
                        <td>>= ${settings.thresholds?.ratioModerate || 75}%</td>
                        <td style="text-align: right;">${ratioDisplay}</td>
                        <td style="text-align: center;"><span class="badge ${analysis.workloadRatio !== null && analysis.workloadRatio >= (settings.thresholds?.ratioModerate || 75) ? 'badge-warning' : 'badge-success'}">${analysis.workloadRatio !== null && analysis.workloadRatio >= (settings.thresholds?.ratioModerate || 75) ? t('exceeded') : t('notExceeded')}</span></td>
                      </tr>
                      <tr>
                        <td>${t('ratioHighThreshold')}</td>
                        <td>>= ${settings.thresholds?.ratioHigh || 100}%</td>
                        <td style="text-align: right;">${ratioDisplay}</td>
                        <td style="text-align: center;"><span class="badge ${analysis.workloadRatio !== null && analysis.workloadRatio >= (settings.thresholds?.ratioHigh || 100) ? 'badge-danger' : 'badge-success'}">${analysis.workloadRatio !== null && analysis.workloadRatio >= (settings.thresholds?.ratioHigh || 100) ? t('exceeded') : t('notExceeded')}</span></td>
                      </tr>
                      <tr>
                        <td>${t('collisionModerateThreshold')}</td>
                        <td>>= ${settings.thresholds?.collisionModerate || 2}</td>
                        <td style="text-align: right;">${analysis.collisionCount}</td>
                        <td style="text-align: center;"><span class="badge ${analysis.collisionCount >= (settings.thresholds?.collisionModerate || 2) ? 'badge-warning' : 'badge-success'}">${analysis.collisionCount >= (settings.thresholds?.collisionModerate || 2) ? t('exceeded') : t('notExceeded')}</span></td>
                      </tr>
                      <tr>
                        <td>${t('collisionHighThreshold')}</td>
                        <td>>= ${settings.thresholds?.collisionHigh || 3}</td>
                        <td style="text-align: right;">${analysis.collisionCount}</td>
                        <td style="text-align: center;"><span class="badge ${analysis.collisionCount >= (settings.thresholds?.collisionHigh || 3) ? 'badge-danger' : 'badge-success'}">${analysis.collisionCount >= (settings.thresholds?.collisionHigh || 3) ? t('exceeded') : t('notExceeded')}</span></td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                <p class="step-summary">${t('step5Summary', { level: t(`risk${analysis.riskLevel}`) })}</p>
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
          <div class="an-detail-toolbar">
            <h3 id="tasks-detail-title" class="card-title">${t('taskDetails')}</h3>
            <div class="an-detail-controls">
              <div class="an-risk-pills" role="group">
                <button type="button" class="an-risk-pill active" data-an-risk-filter="ALL">${t('navTasks') === 'Tasks' ? 'All' : 'Semua'}</button>
                <button type="button" class="an-risk-pill" data-an-risk-filter="HIGH">${t('priorityHigh')}</button>
                <button type="button" class="an-risk-pill" data-an-risk-filter="MEDIUM">${t('priorityMedium')}</button>
                <button type="button" class="an-risk-pill" data-an-risk-filter="LOW">${t('priorityLow')}</button>
              </div>
              <input type="search" class="form-input an-detail-search" data-an-detail-search placeholder="${t('search')}" aria-label="${t('search')}">
            </div>
          </div>
        </header>
        <div class="card-body">
          <div class="table-responsive">
            <table class="analysis-task-table">
              <thead>
                <tr>
                  <th>${t('task')}</th>
                  <th>${t('course')}</th>
                  <th>${t('dueDate')}</th>
                  <th>Est.</th>
                  <th>Aktual</th>
                  <th>Sisa</th>
                  <th>${t('priority')}</th>
                  <th>${t('status')}</th>
                  <th>Analisis</th>
                </tr>
              </thead>
              <tbody>
                ${tasks.map(task => {
                  const course = courses.find(c => c.id === task.courseId);
                  const remaining = calculateRemainingHours(task);
                  const dueDate = new Date(task.dueDate);
                  const inWindow = dueDate >= startOfDay(now) && dueDate <= addDays(startOfDay(now), selectedWindowDays);
                  const isOverdue = dueDate < startOfDay(now);
                  const included = task.status !== 'Completed' && (inWindow || isOverdue);
                  const priorityLabel = task.priority.charAt(0).toUpperCase() + task.priority.slice(1);
                  // Only show overdue styling for non-completed tasks
                  const showOverdue = isOverdue && task.status !== 'Completed';
                  return `
                    <tr class="${!included ? 'excluded' : ''} ${showOverdue ? 'overdue' : ''}">
                      <td>${task.title}</td>
                      <td>
                        ${course ? `
                          <span class="analysis-course-pill" style="--course-color: ${course.color}">
                            <span class="analysis-course-dot"></span>
                            <span class="analysis-course-code">${course.courseCode}</span>
                          </span>
                        ` : ''}
                      </td>
                      <td class="${isOverdue ? 'overdue' : ''}">${new Date(dueDate).toLocaleDateString(t('navTasks') === 'Tasks' ? 'en-US' : 'id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                      <td><strong>${fmtHours(task.estimatedHours)}</strong></td>
                      <td><strong>${fmtHours(task.actualHours)}</strong></td>
                      <td><strong>${fmtHours(remaining)}</strong></td>
                      <td><span class="badge badge-${task.priority}">${t(`priority${priorityLabel}`)}</span></td>
                      <td><span class="badge badge-${task.status.toLowerCase().replace(' ', '-')}">${t(`status${task.status.charAt(0).toUpperCase() + task.status.slice(1)}`)}</span></td>
                      <td style="text-align: center; white-space: nowrap;">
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
        </div>
      </section>
    </div>
  `;

  // Render semi-circle gauge using riskMeterSvg (same as Dashboard)
  const gaugeContainer = container.querySelector('#analysis-gauge');
  if (gaugeContainer) {
    gaugeContainer.innerHTML = riskMeterSvg({
      ratio: analysis.workloadRatio !== null ? analysis.workloadRatio : 0,
      level: riskLevel,
      label: t(`risk${riskLevel}`)
    });
  }

  // Render daily breakdown chart using workload format (same as Dashboard)
  renderBarChart('daily-chart', {
    tasks: tasks.filter(t => t.status !== 'Completed'),
    availability,
    windowDays: selectedWindowDays,
    now
  });

  addEventListeners(container, studentId, route);
}

function addEventListeners(container, studentId, route) {
  // Window selector
  container.querySelectorAll('.window-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const newWindowDays = parseInt(btn.dataset.windowDays, 10);
      if (newWindowDays !== selectedWindowDays) {
        selectedWindowDays = newWindowDays;
        settingsRepo.update({ analysisWindowDays: selectedWindowDays });
        // Re-render in place instead of full page reload
        render(container, route);
      }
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

    const analysis = analyzeWorkload({ tasks, availability, now, windowDays: selectedWindowDays });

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
      analysisWindowDays: selectedWindowDays
    };

    try {
      workloadReportRepo.create(report);
      showToast('success', t('success'), t('reportSaved'));
    } catch (error) {
      showToast('error', t('error'), t('reportSaveError'));
    }
  });

  // [SWBCS_ANALYSIS_INTERACTIVE]
  const syncToggleAllLabel = () => {
    const btn = container.querySelector('[data-an-toggle-all]');
    if (!btn) return;
    const steps = [...container.querySelectorAll('.breakdown-step')];
    const anyCollapsed = steps.some(s => s.classList.contains('is-collapsed'));
    btn.textContent = anyCollapsed ? t('expandAll') : t('collapseAll');
  };

  container.querySelectorAll('.breakdown-step .step-header').forEach(header => {
    header.setAttribute('role', 'button');
    header.setAttribute('tabindex', '0');
    const toggleStep = () => {
      header.closest('.breakdown-step')?.classList.toggle('is-collapsed');
      syncToggleAllLabel();
    };
    header.addEventListener('click', toggleStep);
    header.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        toggleStep();
      }
    });
  });

  const toggleAllBtn = container.querySelector('[data-an-toggle-all]');
  if (toggleAllBtn) {
    syncToggleAllLabel();
    toggleAllBtn.addEventListener('click', () => {
      const steps = [...container.querySelectorAll('.breakdown-step')];
      const anyCollapsed = steps.some(s => s.classList.contains('is-collapsed'));
      steps.forEach(s => s.classList.toggle('is-collapsed', !anyCollapsed));
      syncToggleAllLabel();
    });
  }

  let selectedRisk = 'ALL';
  let searchTerm = '';
  const priorityAliases = {
    HIGH: ['HIGH', 'TINGGI'],
    MEDIUM: ['MEDIUM', 'SEDANG'],
    LOW: ['LOW', 'RENDAH']
  };

  const applyDetailFilters = () => {
    const detailSection = container.querySelector('#tasks-detail-title')?.closest('section');
    const rows = detailSection ? [...detailSection.querySelectorAll('tbody tr')] : [];
    rows.forEach(row => {
      const text = (row.textContent || '').toLowerCase();
      const priorityEl = row.querySelector('[class*="priority"], td:nth-child(7)');
      const priorityText = (priorityEl ? priorityEl.textContent : text).trim().toUpperCase();
      const matchPriority = selectedRisk === 'ALL' || (priorityAliases[selectedRisk] || [selectedRisk]).some(k => priorityText.includes(k));
      const matchSearch = !searchTerm || text.includes(searchTerm);
      row.style.display = (matchPriority && matchSearch) ? '' : 'none';
    });
  };

  container.querySelectorAll('[data-an-risk-filter]').forEach(btn => {
    btn.addEventListener('click', () => {
      selectedRisk = btn.dataset.anRiskFilter || 'ALL';
      container.querySelectorAll('[data-an-risk-filter]').forEach(b => b.classList.toggle('active', b === btn));
      applyDetailFilters();
    });
  });

  container.querySelector('[data-an-detail-search]')?.addEventListener('input', e => {
    searchTerm = (e.target.value || '').trim().toLowerCase();
    applyDetailFilters();
  });
}

export async function init(container, route) {
  // No additional initialization needed
}