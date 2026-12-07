/**
 * AOEWS Charts
 * SVG-based charts: gauge, bar chart, line chart, heatmap
 * No external dependencies
 */

import { formatHours, startOfDay, addDays, endOfDay } from './utils/date.js';
import { escapeHtml } from './ui.js';
import { t, getLanguage } from './i18n.js';

const GAUGE_COLORS = { LOW: 'var(--color-low)', MODERATE: 'var(--color-moderate)', HIGH: 'var(--color-high)' };

/**
 * Get localized risk label from risk level
 * @param {string} level - Risk level (LOW, MODERATE, HIGH)
 * @returns {string} Localized risk label
 */
export function riskLabel(level) {
  const key = { LOW: 'riskLow', MODERATE: 'riskModerate', HIGH: 'riskHigh' }[String(level).toUpperCase()];
  return key ? t(key) : t('riskLow');
}

/**
 * Create gauge SVG string (new spec for dashboard.css)
 * @param {Object} options - Gauge options
 * @returns {string} Gauge SVG markup
 */
export function gaugeSvg({ ratio = 0, level = 'LOW', label = '', ariaLabel = '' } = {}) {
  // Semicircle gauge: radius 45, center 100,100, circumference = 2*PI*45 ≈ 283
  // 150% ratio maps to full semicircle (180 degrees)
  const CX = 100, CY = 100, R = 45;
  const circumference = 2 * Math.PI * R; // ~283
  const finite = Number.isFinite(ratio);
  // Clamp ratio to 0-150, map to 0-1 for semicircle
  const f = finite ? Math.max(0, Math.min(ratio, 150)) / 150 : 1;
  const dashArray = circumference;
  const dashOffset = circumference * (1 - f); // 0 = full, circumference = empty
  const color = GAUGE_COLORS[String(level).toUpperCase()] || GAUGE_COLORS.LOW;
  const valueText = finite ? Math.round(ratio) + '%' : '∞';

  return `<svg class="dash-gauge-svg" viewBox="0 0 200 200" role="img" aria-label="${escapeHtml(ariaLabel || (valueText + ' ' + label))}" xmlns="http://www.w3.org/2000/svg">
    <circle class="dash-gauge-bg" cx="${CX}" cy="${CY}" r="${R}" fill="none" stroke="var(--color-border)" stroke-width="12" stroke-linecap="round"/>
    <circle class="dash-gauge-fill" cx="${CX}" cy="${CY}" r="${R}" fill="none" stroke="${color}" stroke-width="12" stroke-linecap="round" stroke-dasharray="${dashArray}" stroke-dashoffset="${dashOffset}"/>
  </svg>`;
}

/**
 * Risk Meter SVG - Semicircle with ticks at 75% and 100%, animated fill
 * Uses rm- prefix classes to avoid old CSS conflicts
 * @param {Object} options - Risk meter options
 * @returns {string} Risk meter SVG markup
 */
const METER_COLORS = { LOW: 'var(--color-low)', MODERATE: 'var(--color-moderate)', HIGH: 'var(--color-high)' };
const meterEsc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function riskMeterSvg({ ratio = 0, level = 'LOW', label = '' } = {}) {
  const CX = 100, CY = 100, R = 80, MAX = 150;
  const finite = Number.isFinite(ratio);
  const pct = finite ? Math.max(0, Math.min(ratio, MAX)) : MAX;
  const point = (p, r) => { const a = Math.PI * (1 - p / MAX); return [CX + r * Math.cos(a), CY - r * Math.sin(a)]; };
  const [ex, ey] = point(pct, R);
  const color = METER_COLORS[String(level).toUpperCase()] || METER_COLORS.LOW;
  const text = finite ? Math.round(ratio) + '%' : '∞';
  const tick = p => { const [x1, y1] = point(p, R - 12); const [x2, y2] = point(p, R + 12); return '<line class="rm-tick" x1="' + x1.toFixed(1) + '" y1="' + y1.toFixed(1) + '" x2="' + x2.toFixed(1) + '" y2="' + y2.toFixed(1) + '"/>'; };
  const fill = pct > 0 ? '<path class="rm-fill" d="M 20 100 A 80 80 0 0 1 ' + ex.toFixed(2) + ' ' + ey.toFixed(2) + '" pathLength="100" style="stroke:' + color + '"/>' : '';
  return '<svg class="rm-svg" viewBox="0 0 200 124" role="img" aria-label="' + meterEsc(text + ' ' + label) + '">'
    + '<path class="rm-track" d="M 20 100 A 80 80 0 0 1 180 100"/>'
    + fill + tick(75) + tick(100)
    + '<text class="rm-value" x="100" y="92">' + meterEsc(text) + '</text>'
    + '<text class="rm-label" x="100" y="114" style="fill:' + color + '">' + meterEsc(label) + '</text>'
    + '</svg>';
}

/**
 * Create semi-circle gauge (legacy DOM-based, delegates to gaugeSvg)
 * @param {Object} options - Gauge options
 * @returns {SVGElement} Gauge SVG
 */
