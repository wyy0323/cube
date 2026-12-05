/* 示例数据：生成一份与 csTimer 导出结构一致的 JSON，供未导入文件时体验 */
(function (global) {
  'use strict';

  function mulberry32(a) {
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function pad2(n) {
    return n < 10 ? '0' + n : '' + n;
  }

  var FACES = ['U', 'D', 'R', 'L', 'F', 'B'];
  var SUFFIX = ['', '', "'", '2'];

  function randomMove(rng) {
    return FACES[Math.floor(rng() * FACES.length)] + SUFFIX[Math.floor(rng() * SUFFIX.length)];
  }

  function makeScramble(rng, len) {
    var arr = [];
    var last = '';
    for (var i = 0; i < len; i++) {
      var m = randomMove(rng);
      while (m.charAt(0) === last) m = randomMove(rng);
      last = m.charAt(0);
      arr.push(m);
    }
    return arr.join(' ');
  }

  function makeRecon(totalMs, rng, tps) {
    var count = 54 + Math.floor(rng() * 14);
    var weights = [];
    var i;
    for (i = 0; i < count; i++) weights.push(0.7 + rng() * 0.55);

    // 起手延迟
    weights[0] += 1.6 + rng() * 1.4;

    // 典型停顿位置：十字结束、各组 F2L、OLL / PLL 之间
    var hotspots = [7, 8, 15, 16, 23, 24, 31, 32, 39, 40, 48, 49, 54, 55];
    var spikes = 1 + Math.floor(rng() * 3);
    for (i = 0; i < spikes; i++) {
      var p = hotspots[Math.floor(rng() * hotspots.length)];
      if (p < count) weights[p] += 2.2 + rng() * 5.5;
    }

    var sum = 0;
    for (i = 0; i < count; i++) sum += weights[i];
    var budget = totalMs * (0.94 + rng() * 0.03);
    var t = 0;
    var tokens = [];
    for (i = 0; i < count; i++) {
      t += (weights[i] / sum) * budget;
      tokens.push(randomMove(rng) + '@' + Math.round(t));
    }
    return [tokens.join(' ')];
  }

  function makeSplits(totalMs, rng) {
    var r = [0.14 + rng() * 0.04, 0.43 + rng() * 0.07, 0.15 + rng() * 0.04, 0.22 + rng() * 0.05];
    var s = r.reduce(function (a, b) { return a + b; }, 0);
    var ends = [];
    var acc = 0;
    for (var i = 0; i < r.length; i++) {
      acc += (r[i] / s) * totalMs;
      ends.push(Math.round(acc));
    }
    ends[ends.length - 1] = totalMs;
    // csTimer 分段格式：总时间在 index 1，其后是各中间阶段的结束时间（倒序）
    return ends.slice(0, -1).reverse();
  }

  function smoothstep(x) {
    return x * x * (3 - 2 * x);
  }

  function makeSession(opts) {
    var rng = mulberry32(opts.seed);
    var now = Date.now();
    var solves = [];
    var startBase = opts.startAvg * 1000;
    var endBase = opts.endAvg * 1000;

    for (var i = 0; i < opts.count; i++) {
      var p = opts.count > 1 ? i / (opts.count - 1) : 1;
      var curve = smoothstep(p);
      var wobble = Math.sin(i / 19 + opts.seed) * 0.22 + Math.sin(i / 7.3) * 0.1;
      var noise = (rng() - 0.5) * opts.variance * 1000;
      var base = startBase + (endBase - startBase) * curve + wobble * 1000 + noise;

      var badChance = rng();
      if (badChance < 0.035) base += (1.8 + rng() * 4.2) * 1000;
      if (base < opts.floor * 1000) base = opts.floor * 1000;

      var total = Math.round(base);
      var core = [0, total];
      var dnf = rng() < (opts.dnfRate || 0);
      var plus2 = !dnf && rng() < (opts.plus2Rate || 0);

      if (dnf) {
        core = [-1, total];
      } else if (plus2) {
        core = [2000, total];
      }

      if (!dnf && opts.phaseRate && rng() < opts.phaseRate) {
        core = core.concat(makeSplits(total, rng));
      }

      var ext = null;
      if (!dnf && opts.reconRate && rng() < opts.reconRate) {
        var progress = curve;
        var tps = opts.tpsStart + (opts.tpsEnd - opts.tpsStart) * progress + (rng() - 0.5) * 0.35;
        ext = makeRecon(total, rng, tps);
      }

      var item = [core, makeScramble(rng, opts.scrambleLen || 20), ''];
      var dayOffset = (i / opts.count) * opts.days + (rng() - 0.5) * 0.5;
      var ts = new Date(now - (opts.days - dayOffset) * 86400000);
      ts.setHours(19 + Math.floor(rng() * 3), Math.floor(rng() * 60), Math.floor(rng() * 60), 0);
      if (ts.getTime() > now - 600000) ts = new Date(now - 600000 - Math.floor(rng() * 3600000));
      item.push(Math.floor(ts.getTime() / 1000));
      if (ext) item.push(ext);
      solves.push(item);
    }
    return solves;
  }

  function build() {
    var data = {
      session1: makeSession({
        count: 420,
        startAvg: 16.4,
        endAvg: 12.9,
        days: 118,
        variance: 1.5,
        floor: 9.2,
        dnfRate: 0.014,
        plus2Rate: 0.018,
        reconRate: 0.38,
        phaseRate: 0.22,
        tpsStart: 1.65,
        tpsEnd: 2.35,
        scrambleLen: 20,
        seed: 20260101
      }),
      session2: makeSession({
        count: 96,
        startAvg: 6.2,
        endAvg: 4.9,
        days: 70,
        variance: 0.9,
        floor: 3.1,
        dnfRate: 0.02,
        plus2Rate: 0.01,
        reconRate: 0,
        phaseRate: 0,
        scrambleLen: 11,
        seed: 20260202
      }),
      session3: makeSession({
        count: 58,
        startAvg: 27.5,
        endAvg: 23.4,
        days: 96,
        variance: 2.4,
        floor: 18,
        dnfRate: 0.03,
        plus2Rate: 0.02,
        reconRate: 0,
        phaseRate: 0,
        scrambleLen: 22,
        seed: 20260303
      }),
      properties: {
        sessionData: {
          '1': { name: 'CFOP 三阶', scrType: '333', opt: {}, rank: 1 },
          '2': { name: '二阶练习', scrType: '222', opt: {}, rank: 2 },
          '3': { name: '三阶单手', scrType: '333oh', opt: {}, rank: 3 }
        }
      }
    };
    return JSON.stringify(data);
  }

  global.CSTDemo = { build: build };
})(window);
