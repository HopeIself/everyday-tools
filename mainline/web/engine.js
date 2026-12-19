'use strict'
const Engine = (() => {
  const pad = (n) => String(n).padStart(2, '0'),
    date = (d = new Date()) => [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join('-')
  const day = (k) => new Date(k + 'T12:00:00'),
    add = (k, n) => {
      const d = day(k)
      d.setDate(d.getDate() + n)
      return date(d)
    }
  const time = (n) => pad(Math.floor(n / 60)) + ':' + pad(n % 60),
    min = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3)),
    at = (k, n) => +new Date(k + 'T' + time(n) + ':00')
  const id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 9)
  const step = (title, first, proof, mins = 25) => ({ id: id(), title, first, proof, mins })
  const initial = () => ({
    v: 1,
    goal: '示例 · 完成一个小项目',
    week: '整理一份可以分享的入门指南',
    steps: [
      step('确定读者', '新建文档，写出读者想解决的问题。', '一句话说明阅读目标'),
      step('列出提纲', '把过程拆成三步。', '三个小标题'),
      step('补充示例', '挑最难的一步，写一个例子。', '一组输入与结果'),
      step('完成草稿', '在每个标题下写一段说明。', '一份完整草稿'),
      step('检查可用性', '照着自己的说明从头试一次。', '一份修订记录'),
    ],
    days: {},
    busy: [],
    inbox: [],
    prefs: {
      from: '09:00',
      to: '12:00',
      from2: '14:00',
      to2: '17:00',
      review: '20:00',
      weekend: false,
      intensity: 2,
      mute: false,
    },
  })
  const prefsOk = (p) =>
    p &&
    ['from', 'to', 'from2', 'to2', 'review'].every((x) => /^([01]\d|2[0-3]):[0-5]\d$/.test(p[x])) &&
    min(p.from) + 5 <= min(p.to) &&
    p.to <= p.from2 &&
    min(p.from2) + 5 <= min(p.to2) &&
    p.to2 <= p.review &&
    p.review <= '23:59' &&
    [0, 1, 2].includes(p.intensity) &&
    typeof p.weekend === 'boolean' &&
    typeof p.mute === 'boolean'
  const work = (s, k) => s.prefs.weekend || ![0, 6].includes(day(k).getDay())
  function slots(s, k, lower = 0) {
    if (!work(s, k)) return []
    const p = s.prefs
    let a = [
      [min(p.from), min(p.to)],
      [min(p.from2), min(p.to2)],
    ]
    for (const b of s.busy.filter((x) => x.date === k)) {
      a = a
        .flatMap(([l, r]) => [
          [l, Math.min(r, min(b.from))],
          [Math.max(l, min(b.to)), r],
        ])
        .filter(([l, r]) => l < r)
    }
    return a.map(([l, r]) => [Math.max(lower, l), r]).filter(([l, r]) => r - l >= 5)
  }
  function estimate(s, t) {
    const obs = Object.values(s.days)
      .filter((d) => d.state === 'done' && d.task.mins === t.mins)
      .map((d) => Math.round(seconds(d) / 60))
      .filter((v) => v >= 5 && v <= 100)
      .sort((a, b) => a - b)
    return obs.length >= 3
      ? Math.min(90, Math.round((obs[Math.floor(obs.length / 2)] + t.mins) / 2))
      : t.mins
  }
  function slot(s, k, t, lower = 0) {
    const all = slots(s, k, lower),
      duration = estimate(s, t)
    const pair = all.find(([l, r]) => r - l >= duration) || all[0]
    if (!pair) return null
    const [start, r] = pair
    return { start, end: Math.min(r, start + duration), limit: r, short: r - start < duration }
  }
  const remaining = (s) =>
    s.steps.filter((t) => !Object.values(s.days).some((d) => d.state === 'done' && d.task.id === t.id))
  const seconds = (d, now = Date.now()) =>
    Math.floor(
      ((d?.spans || []).reduce((sum, [a, b]) => sum + (b - a), 0) +
        (d?.running ? Math.max(0, Math.min(now, d.stopAt) - d.running) : 0)) /
        1000,
    )
  function stop(d, n) {
    if (d.running) {
      if (n > d.running) d.spans.push([d.running, Math.min(n, d.stopAt)])
      d.running = 0
    }
  }
  function note(d, n, type, text = '') {
    d.events.push({ n, type, text })
  }
  function move(s, k, d, lower) {
    const p = slot(s, k, d.task, lower)
    if (p) {
      Object.assign(d, p)
      d.state = 'later'
    } else {
      d.state = 'next'
    }
  }
  function today(s, now = Date.now()) {
    const k = date(new Date(now))
    for (const [key, d] of Object.entries(s.days)) {
      if (d.running && (key < k || now >= d.stopAt)) {
        stop(d, d.stopAt)
        d.state = 'pause'
        d.resume = d.resume || d.task.first
        note(d, d.stopAt, '到时停表')
      }
    }
    if (!s.days[k]) {
      const t = remaining(s)[0],
        p = t && slot(s, k, t)
      if (!p) return null
      const prev = Object.keys(s.days)
        .sort()
        .reverse()
        .find((key) => key < k && s.days[key].task.id === t.id)
      const old = s.days[prev]
      const lastKey = Object.keys(s.days)
        .sort()
        .reverse()
        .find((key) => key < k)
      const carry =
        s.days[lastKey]?.state === 'done' && s.days[lastKey].nextId === t.id
          ? s.days[lastKey]?.nextFirst
          : ''
      s.days[k] = {
        task: { ...t },
        state: old?.state === 'proof' ? 'proof' : 'ready',
        ...p,
        original: p.start,
        spans: [],
        events: [],
        running: 0,
        resume: old?.resume || carry || '',
        progress: old?.progress || '',
        reason: '',
        evidence: '',
        lost: 0,
      }
    }
    const d = s.days[k]
    if (['ready', 'later'].includes(d.state) && now >= at(k, d.end)) {
      d.anchor = d.anchor ?? d.start
      move(s, k, d, Math.ceil((now - at(k, 0)) / 60000))
      note(d, now, '自动重排')
    }
    return d
  }
  function action(s, type, data = {}, now = Date.now()) {
    const d = today(s, now),
      k = date(new Date(now))
    if (!d || d.state === 'done') return
    let m = Math.floor((now - at(k, 0)) / 60000)
    if (type === 'start') {
      if (d.running || d.state === 'proof') return
      const window = slots(s, k).find(([a, b]) => a <= m && b > m)
      if (!window && (!data.manual || m >= min(s.prefs.to2) || m < 360)) return false
      if (!window && s.busy.some((b) => b.date === k && min(b.from) <= m && min(b.to) > m)) return false
      const cap = window
        ? window[1]
        : Math.min(
            min(s.prefs.to2),
            ...s.busy.filter((b) => b.date === k && min(b.from) > m).map((b) => min(b.from)),
          )
      if (!d.firstStart) {
        d.firstStart = now
        d.scheduled = d.anchor ?? d.start
      }
      d.running = now
      d.state = 'active'
      d.stopAt = Math.min(at(k, cap), now + estimate(s, d.task) * 60000)
      d.start = m
      d.end = Math.floor((d.stopAt - at(k, 0)) / 60000)
      note(d, now, '开始')
      return true
    }
    if (type === 'done' && !data.text?.trim()) type = 'proof'
    stop(d, now)
    if (type === 'done') {
      d.evidence = data.text.trim()
      d.state = 'done'
      d.doneAt = now
      d.nextId = remaining(s)[0]?.id || ''
      d.nextFirst = remaining(s)[0]?.first || ''
    }
    if (type === 'proof') {
      d.state = 'proof'
    }
    if (['pause', 'stuck', 'later'].includes(type)) {
      d.reason = data.reason || { pause: '临时中断', stuck: '遇到困难', later: '调整时间' }[type]
      d.progress = data.progress || d.progress
      d.resume =
        data.resume ||
        (type === 'stuck'
          ? '用两分钟写下最不确定的一点，找出一处可以核对的材料。'
          : d.resume || d.task.first)
      d.state = type
      if (type === 'later') {
        move(s, k, d, Math.max(m + 1, data.lower || m + 15))
        d.anchor = d.start
      }
    }
    note(d, now, type, d.reason)
  }
  function adjust(s, now = Date.now()) {
    const k = date(new Date(now)),
      d = s.days[k]
    if (!d) return today(s, now)
    if (['done', 'proof'].includes(d.state)) return d
    const m = Math.ceil((now - at(k, 0)) / 60000)
    if (d.running) {
      const cur = slots(s, k).find(([a, b]) => a <= m && m < b)
      if (cur) {
        if (at(k, cur[1]) < d.stopAt) {
          d.stopAt = at(k, cur[1])
          d.end = cur[1]
          note(d, now, '遇到临时安排，提前检查')
        }
        return d
      }
      stop(d, now)
      d.reason = '日程变化'
      d.resume = d.resume || d.task.first
    }
    move(s, k, d, m)
    d.anchor = d.start
    note(d, now, '重排')
    return d
  }
  function next(s, k) {
    const t = remaining(s)[0]
    if (!t) return null
    for (let i = 1; i <= 366; i++) {
      const key = add(k, i),
        p = slot(s, key, t)
      if (p) return { key, ...p, task: t }
    }
    return null
  }
  function alarmPlan(s, now = Date.now()) {
    const k = date(new Date(now)),
      d = today(s, now),
      p = s.prefs,
      alarms = []
    const put = (key, m, kind, body) => {
      if (at(key, m) > now) alarms.push({ when: key + 'T' + time(m), kind, body })
    }
    let first = remaining(s)[0]
    if (!p.mute)
      for (let i = 0; i < 22; i++) {
        const key = add(k, i),
          cur = i === 0 ? d : null
        if (!work(s, key)) continue
        const win = cur || (first && slot(s, key, first))
        if (win && !['done', 'proof', 'next', 'active', 'pause', 'stuck'].includes(cur?.state)) {
          put(
            key,
            win.start,
            'start',
            cur?.resume || cur?.task.first || '打开今日执行表，从上次的断点继续。',
          )
        }
        if (win && p.intensity === 2 && !['next', 'done', 'proof'].includes(cur?.state)) {
          if (cur?.running) {
            const end = new Date(cur.stopAt)
            alarms.push({
              when:
                key +
                'T' +
                time(win.end) +
                ':' +
                pad(end.getSeconds()) +
                '.' +
                String(end.getMilliseconds()).padStart(3, '0'),
              kind: 'check',
              body: cur.task.proof,
            })
          } else put(key, win.end, 'check', cur?.task.proof || '记下本段产出或回来第一步。')
        }
        if (p.intensity >= 1) put(key, min(p.review), 'review', '留下一条实际产出，确认下一步。')
      }
    return {
      alarms,
      day: k,
      heading: d ? states[d.state] + ' · ' + time(d.start) + ' – ' + time(d.end) : '主线',
      task: d
        ? d.state === 'done'
          ? '今日已交付，查看复盘'
          : d.state === 'next'
            ? '今天收工，已顺延'
            : d.resume || d.task.title
        : work(s, k)
          ? '查看下一步'
          : '今天留给自己',
      prefs: p,
    }
  }
  const states = {
    ready: '待开始',
    active: '专注中',
    pause: '已暂停',
    stuck: '卡住了',
    later: '已重排',
    next: '已顺延',
    proof: '待补证据',
    done: '已交付',
  }
  const started = (d) =>
    !!(
      d &&
      (d.running ||
        d.progress ||
        d.state === 'proof' ||
        d.events.some((e) => !['自动重排', '重排'].includes(e.type)))
    )
  const validDate = (k) => /^\d{4}-\d\d-\d\d$/.test(k) && date(day(k)) === k
  const text = (x) => typeof x === 'string' && x.length <= 10000
  const ident = (x) => typeof x === 'string' && /^[a-zA-Z0-9_-]{1,90}$/.test(x)
  const hm = (x) => typeof x === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(x)
  const taskOk = (t) =>
    t &&
    ident(t.id) &&
    [t.id, t.title, t.first, t.proof].every((x) => text(x) && x.trim()) &&
    Number.isInteger(t.mins) &&
    t.mins >= 5 &&
    t.mins <= 120
  function valid(s) {
    try {
      return (
        s.v === 1 &&
        text(s.goal) &&
        text(s.week) &&
        prefsOk(s.prefs) &&
        s.steps.length > 0 &&
        s.steps.every(taskOk) &&
        new Set(s.steps.map((t) => t.id)).size === s.steps.length &&
        s.busy.every(
          (b) =>
            validDate(b.date) && hm(b.from) && hm(b.to) && b.from < b.to && text(b.title) && ident(b.id),
        ) &&
        s.inbox.every((i) => ident(i.id) && text(i.text) && text(i.kind) && Number.isFinite(i.n)) &&
        !Array.isArray(s.days) &&
        typeof s.days === 'object' &&
        Object.entries(s.days).every(
          ([k, d]) =>
            validDate(k) &&
            taskOk(d.task) &&
            Object.prototype.hasOwnProperty.call(states, d.state) &&
            typeof d.state === 'string' &&
            d.start <= d.end &&
            (d.state !== 'done' || !!d.evidence.trim()) &&
            [d.start, d.end, d.original].every((x) => Number.isInteger(x) && x >= 0 && x < 1440) &&
            [d.progress, d.resume, d.evidence, d.reason].every(text) &&
            Number.isFinite(d.lost) &&
            d.lost >= 0 &&
            d.lost <= 1440 &&
            !!d.running === (d.state === 'active') &&
            (!d.running ||
              (Number.isFinite(d.running) &&
                Number.isFinite(d.stopAt) &&
                d.running < d.stopAt &&
                d.stopAt - d.running <= 86400000)) &&
            d.events.every((e) => text(e.type) && Number.isFinite(e.n)) &&
            d.spans.every(
              ([a, b], idx) =>
                Number.isFinite(a) &&
                Number.isFinite(b) &&
                a <= b &&
                b - a <= 86400000 &&
                (!idx || d.spans[idx - 1][1] <= a),
            ),
        )
      )
    } catch {
      return false
    }
  }
  return {
    started,
    date,
    add,
    day,
    time,
    min,
    at,
    id,
    step,
    initial,
    prefsOk,
    work,
    slots,
    slot,
    estimate,
    remaining,
    seconds,
    stop,
    note,
    move,
    today,
    action,
    adjust,
    next,
    alarmPlan,
    states,
    validDate,
    valid,
    taskOk,
  }
})()
if (typeof module !== 'undefined') module.exports = Engine
