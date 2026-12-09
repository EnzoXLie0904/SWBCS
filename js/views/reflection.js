/**
 * SWBCS Reflection View
 * Weekly 4-question form (1-5 scale + notes), trend chart, neutral insights
 */

import { t } from '../i18n.js';
import { navigate } from '../router.js';
import { getSession } from '../storage.js';
import { reflectionRepo, taskRepo, settingsRepo, supportResourceRepo } from '../store.js';
import { startOfDay, addDays, formatDate, getWeekStart, getWeekEnd, formatDateTime } from '../utils/date.js';
import { showToast, showModal, confirmDialog } from '../ui.js';
import { renderLineChart } from '../charts.js';

let reflectionHistoryShowAll = false;

function formatReflectionDate(dateInput, opts = { day: 'numeric', month: 'short', year: 'numeric' }) {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '';
  const locale = t('navTasks') === 'Tasks' ? 'en-GB' : 'id-ID';
  return d.toLocaleDateString(locale, opts);
}

function formatReflectionNote(note) {
  const raw = String(note || '').trim();
  if (!raw) return '';
  const isEn = t('navTasks') === 'Tasks';
  if (!isEn) return raw;

  const exactMap = new Map([
    ['Minggu ini cukup padat tapi masih terkendali dengan baik.', 'This week was fairly busy, yet still well under control.'],
    ['Tugas cukup banyak, perlu fokus lebih pada estimasi waktu.', 'Quite a heavy task load—need to focus more on realistic time estimates.'],
    ['Minggu lalu cukup produktif, tapi estimasi tugas CS101 terlalu optimis.', 'Last week was fairly productive, though time estimates for CS101 tasks were too optimistic.'],
    ['Banyak tugas terlewat karena kurang perencanaan. Perlu atur jadwal belajar lebih realistis.', 'Several tasks slipped due to insufficient planning. Need to set a more realistic study schedule.'],
    ['Minggu yang sangat baik! Semua tugas selesai tepat waktu, estimasi akurat.', 'A great week! All tasks were completed on time with accurate estimates.']
  ]);
  if (exactMap.has(raw)) return exactMap.get(raw);

  return raw
    .replace(/^Minggu ini cukup padat tapi masih terkendali dengan baik.?/i, 'This week was fairly busy, yet still well under control.')
    .replace(/^Tugas cukup banyak, perlu fokus lebih pada estimasi waktu.?/i, 'Quite a heavy task load—need to focus more on realistic time estimates.')
    .replace(/^Minggu lalu cukup produktif, tapi estimasi tugas ([A-Z0-9]+) terlalu optimis.?/i, 'Last week was fairly productive, though time estimates for $1 tasks were too optimistic.')
    .replace(/^Banyak tugas terlewat karena kurang perencanaan. Perlu atur jadwal belajar lebih realistis.?/i, 'Several tasks slipped due to insufficient planning. Need to set a more realistic study schedule.')
    .replace(/^Minggu yang sangat baik! Semua tugas selesai tepat waktu, estimasi akurat.?/i, 'A great week! All tasks were completed on time with accurate estimates.');
}

const QUESTIONS = [
  { id: 'q1', key: 'q1', label: 'reflectionQ1', desc: 'reflectionQ1Desc', aspect: 'reflectionAspect1', short: 'reflectionAspect1Short' },
  { id: 'q2', key: 'q2', label: 'reflectionQ2', desc: 'reflectionQ2Desc', aspect: 'reflectionAspect2', short: 'reflectionAspect2Short' },
  { id: 'q3', key: 'q3', label: 'reflectionQ3', desc: 'reflectionQ3Desc', aspect: 'reflectionAspect3', short: 'reflectionAspect3Short' },
  { id: 'q4', key: 'q4', label: 'reflectionQ4', desc: 'reflectionQ4Desc', aspect: 'reflectionAspect4', short: 'reflectionAspect4Short' }
];

const QUICK_CHIPS = {
  id: [
    'Estimasi waktu perlu ditambah',
    'Jadwal belajar berjalan sesuai rencana',
    'Perlu mulai tugas lebih awal',
    'Pembagian waktu istirahat cukup baik'
  ],
  en: [
    'Time estimates need adjustment',
    'Study schedule went as planned',
    'Need to start tasks earlier',
    'Rest time allocation was good'
  ]
};

/**
 * Check if reflection scores indicate need for support services
 * @param {Object} reflection - Reflection object with q1-q4 scores (1-5)
 * @returns {boolean} True if support should be suggested
 */
