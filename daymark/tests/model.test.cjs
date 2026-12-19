const test = require('node:test');
const assert = require('node:assert/strict');
const m = require('../web/model.js');
const day = '2024-02-29';
const values = { focus: 45, learn: 45, move: 15, connect: 0 };
const input = { values, energy: 2, note: '晚上散步了十五分钟。' };

test('四项完整才计分；零有效，单项封顶，总分最后舍入', () => {
  const initial = m.createState();
  const saved = m.saveEntry(initial, day, input);
  assert.equal(m.score(saved.entries[day]), 56);
  assert.deepEqual(initial.entries, {});
  const partial = m.saveEntry(saved, day, { values: { ...values, connect: '' } });
  assert.equal(partial.entries[day].values.connect, null);
  assert.equal(m.score(partial.entries[day]), null);
  assert.equal(m.score(m.saveEntry(initial, day, { values: { focus: 0, learn: 0, move: 0, connect: 0 } }).entries[day]), 0);
  const contextOnly = m.saveEntry(initial, day, { values: {}, energy: '1' });
  assert.equal(m.score(contextOnly.entries[day]), null);
  assert.throws(() => m.saveEntry(initial, day, { values: {} }));
});

test('目标快照跟随既有日期，补记新日期采用当前目标', () => {
  const initial = m.saveEntry(m.createState(), day, input);
  const changed = m.saveGoals(initial, { ...initial.goals.values, focus: '90' });
  const backfill = m.saveEntry(changed, '2024-02-28', input);
  const edited = m.saveEntry(backfill, day, { ...input, energy: 4 });
  assert.equal(edited.entries[day].targets.focus, 60);
  assert.equal(m.score(edited.entries[day]), 56);
  assert.equal(edited.entries['2024-02-28'].targets.focus, 90);
  assert.equal(m.score(edited.entries['2024-02-28']), 50);
});

test('周一、跨年和闰日按日历归类；排除无效日期和越界值', () => {
  assert.equal(m.monday('2023-01-01'), '2022-12-26');
  assert.equal(m.monday('2023-01-02'), '2023-01-02');
  assert.equal(m.shiftDate(day, 1), '2024-03-01');
  assert.throws(() => m.shiftDate('2023-02-29', 1));
  const state = m.createState();
  for (const value of ['1.25', '-1', true, 1441, Infinity]) {
    assert.throws(() => m.saveEntry(state, day, { values: { ...values, focus: value } }));
  }
  assert.throws(() => m.saveGoals(state, { ...state.goals.values, focus: 0 }));
  assert.throws(() => m.saveEntry(state, m.shiftDate(m.today(), 1), input));
  assert.throws(() => m.saveEntry(state, day, { ...input, energy: 6 }));
  const saved = m.saveEntry(state, day, input);
  const rows = m.range(saved, '2024-03-01', 30);
  assert.equal(rows.length, 30);
  assert.deepEqual(rows[29], { date: '2024-03-01', entry: null, score: null });
  assert.equal(rows[28].score, 56);
});

test('本地数据和备份往返；检验整个文件后才合并，更新/保留按记录判断', () => {
  let source = m.saveEntry(m.createState(), day, input);
  source = m.saveGoals(source, { ...source.goals.values, move: 15 });
  source = m.saveReview(source, day, { observation: '散步的日子更规律。', action: '如果吃完晚饭，就出门走十分钟。' });
  assert.deepEqual(m.parseState(JSON.stringify(source)), source);
  const restored = m.importBackup(m.createState(), m.exportBackup(source));
  assert.deepEqual(restored.state, source);
  assert.equal(restored.added, 2);
  assert.equal(restored.updated, 1);
  const relocated = m.importBackup(source, m.exportBackup(source));
  assert.equal(relocated.kept, 3);
  const edited = m.saveReview(source, day, { observation: '新观察', action: '' });
  const fromOlder = m.importBackup(edited, m.exportBackup(source));
  assert.deepEqual(fromOlder.state, edited);
  const fromNewer = m.importBackup(source, m.exportBackup(edited));
  assert.deepEqual(fromNewer.state, edited);
  assert.equal(fromNewer.updated, 1);
  const broken = JSON.parse(m.exportBackup(source));
  broken.data.reviews[m.monday(day)].week = '2020-12-21';
  const before = JSON.stringify(source);
  assert.throws(() => m.importBackup(source, JSON.stringify(broken)));
  assert.equal(before, JSON.stringify(source));
  for (const raw of ['{"version":999}', '[]', '{"invalid":1}', '...', '']) {
    assert.throws(() => m.importBackup(source, raw));
  }
});
