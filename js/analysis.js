/* 成绩分析：速度 / 停顿 / 提升 */
(function (global) {
  'use strict';

  function clamp(v, min, max) {
    return Math.min(max, Math.max(min, v));
  }

  function mean(arr) {
    if (!arr.length) return null;
    var s = 0;
    for (var i = 0; i < arr.length; i++) s += arr[i];
    return s / arr.length;
  }

  function median(arr) {
    if (!arr.length) return null;
    var copy = arr.slice().sort(function (a, b) { return a - b; });
    var mid = copy.length >> 1;
    return copy.length % 2 ? copy[mid] : (copy[mid - 1] + copy[mid]) / 2;
  }

  function stddev(arr) {
    if (arr.length < 2) return 0;
    var m = mean(arr);
    var s = 0;
    for (var i = 0; i < arr.length; i++) {
      var d = arr[i] - m;
      s += d * d;
    }
    return Math.sqrt(s / arr.length);
  }

  function percentile(sorted, p) {
    if (!sorted.length) return null;
    if (sorted.length === 1) return sorted[0];
    var idx = (sorted.length - 1) * p;
    var lo = Math.floor(idx);
    var hi = Math.ceil(idx);
    if (lo === hi) return sorted[lo];
    return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
  }

  function linreg(points) {
    if (points.length < 2) return { slope: 0, intercept: 0, r2: 0 };
    var sx = 0, sy = 0, sxy = 0, sxx = 0, syy = 0;
    for (var i = 0; i < points.length; i++) {
      var x = points[i].x, y = points[i].y;
      sx += x; sy += y; sxy += x * y; sxx += x * x; syy += y * y;
    }
    var n = points.length;
    var denom = n * sxx - sx * sx;
    if (Math.abs(denom) < 1e-9) return { slope: 0, intercept: sy / n, r2: 0 };
    var slope = (n * sxy - sx * sy) / denom;
    var intercept = (sy - slope * sx) / n;
    var num = n * sxy - sx * sy;
    var r2den = Math.sqrt((n * sxx - sx * sx) * (n * syy - sy * sy));
    var r = r2den ? num / r2den : 0;
    return { slope: slope, intercept: intercept, r2: r * r };
  }

  /* ---------------- 平均值 ---------------- */

  // WCA 规则：去掉最好与最坏各一次；1 个 DNF 视为最坏成绩，2 个及以上 DNF 平均记为 DNF
  function averageWindow(solves, start, end) {
    var vals = [];
    var dnf = 0;
    var total = 0;
    for (var i = start; i <= end; i++) {
      total++;
      if (!solves[i] || solves[i].dnf || solves[i].ms == null) dnf++;
      else vals.push(solves[i].ms);
    }
    if (vals.length < total - 1) return null;
    vals.sort(function (a, b) { return a - b; });
    var trimmed = dnf === 1 ? vals.slice(1) : vals.slice(1, -1);
    if (!trimmed.length) return null;
    return mean(trimmed);
  }

  function rollingAverages(solves, n) {
    var out = new Array(solves.length).fill(null);
    for (var i = n - 1; i < solves.length; i++) {
      out[i] = averageWindow(solves, i - n + 1, i);
    }
    return out;
  }

  function bestAverage(solves, n) {
    var best = null;
    var index = -1;
    for (var i = n - 1; i < solves.length; i++) {
      var v = averageWindow(solves, i - n + 1, i);
      if (v != null && (best == null || v < best)) {
        best = v;
        index = i;
      }
    }
    return { value: best, index: index };
  }

  function lastAverage(solves, n) {
    if (solves.length < n) return null;
    return averageWindow(solves, solves.length - n, solves.length - 1);
  }

  /* ---------------- 总体统计 ---------------- */

  function computeStats(solves) {
    var valid = [];
    var dnfCount = 0;
    var plus2Count = 0;
    var firstDate = null;
    var lastDate = null;
    var days = {};

    for (var i = 0; i < solves.length; i++) {
      var s = solves[i];
      if (s.plus2) plus2Count++;
      if (s.dnf) dnfCount++;
      if (s.ms != null && !s.dnf) valid.push(s);
      if (s.date) {
        if (!firstDate || s.date < firstDate) firstDate = s.date;
        if (!lastDate || s.date > lastDate) lastDate = s.date;
        days[s.date.toDateString()] = 1;
      }
    }

    var times = valid.map(function (s) { return s.ms; });
    var sorted = times.slice().sort(function (a, b) { return a - b; });
    var bestSolve = null;
    var worstSolve = null;
    for (var j = 0; j < valid.length; j++) {
      if (!bestSolve || valid[j].ms < bestSolve.ms) bestSolve = valid[j];
      if (!worstSolve || valid[j].ms > worstSolve.ms) worstSolve = valid[j];
    }

    var m = mean(times);
    var sd = stddev(times);
    var ao5 = bestAverage(solves, 5);
    var ao12 = bestAverage(solves, 12);
    var ao50 = bestAverage(solves, 50);
    var ao100 = bestAverage(solves, 100);

    return {
      count: solves.length,
      validCount: valid.length,
      dnfCount: dnfCount,
      plus2Count: plus2Count,
      best: bestSolve ? bestSolve.ms : null,
      bestSolve: bestSolve,
      worst: worstSolve ? worstSolve.ms : null,
      worstSolve: worstSolve,
      mean: m,
      median: median(times),
      std: sd,
      cv: m ? (sd / m) * 100 : null,
      fastest10: sorted.length >= 10 ? mean(sorted.slice(0, Math.max(1, Math.round(sorted.length * 0.1)))) : null,
      p95: sorted.length ? percentile(sorted, 0.95) : null,
      p5: sorted.length ? percentile(sorted, 0.05) : null,
      bestAo5: ao5.value,
      bestAo5Index: ao5.index,
      bestAo12: ao12.value,
      bestAo12Index: ao12.index,
      bestAo50: ao50.value,
      bestAo50Index: ao50.index,
      bestAo100: ao100.value,
      bestAo100Index: ao100.index,
      currentAo5: lastAverage(solves, 5),
      currentAo12: lastAverage(solves, 12),
      currentAo50: lastAverage(solves, 50),
      currentAo100: lastAverage(solves, 100),
      dnfRate: solves.length ? (dnfCount / solves.length) * 100 : 0,
      firstDate: firstDate,
      lastDate: lastDate,
      spanDays: firstDate && lastDate ? (lastDate - firstDate) / 86400000 : 0,
      activeDays: Object.keys(days).length
    };
  }

  /* ---------------- 异常卡顿 ---------------- */

  function detectOutliers(solves) {
    var prev = [];
    var list = [];
    var baselineSeries = new Array(solves.length).fill(null);
    var sumLoss = 0;

    for (var i = 0; i < solves.length; i++) {
      var s = solves[i];
      if (s.dnf || s.ms == null) continue;
      if (prev.length >= 6) {
        var base = median(prev.slice(-15));
        baselineSeries[i] = base;
        var ratio = s.ms / base;
        if (ratio >= 1.18 && s.ms - base >= 250) {
          var item = {
            index: i,
            seq: s.seq,
            ms: s.ms,
            baseline: base,
            ratio: ratio,
            loss: s.ms - base,
            date: s.date,
            solve: s
          };
          list.push(item);
          sumLoss += item.loss;
        }
      }
      prev.push(s.ms);
    }

    return {
      list: list,
      baselineSeries: baselineSeries,
      count: list.length,
      rate: solves.length ? (list.length / solves.length) * 100 : 0,
      lostMs: sumLoss,
      avgLoss: list.length ? sumLoss / list.length : 0
    };
  }

  /* ---------------- 手速 ---------------- */

  function computeSpeed(solves) {
    var valid = solves.filter(function (s) { return s.ms != null && !s.dnf; });
    var recon = valid.filter(function (s) { return s.hasRecon && s.tps != null; });

    var tpsSeries = solves.map(function (s) {
      return s.hasRecon && s.ms != null && !s.dnf ? s.tps : null;
    });

    var totalMoves = 0;
    var totalTime = 0;
    var tpsValues = [];
    var moveValues = [];
    for (var i = 0; i < recon.length; i++) {
      totalMoves += recon[i].moveCount || 0;
      totalTime += recon[i].ms;
      tpsValues.push(recon[i].tps);
      moveValues.push(recon[i].moveCount);
    }

    var mode = recon.length >= 2 ? 'recon' : 'none';
    var avgTps = null;
    var bestTps = null;

    if (mode === 'recon') {
      avgTps = totalTime > 0 ? totalMoves / (totalTime / 1000) : null;
      bestTps = Math.max.apply(null, tpsValues);
    }

    // 首尾阶段 TPS 对比
    var tpsChange = null;
    if (recon.length >= 6) {
      var k = Math.max(2, Math.round(recon.length * 0.2));
      var first = recon.slice(0, k);
      var last = recon.slice(-k);
      var firstAvg = mean(first.map(function (s) { return s.tps; }));
      var lastAvg = mean(last.map(function (s) { return s.tps; }));
      tpsChange = {
        first: firstAvg,
        last: lastAvg,
        delta: lastAvg - firstAvg,
        pct: firstAvg ? ((lastAvg - firstAvg) / firstAvg) * 100 : null
      };
    }

    var minMoves = moveValues.length ? Math.min.apply(null, moveValues) : null;
    var maxMoves = moveValues.length ? Math.max.apply(null, moveValues) : null;

    return {
      mode: mode,
      reconCount: recon.length,
      reconRatio: valid.length ? (recon.length / valid.length) * 100 : 0,
      avgTps: avgTps,
      bestTps: bestTps,
      avgMoves: moveValues.length ? mean(moveValues) : null,
      minMoves: minMoves,
      maxMoves: maxMoves,
      moveRange: moveValues.length ? [minMoves, maxMoves] : null,
      tpsSeries: tpsSeries,
      tpsChange: tpsChange,
      totalMoves: totalMoves,
      totalTime: totalTime
    };
  }

  /* ---------------- 停顿 ---------------- */

  var PAUSE_STAGES = [
    { key: 'cross', name: '起手 / 十字' },
    { key: 'f2l1', name: 'F2L 第 1 组' },
    { key: 'f2l2', name: 'F2L 第 2 组' },
    { key: 'f2l3', name: 'F2L 第 3 组' },
    { key: 'f2l4', name: 'F2L 第 4 组' },
    { key: 'oll', name: 'OLL' },
    { key: 'pll', name: 'PLL' }
  ];

  // 按标准 CFOP 的常规步数比例，将停顿位置映射到大致阶段
  function pauseStageIndex(pos, total) {
    var f = total > 0 ? pos / total : 0;
    if (f <= 0.12) return 0;
    if (f <= 0.70) {
      return 1 + Math.min(3, Math.max(0, Math.floor((f - 0.12) / 0.145)));
    }
    if (f <= 0.84) return 5;
    return 6;
  }

  /* ---------------- 手速分段 ---------------- */

  var SPEED_SEGMENTS = [
    { key: 'start', name: '起手', desc: '起手 / 十字' },
    { key: 'early', name: '初段', desc: 'F2L 第 1–2 组' },
    { key: 'mid', name: '中段', desc: 'F2L 第 3–4 组' },
    { key: 'late', name: '尾段', desc: 'OLL + PLL' }
  ];

  function segmentIndexForStage(stage) {
    if (stage === 0) return 0;
    if (stage <= 2) return 1;
    if (stage <= 4) return 2;
    return 3;
  }

  function moveWeight(move) {
    return /^[EMSyxz]/.test(move || '') ? 2 : 1;
  }

  function computeSolveSegments(solve) {
    if (!solve.hasRecon || !solve.moves || solve.ms == null || solve.dnf) return null;

    var moves = solve.moves;
    var timed = [];
    for (var i = 0; i < moves.length; i++) {
      if (moves[i].t != null && isFinite(moves[i].t)) {
        timed.push({ pos: i + 1, t: moves[i].t, move: moves[i].move });
      }
    }
    if (timed.length < 5 || timed.length / moves.length < 0.7) return null;

    var segMoves = [0, 0, 0, 0];
    var segTime = [0, 0, 0, 0];
    var prevT = 0;
    for (var k = 0; k < timed.length; k++) {
      var gap = timed[k].t - prevT;
      if (gap < 0) return null;
      var segIdx = segmentIndexForStage(pauseStageIndex(timed[k].pos, moves.length));
      segMoves[segIdx] += moveWeight(timed[k].move);
      segTime[segIdx] += gap;
      prevT = timed[k].t;
    }

    var totalTime = 0;
    for (var t = 0; t < segTime.length; t++) totalTime += segTime[t];

    var result = [];
    for (var s = 0; s < SPEED_SEGMENTS.length; s++) {
      result.push({
        key: SPEED_SEGMENTS[s].key,
        name: SPEED_SEGMENTS[s].name,
        desc: SPEED_SEGMENTS[s].desc,
        moves: segMoves[s],
        time: segTime[s],
        tps: segTime[s] > 0 && segMoves[s] > 0 ? segMoves[s] / (segTime[s] / 1000) : null,
        share: totalTime > 0 ? (segTime[s] / totalTime) * 100 : 0
      });
    }
    return result;
  }

  function computeSpeedSegments(solves) {
    var totals = SPEED_SEGMENTS.map(function (def) {
      return { key: def.key, name: def.name, desc: def.desc, moves: 0, time: 0, solves: 0 };
    });
    var used = 0;
    var totalMoves = 0;
    var totalTime = 0;

    for (var i = 0; i < solves.length; i++) {
      var segs = computeSolveSegments(solves[i]);
      if (!segs) continue;
      used++;
      for (var j = 0; j < segs.length; j++) {
        totals[j].moves += segs[j].moves;
        totals[j].time += segs[j].time;
        if (segs[j].time > 0) totals[j].solves++;
        totalMoves += segs[j].moves;
        totalTime += segs[j].time;
      }
    }

    var segments = totals.map(function (t) {
      return {
        key: t.key,
        name: t.name,
        desc: t.desc,
        moves: t.moves,
        time: t.time,
        solves: t.solves,
        tps: t.time > 0 && t.moves > 0 ? t.moves / (t.time / 1000) : null,
        share: totalTime > 0 ? (t.time / totalTime) * 100 : 0
      };
    });

    var slowest = null;
    for (var s = 0; s < segments.length; s++) {
      if (segments[s].tps == null) continue;
      if (!slowest || segments[s].tps < slowest.tps) slowest = segments[s];
    }

    return {
      count: used,
      segments: segments,
      avgTps: totalTime > 0 ? totalMoves / (totalTime / 1000) : null,
      slowest: slowest
    };
  }

  function computePauses(solves) {
    var solvesWithGaps = [];
    var totalPauseCount = 0;
    var totalPauseTime = 0;
    var totalTime = 0;
    var firstDelays = [];
    var profileMap = {};
    var longest = null;
    var worst = [];
    var stageAcc = PAUSE_STAGES.map(function (st) {
      return { key: st.key, name: st.name, time: 0, count: 0 };
    });

    for (var i = 0; i < solves.length; i++) {
      var s = solves[i];
      if (!s.hasRecon || s.ms == null || s.dnf) continue;
      var moves = s.moves;
      var timed = [];
      for (var m = 0; m < moves.length; m++) {
        if (moves[m].t != null && isFinite(moves[m].t)) {
          timed.push({ pos: m + 1, t: moves[m].t });
        }
      }
      if (timed.length < 8) continue;
      if (timed.length / moves.length < 0.7) continue;

      var gaps = [];
      var monotonic = true;
      for (var g = 1; g < timed.length; g++) {
        var gap = timed[g].t - timed[g - 1].t;
        if (gap < 0) {
          monotonic = false;
          break;
        }
        gaps.push({ pos: timed[g].pos, gap: gap });
      }
      if (!monotonic || gaps.length < 6) continue;

      var gapValues = gaps.map(function (x) { return x.gap; });
      var med = median(gapValues);
      if (med == null || med <= 0) continue;
      var threshold = Math.max(320, med * 2.5);

      var pauseCount = 0;
      var pauseTime = 0;
      var longestHere = 0;
      for (var p = 0; p < gaps.length; p++) {
        var gp = gaps[p];
        if (gp.gap > threshold) {
          pauseCount++;
          pauseTime += gp.gap - med;
          var stIdx = pauseStageIndex(gp.pos, moves.length);
          stageAcc[stIdx].time += gp.gap - med;
          stageAcc[stIdx].count++;
        }
        if (gp.gap > longestHere) longestHere = gp.gap;
        var bucket = profileMap[gp.pos] || (profileMap[gp.pos] = { pos: gp.pos, sum: 0, count: 0 });
        bucket.sum += gp.gap;
        bucket.count++;
      }

      var firstDelay = timed[0].t >= 0 && timed[0].t < s.ms ? timed[0].t : null;
      if (firstDelay != null) firstDelays.push(firstDelay);

      var item = {
        index: i,
        seq: s.seq,
        solve: s,
        pauseCount: pauseCount,
        pauseTime: pauseTime,
        longest: longestHere,
        medianGap: med,
        threshold: threshold,
        firstDelay: firstDelay,
        timedCount: timed.length,
        tps: s.tps
      };

      solvesWithGaps.push(item);
      totalPauseCount += pauseCount;
      totalPauseTime += pauseTime;
      totalTime += s.ms;

      if (!longest || longestHere > longest.longest) {
        longest = item;
      }
      worst.push(item);
    }

    worst.sort(function (a, b) { return b.longest - a.longest; });

    var profile = Object.keys(profileMap).map(function (k) {
      var b = profileMap[k];
      return { pos: b.pos, avgGap: b.sum / b.count, count: b.count };
    }).sort(function (a, b) { return a.pos - b.pos; });

    var stallPos = null;
    for (var q = 0; q < profile.length; q++) {
      if (profile[q].count >= 3) {
        if (!stallPos || profile[q].avgGap > stallPos.avgGap) stallPos = profile[q];
      }
    }
    if (!stallPos && profile.length) {
      stallPos = profile.slice().sort(function (a, b) { return b.avgGap - a.avgGap; })[0];
    }

    var stageTotal = 0;
    for (var st = 0; st < stageAcc.length; st++) stageTotal += stageAcc[st].time;
    var stageStats = stageAcc.map(function (item) {
      return {
        key: item.key,
        name: item.name,
        time: item.time,
        count: item.count,
        share: stageTotal ? (item.time / stageTotal) * 100 : 0
      };
    });
    var topStage = null;
    for (var ts = 0; ts < stageStats.length; ts++) {
      if (stageStats[ts].time > 0 && (!topStage || stageStats[ts].time > topStage.time)) {
        topStage = stageStats[ts];
      }
    }

    var count = solvesWithGaps.length;
    return {
      count: count,
      totalPauseCount: totalPauseCount,
      avgPauses: count ? totalPauseCount / count : null,
      avgPauseTime: count ? totalPauseTime / count : null,
      pauseRatio: totalTime ? (totalPauseTime / totalTime) * 100 : null,
      avgFirstDelay: firstDelays.length ? mean(firstDelays) : null,
      longest: longest,
      worst: worst.slice(0, 8),
      profile: profile,
      stallPos: stallPos,
      stageStats: stageStats,
      topStage: topStage,
      avgThreshold: count ? mean(solvesWithGaps.map(function (x) { return x.threshold; })) : null,
      avgMedianGap: count ? mean(solvesWithGaps.map(function (x) { return x.medianGap; })) : null
    };
  }

  /* ---------------- 分段 ---------------- */

  function computePhases(solves) {
    var lengths = {};
    var withSplits = [];
    for (var i = 0; i < solves.length; i++) {
      var s = solves[i];
      if (s.splits && s.splits.length >= 2) {
        withSplits.push(s);
        lengths[s.splits.length] = (lengths[s.splits.length] || 0) + 1;
      }
    }
    var count = 0;
    for (var key in lengths) {
      if (lengths[key] > count) {
        count = lengths[key];
        var phaseCount = Number(key);
      }
    }
    if (!count) {
      return { hasSplits: false, samples: 0, phaseCount: 0, phases: [], slowestPhase: null };
    }

    var sums = new Array(phaseCount).fill(0);
    var mins = new Array(phaseCount).fill(Infinity);
    var maxs = new Array(phaseCount).fill(0);
    var samples = 0;
    for (var j = 0; j < withSplits.length; j++) {
      var sp = withSplits[j].splits;
      if (sp.length !== phaseCount) continue;
      samples++;
      for (var k = 0; k < phaseCount; k++) {
        sums[k] += sp[k];
        if (sp[k] < mins[k]) mins[k] = sp[k];
        if (sp[k] > maxs[k]) maxs[k] = sp[k];
      }
    }
    var totalSum = sums.reduce(function (a, b) { return a + b; }, 0);
    var phases = [];
    var slowest = null;
    for (var p = 0; p < phaseCount; p++) {
      var avg = sums[p] / samples;
      var share = totalSum ? (sums[p] / totalSum) * 100 : 0;
      var item = {
        index: p + 1,
        name: '第 ' + (p + 1) + ' 段',
        mean: avg,
        share: share,
        min: mins[p],
        max: maxs[p]
      };
      phases.push(item);
      if (!slowest || share > slowest.share) slowest = item;
    }

    return {
      hasSplits: true,
      samples: samples,
      phaseCount: phaseCount,
      phases: phases,
      slowestPhase: slowest
    };
  }

  /* ---------------- 提升 ---------------- */

  function chunkAverages(solves) {
    var valid = solves.filter(function (s) { return s.ms != null && !s.dnf; });
    if (!valid.length) return [];
    var chunkCount = Math.min(10, Math.max(2, Math.round(valid.length / 25)));
    var size = Math.ceil(valid.length / chunkCount);
    var chunks = [];
    for (var i = 0; i < valid.length; i += size) {
      var part = valid.slice(i, i + size);
      if (!part.length) continue;
      chunks.push({
        label: '第 ' + part[0].seq + '-' + part[part.length - 1].seq + ' 次',
        startSeq: part[0].seq,
        endSeq: part[part.length - 1].seq,
        count: part.length,
        mean: mean(part.map(function (s) { return s.ms; })),
        best: Math.min.apply(null, part.map(function (s) { return s.ms; }))
      });
    }
    return chunks;
  }

  function weeklyAverages(solves) {
    var dated = solves.filter(function (s) { return s.date && s.ms != null && !s.dnf; });
    if (!dated.length) return null;
    var map = {};
    for (var i = 0; i < dated.length; i++) {
      var d = new Date(dated[i].date.getFullYear(), dated[i].date.getMonth(), dated[i].date.getDate());
      var day = d.getDay() || 7;
      d.setDate(d.getDate() - day + 1);
      var key = d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
      var item = map[key] || (map[key] = {
        start: d,
        times: [],
        best: null
      });
      item.times.push(dated[i].ms);
      if (item.best == null || dated[i].ms < item.best) item.best = dated[i].ms;
    }
    var weeks = Object.keys(map).map(function (k) {
      var w = map[k];
      return {
        start: w.start,
        label: (w.start.getMonth() + 1) + '/' + w.start.getDate(),
        mean: mean(w.times),
        best: w.best,
        count: w.times.length
      };
    }).sort(function (a, b) { return a.start - b.start; });
    if (weeks.length < 2) return null;
    return weeks;
  }

  function computeImprovement(solves) {
    var valid = solves.filter(function (s) { return s.ms != null && !s.dnf; });
    var n = valid.length;

    var firstMean = null;
    var lastMean = null;
    var firstCount = 0;
    var lastCount = 0;
    if (n >= 2) {
      var k = n >= 10 ? clamp(Math.round(n * 0.2), 5, 100) : Math.max(1, Math.floor(n / 2));
      var first = valid.slice(0, k);
      var last = valid.slice(-k);
      firstMean = mean(first.map(function (s) { return s.ms; }));
      lastMean = mean(last.map(function (s) { return s.ms; }));
      firstCount = first.length;
      lastCount = last.length;
    }

    var slopeMsPerSolve = null;
    if (n >= 5) {
      var pts = valid.map(function (s) { return { x: s.seq, y: s.ms }; });
      var reg = linreg(pts);
      slopeMsPerSolve = reg.slope;
    }

    var slopeMsPerDay = null;
    var dated = valid.filter(function (s) { return s.date; });
    if (dated.length >= 8) {
      var firstTime = dated[0].date.getTime();
      var lastTime = dated[dated.length - 1].date.getTime();
      if (lastTime - firstTime >= 2 * 86400000) {
        var dpts = dated.map(function (s) {
          return { x: (s.date.getTime() - firstTime) / 86400000, y: s.ms };
        });
        slopeMsPerDay = linreg(dpts).slope;
      }
    }

    // PB 曲线
    var pbSingleCurve = new Array(solves.length).fill(null);
    var pbSingle = [];
    var best = null;
    for (var i = 0; i < solves.length; i++) {
      var s = solves[i];
      if (s.ms != null && !s.dnf) {
        if (best == null || s.ms < best) {
          best = s.ms;
          pbSingle.push({ seq: s.seq, ms: s.ms, date: s.date });
        }
      }
      pbSingleCurve[i] = best;
    }

    var ao5Series = rollingAverages(solves, 5);
    var pbAo5Curve = new Array(solves.length).fill(null);
    var pbAo5 = [];
    var bestAo5 = null;
    for (var j = 0; j < solves.length; j++) {
      var v = ao5Series[j];
      if (v != null && (bestAo5 == null || v < bestAo5)) {
        bestAo5 = v;
        pbAo5.push({ seq: solves[j].seq, ms: v, date: solves[j].date });
      }
      pbAo5Curve[j] = bestAo5;
    }

    var ao12Series = rollingAverages(solves, 12);

    return {
      firstMean: firstMean,
      lastMean: lastMean,
      deltaMs: firstMean != null && lastMean != null ? lastMean - firstMean : null,
      deltaPct: firstMean && lastMean != null ? ((lastMean - firstMean) / firstMean) * 100 : null,
      firstCount: firstCount,
      lastCount: lastCount,
      slopeMsPerSolve: slopeMsPerSolve,
      slopePer100: slopeMsPerSolve != null ? slopeMsPerSolve * 100 : null,
      slopeMsPerDay: slopeMsPerDay,
      pbSingle: pbSingle,
      pbAo5: pbAo5,
      pbSingleCurve: pbSingleCurve,
      pbAo5Curve: pbAo5Curve,
      ao5Series: ao5Series,
      ao12Series: ao12Series,
      chunks: chunkAverages(solves),
      weekly: weeklyAverages(solves)
    };
  }

  /* ---------------- 洞见 ---------------- */

  function fmtS(ms) {
    if (ms == null || !isFinite(ms)) return '—';
    return (ms / 1000).toFixed(2) + 's';
  }

  function fmtDelta(ms) {
    if (ms == null || !isFinite(ms)) return '—';
    var abs = Math.abs(ms) / 1000;
    return (ms <= 0 ? '快 ' : '慢 ') + abs.toFixed(2) + 's';
  }

  function fmtDate(date) {
    if (!date) return '';
    var y = date.getFullYear();
    var m = String(date.getMonth() + 1).padStart(2, '0');
    var d = String(date.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + d;
  }

  function buildInsights(stats, outliers, speed, pauses, phases, improvement) {
    var list = [];

    if (stats.bestSolve) {
      list.push({
        tone: 'good',
        title: '最好单次',
        text: '你的最好单次是 <b>' + fmtS(stats.best) + '</b>，出现在第 ' + stats.bestSolve.seq + ' 次' +
          (stats.bestSolve.date ? '（' + fmtDate(stats.bestSolve.date) + '）' : '') + '。'
      });
    }

    if (improvement.deltaMs != null) {
      var faster = improvement.deltaMs < 0;
      list.push({
        tone: faster ? 'good' : 'warn',
        title: '阶段对比',
        text: '最近 ' + improvement.lastCount + ' 次平均 <b>' + fmtS(improvement.lastMean) + '</b>，相比最初 ' +
          improvement.firstCount + ' 次的 ' + fmtS(improvement.firstMean) + '，' +
          (faster ? '快了 <b>' + (Math.abs(improvement.deltaMs) / 1000).toFixed(2) + 's</b>' : '慢了 ' + (improvement.deltaMs / 1000).toFixed(2) + 's') +
          (improvement.deltaPct != null ? '（' + improvement.deltaPct.toFixed(1) + '%）' : '') + '。'
      });
    }

    if (stats.cv != null && stats.validCount >= 5) {
      var level = stats.cv < 8 ? '非常稳定' : stats.cv < 15 ? '比较稳定' : '波动较大';
      list.push({
        tone: stats.cv < 15 ? 'good' : 'warn',
        title: '稳定性',
        text: '成绩标准差 <b>' + fmtS(stats.std) + '</b>，变异系数 ' + stats.cv.toFixed(1) + '%，' + level + '。' +
          (stats.cv >= 15 ? '减少大失误比追求极限单次更能降低平均。' : '')
      });
    }

    if (speed.mode === 'recon' && speed.avgTps != null) {
      var tpsText = '带还原数据的 ' + speed.reconCount + ' 次成绩平均手速 <b>' + speed.avgTps.toFixed(2) + ' TPS</b>，最快 ' + speed.bestTps.toFixed(2) + ' TPS。';
      if (speed.tpsChange && speed.tpsChange.delta != null) {
        var tdiff = speed.tpsChange.delta;
        tpsText += ' 后段比前段' + (tdiff >= 0 ? '提升了 ' : '下降了 ') + Math.abs(tdiff).toFixed(2) + ' TPS。';
      }
      list.push({ tone: 'info', title: '手速', text: tpsText });
    }

    if (pauses.count >= 2 && pauses.stallPos) {
      var stageText = pauses.topStage
        ? ' 停顿占比最高的是 <b>' + pauses.topStage.name + '</b>，占全部停顿时间 ' + pauses.topStage.share.toFixed(0) + '%。'
        : '';
      list.push({
        tone: 'warn',
        title: '停顿热点',
        text: '平均在第 <b>' + pauses.stallPos.pos + ' 步</b>附近停顿最长（约 ' + fmtS(pauses.stallPos.avgGap) + '），' +
          '平均每次成绩有 ' + pauses.avgPauses.toFixed(1) + ' 次明显停顿。' + stageText
      });
    }

    if (phases.hasSplits && phases.slowestPhase) {
      list.push({
        tone: 'info',
        title: '分段耗时',
        text: '最耗时的分段是 <b>' + phases.slowestPhase.name + '</b>，平均 ' + fmtS(phases.slowestPhase.mean) +
          '，占总用时 ' + phases.slowestPhase.share.toFixed(1) + '%。'
      });
    }

    if (outliers.count > 0) {
      list.push({
        tone: 'warn',
        title: '异常卡顿',
        text: '检测到 <b>' + outliers.count + '</b> 次明显卡顿局（占 ' + outliers.rate.toFixed(1) + '%），累计损失约 ' +
          fmtS(outliers.lostMs) + '。这些多是一次大的迟疑或失误，优先复盘它们。'
      });
    } else if (stats.validCount >= 10) {
      list.push({
        tone: 'good',
        title: '节奏稳定',
        text: '没有检测到明显卡顿局，你的节奏控制得很好。'
      });
    }

    if (stats.dnfRate > 5) {
      list.push({
        tone: 'warn',
        title: 'DNF 率偏高',
        text: 'DNF 率为 <b>' + stats.dnfRate.toFixed(1) + '%</b>，可以适当降低手速、提高确认度，避免无效成绩。'
      });
    }

    return list.slice(0, 6);
  }

  function buildImproveInsights(stats, speed, improvement) {
    var list = [];

    if (improvement.slopeMsPerSolve != null) {
      var per100 = improvement.slopePer100;
      list.push({
        tone: per100 < 0 ? 'good' : 'warn',
        title: '趋势斜率',
        text: '按线性趋势，每 100 次成绩大约' + (per100 < 0 ? '进步 <b>' : '退步 ') +
          Math.abs(per100 / 1000).toFixed(2) + 's</b>' +
          (improvement.slopeMsPerDay != null
            ? '；按天计算约为每 30 天' + (improvement.slopeMsPerDay < 0 ? '进步 ' : '退步 ') +
              Math.abs(improvement.slopeMsPerDay * 30 / 1000).toFixed(2) + 's。'
            : '。')
      });
    }

    if (improvement.deltaMs != null) {
      var faster = improvement.deltaMs < 0;
      list.push({
        tone: faster ? 'good' : 'warn',
        title: '首尾阶段',
        text: '最初 ' + improvement.firstCount + ' 次平均 ' + fmtS(improvement.firstMean) + '，最近 ' +
          improvement.lastCount + ' 次平均 ' + fmtS(improvement.lastMean) + '，' +
          (faster ? '提升了 <b>' + Math.abs(improvement.deltaPct).toFixed(1) + '%</b>。' : '退步了 ' + Math.abs(improvement.deltaPct).toFixed(1) + '%，注意休息与复盘。')
      });
    }

    if (speed.mode === 'recon' && speed.tpsChange && speed.tpsChange.delta != null) {
      list.push({
        tone: speed.tpsChange.delta >= 0 ? 'good' : 'warn',
        title: '手速变化',
        text: '前段平均 ' + speed.tpsChange.first.toFixed(2) + ' TPS，后段平均 ' + speed.tpsChange.last.toFixed(2) +
          ' TPS，' + (speed.tpsChange.delta >= 0 ? '手速提升 ' : '手速下降 ') + Math.abs(speed.tpsChange.delta).toFixed(2) + ' TPS。'
      });
    }

    if (improvement.weekly && improvement.weekly.length >= 2) {
      var bestWeek = improvement.weekly.reduce(function (a, b) { return b.mean < a.mean ? b : a; });
      var lastWeek = improvement.weekly[improvement.weekly.length - 1];
      list.push({
        tone: 'info',
        title: '周度状态',
        text: '最佳周为 ' + fmtDate(bestWeek.start) + ' 当周，平均 <b>' + fmtS(bestWeek.mean) + '</b>（' +
          bestWeek.count + ' 次）；最近一周平均 ' + fmtS(lastWeek.mean) + '。'
      });
    }

    if (stats.bestAo5 != null && stats.currentAo12 != null) {
      var gap = stats.currentAo12 - stats.bestAo5;
      list.push({
        tone: gap <= 500 ? 'good' : 'info',
        title: '稳定水平',
        text: '你的最佳 Ao5 为 <b>' + fmtS(stats.bestAo5) + '</b>，当前 Ao12 为 ' + fmtS(stats.currentAo12) +
          '，两者相差 ' + fmtS(gap) + '。' +
          (gap <= 500 ? '稳定水平已接近爆发水平。' : '说明偶尔能爆发，但稳定输出还有提升空间。')
      });
    }

    if (!list.length) {
      list.push({ tone: 'info', title: '数据不足', text: '至少需要 5 次有效成绩才能计算趋势，继续练习吧。' });
    }
    return list;
  }

  /* ---------------- 汇总 ---------------- */

  /* ---------------- 单次分析 ---------------- */

  function analyzeSingleSolve(solve, peers) {
    var valid = peers.filter(function (s) { return s.ms != null && !s.dnf; });
    var sorted = valid.slice().sort(function (a, b) { return a.ms - b.ms; });
    var rank = null;
    for (var i = 0; i < sorted.length; i++) {
      if (sorted[i] === solve) { rank = i + 1; break; }
    }

    var meanMs = valid.length ? mean(valid.map(function (s) { return s.ms; })) : null;
    var result = {
      rank: solve.dnf ? null : rank,
      total: valid.length,
      meanMs: meanMs,
      delta: meanMs != null && solve.ms != null && !solve.dnf ? solve.ms - meanMs : null,
      percentile: rank != null && valid.length > 1 ? ((valid.length - rank) / (valid.length - 1)) * 100 : null,
      firstDelay: null,
      pauses: [],
      pauseCount: 0,
      pauseTime: 0,
      longest: null,
      medianGap: null,
      threshold: null,
      hasTimedMoves: false,
      stageStats: [],
      topStage: null,
      segments: computeSolveSegments(solve)
    };

    if (!solve.hasRecon || !solve.moves || solve.ms == null || solve.dnf) return result;

    var timed = [];
    for (var m = 0; m < solve.moves.length; m++) {
      if (solve.moves[m].t != null && isFinite(solve.moves[m].t)) {
        timed.push({ pos: m + 1, t: solve.moves[m].t });
      }
    }
    if (timed.length < 5) return result;

    var gaps = [];
    for (var g = 1; g < timed.length; g++) {
      var gap = timed[g].t - timed[g - 1].t;
      if (gap < 0) return result;
      gaps.push({ pos: timed[g].pos, prevPos: timed[g - 1].pos, gap: gap });
    }

    var med = median(gaps.map(function (x) { return x.gap; }));
    if (med == null || med <= 0) return result;

    var threshold = Math.max(320, med * 2.5);
    var pauses = [];
    var pauseTime = 0;
    var stageAcc = PAUSE_STAGES.map(function (st) {
      return { key: st.key, name: st.name, time: 0, count: 0 };
    });
    for (var p = 0; p < gaps.length; p++) {
      if (gaps[p].gap > threshold) {
        var stageIdx = pauseStageIndex(gaps[p].pos, solve.moves.length);
        pauses.push({
          pos: gaps[p].pos,
          prevPos: gaps[p].prevPos,
          gap: gaps[p].gap,
          stage: PAUSE_STAGES[stageIdx].name,
          stageKey: PAUSE_STAGES[stageIdx].key
        });
        pauseTime += gaps[p].gap - med;
        stageAcc[stageIdx].time += gaps[p].gap - med;
        stageAcc[stageIdx].count++;
      }
    }
    var longestPause = null;
    for (var lp = 0; lp < pauses.length; lp++) {
      if (!longestPause || pauses[lp].gap > longestPause.gap) longestPause = pauses[lp];
    }
    pauses.sort(function (a, b) { return a.pos - b.pos; });

    var stageTotal = 0;
    for (var st = 0; st < stageAcc.length; st++) stageTotal += stageAcc[st].time;
    result.stageStats = stageAcc.map(function (item) {
      return {
        key: item.key,
        name: item.name,
        time: item.time,
        count: item.count,
        share: stageTotal ? (item.time / stageTotal) * 100 : 0
      };
    });
    for (var ts = 0; ts < result.stageStats.length; ts++) {
      if (result.stageStats[ts].time > 0 && (!result.topStage || result.stageStats[ts].time > result.topStage.time)) {
        result.topStage = result.stageStats[ts];
      }
    }

    result.hasTimedMoves = true;
    result.firstDelay = timed[0].t >= 0 && timed[0].t < solve.ms ? timed[0].t : null;
    result.medianGap = med;
    result.threshold = threshold;
    result.pauses = pauses;
    result.pauseCount = pauses.length;
    result.pauseTime = pauseTime;
    result.longest = longestPause;
    return result;
  }

  function assessSolve(solve, d, aggregate) {
    var strengths = [];
    var bottlenecks = [];
    var speed = aggregate && aggregate.speed;
    var pauses = aggregate && aggregate.pauses;
    var segs = aggregate && aggregate.speedSegments;

    // 手速：整体 TPS 与分组平均对比
    if (solve.tps != null && speed && speed.avgTps) {
      var tpsPct = (solve.tps / speed.avgTps - 1) * 100;
      if (tpsPct >= 5) {
        strengths.push({ area: '手速', text: '整体 <b>' + solve.tps.toFixed(2) + ' TPS</b>，比分组平均高 ' + tpsPct.toFixed(0) + '%。' });
      } else if (tpsPct <= -5) {
        bottlenecks.push({ area: '手速', text: '整体 <b>' + solve.tps.toFixed(2) + ' TPS</b>，比分组平均低 ' + Math.abs(tpsPct).toFixed(0) + '%。' });
      }
    }

    // 分段：各段 TPS 与分组平均对比
    var segCompared = false;
    if (d.segments && segs && segs.count >= 3 && segs.avgTps) {
      var bestSeg = null;
      var worstSeg = null;
      for (var i = 0; i < d.segments.length; i++) {
        var item = d.segments[i];
        var peer = segs.segments[i];
        if (item.tps == null || !peer || peer.tps == null) continue;
        var pct = (item.tps / peer.tps - 1) * 100;
        if (!bestSeg || pct > bestSeg.pct) bestSeg = { item: item, pct: pct };
        if (!worstSeg || pct < worstSeg.pct) worstSeg = { item: item, pct: pct };
      }
      if (bestSeg && bestSeg.pct >= 5) {
        strengths.push({ area: '分段', text: bestSeg.item.name + ' <b>' + bestSeg.item.tps.toFixed(2) + ' TPS</b>，比平均高 ' + bestSeg.pct.toFixed(0) + '%。' });
        segCompared = true;
      }
      if (worstSeg && worstSeg.pct <= -5 && (!bestSeg || worstSeg.item.key !== bestSeg.item.key)) {
        bottlenecks.push({ area: '分段', text: worstSeg.item.name + ' <b>' + worstSeg.item.tps.toFixed(2) + ' TPS</b>，比平均低 ' + Math.abs(worstSeg.pct).toFixed(0) + '%。' });
        segCompared = true;
      }
    }
    if (!segCompared && d.segments) {
      var fastest = null;
      var slowest = null;
      for (var s = 0; s < d.segments.length; s++) {
        var segItem = d.segments[s];
        if (segItem.tps == null) continue;
        if (!fastest || segItem.tps > fastest.tps) fastest = segItem;
        if (!slowest || segItem.tps < slowest.tps) slowest = segItem;
      }
      if (fastest && slowest && fastest.key !== slowest.key && slowest.tps < fastest.tps * 0.8) {
        var drop = (1 - slowest.tps / fastest.tps) * 100;
        bottlenecks.push({ area: '分段', text: slowest.name + '明显偏慢（' + slowest.tps.toFixed(2) + ' TPS），比本局最快的 ' + fastest.name + ' 低 ' + drop.toFixed(0) + '%。' });
      }
    }

    // 停顿
    if (d.hasTimedMoves) {
      if (d.pauseCount === 0) {
        strengths.push({ area: '停顿', text: '全程没有明显停顿，节奏连贯。' });
      } else {
        if (pauses && pauses.count >= 3 && pauses.avgPauses != null) {
          if (d.pauseCount <= pauses.avgPauses * 0.7) {
            strengths.push({ area: '停顿', text: '停顿仅 <b>' + d.pauseCount + ' 次</b>，少于平均 ' + pauses.avgPauses.toFixed(1) + ' 次。' });
          } else if (d.pauseCount >= pauses.avgPauses * 1.3) {
            bottlenecks.push({ area: '停顿', text: '停顿 <b>' + d.pauseCount + ' 次</b>，多于平均 ' + pauses.avgPauses.toFixed(1) + ' 次。' });
          }
        }
        if (d.longest && d.longest.gap >= 1000) {
          bottlenecks.push({ area: '停顿', text: '第 ' + d.longest.prevPos + ' → ' + d.longest.pos + ' 步出现 <b>' + (d.longest.gap / 1000).toFixed(2) + ' 秒</b>长停顿。' });
        }
        if (d.topStage && d.topStage.count >= 2) {
          bottlenecks.push({ area: '停顿', text: '停顿集中在 <b>' + d.topStage.name + '</b>（' + d.topStage.count + ' 次）。' });
        }
      }
    } else if (!solve.dnf) {
      // 无还原数据时，用成绩排名作为参考
      if (d.percentile != null && d.percentile >= 70) {
        strengths.push({ area: '成绩', text: '本局快于分组中 <b>' + d.percentile.toFixed(0) + '%</b> 的成绩。' });
      } else if (d.percentile != null && d.percentile <= 30) {
        bottlenecks.push({ area: '成绩', text: '本局偏慢，只快于 <b>' + d.percentile.toFixed(0) + '%</b> 的成绩。' });
      }
      if (d.delta != null && d.delta <= -500) {
        strengths.push({ area: '成绩', text: '比分组平均快 <b>' + (Math.abs(d.delta) / 1000).toFixed(2) + ' 秒</b>。' });
      } else if (d.delta != null && d.delta >= 500) {
        bottlenecks.push({ area: '成绩', text: '比分组平均慢 <b>' + (d.delta / 1000).toFixed(2) + ' 秒</b>。' });
      }
    }

    if (!strengths.length) strengths.push({ area: '综合', text: '各维度表现均衡，没有特别突出的单项。' });
    if (!bottlenecks.length) bottlenecks.push({ area: '综合', text: '没有发现明显瓶颈。' });
    return { strengths: strengths.slice(0, 3), bottlenecks: bottlenecks.slice(0, 3) };
  }

  function analyze(solves) {
    for (var i = 0; i < solves.length; i++) {
      solves[i].seq = i + 1;
    }

    var stats = computeStats(solves);
    var outliers = detectOutliers(solves);
    var speed = computeSpeed(solves);
    var pauses = computePauses(solves);
    var phases = computePhases(solves);
    var improvement = computeImprovement(solves);

    var ao12Series = improvement.ao12Series;

    return {
      count: solves.length,
      stats: stats,
      outliers: outliers,
      speed: speed,
      speedSegments: computeSpeedSegments(solves),
      pauses: pauses,
      phases: phases,
      improvement: improvement,
      ao12Series: ao12Series,
      insights: buildInsights(stats, outliers, speed, pauses, phases, improvement),
      improveInsights: buildImproveInsights(stats, speed, improvement)
    };
  }

  global.CSTAnalysis = {
    analyze: analyze,
    analyzeSingleSolve: analyzeSingleSolve,
    assessSolve: assessSolve,
    averageWindow: averageWindow,
    median: median,
    mean: mean,
    stddev: stddev,
    fmtS: fmtS,
    fmtDate: fmtDate
  };
})(window);