export function createGauge(options) {
  const {
    value = 0,
    max = 100,
    showLabel = true,
    label = '',
    unit = '%',
    animated = true,
    className = '',
    thresholds = { low: 75, high: 100 }
  } = options;

  // Map legacy arguments to new gaugeSvg signature
  const ratio = max === 100 ? value : (value / max) * 100;
  let level = 'LOW';
  if (ratio >= thresholds.high) level = 'HIGH';
  else if (ratio >= thresholds.low) level = 'MODERATE';

  const svgString = gaugeSvg({
    ratio,
    level,
    label: showLabel ? label : '',
    ariaLabel: `${label}: ${Math.round(value)}${unit}`
  });

  // Parse string to SVG element
  const parser = new DOMParser();
  const doc = parser.parseFromString(svgString, 'image/svg+xml');
  const svg = doc.documentElement;
  if (className) svg.classList.add(...className.split(' '));
  return svg;
}

/**
 * Create horizontal bar chart
 * @param {Object} options - Bar chart options
 * @returns {SVGElement} Bar chart SVG
 */
export function createBarChart(options) {
  const {
    data = [],           // [{ label, value, max, color, metadata }]
    width = 400,
    height = 200,
    padding = { top: 20, right: 20, bottom: 40, left: 80 },
    showValues = true,
    showGrid = true,
    animated = true,
    className = ''
  } = options;

  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;

  // Find max value for scaling
  const maxValue = Math.max(...data.map(d => d.max || d.value), 1);

  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', `bar-chart ${className}`);
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'Bar chart');

  // Grid lines
  if (showGrid) {
    const gridGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    gridGroup.setAttribute('class', 'chart-grid');

    for (let i = 0; i <= 5; i++) {
      const y = padding.top + (chartHeight / 5) * i;
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.setAttribute('x1', padding.left);
      line.setAttribute('x2', width - padding.right);
      line.setAttribute('y1', y);
      line.setAttribute('y2', y);
      line.setAttribute('stroke', 'var(--color-border)');
      line.setAttribute('stroke-width', 1);
      gridGroup.appendChild(line);
    }
    svg.appendChild(gridGroup);
  }

  // Bars
  const barGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  barGroup.setAttribute('class', 'chart-bars');

  const barWidth = Math.min(40, chartWidth / data.length * 0.7);
  const barSpacing = (chartWidth - barWidth * data.length) / (data.length + 1);

  data.forEach((item, index) => {
    const x = padding.left + barSpacing + index * (barWidth + barSpacing);
    const barHeight = (item.value / maxValue) * chartHeight;
    const y = padding.top + chartHeight - barHeight;

    const bar = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    bar.setAttribute('class', `chart-bar ${item.color || ''}`);
    bar.setAttribute('x', x);
    bar.setAttribute('y', animated ? padding.top + chartHeight : y);
    bar.setAttribute('width', barWidth);
    bar.setAttribute('height', animated ? 0 : barHeight);
    bar.setAttribute('rx', 4);
    bar.setAttribute('fill', `var(--color-${item.color || 'accent'})`);
    bar.setAttribute('data-value', item.value);
    bar.setAttribute('data-label', item.label);
    barGroup.appendChild(bar);

    // Animate
    if (animated) {
      requestAnimationFrame(() => {
        bar.style.transition = 'height 0.8s cubic-bezier(0.25, 0.46, 0.45, 0.94), y 0.8s cubic-bezier(0.25, 0.46, 0.45, 0.94)';
        setTimeout(() => {
          bar.setAttribute('y', y);
          bar.setAttribute('height', barHeight);
        }, index * 50);
      });
    }

    // Value label
    if (showValues) {
      const valueText = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      valueText.setAttribute('class', 'chart-value');
      valueText.setAttribute('x', x + barWidth / 2);
      valueText.setAttribute('y', y - 4);
      valueText.setAttribute('text-anchor', 'middle');
      valueText.setAttribute('font-size', '11');
      valueText.setAttribute('fill', 'var(--color-ink-muted)');
      valueText.textContent = item.value !== undefined ? formatHours(item.value) : '';
      barGroup.appendChild(valueText);
    }
  });

  svg.appendChild(barGroup);

  // X-axis labels
  const labelGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  labelGroup.setAttribute('class', 'chart-labels');

  data.forEach((item, index) => {
    const x = padding.left + barSpacing + index * (barWidth + barSpacing) + barWidth / 2;
    const y = padding.top + chartHeight + 16;

    const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    text.setAttribute('class', 'chart-axis-label');
    text.setAttribute('x', x);
    text.setAttribute('y', y);
    text.setAttribute('text-anchor', 'middle');
    text.setAttribute('font-size', '10');
    text.setAttribute('fill', 'var(--color-ink-muted)');
    text.textContent = item.label;
    labelGroup.appendChild(text);
  });

  svg.appendChild(labelGroup);

  // Y-axis
  const yAxis = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  yAxis.setAttribute('x1', padding.left);
  yAxis.setAttribute('x2', padding.left);
  yAxis.setAttribute('y1', padding.top);
  yAxis.setAttribute('y2', padding.top + chartHeight);
  yAxis.setAttribute('stroke', 'var(--color-border)');
  yAxis.setAttribute('stroke-width', 1);
  svg.appendChild(yAxis);

  // X-axis
  const xAxis = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  xAxis.setAttribute('x1', padding.left);
  xAxis.setAttribute('x2', width - padding.right);
  xAxis.setAttribute('y1', padding.top + chartHeight);
  xAxis.setAttribute('y2', padding.top + chartHeight);
  xAxis.setAttribute('stroke', 'var(--color-border)');
  xAxis.setAttribute('stroke-width', 1);
  svg.appendChild(xAxis);

  return svg;
}

