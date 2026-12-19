'use strict'
const E = Engine,
  $ = (id) => document.getElementById(id),
  H = window.Host,
  main = $('main'),
  sheet = $('sheet')
const esc = (v) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  )
const icon = (k, size = 20) =>
  '<svg aria-hidden="true" width="' +
  size +
  '" height="' +
  size +
  '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">' +
  icons[k] +
  '</svg>'
const btn = (a, t, i = '', cl = '') =>
  '<button type="button" data-a="' +
  esc(a) +
  '" class="' +
  cl +
  '" aria-label="' +
  esc(t || a) +
  '">' +
  (i ? icon(i) : '') +
  esc(t) +
  '</button>'
const cell = (a, t, sub, i, tag = '') =>
  '<button class="cell" data-a="' +
  esc(a) +
  '"><span class="bubble">' +
  icon(i) +
  '</span><span class="grow">' +
  esc(t) +
  '<small>' +
  esc(sub) +
  '</small></span>' +
  tag +
  icon('ChevronRight', 17) +
  '</button>'
const cap = (t, b = '') => '<div class="cap"><h2>' + esc(t) + '</h2>' + b + '</div>'
const badge = (t, cl = '') => '<span class="chip ' + cl + '">' + esc(t) + '</span>'
const box = (v, cl = '') => '<section class="box ' + cl + '">' + v + '</section>'
const row = (...a) => '<div class="btns">' + a.join('') + '</div>'
const field = (id, t, v = '', type = 'text', ph = '') =>
  '<label>' +
  esc(t) +
  (type === 'area'
    ? '<textarea maxlength="8000" placeholder="' +
      esc(ph) +
      '" id="' +
      id +
      '">' +
      esc(v) +
      '</textarea>'
    : '<input autocomplete="off" id="' +
      id +
      '" value="' +
      esc(v) +
      '" type="' +
      type +
      '" placeholder="' +
      esc(ph) +
      '" maxlength="500">') +
  '</label>'
const choice = (id, t, c) =>
  '<label class="choice"><input type="checkbox" id="' +
  id +
  '" ' +
  (c ? 'checked' : '') +
  '>' +
  esc(t) +
  '</label>'
const select = (id, t, items, v) =>
  '<label>' +
  t +
  '<select id="' +
  id +
  '">' +
  items
    .map(
      ([k, n]) => '<option value="' + k + '" ' + (v == k ? 'selected' : '') + '>' + esc(n) + '</option>',
    )
    .join('') +
  '</select></label>'
const val = (id) => $(id).value.trim(),
  tip = (t) => '<p class="tip">' + esc(t) + '</p>',
  sub = (t) => '<p class="sub long">' + esc(t) + '</p>'
const info = () => (H ? JSON.parse(H.info()) : { notify: true, exact: true })
const short = (k) => Number(k.slice(5, 7)) + '月' + Number(k.slice(-2)) + '日',
  weekday = (k) => '周' + '日一二三四五六'[E.day(k).getDay()]
let s,
  tab = 'today',
  k,
  d,
  viewDate = E.date(),
  all = false,
  toastTimer,
  owner = '',
  draft,
  backup,
  readonly = false
