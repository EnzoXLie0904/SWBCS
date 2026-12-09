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
 * Risk Meter SVG - Polished semicircle gauge with gradient fill, scale labels, and pill badge
 * Arc: 220° open arc from 160° (bottom-left) to 380° (bottom-right), viewBox="0 0 240 200"
 * Uses standard SVG screen coords: x = CX + R*cos(rad), y = CY + R*sin(rad), sweep=1 (clockwise)
 * @param {Object} options - Risk meter options
 * @returns {string} Risk meter SVG markup
 */
const METER_COLORS = { LOW: 'var(--color-low)', MODERATE: 'var(--color-moderate)', HIGH: 'var(--color-high)' };
const METER_GRADIENTS = {
  LOW: 'url(#rm-grad-low)',
  MODERATE: 'url(#rm-grad-moderate)',
  HIGH: 'url(#rm-grad-high)'
};
const meterEsc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function riskMeterSvg({ ratio = 0, level = 'LOW', label = '' } = {}) {
  // Geometry constants - IDENTICAL for track and progress
  const CX = 120, CY = 108, R = 78, MAX = 150;
  const START_ANGLE = 160; // degrees, bottom-left (~8:20)
  const END_ANGLE = 380;   // degrees, bottom-right (~3:40) -> 220° arc curving UP through top
  const ARC_DEGREES = END_ANGLE - START_ANGLE; // 220°

  const finite = Number.isFinite(ratio);
  const clampedRatio = finite ? Math.max(0, Math.min(ratio, MAX)) : MAX;
  const pct = (clampedRatio / MAX) * 100; // 0-100 mapping to arc length (clamped for progress)
  const color = METER_COLORS[String(level).toUpperCase()] || METER_COLORS.LOW;
  const gradient = METER_GRADIENTS[String(level).toUpperCase()] || METER_GRADIENTS.LOW;
  // Text shows ACTUAL ratio (not clamped) so 247% displays as 247%
  const text = finite ? Math.round(ratio) + '%' : '∞';

  // Compute IDENTICAL arc path for both track and progress
  // Standard SVG screen coords: 0°=right, 90°=down, 180°=left, 270°=up
  const startRad = START_ANGLE * Math.PI / 180;
  const endRad = END_ANGLE * Math.PI / 180;
  const sx = CX + R * Math.cos(startRad);  // ~46.7
  const sy = CY + R * Math.sin(startRad);  // ~134.7
  const ex = CX + R * Math.cos(endRad);    // ~193.3
  const ey = CY + R * Math.sin(endRad);    // ~134.7
  // large-arc=1 (220° > 180°), sweep=1 (clockwise = curves UP through top)
  const arcPath = `M ${sx.toFixed(2)} ${sy.toFixed(2)} A ${R} ${R} 0 1 1 ${ex.toFixed(2)} ${ey.toFixed(2)}`;

  // Scale labels at arc ends (0% at left, 150%+ at right) - below arc ends
  const labelY = 156;
  // Pill badge centered at bottom
  const badgeColor = color;
  const badgeBg = level === 'HIGH' ? 'rgba(224, 90, 74, 0.14)' :
                  level === 'MODERATE' ? 'rgba(232, 168, 56, 0.14)' :
                  'rgba(122, 168, 116, 0.14)';
  const statusText = meterEsc(label);
  const badgeWidth = Math.max(72, statusText.length * 6.5 + 24);
  const badgeX = CX - badgeWidth / 2;
  const badgeY = 168; // pill top, height 24 -> bottom at 192, fits in viewBox 200

  return `<svg class="rm-svg" viewBox="0 0 240 200" role="img" aria-label="${meterEsc(text + ' ' + label)}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="rm-grad-low" x1="0%" y1="100%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="var(--color-low)"/>
        <stop offset="100%" stop-color="#95D68C"/>
      </linearGradient>
      <linearGradient id="rm-grad-moderate" x1="0%" y1="100%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="var(--color-moderate)"/>
        <stop offset="100%" stop-color="#FFD166"/>
      </linearGradient>
      <linearGradient id="rm-grad-high" x1="0%" y1="100%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="var(--color-high)"/>
        <stop offset="100%" stop-color="#FF8B7A"/>
      </linearGradient>
      <filter id="rm-glow" x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation="2" result="blur"/>
        <feMerge>
          <feMergeNode in="blur"/>
          <feMergeNode in="SourceGraphic"/>
        </feMerge>
      </filter>
    </defs>
    <!-- Track (background arc) - IDENTICAL geometry to progress -->
    <path class="rm-track" d="${arcPath}" pathLength="100" stroke="var(--color-border)" stroke-width="13" stroke-linecap="round" fill="none"/>
    <!-- Progress fill - SAME path, pathLength="100", stroke-dasharray="${pct} 100" (clamped) -->
    ${pct > 0 ? `<path class="rm-fill" d="${arcPath}" pathLength="100" stroke-dasharray="${pct.toFixed(2)} 100" stroke="${gradient}" stroke-width="13" stroke-linecap="round" fill="none" filter="url(#rm-glow)"/>` : ''}
    <!-- Scale labels at arc ends (0% left, 150%+ right) -->
    <text class="rm-scale-label" x="${sx.toFixed(1)}" y="${labelY}" text-anchor="middle" font-size="11" font-family="var(--font-ui)" fill="var(--color-ink-muted)">0%</text>
    <text class="rm-scale-label" x="${ex.toFixed(1)}" y="${labelY}" text-anchor="middle" font-size="11" font-family="var(--font-ui)" fill="var(--color-ink-muted)">150%+</text>
    <!-- Percentage value (monospace, centered at y=114) -->
    <text class="rm-value" x="${CX}" y="114" text-anchor="middle" font-family="var(--font-mono)" font-size="34" font-weight="700" fill="var(--color-ink)">${meterEsc(text)}</text>
    <!-- Status pill badge (top at y=168, height 24 -> bottom 192, fits in viewBox 200) -->
    <g class="rm-badge" transform="translate(${badgeX.toFixed(1)}, ${badgeY})">
      <rect x="0" y="0" width="${badgeWidth}" height="24" rx="12" fill="${badgeBg}"/>
      <circle cx="10" cy="12" r="4" fill="${badgeColor}"/>
      <text x="${16 + (badgeWidth - 28) / 2}" y="16" text-anchor="middle" font-size="11" font-weight="600" font-family="var(--font-ui)" fill="${badgeColor}">${statusText}</text>
    </g>
  </svg>`;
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
 * Create stacked bar chart (for workload vs capacity per day) - NEW SPEC
 * viewBox="0 0 800 300", margins top 16, right 16, bottom 44, left 48 (plot area 736x240)
 * Capacity markers: horizontal dashed lines ON TOP of bars (thin, subtle)
 * Bar colors: low if load <= 75% cap, moderate if <= 100%, high if > 100%, cap 0 + load > 0 = high, both 0 = muted
 * X labels: locale-aware "Sen 7" format, today bold via Intl.DateTimeFormat
 * @param {Object} options - Stacked bar chart options
 * @returns {SVGElement} Stacked bar chart SVG
 */
export function createStackedBarChart(options) {
  const {
    data = [],           // [{ label, workload, capacity, date, isToday }]
    width = 800,
    height = 300,
    padding = { top: 28, right: 16, bottom: 44, left: 48 },
    animated = true,
    className = ''
  } = options;

  const chartWidth = width - padding.left - padding.right;  // 736
  const chartHeight = height - padding.top - padding.bottom; // 228

  // Calculate max value for scaling (based on max of workload and capacity)
  const rawMaxValue = Math.max(...data.map(d => Math.max(d.workload || 0, d.capacity || 0)), 1);
  const { maxValue, step } = getNiceMaxValue(rawMaxValue);
  const numYTicks = Math.max(1, Math.round(maxValue / step));

  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', `stacked-bar-chart chart-svg ${className}`);
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'Workload vs Capacity chart');
  svg.setAttribute('width', '100%');
  svg.setAttribute('height', 'auto');
  svg.setAttribute('style', 'display: block;');

  // Y-axis grid lines (horizontal) - at nice step intervals
  const gridGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  gridGroup.setAttribute('class', 'chart-grid');

  for (let i = 0; i <= numYTicks; i++) {
    const y = padding.top + (chartHeight / numYTicks) * i;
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

  // Y-axis value labels - at nice step intervals
  const yLabelGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  yLabelGroup.setAttribute('class', 'chart-y-labels');
  for (let i = 0; i <= numYTicks; i++) {
    const y = padding.top + (chartHeight / numYTicks) * i;
    const value = Math.round(maxValue * (1 - i / numYTicks));
    const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    text.setAttribute('class', 'chart-y-label');
    text.setAttribute('x', padding.left - 8);
    text.setAttribute('y', y + 4);
    text.setAttribute('text-anchor', 'end');
    text.setAttribute('font-size', '11');
    text.setAttribute('fill', 'var(--color-ink)');
    text.textContent = `${value}h`;
    yLabelGroup.appendChild(text);
  }
  svg.appendChild(yLabelGroup);

  // Helper to format hours without .0
  const fmtHours = (h) => {
    const n = Number(h);
    return Number.isInteger(n) ? `${n}h` : `${n.toFixed(1).replace('.0', '')}h`;
  };

  // Workload bars - colored by ratio vs day's capacity
  const barGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  barGroup.setAttribute('class', 'chart-bars');

  const barWidth = Math.min(48, Math.max(42, chartWidth / data.length * 0.6));
  const barSpacing = chartWidth / data.length;

  data.forEach((item, index) => {
    const x = padding.left + index * barSpacing + (barSpacing - barWidth) / 2;
    const barHeight = (item.workload / maxValue) * chartHeight;
    const y = padding.top + chartHeight - barHeight;

    // Determine color based on workload vs capacity ratio
    let colorClass = 'low';
    const workload = item.workload || 0;
    const capacity = item.capacity || 0;

    if (capacity === 0 && workload === 0) {
      colorClass = 'muted'; // both zero
    } else if (capacity === 0 && workload > 0) {
      colorClass = 'high'; // no capacity but has load
    } else {
      const ratio = (workload / capacity) * 100;
      if (ratio > 100) colorClass = 'high';
      else if (ratio > 75) colorClass = 'moderate';
      else colorClass = 'low';
    }

    // Use path for rounded top corners only (rx=6 on top, 0 on bottom)
    const bar = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    const r = 6;
    const d = `M ${x} ${y + barHeight}
               L ${x} ${y + r}
               Q ${x} ${y} ${x + r} ${y}
               L ${x + barWidth - r} ${y}
               Q ${x + barWidth} ${y} ${x + barWidth} ${y + r}
               L ${x + barWidth} ${y + barHeight}
               Z`;
    bar.setAttribute('class', `chart-bar workload-bar ${colorClass}`);
    bar.setAttribute('d', animated ? d.replace(barHeight, 0).replace(y, padding.top + chartHeight) : d);
    bar.setAttribute('fill', `var(--color-${colorClass})`);
    bar.setAttribute('data-bar-height', barHeight);
    bar.setAttribute('data-bar-y', y);
    bar.setAttribute('data-bar-width', barWidth);
    bar.setAttribute('data-bar-x', x);
    bar.setAttribute('data-workload', item.workload);
    bar.setAttribute('data-capacity', item.capacity);
    bar.setAttribute('data-label', item.label);

    // Helper to format hours without .0
    const fmtHours = (h) => {
      const n = Number(h);
      return Number.isInteger(n) ? `${n}h` : `${n.toFixed(1).replace('.0', '')}h`;
    };

    // Add tooltip <title> element
    const title = document.createElementNS('http://www.w3.org/2000/svg', 'title');
    const workloadStr = fmtHours(workload);
    const capacityStr = fmtHours(capacity);
    let ratioText = '';
    if (capacity > 0) {
      const ratio = (workload / capacity) * 100;
      ratioText = `\nRasio: ${ratio.toFixed(0)}%`;
    } else if (workload > 0) {
      ratioText = '\nRasio: >100% (tanpa kapasitas)';
    }
    title.textContent = `${item.label}\nBeban: ${workloadStr}\nKapasitas: ${capacityStr}${ratioText}`;
    bar.appendChild(title);

    barGroup.appendChild(bar);

    // Add value label on top of bar (when workload > 0)
    if (workload > 0) {
      const valueText = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      valueText.setAttribute('class', 'chart-bar-value');
      valueText.setAttribute('x', x + barWidth / 2);
      valueText.setAttribute('y', y - 4);
      valueText.setAttribute('text-anchor', 'middle');
      valueText.setAttribute('font-size', '11');
      valueText.setAttribute('fill', 'var(--color-ink)');
      valueText.setAttribute('font-weight', '600');
      valueText.textContent = fmtHours(workload);
      // Initially hidden during animation
      if (animated) valueText.setAttribute('opacity', '0');
      barGroup.appendChild(valueText);

      if (animated) {
        requestAnimationFrame(() => {
          valueText.style.transition = 'opacity 0.3s ease 0.6s';
          setTimeout(() => {
            valueText.setAttribute('opacity', '1');
          }, index * 50 + 600);
        });
      }
    }

    if (animated) {
      requestAnimationFrame(() => {
        bar.style.transition = 'd 0.8s cubic-bezier(0.25, 0.46, 0.45, 0.94)';
        setTimeout(() => {
          const r = 6;
          const d = `M ${x} ${y + barHeight}
                       L ${x} ${y + r}
                       Q ${x} ${y} ${x + r} ${y}
                       L ${x + barWidth - r} ${y}
                       Q ${x + barWidth} ${y} ${x + barWidth} ${y + r}
                       L ${x + barWidth} ${y + barHeight}
                       Z`;
          bar.setAttribute('d', d);
        }, index * 50);
      });
    }
  });

  svg.appendChild(barGroup);

  // Capacity indicator: continuous stepped polyline across all days with capacity > 0
  const capPathGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  capPathGroup.setAttribute('class', 'capacity-path');

  // Collect points for days with capacity > 0
  const capPoints = [];
  data.forEach((item, index) => {
    const capacity = item.capacity || 0;
    if (capacity > 0) {
      const x = padding.left + index * barSpacing + barSpacing / 2; // center of bar
      const yCap = padding.top + chartHeight - (capacity / maxValue) * chartHeight;
      capPoints.push({ x, y: yCap, capacity, label: item.label });
    }
  });

  if (capPoints.length > 0) {
    // Create stepped polyline: horizontal lines at each capacity level, vertical steps between
    let pathData = '';
    capPoints.forEach((pt, i) => {
      const halfSpacing = barSpacing / 2;
      const xStart = pt.x - halfSpacing;
      const xEnd = pt.x + halfSpacing;

      if (i === 0) {
        pathData += `M ${xStart} ${pt.y} H ${xEnd}`;
      } else {
        const prevPt = capPoints[i - 1];
        // Vertical step from previous point's xEnd to current point's xStart
        pathData += ` V ${pt.y} H ${xEnd}`;
      }
    });

    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', pathData);
    path.setAttribute('stroke', 'var(--color-ink)');
    path.setAttribute('stroke-width', '1.5');
    path.setAttribute('stroke-dasharray', '4,4');
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('stroke-linejoin', 'round');
    path.setAttribute('fill', 'none');
    path.setAttribute('opacity', '0.6');
    capPathGroup.appendChild(path);

    // Add small dots at each capacity point
    capPoints.forEach(pt => {
      const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      circle.setAttribute('cx', pt.x);
      circle.setAttribute('cy', pt.y);
      circle.setAttribute('r', '3');
      circle.setAttribute('fill', 'var(--color-ink)');
      circle.setAttribute('opacity', '0.6');
      circle.setAttribute('stroke', 'var(--color-bg)');
      circle.setAttribute('stroke-width', '1.5');
      capPathGroup.appendChild(circle);

      // Add tooltip
      const title = document.createElementNS('http://www.w3.org/2000/svg', 'title');
      title.textContent = `${pt.label}\nKapasitas: ${pt.capacity.toFixed(1).replace('.0', '')}h`;
      circle.appendChild(title);
    });
  }

  svg.appendChild(capPathGroup);

  // X-axis labels - locale-aware, today bold + accent badge
  const labelGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  labelGroup.setAttribute('class', 'chart-labels');

  const lang = getLanguage();
  const locale = lang === 'id' ? 'id-ID' : 'en-US';

  data.forEach((item, index) => {
    const x = padding.left + index * barSpacing + barSpacing / 2;
    const y = height - padding.bottom + 20;

    const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    text.setAttribute('class', 'chart-axis-label');
    text.setAttribute('x', x);
    text.setAttribute('y', y);
    text.setAttribute('text-anchor', 'middle');
    text.setAttribute('font-size', '11');
    // Use var(--color-ink) for better contrast in both light/dark mode (WCAG AA)
    text.setAttribute('fill', 'var(--color-ink)');

    // Format label using Intl.DateTimeFormat with app language: "Sen 7" format
    let label = item.label;
    if (item.date instanceof Date) {
      label = item.date.toLocaleDateString(locale, { weekday: 'short', day: 'numeric' });
    }

    // Make today bold
    if (item.isToday) {
      text.setAttribute('font-weight', '700');
      // Today gets accent color for extra emphasis
      text.setAttribute('fill', 'var(--color-accent)');
    }

    text.textContent = label;
    labelGroup.appendChild(text);
  });

  svg.appendChild(labelGroup);

  // Add HTML hover tooltip (floating div)
  const tooltip = document.createElement('div');
  tooltip.className = 'chart-tooltip';
  tooltip.setAttribute('role', 'tooltip');
  tooltip.style.cssText = `
    position: absolute;
    pointer-events: none;
    opacity: 0;
    transition: opacity 0.15s ease;
    background: var(--color-card);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-md);
    padding: var(--space-2) var(--space-3);
    box-shadow: var(--shadow-lg);
    font-size: 0.75rem;
    line-height: 1.5;
    color: var(--color-ink);
    z-index: 100;
    min-width: 140px;
  `;
  tooltip.innerHTML = '';
  svg.parentElement?.appendChild(tooltip);

  // Mouse events for HTML tooltip
  let currentBar = null;
  svg.addEventListener('mousemove', (e) => {
    const rect = svg.getBoundingClientRect();
    const svgX = e.clientX - rect.left;
    const svgY = e.clientY - rect.top;

    // Find which bar we're over
    let foundBar = null;
    data.forEach((item, index) => {
      const barX = padding.left + index * barSpacing;
      if (svgX >= barX && svgX <= barX + barSpacing) {
        foundBar = { item, index, barX };
      }
    });

    if (foundBar && foundBar !== currentBar) {
      currentBar = foundBar;
      const { item, index } = foundBar;
      const workload = item.workload || 0;
      const capacity = item.capacity || 0;
      let ratioText = '';
      if (capacity > 0) {
        const ratio = (workload / capacity) * 100;
        ratioText = `<div>Rasio: ${ratio.toFixed(0)}%</div>`;
      } else if (workload > 0) {
        ratioText = '<div>Rasio: >100% (tanpa kapasitas)</div>';
      }
      tooltip.innerHTML = `
        <div style="font-weight: 600; margin-bottom: 4px;">${item.label}</div>
        <div>Beban: ${fmtHours(workload)}</div>
        <div>Kapasitas: ${fmtHours(capacity)}</div>
        ${ratioText}
        <div style="font-size: 0.7rem; color: var(--color-ink-muted); margin-top: 4px;">Status: ${capacity === 0 && workload > 0 ? 'Tanpa kapasitas' : workload > capacity ? 'Melebihi' : workload > capacity * 0.75 ? 'Mendekati batas' : 'Aman'}</div>
      `;
      tooltip.style.opacity = '1';
      tooltip.style.left = `${e.clientX + 12}px`;
      tooltip.style.top = `${e.clientY - 8}px`;
    } else if (!foundBar) {
      tooltip.style.opacity = '0';
      currentBar = null;
    }
  });

  svg.addEventListener('mouseleave', () => {
    tooltip.style.opacity = '0';
    currentBar = null;
  });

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
    { key: 'legendCapacity', color: 'var(--color-ink)', type: 'line' }
  ]);

  return svg;
}

