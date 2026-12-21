/* Gráficos em SVG: linha, medidor, barras */
(function () {
  'use strict';
  const RM = window.RM, svg = RM.svg;

  // Catmull-Rom -> Bézier para suavizar a linha
  function smooth(pts) {
    if (pts.length < 3) return 'M' + pts.map(function (p) { return p[0] + ',' + p[1]; }).join(' L');
    let d = 'M' + pts[0][0] + ',' + pts[0][1];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      const c1x = p1[0] + (p2[0] - p0[0]) / 6, c1y = p1[1] + (p2[1] - p0[1]) / 6;
      const c2x = p2[0] - (p3[0] - p1[0]) / 6, c2y = p2[1] - (p3[1] - p1[1]) / 6;
      d += ' C' + c1x + ',' + c1y + ' ' + c2x + ',' + c2y + ' ' + p2[0] + ',' + p2[1];
    }
    return d;
  }

  // series: [{name,color,points:[{label,v|null}]}]
  RM.lineChart = function (series, o) {
    o = o || {};
    const W = 760, H = o.h || 250, L = 46, R = 16, T = 26, B = 30;
    const labels = series[0].points.map(function (p) { return p.label; });
    const n = labels.length;
    let max = 0.5;
    series.forEach(function (s) { s.points.forEach(function (p) { if (p.v != null && p.v > max) max = p.v; }); });
    const top = max <= 0.5 ? 0.5 : max <= 1 ? 1 : max <= 1.25 ? 1.25 : 1.5;
    const step = top <= 0.5 ? 0.25 : top <= 1.25 ? 0.25 : 0.5;
    const x = function (i) { return L + (n === 1 ? (W - L - R) / 2 : (i * (W - L - R)) / (n - 1)); };
    const y = function (v) { return T + (1 - v / top) * (H - T - B); };
    const g = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'ch', role: 'img', 'aria-label': o.aria || 'Gráfico de linha' });
    for (let t = 0; t <= top + 0.001; t += step) {
      g.append(svg('line', { x1: L, x2: W - R, y1: y(t), y2: y(t), stroke: 'var(--grid)', 'stroke-width': 1 }));
      g.append(svg('text', { x: L - 8, y: y(t) + 4, 'text-anchor': 'end', class: 'ax' }, Math.round(t * 100) + '%'));
    }
    labels.forEach(function (lb, i) { g.append(svg('text', { x: x(i), y: H - 8, 'text-anchor': 'middle', class: 'ax' }, lb)); });
    if (o.refLine != null) {
      g.append(svg('line', { x1: L, x2: W - R, y1: y(o.refLine), y2: y(o.refLine), stroke: 'var(--ink3)', 'stroke-dasharray': '4 4', 'stroke-width': 1, opacity: 0.6 }));
    }
    series.forEach(function (s) {
      const color = s.color || 'var(--brand)';
      let run = [];
      const flush = function () {
        if (run.length > 1) g.append(svg('path', { d: smooth(run), fill: 'none', stroke: color, 'stroke-width': 2.5, 'stroke-linecap': 'round' }));
        run = [];
      };
      s.points.forEach(function (p, i) {
        if (p.v == null) { flush(); return; }
        run.push([x(i), y(Math.min(p.v, top))]);
      });
      flush();
      s.points.forEach(function (p, i) {
        if (p.v == null) return;
        g.append(svg('circle', { cx: x(i), cy: y(Math.min(p.v, top)), r: 4.5, fill: color, stroke: 'var(--card)', 'stroke-width': 2 }));
        if (o.labels !== false) g.append(svg('text', { x: x(i), y: y(Math.min(p.v, top)) - 11, 'text-anchor': 'middle', class: 'vl' }, RM.pct(p.v, 2).replace(',00%', '%')));
      });
    });
    return g;
  };

  // Medidor semicircular 0–100%
  RM.gauge = function (val, cls) {
    const W = 300, H = 178, cx = 150, cy = 150, R = 124, r = 88;
    const f = Math.max(0, Math.min(val, 1)), ff = Math.min(f, 0.9999);
    const pt = function (rad, a) { return [cx + rad * Math.cos(a), cy - rad * Math.sin(a)]; };
    const arc = function (a1) {
      const o0 = pt(R, Math.PI), o1 = pt(R, a1), i1 = pt(r, a1), i0 = pt(r, Math.PI);
      return 'M' + o0 + ' A' + R + ',' + R + ' 0 0 1 ' + o1 + ' L' + i1 + ' A' + r + ',' + r + ' 0 0 0 ' + i0 + ' Z';
    };
    const col = cls === 'up' ? 'var(--up)' : cls === 'wa' ? 'var(--wa)' : 'var(--dn)';
    const g = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'ch', role: 'img', 'aria-label': 'Medidor: ' + RM.pct(val, 2) });
    g.append(svg('path', { d: arc(0.0001), fill: 'var(--track)' }));
    if (f > 0.002) g.append(svg('path', { d: arc(Math.PI - Math.PI * ff), fill: col }));
    g.append(svg('text', { x: cx, y: cy - 22, 'text-anchor': 'middle', class: 'gv', style: 'font-size:38px;font-weight:600' }, RM.pct(val, 2)));
    g.append(svg('text', { x: cx - (R + r) / 2, y: cy + 18, 'text-anchor': 'middle', class: 'ax' }, '0%'));
    g.append(svg('text', { x: cx + (R + r) / 2, y: cy + 18, 'text-anchor': 'middle', class: 'ax' }, '100%'));
    return g;
  };

  // linhas de barra horizontal: rows [{label,value,cls,right,mark}] ; max = valor do 100% da barra
  RM.hbars = function (rows, max) {
    const h = RM.h;
    return h('div', null, rows.map(function (r) {
      const w = Math.max(0, Math.min(100, (r.value / max) * 100));
      return h('div', { class: 'rk' },
        h('b', { title: r.label, text: r.label }),
        h('div', { class: 'tr ' + (r.cls || '') }, h('div', { style: 'width:' + w + '%' }), r.mark != null ? h('span', { class: 'mark', style: 'left:' + Math.min(100, (r.mark / max) * 100) + '%' }) : null),
        h('span', { class: 'v tnum', text: r.right })
      );
    }));
  };
})();
