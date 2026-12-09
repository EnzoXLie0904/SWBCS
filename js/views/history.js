/**
 * SWBCS History View
 * WorkloadReport list + trend chart (ratio over time)
 */

import { t } from '../i18n.js';
import { navigate } from '../router.js';
import { getSession } from '../storage.js';
import { workloadReportRepo } from '../store.js';
import { formatDate, formatDateTime } from '../utils/date.js';
import { showToast, showModal, confirmDialog } from '../ui.js';
import { renderTrendChart } from '../charts.js';

function formatHistoryDate(dateInput) {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '—';
  const locale = t('navTasks') === 'Tasks' ? 'en-GB' : 'id-ID';
  return d.toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' });
}
import { fmtHours } from '../utils/date.js';

export async function render(container, route) {
  const session = getSession();
  const studentId = session?.user?.studentId;

  if (!studentId) {
    navigate('/login');
    return;
  }

  const reports = workloadReportRepo.getByStudent(studentId)
    .sort((a, b) => new Date(b.analysisDate) - new Date(a.analysisDate));

  // Calculate stats for stat cards
  const latestRatio = reports[0]?.workloadRatio ?? null;
  const prevRatio = reports[1]?.workloadRatio ?? null;
  const avgRatio = reports.length > 0
    ? reports.reduce((sum, r) => sum + (r.workloadRatio || 0), 0) / reports.length
    : 0;
  const peakRatio = reports.length > 0
    ? Math.max(...reports.map(r => r.workloadRatio || 0))
    : 0;
  const highRiskCount = reports.filter(r => r.riskLevel === 'HIGH').length;
  const totalReports = reports.length;

  // Find peak report (for date)
  const peakReport = reports.find(r => r.workloadRatio === peakRatio);
  const peakDate = peakReport ? formatHistoryDate(new Date(peakReport.analysisDate)) : '—';

  // Calculate delta trend for latest ratio (vs previous report)
  let deltaValue = 0;
  let deltaClass = 'delta-stable';
  let deltaLabel = t('deltaStable');
  if (latestRatio !== null && prevRatio !== null) {
    deltaValue = Math.round(latestRatio - prevRatio);
    if (deltaValue >= 15) { deltaClass = 'delta-up'; deltaLabel = `↑ +${deltaValue}%`; }
    else if (deltaValue <= -15) { deltaClass = 'delta-down'; deltaLabel = `↓ ${deltaValue}%`; }
    else { deltaClass = 'delta-stable'; deltaLabel = `→ ${deltaValue >= 0 ? '+' : ''}${deltaValue}%`; }
  } else if (latestRatio !== null && reports.length > 1) {
    // Compare with first/oldest report if only one previous
    const oldestRatio = reports[reports.length - 1]?.workloadRatio ?? null;
    if (oldestRatio !== null) {
      deltaValue = Math.round(latestRatio - oldestRatio);
      if (deltaValue >= 15) { deltaClass = 'delta-up'; deltaLabel = `↑ +${deltaValue}%`; }
      else if (deltaValue <= -15) { deltaClass = 'delta-down'; deltaLabel = `↓ ${deltaValue}%`; }
      else { deltaClass = 'delta-stable'; deltaLabel = `→ ${deltaValue >= 0 ? '+' : ''}${deltaValue}%`; }
    }
  }

  // Calculate trend summary data (for Ringkasan Tren strip)
  let trendSummary = null;
  if (reports.length >= 2) {
    const latest = reports[0];
    const oldest = reports[reports.length - 1];
    const diffFromPrev = prevRatio !== null ? Math.round(latestRatio - prevRatio) : 0;
    const diffFromFirst = Math.round(latestRatio - (oldest?.workloadRatio ?? latestRatio));

    if (diffFromPrev >= 15) {
      trendSummary = {
        type: 'up',
        icon: '↑',
        text: t('trendSummaryUp', { diffPrev: diffFromPrev, diffFirst: Math.abs(diffFromFirst), date: formatDate(new Date(oldest.analysisDate)) }),
        link: t('openRecommendations')
      };
    } else if (diffFromPrev <= -15) {
      trendSummary = {
        type: 'down',
        icon: '↓',
        text: t('trendSummaryDown', { diff: Math.abs(diffFromPrev) }),
        link: null
      };
    } else {
      trendSummary = {
        type: 'stable',
        icon: '→',
        text: t('trendSummaryStable'),
        link: null
      };
    }
  }

  // Filter counts
  const counts = {
    all: reports.length,
    HIGH: reports.filter(r => r.riskLevel === 'HIGH').length,
    MODERATE: reports.filter(r => r.riskLevel === 'MODERATE').length,
    LOW: reports.filter(r => r.riskLevel === 'LOW').length
  };

  // Current filter state (will be managed by event listeners)
  let currentRiskFilter = 'all';

  container.innerHTML = `
    <div class="history-page">
      <!-- Header -->
      <header class="page-header d-flex flex-wrap justify-between align-items-center gap-4">
        <div>
          <h1 class="page-title">${t('history')}</h1>
          <p class="page-subtitle">${t('historySubtitle')}</p>
        </div>
        <div class="page-actions d-flex gap-2">
          <button class="btn btn-primary" data-action="new-analysis">
            <svg class="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
            ${t('newAnalysis')}
          </button>
          <button class="btn btn-secondary" data-action="export">
            <svg class="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="17 8 12 3 7 8"></polyline><line x1="12" y1="3" x2="12" y2="15"></line></svg>
            ${t('exportDataBtn')}
          </button>
        </div>
      </header>

      <!-- Stat Cards -->
      <div class="history-stat-cards d-flex flex-wrap gap-4" role="list" aria-label="${t('trendChartLegend')}">
        <article class="history-stat-card risk-${latestRatio !== null && latestRatio > 100 ? 'high' : latestRatio !== null && latestRatio > 75 ? 'moderate' : 'low'}" role="listitem">
          <div class="history-stat-icon" aria-hidden="true">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 20V10"></path><path d="M12 20V4"></path><path d="M6 20V16"></path></svg>
          </div>
          <div class="history-stat-body">
            <span class="history-stat-label">${t('latestRatioCard')}</span>
            <div class="history-stat-value-row">
              <span class="history-stat-value mono">${latestRatio !== null ? Math.round(latestRatio) + '%' : t('infinite')}</span>
              ${deltaLabel ? `<span class="history-stat-delta ${deltaClass}" aria-label="${t('deltaTrend')}: ${deltaLabel}">${deltaLabel}</span>` : ''}
            </div>
          </div>
        </article>
        <article class="history-stat-card" role="listitem">
          <div class="history-stat-icon" aria-hidden="true">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 20V10"></path><path d="M12 20V4"></path><path d="M6 20V16"></path></svg>
          </div>
          <div class="history-stat-body">
            <span class="history-stat-label">${t('avgRatioCard')}</span>
            <div class="history-stat-value-row">
              <span class="history-stat-value mono">${Math.round(avgRatio)}%</span>
            </div>
          </div>
        </article>
        <article class="history-stat-card risk-${peakRatio > 100 ? 'high' : peakRatio > 75 ? 'moderate' : 'low'}" role="listitem">
          <div class="history-stat-icon" aria-hidden="true">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="23 4 23 10 17 10"></polyline><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path></svg>
          </div>
          <div class="history-stat-body">
            <span class="history-stat-label">${t('peakRatioCard')}</span>
            <div class="history-stat-value-row">
              <span class="history-stat-value mono">${peakRatio > 0 ? Math.round(peakRatio) + '%' : '—'}</span>
            </div>
            ${peakRatio > 0 ? `<span class="history-stat-sub">${peakDate} · ${highRiskCount} ${(highRiskCount === 1 ? t('highRiskReportsCard').replace(/s$/i, '') : t('highRiskReportsCard')).toLowerCase()}</span>` : ''}
          </div>
        </article>
        <article class="history-stat-card" role="listitem">
          <div class="history-stat-icon" aria-hidden="true">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></polyline><line x1="16" y1="17" x2="8" y2="17"></polyline><line x1="10" y1="9" x2="8" y2="9"></line></svg>
          </div>
          <div class="history-stat-body">
            <span class="history-stat-label">${t('totalReportsCard')}</span>
            <div class="history-stat-value-row">
              <span class="history-stat-value mono">${totalReports}</span>
            </div>
          </div>
        </article>
      </div>

      <!-- Trend Chart Card -->
      <section class="card" aria-labelledby="trend-title">
        <header class="card-header d-flex justify-between align-items-center flex-wrap gap-2">
          <h3 id="trend-title" class="card-title">${t('trendChartTitle')}</h3>
          <div class="chart-legend d-flex flex-wrap gap-3" role="list" aria-label="${t('trendChartLegend')}">
            <div class="legend-item" role="listitem">
              <span class="legend-swatch legend-low" aria-hidden="true"></span>
              <span class="legend-label">${t('riskLow')}</span>
            </div>
            <div class="legend-item" role="listitem">
              <span class="legend-swatch legend-moderate" aria-hidden="true"></span>
              <span class="legend-label">${t('riskModerate')}</span>
            </div>
            <div class="legend-item" role="listitem">
              <span class="legend-swatch legend-high" aria-hidden="true"></span>
              <span class="legend-label">${t('riskHigh')}</span>
            </div>
            <div class="legend-item" role="listitem">
              <span class="legend-swatch legend-ref" aria-hidden="true" style="background: repeating-linear-gradient(90deg, var(--color-moderate), var(--color-moderate) 4px, transparent 4px, transparent 8px);"></span>
              <span class="legend-label">${t('trendRef75Short')}</span>
            </div>
            <div class="legend-item" role="listitem">
              <span class="legend-swatch legend-ref" aria-hidden="true" style="background: repeating-linear-gradient(90deg, var(--color-high), var(--color-high) 4px, transparent 4px, transparent 8px);"></span>
              <span class="legend-label">${t('trendRef100Short')}</span>
            </div>
          </div>
        </header>
        <div class="card-body">
          ${reports.length > 0 ? `
            <div id="trend-chart" class="chart-container" role="img" aria-label="${t('ratioTrendAria')}"></div>
            ${trendSummary ? `
              <div class="trend-summary" data-trend-type="${trendSummary.type}">
                <span class="trend-summary-icon">${trendSummary.icon}</span>
                <span class="trend-summary-text">${trendSummary.text}</span>
                ${trendSummary.link ? `<a href="#/recommendations" class="trend-summary-link">${trendSummary.link}</a>` : ''}
              </div>
            ` : ''}
          ` : `
            <div class="empty-state-card">
              <svg class="icon icon--xl" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="64" height="64" aria-hidden="true"><line x1="18" y1="20" x2="18" y2="10"></line><line x1="12" y1="20" x2="12" y2="4"></line><line x1="6" y1="20" x2="6" y2="14"></line></svg>
              <h3>${t('noHistoryYet')}</h3>
              <p>${reports.length === 0 ? t('noHistoryYetDesc') : t('runAnalysisToBuildHistory')}</p>
              <button class="btn btn-primary" data-action="go-analysis">${t('runAnalysis')}</button>
            </div>
          `}
        </div>
      </section>

      <!-- Reports List with Risk Filter -->
      <section class="card" aria-labelledby="reports-title">
        <header class="card-header d-flex justify-between align-items-center flex-wrap gap-2">
          <h3 id="reports-title" class="card-title">${t('analysisReports')}</h3>
          <div class="filter-pills d-flex flex-wrap gap-2" role="group" aria-label="${t('filterRiskAll')}">
            <button class="filter-pill active" data-risk-filter="all" aria-pressed="true">${t('filterRiskAll')} <span class="filter-count">(${counts.all})</span></button>
            <button class="filter-pill" data-risk-filter="HIGH" aria-pressed="false">${t('filterRiskHigh')} <span class="filter-count">(${counts.HIGH})</span></button>
            <button class="filter-pill" data-risk-filter="MODERATE" aria-pressed="false">${t('filterRiskModerate')} <span class="filter-count">(${counts.MODERATE})</span></button>
            <button class="filter-pill" data-risk-filter="LOW" aria-pressed="false">${t('filterRiskLow')} <span class="filter-count">(${counts.LOW})</span></button>
          </div>
        </header>
        <div class="card-body">
          ${reports.length > 0 ? `
            <div class="table-responsive">
              <table class="reports-table">
                <thead>
                  <tr>
                    <th>${t('date')}</th>
                    <th>${t('window')}</th>
                    <th>${t('taskHoursCol')}</th>
                    <th>${t('availableHoursCol')}</th>
                    <th>${t('ratioCol')}</th>
                    <th>${t('riskLevelCol')}</th>
                    <th>${t('collisionsCol')}</th>
                    <th class="actions-header">${t('actionsCol')}</th>
                  </tr>
                </thead>
                <tbody id="reports-tbody">
                  ${reports.map((report, index) => renderReportRow(report, index, reports)).join('')}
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
  if (reports.length > 1) {
    const chartData = reports.slice().reverse().map(r => ({
      date: new Date(r.analysisDate),
      ratio: r.workloadRatio !== null ? r.workloadRatio : 200,
      riskLevel: r.riskLevel,
      totalTaskHours: r.totalTaskHours,
      availableHours: r.availableHours,
      analysisWindowDays: r.analysisWindowDays
    }));
    renderTrendChart('trend-chart', chartData, { width: 920, height: 270 });

    const chronologicalReports = reports.slice().reverse();
    const chartSvg = container.querySelector('#trend-chart svg');
    if (chartSvg) {
      const circles = [...chartSvg.querySelectorAll('circle')]
        .filter(c => c.hasAttribute('cx'))
        .sort((a, b) => parseFloat(a.getAttribute('cx')) - parseFloat(b.getAttribute('cx')));
      const clusters = [];
      for (const circle of circles) {
        const cx = parseFloat(circle.getAttribute('cx'));
        const last = clusters[clusters.length - 1];
        if (last && Math.abs(last.cx - cx) <= 2) {
          last.circles.push(circle);
        } else {
          clusters.push({ cx, circles: [circle] });
        }
      }
      clusters.forEach((cluster, idx) => {
        const targetReport = chronologicalReports[idx];
        if (!targetReport) return;
        cluster.circles.forEach(c => {
          c.style.cursor = 'pointer';
          c.setAttribute('role', 'button');
          c.setAttribute('tabindex', '0');
          c.addEventListener('click', () => showReportDetail(targetReport));
          c.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              showReportDetail(targetReport);
            }
          });
        });
      });
    }
  }

  addEventListeners(container, studentId, reports);
}

