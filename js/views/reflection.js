/**
 * AOEWS Reflection View
 * Weekly 4-question form (1-5 scale + notes), trend chart, neutral insights
 */

import { t } from '../i18n.js';
import { navigate } from '../router.js';
import { getSession } from '../storage.js';
import { reflectionRepo, taskRepo, settingsRepo } from '../store.js';
import { startOfDay, addDays, formatDate, getWeekStart, getWeekEnd } from '../utils/date.js';
import { showToast, showModal, confirmDialog } from '../ui.js';
import { renderLineChart } from '../charts.js';

const QUESTIONS = [
  { id: 'q1', key: 'q1', label: 'reflectionQ1', desc: 'reflectionQ1Desc' },
  { id: 'q2', key: 'q2', label: 'reflectionQ2', desc: 'reflectionQ2Desc' },
  { id: 'q3', key: 'q3', label: 'reflectionQ3', desc: 'reflectionQ3Desc' },
  { id: 'q4', key: 'q4', label: 'reflectionQ4', desc: 'reflectionQ4Desc' }
];

export async function render(container, route) {
  const session = getSession();
  const studentId = session?.user?.studentId;
  
  if (!studentId) {
    navigate('/login');
    return;
  }

  const reflections = reflectionRepo.getByStudent(studentId)
    .sort((a, b) => new Date(b.weekStart) - new Date(a.weekStart));
  
  const tasks = taskRepo.getByStudent(studentId);
  const now = new Date();
  const thisWeekStart = getWeekStart(now);
  const thisWeekEnd = getWeekEnd(now);
  
  // Check if reflection exists for this week
  const thisWeekReflection = reflections.find(r => r.weekStart === thisWeekStart.toISOString().split('T')[0]);
  const canReflect = !thisWeekReflection;

  container.innerHTML = `
    <div class="reflection-page">
      <!-- Header -->
      <header class="page-header d-flex flex-wrap justify-between align-items-center gap-4">
        <div>
          <h1 class="page-title">${t('weeklyReflection')}</h1>
          <p class="page-subtitle">${t('reflectionSubtitle')}</p>
        </div>
      </header>

      <!-- Current Week Reflection Form -->
      <section class="card" aria-labelledby="current-week-title">
        <header class="card-header">
          <h3 id="current-week-title" class="card-title">
            ${t('thisWeekReflection')} (${formatDate(thisWeekStart)} – ${formatDate(thisWeekEnd)})
          </h3>
        </header>
        <div class="card-body">
          ${thisWeekReflection ? `
            <div class="reflection-completed">
              <div class="reflection-summary">
                <div class="summary-item">
                  <span class="summary-label">${t('reflectionQ1')}</span>
                  <span class="summary-value">${renderStars(thisWeekReflection.q1)}</span>
                </div>
                <div class="summary-item">
                  <span class="summary-label">${t('reflectionQ2')}</span>
                  <span class="summary-value">${renderStars(thisWeekReflection.q2)}</span>
                </div>
                <div class="summary-item">
                  <span class="summary-label">${t('reflectionQ3')}</span>
                  <span class="summary-value">${renderStars(thisWeekReflection.q3)}</span>
                </div>
                <div class="summary-item">
                  <span class="summary-label">${t('reflectionQ4')}</span>
                  <span class="summary-value">${renderStars(thisWeekReflection.q4)}</span>
                </div>
              </div>
              ${thisWeekReflection.notes ? `
                <div class="reflection-notes">
                  <strong>${t('notes')}:</strong>
                  <p>${thisWeekReflection.notes}</p>
                </div>
              ` : ''}
              <p class="reflection-date">${t('submittedOn', { date: formatDateTime(new Date(thisWeekReflection.createdAt)) })}</p>
              <button class="btn btn-secondary" data-action="edit-reflection">${t('editReflection')}</button>
            </div>
          ` : `
            <form id="reflection-form" novalidate>
              <div class="reflection-questions">
                ${QUESTIONS.map(q => `
                  <fieldset class="reflection-question">
                    <legend class="question-label">${t(q.label)}</legend>
                    <p class="question-desc">${t(q.desc)}</p>
                    <div class="rating-input" role="radiogroup" aria-label="${t(q.label)}">
                      ${[1,2,3,4,5].map(v => `
                        <input type="radio" id="${q.key}-${v}" name="${q.key}" value="${v}" required aria-required="true">
                        <label for="${q.key}-${v}" class="rating-label" data-value="${v}">
                          <span class="rating-star" aria-hidden="true">★</span>
                          <span class="sr-only">${t(`rating${v}`)}</span>
                        </label>
                      `).join('')}
                    </div>
                  </fieldset>
                `).join('')}
              </div>
              <div class="form-group">
                <label for="reflection-notes" class="form-label">${t('notes')} ${t('optional')}</label>
                <textarea id="reflection-notes" name="notes" class="form-input" rows="4" maxlength="1000" placeholder="${t('notesPlaceholder')}"></textarea>
              </div>
              <button type="submit" class="btn btn-primary btn-block">${t('saveReflection')}</button>
            </form>
          `}
        </div>
      </section>

      <!-- Insights -->
      <section class="card" aria-labelledby="insights-title">
        <header class="card-header">
          <h3 id="insights-title" class="card-title">
            <svg class="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>
            ${t('insights')}
          </h3>
        </header>
        <div class="card-body">
          ${renderInsights(reflections, tasks)}
        </div>
      </section>

      <!-- Trend Chart -->
      <section class="card" aria-labelledby="trend-title">
        <header class="card-header">
          <h3 id="trend-title" class="card-title">${t('reflectionTrend')}</h3>
        </header>
        <div class="card-body">
          ${reflections.length > 0 ? `
            <div id="reflection-chart" class="chart-container" role="img" aria-label="${t('reflectionTrendAria')}"></div>
          ` : `
            <p class="empty-state">${t('noReflectionData')}</p>
          `}
        </div>
      </section>

      <!-- History -->
      <section class="card" aria-labelledby="history-title">
        <header class="card-header">
          <h3 id="history-title" class="card-title">${t('reflectionHistory')}</h3>
        </header>
        <div class="card-body">
          ${reflections.length > 0 ? `
            <ul class="reflection-history">
              ${reflections.map(reflection => `
                <li class="history-item">
                  <div class="history-date">${t('weekOf', { date: formatDate(new Date(reflection.weekStart)) })}</div>
                  <div class="history-ratings">
                    ${QUESTIONS.map(q => `
                      <span class="history-rating" title="${t(q.label)}">${renderStarsMini(reflection[q.key])}</span>
                    `).join('')}
                  </div>
                  <div class="history-avg">${t('average')}: ${((reflection.q1 + reflection.q2 + reflection.q3 + reflection.q4) / 4).toFixed(1)}</div>
                </li>
              `).join('')}
            </ul>
          ` : `
            <p class="empty-state">${t('noReflectionsYet')}</p>
          `}
        </div>
      </section>
    </div>
  `;

  // Render trend chart
  if (reflections.length > 0) {
    const chartData = reflections.slice().reverse().map(r => ({
      date: new Date(r.weekStart),
      q1: r.q1,
      q2: r.q2,
      q3: r.q3,
      q4: r.q4,
      avg: (r.q1 + r.q2 + r.q3 + r.q4) / 4
    }));
    renderReflectionChart('reflection-chart', chartData);
  }

  addEventListeners(container, studentId, thisWeekReflection);
}