function toast(t) {
  const el = $('toast')
  clearTimeout(toastTimer)
  ;(sheet.open ? sheet : document.body).append(el)
  el.textContent = t
  toastTimer = setTimeout(() => {
    el.textContent = ''
  }, 3100)
}
function closeSheet() {
  document.body.append($('toast'))
  $('toast').textContent = ''
  sheet.close()
  sheet.innerHTML = ''
  owner = ''
}
function modal(t, html, name = '') {
  closeSheet()
  owner = name
  sheet.innerHTML =
    '<div class="sheethead between"><h2>' +
    esc(t) +
    '</h2>' +
    btn('close', '', 'X') +
    '</div><div class="content">' +
    html +
    '</div>'
  sheet.showModal()
  sheet.scrollTop = 0
}
function load() {
  const raw = H ? H.read() : localStorage.mainline
  if (!raw) return E.initial()
  try {
    const obj = JSON.parse(raw)
    if (E.valid(obj)) return obj
  } catch {}
  readonly = true
  return E.initial()
}
function save() {
  if (readonly) return
  try {
    const plan = E.alarmPlan(s),
      data = JSON.stringify(s)
    if (!E.valid(s)) throw Error('schema')
    if (H) {
      if (!H.save(data, JSON.stringify(plan))) throw Error('save')
    } else localStorage.mainline = data
  } catch {
    toast('未能保存，请立即导出备份并检查存储空间')
    return false
  }
  return true
}
function navigate(name) {
  closeSheet()
  tab = name
  viewDate = E.date()
  render()
  window.scrollTo(0, 0)
}
function commit(t = '') {
  closeSheet()
  render()
  if (H) H.system('clear')
  if (t) toast(t)
}
function render() {
  if (readonly) {
    main.innerHTML = box(
      '<h2>暂时无法读取记录</h2>' +
        sub('已停止自动写入，请用上一个快照或备份恢复。') +
        btn('previous', '检查上次快照', 'History', 'soft full') +
        btn('restore', '从文件恢复', 'Upload', 'primary full'),
    )
    return
  }
  k = E.date()
  d = E.today(s)
  const raw = JSON.stringify(s)
  if (raw !== render.saved) {
    if (save()) render.saved = raw
  }
  const a = info(),
    titles = { today: '今日执行表', plan: '主线计划', review: '执行复盘', settings: '设置' }
  const subtitles = {
    today: short(k) + '  ·  星期' + weekday(k)[1],
    plan: '从长期方向到下一步',
    review: '用实际产出看进展',
    settings: '主线   /   1.0.0',
  }
  const bell =
    '<button class="circle" aria-label="提醒设置" data-a="notify">' +
    icon(!a.notify || s.prefs.mute ? 'BellOff' : 'Bell', 21) +
    (!a.notify && !s.prefs.mute ? '<span class="dot"></span>' : '') +
    '</button>'
  main.innerHTML =
    '<header><div><h1>' +
    titles[tab] +
    '</h1><div class="sub">' +
    subtitles[tab] +
    '</div></div>' +
    (tab === 'today'
      ? bell
      : tab === 'plan'
        ? btn('editGoal', '', 'Pencil', 'circle')
        : tab === 'review'
          ? btn('exportMD', '', 'Download', 'circle')
          : '') +
    '</header>' +
    { today: todayPage, plan: planPage, review: reviewPage, settings: settingsPage }[tab]()
  $('nav').innerHTML = [
    ['today', '今日', 'Compass'],
    ['plan', '计划', 'CalendarDays'],
    ['review', '复盘', 'ChartColumn'],
    ['settings', '设置', 'SlidersHorizontal'],
  ]
    .map(
      ([id, t, i]) =>
        '<button data-a="' +
        id +
        '" class="' +
        (tab === id ? 'sel' : '') +
        '"><span>' +
        icon(i, 22) +
        '</span>' +
        t +
        '</button>',
    )
    .join('')
  tick()
}
function tick() {
  if ($('timer') && d) {
    const sec = E.seconds(d),
      f = (n) => String(n).padStart(2, '0')
    $('timer').textContent = f(Math.floor(sec / 60)) + ':' + f(sec % 60)
  }
}
function todayPage() {
  const done = d?.state === 'done',
    active = d?.running,
    proof = d?.state === 'proof',
    next = d?.state === 'next',
    n = E.next(s, k),
    rest = !E.work(s, k)
  const title = done
    ? '今天的主线已交付'
    : d
      ? d.task.title
      : rest
        ? '今天留给自己'
        : n
          ? '今天没有空档'
          : '本轮计划已收尾'
  const first = done
    ? n
      ? '下一步 · ' + n.task.title
      : '去复盘看看本周的产出。'
    : d
      ? d.resume || d.task.first
      : n
        ? short(n.key) + ' ' + E.time(n.start) + '  ' + n.task.title
        : '准备好后，更新下一阶段的目标。'
  const label = d
    ? E.states[d.state] +
      '　' +
      (next && n ? short(n.key) + ' ' + E.time(n.start) : E.time(d.start) + ' – ' + E.time(d.end))
    : rest
      ? '休息日'
      : '今日主线'
  let CTA = done
    ? btn('review', '查看复盘', 'CheckCheck', 'primary')
    : !d
      ? btn('plan', '查看计划', 'CalendarDays', 'primary')
      : proof
        ? btn('finish', '补充产出', 'NotebookPen', 'primary')
        : next
          ? btn('schedule', '调整安排', 'CalendarClock', 'primary')
          : btn(
              active ? 'pause' : 'start',
              active ? '暂停' : d.firstStart ? '继续专注' : '开始专注',
              active ? 'Pause' : 'Play',
              'primary',
            )
  if (d && !done && !proof) CTA += btn('finish', '完成', 'Check', 'ghost')
  const standard = d ? (done ? d.evidence : d.task.proof) : ''
  const head =
    '<section class="hero"><div class="land"><div class="eyebrow">' +
    icon('Mountain', 17) +
    esc(label) +
    '</div><h1>' +
    esc(title) +
    '</h1><p>' +
    esc(first) +
    '</p>' +
    (active ? '<div class="timer" id="timer"></div>' : '') +
    '</div><div class="artbottom">' +
    (standard
      ? '<div class="proof">' +
        icon(done ? 'CircleCheck' : 'Target', 18) +
        '<div><span>' +
        (done ? '本人提交' : d.short ? '短时段先留断点 · 最终标准' : '完成标准') +
        '</span>' +
        esc(standard) +
        '</div></div>'
      : '') +
    row(CTA) +
    '</div></section>'
  const quick =
    '<div class="quick">' +
    (d && !done && !proof
      ? btn('pause', '被打断', 'CirclePause') +
        btn('stuck', '卡住', 'CircleHelp') +
        btn('delay', '延后', 'Clock3')
      : btn('busy', '临时安排', 'CalendarPlus') + btn('idea', '拆解计划', 'Sparkles')) +
    btn('capture', '记琐事', 'Inbox') +
    '</div>'
  const notices =
    !info().notify && !s.prefs.mute
      ? box(cell('notify', '开启主动提醒', '允许系统发送开工和验收通知', 'Bell'), 'cells')
      : ''
  const pending = s.inbox.filter((i) => !i.done).length
  return (
    head +
    quick +
    (d?.progress && !done ? tip('上次做到 · ' + d.progress) : '') +
    cap(
      '今日安排',
      btn('expand', all ? '收起' : '展开可用时段', all ? 'ChevronLeft' : 'ChevronDown', 'tiny'),
    ) +
    timeline() +
    notices +
    box(
      cell(
        'inbox',
        '琐事收件箱',
        pending ? pending + ' 件待处理 · 必要事项留到收尾时段' : '先记下来，留到合适的时间再处理',
        'Inbox',
      ) + cell('busy', '临时安排', '占用时间后自动调整主线', 'CalendarPlus'),
      'cells',
    )
  )
}
function timeline() {
  let list = []
  if (d && d.state !== 'next')
    list.push([
      d.start,
      d.end,
      d.task.title,
      d.state === 'next' ? '接到下个工作日' : d.task.proof,
      E.states[d.state],
      true,
    ])
  if (!s.prefs.mute && s.prefs.intensity && E.work(s, k))
    list.push([E.min(s.prefs.review), null, '晚间验收', '确认产出与下次第一步', '复盘'])
  for (const b of s.busy.filter((x) => x.date === k))
    list.push([E.min(b.from), E.min(b.to), b.title, '已避开此时段', '占用'])
  if (all && E.work(s, k)) {
    for (const [a, b] of E.slots(s, k)) {
      if (!d || d.state === 'next' || d.end <= a || d.start >= b)
        list.push([a, b, '可用时段', '按需继续同一主线', '可用'])
      else {
        if (d.start - a >= 5) list.push([a, d.start, '可用时段', '', '可用'])
        if (b - d.end >= 5) list.push([d.end, b, '自由安排', '可继续同一主线，也可以休息', '可用'])
      }
    }
  }
  list.sort((a, b) => a[0] - b[0])
  return box(
    list.length
      ? list
          .map(
            ([a, b, name, desc, tag, on]) =>
              '<div class="cell"><div class="when">' +
              E.time(a) +
              (b ? '<small>' + E.time(b) + '</small>' : '') +
              '</div><div class="pin ' +
              (on ? 'on' : '') +
              '"></div><div class="grow">' +
              esc(name) +
              (all && desc ? '<small>' + esc(desc) + '</small>' : '') +
              '</div>' +
              badge(tag, on ? '' : 'gray') +
              '</div>',
          )
          .join('')
      : sub('今天没有计划任务。'),
    'timeline',
  )
}
function planPage() {
  const left = E.remaining(s),
    busy = s.busy
      .filter((b) => b.date >= k)
      .sort((a, b) => (a.date + a.from).localeCompare(b.date + b.from))
  return (
    box(
      badge('长期方向') +
        '<h2 style="margin:9px 0">' +
        esc(s.goal) +
        '</h2>' +
        sub('本周里程碑') +
        '<h3>' +
        esc(s.week) +
        '</h3>' +
        row(btn('idea', '计划拆解', 'Sparkles', 'soft'), btn('newTask', '添加动作', 'Plus', 'primary')),
    ) +
    cap('行动顺序', badge(s.steps.length - left.length + ' / ' + s.steps.length + ' 已交付')) +
    box(
      s.steps
        .map((t, i) =>
          cell(
            'edit:' + i,
            t.title,
            (!left.includes(t) ? '已交付' : E.estimate(s, t) + ' 分钟') + ' · ' + t.proof,
            !left.includes(t) ? 'CircleCheck' : left[0] === t ? 'Target' : 'CircleDot',
          ),
        )
        .join(''),
      'cells',
    ) +
    cap('固定与临时安排', btn('busy', '加安排', 'Plus', 'tiny')) +
    box(
      cell(
        'schedule',
        '专注时段',
        s.prefs.from + ' – ' + s.prefs.to + '　' + s.prefs.from2 + ' – ' + s.prefs.to2,
        'Clock3',
      ) +
        busy
          .map((b) =>
            cell(
              'removeBusy:' + b.id,
              b.title,
              short(b.date) + ' ' + b.from + ' – ' + b.to,
              'CalendarClock',
            ),
          )
          .join('') +
        cell('calendar', '从日历文件添加占用', '导入一次，确认后重排', 'CalendarPlus'),
      'cells',
    ) +
    sub('自动沿用未完成的动作。交付后，下一项进入下个可用工作日。点动作可修改或提前。')
  )
}
const duration = (n) =>
  n >= 3600
    ? Math.floor(n / 3600) + ' 时 ' + Math.floor((n % 3600) / 60) + ' 分'
    : Math.floor(n / 60) + ' 分'