/**
 * Create stacked bar chart (for workload vs capacity per day)
 * @param {Object} options - Stacked bar chart options
 * @returns {SVGElement} Stacked bar chart SVG
 */
export function createStackedBarChart(options) {
  const {
    data = [],           // [{ label, workload, capacity, date, isToday }]
    width = 600,
    height = 300,
    padding = { top: 36, right: 24, bottom: 36, left: 44 },
    animated = true,
    className = ''
  } = options;

  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;

  // Calculate max value and use nice integer ticks
  const rawMaxValue = Math.max(...data.map(d => Math.max(d.workload || 0, d.capacity || 0)), 1);
  const maxValue = getNiceMaxValue(rawMaxValue);
  const step = [1, 2, 5, 10, 20, 50].find(s => maxValue / s <= 5) || 1;
  const numTicks = maxValue / step;

  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', `stacked-bar-chart chart-svg ${className}`);
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'Workload vs Capacity chart');
  svg.setAttribute('width', '100%');
  svg.setAttribute('height', 'auto');
  svg.setAttribute('style', 'display: block;');

  // Grid lines at nice tick intervals
  const gridGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  gridGroup.setAttribute('class', 'chart-grid');

  for (let i = 0; i <= numTicks; i++) {
    const y = padding.top + (chartHeight / numTicks) * i;
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    line.setAttribute('x1', padding.left);
    line.setAttribute('x2', width - padding.right);
    line.setAttribute('y1', y);
    line.setAttribute('y2', y);
    line.setAttribute('stroke', 'var(--color-border)');
    line.setAttribute('stroke-width', 1);
    gridGroup.appendChild(line);
  }
  svg.appendChild(gridGroup);

  // Y-axis value labels at nice tick intervals
  const yLabelGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  yLabelGroup.setAttribute('class', 'chart-y-labels');
  for (let i = 0; i <= numTicks; i++) {
    const y = padding.top + (chartHeight / numTicks) * i;
    const value = Math.round(maxValue * (1 - i / numTicks));
    const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    text.setAttribute('class', 'chart-y-label');
    text.setAttribute('x', padding.left - 10);
    text.setAttribute('y', y + 4);
    text.setAttribute('text-anchor', 'end');
    text.setAttribute('font-size', '11');
    text.setAttribute('fill', 'var(--color-ink-muted)');
    text.textContent = `${value}h`;
    yLabelGroup.appendChild(text);
  }
  svg.appendChild(yLabelGroup);

  // Capacity line - solid thin line
  const capacityPoints = data.map((d, i) => {
    const x = padding.left + (i + 0.5) * (chartWidth / data.length);
    const y = padding.top + chartHeight - (d.capacity / maxValue) * chartHeight;
    return `${x},${y}`;
  }).join(' ');

  const capacityLine = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
  capacityLine.setAttribute('class', 'capacity-line');
  capacityLine.setAttribute('points', capacityPoints);
  capacityLine.setAttribute('fill', 'none');
  capacityLine.setAttribute('stroke', 'var(--color-accent)');
  capacityLine.setAttribute('stroke-width', 2);
  capacityLine.setAttribute('stroke-dasharray', 'none');
  svg.appendChild(capacityLine);

  // Capacity dots
  data.forEach((d, i) => {
    const x = padding.left + (i + 0.5) * (chartWidth / data.length);
    const y = padding.top + chartHeight - (d.capacity / maxValue) * chartHeight;
    const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    dot.setAttribute('cx', x);
    dot.setAttribute('cy', y);
    dot.setAttribute('r', 4);
    dot.setAttribute('fill', 'var(--color-accent)');
    dot.setAttribute('stroke', 'var(--color-card)');
    dot.setAttribute('stroke-width', 2);
    svg.appendChild(dot);
  });

  // Workload bars - colored by status vs day's capacity
  const barGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  barGroup.setAttribute('class', 'chart-bars');

  const barWidth = Math.min(50, chartWidth / data.length * 0.6);

  data.forEach((item, index) => {
    const x = padding.left + (index + 0.5) * (chartWidth / data.length) - barWidth / 2;
    const barHeight = (item.workload / maxValue) * chartHeight;
    const y = padding.top + chartHeight - barHeight;

    // Determine color based on workload vs capacity ratio
    let colorClass = 'low';
    const ratio = item.capacity > 0 ? (item.workload / item.capacity) * 100 : (item.workload > 0 ? 100 : 0);
    if (ratio >= 100) colorClass = 'high';
    else if (ratio >= 75) colorClass = 'moderate';
    // else colorClass = 'low' (safe)

    const bar = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    bar.setAttribute('class', `chart-bar workload-bar ${colorClass}`);
    bar.setAttribute('x', x);
    bar.setAttribute('y', animated ? padding.top + chartHeight : y);
    bar.setAttribute('width', barWidth);
    bar.setAttribute('height', animated ? 0 : barHeight);
    bar.setAttribute('rx', 4);
    bar.setAttribute('fill', `var(--color-${colorClass})`);
    bar.setAttribute('data-workload', item.workload);
    bar.setAttribute('data-capacity', item.capacity);
    bar.setAttribute('data-ratio', ratio.toFixed(1));
    bar.setAttribute('data-label', item.label);

    // Add tooltip <title> element
    const title = document.createElementNS('http://www.w3.org/2000/svg', 'title');
    const workloadStr = typeof item.workload === 'number' ? item.workload.toFixed(1) : item.workload;
    const capacityStr = typeof item.capacity === 'number' ? item.capacity.toFixed(1) : item.capacity;
    title.textContent = `${item.label}\nBeban: ${workloadStr}h\nKapasitas: ${capacityStr}h${ratio > 0 ? `\nRasio: ${ratio.toFixed(0)}%` : ''}`;
    bar.appendChild(title);

    barGroup.appendChild(bar);

    if (animated) {
      requestAnimationFrame(() => {
        bar.style.transition = 'height 0.8s cubic-bezier(0.25, 0.46, 0.45, 0.94), y 0.8s cubic-bezier(0.25, 0.46, 0.45, 0.94)';
        setTimeout(() => {
          bar.setAttribute('y', y);
          bar.setAttribute('height', barHeight);
        }, index * 50);
      });
    }
  });

  svg.appendChild(barGroup);

  // X-axis labels - locale-aware, today bold
  const labelGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  labelGroup.setAttribute('class', 'chart-labels');

  data.forEach((item, index) => {
    const x = padding.left + (index + 0.5) * (chartWidth / data.length);
    const y = padding.top + chartHeight + 16;

    const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    text.setAttribute('class', 'chart-axis-label');
    text.setAttribute('x', x);
    text.setAttribute('y', y);
    text.setAttribute('text-anchor', 'middle');
    text.setAttribute('font-size', '11');
    text.setAttribute('fill', 'var(--color-ink-muted)');

    // Use the pre-formatted label from data (already localized in createWorkloadBarChart)
    let label = item.label;

    // Make today bold
    if (item.isToday) {
      text.setAttribute('font-weight', '700');
      text.setAttribute('fill', 'var(--color-ink)');
    }

    text.textContent = label;
    labelGroup.appendChild(text);
  });

  svg.appendChild(labelGroup);

  // Y-axis
  const yAxis = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  yAxis.setAttribute('x1', padding.left);
  yAxis.setAttribute('x2', padding.left);
  yAxis.setAttribute('y1', padding.top);
  yAxis.setAttribute('y2', padding.top + chartHeight);
  yAxis.setAttribute('stroke', 'var(--color-border)');
  yAxis.setAttribute('stroke-width', 1);
  svg.appendChild(yAxis);

  // X-axis
  const xAxis = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  xAxis.setAttribute('x1', padding.left);
  xAxis.setAttribute('x2', width - padding.right);
  xAxis.setAttribute('y1', padding.top + chartHeight);
  xAxis.setAttribute('y2', padding.top + chartHeight);
  xAxis.setAttribute('stroke', 'var(--color-border)');
  xAxis.setAttribute('stroke-width', 1);
  svg.appendChild(xAxis);

  // NO SVG LEGEND - will be rendered as HTML by caller
  // Legend data is returned via chart.dataset for HTML rendering
  svg.dataset.legendItems = JSON.stringify([
    { key: 'legendSafe', color: 'var(--color-low)', type: 'rect' },
    { key: 'legendApproaching', color: 'var(--color-moderate)', type: 'rect' },
    { key: 'legendExceeds', color: 'var(--color-high)', type: 'rect' },
    { key: 'legendCapacity', color: 'var(--color-accent)', type: 'line' }
  ]);

  return svg;
}