function shouldSuggestSupport(reflection) {
  if (!reflection) return false;

  // Lower scores (1-2) on positive metrics indicate struggles
  // q1: on-time completion (higher = better)
  // q2: estimation accuracy (higher = better)
  // q3: study effectiveness (higher = better)
  // q4: rest adequacy (higher = better)
  const scores = [reflection.q1, reflection.q2, reflection.q3, reflection.q4];
  const avgScore = scores.reduce((a, b) => a + b, 0) / scores.length;

  // Trigger if average is low (<= 2.5) OR any critical metric is very low (<= 2)
  // Also trigger if rest (q4) is very low (<= 2) regardless of others
  return avgScore <= 2.5 || reflection.q1 <= 2 || reflection.q2 <= 2 || reflection.q3 <= 2 || reflection.q4 <= 2;
}

const RATING_LABELS = {
  id: { 1: 'Sangat Kurang', 2: 'Kurang', 3: 'Cukup', 4: 'Baik', 5: 'Sangat Baik' },
  en: { 1: 'Very Poor', 2: 'Poor', 3: 'Fair', 4: 'Good', 5: 'Very Good' }
};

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

  // Calculate stat cards data
  const statCards = calculateStatCards(reflections);

  // Calculate live average for form preview
  const formAnswers = { q1: 0, q2: 0, q3: 0, q4: 0 };
  let formSubmitted = false;

  container.innerHTML = `
    <div class="reflection-page">
      <!-- Header -->
      <header class="page-header d-flex flex-wrap justify-between align-items-center gap-4">
        <div>
          <h1 class="page-title">${t('weeklyReflection')}</h1>
          <p class="page-subtitle">${t('reflectionSubtitle')}</p>
        </div>
      </header>

      <!-- 4 Stat Cards Ringkasan Kebiasaan -->
      <section class="reflection-stat-cards" aria-labelledby="stat-cards-title">
        <h2 id="stat-cards-title" class="sr-only">${t('habitSummary')}</h2>
        ${renderStatCards(statCards)}
      </section>

      <!-- Current Week Reflection Form -->
      <section class="card" aria-labelledby="current-week-title">
        <header class="card-header d-flex flex-wrap justify-between align-items-center gap-3">
          <h3 id="current-week-title" class="card-title">
            <svg class="icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
            ${t('thisWeekReflection')}
          </h3>
          <div class="d-flex flex-wrap align-items-center gap-2">
            <span class="date-range-pill">${formatReflectionDate(thisWeekStart)} – ${formatReflectionDate(thisWeekEnd)}</span>
            <span class="status-badge ${thisWeekReflection ? 'filled' : 'empty'}">
              ${thisWeekReflection ? t('reflectionStatusFilled') : t('reflectionStatusEmpty')}
            </span>
          </div>
        </header>
        <div class="card-body">
          ${thisWeekReflection ? renderCompletedReflection(thisWeekReflection) : renderReflectionForm()}
        </div>
      </section>

      <!-- Support Suggest Panel (Saran Layanan Dukungan) -->
      <section class="support-suggest-panel ${shouldSuggestSupport(thisWeekReflection || reflections[0]) ? 'active' : ''}" aria-labelledby="support-suggest-title">
        ${renderSupportSuggestPanel(thisWeekReflection || reflections[0])}
      </section>

      <!-- Insights (Wawasan Kebiasaan) -->
      <section class="card" aria-labelledby="insights-title">
        <header class="card-header">
          <h3 id="insights-title" class="card-title">
            <svg class="icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>
            ${t('insights')}
          </h3>
        </header>
        <div class="card-body">
          ${renderInsights(reflections, tasks)}
        </div>
      </section>

      <!-- Trend Chart (Tren Mingguan) -->
      <section class="card" aria-labelledby="trend-title">
        <header class="card-header d-flex flex-wrap justify-between align-items-center gap-3">
          <h3 id="trend-title" class="card-title">
            <svg class="icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"></polyline></svg>
            ${t('reflectionTrend')}
          </h3>
          <div class="chart-legend" role="list" aria-label="${t('chartLegend')}">
            ${renderTrendLegend()}
          </div>
        </header>
        <div class="card-body">
          ${reflections.length > 0 ? `
            <div id="reflection-chart" class="chart-container" role="img" aria-label="${t('reflectionTrendAria')}"></div>
          ` : `
            <p class="empty-state">${t('noReflectionData')}</p>
          `}
        </div>
      </section>

      <!-- History (Riwayat Refleksi) -->
      <section class="card" aria-labelledby="history-title">
        <header class="card-header">
          <h3 id="history-title" class="card-title">
            <svg class="icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
            ${t('reflectionHistory')}
          </h3>
        </header>
        <div class="card-body">
          ${reflections.length > 0 ? `
            <div class="reflection-history-list" role="list">
              ${(reflectionHistoryShowAll ? reflections : reflections.slice(0, 3)).map(reflection => renderHistoryCard(reflection)).join('')}
            </div>
            ${reflections.length > 3 ? `
              <div class="reflection-history-toggle" style="margin-top: 14px; text-align: center;">
                <button type="button" class="btn btn-ghost btn-sm" data-action="toggle-reflection-history">
                  ${reflectionHistoryShowAll ? t('showLess', { count: reflections.length }) : t('showAll', { count: reflections.length })}
                </button>
              </div>
            ` : ''}
          ` : `
            <p class="empty-state">${t('noReflectionsYet')}</p>
          `}
        </div>
      </section>
    </div>
  `;

  // Render trend chart (deduplicated by weekStart in chronological order)
  if (reflections.length > 0) {
    const seenWeeks = new Set();
    const uniqueChronological = reflections
      .filter(r => {
        const key = String(r.weekStart || r.id || '');
        if (seenWeeks.has(key)) return false;
        seenWeeks.add(key);
        return true;
      })
      .reverse();

    const chartData = uniqueChronological.map(r => ({
      date: new Date(r.weekStart),
      q1: r.q1,
      q2: r.q2,
      q3: r.q3,
      q4: r.q4,
      avg: Number(((r.q1 + r.q2 + r.q3 + r.q4) / 4).toFixed(2))
    }));
    renderReflectionChart('reflection-chart', chartData);
  }

  addEventListeners(container, studentId, thisWeekReflection, formAnswers);
}

