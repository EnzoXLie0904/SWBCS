/**
 * AOEWS History View
 * WorkloadReport list + trend chart (ratio over time)
 */

import { t } from '../i18n.js';
import { navigate } from '../router.js';
import { getSession } from '../storage.js';
import { workloadReportRepo } from '../store.js';
import { formatDate, formatDateTime } from '../utils/date.js';
import { showToast, showModal, confirmDialog } from '../ui.js';
import { renderLineChart } from '../charts.js';

export async function render(container, route) {
  const session = getSession();
  const studentId = session?.user?.studentId;
  
  if (!studentId) {
    navigate('/login');
    return;
  }

  const reports = workloadReportRepo.getByStudent(studentId)
    .sort((a, b) => new Date(b.analysisDate) - new Date(a.analysisDate));

  container.innerHTML = `
    <div class="history-page">
      <!-- Header -->
      <header class="page-header d-flex flex-wrap justify-between align-items-center gap-4">
        <div>
          <h1 class="page-title">${t('history')}</h1>
          <p class="page-subtitle">${t('historySubtitle')}</p>
        </div>
        <div class="page-actions d-flex gap-2">
          <button class="btn btn-secondary" data-action="export">
            <svg class="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="17 8 12 3 7 8"></polyline><line x1="12" y1="3" x2="12" y2="15"></line></svg>
            ${t('exportData')}
          </button>
        </div>
      </header>

      <!-- Trend Chart -->
      <section class="card" aria-labelledby="trend-title">
        <header class="card-header">
          <h3 id="trend-title" class="card-title">${t('workloadTrend')}</h3>
        </header>
        <div class="card-body">
          ${reports.length > 0 ? `
            <div id="trend-chart" class="chart-container" role="img" aria-label="${t('workloadTrendAria')}"></div>
            <div class="trend-summary">
              <div class="trend-stat">
                <span class="trend-stat-label">${t('latestRatio')}</span>
                <span class="trend-stat-value">${reports[0].workloadRatio !== null ? Math.round(reports[0].workloadRatio) + '%' : t('infinite')}</span>
              </div>
              <div class="trend-stat">
                <span class="trend-stat-label">${t('avgRatio')}</span>
                <span class="trend-stat-value">${Math.round(reports.reduce((sum, r) => sum + (r.workloadRatio || 0), 0) / reports.length)}%</span>
              </div>
              <div class="trend-stat">
                <span class="trend-stat-label">${t('reportsCount')}</span>
                <span class="trend-stat-value">${reports.length}</span>
              </div>
            </div>
          ` : `
            <div class="empty-state-card">
              <svg class="icon icon--xl" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="64" height="64" aria-hidden="true"><line x1="18" y1="20" x2="18" y2="10"></line><line x1="12" y1="20" x2="12" y2="4"></line><line x1="6" y1="20" x2="6" y2="14"></line></svg>
              <h3>${t('noHistoryYet')}</h3>
              <p>${t('noHistoryYetDesc')}</p>
              <button class="btn btn-primary" data-action="go-analysis">${t('runAnalysis')}</button>
            </div>
          `}
        </div>
      </section>

      <!-- Reports List -->
      <section class="card" aria-labelledby="reports-title">
        <header class="card-header">
          <h3 id="reports-title" class="card-title">${t('analysisReports')}</h3>
        </header>
        <div class="card-body">
          ${reports.length > 0 ? `
            <div class="table-responsive">
              <table class="reports-table">
                <thead>
                  <tr>
                    <th>${t('date')}</th>
                    <th>${t('window')}</th>
                    <th>${t('taskHours')}</th>
                    <th>${t('availableHours')}</th>
                    <th>${t('ratio')}</th>
                    <th>${t('riskLevel')}</th>
                    <th>${t('collisions')}</th>
                    <th><span class="sr-only">${t('actions')}</span></th>
                  </tr>
                </thead>
                <tbody>
                  ${reports.map((report, index) => `
                    <tr>
                      <td>${formatDateTime(new Date(report.analysisDate))}</td>
                      <td>${report.analysisWindowDays} ${t('days')}</td>
                      <td>${report.totalTaskHours}h</td>
                      <td>${report.availableHours}h</td>
                      <td>${report.workloadRatio !== null ? Math.round(report.workloadRatio) + '%' : t('infinite')}</td>
                      <td><span class="risk-badge risk-${report.riskLevel.toLowerCase()}">${t(`risk${report.riskLevel}`)}</span></td>
                      <td>${report.collisionCount}</td>
                      <td>
                        <div class="report-actions">
                          <button class="btn btn-ghost btn-icon btn-sm" data-action="view" data-report-index="${index}" aria-label="${t('viewReport')}">
                            <svg class="icon icon--sm" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
                          </button>
                          <button class="btn btn-ghost btn-icon btn-sm" data-action="delete" data-report-id="${report.id}" aria-label="${t('deleteReport')}">
                            <svg class="icon icon--sm" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                          </button>
                        </div>
                      </td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          ` : `
            <p class="empty-state">${t('noReportsYet')}</p>
          `}
        </div>
      </section>
    </div>
  `;

  // Render trend chart
  if (reports.length > 0) {
    const chartData = reports.slice().reverse().map(r => ({
      date: new Date(r.analysisDate),
      ratio: r.workloadRatio !== null ? r.workloadRatio : 200,
      riskLevel: r.riskLevel
    }));
    renderLineChart('trend-chart', chartData);
  }

  addEventListeners(container, studentId, reports);
}

function addEventListeners(container, studentId, reports) {
  // Export
  container.querySelector('[data-action="export"]')?.addEventListener('click', () => {
    const data = {
      reports: reports.map(r => ({
        date: r.analysisDate,
        windowDays: r.analysisWindowDays,
        totalTaskHours: r.totalTaskHours,
        availableHours: r.availableHours,
        workloadRatio: r.workloadRatio,
        riskLevel: r.riskLevel,
        collisionCount: r.collisionCount,
        reasons: r.reasons
      }))
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aoews-history-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('success', t('success'), t('exportSuccess'));
  });

  // Go to analysis
  container.querySelector('[data-action="go-analysis"]')?.addEventListener('click', () => {
    navigate('/analysis');
  });

  // View report
  container.querySelectorAll('[data-action="view"]').forEach(btn => {
    btn.addEventListener('click', () => {
      const index = parseInt(btn.dataset.reportIndex);
      showReportDetail(reports[index]);
    });
  });

  // Delete report
  container.querySelectorAll('[data-action="delete"]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const confirmed = await confirmDialog(t('confirmDeleteReport'), t('deleteReport'));
      if (confirmed) {
        try {
          workloadReportRepo.delete(btn.dataset.reportId);
          showToast('success', t('success'), t('reportDeleted'));
          window.location.reload();
        } catch (error) {
          showToast('error', t('error'), t('reportDeleteError'));
        }
      }
    });
  });
}

function showReportDetail(report) {
  showModal({
    title: `${t('analysisReport')} - ${formatDateTime(new Date(report.analysisDate))}`,
    size: 'lg',
    body: `
      <div class="report-detail">
        <div class="detail-section">
          <h4>${t('summary')}</h4>
          <div class="detail-grid">
            <div><span class="detail-label">${t('date')}:</span> <span class="detail-value">${formatDateTime(new Date(report.analysisDate))}</span></div>
            <div><span class="detail-label">${t('window')}:</span> <span class="detail-value">${report.analysisWindowDays} ${t('days')}</span></div>
            <div><span class="detail-label">${t('taskHours')}:</span> <span class="detail-value">${report.totalTaskHours}h</span></div>
            <div><span class="detail-label">${t('availableHours')}:</span> <span class="detail-value">${report.availableHours}h</span></div>
            <div><span class="detail-label">${t('ratio')}:</span> <span class="detail-value">${report.workloadRatio !== null ? Math.round(report.workloadRatio) + '%' : t('infinite')}</span></div>
            <div><span class="detail-label">${t('riskLevel')}:</span> <span class="detail-value"><span class="risk-badge risk-${report.riskLevel.toLowerCase()}">${t(`risk${report.riskLevel}`)}</span></span></div>
            <div><span class="detail-label">${t('collisions')}:</span> <span class="detail-value">${report.collisionCount}</span></div>
          </div>
        </div>
        
        <div class="detail-section">
          <h4>${t('riskReasons')}</h4>
          <ul class="reasons-list">
            ${report.reasons.map(r => `<li>${r}</li>`).join('')}
          </ul>
        </div>

        ${report.collisionDetails ? `
          <div class="detail-section">
            <h4>${t('collisionDetails')}</h4>
            <p>${t('collisionWindow')}: ${formatDate(new Date(report.collisionDetails.windowStart))} – ${formatDate(new Date(report.collisionDetails.windowEnd))}</p>
            <div class="collision-tasks">
              ${report.collisionDetails.tasks.map(t => `<span class="collision-task-badge">${t.title} (${formatDate(new Date(t.dueDate))})</span>`).join('')}
            </div>
          </div>
        ` : ''}

        ${report.overdueTasks && report.overdueTasks.length > 0 ? `
          <div class="detail-section">
            <h4>${t('overdueTasks')}</h4>
            <ul class="overdue-list">
              ${report.overdueTasks.map(t => `<li>${t.title} (${t.courseName || ''}) - ${t.dueDate ? formatDate(new Date(t.dueDate)) : ''}</li>`).join('')}
            </ul>
          </div>
        ` : ''}
      </div>
    `,
    actions: [
      { label: t('close'), action: 'close', variant: 'secondary' }
    ]
  });
}

export async function init(container, route) {
  // No additional initialization needed
}