/**
 * Get a nice integer max value for Y-axis ticks
 * @param {number} maxValue - Raw max value
 * @returns {number} Nice max value with step from [1,2,5,10,20,50]
 */
function getNiceMaxValue(maxValue) {
  const steps = [1, 2, 5, 10, 20, 50];
  const targetSteps = 5;
  const idealStep = maxValue / targetSteps;

  // Find the step that gives us <= 5 ticks
  const step = steps.find(s => maxValue / s <= targetSteps) || steps[steps.length - 1];
  return Math.ceil(maxValue / step) * step;
}

/**
 * Create line chart (for history trend)
 * @param {Object} options - Line chart options
 * @returns {SVGElement} Line chart SVG
 */
export function createLineChart(options) {
  const {
    data = [],           // [{ x, y, label }]
    width = 500,
    height = 200,
    padding = { top: 20, right: 20, bottom: 40, left: 60 },
    color = 'accent',
    showPoints = true,
    showArea = true,
    animated = true,
    className = ''
  } = options;

  if (data.length === 0) return createEmptyChart(width, height, 'No data');

  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;

  const xValues = data.map(d => d.x);
  const yValues = data.map(d => d.y);
  const minY = Math.min(...yValues);
  const maxY = Math.max(...yValues);
  const yRange = maxY - minY || 1;

  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', `line-chart ${className}`);
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'Line chart');

  // Grid
  const gridGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  gridGroup.setAttribute('class', 'chart-grid');

  for (let i = 0; i <= 4; i++) {
    const y = padding.top + (chartHeight / 4) * i;
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    line.setAttribute('x1', padding.left);
    line.setAttribute('x2', width - padding.right);
    line.setAttribute('y1', y);
    line.setAttribute('y2', y);
    line.setAttribute('stroke', 'var(--color-border)');
    line.setAttribute('stroke-width', 1);
    gridGroup.appendChild(line);
  }
  svg.appendChild(gridGroup);

  // Area
  if (showArea) {
    let areaPath = `M ${padding.left} ${padding.top + chartHeight}`;
    data.forEach((d, i) => {
      const x = padding.left + (i / (data.length - 1 || 1)) * chartWidth;
      const y = padding.top + chartHeight - ((d.y - minY) / yRange) * chartHeight;
      areaPath += ` L ${x} ${y}`;
    });
    areaPath += ` L ${padding.left + chartWidth} ${padding.top + chartHeight} Z`;

    const area = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    area.setAttribute('class', 'chart-area');
    area.setAttribute('d', areaPath);
    area.setAttribute('fill', `var(--color-${color})`);
    area.setAttribute('fill-opacity', 0.1);
    svg.appendChild(area);
  }

  // Line
  let linePath = '';
  data.forEach((d, i) => {
    const x = padding.left + (i / (data.length - 1 || 1)) * chartWidth;
    const y = padding.top + chartHeight - ((d.y - minY) / yRange) * chartHeight;
    linePath += `${i === 0 ? 'M' : 'L'} ${x} ${y} `;
  });

  const line = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  line.setAttribute('class', 'chart-line');
  line.setAttribute('d', linePath);
  line.setAttribute('fill', 'none');
  line.setAttribute('stroke', `var(--color-${color})`);
  line.setAttribute('stroke-width', 2);
  line.setAttribute('stroke-linecap', 'round');
  line.setAttribute('stroke-linejoin', 'round');

  if (animated) {
    const length = line.getTotalLength();
    line.setAttribute('stroke-dasharray', length);
    line.setAttribute('stroke-dashoffset', length);
    requestAnimationFrame(() => {
      line.style.transition = 'stroke-dashoffset 1s cubic-bezier(0.25, 0.46, 0.45, 0.94)';
      line.setAttribute('stroke-dashoffset', 0);
    });
  }

  svg.appendChild(line);

  // Points
  if (showPoints) {
    data.forEach((d, i) => {
      const x = padding.left + (i / (data.length - 1 || 1)) * chartWidth;
      const y = padding.top + chartHeight - ((d.y - minY) / yRange) * chartHeight;

      const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      circle.setAttribute('class', 'chart-point');
      circle.setAttribute('cx', x);
      circle.setAttribute('cy', y);
      circle.setAttribute('r', 4);
      circle.setAttribute('fill', `var(--color-${color})`);
      circle.setAttribute('stroke', 'var(--color-card)');
      circle.setAttribute('stroke-width', 2);
      circle.setAttribute('data-x', d.x);
      circle.setAttribute('data-y', d.y);
      circle.setAttribute('data-label', d.label || '');
      svg.appendChild(circle);
    });
  }

  // X-axis labels
  const labelGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  labelGroup.setAttribute('class', 'chart-labels');

  data.forEach((d, i) => {
    if (i % Math.max(1, Math.ceil(data.length / 8)) === 0) {
      const x = padding.left + (i / (data.length - 1 || 1)) * chartWidth;
      const y = padding.top + chartHeight + 16;

      const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      text.setAttribute('class', 'chart-axis-label');
      text.setAttribute('x', x);
      text.setAttribute('y', y);
      text.setAttribute('text-anchor', 'middle');
      text.setAttribute('font-size', '10');
      text.setAttribute('fill', 'var(--color-ink-muted)');
      text.textContent = d.label || d.x;
      labelGroup.appendChild(text);
    }
  });

  svg.appendChild(labelGroup);

  // Y-axis labels
  for (let i = 0; i <= 4; i++) {
    const y = padding.top + (chartHeight / 4) * i;
    const value = maxY - (i / 4) * yRange;

    const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    text.setAttribute('class', 'chart-axis-label');
    text.setAttribute('x', padding.left - 8);
    text.setAttribute('y', y + 4);
    text.setAttribute('text-anchor', 'end');
    text.setAttribute('font-size', '10');
    text.setAttribute('fill', 'var(--color-ink-muted)');
    text.textContent = formatHours(value);
    svg.appendChild(text);
  }

  // Axes
  const yAxis = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  yAxis.setAttribute('x1', padding.left);
  yAxis.setAttribute('x2', padding.left);
  yAxis.setAttribute('y1', padding.top);
  yAxis.setAttribute('y2', padding.top + chartHeight);
  yAxis.setAttribute('stroke', 'var(--color-border)');
  yAxis.setAttribute('stroke-width', 1);
  svg.appendChild(yAxis);

  const xAxis = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  xAxis.setAttribute('x1', padding.left);
  xAxis.setAttribute('x2', width - padding.right);
  xAxis.setAttribute('y1', padding.top + chartHeight);
  xAxis.setAttribute('y2', padding.top + chartHeight);
  xAxis.setAttribute('stroke', 'var(--color-border)');
  xAxis.setAttribute('stroke-width', 1);
  svg.appendChild(xAxis);

  return svg;
}