function renderReportRow(report, index, allReports) {
  const ratio = report.workloadRatio !== null ? Math.round(report.workloadRatio) : null;
  const riskClass = report.riskLevel.toLowerCase();
  const taskHoursFmt = fmtHours(report.totalTaskHours);
  const availHoursFmt = fmtHours(report.availableHours);
  const ratioDisplay = ratio !== null ? ratio + '%' : t('infinite');

  // Calculate delta for this row (vs previous report in chronological order)
  let ratioDeltaHtml = '';
  if (index < allReports.length - 1 && ratio !== null) {
    const prevReport = allReports[index + 1];
    const prevRatio = prevReport.workloadRatio !== null ? Math.round(prevReport.workloadRatio) : null;
    if (prevRatio !== null) {
      const diff = ratio - prevRatio;
      if (Math.abs(diff) >= 1) {
        const deltaClass = diff > 0 ? 'up' : diff < 0 ? 'down' : 'stable';
        const deltaSign = diff > 0 ? '+' : '';
        ratioDeltaHtml = `<span class="ratio-delta ${deltaClass}">${deltaSign}${diff}%</span>`;
      }
    }
  }

  // Collision badge with proper color coding
  let collisionClass = 'collision-zero';
  if (report.collisionCount >= 3) collisionClass = 'collision-high';
  else if (report.collisionCount === 2) collisionClass = 'collision-moderate';
  else if (report.collisionCount === 1) collisionClass = 'collision-low';
  const collisionBadge = `<span class="collision-badge ${collisionClass}">${report.collisionCount}</span>`;

  // Window badge
  const windowBadge = `<span class="window-badge">${report.analysisWindowDays} ${t('days')}</span>`;

  return `
    <tr data-risk="${report.riskLevel}" data-index="${index}">
      <td>${formatDateTime(new Date(report.analysisDate))}</td>
      <td>${windowBadge}</td>
      <td class="mono">${taskHoursFmt}</td>
      <td class="mono">${availHoursFmt}</td>
      <td class="ratio-td">
        <div class="ratio-cell">
          <span class="ratio-value">${ratioDisplay}</span>
          ${ratioDeltaHtml}
        </div>
      </td>
      <td class="text-center"><span class="risk-badge risk-${riskClass}">${t('risk' + report.riskLevel)}</span></td>
      <td class="text-center">${collisionBadge}</td>
      <td class="actions-cell">
        <div class="report-actions">
          <button class="btn btn-ghost btn-icon btn-sm" data-action="view" data-report-index="${index}" aria-label="${t('viewReportBtn')}: ${formatDateTime(new Date(report.analysisDate))}">
            <svg class="icon icon--sm" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
          </button>
          <button class="btn btn-ghost btn-icon btn-sm" data-action="delete" data-report-id="${report.id}" aria-label="${t('deleteReportBtn')}: ${formatDateTime(new Date(report.analysisDate))}">
            <svg class="icon icon--sm" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
          </button>
        </div>
      </td>
    </tr>
  `;
}