/**
 * Get a nice integer max value and step for Y-axis ticks
 * @param {number} maxValue - Raw max value
 * @returns {Object} { maxValue, step } - Nice max value and step from [1,2,5,10,20,50]
 */
function getNiceMaxValue(maxValue) {
  const steps = [1, 2, 5, 10, 20, 50];
  const targetSteps = 5;
  const idealStep = maxValue / targetSteps;

  // Find the step that gives us <= 5 ticks
  const step = steps.find(s => maxValue / s <= targetSteps) || steps[steps.length - 1];
  const niceMax = Math.ceil(maxValue / step) * step;
  return { maxValue: niceMax, step };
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
 * Create trend chart for workload ratio history
 * @param {Object} options - Trend chart options
 * @returns {SVGElement} Trend chart SVG
 */
export function createTrendChart(options) {
  const {
    data = [],           // [{ date, ratio, riskLevel, totalTaskHours, availableHours, analysisWindowDays }]
    width = 920,
    height = 270,
    padding = { top: 28, right: 24, bottom: 34, left: 52 },
    animated = true,
    className = ''
  } = options;

  // Helper to format hours compactly with max 1 decimal
  const fmtHours = (h) => {
    const n = Number(h);
    if (n === 0 || n === null || n === undefined) return '0h';
    const rounded = Math.round(n * 10) / 10;
    return rounded % 1 === 0 ? `${rounded}h` : `${rounded}h`;
  };

  if (data.length === 0) {
    return createEmptyChart(width, height, t('noHistoryYet'));
  }

  if (data.length === 1) {
    return createEmptyChart(width, height, t('lessThanTwoReports'));
  }

  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;

  const ratios = data.map(d => d.ratio);
  const minRatio = Math.min(...ratios);
  const maxRatio = Math.max(...ratios);

  // Y-axis scale: start at 0, dynamic max with 15% headroom, ticks every 50%
  const yMin = 0;
  const yMax = Math.max(150, Math.ceil((maxRatio * 1.15) / 50) * 50);

  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', `trend-chart ${className}`);
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', t('ratioTrendAria'));

  // Define gradient for area fill
  const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
  const gradient = document.createElementNS('http://www.w3.org/2000/svg', 'linearGradient');
  gradient.setAttribute('id', 'trend-area-gradient');
  gradient.setAttribute('x1', '0%');
  gradient.setAttribute('y1', '0%');
  gradient.setAttribute('x2', '0%');
  gradient.setAttribute('y2', '100%');

  const stop1 = document.createElementNS('http://www.w3.org/2000/svg', 'stop');
  stop1.setAttribute('offset', '0%');
  stop1.setAttribute('stop-color', 'var(--color-ink)');
  stop1.setAttribute('stop-opacity', '0.08');

  const stop2 = document.createElementNS('http://www.w3.org/2000/svg', 'stop');
  stop2.setAttribute('offset', '100%');
  stop2.setAttribute('stop-color', 'var(--color-ink)');
  stop2.setAttribute('stop-opacity', '0');

  gradient.appendChild(stop1);
  gradient.appendChild(stop2);
  defs.appendChild(gradient);
  svg.appendChild(defs);

  // Helper to map ratio to Y coordinate
  const ratioToY = (ratio) => padding.top + chartHeight - ((ratio - yMin) / (yMax - yMin)) * chartHeight;
  // Helper to map index to X coordinate with xInset to prevent first/last point hitting edges
  const xInset = 44;
  const indexToX = (i) => padding.left + xInset + (i / (data.length - 1)) * (chartWidth - 2 * xInset);

  // Grid lines (horizontal) - ticks every 50%
  const gridGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  gridGroup.setAttribute('class', 'chart-grid');

  const yTicks = [];
  for (let v = 0; v <= yMax; v += 50) {
    yTicks.push(v);
  }

  yTicks.forEach(tick => {
    const y = ratioToY(tick);
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    line.setAttribute('x1', padding.left);
    line.setAttribute('x2', width - padding.right);
    line.setAttribute('y1', y);
    line.setAttribute('y2', y);
    line.setAttribute('stroke', 'var(--color-border)');
    line.setAttribute('stroke-width', 1);
    // Reference lines (75, 100) handled separately - don't show grid line
    line.setAttribute('opacity', (tick === 75 || tick === 100) ? '0' : '0.3');
    gridGroup.appendChild(line);
  });
  svg.appendChild(gridGroup);

  // Reference lines: 75% (amber) and 100% (red) - dashed with labels INSIDE plot area
  const refLines = [
    { value: 75, color: 'var(--color-moderate)', label: t('trendRef75Short'), dash: '6,4' },
    { value: 100, color: 'var(--color-high)', label: t('trendRef100Short'), dash: '6,4' }
  ];

  const refLineGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  refLineGroup.setAttribute('class', 'trend-ref-lines');

  const plotRight = width - padding.right;

  refLines.forEach(ref => {
    if (ref.value >= yMin && ref.value <= yMax) {
      const y = ratioToY(ref.value);
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.setAttribute('x1', padding.left);
      line.setAttribute('x2', plotRight);
      line.setAttribute('y1', y);
      line.setAttribute('y2', y);
      line.setAttribute('stroke', ref.color);
      line.setAttribute('stroke-width', 1.5);
      line.setAttribute('stroke-dasharray', ref.dash);
      line.setAttribute('opacity', '0.6');
      refLineGroup.appendChild(line);

      // Label INSIDE plot area: text-anchor="end", x = plotRight - 6, y = lineY - 6
      const label = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      label.setAttribute('x', plotRight - 6);
      label.setAttribute('y', y - 6);
      label.setAttribute('text-anchor', 'end');
      label.setAttribute('font-size', '10');
      label.setAttribute('fill', ref.color);
      label.setAttribute('font-weight', '600');
      label.textContent = ref.label;
      refLineGroup.appendChild(label);
    }
  });
  svg.appendChild(refLineGroup);

  // Area under line - gradient fill
  let areaPath = `M ${padding.left + xInset} ${padding.top + chartHeight}`;
  data.forEach((d, i) => {
    const x = indexToX(i);
    const y = ratioToY(d.ratio);
    areaPath += ` L ${x} ${y}`;
  });
  areaPath += ` L ${padding.left + xInset + (chartWidth - 2 * xInset)} ${padding.top + chartHeight} Z`;

  const area = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  area.setAttribute('class', 'chart-area');
  area.setAttribute('d', areaPath);
  area.setAttribute('fill', 'url(#trend-area-gradient)');
  svg.appendChild(area);

  // Line - thicker (3px)
  let linePath = '';
  data.forEach((d, i) => {
    const x = indexToX(i);
    const y = ratioToY(d.ratio);
    linePath += `${i === 0 ? 'M' : 'L'} ${x} ${y} `;
  });

  const line = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  line.setAttribute('class', 'chart-line');
  line.setAttribute('d', linePath);
  line.setAttribute('fill', 'none');
  line.setAttribute('stroke', 'var(--color-ink)');
  line.setAttribute('stroke-width', 3);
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

  // Data points - risk-colored with percentage labels, white stroke border
  const pointGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  pointGroup.setAttribute('class', 'trend-points');

  data.forEach((d, i) => {
    const x = indexToX(i);
    const y = ratioToY(d.ratio);
    const ratio = d.ratio;

    // Determine risk color
    let pointColor = 'var(--color-low)';
    if (ratio > 100) pointColor = 'var(--color-high)';
    else if (ratio > 75) pointColor = 'var(--color-moderate)';

    // Circle point - with white stroke border
    const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    circle.setAttribute('class', 'trend-point');
    circle.setAttribute('cx', x);
    circle.setAttribute('cy', y);
    circle.setAttribute('r', 6);
    circle.setAttribute('fill', pointColor);
    circle.setAttribute('stroke', 'var(--color-card)');
    circle.setAttribute('stroke-width', 2.5);
    circle.setAttribute('data-ratio', ratio);
    circle.setAttribute('data-risk', d.riskLevel);
    circle.setAttribute('data-date', d.date.toISOString());
    circle.setAttribute('data-task-hours', d.totalTaskHours || 0);
    circle.setAttribute('data-available-hours', d.availableHours || 0);
    pointGroup.appendChild(circle);

    // Percentage label above point
    const label = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    label.setAttribute('class', 'trend-point-label');
    label.setAttribute('x', x);
    label.setAttribute('y', y - 14);
    label.setAttribute('text-anchor', 'middle');
    label.setAttribute('font-size', '11');
    label.setAttribute('font-weight', '600');
    label.setAttribute('fill', pointColor);
    label.textContent = `${Math.round(ratio)}%`;
    pointGroup.appendChild(label);

    // Add SVG title for basic tooltip
    const title = document.createElementNS('http://www.w3.org/2000/svg', 'title');
    const lang = getLanguage();
    const locale = lang === 'id' ? 'id-ID' : 'en-US';
    const dateStr = d.date.toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short' });
    const riskLabelText = riskLabel(d.riskLevel);
    title.textContent = `${dateStr}
Rasio: ${Math.round(ratio)}%
Jam Tugas: ${fmtHours(d.totalTaskHours || 0)}
Jam Tersedia: ${fmtHours(d.availableHours || 0)}
Tingkat Risiko: ${riskLabelText}`;
    circle.appendChild(title);
  });

  svg.appendChild(pointGroup);

  // X-axis labels - short date format
  const labelGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  labelGroup.setAttribute('class', 'chart-labels');

  const lang = getLanguage();
  const locale = lang === 'id' ? 'id-ID' : 'en-US';

  data.forEach((d, i) => {
    const x = indexToX(i);
    const y = padding.top + chartHeight + 18;

    const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    text.setAttribute('class', 'chart-axis-label');
    text.setAttribute('x', x);
    text.setAttribute('y', y);
    text.setAttribute('text-anchor', 'middle');
    text.setAttribute('font-size', '10');
    text.setAttribute('fill', 'var(--color-ink)');

    // Short date format: "23 Nov", "30 Nov"
    const dateStr = d.date.toLocaleDateString(locale, { day: 'numeric', month: 'short' });
    text.textContent = dateStr;

    labelGroup.appendChild(text);
  });

  svg.appendChild(labelGroup);

  // Y-axis labels - percentage format (ticks every 50%)
  yTicks.forEach(tick => {
    const y = ratioToY(tick);
    const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    text.setAttribute('class', 'chart-axis-label');
    text.setAttribute('x', padding.left - 10);
    text.setAttribute('y', y + 4);
    text.setAttribute('text-anchor', 'end');
    text.setAttribute('font-size', '10');
    text.setAttribute('fill', 'var(--color-ink-muted)');
    text.textContent = `${tick}%`;
    svg.appendChild(text);
  });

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

export function renderTrendChart(containerId, data, options = {}) {
  const container = document.getElementById(containerId);
  if (!container) return;

  const chart = createTrendChart({ data, ...options });
  renderChart(container, chart);
  
  // Attach tooltip after chart is in DOM
  attachTrendChartTooltip(container, chart, data);
  return chart;
}

/**
 * Attach HTML tooltip to trend chart
 * @param {HTMLElement} container - Chart container
 * @param {SVGElement} chart - Chart SVG element
 * @param {Array} data - Chart data
 */
function attachTrendChartTooltip(container, chart, data) {
  // Remove existing tooltip if any
  const existingTooltip = container.querySelector('.trend-tooltip');
  if (existingTooltip) existingTooltip.remove();

  // Create tooltip element
  const tooltip = document.createElement('div');
  tooltip.className = 'chart-tooltip trend-tooltip';
  tooltip.setAttribute('role', 'tooltip');
  tooltip.style.cssText = `
    position: absolute;
    pointer-events: none;
    opacity: 0;
    transition: opacity 0.15s ease;
    background: var(--color-card);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-md);
    padding: var(--space-2) var(--space-3);
    box-shadow: var(--shadow-lg);
    font-size: 0.75rem;
    line-height: 1.5;
    color: var(--color-ink);
    z-index: 100;
    min-width: 180px;
  `;
  tooltip.innerHTML = '';
  container.appendChild(tooltip);

  // Helper to format hours compactly with max 1 decimal
  const fmtHours = (h) => {
    const n = Number(h);
    if (n === 0 || n === null || n === undefined) return '0h';
    const rounded = Math.round(n * 10) / 10;
    return rounded % 1 === 0 ? rounded + 'h' : rounded + 'h';
  };

  const lang = getLanguage();
  const locale = lang === 'id' ? 'id-ID' : 'en-US';

  // Mouse events for HTML tooltip
  let currentPoint = null;
  chart.addEventListener('mousemove', (e) => {
    const rect = chart.getBoundingClientRect();
    const svgX = e.clientX - rect.left;
    const svgY = e.clientY - rect.top;

    // Find which point we're over (within 15px radius)
    // Use SAME padding, xInset, yMin, yMax as createTrendChart
    const padding = { top: 28, right: 80, bottom: 48, left: 60 };
    const chartWidth = chart.viewBox.baseVal.width - padding.left - padding.right;
    const chartHeight = chart.viewBox.baseVal.height - padding.top - padding.bottom;
    
    const ratios = data.map(d => d.ratio);
    const minRatio = Math.min(...ratios);
    const maxRatio = Math.max(...ratios);
    
    // Same yMin/yMax as createTrendChart
    const yMin = 0;
    const yMax = Math.max(150, Math.ceil(maxRatio / 25) * 25 + 25);
    const xInset = 8;

    const ratioToY = (ratio) => padding.top + chartHeight - ((ratio - yMin) / (yMax - yMin)) * chartHeight;
    const indexToX = (i) => padding.left + xInset + (i / (data.length - 1)) * (chartWidth - 2 * xInset);

    let foundPoint = null;
    data.forEach((d, i) => {
      const x = indexToX(i);
      const y = ratioToY(d.ratio);
      const dx = svgX - x;
      const dy = svgY - y;
      if (dx * dx + dy * dy <= 225) { // 15px radius
        foundPoint = { data: d, index: i, x, y };
      }
    });

    if (foundPoint && foundPoint !== currentPoint) {
      currentPoint = foundPoint;
      const { data: d, x, y } = foundPoint;
      const ratio = d.ratio;
      const riskLabelText = riskLabel(d.riskLevel);
      const dateStr = d.date.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

      let pointColor = 'var(--color-low)';
      if (ratio > 100) pointColor = 'var(--color-high)';
      else if (ratio > 75) pointColor = 'var(--color-moderate)';

      tooltip.innerHTML = `
        <div style="font-weight: 600; margin-bottom: 6px; color: ${pointColor};">${Math.round(ratio)}% — ${riskLabelText}</div>
        <div style="margin-bottom: 2px;">${dateStr}</div>
        <div style="margin-bottom: 2px;">${t('taskHoursCol')}: ${fmtHours(d.totalTaskHours || 0)}</div>
        <div style="margin-bottom: 2px;">${t('availableHoursCol')}: ${fmtHours(d.availableHours || 0)}</div>
        <div style="font-size: 0.7rem; color: var(--color-ink-muted);">${t('window')}: ${d.analysisWindowDays || 7} ${t('days')}</div>
      `;
      tooltip.style.opacity = '1';
      tooltip.style.left = e.clientX + 12 + 'px';
      tooltip.style.top = e.clientY - 8 + 'px';
    } else if (!foundPoint) {
      tooltip.style.opacity = '0';
      currentPoint = null;
    }
  });

  chart.addEventListener('mouseleave', () => {
    tooltip.style.opacity = '0';
    currentPoint = null;
  });
}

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

    // Add HTML tooltip for workload chart (attached after SVG is in DOM)
    attachWorkloadChartTooltip(container, chart, options);

    return chart;
  }

  // Legacy format
  const chart = createBarChart(options);
  renderChart(container, chart);
  return chart;
}