function renderStars(value) {
  return '★'.repeat(value) + '☆'.repeat(5 - value);
}

function renderStarsMini(value) {
  return '★'.repeat(value) + '☆'.repeat(5 - value);
}

function renderInsights(reflections, tasks) {
  if (reflections.length === 0) {
    return `<p class="empty-state">${t('noInsightsYet')}</p>`;
  }

  const completedTasks = tasks.filter(t => t.status === 'Completed').length;
  const totalTasks = tasks.filter(t => t.status !== 'Completed').length;
  
  // Calculate estimation accuracy from recent reflections
  const recentReflections = reflections.slice(0, 4);
  const avgQ1 = recentReflections.reduce((sum, r) => sum + r.q1, 0) / recentReflections.length;
  const avgQ3 = recentReflections.reduce((sum, r) => sum + r.q3, 0) / recentReflections.length;
  
  const insights = [];
  
  if (avgQ1 >= 4) {
    insights.push({ type: 'positive', text: t('insightGoodPlanning') });
  } else if (avgQ1 <= 2) {
    insights.push({ type: 'constructive', text: t('insightPlanningStruggles') });
  }
  
  if (avgQ3 >= 4) {
    insights.push({ type: 'positive', text: t('insightAccurateEstimation') });
  } else if (avgQ3 <= 2) {
    insights.push({ type: 'constructive', text: t('insightEstimationInaccurate') });
  }
  
  if (completedTasks > 0 && totalTasks > 0) {
    const completionRate = (completedTasks / (completedTasks + totalTasks)) * 100;
    if (completionRate >= 80) {
      insights.push({ type: 'positive', text: t('insightHighCompletion', { rate: Math.round(completionRate) }) });
    } else if (completionRate < 50) {
      insights.push({ type: 'constructive', text: t('insightLowCompletion', { rate: Math.round(completionRate) }) });
    }
  }
  
  if (insights.length === 0) {
    insights.push({ type: 'neutral', text: t('insightKeepTracking') });
  }

  return `
    <ul class="insights-list">
      ${insights.map(insight => `
        <li class="insight-item ${insight.type}">
          <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="24" height="24" aria-hidden="true">
            ${insight.type === 'positive' ? '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline>' : ''}
            ${insight.type === 'constructive' ? '<circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line>' : ''}
            ${insight.type === 'neutral' ? '<circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line>' : ''}
          </svg>
          <span>${insight.text}</span>
        </li>
      `).join('')}
    </ul>
  `;
}

