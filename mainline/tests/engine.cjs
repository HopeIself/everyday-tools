const assert = require('node:assert/strict'),
  E = require('../web/engine')
let count = 0
const test = (name, fn) => {
  fn(E.initial())
  console.log('OK', ++count, name)
}
const k = '2026-12-16',
  t = (n, key = k) => E.at(key, n)
test('workday: 3 alarms, no weekend', (s) => {
  const p = E.alarmPlan(s, t(510))
  assert.deepEqual(
    p.alarms.slice(0, 3).map((a) => a.when),
    [k + 'T09:00', k + 'T09:25', k + 'T20:00'],
  )
  assert(!p.alarms.some((a) => ['2026-12-19', '2026-12-20'].includes(a.when.slice(0, 10))))
  assert(E.valid(s))
})
test('pause and resume account only running intervals', (s) => {
  E.action(s, 'start', {}, t(600))
  E.action(s, 'start', {}, t(601))
  E.action(s, 'pause', { resume: 'read page 20' }, t(607))
  const restored = JSON.parse(JSON.stringify(s))
  const d = E.today(restored, t(608))
  assert.equal(d.resume, 'read page 20')
  E.action(restored, 'start', {}, t(610))
  E.action(restored, 'done', { text: 'p.20' }, t(615))
  assert.equal(E.seconds(d, t(620)), 720)
  assert.equal(d.state, 'done')
  assert.equal(E.today(restored, t(600, E.add(k, 1))).task.id, s.steps[1].id)
})
test('requires evidence', (s) => {
  E.action(s, 'done', {}, t(610))
  assert.equal(s.days[k].state, 'proof')
  assert.equal(E.remaining(s).length, 5)
  assert.equal(E.today(s, t(600, E.add(k, 1))).state, 'proof')
})
test('interruptions and selected windows', (s) => {
  const d = E.today(s, t(595))
  s.busy.push({ id: 'b', title: 'x', date: k, from: '09:55', to: '15:15' })
  E.adjust(s, t(596))
  assert.equal(d.start, 915)
  assert.equal(E.action(s, 'start', { manual: true }, t(600)), false)
  E.action(s, 'later', { lower: 1040 }, t(941))
  assert.equal(d.state, 'next')
  assert.equal(E.action(s, 'start', { manual: true }, t(1300)), false)
})
test('timer does not include night', (s) => {
  E.action(s, 'start', {}, t(600))
  E.today(s, t(600, E.add(k, 1)))
  assert.equal(E.seconds(s.days[k]), 1500)
  assert.equal(s.days[k].running, 0)
})
test('mute, resume, narrow slot, schedule validation', (s) => {
  s.prefs.mute = true
  assert.equal(E.alarmPlan(s, t(575)).alarms.length, 0)
  s.prefs.mute = false
  s.prefs.intensity = 0
  assert(E.alarmPlan(s, t(575)).alarms.every((a) => a.kind === 'start'))
  assert.equal(E.slot(s, k, s.steps[0], 1010).short, true)
  assert.equal(E.slot(s, k, s.steps[0], 1018), null)
  s.prefs.from = '11:59'
  assert(!E.valid(s))
})
test('weekend rollover and malformed backup', (s) => {
  assert.equal(E.next(s, '2026-12-18').key, '2026-12-21')
  assert.equal(E.today(s, t(625, '2026-12-20')), null)
  s.days[k] = { state: 'done' }
  assert(!E.valid(s))
})
test('active interrupted by changed schedule', (s) => {
  E.action(s, 'start', {}, t(601))
  s.busy.push({ date: k, id: 'd', title: 'meeting', from: '10:04', to: '11:05' })
  E.adjust(s, t(604))
  assert.equal(E.seconds(s.days[k]), 180)
  assert.equal(s.days[k].start, 665)
  assert.equal(E.alarmPlan(s, t(604)).alarms[0].when, k + 'T11:05')
})

test('automatic deferral preserves original anchor', (s) => {
  const d = E.today(s, t(650))
  assert.equal(d.start, 650)
  assert(!E.started(d))
  E.action(s, 'start', {}, t(651))
  assert.equal(d.scheduled, 540)
})
test('future conflict truncates current timer instead of dropping it', (s) => {
  E.action(s, 'start', {}, t(600))
  s.busy.push({ id: '1', title: 'meeting', date: k, from: '10:15', to: '11:00' })
  const d = E.adjust(s, t(604))
  assert(d.running)
  assert.equal(d.stopAt, t(615))
  assert.equal(E.seconds(E.today(s, t(616))), 900)
})
test('planned first step only transfers to matching action', (s) => {
  E.action(s, 'done', { text: 'artifact' }, t(615))
  const d = s.days[k]
  d.nextFirst = 'first step for tomorrow'
  const copy = JSON.parse(JSON.stringify(s))
  assert.equal(E.today(s, t(600, E.add(k, 1))).resume, d.nextFirst)
  copy.steps.reverse()
  assert(!E.today(copy, t(600, E.add(k, 1))).resume)
})
test('at most one active session across 28 days and varied times', (s) => {
  for (let i = 0; i < 28; i++) {
    const day = E.add(k, i)
    for (const m of [520, 600, 609, 614, 625, 650, 690, 840, 930, 955, 1010, 1290]) {
      const now = t(m, day)
      E.today(s, now)
      E.action(s, m === 609 ? 'pause' : m === 650 ? 'later' : 'start', {}, now)
      assert(Object.values(s.days).filter((x) => x.running).length <= 1)
      const a = E.alarmPlan(s, now).alarms
      assert(a.every((x) => +new Date(x.when) > now))
      assert(E.valid(s))
    }
  }
})
test('timer alarm preserves seconds', (s) => {
  const n = t(600) + 25231
  E.action(s, 'start', {}, n)
  assert.equal(s.days[k].end, 625)
  assert.equal(+new Date(E.alarmPlan(s, n).alarms[0].when), n + 1500000)
})