/**
 * Create heatmap calendar
 * @param {Object} options - Heatmap options
 * @returns {SVGElement} Heatmap SVG
 */
export function createHeatmap(options) {
  const {
    data = [],           // [{ date: Date, value: number, label }]
    year = new Date().getFullYear(),
    month = new Date().getMonth(), // 0-11
    cellSize = 28,
    gap = 2,
    width = 280,
    height = 280,
    className = ''
  } = options;

  // Get month days
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  const startDay = firstDay.getDay(); // 0 = Sunday
  const daysInMonth = lastDay.getDate();

  // Create lookup for data
  const dataMap = {};
  data.forEach(d => {
    const key = d.date instanceof Date ? d.date.toISOString().split('T')[0] : d.date;
    dataMap[key] = d;
  });

  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', `heatmap ${className}`);
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'Calendar heatmap');

  // Day headers
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const headerGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  headerGroup.setAttribute('class', 'heatmap-headers');

  dayNames.forEach((day, i) => {
    const x = i * (cellSize + gap) + cellSize / 2;
    const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    text.setAttribute('x', x);
    text.setAttribute('y', 16);
    text.setAttribute('text-anchor', 'middle');
    text.setAttribute('font-size', '9');
    text.setAttribute('fill', 'var(--color-ink-muted)');
    text.textContent = day;
    headerGroup.appendChild(text);
  });
  svg.appendChild(headerGroup);

  // Cells
  const cellGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  cellGroup.setAttribute('class', 'heatmap-cells');
  cellGroup.setAttribute('transform', `translate(0, 24)`);

  let day = 1;
  for (let week = 0; week < 6; week++) {
    for (let weekday = 0; weekday < 7; weekday++) {
      const x = weekday * (cellSize + gap);
      const y = week * (cellSize + gap);

      if (week === 0 && weekday < startDay) {
        // Empty cell before month start
        const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
        rect.setAttribute('x', x);
        rect.setAttribute('y', y);
        rect.setAttribute('width', cellSize);
        rect.setAttribute('height', cellSize);
        rect.setAttribute('rx', 3);
        rect.setAttribute('fill', 'transparent');
        cellGroup.appendChild(rect);
        continue;
      }

      if (day > daysInMonth) break;

      const date = new Date(year, month, day);
      const dateKey = date.toISOString().split('T')[0];
      const cellData = dataMap[dateKey];

      const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      rect.setAttribute('x', x);
      rect.setAttribute('y', y);
      rect.setAttribute('width', cellSize);
      rect.setAttribute('height', cellSize);
      rect.setAttribute('rx', 3);
      rect.setAttribute('class', 'heatmap-cell');
      rect.setAttribute('data-date', dateKey);
      rect.setAttribute('data-value', cellData?.value || 0);

      if (cellData) {
        const intensity = Math.min(cellData.value / 8, 1); // Normalize to 8 hours
        const color = intensity > 0.75 ? 'var(--color-high)' :
                      intensity > 0.4 ? 'var(--color-moderate)' :
                      intensity > 0 ? 'var(--color-low)' : 'var(--color-border)';
        rect.setAttribute('fill', color);
        rect.setAttribute('data-intensity', intensity.toFixed(2));
      } else {
        rect.setAttribute('fill', 'var(--color-border)');
        rect.setAttribute('opacity', 0.3);
      }

      // Day number
      const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      text.setAttribute('x', x + cellSize / 2);
      text.setAttribute('y', y + cellSize / 2 + 3);
      text.setAttribute('text-anchor', 'middle');
      text.setAttribute('font-size', '10');
      text.setAttribute('fill', cellData ? 'white' : 'var(--color-ink-muted)');
      text.setAttribute('font-weight', cellData ? 'bold' : 'normal');
      text.textContent = day;

      cellGroup.appendChild(rect);
      cellGroup.appendChild(text);

      day++;
    }
  }

  svg.appendChild(cellGroup);

  return svg;
}