function calculateStatCards(reflections) {
  if (reflections.length === 0) {
    return {
      avgScore: { value: '—', delta: null, label: t('avgScoreCard') },
      weeksReflected: { value: `0 ${t('weeks')}`, status: t('noWeeksYet'), label: t('weeksReflectedCard') },
      strongestAspect: { value: '—', aspect: '—', label: t('strongestAspectCard') },
      needsAttention: { value: '—', aspect: '—', label: t('needsAttentionCard') }
    };
  }

  // 1. Rata-rata Skor keseluruhan + delta vs minggu sebelumnya
  const allScores = reflections.flatMap(r => [r.q1, r.q2, r.q3, r.q4]);
  const avgScore = allScores.reduce((a, b) => a + b, 0) / allScores.length;

  let delta = null;
  if (reflections.length >= 2) {
    const currAvg = (reflections[0].q1 + reflections[0].q2 + reflections[0].q3 + reflections[0].q4) / 4;
    const prevAvg = (reflections[1].q1 + reflections[1].q2 + reflections[1].q3 + reflections[1].q4) / 4;
    const diff = currAvg - prevAvg;
    if (Math.abs(diff) >= 0.05) {
      delta = { value: diff > 0 ? `+${diff.toFixed(1)}` : diff.toFixed(1), trend: diff > 0 ? 'up' : 'down' };
    }
  }

  // 2. Minggu Terefleksi + status minggu ini
  const weeksReflected = reflections.length;
  const now = new Date();
  const thisWeekStart = getWeekStart(now).toISOString().split('T')[0];
  const thisWeekDone = reflections.some(r => r.weekStart === thisWeekStart);
  const statusText = thisWeekDone ? t('thisWeekDone') : t('thisWeekPending');
  const statusClass = thisWeekDone ? 'positive' : 'pending';

  // 3. Aspek Terkuat (rata-rata tertinggi Q1-Q4)
  const aspectAvgs = QUESTIONS.map(q => ({
    key: q.key,
    label: t(q.aspect),
    short: t(q.short),
    avg: reflections.reduce((sum, r) => sum + r[q.key], 0) / reflections.length
  }));
  const strongest = aspectAvgs.reduce((max, a) => a.avg > max.avg ? a : max, aspectAvgs[0]);

  // 4. Perlu Perhatian (rata-rata terendah Q1-Q4)
  const weakest = aspectAvgs.reduce((min, a) => a.avg < min.avg ? a : min, aspectAvgs[0]);

  return {
    avgScore: { value: `${avgScore.toFixed(1)} / 5.0`, delta, label: t('avgScoreCard') },
    weeksReflected: { value: `${weeksReflected} ${t('weeks')}`, status: statusText, statusClass, label: t('weeksReflectedCard') },
    strongestAspect: { value: `${strongest.avg.toFixed(1)}/5`, aspect: strongest.short, aspectFull: strongest.label, label: t('strongestAspectCard') },
    needsAttention: { value: `${weakest.avg.toFixed(1)}/5`, aspect: weakest.short, aspectFull: weakest.label, label: t('needsAttentionCard') }
  };
}