/**
 * Attach HTML tooltip to workload chart
 * @param {HTMLElement} container - Chart container
 * @param {SVGElement} chart - Chart SVG element
 * @param {Object} options - Original options passed to renderBarChart
 */
function attachWorkloadChartTooltip(container, chart, options) {
  // Remove existing tooltip if any
  const existingTooltip = container.querySelector('.chart-tooltip');
  if (existingTooltip) existingTooltip.remove();

  // Extract data from options to rebuild tooltip info
  // We need to recalculate the data since it's not stored on the chart
  // For simplicity, we'll parse the bar data attributes
  const workloadBars = chart.querySelectorAll('.workload-bar[data-label]');
  const capacityBars = chart.querySelectorAll('.capacity-bar[data-label]');

  // Build a map of day data from the bars
  const dayDataMap = new Map();
  workloadBars.forEach(bar => {
    const label = bar.getAttribute('data-label');
    const workload = parseFloat(bar.getAttribute('data-workload') || '0');
    const capacity = parseFloat(bar.getAttribute('data-capacity') || '0');
    dayDataMap.set(label, { workload, capacity });
  });
  capacityBars.forEach(bar => {
    const label = bar.getAttribute('data-label');
    const capacity = parseFloat(bar.getAttribute('data-capacity') || '0');
    if (dayDataMap.has(label)) {
      dayDataMap.get(label).capacity = capacity;
    } else {
      dayDataMap.set(label, { workload: 0, capacity });
    }
  });

  // Create tooltip element
  const tooltip = document.createElement('div');
  tooltip.className = 'chart-tooltip';
  tooltip.setAttribute('role', 'tooltip');
  tooltip.style.cssText = `
    position: absolute;
    pointer-events: none;
    opacity: 0;
    transition: opacity 0.15s ease;
    background: var(--color-card);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-md);
    padding: var(--space-2) var(--space-3);
    box-shadow: var(--shadow-lg);
    font-size: 0.75rem;
    line-height: 1.5;
    color: var(--color-ink);
    z-index: 100;
    min-width: 140px;
  `;
  tooltip.innerHTML = '';
  container.appendChild(tooltip);

  // Helper to format hours without .0
  const fmtHours = (h) => {
    const n = Number(h);
    return Number.isInteger(n) ? `${n}h` : `${n.toFixed(1).replace('.0', '')}h`;
  };

  // Mouse events for HTML tooltip
  let currentLabel = null;
  chart.addEventListener('mousemove', (e) => {
    const rect = container.getBoundingClientRect();
    const svgRect = chart.getBoundingClientRect();
    const relX = e.clientX - rect.left;
    const relY = e.clientY - rect.top;

    // Find which day slot we're over
    const chartWidth = chart.viewBox.baseVal.width;
    const chartHeight = chart.viewBox.baseVal.height;
    const padding = { top: 32, right: 20, bottom: 40, left: 44 };
    const plotWidth = chartWidth - padding.left - padding.right;
    const numDays = dayDataMap.size;
    const daySlotWidth = plotWidth / numDays;

    let foundLabel = null;
    let dayIndex = 0;
    for (const [label] of dayDataMap) {
      const daySlotStart = padding.left + dayIndex * daySlotWidth;
      const daySlotEnd = daySlotStart + daySlotWidth;
      const svgX = e.clientX - svgRect.left;
      if (svgX >= daySlotStart && svgX <= daySlotEnd) {
        foundLabel = label;
        break;
      }
      dayIndex++;
    }

    if (foundLabel && foundLabel !== currentLabel) {
      currentLabel = foundLabel;
      const data = dayDataMap.get(foundLabel);
      if (data) {
        const workload = data.workload || 0;
        const capacity = data.capacity || 0;
        let ratioText = '';
        if (capacity > 0) {
          const ratio = (workload / capacity) * 100;
          ratioText = `<div>Rasio: ${ratio.toFixed(0)}%</div>`;
        } else if (workload > 0) {
          ratioText = '<div>Rasio: >100% (tanpa kapasitas)</div>';
        }
        tooltip.innerHTML = `
          <div style="font-weight: 600; margin-bottom: 4px;">${foundLabel}</div>
          <div>Beban: ${fmtHours(workload)}</div>
          <div>Kapasitas: ${fmtHours(capacity)}</div>
          ${ratioText}
          <div style="font-size: 0.7rem; color: var(--color-ink-muted); margin-top: 4px;">Status: ${capacity === 0 && workload > 0 ? 'Tanpa kapasitas' : workload > capacity ? 'Melebihi' : workload > capacity * 0.75 ? 'Mendekati batas' : 'Aman'}</div>
        `;
        tooltip.style.opacity = '1';

        // Position tooltip near cursor, clamped to container
        const tooltipRect = tooltip.getBoundingClientRect();
        let left = e.clientX - rect.left + 12;
        let top = e.clientY - rect.top - tooltipRect.height - 8;

        // Clamp to container bounds
        if (left + tooltipRect.width > rect.width - 12) {
          left = rect.width - tooltipRect.width - 12;
        }
        if (left < 12) left = 12;
        if (top < 12) top = 12;

        tooltip.style.left = `${left}px`;
        tooltip.style.top = `${top}px`;
      }
    } else if (!foundLabel) {
      tooltip.style.opacity = '0';
      currentLabel = null;
    }
  });

  chart.addEventListener('mouseleave', () => {
    tooltip.style.opacity = '0';
    currentLabel = null;
  });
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
/**
 * Parse ISO date string (YYYY-MM-DD) as local date (not UTC)
 * @param {string} isoDate - Date string in YYYY-MM-DD format
 * @returns {Date} Local date at midnight
 */
function parseLocalDate(isoDate) {
  const [year, month, day] = isoDate.split('-').map(Number);
  return new Date(year, month - 1, day);
}

/**
 * Format a Date as YYYY-MM-DD in local time (not UTC)
 * @param {Date} date - Date to format
 * @returns {string} Date string in YYYY-MM-DD format (local)
 */
function formatLocalDate(date) {
  const d = new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function createWorkloadBarChart({ tasks, availability, windowDays, now }) {
  const start = startOfDay(now);
  const end = addDays(start, windowDays - 1);

  // Aggregate task hours per day (remaining hours for tasks due on that day)
  const taskHoursByDay = {};
  tasks.forEach(task => {
    const due = startOfDay(parseLocalDate(task.dueDate.split('T')[0]));
    if (due >= start && due <= end) {
      const remaining = Math.max(task.estimatedHours - task.actualHours, 0);
      const dayKey = formatLocalDate(due);
      taskHoursByDay[dayKey] = (taskHoursByDay[dayKey] || 0) + remaining;
    }
  });

  // Aggregate availability hours per day
  // Availability records have periodStart, periodEnd, availableHours (total for period)
  // Calculate daily hours by prorating availableHours across the period days
  const availHoursByDay = {};
  availability.forEach(avail => {
    const availStart = startOfDay(parseLocalDate(avail.startDate || avail.periodStart));
    const availEnd = endOfDay(parseLocalDate(avail.endDate || avail.periodEnd));
    const overlapStart = new Date(Math.max(availStart.getTime(), start.getTime()));
    const overlapEnd = new Date(Math.min(availEnd.getTime(), end.getTime()));

    if (overlapStart <= overlapEnd) {
      const periodDays = Math.ceil((availEnd - availStart) / (1000 * 60 * 60 * 24)) + 1;
      const dailyHours = (avail.availableHours || 0) / Math.max(periodDays, 1);

      for (let d = new Date(overlapStart); d <= overlapEnd; d.setDate(d.getDate() + 1)) {
        const dayKey = formatLocalDate(d);
        availHoursByDay[dayKey] = (availHoursByDay[dayKey] || 0) + dailyHours;
      }
    }
  });

  // Debug: log daily breakdown
  if (typeof console !== 'undefined' && console.table) {
    const debugData = [];
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      const dayKey = formatLocalDate(d);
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
  const todayKey = formatLocalDate(startOfDay(new Date()));
  const lang = getLanguage();
  const locale = lang === 'id' ? 'id-ID' : 'en-US';

  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    const dayKey = formatLocalDate(d);
    const workload = taskHoursByDay[dayKey] || 0;
    const capacity = Math.round((availHoursByDay[dayKey] || 0) * 10) / 10;
    // Pass Date object for proper locale formatting in createGroupedBarChart
    data.push({ workload, capacity, date: new Date(d), isToday: dayKey === todayKey });
  }

  // Create chart SVG with grouped bar spec dimensions
  const chart = createGroupedBarChart({
    data,
    width: 1000,
    height: 260,
    padding: { top: 32, right: 20, bottom: 40, left: 44 },
    animated: true
  });

  return chart;
}

/**
 * Create grouped bar chart (workload vs capacity per day) - NEW SPEC
 * viewBox="0 0 1000 260", margins top 32, right 20, bottom 40, left 44 (plot area ~936x188)
 * Two bars per day: Beban (colored by risk) + Kapasitas (neutral)
 * X labels: locale-aware "Sen 7" format, today bold via Intl.DateTimeFormat
 * Gridlines: subtle horizontal only
 * @param {Object} options - Grouped bar chart options
 * @returns {SVGElement} Grouped bar chart SVG
 */
function createGroupedBarChart(options) {
  const {
    data = [],           // [{ label, workload, capacity, date, isToday }]
    width = 1000,
    height = 260,
    padding = { top: 32, right: 20, bottom: 40, left: 44 },
    animated = true,
    className = ''
  } = options;

  const chartWidth = width - padding.left - padding.right;  // ~936
  const chartHeight = height - padding.top - padding.bottom; // ~188

  // Locale for date formatting
  const lang = getLanguage();
  const locale = lang === 'id' ? 'id-ID' : 'en-US';

  // Calculate max value for scaling (based on max of workload and capacity)
  const rawMaxValue = Math.max(...data.map(d => Math.max(d.workload || 0, d.capacity || 0)), 1);
  const { maxValue, step } = getNiceMaxValue(rawMaxValue);
  const numYTicks = Math.max(1, Math.round(maxValue / step));

  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', `grouped-bar-chart chart-svg ${className}`);
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'Workload vs Capacity chart');
  svg.style.cssText = 'width: 100%; height: auto; display: block;';

  // Y-axis grid lines (horizontal only) - subtle
  const gridGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  gridGroup.setAttribute('class', 'chart-grid');

  for (let i = 0; i <= numYTicks; i++) {
    const y = padding.top + (chartHeight / numYTicks) * i;
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    line.setAttribute('x1', padding.left);
    line.setAttribute('x2', width - padding.right);
    line.setAttribute('y1', y);
    line.setAttribute('y2', y);
    line.setAttribute('stroke', 'var(--color-border)');
    line.setAttribute('stroke-width', 1);
    line.setAttribute('opacity', '0.18');
    gridGroup.appendChild(line);
  }
  svg.appendChild(gridGroup);

  // Y-axis value labels - at nice step intervals
  const yLabelGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  yLabelGroup.setAttribute('class', 'chart-y-labels');
  for (let i = 0; i <= numYTicks; i++) {
    const y = padding.top + (chartHeight / numYTicks) * i;
    const value = Math.round(maxValue * (1 - i / numYTicks));
    const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    text.setAttribute('class', 'chart-y-label');
    text.setAttribute('x', padding.left - 8);
    text.setAttribute('y', y + 4);
    text.setAttribute('text-anchor', 'end');
    text.setAttribute('font-size', '11');
    text.setAttribute('fill', 'var(--color-ink)');
    text.textContent = `${value}h`;
    yLabelGroup.appendChild(text);
  }
  svg.appendChild(yLabelGroup);

  // Helper to format hours without .0
  const fmtHours = (h) => {
    const n = Number(h);
    return Number.isInteger(n) ? `${n}h` : `${n.toFixed(1).replace('.0', '')}h`;
  };

  // Bar dimensions for grouped bars
  const numDays = data.length;
  const daySlotWidth = chartWidth / numDays;
  const barWidth = Math.min(32, daySlotWidth * 0.38); // workload bar
  const capBarWidth = Math.min(26, daySlotWidth * 0.32); // capacity bar
  const barGap = 5; // gap between workload and capacity bar
  const totalBarPairWidth = barWidth + barGap + capBarWidth;
  const pairOffsetX = (daySlotWidth - totalBarPairWidth) / 2; // center the pair in the day slot

  // Workload bars group
  const workloadBarGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  workloadBarGroup.setAttribute('class', 'chart-bars workload-bars');

  // Capacity bars group
  const capacityBarGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  capacityBarGroup.setAttribute('class', 'chart-bars capacity-bars');

  data.forEach((item, index) => {
    const xDayStart = padding.left + index * daySlotWidth;
    const workload = item.workload || 0;
    const capacity = item.capacity || 0;

    // --- Workload Bar (Bar 1) ---
    const workloadBarHeight = maxValue > 0 ? (workload / maxValue) * chartHeight : 0;
    const workloadBarY = padding.top + chartHeight - workloadBarHeight;
    const workloadBarX = xDayStart + pairOffsetX;

    // Determine color based on workload vs capacity ratio
    let colorClass = 'low';
    if (capacity === 0 && workload === 0) {
      colorClass = 'muted'; // both zero
    } else if (capacity === 0 && workload > 0) {
      colorClass = 'high'; // no capacity but has load
    } else {
      const ratio = (workload / capacity) * 100;
      if (ratio > 100) colorClass = 'high';
      else if (ratio > 75) colorClass = 'moderate';
      else colorClass = 'low';
    }

    // Use path for rounded top corners only (rx=5 on top, 0 on bottom)
    const r = 5;
    const wlD = `M ${workloadBarX} ${workloadBarY + workloadBarHeight}
                 L ${workloadBarX} ${workloadBarY + r}
                 Q ${workloadBarX} ${workloadBarY} ${workloadBarX + r} ${workloadBarY}
                 L ${workloadBarX + barWidth - r} ${workloadBarY}
                 Q ${workloadBarX + barWidth} ${workloadBarY} ${workloadBarX + barWidth} ${workloadBarY + r}
                 L ${workloadBarX + barWidth} ${workloadBarY + workloadBarHeight}
                 Z`;

    const wlBar = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    wlBar.setAttribute('class', `chart-bar workload-bar ${colorClass}`);
    wlBar.setAttribute('d', animated ? wlD.replace(workloadBarHeight, 0).replace(workloadBarY, padding.top + chartHeight) : wlD);
    wlBar.setAttribute('fill', `var(--color-${colorClass})`);
    wlBar.setAttribute('data-workload', item.workload);
    wlBar.setAttribute('data-capacity', item.capacity);
    wlBar.setAttribute('data-label', item.label);

    // Add SVG title tooltip
    const wlTitle = document.createElementNS('http://www.w3.org/2000/svg', 'title');
    const workloadStr = fmtHours(workload);
    const capacityStr = fmtHours(capacity);
    let ratioText = '';
    if (capacity > 0) {
      const ratio = (workload / capacity) * 100;
      ratioText = `\nRasio: ${ratio.toFixed(0)}%`;
    } else if (workload > 0) {
      ratioText = '\nRasio: >100% (tanpa kapasitas)';
    }
    wlTitle.textContent = `${item.label}\nBeban: ${workloadStr}\nKapasitas: ${capacityStr}${ratioText}`;
    wlBar.appendChild(wlTitle);

    workloadBarGroup.appendChild(wlBar);

    // Add value label on top of workload bar (when workload > 0)
    if (workload > 0) {
      const valueText = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      valueText.setAttribute('class', 'chart-bar-value');
      valueText.setAttribute('x', workloadBarX + barWidth / 2);
      valueText.setAttribute('y', workloadBarY - 8);
      valueText.setAttribute('text-anchor', 'middle');
      valueText.setAttribute('font-size', '11');
      valueText.setAttribute('fill', 'var(--color-ink)');
      valueText.setAttribute('font-weight', '600');
      valueText.textContent = fmtHours(workload);
      // Initially hidden during animation
      if (animated) valueText.setAttribute('opacity', '0');
      workloadBarGroup.appendChild(valueText);

      if (animated) {
        requestAnimationFrame(() => {
          valueText.style.transition = 'opacity 0.3s ease 0.6s';
          setTimeout(() => {
            valueText.setAttribute('opacity', '1');
          }, index * 50 + 600);
        });
      }
    }

    if (animated) {
      requestAnimationFrame(() => {
        wlBar.style.transition = 'd 0.8s cubic-bezier(0.25, 0.46, 0.45, 0.94)';
        setTimeout(() => {
          wlBar.setAttribute('d', wlD);
        }, index * 50);
      });
    }

    // --- Capacity Bar (Bar 2) ---
    if (capacity > 0) {
      const capacityBarHeight = (capacity / maxValue) * chartHeight;
      const capacityBarY = padding.top + chartHeight - capacityBarHeight;
      const capacityBarX = workloadBarX + barWidth + barGap;

      const capD = `M ${capacityBarX} ${capacityBarY + capacityBarHeight}
                    L ${capacityBarX} ${capacityBarY + r}
                    Q ${capacityBarX} ${capacityBarY} ${capacityBarX + r} ${capacityBarY}
                    L ${capacityBarX + capBarWidth - r} ${capacityBarY}
                    Q ${capacityBarX + capBarWidth} ${capacityBarY} ${capacityBarX + capBarWidth} ${capacityBarY + r}
                    L ${capacityBarX + capBarWidth} ${capacityBarY + capacityBarHeight}
                    Z`;

      // Neutral capacity color - works in both light/dark
      const capBar = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      capBar.setAttribute('class', 'chart-bar capacity-bar');
      capBar.setAttribute('d', animated ? capD.replace(capacityBarHeight, 0).replace(capacityBarY, padding.top + chartHeight) : capD);
      capBar.setAttribute('fill', 'var(--color-capacity-bar)');
      capBar.setAttribute('stroke', 'var(--color-capacity-stroke)');
      capBar.setAttribute('stroke-width', '1');
      capBar.setAttribute('data-capacity', item.capacity);
      capBar.setAttribute('data-label', item.label);

      // Add SVG title tooltip
      const capTitle = document.createElementNS('http://www.w3.org/2000/svg', 'title');
      capTitle.textContent = `${item.label}\nKapasitas: ${fmtHours(capacity)}`;
      capBar.appendChild(capTitle);

      capacityBarGroup.appendChild(capBar);

      // Add value label on top of capacity bar (optional, subtle)
      const capValueText = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      capValueText.setAttribute('class', 'chart-bar-value capacity-value');
      capValueText.setAttribute('x', capacityBarX + capBarWidth / 2);
      capValueText.setAttribute('y', capacityBarY - 8);
      capValueText.setAttribute('text-anchor', 'middle');
      capValueText.setAttribute('font-size', '9');
      capValueText.setAttribute('fill', 'var(--color-ink-muted)');
      capValueText.setAttribute('font-weight', '500');
      capValueText.textContent = fmtHours(capacity);
      if (animated) capValueText.setAttribute('opacity', '0');
      capacityBarGroup.appendChild(capValueText);

      if (animated) {
        requestAnimationFrame(() => {
          capValueText.style.transition = 'opacity 0.3s ease 0.6s';
          setTimeout(() => {
            capValueText.setAttribute('opacity', '1');
          }, index * 50 + 600);
        });
      }

      if (animated) {
        requestAnimationFrame(() => {
          capBar.style.transition = 'd 0.8s cubic-bezier(0.25, 0.46, 0.45, 0.94)';
          setTimeout(() => {
            capBar.setAttribute('d', capD);
          }, index * 50);
        });
      }
    }
  });

  svg.appendChild(workloadBarGroup);
  svg.appendChild(capacityBarGroup);

  // X-axis labels - locale-aware, today bold + accent
  const labelGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  labelGroup.setAttribute('class', 'chart-labels');

  data.forEach((item, index) => {
    const x = padding.left + index * daySlotWidth + daySlotWidth / 2;
    const y = height - padding.bottom + 18;

    const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    text.setAttribute('class', 'chart-axis-label');
    text.setAttribute('x', x);
    text.setAttribute('y', y);
    text.setAttribute('text-anchor', 'middle');
    text.setAttribute('font-size', '11');
    text.setAttribute('fill', 'var(--color-ink)');

    // Format label using Intl.DateTimeFormat with app language: "Sen 7" format
    let label = item.label;
    if (item.date instanceof Date) {
      label = item.date.toLocaleDateString(locale, { weekday: 'short', day: 'numeric' });
    }

    // Make today bold
    if (item.isToday) {
      text.setAttribute('font-weight', '700');
      text.setAttribute('fill', 'var(--color-accent)');
    }

    text.textContent = label;
    labelGroup.appendChild(text);
  });

  svg.appendChild(labelGroup);

  // Y-axis line
  const yAxis = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  yAxis.setAttribute('x1', padding.left);
  yAxis.setAttribute('x2', padding.left);
  yAxis.setAttribute('y1', padding.top);
  yAxis.setAttribute('y2', padding.top + chartHeight);
  yAxis.setAttribute('stroke', 'var(--color-border)');
  yAxis.setAttribute('stroke-width', 1);
  svg.appendChild(yAxis);

  // X-axis line
  const xAxis = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  xAxis.setAttribute('x1', padding.left);
  xAxis.setAttribute('x2', width - padding.right);
  xAxis.setAttribute('y1', padding.top + chartHeight);
  xAxis.setAttribute('y2', padding.top + chartHeight);
  xAxis.setAttribute('stroke', 'var(--color-border)');
  xAxis.setAttribute('stroke-width', 1);
  svg.appendChild(xAxis);

  // Legend data for HTML rendering - capacity now as rect (bar) not line
  svg.dataset.legendItems = JSON.stringify([
    { key: 'legendSafe', color: 'var(--color-low)', type: 'rect' },
    { key: 'legendApproaching', color: 'var(--color-moderate)', type: 'rect' },
    { key: 'legendExceeds', color: 'var(--color-high)', type: 'rect' },
    { key: 'legendCapacity', color: 'var(--color-capacity-bar)', type: 'rect' }
  ]);

  return svg;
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