/**
 * Create empty chart placeholder
 */
function createEmptyChart(width, height, message) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.setAttribute('class', 'empty-chart');

  const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
  text.setAttribute('x', width / 2);
  text.setAttribute('y', height / 2);
  text.setAttribute('text-anchor', 'middle');
  text.setAttribute('fill', 'var(--color-ink-subtle)');
  text.setAttribute('font-size', '14');
  text.textContent = message;
  svg.appendChild(text);

  return svg;
}

/**
 * Render chart into container
 * @param {HTMLElement} container - Container element
 * @param {SVGElement} chart - Chart SVG
 * @param {boolean} clear - Clear container first
 */
export function renderChart(container, chart, clear = true) {
  if (clear) {
    container.innerHTML = '';
  }
  container.appendChild(chart);
}

/**
 * Update gauge value
 * @param {SVGElement} gauge - Gauge SVG
 * @param {number} value - New value (0-100+)
 * @param {number} max - Max value
 */
export function updateGauge(gauge, value, max = 100) {
  const progressPath = gauge.querySelector('.gauge-progress');
  if (!progressPath) return;

  // Fixed geometry per new spec
  const r = 90;
  const circumference = 2 * Math.PI * r;
  const progress = Math.min(value / max, 1);
  const dashoffset = circumference * (1 - progress);

  progressPath.setAttribute('stroke-dashoffset', dashoffset);

  // Update color class based on progress percentage (consistent with createGauge)
  progressPath.classList.remove('low', 'moderate', 'high');
  let colorClass = 'low';
  if (progress >= 1) colorClass = 'high';
  else if (progress >= 0.75) colorClass = 'moderate';
  progressPath.classList.add(colorClass);

  // Update label
  const valueText = gauge.querySelector('.gauge-value-text');
  if (valueText) {
    valueText.textContent = `${Math.round(value)}${max === 100 ? '%' : ''}`;
  }
}