function renderStatCards(stats) {
  const deltaHtml = stats.avgScore.delta ? `
    <span class="stat-delta ${stats.avgScore.delta.trend}">
      ${stats.avgScore.delta.trend === 'up' ? '↑' : '↓'} ${stats.avgScore.delta.value}
    </span>
  ` : '<span class="stat-delta neutral">—</span>';

  return `
    <article class="reflection-stat-card" data-stat="avg-score">
      <div class="stat-icon avg-score" aria-hidden="true">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"></polyline></svg>
      </div>
      <div class="stat-body">
        <span class="stat-label">${stats.avgScore.label}</span>
        <span class="stat-value">${stats.avgScore.value}</span>
        ${deltaHtml}
      </div>
    </article>
    <article class="reflection-stat-card" data-stat="weeks">
      <div class="stat-icon weeks" aria-hidden="true">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
      </div>
      <div class="stat-body">
        <span class="stat-label">${stats.weeksReflected.label}</span>
        <span class="stat-value">${stats.weeksReflected.value}</span>
        <span class="stat-status ${stats.weeksReflected.statusClass}">${stats.weeksReflected.status}</span>
      </div>
    </article>
    <article class="reflection-stat-card positive" data-stat="strongest">
      <div class="stat-icon strongest" aria-hidden="true">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>
      </div>
      <div class="stat-body">
        <span class="stat-label">${stats.strongestAspect.label}</span>
        <span class="stat-value">${stats.strongestAspect.value}</span>
        <span class="stat-aspect">${stats.strongestAspect.aspect}</span>
      </div>
    </article>
    <article class="reflection-stat-card attention" data-stat="attention">
      <div class="stat-icon attention" aria-hidden="true">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>
      </div>
      <div class="stat-body">
        <span class="stat-label">${stats.needsAttention.label}</span>
        <span class="stat-value">${stats.needsAttention.value}</span>
        <span class="stat-aspect">${stats.needsAttention.aspect}</span>
      </div>
    </article>
  `;
}

function renderCompletedReflection(reflection) {
  const scores = [reflection.q1, reflection.q2, reflection.q3, reflection.q4];
  const avg = scores.reduce((a, b) => a + b, 0) / 4;

  return `
    <div class="reflection-completed">
      <div class="reflection-summary-grid">
        ${QUESTIONS.map((q, i) => `
          <div class="summary-item">
            <span class="summary-label">${t(q.label)}</span>
            <span class="summary-value">${renderStarsInline(scores[i])} <span class="score-mono">${scores[i]}/5</span></span>
          </div>
        `).join('')}
      </div>
      <div class="reflection-avg-badge">
        <span>${t('averageScore')}: </span>
        <strong class="${avg >= 4 ? 'high' : avg >= 3 ? 'medium' : 'low'}">${avg.toFixed(1)} / 5.0</strong>
      </div>
      ${reflection.notes ? `
        <div class="reflection-notes">
          <strong>${t('notes')}:</strong>
          <p>${formatReflectionNote(reflection.notes)}</p>
        </div>
      ` : ''}
      <p class="reflection-date">${t('submittedOn', { date: formatDateTime(new Date(reflection.createdAt)) })}</p>
      <button class="btn btn-secondary" data-action="edit-reflection">${t('editReflection')}</button>
    </div>
  `;
}

