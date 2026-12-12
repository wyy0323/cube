/* 页面交互与图表装配 */
(function () {
  'use strict';

  var state = {
    parsed: null,
    fileName: '',
    rawText: '',
    sessionId: '1',
    range: 'all',
    solves: [],
    analysis: null,
    tab: 'overview',
    onlyOutlier: false,
    recordLimit: 100,
    solvePick: 'all',
    pauseDetail: 'detail'
  };

  var el = {};

  var DATA_KEY = 'cube-analyzer:dataset';

  function $(id) {
    return document.getElementById(id);
  }

  function esc(str) {
    return String(str == null ? '' : str).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function fmtTime(ms) {
    return ChartKit.fmtTime(ms);
  }

  function fmtDate(date) {
    if (!date) return '—';
    return date.getFullYear() + '-' + pad2(date.getMonth() + 1) + '-' + pad2(date.getDate());
  }

  function fmtDateTime(date) {
    if (!date) return '—';
    return fmtDate(date) + ' ' + pad2(date.getHours()) + ':' + pad2(date.getMinutes());
  }

  function pad2(n) {
    return n < 10 ? '0' + n : '' + n;
  }

  function fmtDuration(ms) {
    if (ms == null || !isFinite(ms)) return '—';
    if (ms >= 60000) {
      var m = Math.floor(ms / 60000);
      var s = (ms - m * 60000) / 1000;
      return m + ' 分 ' + s.toFixed(1) + ' 秒';
    }
    if (ms >= 1000) return (ms / 1000).toFixed(1) + ' 秒';
    return Math.round(ms) + ' ms';
  }

  function fmtDelta(ms, digits) {
    if (ms == null || !isFinite(ms)) return '—';
    var abs = Math.abs(ms) / 1000;
    return (ms < 0 ? '快 ' : '慢 ') + abs.toFixed(digits == null ? 2 : digits) + 's';
  }

  function fmtPct(v, digits) {
    if (v == null || !isFinite(v)) return '—';
    return v.toFixed(digits == null ? 1 : digits) + '%';
  }

  /* ---------------- 初始化 ---------------- */

  function init() {
    el.landing = $('landing');
    el.dashboard = $('dashboard');
    el.fileChip = $('fileChip');
    el.dropzone = $('dropzone');
    el.fileInput = $('fileInput');
    el.pastePanel = $('pastePanel');
    el.pasteArea = $('pasteArea');
    el.pasteError = $('pasteError');
    el.sessionSelect = $('sessionSelect');
    el.rangeSelect = $('rangeSelect');
    el.solveSelect = $('solveSelect');
    el.solveModal = $('solveModal');
    el.solveClose = $('solveClose');
    el.solveTitle = $('solveTitle');
    el.solveMeta = $('solveMeta');
    el.solveBody = $('solveBody');
    el.kpiGrid = $('kpiGrid');
    el.dashMeta = $('dashMeta');
    el.dashTitle = $('dashTitle');
    el.insightList = $('insightList');
    el.overviewStats = $('overviewStats');
    el.trendLegend = $('trendLegend');
    el.chartTrend = $('chartTrend');
    el.chartHist = $('chartHist');
    el.speedStats = $('speedStats');
    el.chartTps = $('chartTps');
    el.chartMoves = $('chartMoves');
    el.chartPhase = $('chartPhase');
    el.phaseCard = $('phaseCard');
    el.phaseNote = $('phaseNote');
    el.speedEmpty = $('speedEmpty');
    el.tpsTitle = $('tpsTitle');
    el.tpsSub = $('tpsSub');
    el.tpsBadge = $('tpsBadge');
    el.tpsNote = $('tpsNote');
    el.chartGap = $('chartGap');
    el.gapSub = $('gapSub');
    el.gapBadge = $('gapBadge');
    el.gapNote = $('gapNote');
    el.pauseStats = $('pauseStats');
    el.stageList = $('stageList');
    el.stageNote = $('stageNote');
    el.segmentCard = $('segmentCard');
    el.chartSegment = $('chartSegment');
    el.segmentBadge = $('segmentBadge');
    el.segmentNote = $('segmentNote');
    el.chartOutlier = $('chartOutlier');
    el.outlierBadge = $('outlierBadge');
    el.pauseTable = $('pauseTable');
    el.pauseEmpty = $('pauseEmpty');
    el.chartPB = $('chartPB');
    el.pbLegend = $('pbLegend');
    el.improveStats = $('improveStats');
    el.milestones = $('milestones');
    el.chartChunk = $('chartChunk');
    el.chunkTitle = $('chunkTitle');
    el.chunkSub = $('chunkSub');
    el.improveInsights = $('improveInsights');
    el.recordsTable = $('recordsTable');
    el.recordsCount = $('recordsCount');
    el.onlyOutlier = $('onlyOutlier');
    el.loadMore = $('loadMore');
    el.tabs = $('tabs');
    el.btnImport = $('btnImport');
    el.btnSave = $('btnSave');
    el.btnBackDash = $('btnBackDash');

    bindEvents();
    restoreInitialView();
  }

  function bindEvents() {
    el.dropzone.addEventListener('click', function () {
      el.fileInput.click();
    });
    el.dropzone.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        el.fileInput.click();
      }
    });

    ['dragenter', 'dragover'].forEach(function (type) {
      el.dropzone.addEventListener(type, function (e) {
        e.preventDefault();
        e.stopPropagation();
        el.dropzone.classList.add('dragover');
      });
    });
    ['dragleave', 'drop'].forEach(function (type) {
      el.dropzone.addEventListener(type, function (e) {
        e.preventDefault();
        e.stopPropagation();
        el.dropzone.classList.remove('dragover');
      });
    });
    el.dropzone.addEventListener('drop', function (e) {
      var file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (file) handleFile(file);
    });

    el.fileInput.addEventListener('change', function () {
      var file = el.fileInput.files && el.fileInput.files[0];
      if (file) handleFile(file);
    });

    $('btnPaste').addEventListener('click', function () {
      el.pastePanel.hidden = !el.pastePanel.hidden;
      if (!el.pastePanel.hidden) el.pasteArea.focus();
    });
    $('btnParsePaste').addEventListener('click', function () {
      var text = el.pasteArea.value.trim();
      if (!text) {
        el.pasteError.textContent = '请先粘贴数据';
        return;
      }
      el.pasteError.textContent = '';
      loadText(text, '粘贴的数据', false);
    });

    $('btnDemo').addEventListener('click', function () {
      loadDemo();
    });
    el.btnSave.addEventListener('click', saveCurrent);
    el.btnImport.addEventListener('click', showLanding);
    el.btnBackDash.addEventListener('click', showDashboard);

    el.tabs.addEventListener('click', function (e) {
      var btn = e.target.closest('.tab');
      if (!btn) return;
      setTab(btn.getAttribute('data-tab'));
    });

    el.sessionSelect.addEventListener('change', function () {
      state.sessionId = el.sessionSelect.value;
      state.recordLimit = 100;
      closeSolveModal();
      refresh();
    });

    el.rangeSelect.addEventListener('change', function () {
      state.range = el.rangeSelect.value;
      state.recordLimit = 100;
      closeSolveModal();
      refresh();
    });

    el.solveSelect.addEventListener('change', function () {
      state.solvePick = el.solveSelect.value;
      if (state.solvePick === 'all') {
        closeSolveModal();
      } else {
        openSolveAnalysis(Number(state.solvePick));
      }
    });

    el.kpiGrid.addEventListener('click', function (e) {
      var card = e.target.closest('[data-action]');
      if (!card) return;
      var action = card.getAttribute('data-action');
      if (action === 'best') openBestSolve();
      else if (action === 'ao5') openWindowAnalysis(5);
      else if (action === 'ao12') openWindowAnalysis(12);
      else if (action === 'ao100') openWindowAnalysis(100);
      else if (action === 'count') openCountAnalysis();
      else if (action === 'speed') openSpeedAnalysis();
      else if (action === 'moves') openMovesAnalysis();
    });
    el.kpiGrid.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var card = e.target.closest('[data-action]');
      if (!card) return;
      e.preventDefault();
      card.click();
    });

    el.solveClose.addEventListener('click', closeSolveModal);
    el.solveModal.addEventListener('click', function (e) {
      if (e.target.getAttribute('data-close')) closeSolveModal();
    });
    el.solveBody.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-pause-mode]');
      if (!btn) return;
      state.pauseDetail = btn.getAttribute('data-pause-mode');
      openSolveAnalysis(Number(state.solvePick));
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !el.solveModal.hidden) closeSolveModal();
    });

    el.onlyOutlier.addEventListener('change', function () {
      state.onlyOutlier = el.onlyOutlier.checked;
      state.recordLimit = 100;
      renderRecords();
    });

    el.loadMore.addEventListener('click', function () {
      state.recordLimit += 100;
      renderRecords();
    });

    window.addEventListener('scroll', hideChartTooltip, { passive: true });
  }

  /* ---------------- 数据载入 ---------------- */

  function handleFile(file) {
    if (file.size > 25 * 1024 * 1024) {
      toast('文件过大（超过 25MB）', 'error');
      return;
    }
    var reader = new FileReader();
    reader.onload = function () {
      loadText(String(reader.result || ''), file.name, false);
    };
    reader.onerror = function () {
      toast('读取文件失败，请重试', 'error');
    };
    reader.readAsText(file, 'utf-8');
  }

  function loadText(text, label) {
    var parsed;
    try {
      parsed = CSTParser.parse(text);
    } catch (err) {
      if (!el.pastePanel.hidden) el.pasteError.textContent = err.message;
      toast(err.message, 'error');
      return false;
    }

    state.parsed = parsed;
    state.fileName = label;
    state.rawText = text;
    var best = parsed.sessions[0];
    for (var i = 1; i < parsed.sessions.length; i++) {
      if (parsed.sessions[i].solves.length > best.solves.length) best = parsed.sessions[i];
    }
    state.sessionId = String(best.id);
    state.range = 'all';
    state.onlyOutlier = false;
    state.recordLimit = 100;
    state.tab = 'overview';
    state.solvePick = 'all';
    closeSolveModal();

    el.onlyOutlier.checked = false;
    el.rangeSelect.value = 'all';
    el.fileChip.textContent = label + ' · ' + parsed.total + ' 次';
    el.fileChip.hidden = false;
    el.landing.hidden = true;
    el.dashboard.hidden = false;
    el.pastePanel.hidden = true;
    el.pasteError.textContent = '';

    populateSessions();
    setTab('overview');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    refresh();

    if (parsed.warnings && parsed.warnings.length) {
      toast(parsed.warnings[0]);
    }
    return true;
  }

  function populateSessions() {
    var sessions = state.parsed.sessions;
    var html = '';
    if (sessions.length > 1) {
      html += '<option value="all">全部分组（' + state.parsed.total + ' 次）</option>';
    }
    for (var i = 0; i < sessions.length; i++) {
      var s = sessions[i];
      var typeLabel = s.scrambleType ? CSTParser.formatScrambleType(s.scrambleType) : '';
      html += '<option value="' + s.id + '">' + esc(s.name) +
        '（' + s.solves.length + ' 次' + (typeLabel ? ' · ' + esc(typeLabel) : '') + '）</option>';
    }
    el.sessionSelect.innerHTML = html;
    el.sessionSelect.value = state.sessionId;
  }

  function loadDemo() {
    var text = CSTDemo.build();
    loadText(text, '示例数据（自动生成）');
    toast('已载入示例数据，可直接体验各项分析');
  }

  /* 顶部「保存数据」：把当前数据保存到浏览器本地 */
  function saveCurrent() {
    if (!state.parsed || !state.rawText) {
      toast('请先导入数据再保存');
      return;
    }
    saveDataset(state.rawText, state.fileName || '已保存的数据');
    toast('已保存到本地浏览器，下次打开自动载入');
  }

  /* 记住上一次导入的数据，下次打开直接进入主界面 */
  function saveDataset(text, label) {
    try {
      localStorage.setItem(DATA_KEY, JSON.stringify({ text: text, label: label }));
    } catch (err) {
      /* 超出存储容量时静默忽略，不影响本次分析 */
    }
  }

  function readDataset() {
    try {
      var raw = localStorage.getItem(DATA_KEY);
      if (!raw) return null;
      var data = JSON.parse(raw);
      return data && data.text ? data : null;
    } catch (err) {
      return null;
    }
  }

  function restoreInitialView() {
    var saved = readDataset();
    if (saved && loadText(saved.text, saved.label || '上次导入的数据')) return;
    showEmptyDashboard();
  }

  /* 未导入任何数据时的空白主界面：指标统一显示「—」 */
  function showEmptyDashboard() {
    state.parsed = null;
    state.analysis = null;
    state.solves = [];
    state.rawText = '';
    state.fileName = '';
    state.sessionId = '1';
    state.solvePick = 'all';

    el.landing.hidden = true;
    el.dashboard.hidden = false;
    el.fileChip.hidden = true;
    el.pastePanel.hidden = true;

    el.sessionSelect.innerHTML = '<option value="all">—</option>';
    el.solveSelect.innerHTML = '<option value="all">—</option>';
    el.rangeSelect.value = 'all';
    el.rangeSelect.disabled = true;

    el.dashTitle.textContent = '分析概览';
    el.dashMeta.textContent = '尚未导入数据';

    var labels = ['成绩总数', '最好单次', '平均成绩', '当前 Ao5', '当前 Ao12', '当前 Ao100', '平均手速', '平均步数'];
    var html = '';
    for (var i = 0; i < labels.length; i++) {
      html += kpi(labels[i], '—', '', '暂无数据');
    }
    el.kpiGrid.innerHTML = html;

    el.insightList.innerHTML = '<li>导入 csTimer 导出的成绩后，这里会自动生成关键洞察。</li>';
  }

  function showLanding() {
    el.dashboard.hidden = true;
    el.landing.hidden = false;
    el.btnBackDash.hidden = false;
    el.pastePanel.hidden = true;
    el.fileInput.value = '';
    hideChartTooltip();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function showDashboard() {
    if (!state.parsed) {
      showEmptyDashboard();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    el.landing.hidden = true;
    el.dashboard.hidden = false;
    closeSolveModal();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    refresh();
  }

  /* ---------------- 数据筛选 ---------------- */

  function activeSessionSolves() {
    var sessions = state.parsed.sessions;
    if (state.sessionId === 'all' && sessions.length > 1) {
      var all = [];
      for (var i = 0; i < sessions.length; i++) {
        all = all.concat(sessions[i].solves);
      }
      var dated = all.every(function (s) { return !!s.date; });
      if (dated) {
        all.sort(function (a, b) { return a.date - b.date; });
      }
      return all;
    }
    for (var j = 0; j < sessions.length; j++) {
      if (String(sessions[j].id) === String(state.sessionId)) return sessions[j].solves.slice();
    }
    return sessions.length ? sessions[0].solves.slice() : [];
  }

  function applyRange(solves, maxDate) {
    if (state.range === 'all' || !maxDate) return solves;
    var days = Number(state.range);
    if (!isFinite(days) || days <= 0) return solves;
    var cutoff = maxDate.getTime() - days * 86400000;
    return solves.filter(function (s) {
      return !s.date || s.date.getTime() >= cutoff;
    });
  }

  function findMaxDate(solves) {
    var max = null;
    for (var i = 0; i < solves.length; i++) {
      if (solves[i].date && (!max || solves[i].date > max)) max = solves[i].date;
    }
    return max;
  }

  function refresh() {
    if (!state.parsed) return;

    var base = activeSessionSolves();
    var maxDate = findMaxDate(base);
    var hasDates = !!maxDate;

    el.rangeSelect.disabled = !hasDates;
    if (!hasDates) {
      el.rangeSelect.value = 'all';
      state.range = 'all';
      el.rangeSelect.title = '数据中没有日期信息';
    } else {
      el.rangeSelect.title = '以最近一次练习为基准';
    }

    var solves = applyRange(base, maxDate);
    state.solves = solves;
    state.analysis = CSTAnalysis.analyze(solves);

    populateSolveSelect();
    renderMeta();
    renderKpis();
    renderTab(state.tab);
  }

  function currentSessionLabel() {
    if (state.sessionId === 'all') return '全部分组';
    var sessions = state.parsed.sessions;
    for (var i = 0; i < sessions.length; i++) {
      if (String(sessions[i].id) === String(state.sessionId)) {
        var typeLabel = sessions[i].scrambleType ? CSTParser.formatScrambleType(sessions[i].scrambleType) : '';
        return sessions[i].name + (typeLabel ? ' · ' + typeLabel : '');
      }
    }
    return '分组';
  }

  function renderMeta() {
    var a = state.analysis;
    var s = a.stats;
    var sessionLabel = currentSessionLabel();
    var rangeText = '';
    if (s.firstDate && s.lastDate) {
      rangeText = fmtDate(s.firstDate) + ' → ' + fmtDate(s.lastDate);
    }
    var parts = [sessionLabel, s.count + ' 次成绩'];
    if (rangeText) parts.push(rangeText);
    if (s.activeDays) parts.push(s.activeDays + ' 个练习日');
    el.dashMeta.textContent = parts.join(' · ');
    el.dashTitle.textContent = '分析概览';
  }

  function renderKpis() {
    var a = state.analysis;
    var s = a.stats;
    var cards = [];

    cards.push(kpi('成绩总数', s.count + '', '次',
      '有效 ' + s.validCount + ' · DNF ' + s.dnfCount + (s.plus2Count ? ' · +2 ' + s.plus2Count : ''),
      s.count ? 'count' : null));

    var bestSub = s.bestSolve
      ? '第 ' + s.bestSolve.seq + ' 次' + (s.bestSolve.date ? ' · ' + fmtDate(s.bestSolve.date) : '')
      : '暂无有效成绩';
    cards.push(kpi('最好单次', s.best != null ? fmtTime(s.best) : '—', '', bestSub,
      s.bestSolve ? 'best' : null));

    cards.push(kpi('平均成绩', s.mean != null ? fmtTime(s.mean) : '—', '',
      '中位数 ' + (s.median != null ? fmtTime(s.median) : '—') + ' · 标准差 ' + (s.std != null ? fmtTime(s.std) : '—')));

    var ao5Sub = s.bestAo5 != null ? '最佳 Ao5 ' + fmtTime(s.bestAo5) : '需要至少 5 次成绩';
    cards.push(kpi('当前 Ao5', s.currentAo5 != null ? fmtTime(s.currentAo5) : '—', '', ao5Sub,
      s.count >= 5 ? 'ao5' : null));

    var ao12Sub = s.bestAo12 != null ? '最佳 Ao12 ' + fmtTime(s.bestAo12) : '需要至少 12 次成绩';
    cards.push(kpi('当前 Ao12', s.currentAo12 != null ? fmtTime(s.currentAo12) : '—', '', ao12Sub,
      s.count >= 12 ? 'ao12' : null));

    var ao100Sub = s.bestAo100 != null ? '最佳 Ao100 ' + fmtTime(s.bestAo100) : '需要至少 100 次成绩';
    cards.push(kpi('当前 Ao100', s.currentAo100 != null ? fmtTime(s.currentAo100) : '—', '', ao100Sub,
      s.count >= 100 ? 'ao100' : null));

    var speed = a.speed;
    var speedValue = speed.avgTps != null ? speed.avgTps.toFixed(2) : '—';
    var speedSub = speed.mode === 'recon'
      ? '最快 ' + (speed.bestTps != null ? speed.bestTps.toFixed(2) : '—') + ' TPS · ' + speed.reconCount + ' 次还原数据'
      : '需要还原步骤数据';
    cards.push(kpi('平均手速', speedValue, speed.avgTps != null ? 'TPS' : '', speedSub, 'speed'));

    cards.push(kpi('平均步数',
      speed.avgMoves != null ? speed.avgMoves.toFixed(1) : '—',
      speed.avgMoves != null ? '步' : '',
      speed.avgMoves != null
        ? '最少 ' + speed.minMoves + ' 步 · ' + speed.reconCount + ' 次数据'
        : '需要还原步骤数据',
      'moves'));

    el.kpiGrid.innerHTML = cards.join('');
  }

  function kpi(label, value, unit, sub, action) {
    return '<div class="kpi' + (action ? ' kpi-clickable' : '') + '"' +
      (action ? ' data-action="' + action + '" role="button" tabindex="0" title="点击查看分析"' : '') + '>' +
      '<div class="kpi-label">' + esc(label) + '</div>' +
      '<div class="kpi-value">' + esc(value) + (unit ? '<span class="unit">' + esc(unit) + '</span>' : '') + '</div>' +
      '<div class="kpi-sub">' + (sub || '') + '</div>' +
      '</div>';
  }

  /* ---------------- 指标卡分析 ---------------- */

  function openBestSolve() {
    var best = state.analysis && state.analysis.stats.bestSolve;
    if (!best) return;
    state.solvePick = String(best.seq);
    el.solveSelect.value = state.solvePick;
    openSolveAnalysis(best.seq);
  }

  function openWindowAnalysis(n) {
    var solves = state.solves;
    var stats = state.analysis && state.analysis.stats;
    if (!stats || solves.length < n) return;

    var current = n === 5 ? stats.currentAo5 : n === 12 ? stats.currentAo12 : stats.currentAo100;
    var bestAo = n === 5 ? stats.bestAo5 : n === 12 ? stats.bestAo12 : stats.bestAo100;

    var label = 'Ao' + n;
    var win = solves.slice(solves.length - n);
    var firstSeq = win[0].seq;
    var lastSeq = win[win.length - 1].seq;

    var validIdx = [];
    var dnfCount = 0;
    for (var i = 0; i < win.length; i++) {
      if (win[i].dnf || win[i].ms == null) dnfCount++;
      else validIdx.push(i);
    }

    var minI = -1;
    var maxI = -1;
    for (var v = 0; v < validIdx.length; v++) {
      var idx = validIdx[v];
      if (minI < 0 || win[idx].ms < win[minI].ms) minI = idx;
      if (maxI < 0 || win[idx].ms > win[maxI].ms) maxI = idx;
    }

    // WCA：去掉最快一次；无 DNF 时再去掉最慢一次，有 1 个 DNF 时它充当最坏成绩
    var trimmed = {};
    if (minI >= 0) trimmed[minI] = '剔除最快';
    if (dnfCount === 1) {
      for (var d = 0; d < win.length; d++) {
        if (win[d].dnf || win[d].ms == null) trimmed[d] = '剔除最坏';
      }
    } else if (maxI >= 0) {
      trimmed[maxI] = '剔除最慢';
    }

    var times = validIdx.map(function (i) { return win[i].ms; });
    var bestSingle = times.length ? Math.min.apply(null, times) : null;
    var worstSingle = times.length ? Math.max.apply(null, times) : null;
    var spread = times.length > 1 ? worstSingle - bestSingle : null;
    var std = times.length > 1 ? CSTAnalysis.stddev(times) : null;
    var meanAll = times.length ? CSTAnalysis.mean(times) : null;

    var prev = null;
    if (solves.length >= n * 2) {
      prev = CSTAnalysis.averageWindow(solves, solves.length - n * 2, solves.length - n - 1);
    }

    var points = [];
    if (current == null) {
      points.push('当前窗口内有 <b>2 次及以上 DNF</b>，按 WCA 规则本次 ' + label + ' 记为 DNF，建议先复盘这些对局。');
    } else if (bestAo != null) {
      var gap = current - bestAo;
      points.push(gap <= 0
        ? '当前 ' + label + ' 就是你的历史最佳 ' + label + '。'
        : '比历史最佳 ' + label + '（' + fmtTime(bestAo) + '）慢 <b>' + fmtTime(gap) + ' 秒</b>。');
    }
    if (std != null && meanAll) {
      var cv = (std / meanAll) * 100;
      var level = cv < 6 ? '非常稳定' : cv < 12 ? '比较稳定' : '波动较大';
      points.push('窗口内标准差 <b>' + fmtTime(std) + ' 秒</b>，最好与最差相差 ' + fmtTime(spread) + ' 秒，整体' + level + '。');
    }
    if (current != null && prev != null) {
      var diff = current - prev;
      points.push('与上一组 ' + n + ' 次相比' + (diff <= 0 ? '快了' : '慢了') + ' <b>' + fmtTime(Math.abs(diff)) + ' 秒</b>。');
    }
    if (dnfCount) {
      points.push('窗口内有 ' + dnfCount + ' 次 DNF，已按 WCA 规则处理。');
    }
    if (maxI >= 0 && win[maxI].seq) {
      points.push('最慢一次是第 ' + win[maxI].seq + ' 次（' + fmtTime(win[maxI].ms) + '），可在「第几次」中单独复盘。');
    }

    el.solveTitle.textContent = '当前 ' + label + ' · 分析';
    el.solveMeta.textContent = '最近 ' + n + ' 次（第 ' + firstSeq + '–' + lastSeq + ' 次）';

    var html = '';
    html += '<div class="solve-hero">' +
      '<div><div class="solve-time">' + (current != null ? esc(fmtTime(current)) + '<span class="unit">秒</span>' : 'DNF') + '</div>' +
      '<div class="solve-hero-sub">' + (current != null ? '按 WCA 规则去掉最快与最慢各一次后的平均' : '窗口内 DNF 过多，平均记为 DNF') + '</div></div>' +
      '<div class="solve-rank">历史最佳 ' + label + '<strong>' + (bestAo != null ? fmtTime(bestAo) : '—') + '</strong>' +
      (current == null ? '当前为 DNF' : (bestAo != null && current - bestAo > 0 ? '当前慢 ' + fmtTime(current - bestAo) + 's' : '当前即为最佳')) + '</div>' +
      '</div>';

    html += '<div class="solve-kpis">' +
      solveKpi('窗口最好单次', bestSingle != null ? fmtTime(bestSingle) + 's' : '—', 'good') +
      solveKpi('窗口最差单次', dnfCount === 1 ? 'DNF' : (worstSingle != null ? fmtTime(worstSingle) + 's' : '—'), 'bad') +
      solveKpi('最好最差差距', spread != null ? fmtTime(spread) + 's' : '—', '') +
      solveKpi('较上一组', current != null && prev != null ? (current - prev <= 0 ? '快 ' : '慢 ') + fmtTime(Math.abs(current - prev)) + 's' : '—',
        current != null && prev != null ? (current - prev <= 0 ? 'good' : 'bad') : '') +
      '</div>';

    if (points.length) {
      html += solveSection('分析结论', '<ul class="ao-points">' +
        points.map(function (p) { return '<li>' + p + '</li>'; }).join('') + '</ul>');
    }

    var rows = win.map(function (s, i) {
      var tag = trimmed[i] || '';
      return '<tr>' +
        '<td class="num">' + s.seq + '</td>' +
        '<td class="time">' + (s.dnf || s.ms == null ? 'DNF' : fmtTime(s.ms)) + '</td>' +
        '<td>' + (tag ? '<span class="ao-tag">' + esc(tag) + '</span>' : '计入') + '</td>' +
        '<td class="num">' + (s.date ? fmtDate(s.date) : '—') + '</td>' +
        '</tr>';
    }).join('');
    html += solveSection('逐次明细',
      '<div class="table-wrap ao-table-wrap"><table class="data-table">' +
      '<thead><tr><th>#</th><th>用时</th><th>是否计入</th><th>日期</th></tr></thead>' +
      '<tbody>' + rows + '</tbody></table></div>');

    el.solveBody.innerHTML = html;
    el.solveModal.hidden = false;
    document.body.style.overflow = 'hidden';
  }

  /* ---------------- 单次分析 ---------------- */

  function populateSolveSelect() {
    var solves = state.solves;
    var html = '<option value="all">全部成绩</option>';
    for (var i = solves.length - 1; i >= 0; i--) {
      var s = solves[i];
      var label = '第 ' + s.seq + ' 次 · ' + (s.dnf ? 'DNF' : fmtTime(s.ms));
      if (s.date) label += ' · ' + pad2(s.date.getMonth() + 1) + '-' + pad2(s.date.getDate());
      html += '<option value="' + s.seq + '">' + esc(label) + '</option>';
    }
    el.solveSelect.innerHTML = html;

    var exists = state.solvePick === 'all';
    for (var j = 0; j < solves.length && !exists; j++) {
      if (String(solves[j].seq) === String(state.solvePick)) exists = true;
    }
    if (!exists) state.solvePick = 'all';
    el.solveSelect.value = state.solvePick;
  }

  function findSolve(seq) {
    for (var i = 0; i < state.solves.length; i++) {
      if (state.solves[i].seq === seq) return state.solves[i];
    }
    return null;
  }

  function closeSolveModal() {
    el.solveModal.hidden = true;
    document.body.style.overflow = '';
    if (state.solvePick !== 'all') {
      state.solvePick = 'all';
      el.solveSelect.value = 'all';
    }
  }

  function pauseAdvice(stage) {
    if (!stage) return '';
    if (stage.key === 'cross') return '建议加强十字规划，减少起手犹豫。';
    if (stage.key.indexOf('f2l') === 0) return '建议练习该阶段的提前观察与配对衔接。';
    if (stage.key === 'oll') return '建议熟练 OLL 的识别与公式衔接。';
    if (stage.key === 'pll') return '建议熟练 PLL 的识别与公式衔接。';
    return '';
  }

  function openSolveAnalysis(seq) {
    var solve = findSolve(seq);
    if (!solve) {
      closeSolveModal();
      return;
    }

    var d = CSTAnalysis.analyzeSingleSolve(solve, state.solves);
    var assessment = CSTAnalysis.assessSolve(solve, d, state.analysis);

    el.solveTitle.textContent = '第 ' + solve.seq + ' 次 · 单次分析';
    el.solveMeta.textContent = fmtDateTime(solve.date) + (solve.plus2 ? ' · +2' : '') +
      (solve.penalty ? ' · ' + solve.penalty : '');

    var deltaClass = d.delta == null ? '' : (d.delta <= 0 ? 'good' : 'bad');
    var html = '';

    html += '<div class="solve-hero">' +
      '<div>' +
      '<div class="solve-time' + (solve.dnf ? ' is-dnf' : '') + '">' + esc(solve.dnf ? 'DNF' : fmtTime(solve.ms)) +
      (solve.dnf ? '' : '<span class="unit">秒</span>') + '</div>' +
      '<div class="solve-hero-sub">' + esc(fmtDateTime(solve.date)) + ' · ' + esc(currentSessionLabel()) + '</div>' +
      '</div>' +
      '<div class="solve-rank">分组排名<strong>' + (d.rank != null ? d.rank + ' / ' + d.total : '—') + '</strong>' +
      (d.percentile != null ? '快于 ' + d.percentile.toFixed(0) + '% 的成绩' : '') + '</div>' +
      '</div>';

    html += '<div class="solve-kpis">' +
      solveKpi('与平均成绩', d.delta != null ? fmtDelta(d.delta) : '—', deltaClass) +
      solveKpi('手速', solve.tps != null ? solve.tps.toFixed(2) + ' TPS' : '—', '') +
      solveKpi('步数', solve.moveCount != null ? solve.moveCount + ' 步' : '—', '') +
      solveKpi('起手停顿', d.firstDelay != null ? (d.firstDelay / 1000).toFixed(2) + 's' : '—', '') +
      '</div>';

    html += '<div class="solve-insights">' +
      '<div class="solve-insight good"><h4>优点</h4><ul>' +
      assessment.strengths.map(function (item) {
        return '<li><span class="area-tag">' + esc(item.area) + '</span>' + item.text + '</li>';
      }).join('') +
      '</ul></div>' +
      '<div class="solve-insight warn"><h4>瓶颈</h4><ul>' +
      assessment.bottlenecks.map(function (item) {
        return '<li><span class="area-tag">' + esc(item.area) + '</span>' + item.text + '</li>';
      }).join('') +
      '</ul></div>' +
      '</div>';

    if (solve.scramble) {
      html += solveSection('打乱', '<div class="solve-scramble">' + esc(solve.scramble) + '</div>');
    }

    if (solve.hasRecon && solve.moves && solve.moves.length) {
      var pauseAt = {};
      for (var q = 0; q < d.pauses.length; q++) pauseAt[d.pauses[q].pos] = true;

      var chips = '';
      for (var m = 0; m < solve.moves.length; m++) {
        var isPause = pauseAt[m + 1];
        chips += '<span class="solve-mv' + (isPause ? ' is-pause' : '') + '">' +
          esc(solve.moves[m].move) + (isPause ? '<em>⏸</em>' : '') + '</span>';
      }
      html += solveSection('还原步骤', '<div class="solve-moves">' + chips + '</div>');
    }

    if (d.hasTimedMoves) {
      var pauseAnalysis = '';
      if (d.pauseCount) {
        var parts = [];
        if (solve.ms) {
          parts.push('停顿损失占本局用时 <b>' + ((d.pauseTime / solve.ms) * 100).toFixed(0) + '%</b>');
        }
        parts.push('平均每次 <b>' + fmtDuration(d.pauseTime / d.pauseCount) + '</b>');
        if (d.longest) {
          parts.push('最长 <b>' + fmtDuration(d.longest.gap) + '</b>（第 ' + d.longest.prevPos + ' → ' + d.longest.pos + ' 步）');
        }
        pauseAnalysis = '共 <b>' + d.pauseCount + ' 次</b>明显停顿，' + parts.join('；') + '。';
        if (d.topStage) {
          pauseAnalysis += '停顿主要集中在 <b>' + d.topStage.name + '</b>。';
        }
        var aggPause = state.analysis && state.analysis.pauses;
        if (aggPause && aggPause.count >= 3 && aggPause.avgPauses != null) {
          if (d.pauseCount > aggPause.avgPauses * 1.2) {
            pauseAnalysis += '比分组平均（' + aggPause.avgPauses.toFixed(1) + ' 次/局）偏多。';
          } else if (d.pauseCount < aggPause.avgPauses * 0.8) {
            pauseAnalysis += '比分组平均（' + aggPause.avgPauses.toFixed(1) + ' 次/局）更少。';
          } else {
            pauseAnalysis += '与分组平均（' + aggPause.avgPauses.toFixed(1) + ' 次/局）接近。';
          }
        }
        pauseAnalysis += pauseAdvice(d.topStage);
      } else {
        pauseAnalysis = '没有检测到明显停顿，节奏连贯。';
      }

      var list = '';
      if (d.pauses.length) {
        list = '<ul class="solve-pauses">' + d.pauses.map(function (p) {
          return '<li><span>第 ' + p.prevPos + ' → ' + p.pos + ' 步 · ' + esc(p.stage) + '</span><b>+' +
            (p.gap / 1000).toFixed(2) + 's</b></li>';
        }).join('') + '</ul>';
      }
      var stagePauses = d.stageStats.filter(function (st) { return st.count > 0; });
      var simpleBody = stagePauses.length
        ? '<ul class="solve-pauses solve-stage-summary">' + stagePauses.map(function (st) {
          return '<li><span>' + esc(st.name) + '</span><b>' + st.count + ' 次 · ' + fmtDuration(st.time) + '</b></li>';
        }).join('') + '</ul>'
        : '<p class="solve-note">没有检测到明显停顿，节奏很连贯。</p>';
      var pauseBody = state.pauseDetail === 'simple'
        ? simpleBody
        : '<p class="solve-note">' + pauseAnalysis + '</p>' + list +
          '<p class="solve-note">停顿阈值 ' + (d.threshold / 1000).toFixed(2) + 's · 步均间隔 ' + (d.medianGap / 1000).toFixed(2) + 's</p>';
      html += '<div class="solve-section">' +
        '<div class="solve-sec-head"><h4>停顿分析</h4><div class="seg-toggle">' +
        '<button type="button" data-pause-mode="detail"' + (state.pauseDetail === 'detail' ? ' class="active"' : '') + '>详细</button>' +
        '<button type="button" data-pause-mode="simple"' + (state.pauseDetail === 'simple' ? ' class="active"' : '') + '>简化</button>' +
        '</div></div>' + pauseBody + '</div>';
    } else if (solve.hasRecon) {
      html += solveSection('停顿分析', '<p class="solve-note">该还原缺少完整的步骤时间戳，无法定位停顿。</p>');
    } else {
      html += solveSection('停顿分析', '<p class="solve-note">该成绩没有还原步骤数据，无法分析步数与停顿。</p>');
    }

    if (d.segments) {
      var segMax = 0;
      var segSlow = null;
      for (var sg = 0; sg < d.segments.length; sg++) {
        var item = d.segments[sg];
        if (item.tps != null) {
          if (item.tps > segMax) segMax = item.tps;
          if (!segSlow || item.tps < segSlow.tps) segSlow = item;
        }
      }
      var segRows = d.segments.map(function (item) {
        var width = segMax > 0 && item.tps != null ? (item.tps / segMax) * 100 : 0;
        var isSlow = segSlow && segSlow.key === item.key;
        return '<li' + (isSlow ? ' class="is-top"' : '') + '>' +
          '<span class="speed-seg-name">' + esc(item.name) + '</span>' +
          '<span class="stage-bar"><i style="width:' + width.toFixed(1) + '%"></i></span>' +
          '<span class="speed-seg-val">' + (item.tps != null ? item.tps.toFixed(2) : '—') + '</span>' +
          '</li>';
      }).join('');
      html += solveSection('手速分段', '<ul class="speed-seg-list">' + segRows + '</ul>' +
        '<p class="solve-note">' + (segSlow ? '最慢的是 ' + segSlow.name + '（' + segSlow.tps.toFixed(2) + ' TPS）。' : '') +
        '起手段包含起手延迟。</p>');
    }

    if (solve.splits && solve.splits.length) {
      var splitRows = solve.splits.map(function (ms, idx) {
        return '<li><span>第 ' + (idx + 1) + ' 段</span><b>' + fmtTime(ms) + 's</b></li>';
      }).join('');
      html += solveSection('分段用时', '<ul class="solve-pauses solve-splits">' + splitRows + '</ul>');
    }

    if (solve.comment) {
      html += solveSection('备注', '<p class="solve-note">' + esc(solve.comment) + '</p>');
    }

    el.solveBody.innerHTML = html;
    el.solveModal.hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function solveKpi(label, value, cls) {
    return '<div class="solve-kpi"><span>' + esc(label) + '</span><strong' +
      (cls ? ' class="' + cls + '"' : '') + '>' + esc(value) + '</strong></div>';
  }

  function showAnalysisModal(title, meta, html) {
    el.solveTitle.textContent = title;
    el.solveMeta.textContent = meta;
    el.solveBody.innerHTML = html;
    el.solveModal.hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function pointList(points) {
    return '<ul class="ao-points">' + points.map(function (p) { return '<li>' + p + '</li>'; }).join('') + '</ul>';
  }

  function noReconModal(title) {
    showAnalysisModal(title + ' · 分析', '暂无还原数据',
      solveSection('为什么没有数据？', pointList([
        '当前数据没有还原步骤（reconstruction），无法计算真实手速与步数。',
        '在 csTimer 中记录还原步骤，或使用智能魔方自动记录，再导出数据即可查看。',
        '导出方式：csTimer → 导出数据 → 导出到文件，然后在本站重新导入。'
      ])));
  }

  function openCountAnalysis() {
    var s = state.analysis.stats;
    if (!s.count) return;

    var points = [];
    points.push('有效成绩占比 <b>' + ((s.validCount / s.count) * 100).toFixed(1) + '%</b>，DNF 率 ' + s.dnfRate.toFixed(1) + '%。');
    if (s.dnfRate > 8) points.push('DNF 率偏高，建议先减少失误再追求速度。');
    else if (s.dnfRate <= 3) points.push('DNF 控制得很好。');
    if (s.activeDays) {
      points.push('共 ' + s.activeDays + ' 个练习日，平均每个练习日 <b>' + (s.count / s.activeDays).toFixed(1) + ' 次</b>。');
    }
    if (s.firstDate && s.lastDate) {
      points.push('记录跨度：' + fmtDate(s.firstDate) + ' 至 ' + fmtDate(s.lastDate) + '。');
    }

    var groups = {};
    var order = [];
    state.solves.forEach(function (solve) {
      var key = solve.session || '默认分组';
      if (!groups[key]) {
        groups[key] = { total: 0, valid: 0, dnf: 0 };
        order.push(key);
      }
      groups[key].total++;
      if (solve.dnf || solve.ms == null) groups[key].dnf++;
      else groups[key].valid++;
    });

    var html = '<div class="solve-hero"><div><div class="solve-time">' + s.count + '<span class="unit">次</span></div>' +
      '<div class="solve-hero-sub">当前筛选范围内的全部成绩</div></div>' +
      '<div class="solve-rank">有效成绩<strong>' + s.validCount + '</strong>DNF ' + s.dnfCount + ' 次</div></div>';
    html += '<div class="solve-kpis">' +
      solveKpi('有效成绩', s.validCount + ' 次', 'good') +
      solveKpi('DNF', s.dnfCount + ' 次', s.dnfCount ? 'bad' : '') +
      solveKpi('+2 罚时', s.plus2Count + ' 次', '') +
      solveKpi('练习天数', (s.activeDays || '—') + (s.activeDays ? ' 天' : ''), '') +
      '</div>';
    html += solveSection('分析结论', pointList(points));

    var rows = order.map(function (key) {
      var g = groups[key];
      return '<tr><td>' + esc(key) + '</td><td class="num">' + g.total + '</td>' +
        '<td class="num">' + g.valid + '</td><td class="num">' + g.dnf + '</td></tr>';
    }).join('');
    html += solveSection('分组明细',
      '<div class="table-wrap ao-table-wrap"><table class="data-table">' +
      '<thead><tr><th>分组</th><th>总数</th><th>有效</th><th>DNF</th></tr></thead>' +
      '<tbody>' + rows + '</tbody></table></div>');

    showAnalysisModal('成绩总数 · 分析', s.count + ' 次成绩', html);
  }

  function openSpeedAnalysis() {
    var a = state.analysis;
    var speed = a.speed;
    var recon = state.solves.filter(function (s) { return s.tps != null; });
    if (!recon.length) {
      noReconModal('平均手速');
      return;
    }

    var fastest = recon.reduce(function (x, y) { return y.tps > x.tps ? y : x; });
    var points = [];
    points.push('共 <b>' + recon.length + ' 次</b>带还原数据，占有效成绩 ' +
      ((recon.length / Math.max(1, a.stats.validCount)) * 100).toFixed(1) + '%。');
    points.push('最快手速出现在第 ' + fastest.seq + ' 次：<b>' + fastest.tps.toFixed(2) + ' TPS</b>（用时 ' + fmtTime(fastest.ms) + '）。');

    var recent = recon.slice(-20);
    var before = recon.slice(-40, -20);
    if (recent.length >= 5 && before.length >= 5) {
      var rAvg = CSTAnalysis.mean(recent.map(function (s) { return s.tps; }));
      var bAvg = CSTAnalysis.mean(before.map(function (s) { return s.tps; }));
      var diff = rAvg - bAvg;
      points.push('最近 ' + recent.length + ' 次平均 ' + rAvg.toFixed(2) + ' TPS，比之前 ' + before.length + ' 次' +
        (diff >= 0 ? '提高' : '下降') + ' <b>' + Math.abs(diff).toFixed(2) + ' TPS</b>。');
    }

    var segs = a.speedSegments;
    if (segs && segs.count >= 3) {
      var slowest = null;
      segs.segments.forEach(function (seg) {
        if (seg.tps != null && (!slowest || seg.tps < slowest.tps)) slowest = seg;
      });
      if (slowest) {
        points.push('最弱分段是 <b>' + slowest.name + '</b>（' + slowest.tps.toFixed(2) + ' TPS），优先练习这一段收益最大。');
      }
    }

    var html = '<div class="solve-hero"><div><div class="solve-time">' + speed.avgTps.toFixed(2) + '<span class="unit">TPS</span></div>' +
      '<div class="solve-hero-sub">基于 ' + recon.length + ' 次真实还原数据</div></div>' +
      '<div class="solve-rank">最快 TPS<strong>' + fastest.tps.toFixed(2) + '</strong>第 ' + fastest.seq + ' 次</div></div>';
    html += '<div class="solve-kpis">' +
      solveKpi('平均手速', speed.avgTps.toFixed(2) + ' TPS', '') +
      solveKpi('最快手速', fastest.tps.toFixed(2) + ' TPS', 'good') +
      solveKpi('平均步数', speed.avgMoves != null ? speed.avgMoves.toFixed(1) + ' 步' : '—', '') +
      solveKpi('数据覆盖', recon.length + ' 次', '') +
      '</div>';
    html += solveSection('分析结论', pointList(points));

    var top5 = recon.slice().sort(function (x, y) { return y.tps - x.tps; }).slice(0, 5);
    var rows = top5.map(function (s) {
      return '<tr><td class="num">' + s.seq + '</td><td class="time">' + s.tps.toFixed(2) + '</td>' +
        '<td class="time">' + fmtTime(s.ms) + '</td><td class="num">' + (s.moveCount || '—') + '</td></tr>';
    }).join('');
    html += solveSection('手速最快的 5 次',
      '<div class="table-wrap"><table class="data-table">' +
      '<thead><tr><th>#</th><th>TPS</th><th>用时</th><th>步数</th></tr></thead>' +
      '<tbody>' + rows + '</tbody></table></div>');

    showAnalysisModal('平均手速 · 分析', recon.length + ' 次还原数据', html);
  }

  function openMovesAnalysis() {
    var a = state.analysis;
    var speed = a.speed;
    var list = state.solves.filter(function (s) { return s.moveCount != null && !s.dnf && s.ms != null; });
    if (!list.length) {
      noReconModal('平均步数');
      return;
    }

    var minSolve = list.reduce(function (x, y) { return y.moveCount < x.moveCount ? y : x; });
    var maxSolve = list.reduce(function (x, y) { return y.moveCount > x.moveCount ? y : x; });
    var avg = speed.avgMoves != null ? speed.avgMoves : CSTAnalysis.mean(list.map(function (s) { return s.moveCount; }));

    var points = [];
    points.push('最少步数是第 ' + minSolve.seq + ' 次的 <b>' + minSolve.moveCount + ' 步</b>（用时 ' + fmtTime(minSolve.ms) + '）。');
    points.push('最多步数是第 ' + maxSolve.seq + ' 次的 ' + maxSolve.moveCount + ' 步（用时 ' + fmtTime(maxSolve.ms) + '）。');
    if (avg <= 55) points.push('步数控制优秀，可继续保持。');
    else if (avg <= 60) points.push('步数控制良好，可继续优化 F2L 的解法选择。');
    else points.push('步数偏多，建议优化十字与 F2L 的解法选择，减少无效转动。');

    var low = list.filter(function (s) { return s.moveCount <= avg; });
    var high = list.filter(function (s) { return s.moveCount > avg; });
    if (low.length >= 3 && high.length >= 3) {
      var lowMean = CSTAnalysis.mean(low.map(function (s) { return s.ms; }));
      var highMean = CSTAnalysis.mean(high.map(function (s) { return s.ms; }));
      var diff = highMean - lowMean;
      if (Math.abs(diff) >= 100) {
        points.push('步数低于平均的局平均用时 ' + fmtTime(lowMean) + '，比高步数组' + (diff >= 0 ? '快' : '慢') +
          ' <b>' + fmtTime(Math.abs(diff)) + ' 秒</b>。');
      }
    }

    var buckets = [
      { label: '≤ 50 步', min: 0, max: 50, count: 0 },
      { label: '51–55 步', min: 51, max: 55, count: 0 },
      { label: '56–60 步', min: 56, max: 60, count: 0 },
      { label: '61–65 步', min: 61, max: 65, count: 0 },
      { label: '> 65 步', min: 66, max: Infinity, count: 0 }
    ];
    list.forEach(function (s) {
      for (var i = 0; i < buckets.length; i++) {
        if (s.moveCount >= buckets[i].min && s.moveCount <= buckets[i].max) {
          buckets[i].count++;
          break;
        }
      }
    });

    var html = '<div class="solve-hero"><div><div class="solve-time">' + avg.toFixed(1) + '<span class="unit">步</span></div>' +
      '<div class="solve-hero-sub">基于 ' + list.length + ' 次真实还原数据</div></div>' +
      '<div class="solve-rank">最少步数<strong>' + minSolve.moveCount + '</strong>第 ' + minSolve.seq + ' 次</div></div>';
    html += '<div class="solve-kpis">' +
      solveKpi('平均步数', avg.toFixed(1) + ' 步', '') +
      solveKpi('最少步数', minSolve.moveCount + ' 步', 'good') +
      solveKpi('最多步数', maxSolve.moveCount + ' 步', 'bad') +
      solveKpi('数据覆盖', list.length + ' 次', '') +
      '</div>';
    html += solveSection('分析结论', pointList(points));

    var rows = buckets.map(function (b) {
      return '<tr><td>' + b.label + '</td><td class="num">' + b.count + '</td>' +
        '<td class="num">' + ((b.count / list.length) * 100).toFixed(1) + '%</td></tr>';
    }).join('');
    html += solveSection('步数分布',
      '<div class="table-wrap"><table class="data-table">' +
      '<thead><tr><th>区间</th><th>次数</th><th>占比</th></tr></thead>' +
      '<tbody>' + rows + '</tbody></table></div>');

    showAnalysisModal('平均步数 · 分析', list.length + ' 次还原数据', html);
  }

  function solveSection(title, body) {
    return '<div class="solve-section"><h4>' + esc(title) + '</h4>' + body + '</div>';
  }

  /* ---------------- Tabs ---------------- */

  function setTab(tab) {
    state.tab = tab;
    var buttons = el.tabs.querySelectorAll('.tab');
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].classList.toggle('active', buttons[i].getAttribute('data-tab') === tab);
    }
    var panels = document.querySelectorAll('.tab-panel');
    for (var j = 0; j < panels.length; j++) {
      panels[j].hidden = panels[j].getAttribute('data-panel') !== tab;
    }
    renderTab(tab);
  }

  function renderTab(tab) {
    if (!state.analysis) return;
    if (tab === 'overview') renderOverview();
    else if (tab === 'speed') renderSpeed();
    else if (tab === 'pause') renderPause();
    else if (tab === 'improve') renderImprove();
    else if (tab === 'records') renderRecords();
  }

  /* ---------------- 通用图表工具 ---------------- */

  function tooltipRows(title, rows) {
    var html = title ? '<div class="tt-title">' + title + '</div>' : '';
    for (var i = 0; i < rows.length; i++) {
      html += '<div class="tt-row"><i class="tt-dot" style="background:' + rows[i].color + '"></i>' +
        esc(rows[i].name) + '<span class="tt-val">' + rows[i].value + '</span></div>';
    }
    return html;
  }

  function hideChartTooltip() {
    var tip = $('chartTooltip');
    if (tip) tip.hidden = true;
  }

  function legendItem(color, name) {
    return '<span class="legend-item"><i class="legend-dot" style="background:' + color + '"></i>' + esc(name) + '</span>';
  }

  function validPoints(solves) {
    var out = [];
    for (var i = 0; i < solves.length; i++) {
      var s = solves[i];
      if (s.ms != null && !s.dnf) out.push({ x: s.seq, y: s.ms, meta: { solve: s } });
    }
    return out;
  }

  /* ---------------- 总览 ---------------- */

  function renderOverview() {
    var a = state.analysis;
    var s = a.stats;

    el.trendLegend.innerHTML =
      legendItem('#1e40af', '单次成绩') +
      legendItem('#0e7490', 'Ao12') +
      legendItem('#e11d48', '异常卡顿');

    var ao12Data = a.ao12Series.map(function (v, i) {
      return v == null ? null : { x: i + 1, y: v };
    });
    var outlierData = a.outliers.list.map(function (o) {
      return { x: o.seq, y: o.ms, meta: { solve: o.solve, outlier: o } };
    });

    ChartKit.draw(el.chartTrend, {
      emptyText: '当前筛选下没有成绩',
      series: [
        { type: 'scatter', name: '单次成绩', color: 'rgba(30,64,175,0.78)', radius: 2, data: validPoints(state.solves) },
        { type: 'line', name: 'Ao12', color: '#0e7490', width: 2.2, data: ao12Data },
        { type: 'scatter', name: '异常卡顿', color: '#e11d48', radius: 3.2, data: outlierData }
      ],
      y: { format: 'time' },
      x: { type: 'number' },
      tooltip: function (hit) {
        var solve = hit.meta && hit.meta.solve;
        if (!solve) {
          return tooltipRows('第 ' + Math.round(hit.x) + ' 次', [
            { color: hit.series.color, name: 'Ao12', value: fmtTime(hit.y) }
          ]);
        }
        var title = '第 ' + solve.seq + ' 次 · ' + (solve.date ? fmtDateTime(solve.date) : '无日期');
        var rows = [{
          color: hit.series.color,
          name: solve.dnf ? 'DNF' : '单次',
          value: solve.dnf ? 'DNF' : fmtTime(solve.ms)
        }];
        var ao = a.ao12Series[solve.seq - 1];
        if (ao != null) rows.push({ color: '#0e7490', name: 'Ao12', value: fmtTime(ao) });
        if (hit.meta && hit.meta.outlier) {
          rows.push({ color: '#b45309', name: '相对中位数', value: '+' + fmtTime(hit.meta.outlier.loss) });
        }
        if (solve.scramble) {
          title += '<br><span style="color:#64748b">' + esc(solve.scramble.slice(0, 42)) + (solve.scramble.length > 42 ? '…' : '') + '</span>';
        }
        return tooltipRows(title, rows);
      }
    });

    renderHistogram();

    var rows = [
      ['有效成绩', s.validCount + ' / ' + s.count],
      ['最好 / 最差', (s.best != null ? fmtTime(s.best) : '—') + ' / ' + (s.worst != null ? fmtTime(s.worst) : '—')],
      ['平均 / 中位数', (s.mean != null ? fmtTime(s.mean) : '—') + ' / ' + (s.median != null ? fmtTime(s.median) : '—')],
      ['标准差 / 变异系数', (s.std != null ? fmtTime(s.std) : '—') + ' / ' + fmtPct(s.cv)],
      ['最快 10% 平均', s.fastest10 != null ? fmtTime(s.fastest10) : '—'],
      ['最佳 Ao5 / Ao12', (s.bestAo5 != null ? fmtTime(s.bestAo5) : '—') + ' / ' + (s.bestAo12 != null ? fmtTime(s.bestAo12) : '—')],
      ['最佳 Ao50 / Ao100', (s.bestAo50 != null ? fmtTime(s.bestAo50) : '—') + ' / ' + (s.bestAo100 != null ? fmtTime(s.bestAo100) : '—')],
      ['DNF / +2', s.dnfCount + ' 次 / ' + s.plus2Count + ' 次'],
      ['练习跨度', (s.spanDays ? Math.round(s.spanDays) + ' 天' : '—') + (s.activeDays ? ' · ' + s.activeDays + ' 个练习日' : '')]
    ];
    setStatList(el.overviewStats, rows);

    el.insightList.innerHTML = renderInsightItems(a.insights);
  }

  function renderHistogram() {
    var a = state.analysis;
    var times = [];
    for (var i = 0; i < state.solves.length; i++) {
      if (state.solves[i].ms != null && !state.solves[i].dnf) times.push(state.solves[i].ms);
    }
    if (times.length < 3) {
      ChartKit.draw(el.chartHist, { series: [], emptyText: '需要至少 3 次有效成绩' });
      return;
    }
    var min = Math.min.apply(null, times);
    var max = Math.max.apply(null, times);
    var bins = Math.max(8, Math.min(26, Math.round(Math.sqrt(times.length))));
    var span = Math.max(1, max - min);
    var binW = span / bins;
    var counts = new Array(bins).fill(0);
    for (var t = 0; t < times.length; t++) {
      var idx = Math.min(bins - 1, Math.floor((times[t] - min) / binW));
      counts[idx]++;
    }
    var data = [];
    for (var b = 0; b < bins; b++) {
      if (!counts[b]) continue;
      var from = min + b * binW;
      var to = from + binW;
      var fast = b < Math.max(1, Math.round(bins * 0.25));
      data.push({
        x: (from + to) / 2,
        y: counts[b],
        meta: {
          from: from,
          to: to,
          count: counts[b],
          color: fast ? 'rgba(8,145,178,0.75)' : 'rgba(37,99,235,0.5)'
        }
      });
    }
    ChartKit.draw(el.chartHist, {
      emptyText: '暂无数据',
      series: [{ type: 'bar', name: '次数', color: 'rgba(37,99,235,0.5)', data: data }],
      y: { format: 'count', min: 0 },
      x: { type: 'number', format: function (v) { return fmtTime(v); } },
      tooltip: function (hit) {
        var m = hit.meta || {};
        return tooltipRows(fmtTime(m.from) + ' – ' + fmtTime(m.to), [
          { color: m.color || '#2563eb', name: '次数', value: m.count + ' 次' }
        ]);
      }
    });
  }

  function renderInsightItems(list) {
    var icons = { good: '✓', warn: '!', info: 'i' };
    return list.map(function (it) {
      return '<li class="' + it.tone + '"><span class="i-icon">' + (icons[it.tone] || 'i') + '</span>' +
        '<span>' + it.text + '</span></li>';
    }).join('');
  }

  function setStatList(container, rows) {
    container.innerHTML = rows.map(function (r) {
      return '<dt>' + esc(r[0]) + '</dt><dd>' + (r[1] == null ? '—' : r[1]) + '</dd>';
    }).join('');
  }

  /* ---------------- 手速 ---------------- */

  function renderSpeed() {
    var a = state.analysis;
    var speed = a.speed;
    var s = a.stats;
    var recon = speed.mode === 'recon';

    el.tpsTitle.textContent = '单次手速（TPS）';
    el.tpsSub.textContent = '每秒转动步数，来自还原步骤时间戳 · 曲线为 12 次滚动均值';
    el.tpsBadge.textContent = recon ? '真实数据 · ' + speed.reconCount + ' 次' : '需要还原步骤数据';
    el.speedEmpty.hidden = recon;

    var tpsData = [];
    var avgLine = [];
    if (recon) {
      for (var i = 0; i < state.solves.length; i++) {
        var solve = state.solves[i];
        if (solve.hasRecon && solve.tps != null) {
          tpsData.push({ x: solve.seq, y: solve.tps, meta: { solve: solve } });
        }
      }
      var roll = rollingMetric(speed.tpsSeries, 12);
      avgLine = roll.map(function (v, idx) {
        return v == null ? null : { x: idx + 1, y: v };
      });
    }

    ChartKit.draw(el.chartTps, {
      emptyText: '暂无成绩',
      series: [
        { type: 'scatter', name: '单次 TPS', color: 'rgba(8,145,178,0.5)', radius: 2.1, data: tpsData },
        { type: 'line', name: 'TPS 滚动均值', color: '#7c3aed', width: 1.8, data: avgLine }
      ],
      y: { format: 'tps' },
      x: { type: 'number' },
      tooltip: function (hit) {
        var solve = hit.meta && hit.meta.solve;
        if (!solve) {
          return tooltipRows('第 ' + Math.round(hit.x) + ' 次', [
            { color: '#7c3aed', name: 'TPS', value: hit.y.toFixed(2) }
          ]);
        }
        var rows = [];
        if (solve.ms != null && !solve.dnf) rows.push({ color: '#e8eef8', name: '用时', value: fmtTime(solve.ms) });
        if (solve.moveCount) rows.push({ color: '#7c3aed', name: '步数', value: solve.moveCount + ' 步' });
        rows.push({
          color: hit.series.color,
          name: 'TPS',
          value: hit.y.toFixed(2)
        });
        var title = '第 ' + solve.seq + ' 次' + (solve.date ? ' · ' + fmtDate(solve.date) : '');
        return tooltipRows(title, rows);
      }
    });

    el.tpsNote.hidden = !recon;
    if (recon) {
      var ratio = speed.reconRatio;
      el.tpsNote.textContent = '共 ' + speed.reconCount + ' 次成绩带有还原步骤（占 ' + fmtPct(ratio, 0) +
        '）。TPS = 复原步数 ÷ 用时，已包含起手与停顿时间。' +
        (ratio < 40 ? '建议在 csTimer 中补充更多还原数据，趋势会更可靠。' : '');
    }

    var rows = [
      ['平均 TPS', speed.avgTps != null ? speed.avgTps.toFixed(2) : '—'],
      ['最快 TPS', speed.bestTps != null ? speed.bestTps.toFixed(2) : '—'],
      ['平均步数', speed.avgMoves != null ? Math.round(speed.avgMoves) + ' 步' : '—'],
      ['最佳单次', s.best != null ? fmtTime(s.best) : '—'],
      ['最佳 Ao5', s.bestAo5 != null ? fmtTime(s.bestAo5) : '—'],
      ['最佳 Ao12', s.bestAo12 != null ? fmtTime(s.bestAo12) : '—'],
      ['最快 10% 平均', s.fastest10 != null ? fmtTime(s.fastest10) : '—'],
      ['稳定性 CV', fmtPct(s.cv)]
    ];
    setStatList(el.speedStats, rows);

    renderMovesHistogram();
    renderSpeedSegments();
    renderPhase();
  }

  function rollingMetric(values, n) {
    var out = new Array(values.length).fill(null);
    for (var i = 0; i < values.length; i++) {
      var start = Math.max(0, i - n + 1);
      var window = [];
      for (var j = start; j <= i; j++) {
        if (values[j] != null) window.push(values[j]);
      }
      if (window.length >= Math.max(5, Math.floor(n / 2))) {
        out[i] = window.reduce(function (a, b) { return a + b; }, 0) / window.length;
      }
    }
    return out;
  }

  function renderMovesHistogram() {
    var a = state.analysis;
    var reconSolves = state.solves.filter(function (s) { return s.hasRecon && s.moveCount; });
    if (reconSolves.length < 3) {
      ChartKit.draw(el.chartMoves, { series: [], emptyText: '暂无还原步骤数据' });
      return;
    }
    var counts = {};
    reconSolves.forEach(function (s) {
      var bucket = Math.round(s.moveCount / 5) * 5;
      counts[bucket] = (counts[bucket] || 0) + 1;
    });
    var keys = Object.keys(counts).map(Number).sort(function (a, b) { return a - b; });
    var data = keys.map(function (k, idx) {
      return {
        x: idx,
        y: counts[k],
        meta: { label: k + ' 步', count: counts[k], color: 'rgba(124,58,237,0.45)' }
      };
    });
    ChartKit.draw(el.chartMoves, {
      series: [{ type: 'bar', name: '次数', color: 'rgba(124,58,237,0.45)', data: data }],
      x: { type: 'category', labels: keys.map(function (k) { return k + ' 步'; }) },
      y: { format: 'count', min: 0 },
      tooltip: function (hit) {
        return tooltipRows(hit.meta.label, [
          { color: '#7c3aed', name: '成绩数', value: hit.meta.count + ' 次' }
        ]);
      }
    });
  }

  function renderPhase() {
    var phases = state.analysis.phases;
    if (!phases.hasSplits) {
      el.phaseCard.hidden = true;
      return;
    }
    el.phaseCard.hidden = false;
    var labels = phases.phases.map(function (p) { return p.name; });
    var data = phases.phases.map(function (p, i) {
      var isSlowest = phases.slowestPhase && p.index === phases.slowestPhase.index;
      return {
        x: i,
        y: p.mean,
        meta: { phase: p, color: isSlowest ? 'rgba(180,83,9,0.5)' : 'rgba(8,145,178,0.5)' }
      };
    });
    ChartKit.draw(el.chartPhase, {
      series: [{ type: 'bar', name: '平均用时', color: 'rgba(8,145,178,0.5)', data: data }],
      x: { type: 'category', labels: labels },
      y: { format: 'time', min: 0 },
      tooltip: function (hit) {
        var p = hit.meta.phase;
        return tooltipRows(esc(p.name) + ' · 占 ' + p.share.toFixed(1) + '%', [
          { color: '#0891b2', name: '平均用时', value: fmtTime(p.mean) },
          { color: '#7c3aed', name: '最快 / 最慢', value: fmtTime(p.min) + ' / ' + fmtTime(p.max) }
        ]);
      }
    });
    el.phaseNote.textContent = '基于 ' + phases.samples + ' 次带分段记录的成绩，共 ' + phases.phaseCount +
      ' 个阶段。最耗时的是 ' + phases.slowestPhase.name + '（占 ' + phases.slowestPhase.share.toFixed(1) + '%）。';
  }

  /* ---------------- 停顿 ---------------- */

  function renderPause() {
    var a = state.analysis;
    var pauses = a.pauses;

    var gapData = pauses.profile.map(function (p) {
      var over = pauses.avgMedianGap != null && p.avgGap > pauses.avgMedianGap * 2.2;
      return {
        x: p.pos,
        y: p.avgGap,
        meta: { pos: p.pos, count: p.count, gap: p.avgGap, color: over ? 'rgba(225,29,72,0.55)' : 'rgba(8,145,178,0.45)' }
      };
    });

    el.gapSub.textContent = pauses.count
      ? '基于 ' + pauses.count + ' 次带还原数据的对局，平均每步间隔随步骤位置的变化'
      : '暂无可用的还原步骤时间戳';

    ChartKit.draw(el.chartGap, {
      emptyText: '暂无还原步骤时间戳',
      series: [{ type: 'bar', name: '平均间隔', color: 'rgba(8,145,178,0.45)', data: gapData }],
      x: { type: 'number', format: function (v) { return '第' + Math.round(v) + '步'; } },
      y: { format: 'time', min: 0, threshold: pauses.avgThreshold || null },
      tooltip: function (hit) {
        var m = hit.meta;
        return tooltipRows('第 ' + m.pos + ' 步之后', [
          { color: m.color || '#0891b2', name: '平均间隔', value: fmtTime(m.gap) },
          { color: '#64748b', name: '样本数', value: m.count + ' 次' }
        ]);
      }
    });

    el.gapBadge.textContent = pauses.count
      ? '平均 ' + (pauses.avgPauses != null ? pauses.avgPauses.toFixed(1) : '—') + ' 次停顿/局'
      : '无数据';

    el.gapNote.hidden = !pauses.count;
    if (pauses.count) {
      el.gapNote.textContent = '判定方式：单步间隔超过该局中位间隔的 2.5 倍且大于 0.32 秒，视为一次明显停顿；红色柱为高频停顿位置。';
    }

    // 停顿阶段分布
    if (pauses.count && pauses.stageStats.length) {
      el.stageList.innerHTML = pauses.stageStats.map(function (st) {
        var isTop = pauses.topStage && pauses.topStage.key === st.key && st.time > 0;
        return '<li' + (isTop ? ' class="is-top"' : '') + '>' +
          '<span class="stage-name">' + esc(st.name) + '</span>' +
          '<span class="stage-bar"><i style="width:' + st.share.toFixed(1) + '%"></i></span>' +
          '<span class="stage-val">' + st.share.toFixed(0) + '%</span>' +
          '</li>';
      }).join('');
      el.stageNote.hidden = false;
      el.stageNote.textContent = '占比最高：' + pauses.topStage.name + '（' + fmtDuration(pauses.topStage.time) +
        '，占 ' + pauses.topStage.share.toFixed(0) + '%）。阶段按 CFOP 常规步数比例推断。';
    } else {
      el.stageList.innerHTML = '<li class="stage-empty">暂无还原步骤时间戳</li>';
      el.stageNote.hidden = true;
    }

    var rows = [];
    if (pauses.count) {
      rows = [
        ['平均停顿次数', pauses.avgPauses != null ? pauses.avgPauses.toFixed(1) + ' 次/局' : '—'],
        ['停顿时长占比', fmtPct(pauses.pauseRatio)],
        ['平均停顿耗时', pauses.avgPauseTime != null ? fmtTime(pauses.avgPauseTime) + 's/局' : '—'],
        ['平均起手延迟', pauses.avgFirstDelay != null ? fmtTime(pauses.avgFirstDelay) + 's' : '—'],
        ['平均单步间隔', pauses.avgMedianGap != null ? fmtTime(pauses.avgMedianGap) + 's' : '—'],
        ['最长停顿', pauses.longest ? fmtTime(pauses.longest.longest) + '（第 ' + pauses.longest.seq + ' 次）' : '—']
      ];
    } else {
      rows = [
        ['平均停顿次数', '—'],
        ['停顿时长占比', '—'],
        ['平均起手延迟', '—'],
        ['平均单步间隔', '—'],
        ['最长停顿', '—']
      ];
    }
    if (pauses.count && pauses.topStage) {
      rows.push(['停顿占比最高', pauses.topStage.name + '（' + pauses.topStage.share.toFixed(0) + '%）']);
    }
    rows.push(['异常卡顿局', a.outliers.count + ' 次（' + fmtPct(a.outliers.rate) + '）']);
    rows.push(['卡顿累计损失', fmtDuration(a.outliers.lostMs)]);
    setStatList(el.pauseStats, rows);

    el.outlierBadge.textContent = a.outliers.count + ' 次 · 损失 ' + fmtDuration(a.outliers.lostMs);
    renderOutlierChart();

    // 停顿最长的对局
    var tbody = el.pauseTable.querySelector('tbody');
    if (pauses.worst.length) {
      el.pauseEmpty.hidden = true;
      tbody.innerHTML = pauses.worst.map(function (w) {
        return '<tr>' +
          '<td class="num">' + w.seq + '</td>' +
          '<td class="time">' + fmtTime(w.solve.ms) + '</td>' +
          '<td class="num" style="color:#e11d48">' + fmtTime(w.longest) + '</td>' +
          '<td class="num">' + w.pauseCount + '</td>' +
          '<td class="num">' + (w.tps != null ? w.tps.toFixed(2) : '—') + '</td>' +
          '<td class="num">' + (w.solve.date ? fmtDate(w.solve.date) : '—') + '</td>' +
          '<td class="scramble" title="' + esc(w.solve.scramble) + '">' + esc(w.solve.scramble || '—') + '</td>' +
          '</tr>';
      }).join('');
    } else {
      tbody.innerHTML = '';
      el.pauseEmpty.hidden = false;
    }
  }

  function renderSpeedSegments() {
    var seg = state.analysis.speedSegments;
    var hasData = seg.count > 0;

    el.segmentCard.hidden = !hasData;
    if (!hasData) {
      el.segmentBadge.textContent = '无数据';
      el.segmentNote.hidden = true;
      return;
    }

    el.segmentBadge.textContent = seg.slowest
      ? seg.slowest.name + '最慢'
      : '—';

    var data = seg.segments.map(function (item, idx) {
      var isSlow = seg.slowest && seg.slowest.key === item.key;
      return {
        x: idx,
        y: item.tps == null ? 0 : item.tps,
        meta: { segment: item, isSlow: isSlow, color: isSlow ? 'rgba(180,83,9,0.55)' : 'rgba(8,145,178,0.5)' }
      };
    });

    ChartKit.draw(el.chartSegment, {
      emptyText: '暂无还原步骤时间戳',
      series: [{ type: 'bar', name: '平均 TPS', color: 'rgba(8,145,178,0.5)', data: data }],
      x: { type: 'category', labels: seg.segments.map(function (item) { return item.name; }) },
      y: { format: 'tps', min: 0 },
      tooltip: function (hit) {
        var item = hit.meta.segment;
        return tooltipRows(item.name + ' · ' + item.desc, [
          { color: hit.meta.color, name: '手速', value: item.tps != null ? item.tps.toFixed(2) + ' TPS' : '—' },
          { color: '#64748b', name: '平均步数', value: item.solves ? (item.moves / item.solves).toFixed(1) + ' 步' : '—' },
          { color: '#64748b', name: '耗时占比', value: item.share.toFixed(1) + '%' }
        ]);
      }
    });

    el.segmentNote.hidden = false;
    if (seg.slowest && seg.avgTps) {
      var gapPct = Math.max(0, (1 - seg.slowest.tps / seg.avgTps) * 100);
      el.segmentNote.textContent = '最慢的是 ' + seg.slowest.name + '（' + seg.slowest.tps.toFixed(2) + ' TPS）' +
        (gapPct >= 1 ? '，比整体平均低 ' + gapPct.toFixed(0) + '%。' : '，与整体平均基本持平。') +
        ' 分段按 CFOP 步数比例划分，起手段包含起手延迟。';
    } else {
      el.segmentNote.textContent = '分段按 CFOP 步数比例划分，起手段包含起手延迟。';
    }
  }

  function renderOutlierChart() {
    var a = state.analysis;
    var normal = validPoints(state.solves);
    var baseData = a.outliers.baselineSeries.map(function (v, i) {
      return v == null ? null : { x: i + 1, y: v };
    });
    var outData = a.outliers.list.map(function (o) {
      return { x: o.seq, y: o.ms, meta: { solve: o.solve, outlier: o } };
    });

    ChartKit.draw(el.chartOutlier, {
      emptyText: '暂无成绩',
      series: [
        { type: 'scatter', name: '单次成绩', color: 'rgba(37,99,235,0.32)', radius: 1.9, data: normal },
        { type: 'line', name: '滚动中位数', color: '#b45309', width: 1.5, dash: [4, 4], data: baseData },
        { type: 'scatter', name: '异常卡顿', color: '#e11d48', radius: 3.4, data: outData }
      ],
      y: { format: 'time' },
      x: { type: 'number' },
      tooltip: function (hit) {
        var solve = hit.meta && hit.meta.solve;
        if (!solve) {
          return tooltipRows('第 ' + Math.round(hit.x) + ' 次', [
            { color: '#b45309', name: '滚动中位数', value: fmtTime(hit.y) }
          ]);
        }
        var rows = [
          { color: '#e8eef8', name: '用时', value: fmtTime(solve.ms) }
        ];
        if (hit.meta.outlier) {
          rows.push({ color: '#b45309', name: '近期中位数', value: fmtTime(hit.meta.outlier.baseline) });
          rows.push({ color: '#e11d48', name: '超出', value: '+' + fmtTime(hit.meta.outlier.loss) });
        }
        return tooltipRows('第 ' + solve.seq + ' 次' + (solve.date ? ' · ' + fmtDateTime(solve.date) : ''), rows);
      }
    });
  }

  /* ---------------- 提升 ---------------- */

  function renderImprove() {
    var a = state.analysis;
    var imp = a.improvement;
    var s = a.stats;

    el.pbLegend.innerHTML = legendItem('#059669', '最好单次') + legendItem('#7c3aed', '最好 Ao5');

    var pbSingleData = imp.pbSingleCurve.map(function (v, i) {
      return v == null ? null : { x: i + 1, y: v };
    });
    var pbAo5Data = imp.pbAo5Curve.map(function (v, i) {
      return v == null ? null : { x: i + 1, y: v };
    });

    ChartKit.draw(el.chartPB, {
      emptyText: '暂无成绩',
      series: [
        { type: 'line', name: '最好单次', color: '#059669', width: 2, data: pbSingleData },
        { type: 'line', name: '最好 Ao5', color: '#7c3aed', width: 2, data: pbAo5Data }
      ],
      y: { format: 'time' },
      x: { type: 'number' },
      tooltip: function (hit) {
        var name = hit.series.name;
        var title = '第 ' + Math.round(hit.x) + ' 次之后';
        if (name === '最好单次') {
          var rec = null;
          for (var i = 0; i < imp.pbSingle.length; i++) {
            if (imp.pbSingle[i].seq <= hit.x) rec = imp.pbSingle[i];
          }
          if (rec && rec.date) title += ' · ' + fmtDate(rec.date);
        }
        return tooltipRows(title, [
          { color: hit.series.color, name: name, value: fmtTime(hit.y) }
        ]);
      }
    });

    var pbSingle = imp.pbSingle.length ? imp.pbSingle[imp.pbSingle.length - 1] : null;
    var pbAo5 = imp.pbAo5.length ? imp.pbAo5[imp.pbAo5.length - 1] : null;

    var rows = [
      ['最初 ' + (imp.firstCount || '—') + ' 次平均', imp.firstMean != null ? fmtTime(imp.firstMean) : '—'],
      ['最近 ' + (imp.lastCount || '—') + ' 次平均', imp.lastMean != null ? fmtTime(imp.lastMean) : '—'],
      ['变化', imp.deltaMs != null
        ? '<span style="color:' + (imp.deltaMs < 0 ? '#059669' : '#e11d48') + '">' + fmtDelta(imp.deltaMs) + '</span>' +
          (imp.deltaPct != null ? '（' + imp.deltaPct.toFixed(1) + '%）' : '')
        : '—'],
      ['每 100 次趋势', imp.slopePer100 != null ? fmtDelta(imp.slopePer100, 2) : '—'],
      ['PB 单次', pbSingle ? fmtTime(pbSingle.ms) + (pbSingle.date ? ' · ' + fmtDate(pbSingle.date) : '') : '—'],
      ['PB Ao5', pbAo5 ? fmtTime(pbAo5.ms) + (pbAo5.date ? ' · ' + fmtDate(pbAo5.date) : '') : '—'],
      ['数据跨度', s.spanDays ? Math.round(s.spanDays) + ' 天 · ' + s.activeDays + ' 个练习日' : '—']
    ];
    setStatList(el.improveStats, rows);

    // 里程碑
    var marks = [];
    imp.pbSingle.forEach(function (r) {
      marks.push({ type: 'single', seq: r.seq, ms: r.ms, date: r.date });
    });
    imp.pbAo5.forEach(function (r) {
      marks.push({ type: 'ao5', seq: r.seq, ms: r.ms, date: r.date });
    });
    marks.sort(function (a, b) { return b.seq - a.seq; });
    el.milestones.innerHTML = marks.slice(0, 12).map(function (m) {
      var typeLabel = m.type === 'single' ? '单次' : 'Ao5';
      return '<li>' +
        '<span class="m-left"><span class="m-type ' + (m.type === 'ao5' ? 'ao5' : '') + '">' + typeLabel + '</span>' +
        '<span class="m-date">第 ' + m.seq + ' 次</span></span>' +
        '<span><span class="m-val">' + fmtTime(m.ms) + '</span> <span class="m-date">' + (m.date ? fmtDate(m.date) : '') + '</span></span>' +
        '</li>';
    }).join('') || '<li><span class="m-date">还没有刷新过 PB</span></li>';

    renderChunkChart();
    el.improveInsights.innerHTML = renderInsightItems(a.improveInsights);
  }

  function renderChunkChart() {
    var imp = state.analysis.improvement;
    var weekly = imp.weekly;
    var items;
    var labels;

    if (weekly && weekly.length >= 2) {
      el.chunkTitle.textContent = '周均成绩';
      el.chunkSub.textContent = '柱状为每周平均，圆点为该周最佳';
      items = weekly;
      labels = weekly.map(function (w) { return w.label; });
    } else {
      el.chunkTitle.textContent = '分段平均';
      el.chunkSub.textContent = '按成绩顺序分段，观察阶段性状态';
      items = imp.chunks;
      labels = imp.chunks.map(function (c) { return c.label; });
    }

    if (!items.length) {
      ChartKit.draw(el.chartChunk, { series: [], emptyText: '成绩不足，无法分段' });
      return;
    }

    var meanData = items.map(function (it, i) {
      var prev = i > 0 ? items[i - 1].mean : null;
      var better = prev != null && it.mean < prev;
      return {
        x: i,
        y: it.mean,
        meta: { item: it, color: better ? 'rgba(5,150,105,0.5)' : 'rgba(37,99,235,0.5)' }
      };
    });
    var bestData = items.map(function (it, i) {
      return { x: i, y: it.best, meta: { item: it } };
    });

    ChartKit.draw(el.chartChunk, {
      series: [
        { type: 'bar', name: '平均', color: 'rgba(37,99,235,0.5)', data: meanData },
        { type: 'scatter', name: '最佳', color: '#059669', radius: 2.6, data: bestData }
      ],
      x: { type: 'category', labels: labels },
      y: { format: 'time' },
      tooltip: function (hit) {
        var it = hit.meta.item;
        var title = weekly ? fmtDate(it.start) + ' 当周' : it.label;
        return tooltipRows(title, [
          { color: hit.series.color, name: hit.series.name, value: fmtTime(hit.y) },
          { color: '#64748b', name: '成绩数', value: it.count + ' 次' }
        ]);
      }
    });
  }

  /* ---------------- 记录 ---------------- */

  function renderRecords() {
    var a = state.analysis;
    var outlierSet = new Set(a.outliers.list.map(function (o) { return o.solve; }));
    var solves = state.onlyOutlier
      ? state.solves.filter(function (s) { return outlierSet.has(s); })
      : state.solves;

    var shown = solves.slice().reverse().slice(0, state.recordLimit);

    el.recordsCount.textContent = solves.length
      ? '共 ' + solves.length + ' 条' + (state.onlyOutlier ? '（异常局）' : '') + ' · 当前显示 ' + shown.length + ' 条'
      : '当前筛选下没有成绩';

    var tbody = el.recordsTable.querySelector('tbody');
    tbody.innerHTML = shown.map(function (s) {
      var timeClass = s.dnf ? 'dnf' : s.plus2 ? 'plus2' : '';
      var timeText = s.dnf
        ? 'DNF' + (s.rawMs ? ' (' + fmtTime(s.rawMs) + ')' : '')
        : fmtTime(s.ms);
      var tags = '';
      if (s.plus2) tags += '<span class="tag plus2">+2</span>';
      if (outlierSet.has(s)) tags += '<span class="tag bad">卡顿</span>';
      return '<tr>' +
        '<td class="num">' + s.seq + '</td>' +
        '<td class="time ' + timeClass + '">' + timeText + tags + '</td>' +
        '<td class="num">' + (s.date ? fmtDateTime(s.date) : '—') + '</td>' +
        '<td>' + esc(s.sessionName || '') + '</td>' +
        '<td class="scramble" title="' + esc(s.scramble) + '">' + esc(s.scramble || '—') + '</td>' +
        '</tr>';
    }).join('');

    el.loadMore.hidden = shown.length >= solves.length;
  }

  /* ---------------- 提示 ---------------- */

  function toast(message) {
    var t = document.createElement('div');
    t.className = 'toast';
    t.textContent = message;
    document.body.appendChild(t);
    requestAnimationFrame(function () {
      t.classList.add('show');
    });
    setTimeout(function () {
      t.classList.remove('show');
      setTimeout(function () {
        if (t.parentNode) t.parentNode.removeChild(t);
      }, 320);
    }, 3600);
  }

  document.addEventListener('DOMContentLoaded', init);
})();