/**
 * Update bar chart data
 * @param {SVGElement} chart - Chart SVG
 * @param {Array} data - New data
 */
export function updateBarChart(chart, data) {
  const bars = chart.querySelectorAll('.chart-bar');
  const values = chart.querySelectorAll('.chart-value');
  const labels = chart.querySelectorAll('.chart-axis-label');

  const maxValue = Math.max(...data.map(d => d.max || d.value), 1);
  const chartHeight = chart.viewBox.baseVal.height - 60; // approximate

  data.forEach((item, index) => {
    if (bars[index]) {
      const barHeight = (item.value / maxValue) * chartHeight;
      const y = chart.viewBox.baseVal.height - 40 - barHeight;
      bars[index].setAttribute('y', y);
      bars[index].setAttribute('height', barHeight);
      bars[index].setAttribute('data-value', item.value);
    }
    if (values[index]) {
      values[index].textContent = formatHours(item.value);
    }
    if (labels[index]) {
      labels[index].textContent = item.label;
    }
  });
}
/**
 * Wrapper functions for easier usage in views
 */

// Render gauge into container by ID
export function renderGauge(containerId, options) {
  const container = document.getElementById(containerId);
  if (!container) return;

  const gauge = createGauge({
    ...options,
    animated: options.animated !== false
  });

  renderChart(container, gauge);
  return gauge;
}

// Render bar chart into container by ID
// Supports two formats:
// 1. Legacy: { data: [{label, value, max, color}], width, height, padding, ... }
// 2. Workload: { tasks, availability, windowDays, now }
export function renderBarChart(containerId, options) {
  const container = document.getElementById(containerId);
  if (!container) return;

  // Detect workload data format
  if (options.tasks && options.availability && options.windowDays && options.now) {
    const chart = createWorkloadBarChart(options);
    renderChart(container, chart);

    // Add HTML legend above chart for workload format
    addWorkloadChartLegend(container, chart);

    return chart;
  }

  // Legacy format
  const chart = createBarChart(options);
  renderChart(container, chart);
  return chart;
}

/**
 * Add HTML legend above the workload chart
 * @param {HTMLElement} container - Chart container
 * @param {SVGElement} chart - Chart SVG element
 */
function addWorkloadChartLegend(container, chart) {
  // Remove existing legend if any
  const existingLegend = container.querySelector('.dash-chart-legend');
  if (existingLegend) existingLegend.remove();

  // Get legend data from chart dataset
  let legendItems = [];
  try {
    legendItems = JSON.parse(chart.dataset.legendItems || '[]');
  } catch (e) {
    console.warn('[charts] Failed to parse legend items', e);
  }

  if (legendItems.length === 0) return;

  // Create legend container
  const legendContainer = document.createElement('div');
  legendContainer.className = 'dash-chart-legend';
  legendContainer.setAttribute('role', 'list');
  legendContainer.setAttribute('aria-label', t('chartLegend') || 'Chart legend');

  // Build legend HTML using t() for translations
  const legendHTML = legendItems.map(item => `
    <div class="dash-legend-item" data-legend-type="${item.type}" role="listitem">
      <span class="dash-legend-swatch" style="--legend-color: ${item.color};" aria-hidden="true"></span>
      <span class="dash-legend-label">${t(item.key)}</span>
    </div>
  `).join('');

  legendContainer.innerHTML = legendHTML;

  // Insert legend before the chart SVG
  const chartSvg = container.querySelector('svg');
  if (chartSvg) {
    container.insertBefore(legendContainer, chartSvg);
  } else {
    container.prepend(legendContainer);
  }
}