function renderSupportSuggestPanel(latestReflection) {
  const resources = supportResourceRepo.getActive().slice(0, 3);

  if (shouldSuggestSupport(latestReflection)) {
    // Active state: show specific recommendations based on reflection scores
    return `
      <div class="support-suggest-banner active">
        <div class="support-suggest-header">
          <svg class="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>
          <div>
            <h4 class="support-suggest-title">${t('supportSuggestTitle')}</h4>
            <p class="support-suggest-desc">${t('supportSuggestDesc')}</p>
          </div>
        </div>
        <div class="support-suggest-grid">
          ${resources.map(r => `
            <article class="support-suggest-card" role="listitem">
              <div class="support-card-header">
                <span class="support-card-category">${r.category}</span>
                <h5 class="support-card-name">${r.name}</h5>
              </div>
              <p class="support-card-description">${r.description}</p>
              <div class="support-card-meta">
                ${r.schedule ? `<span class="support-card-schedule"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>${r.schedule}</span>` : ''}
                ${r.location ? `<span class="support-card-location"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0"></path><circle cx="12" cy="10" r="3"></circle></svg>${r.location}</span>` : ''}
              </div>
              ${r.contact ? `<a href="${r.contact.startsWith('http') ? r.contact : 'mailto:' + r.contact}" class="support-card-contact" target="_blank" rel="noopener"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path><polyline points="22,6 12,13 2,6"></polyline></svg>${r.contact}</a>` : ''}
            </article>
          `).join('')}
        </div>
        <div class="support-suggest-footer">
          <button class="btn btn-secondary btn-sm" data-action="view-support-directory">${t('viewSupportDirectory')}</button>
          <a href="#/advisor-connect" class="btn btn-ghost btn-sm">${t('navAdvisorConnect')}</a>
        </div>
      </div>
    `;
  } else {
    // Normal state: collapsible/banner showing optional access
    return `
      <div class="support-suggest-banner optional">
        <div class="support-suggest-header">
          <svg class="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M12 16v-4"></path><path d="M12 8h.01"></path></svg>
          <div>
            <h4 class="support-suggest-title">${t('supportSuggestTitle')}</h4>
            <p class="support-suggest-desc">${t('supportSuggestOptional')}</p>
          </div>
        </div>
        <div class="support-suggest-footer">
          <button class="btn btn-secondary btn-sm" data-action="view-support-directory">${t('viewSupportDirectory')}</button>
          <a href="#/advisor-connect" class="btn btn-ghost btn-sm">${t('navAdvisorConnect')}</a>
        </div>
      </div>
    `;
  }
}

function renderReflectionForm() {
  const chips = QUICK_CHIPS[getLanguage()] || QUICK_CHIPS.en;

  return `
    <form id="reflection-form" novalidate>
      <div class="reflection-questions-grid" role="group" aria-labelledby="questions-heading">
        <h4 id="questions-heading" class="sr-only">${t('reflectionQuestions')}</h4>
        ${QUESTIONS.map((q, idx) => `
          <div class="question-card" role="group" aria-labelledby="q-title-${idx}">
            <span class="question-aspect">${t(q.short)}</span>
            <h4 id="q-title-${idx}" class="question-title">${t(q.label)}</h4>
            <p class="question-desc">${t(q.desc)}</p>
            <div class="star-rating" role="radiogroup" aria-label="${t(q.label)}" data-question="${q.key}">
              ${[1,2,3,4,5].map(v => `
                <input type="radio" class="sr-only" id="${q.key}-${v}" name="${q.key}" value="${v}" required aria-required="true">
                <label for="${q.key}-${v}" class="star-btn" data-value="${v}" data-question="${q.key}">
                  <span class="star" aria-hidden="true">★</span>
                  <span class="sr-only">${t(`rating${v}`)}</span>
                </label>
              `).join('')}
              <span class="rating-scale-label" aria-live="polite">${t('navTasks') === 'Tasks' ? 'Select 1–5' : 'Pilih 1–5'}</span>
            </div>
          </div>
        `).join('')}
      </div>

      <div class="form-group">
        <label for="reflection-notes" class="form-label">${t('notes')} <span class="optional">(${t('optional')})</span></label>
        <div class="quick-chips" role="group" aria-label="${t('quickPrompts')}">
          ${chips.map((chip, i) => `
            <button type="button" class="quick-chip" data-chip="${i}">${chip}</button>
          `).join('')}
        </div>
        <textarea id="reflection-notes" name="notes" class="form-input" rows="4" maxlength="1000" placeholder="${t('notesPlaceholder')}"></textarea>
      </div>

      <footer class="form-footer d-flex flex-wrap justify-between align-items-center gap-3">
        <div class="score-preview" aria-live="polite" aria-atomic="true">
          <span class="preview-text">${t('selectRatingsPreview')}</span>
          <span class="preview-score" hidden></span>
        </div>
        <button type="submit" class="btn btn-primary">${t('saveReflection')}</button>
      </footer>
    </form>
  `;
}

function renderStarsInline(value) {
  return '★'.repeat(value) + '☆'.repeat(5 - value);
}

function renderStars(value) {
  return '★'.repeat(value) + '☆'.repeat(5 - value);
}

