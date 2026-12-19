/* 日衡的数据规则由各端共用。所有保存与导入操作均返回新的状态。 */
(function (root) {
  'use strict';

  const metrics = Object.freeze([
    { key: 'focus', label: '专注投入', unit: '分钟', defaultTarget: 60, max: 1440 },
    { key: 'learn', label: '主动学习', unit: '分钟', defaultTarget: 30, max: 1440 },
    { key: 'move', label: '身体活动', unit: '分钟', defaultTarget: 30, max: 1440 },
    { key: 'connect', label: '关系联结', unit: '次', defaultTarget: 1, max: 999 },
  ].map(Object.freeze));
  const initialStamp = '1970-01-01T00:00:00.000Z';
  const backupFormat = 'daymark-personal-assessment';
  const maxJsonLength = 8 * 1024 * 1024;

  function demand(condition, message) {
    if (!condition) throw new Error(message);
  }

  function isMap(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
  }

  function today() {
    const now = new Date();
    return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'),
      String(now.getDate()).padStart(2, '0')].join('-');
  }

  // 用 UTC 计算日历日期的间隔，本地午夜和夏令时切换均不改变天数。
  function calendarDay(value) {
    demand(typeof value === 'string' && /^[1-9]\d{3}-\d{2}-\d{2}$/.test(value), '日期格式无效。');
    const day = new Date(value + 'T12:00:00.000Z');
    demand(Number.isFinite(day.getTime()) && day.toISOString().slice(0, 10) === value, '日期不存在。');
    return day;
  }

  function shiftDate(value, days) {
    demand(Number.isInteger(days), '天数必须是整数。');
    const day = calendarDay(value);
    day.setUTCDate(day.getUTCDate() + days);
    return day.toISOString().slice(0, 10);
  }

  function monday(value) {
    return shiftDate(value, -((calendarDay(value).getUTCDay() + 6) % 7));
  }

  function validStamp(value) {
    demand(typeof value === 'string' && /^[1-9]\d{3}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value),
      '编辑时间格式无效。');
    const parsed = new Date(value);
    demand(Number.isFinite(parsed.getTime()) && parsed.toISOString() === value, '编辑时间无效。');
    return value;
  }

  function nextStamp(previous = initialStamp) {
    const milliseconds = Math.max(Date.now(), Date.parse(previous) + 1);
    return validStamp(new Date(milliseconds).toISOString());
  }

  function numeric(value, min, max, label, optional, fromForm) {
    if (fromForm && typeof value === 'string') {
      value = value.trim();
      if (value === '') value = null;
      else if (/^\d+$/.test(value)) value = Number(value);
    }
    if (optional && (value === null || (fromForm && value === undefined))) return null;
    demand(Number.isInteger(value) && value >= min && value <= max,
      label + '应为 ' + min + ' 至 ' + max + ' 的整数。');
    return value;
  }

  function fourValues(source, targets, fromForm) {
    demand(isMap(source), targets ? '缺少目标设置。' : '缺少行为记录。');
    const result = {};
    for (const item of metrics) {
      result[item.key] = numeric(source[item.key], targets ? 1 : 0, item.max, item.label, !targets, fromForm);
    }
    return result;
  }

  function shortText(value, limit, label, fromForm) {
    if (fromForm && value == null) return '';
    demand(typeof value === 'string' && value.length <= limit, label + '最多可填写 ' + limit + ' 个字符。');
    return value.trim();
  }

  function createState() {
    const values = Object.fromEntries(metrics.map(item => [item.key, item.defaultTarget]));
    return { version: 1, goals: { values, updatedAt: initialStamp }, entries: {}, reviews: {} };
  }

  function equalValues(a, b) {
    return metrics.every(item => a[item.key] === b[item.key]);
  }

  function saveGoals(state, values) {
    const checked = fourValues(values, true, true);
    if (equalValues(checked, state.goals.values)) return state;
    return { ...state, goals: { values: checked, updatedAt: nextStamp(state.goals.updatedAt) } };
  }

  function readDayInput(input, fromForm) {
    demand(isMap(input), '当天记录格式无效。');
    const values = fourValues(input.values, false, fromForm);
    const energy = numeric(input.energy, 1, 5, '主观精力', true, fromForm);
    const note = shortText(input.note, 500, '当日备注', fromForm);
    demand(note || energy !== null || metrics.some(({ key }) => values[key] !== null),
      '请先填写一项行为、精力或备注。');
    return { values, energy, note };
  }

  function saveEntry(state, date, input) {
    calendarDay(date);
    demand(date <= today(), '请选择今天或更早的日期。');
    const fields = readDayInput(input, true);
    const previous = state.entries[date];
    if (previous && equalValues(fields.values, previous.values) &&
        fields.energy === previous.energy && fields.note === previous.note) return state;
    const entry = { date, ...fields, targets: { ...(previous ? previous.targets : state.goals.values) },
      updatedAt: nextStamp(previous?.updatedAt) };
    return { ...state, entries: { ...state.entries, [date]: entry } };
  }

  function readWeekInput(input, fromForm) {
    demand(isMap(input), '周复盘格式无效。');
    const observation = shortText(input.observation, 1200, '本周观察', fromForm);
    const action = shortText(input.action, 1200, '下周行动', fromForm);
    demand(observation || action, '请填写本周观察或下周行动。');
    return { observation, action };
  }

  function saveReview(state, date, input) {
    const week = monday(date);
    demand(week <= monday(today()), '请选择本周或更早的周次。');
    const fields = readWeekInput(input, true);
    const previous = state.reviews[week];
    if (previous && fields.observation === previous.observation && fields.action === previous.action) return state;
    const review = { week, ...fields, updatedAt: nextStamp(previous?.updatedAt) };
    return { ...state, reviews: { ...state.reviews, [week]: review } };
  }

  function itemScore(value, target) {
    if (!Number.isFinite(value) || value < 0 || !Number.isFinite(target) || target <= 0) return null;
    return Math.min(value / target, 1) * 100;
  }

  function score(entry) {
    if (!entry) return null;
    const points = metrics.map(({ key }) => itemScore(entry.values[key], entry.targets[key]));
    if (points.includes(null)) return null;
    return Math.round(points.reduce((sum, value) => sum + value, 0) / points.length);
  }

  function range(state, endDate, days) {
    demand(Number.isInteger(days) && days > 0 && days <= 366, '时间范围应为 1 至 366 天。');
    return Array.from({ length: days }, (_, index) => {
      const date = shiftDate(endDate, index - days + 1);
      const entry = state.entries[date] || null;
      return { date, entry, score: score(entry) };
    });
  }

  function parseJson(text) {
    demand(typeof text === 'string' && text.length > 0 && text.length <= maxJsonLength, '数据为空或超过大小限制。');
    try {
      return JSON.parse(text.charCodeAt(0) === 0xFEFF ? text.slice(1) : text);
    } catch {
      throw new Error('文件不是有效的 JSON。');
    }
  }

  function checkedState(data) {
    demand(isMap(data) && data.version === 1, '不支持此数据版本。');
    demand(isMap(data.goals) && isMap(data.entries) && isMap(data.reviews), '缺少目标、日记录或周复盘数据。');
    const goals = { values: fourValues(data.goals.values, true, false), updatedAt: validStamp(data.goals.updatedAt) };
    const entries = {};
    const reviews = {};
    for (const [date, record] of Object.entries(data.entries)) {
      calendarDay(date);
      demand(isMap(record) && record.date === date, '日记录与日期不匹配。');
      entries[date] = { date, ...readDayInput(record, false), targets: fourValues(record.targets, true, false),
        updatedAt: validStamp(record.updatedAt) };
    }
    for (const [week, record] of Object.entries(data.reviews)) {
      demand(monday(week) === week && isMap(record) && record.week === week, '周复盘须对应同一周的星期一。');
      reviews[week] = { week, ...readWeekInput(record, false), updatedAt: validStamp(record.updatedAt) };
    }
    return { version: 1, goals, entries, reviews };
  }

  function parseState(text) {
    return checkedState(parseJson(text));
  }

  function exportBackup(state) {
    return JSON.stringify({ format: backupFormat, version: 1, exportedAt: new Date().toISOString(), data: state });
  }

  function importBackup(state, text) {
    const file = parseJson(text);
    demand(isMap(file) && file.format === backupFormat && file.version === 1, '请选择日衡导出的第 1 版 JSON 备份。');
    validStamp(file.exportedAt);
    const incoming = checkedState(file.data);
    const result = { state: { ...state, entries: { ...state.entries }, reviews: { ...state.reviews } },
      added: 0, updated: 0, kept: 0 };

    function choose(existing, candidate) {
      if (!existing) {
        result.added++;
        return candidate;
      }
      if (candidate.updatedAt > existing.updatedAt) {
        result.updated++;
        return candidate;
      }
      result.kept++;
      return existing;
    }

    result.state.goals = choose(state.goals, incoming.goals);
    for (const kind of ['entries', 'reviews']) {
      for (const [key, record] of Object.entries(incoming[kind])) {
        result.state[kind][key] = choose(state[kind][key], record);
      }
    }
    return result;
  }

  const api = Object.freeze({ metrics, today, shiftDate, monday, score, itemScore, range,
    createState, saveGoals, saveEntry, saveReview, exportBackup, importBackup, parseState });
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.DayModel = api;
})(typeof window !== 'undefined' ? window : globalThis);