/**
 * Create workload bar chart from tasks and availability
 * @param {Object} options - { tasks, availability, windowDays, now }
 * @returns {SVGElement} Bar chart SVG
 */
function createWorkloadBarChart({ tasks, availability, windowDays, now }) {
  const start = startOfDay(now);
  const end = addDays(start, windowDays - 1);

  // Aggregate task hours per day (remaining hours for tasks due on that day)
  const taskHoursByDay = {};
  tasks.forEach(task => {
    const due = startOfDay(new Date(task.dueDate));
    if (due >= start && due <= end) {
      const remaining = Math.max(task.estimatedHours - task.actualHours, 0);
      const dayKey = due.toISOString().split('T')[0];
      taskHoursByDay[dayKey] = (taskHoursByDay[dayKey] || 0) + remaining;
    }
  });

  // Aggregate availability hours per day
  // Availability records have periodStart, periodEnd, availableHours (total for period)
  // Calculate daily hours by prorating availableHours across the period days
  const availHoursByDay = {};
  availability.forEach(avail => {
    const availStart = startOfDay(new Date(avail.startDate || avail.periodStart));
    const availEnd = endOfDay(new Date(avail.endDate || avail.periodEnd));
    const overlapStart = new Date(Math.max(availStart.getTime(), start.getTime()));
    const overlapEnd = new Date(Math.min(availEnd.getTime(), end.getTime()));

    if (overlapStart <= overlapEnd) {
      const periodDays = Math.ceil((availEnd - availStart) / (1000 * 60 * 60 * 24)) + 1;
      const dailyHours = (avail.availableHours || 0) / Math.max(periodDays, 1);

      for (let d = new Date(overlapStart); d <= overlapEnd; d.setDate(d.getDate() + 1)) {
        const dayKey = d.toISOString().split('T')[0];
        availHoursByDay[dayKey] = (availHoursByDay[dayKey] || 0) + dailyHours;
      }
    }
  });

  // Debug: log daily breakdown
  if (typeof console !== 'undefined' && console.table) {
    const debugData = [];
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      const dayKey = d.toISOString().split('T')[0];
      const label = d.toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' });
      debugData.push({
        hari: label,
        beban: taskHoursByDay[dayKey] || 0,
        kapasitas: Math.round((availHoursByDay[dayKey] || 0) * 10) / 10
      });
    }
    console.table(debugData);
  }

  // Verify capacity calculation (daily sum should approximately equal total available hours in window)
  const totalCapacity = Object.values(availHoursByDay).reduce((a, b) => a + b, 0);
  const totalWorkload = Object.values(taskHoursByDay).reduce((a, b) => a + b, 0);
  const totalAvailableInWindow = availability.reduce((sum, a) => sum + (a.availableHours || 0), 0);
  // Note: totalCapacity may differ from totalAvailableInWindow due to window overlap proration
  console.assert(Number.isFinite(totalCapacity) && Number.isFinite(totalWorkload),
    `Capacity/Workload calculation error: capacity=${totalCapacity}, workload=${totalWorkload}`);

  // Build data for each day in window
  const data = [];
  const todayKey = startOfDay(new Date()).toISOString().split('T')[0];
  const lang = getLanguage();
  const locale = lang === 'id' ? 'id-ID' : 'en-US';

  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    const dayKey = d.toISOString().split('T')[0];
    const label = d.toLocaleDateString(locale, { weekday: 'short', day: 'numeric' });
    const workload = taskHoursByDay[dayKey] || 0;
    const capacity = Math.round((availHoursByDay[dayKey] || 0) * 10) / 10;
    data.push({ label, workload, capacity, date: new Date(d), isToday: dayKey === todayKey });
  }

  // Create chart SVG first
  const chart = createStackedBarChart({
    data,
    width: 600,
    height: 300,
    padding: { top: 36, right: 24, bottom: 36, left: 44 },
    animated: true
  });

  return chart;
}

// Render stacked bar chart into container by ID
export function renderStackedBarChart(containerId, options) {
  const container = document.getElementById(containerId);
  if (!container) return;
  
  const chart = createStackedBarChart(options);
  renderChart(container, chart);
  return chart;
}

// Render line chart into container by ID
export function renderLineChart(containerId, data, options = {}) {
  const container = document.getElementById(containerId);
  if (!container) return;
  
  const chart = createLineChart({ data, ...options });
  renderChart(container, chart);
  return chart;
}

// Render heatmap into container by ID
export function renderHeatmap(containerId, options) {
  const container = document.getElementById(containerId);
  if (!container) return;
  
  const chart = createHeatmap(options);
  renderChart(container, chart);
  return chart;
}