function renderInsights(reflections, tasks) {
  if (reflections.length === 0) {
    return `<p class="empty-state">${t('noInsightsYet')}</p>`;
  }

  const completedTasks = tasks.filter(t => t.status === 'Completed').length;
  const pendingTasks = tasks.filter(t => t.status !== 'Completed').length;

  // Calculate estimation accuracy from recent reflections
  const recentReflections = reflections.slice(0, 4);
  const avgQ1 = recentReflections.reduce((sum, r) => sum + r.q1, 0) / recentReflections.length;
  const avgQ2 = recentReflections.reduce((sum, r) => sum + r.q2, 0) / recentReflections.length;

  const insights = [];

  if (avgQ1 >= 4) {
    insights.push({ type: 'positive', text: t('insightGoodPlanning'), action: null });
  } else if (avgQ1 < 3) {
    insights.push({ type: 'action', text: t('insightPlanningStruggles'), action: { label: t('viewTasks'), href: '#/tasks' } });
  }

  if (avgQ2 >= 4) {
    insights.push({ type: 'positive', text: t('insightAccurateEstimation'), action: null });
  } else if (avgQ2 < 3.5) {
    insights.push({ type: 'action', text: t('insightEstimationInaccurate'), action: { label: t('viewTasks'), href: '#/tasks' } });
  }

  if (completedTasks > 0 && pendingTasks > 0) {
    const completionRate = (completedTasks / (completedTasks + pendingTasks)) * 100;
    if (completionRate >= 80) {
      insights.push({ type: 'positive', text: t('insightHighCompletion', { rate: Math.round(completionRate) }), action: null });
    } else if (completionRate < 50) {
      insights.push({ type: 'action', text: t('insightLowCompletion', { rate: Math.round(completionRate) }), action: { label: t('viewAvailability'), href: '#/availability' } });
    }
  }

  if (insights.length === 0) {
    insights.push({ type: 'neutral', text: t('insightKeepTracking'), action: null });
  }

  return `
    <ul class="insights-list" role="list">
      ${insights.map(insight => `
        <li class="insight-item ${insight.type}">
          <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18" aria-hidden="true">
            ${insight.type === 'positive' ? '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline>' : ''}
            ${insight.type === 'action' ? '<circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line>' : ''}
            ${insight.type === 'neutral' ? '<circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line>' : ''}
          </svg>
          <span>${insight.text}</span>
          ${insight.action ? `
            <a href="${insight.action.href}" class="insight-action-link" data-action="${insight.action.label}">${insight.action.label} →</a>
          ` : ''}
        </li>
      `).join('')}
    </ul>
  `;
}

function renderTrendLegend() {
  const labels = [
    { key: 'trendLegendQ1', color: '#3B82F6' },
    { key: 'trendLegendQ2', color: '#10B981' },
    { key: 'trendLegendQ3', color: '#F59E0B' },
    { key: 'trendLegendQ4', color: '#EF4444' },
    { key: 'trendLegendAvg', color: '#8B5CF6', dash: true }
  ];

  return labels.map(l => `
    <span class="legend-item" role="listitem">
      <span class="legend-color ${l.dash ? 'dashed' : ''}" style="background: ${l.color};"></span>
      <span class="legend-label">${t(l.key)}</span>
    </span>
  `).join('');
}