function addEventListeners(container, studentId, reports) {
  const tbody = container.querySelector('#reports-tbody');
  const filterPills = container.querySelectorAll('.filter-pill');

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

  // New Analysis
  container.querySelector('[data-action="new-analysis"]')?.addEventListener('click', () => {
    navigate('/analysis');
  });

  // Go to analysis (from empty state)
  container.querySelector('[data-action="go-analysis"]')?.addEventListener('click', () => {
    navigate('/analysis');
  });

  // Risk filter pills
  filterPills.forEach(pill => {
    pill.addEventListener('click', () => {
      const filter = pill.dataset.riskFilter;

      // Update active state
      filterPills.forEach(p => {
        p.classList.remove('active');
        p.setAttribute('aria-pressed', 'false');
      });
      pill.classList.add('active');
      pill.setAttribute('aria-pressed', 'true');

      // Filter table rows
      const rows = tbody?.querySelectorAll('tr') || [];
      rows.forEach(row => {
        const risk = row.dataset.risk;
        if (filter === 'all' || risk === filter) {
          row.style.display = '';
        } else {
          row.style.display = 'none';
        }
      });
    });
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
      const confirmed = await confirmDialog(t('confirmDeleteReport'), t('deleteReportBtn'));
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

function formatReportReason(reason) {
  const text = String(reason || '');
  const isEn = t('navTasks') === 'Tasks';
  if (!isEn) return text;

  return text
    .replace(
      /^Total estimasi\s+([\d.,]+)\s*jam\s+vs\s+waktu tersedia\s+([\d.,]+)\s*jam\s*\(([^)]+)\)/i,
      'Total estimated $1h vs available study time $2h ($3)'
    )
    .replace(
      /^(\d+)\s+deadline\s+dalam\s+(\d+)\s*jam/i,
      (_, count, hrs) => `${count} ${Number(count) === 1 ? 'deadline' : 'deadlines'} within ${hrs} hours`
    )
    .replace(/^Tugas terlambat:\s*/i, 'Overdue tasks: ')
    .replace(/^Ada\s+(\d+)\s+tugas terlambat/i, (_, n) => `${n} overdue ${Number(n) === 1 ? 'task' : 'tasks'}`)
    .replace(/^Tidak ada waktu belajar tersedia.*/i, 'No available study hours scheduled in this window')
    .replace(/\bjam\b/gi, 'h');
}

function showReportDetail(report) {
  const taskHoursFmt = fmtHours(report.totalTaskHours);
  const availHoursFmt = fmtHours(report.availableHours);
  const ratioDisplay = report.workloadRatio !== null ? Math.round(report.workloadRatio) + '%' : t('infinite');

  showModal({
    title: `${t('reportDetailTitle')} - ${formatDateTime(new Date(report.analysisDate))}`,
    size: 'lg',
    body: `
      <div class="report-detail">
        <div class="detail-section">
          <h4>${t('reportDetailSummary')}</h4>
          <div class="detail-grid">
            <div><span class="detail-label">${t('date')}:</span> <span class="detail-value">${formatDateTime(new Date(report.analysisDate))}</span></div>
            <div><span class="detail-label">${t('window')}:</span> <span class="detail-value">${report.analysisWindowDays} ${t('days')}</span></div>
            <div><span class="detail-label">${t('taskHoursCol')}:</span> <span class="detail-value mono">${taskHoursFmt}</span></div>
            <div><span class="detail-label">${t('availableHoursCol')}:</span> <span class="detail-value mono">${availHoursFmt}</span></div>
            <div><span class="detail-label">${t('ratioCol')}:</span> <span class="detail-value mono">${ratioDisplay}</span></div>
            <div><span class="detail-label">${t('riskLevelCol')}:</span> <span class="detail-value"><span class="risk-badge risk-${report.riskLevel.toLowerCase()}">${t('risk' + report.riskLevel)}</span></span></div>
            <div><span class="detail-label">${t('collisionsCol')}:</span> <span class="detail-value">${report.collisionCount}</span></div>
          </div>
        </div>

        <div class="detail-section">
          <h4>${t('reportDetailReasons')}</h4>
          <ul class="reasons-list">
            ${report.reasons.map(r => `<li>${formatReportReason(r)}</li>`).join('')}
          </ul>
        </div>

        ${report.collisionDetails ? `
          <div class="detail-section">
            <h4>${t('reportDetailCollisions')}</h4>
            <p>${t('collisionWindow')}: ${formatHistoryDate(new Date(report.collisionDetails.windowStart))} – ${formatHistoryDate(new Date(report.collisionDetails.windowEnd))}</p>
            <div class="collision-tasks">
              ${report.collisionDetails.tasks.map(t => `<span class="collision-task-badge">${t.title} (${formatHistoryDate(new Date(t.dueDate))})</span>`).join('')}
            </div>
          </div>
        ` : ''}

        ${report.overdueTasks && report.overdueTasks.length > 0 ? `
          <div class="detail-section">
            <h4>${t('reportDetailOverdue')}</h4>
            <ul class="overdue-list">
              ${report.overdueTasks.map(t => `<li>${t.title} (${t.courseName || ''}) - ${t.dueDate ? formatHistoryDate(new Date(t.dueDate)) : ''}</li>`).join('')}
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