function renderReflectionChart(containerId, data) {
  const container = document.getElementById(containerId);
  if (!container) return;
  
  const width = container.clientWidth || 600;
  const height = 300;
  const padding = { top: 20, right: 80, bottom: 40, left: 60 };
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;
  
  const dates = data.map(d => d.date);
  const minDate = new Date(Math.min(...dates.map(d => d.getTime())));
  const maxDate = new Date(Math.max(...dates.map(d => d.getTime())));
  const dateRange = maxDate - minDate || 86400000;
  
  const questions = [
    { key: 'q1', color: '#3B82F6', label: 'Q1' },
    { key: 'q2', color: '#10B981', label: 'Q2' },
    { key: 'q3', color: '#F59E0B', label: 'Q3' },
    { key: 'q4', color: '#EF4444', label: 'Q4' },
    { key: 'avg', color: '#8B5CF6', label: 'Avg', dash: '5,5' }
  ];

  const x = (date) => padding.left + ((date - minDate) / dateRange) * chartWidth;
  const y = (value) => padding.top + chartHeight - ((value - 1) / 4) * chartHeight;

  let paths = '';
  questions.forEach(q => {
    const points = data.map(d => `${x(d.date)},${y(d[q.key])}`).join(' ');
    paths += `
      <polyline 
        fill="none" 
        stroke="${q.color}" 
        stroke-width="2" 
        ${q.dash ? `stroke-dasharray="${q.dash}"` : ''}
        points="${points}"
      ></polyline>
    `;
  });

  // Grid lines
  let gridLines = '';
  for (let v = 1; v <= 5; v++) {
    const yy = y(v);
    gridLines += `<line x1="${padding.left}" y1="${yy}" x2="${width - padding.right}" y2="${yy}" stroke="var(--color-border)" stroke-width="1" stroke-dasharray="2,4"></line>`;
  }

  // X-axis labels
  let xLabels = '';
  data.forEach((d, i) => {
    if (i % Math.max(1, Math.floor(data.length / 6)) === 0 || i === data.length - 1) {
      xLabels += `
        <text x="${x(d.date)}" y="${height - padding.bottom + 20}" text-anchor="middle" font-size="11" fill="var(--color-ink-muted)" dominant-baseline="hanging">
          ${formatDate(d.date, { month: 'short', day: 'numeric' })}
        </text>
      `;
    }
  });

  // Y-axis labels
  let yLabels = '';
  [1,2,3,4,5].forEach(v => {
    yLabels += `
      <text x="${padding.left - 10}" y="${y(v)}" text-anchor="end" font-size="11" fill="var(--color-ink-muted)" dominant-baseline="middle">
        ${v}
      </text>
    `;
  });

  // Legend
  let legend = '';
  questions.forEach((q, i) => {
    legend += `
      <g transform="translate(${width - padding.right + 10}, ${padding.top + i * 20})">
        <line x1="0" y1="0" x2="20" y2="0" stroke="${q.color}" stroke-width="2" ${q.dash ? `stroke-dasharray="${q.dash}"` : ''}></line>
        <text x="25" y="4" font-size="11" fill="var(--color-ink)">${q.label}</text>
      </g>
    `;
  });

  container.innerHTML = `
    <svg viewBox="0 0 ${width} ${height}" class="reflection-chart-svg" role="img" aria-label="${t('reflectionTrendAria')}">
      ${gridLines}
      ${paths}
      ${xLabels}
      ${yLabels}
      ${legend}
    </svg>
  `;
}

function addEventListeners(container, studentId, thisWeekReflection) {
  // Form submission
  const form = container.querySelector('#reflection-form');
  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const formData = new FormData(form);
      
      // Validate all questions answered
      const answers = {};
      QUESTIONS.forEach(q => {
        const val = formData.get(q.key);
        if (!val) {
          throw new Error(t('answerAllQuestions'));
        }
        answers[q.key] = parseInt(val);
      });

      const reflectionData = {
        studentId,
        weekStart: getWeekStart(new Date()).toISOString().split('T')[0],
        q1: answers.q1,
        q2: answers.q2,
        q3: answers.q3,
        q4: answers.q4,
        notes: formData.get('notes') || ''
      };

      try {
        if (thisWeekReflection) {
          reflectionRepo.update(thisWeekReflection.id, reflectionData);
          showToast('success', t('success'), t('reflectionUpdated'));
        } else {
          reflectionRepo.create(reflectionData);
          showToast('success', t('success'), t('reflectionSaved'));
        }
        window.location.reload();
      } catch (error) {
        showToast('error', t('error'), error.message || t('reflectionSaveError'));
      }
    });
  }

  // Edit reflection
  container.querySelector('[data-action="edit-reflection"]')?.addEventListener('click', async () => {
    const confirmed = await confirmDialog(t('confirmEditReflection'), t('editReflection'));
    if (confirmed) {
      reflectionRepo.delete(thisWeekReflection.id);
      window.location.reload();
    }
  });
}

export async function init(container, route) {
  // No additional initialization needed
}