function renderReflectionChart(containerId, data) {
  const container = document.getElementById(containerId);
  if (!container) return;

  // Fixed viewBox as specified: 880 x 260
  const width = 880;
  const height = 260;
  const padding = { top: 24, right: 24, bottom: 40, left: 56 };
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;

  const questions = [
    { key: 'q1', color: '#3B82F6', label: 'trendLegendQ1' },
    { key: 'q2', color: '#10B981', label: 'trendLegendQ2' },
    { key: 'q3', color: '#F59E0B', label: 'trendLegendQ3' },
    { key: 'q4', color: '#EF4444', label: 'trendLegendQ4' },
    { key: 'avg', color: '#8B5CF6', label: 'trendLegendAvg', dash: '5,5' }
  ];

  // xInset = 56 as specified
  const xInset = 56;
  const x = (i) => padding.left + xInset + (i / Math.max(1, data.length - 1)) * (chartWidth - 2 * xInset);
  const y = (value) => padding.top + chartHeight - ((value - 1) / 4) * chartHeight;

  let paths = '';
  questions.forEach(q => {
    const points = data.map((d, i) => `${x(i)},${y(d[q.key])}`).join(' ');
    paths += `
      <polyline
        fill="none"
        stroke="${q.color}"
        stroke-width="${q.key === 'avg' ? '2.5' : '2'}"
        ${q.dash ? `stroke-dasharray="${q.dash}"` : ''}
        points="${points}"
      ></polyline>
    `;
  });

  // Grid lines
  let gridLines = '';
  for (let v = 1; v <= 5; v++) {
    const yy = y(v);
    gridLines += `<line class="grid-line" x1="${padding.left}" y1="${yy}" x2="${width - padding.right}" y2="${yy}"></line>`;
  }

  // X-axis labels - font-size 12 as specified
  let xLabels = '';
  data.forEach((d, i) => {
    const xi = x(i);
    if (data.length <= 8 || i % Math.ceil(data.length / 6) === 0 || i === data.length - 1) {
      xLabels += `
        <text x="${xi}" y="${height - padding.bottom + 20}" text-anchor="middle" font-size="12" fill="var(--color-ink-muted)" dominant-baseline="hanging">
          ${formatReflectionDate(d.date, { month: 'short', day: 'numeric' })}
        </text>
      `;
    }
  });

  // Y-axis labels - font-size 12 as specified
  let yLabels = '';
  [1,2,3,4,5].forEach(v => {
    yLabels += `
      <text x="${padding.left - 10}" y="${y(v)}" text-anchor="end" font-size="12" fill="var(--color-ink-muted)" dominant-baseline="middle">
        ${v}
      </text>
    `;
  });

  // Data points (circles) with tooltips
  let dataPoints = '';
  questions.forEach(q => {
    data.forEach((d, i) => {
      const cx = x(i);
      const cy = y(d[q.key]);
      const aspectLabel = t(q.label);
      const dateStr = formatReflectionDate(d.date, { month: 'short', day: 'numeric' });
      const score = d[q.key];
      dataPoints += `
        <circle
          cx="${cx}"
          cy="${cy}"
          r="4.5"
          fill="${q.color}"
          stroke="var(--color-card)"
          stroke-width="2"
        >
          <title>${dateStr} — ${aspectLabel}: ${score}/5</title>
        </circle>
      `;
    });
  });

  container.innerHTML = `
    <svg viewBox="0 0 ${width} ${height}" class="reflection-chart-svg" role="img" aria-label="${t('reflectionTrendAria')}">
      ${gridLines}
      ${paths}
      ${dataPoints}
      ${xLabels}
      ${yLabels}
    </svg>
  `;
}