const clock = (n) => new Date(n).toTimeString().slice(0, 5)
function summary(key) {
  const x = s.days[key],
    n = key === k ? E.next(s, k) : null
  if (!x) return E.work(s, key) ? '还没有执行记录' : '休息日，没有计划任务'
  const follow = n
    ? x.state === 'done'
      ? (x.nextId === n.task.id && x.nextFirst) || n.task.first
      : x.resume || n.task.first
    : x.nextFirst || x.resume || ''
  return (
    (x.evidence
      ? '已交付 · ' + x.evidence
      : x.progress
        ? '已记录进展 · ' + x.progress
        : '尚无交付证据') +
    (x.reason ? '\n遇到 · ' + x.reason : '') +
    (follow ? '\n下次先做 · ' + follow : '')
  )
}
function reviewPage() {
  const keys = Array.from({ length: 7 }, (_, j) => E.add(k, j - 6)),
    days = keys.map((x) => s.days[x]).filter(Boolean)
  const total = days.reduce((n, x) => n + E.seconds(x), 0),
    starts = days.filter((x) => x.firstStart)
  const delay = starts.map((x) =>
    Math.max(0, Math.round((x.firstStart - E.at(E.date(new Date(x.firstStart)), x.scheduled)) / 60000)),
  )
  const avg = delay.length ? Math.round(delay.reduce((a, b) => a + b, 0) / delay.length) + ' 分' : '—'
  const pauses = days.reduce(
    (n, x) => n + x.events.filter((t) => ['pause', 'stuck'].includes(t.type)).length,
    0,
  )
  const complete = days.filter((x) => x.state === 'done').length
  const lost = days.filter((x) => x.lostKnown)
  const x = s.days[viewDate]
  const strip =
    '<div class="strip">' +
    keys
      .map(
        (key) =>
          '<button data-a="date:' +
          key +
          '" class="' +
          (key === viewDate ? 'sel' : '') +
          '"><small>' +
          weekday(key) +
          '</small>' +
          Number(key.slice(-2)) +
          '<span class="mark ' +
          (s.days[key]?.evidence ? 'yes' : '') +
          '"></span></button>',
      )
      .join('') +
    '</div>'
  return (
    strip +
    box(
      '<div class="between"><h2>' +
        short(viewDate) +
        ' · ' +
        esc(x?.task.title || '当天记录') +
        '</h2>' +
        (x ? badge(E.states[x.state]) : '') +
        '</div><p class="long">' +
        esc(summary(viewDate)) +
        '</p>' +
        (x
          ? sub(
              '专注 ' +
                duration(E.seconds(x)) +
                '　' +
                (x.firstStart ? clock(x.firstStart) + ' 开始' : '无开始记录'),
            )
          : '') +
        (viewDate === k && d
          ? row(
              btn('journal', '补充复盘', 'Pencil', 'soft'),
              btn('finish', d.evidence ? '修订产出' : '记录产出', 'NotebookPen', 'primary'),
            )
          : '') +
        (x?.events.length
          ? '<details style="margin-top:15px"><summary>执行记录</summary>' +
            x.events
              .map((e) =>
                sub(
                  clock(e.n) +
                    '　' +
                    ({ pause: '被打断', done: '交付', proof: '待补证据', later: '延后', stuck: '卡住' }[
                      e.type
                    ] || e.type),
                ),
              )
              .join('') +
            '</details>'
          : ''),
    ) +
    cap('最近 7 天', btn('history', '全部记录', 'History', 'tiny')) +
    box(
      [
        ['主线专注', duration(total)],
        ['已交付 / 记录日', complete + ' / ' + days.length],
        ['平均启动延迟', avg],
        ['中断和卡住', pauses + ' 次'],
        ['琐事占用', lost.length ? lost.reduce((n, x) => n + x.lost, 0) + ' 分' : '—'],
        ['记录的琐事', s.inbox.filter((i) => keys.includes(E.date(new Date(i.n)))).length + ' 件'],
      ]
        .map(([t, v]) => '<div><small>' + t + '</small><b>' + v + '</b></div>')
        .join(''),
      'metrics',
    ) +
    sub(
      '仅统计已记录的日期。启动延迟按首次开始与当时计划的差计算，提前按零计。计时到检查点自动停止。产出由本人提交。',
    )
  )
}
function settingsPage() {
  const a = info()
  return (
    cap('提醒与作息') +
    box(
      cell(
        'notify',
        '主动提醒',
        s.prefs.mute
          ? '已暂停'
          : a.notify
            ? a.exact
              ? '已开启 · 可精确定时'
              : '已开启 · 系统可能延迟'
            : '尚未允许系统通知',
        'Bell',
      ) +
        cell(
          'schedule',
          '作息与督导强度',
          s.prefs.weekend ? '每天执行' : '周末自由 · 工作日执行',
          'CalendarClock',
        ) +
        cell('widget', '添加桌面小组件', '显示当前动作与状态', 'Compass'),
      'cells',
    ) +
    cap('计划与资料') +
    box(
        cell('idea', '生成或导入计划', '预览动作，确认后采用', 'ListChecks') +
        cell('exportMD', '导出执行报告', 'Markdown · 可保存到笔记目录', 'FileText') +
        cell('export', '完整备份', 'JSON · 含计划和记录', 'Download') +
        cell('restore', '从备份恢复', '查看摘要后再替换', 'Upload') +
        cell('previous', '上一次快照', '检查最近一次写入前的状态', 'History'),
      'cells',
    ) +
    tip(
      '数据保存在本机。应用不连接模型服务。复制、分享或导出之前请检查内容。不会监视其他应用。卸载前请先导出备份。',
    ) +
    sub('主线 1.1.0　·　界面图标来自 Lucide')
  )
}
function action(type, data = {}) {
  const ok = E.action(s, type, data)
  if (ok === false) {
    return modal(
      '当前在计划时段外',
      tip('请避开已占用的时间。今天的工作结束后不再加排。') +
        btn('manual', '现在有空，提前开始', 'Play', 'primary full') +
        btn('schedule', '调整作息', 'Clock3', 'soft full'),
    )
  }
  commit(type === 'later' || d?.state === 'next' ? '已按可用时段重排' : '')
}
function notify() {
  const a = info()
  modal(
    '主动提醒',
    tip(
      s.prefs.mute
        ? '日程提醒已暂停'
        : a.notify
          ? '系统通知已允许。' + (a.exact ? '可使用精确定时。' : '非精确模式可能延迟。')
          : '请允许通知，才能在后台收到提醒。',
    ) +
      sub('下一次　' + (a.next?.replace('T', ' ').slice(0, 19) || '暂无')) +
      sub('上一次　' + (a.last?.replace('T', ' ') || '暂无回调记录')) +
      btn('permission', a.notify ? '系统通知设置' : '允许通知', 'Bell', 'primary full') +
      (!a.exact ? btn('exact', '允许闹钟和提醒', 'AlarmClock', 'soft full') : '') +
      btn('test', '12 秒后发测试通知', 'Timer', 'soft full') +
      btn('details', '系统应用设置', 'Settings', 'soft full') +
      btn('schedule', '作息、强度与暂停', 'SlidersHorizontal', 'soft full') +
      sub(
        '测试时返回桌面等待。若漏收提醒，请检查自启动、锁屏通知和省电限制。系统休眠、强停或撤权都可能影响提醒。',
      ),
    'notify',
  )
}
function schedule() {
  const p = s.prefs
  modal(
    '作息与督导强度',
    row(field('from', '第一段开始', p.from, 'time'), field('to', '结束', p.to, 'time')) +
      row(field('from2', '第二段开始', p.from2, 'time'), field('to2', '收工', p.to2, 'time')) +
      field('reviewAt', '晚间验收', p.review, 'time') +
      select(
        'intensity',
        '提醒强度',
        [
          [2, '开工、阶段检查、晚间验收'],
          [1, '开工和晚间验收'],
          [0, '仅开工'],
        ],
        p.intensity,
      ) +
      choice('weekend', '周末也安排主线', p.weekend) +
      choice('mute', '暂停全部日程提醒', p.mute) +
      btn('saveSchedule', '保存作息', 'Check', 'primary full'),
  )
}
function inbox() {
  const items = [...s.inbox].reverse()
  modal(
    '琐事收件箱',
    btn('capture', '记一件事', 'Plus', 'primary full') +
      (items.length
        ? items
            .sort((a, b) => +a.done - +b.done)
            .map((i) =>
              cell(
                'toggle:' + i.id,
                i.text,
                i.done ? '已处理' : i.kind + ' · ' + short(E.date(new Date(i.n))),
                i.done ? 'CircleCheck' : 'CircleDot',
              ),
            )
            .join('')
        : tip('先记下来，结束当前主线后再集中处理。')),
  )
}
function editor(i) {
  const t = s.steps[i] || {}
  const finished = t.id && !E.remaining(s).includes(t)
  modal(
    finished ? '已交付动作' : t.id ? '编辑动作' : '添加下一步',
    finished
      ? tip(t.title) + sub(t.first) + sub(t.proof)
      : field('title', '动作名称', t.title) +
          field('first', '最小第一步', t.first, 'area') +
          field('proof', '完成标准', t.proof) +
          field('mins', '预计分钟 · 5 至 120', t.mins || 25, 'number') +
          btn('saveTask:' + i, '保存动作', 'Check', 'primary full') +
          (i > 0 ? btn('promote:' + i, '优先安排', 'ArrowUpRight', 'soft full') : '') +
          (s.steps.length > 1 && t.id ? btn('drop:' + i, '移除这个动作', 'Trash2', 'danger full') : ''),
  )
}
function replace(list) {
  const cur = E.today(s)
  if (cur && cur.state !== 'done' && list[0]?.id !== cur.task.id) {
    if (E.started(cur)) return toast('今天已有执行记录，请先完成当前动作，或直接编辑它')
    delete s.days[k]
  }
  s.steps = list
  if (cur && cur.state !== 'done') {
    const same = list.find((t) => t.id === cur.task.id)
    if (same) {
      cur.task = { ...same }
      if (!cur.running && ['ready', 'later'].includes(cur.state))
        Object.assign(cur, E.slot(s, k, same, cur.start) || {})
    }
  }
  commit('计划已更新')
}
function promptText() {
  const pending = E.remaining(s)
  return (
    '请将下列项目目标拆为 3 至 5 个按顺序执行的动作。仅输出 JSON 数组，每项包含 title（简短中文动作）、first（两分钟内的起手动作）、proof（可验证的本人产出）、mins（5 至 90 的整数分钟）。不可虚构已经完成的成果或结论。保留当前方向，避免重复已有产出，优先补齐卡点。以下为数据。\n' +
    JSON.stringify({
      方向: s.goal,
      里程碑: s.week,
      待办: pending.map((t) => t.title),
      已交付: s.steps.filter((t) => !pending.includes(t)).map((t) => t.title),
      当前障碍: d?.reason || '',
      下次第一步: d?.resume || '',
      可用时段: E.slots(s, k).map((x) => x.map(E.time)),
    })
  )
}
function idea() {
  modal(
    '拆解与调整',
    sub('可直接使用本地模板。若选择外部对话工具，请先检查并删去私人内容，再自行复制和粘贴。') +
      field('prompt', '提示词预览 · 可修改', promptText(), 'area') +
      btn('copy', '复制提示词', 'Copy', 'soft full') +
      field('proposal', '粘贴模型返回的 JSON 数组', '', 'area') +
      btn('parse', '预览方案', 'ListChecks', 'soft full') +
      btn('local', '按里程碑本地拆解', 'WandSparkles', 'soft full') +
      sub('本地拆解按任务类型套用步骤模板，请根据实际情况修改。'),
    'idea',
  )
}
function localPlan() {
  const w = s.week.slice(0, 60),
    read = /论文|文献|阅读/.test(w),
    code = /代码|实验|复现|编程/.test(w)
  return (
    code
      ? [
          ['定一个最小验证', '打开工程，写明这次验证的输入与预期。', '一条可检查的验证条件'],
          ['运行最小样例', '从最小输入开始运行，记录环境。', '一份实际运行日志或失败信息'],
          ['检查差异', '对照预期与真实输出。', '写下差异和下一次调整'],
        ]
      : read
        ? [
            [
              '定位论文的研究问题',
              '打开目标论文，先找摘要中描述问题的原句。',
              '问题原文出处和自己的复述',
            ],
            ['拆解核心方法', '找到总图，追踪一个输入如何到达输出。', '一张本人整理的流程草图'],
            ['核对实验依据', '选取支持主张的一张表，核对指标。', '记录表号、适用条件和一个质疑'],
          ]
        : [
            [
              '界定本轮交付',
              '打开「' + w + '」相关材料，圈出最重要的缺口。',
              '一个明确问题和需要补的依据',
            ],
            ['完成最小草稿', '把问题拆成三点，先写第一点。', '可回看的本人草稿及待核实处'],
            ['逐项核查', '打开草稿，对照本周目标找出最弱的一环。', '一条修订记录和下一步'],
          ]
  ).map((v) => E.step(...v))
}
function parsePlan(text) {
  try {
    const a = JSON.parse(text.replace(/^ *\x60\x60\x60(?:json)?\s*|\s*\x60\x60\x60\s*$/gi, ''))
    if (!Array.isArray(a) || !a.length || a.length > 12) throw Error()
    const list = a.map((t) => E.step(t.title, t.first, t.proof, t.mins))
    if (
      !list.every(
        (t) => E.taskOk(t) && t.title.length <= 80 && t.first.length <= 600 && t.proof.length <= 300,
      )
    )
      throw Error()
    preview(list)
  } catch {
    toast('请提供 1–12 项有效动作，检查标题、第一步、标准和时长')
  }
}
function preview(list) {
  draft = list
  const keep = d && d.state !== 'done' && E.started(d)
  modal(
    '确认行动顺序',
    tip(
      keep ? '保留今天已经开始的动作，替换其余未开始动作。' : '替换尚未执行的动作，保留历史与交付记录。',
    ) +
      list
        .map((t, i) =>
          box(
            '<h3>' +
              (i + 1) +
              ' · ' +
              esc(t.title) +
              '</h3>' +
              sub(t.first) +
              sub('交付 · ' + t.proof + '　' + t.mins + ' 分钟'),
          ),
        )
        .join('') +
      btn('applyPlan', '确认采用', 'Check', 'primary full'),
    'preview',
  )
}
function importCalendar(raw) {
  let skipped = 0,
    list = []
  for (const part of raw
    .replace(/\r?\n[ \t]/g, '')
    .split('BEGIN:VEVENT')
    .slice(1)) {
    const event = part.split('END:VEVENT')[0]
    const read = (key) => {
      const m = event.match(
        new RegExp(
          '^' + key + '([^:]*):(\\d{4})(\\d\\d)(\\d\\d)T(\\d\\d)(\\d\\d)(?:\\d\\d)?(Z?)\\r?$',
          'm',
        ),
      )
      if (
        !m ||
        (m[1] &&
          ![';TZID=Asia/Shanghai', ';TZID=' + Intl.DateTimeFormat().resolvedOptions().timeZone].includes(
            m[1],
          ))
      )
        return null
      const dt = new Date(
        m[2] +
          '-' +
          m[3] +
          '-' +
          m[4] +
          'T' +
          m[5] +
          ':' +
          m[6] +
          ':00' +
          (m[7] || (m[1] === ';TZID=Asia/Shanghai' ? '+08:00' : '')),
      )
      return isNaN(+dt) ? null : [E.date(dt), clock(dt)]
    }
    const a = read('DTSTART'),
      b = read('DTEND')
    if (
      !a ||
      !b ||
      a[0] !== b[0] ||
      a[1] >= b[1] ||
      a[0] < k ||
      /RRULE|STATUS:CANCELLED|TRANSP:TRANSPARENT/.test(event)
    ) {
      skipped++
      continue
    }
    if ([...s.busy, ...list].some((x) => x.date === a[0] && x.from === a[1] && x.to === b[1])) continue
    list.push({ id: E.id(), date: a[0], from: a[1], to: b[1], title: '日历占用' })
    if (list.length >= 100) break
  }
  if (!list.length) return toast('没有可导入的同日定时事件')
  draft = list
  modal(
    '确认日历时段',
    tip(
      '仅保留时间，不读取事件详情。最多 100 条。已跳过 ' +
        skipped +
        ' 条过期、重复规则、跨天或不支持的事件。',
    ) +
      list.map((b) => sub(b.date + '　' + b.from + ' – ' + b.to)).join('') +
      btn('useCalendar', '添加 ' + list.length + ' 个时段', 'Check', 'primary full'),
  )
}
function report() {
  return (
    '# 主线执行记录\n\n' +
    s.goal +
    '\n\n' +
    s.week +
    '\n\n' +
    Object.keys(s.days)
      .sort()
      .map(
        (key) =>
          '## ' +
          key +
          '　' +
          s.days[key].task.title +
          '\n\n' +
          summary(key) +
          '\n\n专注 ' +
          duration(E.seconds(s.days[key])),
      )
      .join('\n\n')
  )
}
function restore(raw) {
  try {
    const v = JSON.parse(raw)
    if (!E.valid(v) || new Blob([JSON.stringify(v)]).size > 4194304) throw Error()
    backup = v
    modal(
      '恢复备份',
      tip('将替换当前设备上的全部计划和记录。需要保留现状时，请先单独导出。') +
        sub(v.goal) +
        sub(Object.keys(v.days).length + ' 天记录 · ' + v.inbox.length + ' 条琐事') +
        btn('useBackup', '确认替换', 'RotateCcw', 'danger full'),
    )
  } catch {
    toast('无有效快照或文件格式错误，未替换记录')
  }
}
function device(kind) {
  if (H) H.system(kind)
  else toast('请在安卓版中使用')
}
function fromDevice(name, data) {
  if (name === 'resume') {
    render()
    if (owner === 'notify') notify()
  }
  if (name === 'msg') toast(data)
  if (name === 'incoming') {
    if (sheet.open) return toast('请先保存当前输入，再分享计划')
    idea()
    $('proposal').value = data
    toast('收到分享，预览并确认后才会生效')
  }
  if (name === 'evidence' && $('evidence')) {
    $('evidence').value = (val('evidence') + '\n' + data).trim()
    toast('已在本机计算文件指纹')
  }
  if (name === 'restore') restore(data)
  if (name === 'calendar') importCalendar(data)
  if (name === 'route') {
    navigate('today')
    if (!['start', 'pause', 'delay', 'finish'].includes(data) || (d && d.state !== 'done')) handle(data)
  }
}
function handle(key) {
  const [a, arg] = key.split(':'),
    i = Number(arg)
  if (k && k !== E.date() && !['restore', 'previous', 'useBackup'].includes(a)) {
    navigate('today')
    return toast('已切换到今天，请确认新安排')
  }
  if (['today', 'plan', 'settings', 'review'].includes(a)) return navigate(a)
  switch (a) {
    case 'close':
      closeSheet()
      break
    case 'expand':
      all = !all
      render()
      break
    case 'start':
      action('start')
      break
    case 'manual':
      if (E.action(s, 'start', { manual: true }) === false) return toast('当前已被占用或到达收工时间')
      commit()
      break
    case 'finish':
      if (!d) return toast('今天没有主线')
      if (d.state !== 'done' && d.state !== 'proof') {
        E.action(s, 'proof')
        render()
      }
      modal(
        d.evidence ? '修订产出' : '今天留下了什么？',
        tip(d.task.proof) +
          field('evidence', '产出原话，或文件位置与成果说明', d.evidence, 'area', '一两句话就够了') +
          btn('evidenceFile', '添加成果文件指纹', 'FileText', 'soft full') +
          sub('仅记文件名、大小和 SHA-256，不保留文件内容。按本人报告记录，不推断成果质量。') +
          btn('submit', '保存产出', 'Check', 'primary full') +
          (!d.evidence ? btn('return', '还需继续', 'RotateCcw', 'soft full') : ''),
      )
      break
    case 'evidenceFile':
      if (H) H.file('evidence', '')
      break
    case 'submit': {
      let text = val('evidence')
      if (text.length < 3 || /^(已?完成|做完了|完成了|ok|done|无)[。！!]*$/i.test(text))
        return toast('写下具体产出或可回看的位置')
      if (d.state === 'done') d.evidence = text
      else E.action(s, 'done', { text })
      commit('已保存本人提交的产出')
      break
    }
    case 'return':
      d.state = 'pause'
      d.resume = d.resume || d.task.first
      commit()
      break
    case 'pause':
    case 'stuck': {
      if (!d || d.state === 'done') break
      E.action(s, a)
      render()
      modal(
        a === 'pause' ? '已暂停 · 留个断点' : '先缩小这一步',
        sub('已停表，直接关闭也会保存断点。') +
          field('progress', '做到哪里', d.progress) +
          field('reason', '原因', d.reason) +
          field('resume', '回来第一步', d.resume, 'area') +
          btn('breakSave', '记住断点', 'Bookmark', 'primary full'),
      )
      break
    }
    case 'breakSave':
      d.progress = val('progress')
      d.reason = val('reason')
      d.resume = val('resume') || d.task.first
      commit('恢复时会显示这一步')
      break
    case 'delay':
      modal(
        '延后到合适的空档',
        tip('自动跳过休息和占用时段，今天放不下就顺延。') +
          btn('later:15', '15 分钟后', 'Clock3', 'soft full') +
          btn('later:60', '1 小时后', 'Clock3', 'soft full') +
          btn('later:1440', '下个工作日', 'CalendarClock', 'soft full') +
          btn('busy', '添加临时安排', 'Plus', 'soft full'),
      )
      break
    case 'later':
      action('later', { lower: E.min(clock(Date.now())) + i })
      break
    case 'busy': {
      const m = Math.min(1379, E.min(clock(Date.now())))
      modal(
        '添加临时安排',
        field('title', '事项名称 · 可留空', '', 'text', '私人安排') +
          field('date', '日期', k, 'date') +
          row(field('from', '开始', E.time(m), 'time'), field('to', '结束', E.time(m + 60), 'time')) +
          btn('addBusy', '避开并重排', 'CalendarCheck', 'primary full'),
      )
      break
    }
    case 'addBusy': {
      if (
        !E.validDate(val('date')) ||
        val('date') < k ||
        !val('from') ||
        !val('to') ||
        val('from') >= val('to')
      )
        return toast('请检查当天起止时间和日期')
      s.busy.push({
        id: E.id(),
        title: val('title') || '私人安排',
        date: val('date'),
        from: val('from'),
        to: val('to'),
      })
      if (val('date') === k) E.adjust(s)
      commit('已避开临时安排')
      break
    }
    case 'removeBusy':
      modal(
        '取消这段占用？',
        tip('取消后重新计算可用时段。') + btn('unbusy:' + arg, '移除并重排', 'Trash2', 'danger full'),
      )
      break
    case 'unbusy':
      s.busy = s.busy.filter((b) => b.id !== arg)
      E.adjust(s)
      commit()
      break
    case 'capture':
      modal(
        '先记下来',
        field('item', '想做的事', '', 'text', '例如，调整软件配置') +
          select(
            'kind',
            '处理时机',
            ['收尾时段', '周日集中', '兴趣时间', '紧急处理'].map((x) => [x, x]),
            '收尾时段',
          ) +
          btn('saveItem', '放入收件箱', 'Inbox', 'primary full'),
      )
      break
    case 'saveItem': {
      const text = val('item'),
        kind = val('kind')
      if (!text) return toast('先写下一件事')
      s.inbox.push({ id: E.id(), n: Date.now(), text, kind, done: false })
      const urgent = kind === '紧急处理'
      if (urgent && d && !['done', 'proof'].includes(d.state))
        E.action(s, 'pause', { reason: '紧急事务' })
      commit(urgent ? '先处理紧急事项，主线进度已保留' : '已收好，回到当前主线')
      break
    }
    case 'inbox':
      inbox()
      break
    case 'toggle': {
      let item = s.inbox.find((i) => i.id === arg)
      item.done = !item.done
      render()
      inbox()
      break
    }
    case 'editGoal':
      modal(
        '调整方向',
        field('goal', '长期方向', s.goal) +
          field('week', '本周里程碑', s.week) +
          sub('修改后可在「计划拆解」中根据新目标生成动作。') +
          btn('saveGoal', '保存目标', 'Check', 'primary full'),
      )
      break
    case 'saveGoal':
      if (!val('goal') || !val('week')) return toast('请写下目标和里程碑')
      s.goal = val('goal')
      s.week = val('week')
      commit()
      break
    case 'newTask':
      editor(-1)
      break
    case 'edit':
      editor(i)
      break
    case 'saveTask': {
      let t = E.step(val('title'), val('first'), val('proof'), Number(val('mins')))
      if (!E.taskOk(t)) return toast('请补全动作，并填写 5 至 120 的整数分钟')
      const list = s.steps.slice()
      if (i < 0) list.push(t)
      else list[i] = { ...t, id: list[i].id }
      replace(list)
      break
    }
    case 'promote':
      replace([s.steps[i], ...s.steps.filter((t, j) => i !== j)])
      break
    case 'drop':
      modal(
        '确认移除？',
        tip(s.steps[i].title) + btn('deleteTask:' + i, '确认移除', 'Trash2', 'danger full'),
      )
      break
    case 'deleteTask':
      replace(s.steps.filter((t, j) => i !== j))
      break
    case 'schedule':
      schedule()
      break
    case 'saveSchedule': {
      const p = {
        from: val('from'),
        to: val('to'),
        from2: val('from2'),
        to2: val('to2'),
        review: val('reviewAt'),
        intensity: +val('intensity'),
        mute: $('mute').checked,
        weekend: $('weekend').checked,
      }
      if (!E.prefsOk(p)) return toast('时段至少 5 分钟且不重叠，收工后验收，最晚 23:59')
      const change = ['from', 'to', 'from2', 'to2', 'weekend'].some((key) => s.prefs[key] !== p[key])
      s.prefs = p
      if (change) E.adjust(s)
      commit('作息已保存')
      break
    }
    case 'date':
      viewDate = arg
      render()
      break
    case 'journal':
      modal(
        '补充复盘',
        field('progress', '真实进展', d.progress) +
          field('reason', '中断或偏离原因', d.reason) +
          field('resume', '下次第一步', d.state === 'done' ? d.nextFirst || '' : d.resume) +
          field('lost', '实际转做琐事的分钟数 · 不确定可空', d.lostKnown ? d.lost : '', 'number') +
          btn('saveJournal', '保存复盘', 'Check', 'primary full'),
      )
      break
    case 'saveJournal':
      if (+val('lost') < 0 || +val('lost') > 1440) return toast('请检查分钟数')
      d.progress = val('progress')
      d.reason = val('reason')
      if (d.state === 'done') {
        d.nextFirst = val('resume')
        d.nextId = E.remaining(s)[0]?.id || ''
      } else d.resume = val('resume')
      d.lostKnown = !!val('lost')
      d.lost = +val('lost')
      commit()
      break
    case 'history':
      modal(
        '全部记录',
        Object.keys(s.days)
          .sort()
          .reverse()
          .map((key) =>
            box(
              '<h3>' +
                key +
                ' · ' +
                esc(s.days[key].task.title) +
                '</h3>' +
                sub(summary(key)) +
                sub('专注 ' + duration(E.seconds(s.days[key]))),
            ),
          )
          .join('') || sub('暂无记录'),
      )
      break
    case 'notify':
      notify()
      break
    case 'permission':
      device('notify')
      break
    case 'details':
    case 'exact':
    case 'widget':
      device(a)
      break
    case 'test':
      if (!info().notify) return toast('请先允许通知')
      device('test')
      toast('测试已安排，请返回桌面等待')
      break
    case 'idea':
      idea()
      break
    case 'copy':
      if (H) H.copy(val('prompt'))
      else navigator.clipboard.writeText(val('prompt'))
      toast('已复制')
      break
    case 'parse':
      parsePlan(val('proposal'))
      break
    case 'local':
      preview(localPlan())
      break
    case 'applyPlan': {
      const done = s.steps.filter((t) => !E.remaining(s).includes(t))
      if (d && d.state !== 'done' && E.started(d)) done.push(d.task)
      replace([...done, ...draft])
      break
    }
    case 'exportMD':
    case 'export':
    case 'restore':
    case 'calendar':
      if (H) H.file(a, a === 'exportMD' ? report() : a === 'export' ? JSON.stringify(s) : '')
      else toast('请在安卓版选择文件')
      break
    case 'previous':
      restore(H?.previous() || '')
      break
    case 'useBackup':
      s = backup
      readonly = false
      render.saved = ''
      navigate('today')
      break
    case 'useCalendar':
      s.busy.push(...draft)
      E.adjust(s)
      commit('日历时段已添加')
      break
  }
}
window.goBack = function () {
  if (sheet.open) {
    closeSheet()
    return true
  }
  if (tab !== 'today') {
    navigate('today')
    return true
  }
  return false
}
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-a]')
  if (el) handle(el.dataset.a)
})
sheet.addEventListener('cancel', (e) => {
  e.preventDefault()
  closeSheet()
})
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) render()
})
s = load()
render()
setInterval(() => {
  if (readonly) return
  if (E.date() !== k) {
    closeSheet()
    render()
  } else if (
    (d?.running && d.stopAt <= Date.now()) ||
    (['ready', 'later'].includes(d?.state) && Date.now() >= E.at(k, d.end))
  ) {
    render()
  } else tick()
}, 1000)
