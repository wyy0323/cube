/* csTimer 数据解析器
 * 支持：
 *  1. csTimer「导出到文件」生成的 JSON（.txt / .json，含 session1..sessionN + properties）
 *  2. csTimer 统计页复制出的文本成绩（"1. 12.34  R U R' ... @2024-01-01 12:00:00"）
 *  3. 简单的 JSON 数组 / 对象列表（time、scramble、date 等字段）
 */
(function (global) {
  'use strict';

  var SCRAMBLE_TYPES = {
    '222': '二阶',
    '333': '三阶',
    '333oh': '三阶单手',
    '333bld': '三阶盲拧',
    '333bf': '三阶盲拧',
    '333fm': '三阶最少步',
    '333mbf': '三阶多盲',
    '444': '四阶',
    '444bld': '四阶盲拧',
    '555': '五阶',
    '555bld': '五阶盲拧',
    '666': '六阶',
    '777': '七阶',
    'clock': '魔表',
    'minx': '五魔方',
    'pyram': '金字塔',
    'skewb': '斜转',
    'sq1': 'SQ1',
    '333ni': '三阶无观察',
    'wca': 'WCA'
  };

  function formatScrambleType(code) {
    if (!code) return '';
    return SCRAMBLE_TYPES[code] || code;
  }

  function stripBom(text) {
    return String(text || '').replace(/^\uFEFF/, '');
  }

  /* ---------------- 时间与日期 ---------------- */

  function parseSeconds(str) {
    if (str == null) return null;
    var s = String(str).trim();
    if (!s) return null;
    var mm = /^(\d+):(\d{1,2}(?:\.\d+)?)$/.exec(s);
    if (mm) {
      return Math.round((parseInt(mm[1], 10) * 60 + parseFloat(mm[2])) * 1000);
    }
    var n = parseFloat(s);
    return isFinite(n) ? Math.round(n * 1000) : null;
  }

  function toDate(value) {
    if (value == null || value === '') return null;
    if (Array.isArray(value)) {
      var y = Number(value[0]);
      if (!isFinite(y)) return null;
      var d = new Date(
        y,
        Number(value[1]) || 0,
        Number(value[2]) || 1,
        Number(value[3]) || 0,
        Number(value[4]) || 0,
        Number(value[5]) || 0,
        Number(value[6]) || 0
      );
      return isNaN(d.getTime()) ? null : d;
    }
    var n = Number(value);
    if (!isFinite(n) || n <= 0) return null;
    if (n < 1e12) n *= 1000; // csTimer 使用秒级时间戳
    var date = new Date(n);
    return isNaN(date.getTime()) ? null : date;
  }

  /* ---------------- 还原步骤 ---------------- */

  var MOVE_RE = /^([URFDLB]w?|[EMSyxz]|2-2[URFDLB]w|[urfdlb]w?)(['2]?)@(\d+(?:\.\d+)?)$/;
  var PLAIN_MOVE_RE = /^([URFDLB]w?|[EMSyxz]|2-2[URFDLB]w|[urfdlb]w?)(['2]?)$/;

  function parseMoves(extension, totalMs) {
    if (!extension) return null;
    var text = null;
    if (typeof extension === 'string') {
      text = extension;
    } else if (Array.isArray(extension)) {
      if (typeof extension[0] === 'string') text = extension[0];
      else {
        for (var i = 0; i < extension.length; i++) {
          if (typeof extension[i] === 'string') {
            text = extension[i];
            break;
          }
        }
      }
    } else if (typeof extension === 'object') {
      text = extension.recon || extension.reconstruction || extension.solution || null;
    }
    if (!text || typeof text !== 'string') return null;

    var tokens = text.replace(/\r?\n/g, ' ').split(/\s+/);
    var moves = [];
    for (var k = 0; k < tokens.length; k++) {
      var tok = tokens[k];
      if (!tok) continue;
      var m = MOVE_RE.exec(tok);
      if (m) {
        moves.push({ move: m[1] + m[2], t: parseFloat(m[3]) });
        continue;
      }
      var m2 = PLAIN_MOVE_RE.exec(tok);
      if (m2) {
        moves.push({ move: m2[1] + m2[2], t: null });
      }
    }
    if (!moves.length) return null;

    // 兼容以「秒」为单位的步骤时间戳
    var lastT = 0;
    var hasT = false;
    for (var a = 0; a < moves.length; a++) {
      if (moves[a].t != null && isFinite(moves[a].t)) {
        hasT = true;
        if (moves[a].t > lastT) lastT = moves[a].t;
      }
    }
    if (hasT && totalMs && lastT > 0 && totalMs / lastT > 50) {
      for (var b = 0; b < moves.length; b++) {
        if (moves[b].t != null) moves[b].t = Math.round(moves[b].t * 1000);
      }
    }
    return moves;
  }

  function countMoves(moves) {
    if (!moves) return null;
    var n = 0;
    for (var i = 0; i < moves.length; i++) {
      // 中层转动按 2 步估算
      n += /^[EMSyxz]/.test(moves[i].move) ? 2 : 1;
    }
    return n;
  }

  /* ---------------- 成绩标准化 ---------------- */

  function buildSolve(parts) {
    var core = parts.core || [];
    var penalty = Number(core[0]);
    if (!isFinite(penalty)) penalty = 0;

    var total = Number(core[1]);
    if (!isFinite(total)) total = null;

    var dnf = parts.dnf === true || penalty === -1 || total === -1;
    var plus2 = parts.plus2 === true || penalty > 0;
    var rawMs = total === -1 ? null : total;
    var ms = null;
    if (!dnf && rawMs != null) {
      ms = rawMs + (plus2 ? penalty : 0);
    }

    var splits = null;
    if (core.length > 2 && total != null && total > 0) {
      var ends = [];
      for (var i = 2; i < core.length; i++) {
        var v = Number(core[i]);
        if (!isFinite(v)) {
          ends = [];
          break;
        }
        ends.push(v);
      }
      if (ends.length) {
        ends.reverse();
        ends.push(total);
        var monotonic = true;
        for (var j = 1; j < ends.length; j++) {
          if (ends[j] < ends[j - 1]) {
            monotonic = false;
            break;
          }
        }
        if (monotonic) {
          splits = [];
          var prev = 0;
          for (var k = 0; k < ends.length; k++) {
            splits.push(Math.max(0, ends[k] - prev));
            prev = ends[k];
          }
        }
      }
    }

    var moves = parseMoves(parts.extension, ms || rawMs);
    var moveCount = countMoves(moves);

    return {
      core: core,
      rawMs: rawMs,
      ms: ms,
      dnf: dnf,
      plus2: plus2,
      penalty: penalty,
      scramble: parts.scramble || '',
      comment: parts.comment || '',
      date: toDate(parts.timestamp),
      timestamp: parts.timestamp,
      splits: splits,
      moves: moves,
      moveCount: moveCount,
      hasRecon: !!(moves && moves.length),
      tps: ms && ms > 0 && moveCount ? moveCount / (ms / 1000) : null
    };
  }

  function normalizeSolve(item) {
    if (item == null) return null;

    if (typeof item === 'number') {
      return buildSolve({ core: [0, item] });
    }

    if (Array.isArray(item)) {
      if (Array.isArray(item[0])) {
        return buildSolve({
          core: item[0],
          scramble: typeof item[1] === 'string' ? item[1] : '',
          comment: typeof item[2] === 'string' ? item[2] : '',
          timestamp: item[3],
          extension: item[4]
        });
      }
      if (item.length && item.every(function (v) { return typeof v === 'number' || v === null; })) {
        return buildSolve({ core: item });
      }
      // 宽松兼容：[time, scramble, comment, date] 形式
      var first = Number(item[0]);
      return buildSolve({
        core: [0, isFinite(first) ? first : 0],
        scramble: typeof item[1] === 'string' ? item[1] : '',
        comment: typeof item[2] === 'string' ? item[2] : '',
        timestamp: item[3]
      });
    }

    if (typeof item === 'object') {
      var penalty = item.penalty;
      var dnf = item.dnf === true || penalty === 'DNF' || penalty === -2 || item.time === -1;
      var plus2 = item.plus2 === true || penalty === '+2' || penalty === 1;
      var raw = item.time != null ? item.time : item.ms != null ? item.ms : item.value;
      var core = [dnf ? -1 : plus2 ? 2000 : 0, Number(raw) || 0];
      if (Array.isArray(item.phases)) {
        core = core.concat(item.phases);
      }
      return buildSolve({
        core: core,
        dnf: dnf,
        plus2: plus2,
        scramble: item.scramble || item.scr || '',
        comment: item.comment || '',
        timestamp: item.date != null ? item.date : item.timestamp,
        extension: item.reconstruction || item.recon || item.extension
      });
    }

    return null;
  }

  /* ---------------- JSON ---------------- */

  function sessionMeta(props, id) {
    props = props || {};
    var data = props.sessionData || props.sessiondata || null;
    if (!data) return {};
    var meta = data[String(id)] || data[id];
    if (!meta) {
      // 兼容 sessionData 为数组
      if (Array.isArray(data)) meta = data[id - 1];
    }
    return meta || {};
  }

  function readSessionArray(arr, meta, id) {
    var solves = [];
    for (var i = 0; i < arr.length; i++) {
      var s = normalizeSolve(arr[i]);
      if (s) {
        s.indexInSession = i;
        solves.push(s);
      }
    }
    if (!solves.length) return null;
    return {
      id: id,
      name: (meta && meta.name) || '分组 ' + id,
      scrambleType: (meta && (meta.scrType || meta.scrType2)) || '',
      solves: solves
    };
  }

  function parseJsonObject(obj) {
    var warnings = [];
    var props = obj.properties || obj.propertites || {};

    if (Array.isArray(obj.sessions)) {
      var list = [];
      for (var i = 0; i < obj.sessions.length; i++) {
        var se = obj.sessions[i] || {};
        var sess = readSessionArray(se.solves || se.times || [], { name: se.name, scrType: se.scrType }, i + 1);
        if (sess) list.push(sess);
      }
      if (list.length) return { sessions: list, warnings: warnings };
    }

    if (Array.isArray(obj.solves)) {
      var one = readSessionArray(obj.solves, { name: obj.name || '分组 1', scrType: obj.scrType }, 1);
      return { sessions: one ? [one] : [], warnings: warnings };
    }

    var keys = [];
    for (var key in obj) {
      if (/^session\d+$/.test(key)) keys.push(key);
    }
    keys.sort(function (a, b) {
      return parseInt(a.slice(7), 10) - parseInt(b.slice(7), 10);
    });

    if (!keys.length && obj.data && typeof obj.data === 'object') {
      var nested = parseJsonObject(obj.data);
      if (nested.sessions.length) return nested;
    }

    var sessions = [];
    for (var k = 0; k < keys.length; k++) {
      var id = parseInt(keys[k].slice(7), 10);
      var arr = obj[keys[k]];
      if (!Array.isArray(arr) || !arr.length) continue;
      var meta = sessionMeta(props, id);
      var sess2 = readSessionArray(arr, meta, id);
      if (sess2) sessions.push(sess2);
    }

    if (!sessions.length) {
      warnings.push('未在 JSON 中找到成绩数据（session1..N 或 solves 字段）。');
    }
    return { sessions: sessions, warnings: warnings };
  }

  function parseJson(root) {
    if (Array.isArray(root)) {
      // 数组的数组 → 多会话；否则视为单会话
      var isSessionList = root.length > 0 && Array.isArray(root[0]) &&
        (Array.isArray(root[0][0]) || (root[0][0] && typeof root[0][0] === 'object'));
      if (isSessionList) {
        var sessions = [];
        for (var i = 0; i < root.length; i++) {
          var sess = readSessionArray(root[i], { name: '分组 ' + (i + 1) }, i + 1);
          if (sess) sessions.push(sess);
        }
        return { sessions: sessions, warnings: [] };
      }
      var one = readSessionArray(root, { name: '分组 1' }, 1);
      return { sessions: one ? [one] : [], warnings: [] };
    }
    if (root && typeof root === 'object') {
      return parseJsonObject(root);
    }
    return { sessions: [], warnings: ['无法识别的 JSON 结构。'] };
  }

  /* ---------------- 文本 ---------------- */

  var TIME_RE = /^(?:(\d+)[.)、]\s*)?(DNF(?:\([^)]*\))?|\d{1,3}:\d{1,2}(?:\.\d+)?|\(\d+(?:\.\d+)?\)\+?|\d+(?:\.\d+)?\+?)/i;
  var DATE_ONLY_RE = /^@?(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?)?$/;
  var DATE_INLINE_RE = /@?\s*(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/;

  function makeDate(y, mo, d, h, mi, s) {
    var date = new Date(Number(y), (Number(mo) || 1) - 1, Number(d) || 1, Number(h) || 0, Number(mi) || 0, Number(s) || 0);
    return isNaN(date.getTime()) ? null : date;
  }

  function parseTimeToken(token) {
    var s = String(token).trim();
    if (/^dnf/i.test(s)) {
      var dm = /\(([\d.]+(?:[:.]\d+)*)\)/.exec(s);
      return { dnf: true, plus2: false, ms: null, rawMs: dm ? parseSeconds(dm[1]) : null };
    }
    var plus2 = false;
    if (/\+2$/.test(s)) {
      plus2 = true;
      s = s.slice(0, -2);
    } else if (/\+$/.test(s)) {
      plus2 = true;
      s = s.slice(0, -1);
    }
    if (s.charAt(0) === '(' && s.charAt(s.length - 1) === ')') s = s.slice(1, -1);
    var ms = parseSeconds(s);
    if (ms == null) return null;
    return { dnf: false, plus2: plus2, ms: plus2 ? ms + 2000 : ms, rawMs: ms };
  }

  function parseText(text, warnings) {
    warnings = warnings || [];
    var lines = stripBom(text).split(/\r?\n/);
    var sessions = [];
    var cur = { id: 1, name: '分组 1', scrambleType: '', solves: [] };
    var pendingDate = null;
    var nextId = 2;

    function pushSession() {
      if (cur.solves.length) {
        sessions.push(cur);
      }
    }

    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      if (!line) continue;

      // 会话标题
      var sm = /^(?:[-=#*\s]*)(?:Session|会话)\s*\d*\s*[:\-：]?\s*(.*?)\s*[-=#*\s]*$/i.exec(line);
      if (sm && !/^\d/.test(line) && !TIME_RE.test(line)) {
        var title = sm[1] || '';
        if (cur.solves.length) {
          pushSession();
          cur = { id: nextId++, name: title || '分组 ' + sessions.length, scrambleType: '', solves: [] };
        } else if (title) {
          cur.name = title;
        }
        continue;
      }

      // 单独的日期行 / 以日期开头的行
      if (/^\d{4}[-\/]\d{1,2}[-\/]\d{1,2}/.test(line)) {
        var dateHead = DATE_INLINE_RE.exec(line);
        if (dateHead) {
          pendingDate = makeDate(dateHead[1], dateHead[2], dateHead[3], dateHead[4], dateHead[5], dateHead[6]);
          var afterDate = line.slice(dateHead[0].length).trim();
          if (!afterDate) continue;
          line = afterDate;
        }
      }
      var dateOnly = DATE_ONLY_RE.exec(line);
      if (dateOnly) {
        pendingDate = makeDate(dateOnly[1], dateOnly[2], dateOnly[3], dateOnly[4], dateOnly[5], dateOnly[6]);
        continue;
      }

      if (/^(time list|scramble|date|comment|total|avg|mean|best|worst|ao\d+|mo\d+|统计|成绩[:：])/i.test(line)) {
        continue;
      }

      var tm = TIME_RE.exec(line);
      if (!tm) continue;
      var token = tm[2];
      var parsedTime = parseTimeToken(token);
      if (!parsedTime) continue;

      var rest = line.slice(tm[0].length).trim();
      rest = rest.replace(/^[=:：]\s*/, '');

      var date = pendingDate;
      var dm = DATE_INLINE_RE.exec(rest);
      if (dm) {
        date = makeDate(dm[1], dm[2], dm[3], dm[4], dm[5], dm[6]) || date;
        rest = rest.replace(dm[0], ' ').trim();
      }
      rest = rest.replace(/@+\s*$/, '').trim();
      if (rest === '@') rest = '';

      cur.solves.push(buildSolve({
        core: parsedTime.dnf ? [-1, parsedTime.rawMs || 0] : [parsedTime.plus2 ? 2000 : 0, parsedTime.rawMs || 0],
        dnf: parsedTime.dnf,
        plus2: parsedTime.plus2,
        scramble: rest,
        timestamp: date
      }));
      pendingDate = null;
    }

    pushSession();

    if (!sessions.length) {
      warnings.push('未能从文本中识别出成绩行。');
    }
    return sessions;
  }

  /* ---------------- 对外入口 ---------------- */

  function finalize(sessions) {
    var total = 0;
    var valid = 0;
    for (var i = 0; i < sessions.length; i++) {
      var solves = sessions[i].solves;
      total += solves.length;
      for (var j = 0; j < solves.length; j++) {
        solves[j].sessionId = sessions[i].id;
        solves[j].sessionName = sessions[i].name;
        solves[j].scrambleType = sessions[i].scrambleType;
        if (!solves[j].dnf) valid++;
      }
    }
    return { sessions: sessions, total: total, valid: valid };
  }

  function parse(input) {
    var raw = stripBom(input).trim();
    if (!raw) throw new Error('文件内容为空');

    var result = { sessions: [], warnings: [] };
    var firstChar = raw.charAt(0);
    var looksJson = firstChar === '{' || firstChar === '[';

    if (looksJson) {
      try {
        var obj = JSON.parse(raw);
        result = parseJson(obj);
      } catch (e) {
        // 可能是带有前缀说明的文本，退回文本解析
        result = { sessions: parseText(raw, []), warnings: [] };
        if (!result.sessions.length) {
          throw new Error('JSON 解析失败：' + e.message);
        }
        result.warnings.push('JSON 解析失败，已按文本格式解析。');
      }
    } else {
      result = { sessions: parseText(raw, []), warnings: [] };
    }

    result.sessions = result.sessions.filter(function (s) { return s.solves && s.solves.length; });
    if (!result.sessions.length) {
      throw new Error('没有识别到任何成绩，请确认文件来自 csTimer 的「导出数据」。');
    }

    var out = finalize(result.sessions);
    out.warnings = result.warnings;
    return out;
  }

  global.CSTParser = {
    parse: parse,
    parseSeconds: parseSeconds,
    formatScrambleType: formatScrambleType,
    SCRAMBLE_TYPES: SCRAMBLE_TYPES
  };
})(window);
