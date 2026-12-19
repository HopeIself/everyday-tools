'use strict';

(() => {
  const {levels, tones, outcomes, prompt, parseReport} = window.Training;
  const byId = id => document.getElementById(id);
  const prefix = 'conflictTrainer.v1.session.';
  const mobileLabels = ['偏好','表态','反驳','底线','顾虑','说服'];
  const prefKey = 'conflictTrainer.v1.preferences';
  const sessions = new Map();
  let preferences = {level:0, active:{}};
  let stored = true, tab = 'practice', editing = '', toastTimer = 0;
  const validIndex = (n, xs) => Number.isInteger(n) && n >= 0 && n < xs.length;
  const validSession = s => s && typeof s.id === 'string' && validIndex(s.level, levels) && validIndex(s.scene, levels[s.level].scenes) && validIndex(s.tone, tones) && Number.isFinite(s.created);
  const active = () => sessions.get(preferences.active[preferences.level]);
  const records = () => [...sessions.values()].filter(s => s.review);
  const visible = s => Boolean(s.copied || s.opened || s.review || s.draft);
  const defaultReview = () => ({skill:'', before:'', after:'', boundary:'未涉及', decision:'未涉及', note:''});
  function elem(tag, className, value) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (value != null) node.textContent = value;
    return node;
  }
  function readSaved(key) {
    try { return JSON.parse(localStorage.getItem(key) || 'null'); }
    catch { return null; }
  }
  function writeSaved(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); }
    catch {
      stored = false;
      toast('当前环境暂时无法保存。关闭页面前请自行留存复盘。');
    }
  }
  function load() {
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith(prefix)) {
          const s = readSaved(key);
          if (validSession(s)) sessions.set(s.id, s);
        }
      }
      const p = readSaved(prefKey);
      if (p && validIndex(p.level, levels) && p.active && typeof p.active === 'object') preferences = p;
    } catch { stored = false; }
  }
  function saveSession(s, change) {
    const latest = readSaved(prefix + s.id);
    const next = Object.assign({}, s, validSession(latest) ? latest : {}, change);
    sessions.set(s.id, next);
    writeSaved(prefix + s.id, next);
    return next;
  }
  function selectSession(s) {
    preferences.level = s.level;
    preferences.active[s.level] = s.id;
    writeSaved(prefKey, preferences);
  }
  function makeSession(level, tone, fixedScene) {
    const list = levels[level].scenes;
    const seen = [...sessions.values()].filter(s => s.level === level);
    let index = fixedScene;
    if (!validIndex(index, list)) {
      const lastSeen = list.map((_, n) => seen.reduce((m, s) => s.scene === n ? Math.max(m, s.created) : m, 0));
      const oldest = Math.min(...lastSeen);
      const pool = list.map((_, n) => n).filter(n => lastSeen[n] === oldest);
      index = seen.length ? pool[Math.floor(Math.random() * pool.length)] : 0;
    }
    const id = 'S' + (level + 1) + '-' + Array.from(crypto.getRandomValues(new Uint8Array(4)), n => n.toString(16).padStart(2, '0')).join('').toUpperCase();
    const s = saveSession({id, level, tone, scene:index, created:Date.now()}, {});
    selectSession(s);
    return s;
  }
  function ensureLevel(level) {
    const old = sessions.get(preferences.active[level]);
    if (old && old.level === level) selectSession(old);
    else makeSession(level, level < 2 ? 0 : 1);
  }
  function stagePassed(level) {
    const independent = records().filter(s => s.level === level && s.review.skill === '独立做到');
    return independent.some((s, i) => independent.slice(i+1).some(t => t.scene !== s.scene && new Date(t.finished).toDateString() !== new Date(s.finished).toDateString()));
  }
  function toast(message) {
    const box = byId('toast');
    clearTimeout(toastTimer);
    box.textContent = message;
    box.hidden = false;
    toastTimer = setTimeout(() => { box.hidden = true; }, 3800);
  }
  function drawPath() {
    const path = byId('path-list');
    path.replaceChildren();
    levels.forEach((l, i) => {
      const b = elem('button', 'level-btn' + (stagePassed(i) ? ' done' : ''));
      b.type = 'button';
      b.setAttribute('aria-pressed', String(i === preferences.level));
      b.setAttribute('aria-label', '第' + (i+1) + '级，' + l.title);
      b.append(elem('span','level-num',String(i+1).padStart(2,'0')), elem('span','level-caption',l.short), elem('span','level-mobile',mobileLabels[i]));
      b.onclick = () => { ensureLevel(i); byId('prompt-details').open = false; drawPractice(); };
      path.append(b);
    });
    const saved = records();
    byId('path-count').textContent = '已练 ' + new Set(saved.map(s=>s.level)).size + ' / 6 级';
    byId('side-progress').textContent = '已完成 ' + saved.length + ' 次复盘';
  }
  function drawPractice() {
    const s = active(), l = levels[s.level], c = l.scenes[s.scene];
    drawPath();
    byId('stage-meta').textContent = '第 ' + (s.level + 1) + ' 级 · ' + l.short;
    byId('scene-title').textContent = c.title;
    byId('scene-quote').textContent = '“' + c.opening + '”';
    byId('scene-role').textContent = '对手 · ' + c.role;
    byId('scene-context').textContent = c.context;
    byId('scene-goal').textContent = c.goal;
    byId('session-code').textContent = s.id;
    byId('prompt-text').value = prompt(s);
    byId('copy-label').textContent = s.copied ? '再次复制提示词' : '复制本轮提示词';
    byId('copy-status').textContent = '独自练习时，可把提示词交给你选择的对话工具。双人练习无需联网。';
    byId('review-open').textContent = s.review ? '查看复盘' : '填写复盘';
    byId('repeat-scene').hidden = !s.review;
    const passed = stagePassed(s.level);
    byId('next-level').hidden = !(passed && s.level < levels.length - 1);
    byId('review-hint').textContent = passed ? '不同日期的两个场景已能独立完成。' : '说“复盘”结束对练，在这里留下结果。';
    const container = byId('tones');
    container.replaceChildren();
    tones.forEach((t, i) => {
      const b = elem('button','',t.name);
      b.type = 'button';
      b.setAttribute('aria-pressed',String(s.tone === i));
      b.onclick = () => {
        if (s.tone === i) return;
        if (visible(s)) makeSession(s.level, i, s.scene);
        else saveSession(s, {tone:i});
        drawPractice();
      };
      container.append(b);
    });
  }
  function drawHistory() {
    const done = records();
    const stats = byId('stats');
    stats.replaceChildren();
    for (const [name, value] of [['完成复盘',done.length],['独立做到',done.filter(s=>s.review.skill === '独立做到').length],['练过的阶段',new Set(done.map(s=>s.level)).size + ' / 6']]) {
      const card = elem('div','stat');
      card.append(elem('strong','',value),elem('span','',name));
      stats.append(card);
    }
    const list = byId('sessions-list');
    list.replaceChildren();
    const history = [...sessions.values()].filter(visible).sort((a,b)=>(b.finished || b.opened || b.copied || b.created) - (a.finished || a.opened || a.copied || a.created));
    byId('history-count').textContent = history.length + ' 轮';
    if (!history.length) {
      const empty = elem('div','history-empty');
      empty.append(elem('p','','开始双人练习、复制提示词或填写复盘后，就能在这里查看记录。'));
      const btn = elem('button','btn secondary compact','去练习');
      btn.onclick = () => showTab('practice');
      empty.append(btn); list.append(empty);
    }
    for (const s of history) {
      const row = elem('article','history-item');
      const info = elem('div','history-info');
      const when = new Date(s.finished || s.created);
      const date = when.toLocaleDateString('zh-CN', {month:'numeric', day:'numeric', year:'numeric'});
      info.append(elem('strong','',levels[s.level].scenes[s.scene].title));
      info.append(elem('p','',date + ' · 第 ' + (s.level+1) + ' 级 · ' + tones[s.tone].name + ' · ' + (s.review ? s.review.skill : '待复盘')));
      if (s.review) {
        const r = s.review, bits = [];
        if (r.before !== '' || r.after !== '') bits.push('紧张感 ' + (r.before || '未记') + ' → ' + (r.after || '未记'));
        if (r.boundary !== '未涉及') bits.push('底线' + r.boundary);
        if (r.decision !== '未涉及') bits.push(r.decision);
        if (bits.length) info.append(elem('p','',bits.join(' · ')));
        if (r.note) info.append(elem('p','history-note',r.note));
      }
      const actions = elem('div','history-tools');
      if (!s.review) {
        const resume = elem('button','btn secondary compact','继续本轮');
        resume.onclick = () => { selectSession(s); showTab('practice'); };
        actions.append(resume);
      }
      const edit = elem('button','btn secondary compact',s.review ? '查看复盘' : '填写复盘');
      edit.onclick = () => openReview(s);
      actions.append(edit); row.append(info,actions); list.append(row);
    }
  }
  function showTab(next) {
    tab = next;
    for (const t of ['practice','history']) {
      byId('view-'+t).hidden = t !== next;
      if (t === next) byId('tab-'+t).setAttribute('aria-current','page');
      else byId('tab-'+t).removeAttribute('aria-current');
    }
    if (next === 'history') drawHistory(); else drawPractice();
    window.scrollTo(0,0);
  }
  async function copyPrompt() {
    const s = active(), text = prompt(s);
    let ok = false;
    try {
      if (window.TrainerDevice) ok = window.TrainerDevice.copyText(text);
      else if (navigator.clipboard) { await navigator.clipboard.writeText(text); ok = true; }
    } catch { /* A local file may only support copying through a selected field. */ }
    if (!ok) {
      const details = byId('prompt-details'), area = byId('prompt-text'), wasOpen = details.open;
      details.open = true; area.focus(); area.select();
      try { ok = document.execCommand('copy'); } catch { ok = false; }
      if (ok) { details.open = wasOpen; byId('copy-prompt').focus(); }
    }
    if (ok) {
      saveSession(s, {copied:Date.now()});
      byId('copy-label').textContent = '再次复制提示词';
      byId('copy-status').textContent = '提示词已复制。打开你选择的对话工具，在新对话中粘贴并发送。';
      toast('本轮提示词已复制');
    } else byId('copy-status').textContent = '提示词已选中，请用系统复制操作，再打开你选择的对话工具。';
  }
  function addOptions(id, values, placeholder) {
    const select = byId(id);
    if (placeholder) select.add(new Option(placeholder,''));
    values.forEach(v => select.add(new Option(String(v),String(v))));
  }
  function reviewValues() {
    const value = {};
    Object.keys(defaultReview()).forEach(k => { value[k] = byId('r-'+k).value; });
    return value;
  }
  function fillReview(r) {
    for (const [k,v] of Object.entries(r)) {
      const field = byId('r-'+k);
      if (field) field.value = v;
    }
  }
  function keepDraft() {
    if (editing) saveSession(sessions.get(editing),{draft:reviewValues()});
  }
  function openReview(s) {
    editing = s.id;
    byId('review-meta').textContent = levels[s.level].scenes[s.scene].title + ' · ' + s.id;
    byId('review-title').textContent = s.review ? '查看本轮复盘' : '填写本轮复盘';
    byId('import-panel').open = false;
    byId('report').value = '';
    byId('import-status').textContent = '';
    fillReview(Object.assign(defaultReview(), s.review, s.draft));
    byId('review-dialog').showModal();
  }
  function saveReview(e) {
    e.preventDefault();
    const s = sessions.get(editing);
    if (!s) return;
    saveSession(s,{review:reviewValues(), draft:null, finished:s.finished || Date.now()});
    byId('review-dialog').close();
    if (tab === 'practice') drawPractice(); else drawHistory();
    toast(stored ? '本轮复盘已保存到本机' : '复盘已留在本次会话');
  }
  const heights = [9,13,22,16,26,42,31,15,12,25,52,72,47,27,15,22,35,57,84,103,75,44,30,21,27,43,62,79,56,32,19,12,22,34,29,16,8];
  heights.forEach(h => { const bar = elem('i'); bar.style.height = h + 'px'; byId('sound-wave').append(bar); });
  addOptions('r-skill',outcomes.skill,'请选择');
  const scale = Array.from({length:11}, (_, i) => i);
  addOptions('r-before',scale,'未记录'); addOptions('r-after',scale,'未记录');
  addOptions('r-boundary',outcomes.boundary); addOptions('r-decision',outcomes.decision);
  load(); ensureLevel(preferences.level); drawPractice();
  if (!stored) toast('当前环境无法长期保存，记录仅保留在本次会话。');
  byId('change-scene').onclick = () => { const s = active(); makeSession(s.level, s.tone); byId('prompt-details').open = false; drawPractice(); };
  byId('copy-prompt').onclick = copyPrompt;
  byId('partner').onclick = () => {
    const s = active(), scene = levels[s.level].scenes[s.scene];
    saveSession(s,{opened:Date.now()});
    byId('partner-role').textContent = '你扮演' + scene.role + '。' + scene.concern;
    byId('partner-rule').textContent = tones[s.tone].rule;
    byId('partner-start').textContent = scene.opening;
    byId('partner-dialog').showModal();
  };
  byId('tab-practice').onclick = () => showTab('practice');
  byId('tab-history').onclick = () => showTab('history');
  byId('review-open').onclick = () => openReview(active());
  byId('repeat-scene').onclick = () => {
    const s = active();
    makeSession(s.level, s.tone, s.scene); showTab('practice');
    toast('已为本题生成新一轮提示词');
  };
  byId('next-level').onclick = () => { ensureLevel(Math.min(5,preferences.level+1)); showTab('practice'); };
  byId('help-open').onclick = () => byId('help-dialog').showModal();
  document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => b.closest('dialog').close());
  byId('review-dialog').addEventListener('close', () => { editing = ''; if (tab === 'history') drawHistory(); });
  byId('review-form').addEventListener('input', e => { if (e.target.id.startsWith('r-')) keepDraft(); });
  byId('review-form').addEventListener('change', e => { if (e.target.id.startsWith('r-')) keepDraft(); });
  byId('review-form').onsubmit = saveReview;
  byId('apply-report').onclick = () => {
    const result = parseReport(byId('report').value,editing);
    if (result.error) { byId('import-status').textContent = result.error; return; }
    fillReview(result); keepDraft();
    byId('import-status').textContent = '已填入本轮复盘。核对后点“保存复盘”。';
  };
  window.addEventListener('storage', e => {
    if (!e.key || !e.key.startsWith(prefix) || !e.newValue) return;
    const s = readSaved(e.key);
    if (validSession(s)) {
      sessions.set(s.id,s);
      if (tab === 'history') drawHistory();
      else if (!byId('review-dialog').open) drawPractice();
    }
  });
  window.trainerBack = () => {
    const d = document.querySelector('dialog[open]');
    if (d) { d.close(); return true; }
    if (tab === 'history') { showTab('practice'); return true; }
    if (byId('prompt-details').open) { byId('prompt-details').open = false; return true; }
    return false;
  };
})();