function renderHistoryCard(reflection) {
  const scores = [reflection.q1, reflection.q2, reflection.q3, reflection.q4];
  const avg = scores.reduce((a, b) => a + b, 0) / 4;
  const avgClass = avg >= 4 ? 'high' : avg >= 3 ? 'medium' : 'low';

  return `
    <article class="reflection-history-card" role="listitem">
      <header class="history-card-header d-flex flex-wrap justify-between align-items-center gap-3">
        <div class="history-date">${t('weekOf', { date: formatReflectionDate(new Date(reflection.weekStart)) })}</div>
        <div class="d-flex align-items-center gap-2">
          <span class="history-avg-pill ${avgClass}">${avg.toFixed(1)} / 5.0</span>
          ${reflection.id ? `<button type="button" class="btn btn-ghost btn-sm" data-action="delete-reflection" data-reflection-id="${reflection.id}" aria-label="${t('delete')}" title="${t('delete')}" style="width: 28px; height: 28px; min-width: 28px; min-height: 28px; padding: 0; display: inline-flex; align-items: center; justify-content: center; border-radius: 6px; color: var(--color-ink-muted);"><svg width="15" height="15" style="width: 15px; height: 15px; flex-shrink: 0;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg></button>` : ''}
        </div>
      </header>
      <div class="aspect-breakdown" role="list" aria-label="${t('aspectBreakdown')}">
        ${QUESTIONS.map((q, i) => `
          <div class="aspect-box" role="listitem">
            <span class="aspect-label">${t(q.short)}</span>
            <span class="aspect-stars">${renderStarsWithMuted(scores[i])}</span>
            <span class="aspect-score">${scores[i]}/5</span>
          </div>
        `).join('')}
      </div>
      ${reflection.notes ? `
        <div class="history-notes">
          <p>${formatReflectionNote(reflection.notes)}</p>
        </div>
      ` : ''}
    </article>
  `;
}

function renderStarsWithMuted(value) {
  return '<span class="star-filled">' + '★'.repeat(value) + '</span>' + '<span class="star-muted">' + '☆'.repeat(5 - value) + '</span>';
}

function addEventListeners(container, studentId, thisWeekReflection, formAnswers) {
  // Star rating interaction
  container.querySelectorAll('.star-rating').forEach(ratingGroup => {
    const questionKey = ratingGroup.dataset.question;
    const stars = ratingGroup.querySelectorAll('.star-btn');
    const scaleLabel = ratingGroup.querySelector('.rating-scale-label');
    const labels = RATING_LABELS[getLanguage()] || RATING_LABELS.en;

    // Sequential hover effect: when hovering star n, stars 1-n light up
    stars.forEach((star, idx) => {
      star.addEventListener('mouseenter', () => {
        stars.forEach((s, i) => {
          if (i <= idx) {
            s.style.background = 'rgba(245, 158, 11, 0.14)';
            s.style.borderColor = '#F59E0B';
            s.style.color = '#F59E0B';
          }
        });
        // Live label update on hover
        if (scaleLabel) {
          scaleLabel.textContent = `${idx + 1}/5 · ${labels[idx + 1] || ''}`;
        }
      });

      star.addEventListener('mouseleave', () => {
        // Restore filled state only
        stars.forEach((s, i) => {
          const isFilled = s.classList.contains('is-filled');
          if (!isFilled) {
            s.style.background = '';
            s.style.borderColor = '';
            s.style.color = '';
          }
        });
        // Restore label to current selection or default
        const currentValue = formAnswers[questionKey];
        if (scaleLabel) {
          if (currentValue > 0) {
            scaleLabel.textContent = `${currentValue}/5 · ${labels[currentValue] || ''}`;
          } else {
            scaleLabel.textContent = `${t('navTasks') === 'Tasks' ? 'Select 1–5' : 'Pilih 1–5'}`;
          }
        }
      });

      star.addEventListener('click', () => {
        const value = parseInt(star.dataset.value);
        formAnswers[questionKey] = value;

        // Update visual state
        stars.forEach((s, idx) => {
          if (idx < value) {
            s.classList.add('is-filled');
          } else {
            s.classList.remove('is-filled');
          }
        });

        // Update hidden radio
        const radio = ratingGroup.querySelector(`input[value="${value}"]`);
        if (radio) radio.checked = true;

        // Update scale label
        scaleLabel.textContent = `${value}/5 · ${labels[value] || ''}`;

        updateScorePreview(container, formAnswers);
      });

      star.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          e.preventDefault();
          const currentIdx = Array.from(stars).indexOf(star);
          const newIdx = e.key === 'ArrowRight' ? Math.min(currentIdx + 1, 4) : Math.max(currentIdx - 1, 0);
          stars[newIdx].click();
          stars[newIdx].focus();
        }
      });
    });
  });

  // Quick chips
  container.querySelectorAll('.quick-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      const textarea = container.querySelector('#reflection-notes');
      const current = textarea.value.trim();
      const addition = chip.textContent;
      textarea.value = current ? current + ' ' + addition : addition;
      textarea.focus();
    });
  });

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

  // Insight action links
  container.querySelectorAll('.insight-action-link').forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const href = link.getAttribute('href');
      if (href.startsWith('#')) {
        navigate(href.slice(1));
      }
    });
  });

  // View Support Directory button
  container.querySelector('[data-action="view-support-directory"]')?.addEventListener('click', () => {
    navigate('/support');
  });
}

function updateScorePreview(container, answers) {
  const preview = container.querySelector('.score-preview');
  const previewText = preview.querySelector('.preview-text');
  const previewScore = preview.querySelector('.preview-score');

  const filledCount = Object.values(answers).filter(v => v > 0).length;

  if (filledCount === 0) {
    previewText.textContent = t('selectRatingsPreview');
    previewScore.hidden = true;
  } else if (filledCount < 4) {
    previewText.textContent = t('partialRatingsPreview', { count: filledCount });
    previewScore.hidden = true;
  } else {
    const avg = Object.values(answers).reduce((a, b) => a + b, 0) / 4;
    previewText.textContent = t('averageScorePreview');
    previewScore.textContent = `${avg.toFixed(1)} / 5.0`;
    previewScore.hidden = false;
    previewScore.className = `preview-score ${avg >= 4 ? 'high' : avg >= 3 ? 'medium' : 'low'}`;
  }
}

function getLanguage() {
  return document.documentElement.lang || 'id';
}

export async function init(container, route) {
  // No additional initialization needed
}