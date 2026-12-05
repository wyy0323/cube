/* 轻量 Canvas 图表引擎：折线 / 散点 / 柱状，支持悬停提示 */
(function (global) {
  'use strict';

  var tooltipEl = null;

  function getTooltip() {
    if (!tooltipEl) tooltipEl = document.getElementById('chartTooltip');
    return tooltipEl;
  }

  function pad2(n) {
    return n < 10 ? '0' + n : '' + n;
  }

  function fmtTime(ms) {
    if (ms == null || !isFinite(ms)) return '—';
    var cs = Math.round(ms / 10);
    var sec = cs / 100;
    if (sec >= 60) {
      var m = Math.floor(sec / 60);
      var s = sec - m * 60;
      return m + ':' + (s < 10 ? '0' : '') + s.toFixed(2);
    }
    return sec.toFixed(2);
  }

  function niceScale(min, max, maxTicks) {
    if (!isFinite(min) || !isFinite(max)) return { lo: 0, hi: 1, step: 0.2, ticks: [0, 0.2, 0.4, 0.6, 0.8, 1] };
    if (min === max) {
      var delta = Math.abs(min) * 0.1 || 1;
      min -= delta;
      max += delta;
    }
    var span = max - min;
    var rawStep = span / Math.max(2, maxTicks);
    var mag = Math.pow(10, Math.floor(Math.log(rawStep) / Math.LN10));
    var norm = rawStep / mag;
    var step;
    if (norm <= 1) step = 1;
    else if (norm <= 2) step = 2;
    else if (norm <= 2.5) step = 2.5;
    else if (norm <= 5) step = 5;
    else step = 10;
    step *= mag;

    var lo = Math.floor(min / step) * step;
    var hi = Math.ceil(max / step) * step;
    var ticks = [];
    for (var v = lo; v <= hi + step * 1e-6; v += step) {
      ticks.push(Math.abs(v) < step * 1e-9 ? 0 : v);
      if (ticks.length > 40) break;
    }
    return { lo: lo, hi: hi, step: step, ticks: ticks };
  }

  function timeTicks(min, max, width) {
    var span = max - min;
    var day = 86400000;
    var steps = [
      { ms: 3600000, fmt: 'hour' },
      { ms: 3 * 3600000, fmt: 'hour' },
      { ms: 6 * 3600000, fmt: 'hour' },
      { ms: day, fmt: 'day' },
      { ms: 2 * day, fmt: 'day' },
      { ms: 7 * day, fmt: 'day' },
      { ms: 14 * day, fmt: 'day' },
      { ms: 30 * day, fmt: 'month' },
      { ms: 90 * day, fmt: 'month' },
      { ms: 365 * day, fmt: 'year' }
    ];
    var maxTicks = Math.max(3, Math.floor(width / 78));
    var chosen = steps[steps.length - 1];
    for (var i = 0; i < steps.length; i++) {
      if (span / steps[i].ms <= maxTicks) {
        chosen = steps[i];
        break;
      }
    }

    var ticks = [];
    if (chosen.fmt === 'month') {
      var d = new Date(min);
      d.setDate(1);
      d.setHours(0, 0, 0, 0);
      while (d.getTime() <= max) {
        if (d.getTime() >= min) ticks.push({ value: d.getTime(), label: (d.getMonth() + 1) + '/' + (d.getFullYear() % 100) });
        d.setMonth(d.getMonth() + Math.max(1, Math.round(chosen.ms / (30 * day))));
      }
    } else if (chosen.fmt === 'year') {
      var y = new Date(min);
      y.setMonth(0, 1);
      y.setHours(0, 0, 0, 0);
      while (y.getTime() <= max) {
        if (y.getTime() >= min) ticks.push({ value: y.getTime(), label: '' + y.getFullYear() });
        y.setFullYear(y.getFullYear() + 1);
      }
    } else {
      var t = new Date(min);
      if (chosen.fmt === 'day') {
        t.setHours(0, 0, 0, 0);
        t.setDate(t.getDate() + 1);
      } else {
        t.setMinutes(0, 0, 0);
        t.setHours(Math.ceil(t.getHours() / (chosen.ms / 3600000)) * (chosen.ms / 3600000));
      }
      while (t.getTime() <= max) {
        if (t.getTime() >= min) {
          ticks.push({
            value: t.getTime(),
            label: chosen.fmt === 'day' ? (t.getMonth() + 1) + '/' + t.getDate() : pad2(t.getHours()) + ':00'
          });
        }
        t = new Date(t.getTime() + chosen.ms);
      }
    }
    return ticks;
  }

  function fmtNumber(v) {
    if (!isFinite(v)) return '—';
    var abs = Math.abs(v);
    if (abs >= 1000) return Math.round(v).toLocaleString('zh-CN');
    if (abs >= 100) return String(Math.round(v));
    if (abs >= 10) return String(Math.round(v * 10) / 10);
    return String(Math.round(v * 100) / 100);
  }

  function yFormatter(cfg, value) {
    var fmt = cfg.y && cfg.y.format;
    if (typeof fmt === 'function') return fmt(value);
    switch (fmt) {
      case 'time':
        return fmtTime(value);
      case 'tps':
        return (Math.round(value * 100) / 100).toFixed(2);
      case 'percent':
        return Math.round(value) + '%';
      case 'count':
        return Math.round(value) + '';
      default:
        return fmtNumber(value);
    }
  }

  function pointList(series) {
    var raw = series.data || [];
    var out = [];
    for (var i = 0; i < raw.length; i++) {
      var p = raw[i];
      if (!p) {
        out.push(null);
        continue;
      }
      if (Array.isArray(p)) {
        out.push({ x: p[0], y: p[1], meta: p[2] || null });
      } else {
        out.push({ x: p.x, y: p.y, meta: p.meta || null });
      }
    }
    return out;
  }

  function sample(points, maxPoints) {
    if (points.length <= maxPoints) return points;
    var step = points.length / maxPoints;
    var out = [];
    for (var i = 0; i < points.length; i += step) {
      out.push(points[Math.floor(i)]);
    }
    if (out[out.length - 1] !== points[points.length - 1]) out.push(points[points.length - 1]);
    return out;
  }

  function render(canvas, cfg, hover) {
    var rect = canvas.getBoundingClientRect();
    var w = rect.width;
    var h = rect.height;
    if (w < 30 || h < 30) return;

    var dpr = Math.min(global.devicePixelRatio || 1, 2.5);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    var pad = Object.assign({ left: 58, right: 16, top: 16, bottom: 30 }, cfg.padding || {});
    var plotW = w - pad.left - pad.right;
    var plotH = h - pad.top - pad.bottom;
    if (plotW < 20 || plotH < 20) return;

    var series = (cfg.series || []).map(function (s) {
      return Object.assign({ type: 'line', color: '#0891b2', width: 2, radius: 2.2, fill: 0 }, s, {
        points: pointList(s)
      });
    });

    var allPoints = [];
    var xMin = Infinity, xMax = -Infinity, yMin = Infinity, yMax = -Infinity;
    for (var i = 0; i < series.length; i++) {
      var pts = series[i].points;
      for (var j = 0; j < pts.length; j++) {
        var p = pts[j];
        if (!p || p.y == null || !isFinite(p.y) || p.x == null || !isFinite(p.x)) continue;
        if (p.x < xMin) xMin = p.x;
        if (p.x > xMax) xMax = p.x;
        if (p.y < yMin) yMin = p.y;
        if (p.y > yMax) yMax = p.y;
        allPoints.push({ x: p.x, y: p.y, meta: p.meta, sIdx: i, pIdx: j });
      }
    }

    if (!allPoints.length) {
      ctx.fillStyle = 'rgba(100,116,139,0.6)';
      ctx.font = '12px "PingFang SC","Microsoft YaHei",sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(cfg.emptyText || '暂无数据', w / 2, h / 2);
      canvas._chartState = { points: [], hover: null };
      return;
    }

    if (cfg.x && cfg.x.min != null) xMin = Math.min(xMin, cfg.x.min);
    if (cfg.x && cfg.x.max != null) xMax = Math.max(xMax, cfg.x.max);
    if (cfg.x && cfg.x.min != null && cfg.x.max != null) {
      xMin = cfg.x.min;
      xMax = cfg.x.max;
    }
    if (xMin === xMax) {
      xMin -= 1;
      xMax += 1;
    }

    if (cfg.y && cfg.y.min != null) yMin = cfg.y.min;
    if (cfg.y && cfg.y.max != null) yMax = cfg.y.max;
    if (cfg.y && cfg.y.min == null && cfg.y.max == null) {
      var yPad = (yMax - yMin) * 0.08 || 1;
      yMin -= yPad;
      yMax += yPad;
      if (cfg.y && cfg.y.zero) yMin = Math.min(0, yMin);
    }
    if (yMin === yMax) {
      yMin -= 1;
      yMax += 1;
    }

    var isTimeX = cfg.x && cfg.x.type === 'time';
    var isCategory = cfg.x && cfg.x.type === 'category';

    var xScale = function (v) {
      return pad.left + ((v - xMin) / (xMax - xMin)) * plotW;
    };
    var yScale = function (v) {
      return pad.top + plotH - ((v - yMin) / (yMax - yMin)) * plotH;
    };

    var yAx = niceScale(yMin, yMax, Math.max(3, Math.floor(plotH / 46)));
    if (cfg.y && cfg.y.min != null) yAx.lo = yMin;
    if (cfg.y && cfg.y.max != null) yAx.hi = yMax;

    // 网格
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(15,23,42,0.07)';
    ctx.fillStyle = 'rgba(100,116,139,0.9)';
    ctx.font = '10.5px "SFMono-Regular", Consolas, monospace';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (var t = 0; t < yAx.ticks.length; t++) {
      var yv = yAx.ticks[t];
      var py = yScale(yv);
      if (py < pad.top - 1 || py > pad.top + plotH + 1) continue;
      ctx.beginPath();
      ctx.moveTo(pad.left, py);
      ctx.lineTo(pad.left + plotW, py);
      ctx.stroke();
      ctx.fillText(yFormatter(cfg, yv), pad.left - 9, py);
    }

    // X 轴刻度
    var xTicks = [];
    if (isTimeX) {
      xTicks = timeTicks(xMin, xMax, plotW);
    } else if (isCategory) {
      var labels = (cfg.x && cfg.x.labels) || [];
      var stepCat = Math.max(1, Math.ceil(labels.length / Math.max(2, Math.floor(plotW / 70))));
      for (var c = 0; c < labels.length; c += stepCat) {
        xTicks.push({ value: c, label: labels[c] });
      }
    } else {
      var xAx = niceScale(xMin, xMax, Math.max(3, Math.floor(plotW / 90)));
      for (var xi = 0; xi < xAx.ticks.length; xi++) {
        var xv = xAx.ticks[xi];
        if (xv < xMin - 1e-9 || xv > xMax + 1e-9) continue;
        xTicks.push({
          value: xv,
          label: cfg.x && typeof cfg.x.format === 'function' ? cfg.x.format(xv) : fmtNumber(xv)
        });
      }
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (var xt = 0; xt < xTicks.length; xt++) {
      var tx = xScale(xTicks[xt].value);
      ctx.fillStyle = 'rgba(100,116,139,0.9)';
      ctx.fillText(xTicks[xt].label, tx, pad.top + plotH + 9);
    }

    // 绘制辅助线
    if (cfg.y && cfg.y.threshold != null) {
      var ty = yScale(cfg.y.threshold);
      if (ty > pad.top && ty < pad.top + plotH) {
        ctx.save();
        ctx.setLineDash([4, 5]);
        ctx.strokeStyle = cfg.y.thresholdColor || 'rgba(180,83,9,0.4)';
        ctx.beginPath();
        ctx.moveTo(pad.left, ty);
        ctx.lineTo(pad.left + plotW, ty);
        ctx.stroke();
        ctx.restore();
      }
    }

    function clipPlot() {
      ctx.save();
      ctx.beginPath();
      ctx.rect(pad.left, pad.top, plotW, plotH);
      ctx.clip();
    }

    function unclip() {
      ctx.restore();
    }

    // 柱状图
    for (var s0 = 0; s0 < series.length; s0++) {
      if (series[s0].type !== 'bar') continue;
      var sBar = series[s0];
      var barData = sBar.points.filter(function (p) { return p && p.y != null && isFinite(p.y); });
      if (!barData.length) continue;
      var sortedX = barData.map(function (p) { return p.x; }).sort(function (a, b) { return a - b; });
      var minGap = Infinity;
      for (var gi = 1; gi < sortedX.length; gi++) {
        var d = sortedX[gi] - sortedX[gi - 1];
        if (d > 0 && d < minGap) minGap = d;
      }
      if (!isFinite(minGap)) minGap = plotW;
      var barW = sBar.barWidth || Math.max(2, Math.min(30, (minGap / (xMax - xMin)) * plotW * 0.68));
      clipPlot();
      for (var bi = 0; bi < barData.length; bi++) {
        var bp = barData[bi];
        var bx = xScale(bp.x);
        var by = yScale(bp.y);
        var baseY = yScale(Math.max(0, yMin));
        ctx.fillStyle = bp.meta && bp.meta.color ? bp.meta.color : sBar.color;
        ctx.beginPath();
        var bw = bp.meta && bp.meta.width ? bp.meta.width : barW;
        var x0 = bx - bw / 2;
        var y0 = Math.min(by, baseY);
        var hh = Math.max(1.5, Math.abs(baseY - by));
        var r = Math.min(4, bw / 2, hh / 2);
        roundRect(ctx, x0, y0, bw, hh, r);
        ctx.fill();
      }
      unclip();
    }

    // 面积 / 折线
    for (var s1 = 0; s1 < series.length; s1++) {
      var s = series[s1];
      if (s.type !== 'line') continue;
      var pts = sample(s.points.filter(function (p) { return p && p.y != null && isFinite(p.y); }), 3200);
      if (!pts.length) continue;

      if (s.fill) {
        clipPlot();
        ctx.beginPath();
        var base = yScale(Math.max(yMin, Math.min(0, yMax)));
        ctx.moveTo(xScale(pts[0].x), base);
        for (var f = 0; f < pts.length; f++) {
          ctx.lineTo(xScale(pts[f].x), yScale(pts[f].y));
        }
        ctx.lineTo(xScale(pts[pts.length - 1].x), base);
        ctx.closePath();
        ctx.fillStyle = hexToRgba(s.color, s.fill);
        ctx.fill();
        unclip();
      }

      ctx.save();
      ctx.beginPath();
      ctx.lineWidth = s.width || 2;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.strokeStyle = s.color;
      if (s.dash) ctx.setLineDash(s.dash);
      for (var l = 0; l < pts.length; l++) {
        var lx = xScale(pts[l].x);
        var ly = yScale(pts[l].y);
        if (l === 0) ctx.moveTo(lx, ly);
        else ctx.lineTo(lx, ly);
      }
      ctx.stroke();
      ctx.restore();
    }

    // 散点
    for (var s2 = 0; s2 < series.length; s2++) {
      var sc = series[s2];
      if (sc.type !== 'scatter') continue;
      var spts = sample(sc.points.filter(function (p) { return p && p.y != null && isFinite(p.y); }), 2600);
      clipPlot();
      for (var k = 0; k < spts.length; k++) {
        var sp = spts[k];
        var col = sp.meta && sp.meta.color ? sp.meta.color : sc.color;
        ctx.beginPath();
        ctx.fillStyle = col;
        ctx.arc(xScale(sp.x), yScale(sp.y), sp.meta && sp.meta.radius ? sp.meta.radius : (sc.radius || 2.2), 0, Math.PI * 2);
        ctx.fill();
        if (sp.meta && sp.meta.stroke) {
          ctx.strokeStyle = sp.meta.stroke;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }
      unclip();
    }

    // 悬停高亮
    var pointsForHover = [];
    for (var hs = 0; hs < series.length; hs++) {
      var sps = series[hs].points;
      for (var hp = 0; hp < sps.length; hp++) {
        var hpp = sps[hp];
        if (!hpp || hpp.y == null || !isFinite(hpp.x) || !isFinite(hpp.y)) continue;
        pointsForHover.push({ x: hpp.x, y: hpp.y, meta: hpp.meta, sIdx: hs, pIdx: hp });
      }
    }
    canvas._chartState = {
      points: pointsForHover,
      plot: { left: pad.left, top: pad.top, width: plotW, height: plotH },
      xScale: xScale,
      yScale: yScale,
      series: series,
      cfg: cfg
    };

    if (hover) {
      var hp2 = null;
      for (var q = 0; q < pointsForHover.length; q++) {
        if (pointsForHover[q].sIdx === hover.sIdx && pointsForHover[q].pIdx === hover.pIdx) {
          hp2 = pointsForHover[q];
          break;
        }
      }
      if (hp2) {
        var hx = xScale(hp2.x);
        var hy = yScale(hp2.y);
        ctx.save();
        ctx.setLineDash([3, 4]);
        ctx.strokeStyle = 'rgba(15,23,42,0.22)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(hx, pad.top);
        ctx.lineTo(hx, pad.top + plotH);
        ctx.stroke();
        ctx.restore();
        ctx.beginPath();
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = series[hp2.sIdx].color;
        ctx.lineWidth = 2;
        ctx.arc(hx, hy, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
  }

  function roundRect(ctx, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function hexToRgba(hex, alpha) {
    if (!hex) return 'rgba(8,145,178,' + alpha + ')';
    if (hex.indexOf('rgb') === 0) {
      return hex.replace('rgb(', 'rgba(').replace(')', ',' + alpha + ')');
    }
    var h = hex.replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var r = parseInt(h.slice(0, 2), 16);
    var g = parseInt(h.slice(2, 4), 16);
    var b = parseInt(h.slice(4, 6), 16);
    return 'rgba(' + r + ',' + g + ',' + b + ',' + alpha + ')';
  }

  function findNearest(canvas, mx, my) {
    var st = canvas._chartState;
    if (!st || !st.points.length) return null;
    var best = null;
    var bestScore = Infinity;
    for (var i = 0; i < st.points.length; i++) {
      var p = st.points[i];
      var px = st.xScale(p.x);
      var py = st.yScale(p.y);
      var dx = Math.abs(px - mx);
      var dy = Math.abs(py - my);
      if (dx > 30 || dy > 70) continue;
      var score = dx + dy * 0.35;
      if (score < bestScore) {
        bestScore = score;
        best = { point: p, px: px, py: py };
      }
    }
    return best;
  }

  function showTooltip(canvas, hit, mx, my) {
    var tip = getTooltip();
    if (!tip) return;
    var st = canvas._chartState;
    var series = st.series[hit.point.sIdx];
    var html;
    if (st.cfg.tooltip) {
      html = st.cfg.tooltip({
        series: series,
        point: hit.point,
        x: hit.point.x,
        y: hit.point.y,
        meta: hit.point.meta
      });
    } else {
      html = '<div class="tt-title">' + (st.cfg.title || '') + '</div>' +
        '<div class="tt-row"><i class="tt-dot" style="background:' + series.color + '"></i>' +
        (series.name || '') + '<span class="tt-val">' + yFormatter(st.cfg, hit.point.y) + '</span></div>';
    }
    if (!html) {
      hideTooltip();
      return;
    }
    tip.innerHTML = html;
    tip.hidden = false;
    tip.style.left = '0px';
    tip.style.top = '0px';
    var tw = tip.offsetWidth;
    var th = tip.offsetHeight;
    var left = mx + 16;
    var top = my - th - 10;
    if (left + tw > window.innerWidth - 10) left = mx - tw - 16;
    if (left < 8) left = 8;
    if (top < 8) top = my + 18;
    if (top + th > window.innerHeight - 8) top = window.innerHeight - th - 8;
    tip.style.left = left + 'px';
    tip.style.top = top + 'px';
  }

  function hideTooltip() {
    var tip = getTooltip();
    if (tip) tip.hidden = true;
  }

  function bindEvents(canvas) {
    if (canvas._chartBound) return;
    canvas._chartBound = true;

    canvas.addEventListener('mousemove', function (e) {
      var st = canvas._chartState;
      if (!st || !st.points.length) return;
      var rect = canvas.getBoundingClientRect();
      var mx = e.clientX - rect.left;
      var my = e.clientY - rect.top;
      var hit = findNearest(canvas, mx, my);
      if (!hit) {
        if (canvas._hover) {
          canvas._hover = null;
          render(canvas, canvas._chartCfg, null);
          hideTooltip();
        }
        return;
      }
      var prev = canvas._hover;
      if (prev && prev.sIdx === hit.point.sIdx && prev.pIdx === hit.point.pIdx) {
        showTooltip(canvas, hit, e.clientX, e.clientY);
        return;
      }
      canvas._hover = { sIdx: hit.point.sIdx, pIdx: hit.point.pIdx };
      render(canvas, canvas._chartCfg, canvas._hover);
      showTooltip(canvas, hit, e.clientX, e.clientY);
    });

    canvas.addEventListener('mouseleave', function () {
      if (!canvas._hover) return;
      canvas._hover = null;
      render(canvas, canvas._chartCfg, null);
      hideTooltip();
    });
  }

  function draw(canvas, cfg) {
    if (!canvas) return;
    canvas._chartCfg = cfg;
    canvas._hover = null;
    bindEvents(canvas);
    render(canvas, cfg, null);

    if (!canvas._chartRO && global.ResizeObserver) {
      var raf = 0;
      canvas._chartRO = new ResizeObserver(function () {
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(function () {
          if (canvas._chartCfg) render(canvas, canvas._chartCfg, canvas._hover);
        });
      });
      canvas._chartRO.observe(canvas);
    }
  }

  function redraw(canvas) {
    if (canvas && canvas._chartCfg) render(canvas, canvas._chartCfg, canvas._hover);
  }

  global.ChartKit = {
    draw: draw,
    redraw: redraw,
    fmtTime: fmtTime
  };
})(window);
