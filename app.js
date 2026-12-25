(function () {
  'use strict';
  var KEY = 'communityMealBoard.v1';
  var DIETS = [
    { k: '少糖', ic: '🍬' }, { k: '軟食', ic: '🥣' }, { k: '不吃牛', ic: '🐄' },
    { k: '不吃豬', ic: '🐖' }, { k: '不吃海鮮', ic: '🐟' }, { k: '不吃辣', ic: '🌶️' }
  ];
  var state = load();
  var draft = null, step = 1, editId = null;

  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function load() {
    var d = { tables: 4, cap: 10, next: 1, items: [] };
    try {
      var s = JSON.parse(localStorage.getItem(KEY));
      if (s && Array.isArray(s.items)) {
        d.tables = clamp(s.tables, 1, 30, 4);
        d.cap = clamp(s.cap, 1, 30, 10);
        d.next = s.next > 0 ? s.next : s.items.length + 1;
        d.items = s.items;
      }
    } catch (e) {}
    return d;
  }
  function clamp(v, a, b, def) {
    v = parseInt(v, 10);
    return isNaN(v) ? def : Math.max(a, Math.min(b, v));
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); }
    catch (e) { toast('⚠️ 無法儲存，請改用一般瀏覽模式'); }
  }
  var tt;
  function toast(msg) {
    var t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(tt);
    tt = setTimeout(function () { t.classList.remove('show'); }, 2500);
  }
  function counts() {
    var c = { all: state.items.length, 葷: 0, 素: 0, diet: {}, table: {} };
    DIETS.forEach(function (d) { c.diet[d.k] = 0; });
    for (var i = 1; i <= state.tables; i++) c.table[i] = 0;
    state.items.forEach(function (it) {
      c[it.meal]++;
      (it.diets || []).forEach(function (d) { if (d in c.diet) c.diet[d]++; });
      c.table[it.table] = (c.table[it.table] || 0) + 1;
    });
    return c;
  }
  function newDraft() {
    return { label: String(state.next), meal: '', diets: [], table: 0 };
  }

  /* ---------- 統計 ---------- */
  function renderStats() {
    var c = counts(), box = $('stats');
    box.textContent = '';
    [['all', '總人數', c.all], ['meat', '葷食', c['葷']], ['veg', '素食', c['素']],
     ['sugar', '少糖', c.diet['少糖']], ['soft', '軟食', c.diet['軟食']]].forEach(function (a) {
      var d = el('div', 'stat ' + a[0]);
      d.appendChild(el('span', null, a[1]));
      d.appendChild(el('b', null, String(a[2])));
      box.appendChild(d);
    });
    var other = DIETS.slice(2).filter(function (d) { return c.diet[d.k] > 0; })
      .map(function (d) { return d.k + c.diet[d.k] + '份'; });
    var tb = [];
    for (var i = 1; i <= state.tables; i++) if (c.table[i]) tb.push(i + '桌' + c.table[i] + '人');
    $('readout').textContent = '共' + c.all + '位：葷食' + c['葷'] + '份、素食' + c['素'] + '份、少糖' +
      c.diet['少糖'] + '份、軟食' + c.diet['軟食'] + '份' +
      (other.length ? '；' + other.join('、') : '') + (tb.length ? '。各桌：' + tb.join('、') : '。');
  }

  /* ---------- 桌次 ---------- */
  function tableClass(n) {
    if (n > state.cap) return 'over';
    if (n === state.cap) return 'full';
    if (n >= state.cap - 1 && state.cap > 2) return 'near';
    return '';
  }
  function tableNote(n) {
    if (n > state.cap) return '⚠️ 超過' + (n - state.cap) + '人，請換桌';
    if (n === state.cap) return '已滿';
    return '還可坐' + (state.cap - n) + '人';
  }
  function renderTables() {
    var c = counts(), box = $('tables');
    box.textContent = '';
    for (var i = 1; i <= state.tables; i++) {
      var n = c.table[i] || 0;
      var d = el('div', 'tb ' + tableClass(n));
      d.appendChild(el('div', null, i + ' 桌'));
      d.appendChild(el('b', null, n + '/' + state.cap));
      d.appendChild(el('div', null, tableNote(n)));
      box.appendChild(d);
    }
    $('setTables').value = state.tables;
    $('setCap').value = state.cap;
  }

  /* ---------- 登記精靈 ---------- */
  function renderWizard() {
    var bar = $('stepBar'), body = $('wizBody');
    bar.textContent = '';
    ['1 號碼', '2 葷素', '3 飲食', '4 桌號'].forEach(function (t, i) {
      bar.appendChild(el('span', step === i + 1 ? 'on' : '', t));
    });
    body.textContent = '';
    if (editId != null) body.appendChild(el('p', 'tag', '✏️ 正在修改：' + draft.label));

    if (step === 1) {
      var lab = el('label', 'q', '請輸入號碼牌或暱稱');
      lab.setAttribute('for', 'fLabel');
      body.appendChild(lab);
      var inp = el('input', 'field');
      inp.id = 'fLabel'; inp.type = 'text'; inp.maxLength = 12;
      inp.value = draft.label; inp.autocomplete = 'off';
      inp.setAttribute('aria-describedby', 'fHint');
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') next1(); });
      body.appendChild(inp);
      var hint = el('p', 'sub', '請用號碼牌或暱稱（例如「12號」「樹下阿公」），不要填真實姓名。');
      hint.id = 'fHint';
      body.appendChild(hint);
      var nav = el('div', 'nav');
      var nx = el('button', 'btn big primary', '下一步 ➡️');
      nx.type = 'button'; nx.addEventListener('click', next1);
      nav.appendChild(nx);
      if (editId != null) nav.appendChild(cancelBtn());
      body.appendChild(nav);
      inp.focus && setTimeout(function () { inp.focus(); inp.select(); }, 0);
    } else if (step === 2) {
      body.appendChild(el('p', 'q', '吃葷還是吃素？'));
      var g = el('div', 'grid');
      [['葷', '🍖'], ['素', '🥬']].forEach(function (a) {
        var b = el('button', 'btn' + (draft.meal === a[0] ? ' sel' : ''));
        b.type = 'button';
        b.appendChild(el('span', 'ic', a[1]));
        b.appendChild(document.createTextNode(a[0] + '食'));
        b.setAttribute('aria-pressed', draft.meal === a[0]);
        b.addEventListener('click', function () { draft.meal = a[0]; step = 3; renderWizard(); });
        g.appendChild(b);
      });
      body.appendChild(g);
      body.appendChild(navBack(1));
    } else if (step === 3) {
      body.appendChild(el('p', 'q', '有不能吃的嗎？（可多選，沒有就按下一步）'));
      var g3 = el('div', 'grid');
      DIETS.forEach(function (d) {
        var on = draft.diets.indexOf(d.k) >= 0;
        var b = el('button', 'btn' + (on ? ' sel' : ''));
        b.type = 'button';
        b.setAttribute('aria-pressed', on);
        b.appendChild(el('span', 'ic', d.ic));
        b.appendChild(document.createTextNode((on ? '✔ ' : '') + d.k));
        b.addEventListener('click', function () {
          var i = draft.diets.indexOf(d.k);
          if (i >= 0) draft.diets.splice(i, 1); else draft.diets.push(d.k);
          renderWizard();
          var again = $('wizBody').querySelectorAll('.grid .btn')[DIETS.indexOf(d)];
          if (again) again.focus();
        });
        g3.appendChild(b);
      });
      body.appendChild(g3);
      var n3 = navBack(2);
      var nx3 = el('button', 'btn big primary', '下一步 ➡️');
      nx3.type = 'button';
      nx3.addEventListener('click', function () { step = 4; renderWizard(); });
      n3.appendChild(nx3);
      body.appendChild(n3);
    } else {
      body.appendChild(el('p', 'q', '坐哪一桌？'));
      var c = counts();
      if (editId != null) {
        var old = state.items.filter(function (x) { return x.id === editId; })[0];
        if (old && c.table[old.table] != null) c.table[old.table]--;
      }
      var g4 = el('div', 'grid tbl');
      for (var i = 1; i <= state.tables; i++) (function (i) {
        var n = c.table[i] || 0;
        var cls = n >= state.cap ? ' full' : (n >= state.cap - 1 && state.cap > 2 ? ' near' : '');
        var b = el('button', 'btn' + cls);
        b.type = 'button';
        b.appendChild(el('span', 'ic', '🪑'));
        b.appendChild(document.createTextNode(i + ' 桌'));
        b.appendChild(el('small', null, ' ' + (n >= state.cap ? '（已滿）' : '（' + n + '/' + state.cap + '）')));
        b.addEventListener('click', function () { commit(i, n >= state.cap); });
        g4.appendChild(b);
      })(i);
      body.appendChild(g4);
      body.appendChild(navBack(3));
    }
  }
  function navBack(to) {
    var nav = el('div', 'nav');
    var b = el('button', 'btn big', '⬅️ 上一步');
    b.type = 'button';
    b.addEventListener('click', function () { step = to; renderWizard(); });
    nav.appendChild(b);
    if (editId != null) nav.appendChild(cancelBtn());
    return nav;
  }
  function cancelBtn() {
    var b = el('button', 'btn big', '取消修改');
    b.type = 'button';
    b.addEventListener('click', function () { resetWizard(); });
    return b;
  }
  function next1() {
    var v = $('fLabel').value.trim();
    if (!v) { toast('請輸入號碼或暱稱'); $('fLabel').focus(); return; }
    draft.label = v; step = 2; renderWizard();
  }
  function resetWizard() {
    editId = null; draft = newDraft(); step = 1; renderWizard();
  }
  function commit(table, isFull) {
    if (isFull && !confirm(table + ' 桌已滿，仍要坐這桌嗎？')) return;
    draft.table = table;
    if (editId != null) {
      state.items.forEach(function (it) {
        if (it.id === editId) {
          it.label = draft.label; it.meal = draft.meal;
          it.diets = draft.diets.slice(); it.table = table;
        }
      });
      toast('✅ 已修改：' + draft.label);
    } else {
      state.items.push({ id: Date.now() + '' + Math.floor(Math.random() * 1000),
        label: draft.label, meal: draft.meal, diets: draft.diets.slice(), table: table });
      if (String(state.next) === draft.label) state.next++;
      else if (/^\d+$/.test(draft.label) && +draft.label >= state.next) state.next = +draft.label + 1;
      toast('✅ 已登記：' + draft.label + '（' + table + ' 桌）');
    }
    save(); editId = null; draft = newDraft(); step = 1;
    renderAll();
    var f = $('fLabel'); if (f) f.focus();
  }

  /* ---------- 名單 ---------- */
  function renderList() {
    var box = $('list');
    box.textContent = '';
    $('count').textContent = state.items.length;
    if (!state.items.length) { box.appendChild(el('p', null, '還沒有人登記。')); return; }
    var items = state.items.slice().sort(function (a, b) {
      return a.table - b.table || a.label.localeCompare(b.label, 'zh-Hant', { numeric: true });
    });
    items.forEach(function (it) {
      var r = el('div', 'row');
      var info = el('div', 'info');
      info.appendChild(el('strong', null, it.label + '　' + it.table + ' 桌　'));
      info.appendChild(el('span', 'tag ' + (it.meal === '葷' ? 'm' : 'v'), it.meal + '食'));
      (it.diets || []).forEach(function (d) { info.appendChild(el('span', 'tag', d)); });
      r.appendChild(info);
      var e = el('button', 'btn small', '✏️ 修改');
      e.type = 'button';
      e.setAttribute('aria-label', '修改 ' + it.label);
      e.addEventListener('click', function () {
        editId = it.id;
        draft = { label: it.label, meal: it.meal, diets: (it.diets || []).slice(), table: it.table };
        step = 1; renderWizard();
        $('wizard').scrollIntoView({ behavior: 'smooth' });
      });
      var d = el('button', 'btn small danger', '🗑️ 刪除');
      d.type = 'button';
      d.setAttribute('aria-label', '刪除 ' + it.label);
      d.addEventListener('click', function () {
        if (!confirm('確定刪除「' + it.label + '」的登記？')) return;
        state.items = state.items.filter(function (x) { return x.id !== it.id; });
        if (editId === it.id) { editId = null; draft = newDraft(); step = 1; }
        save(); renderAll(); toast('已刪除：' + it.label);
      });
      r.appendChild(e); r.appendChild(d);
      box.appendChild(r);
    });
  }

  /* ---------- 列印 / 匯出 ---------- */
  function today() {
    var d = new Date();
    return d.getFullYear() + '/' + (d.getMonth() + 1) + '/' + d.getDate();
  }
  function totalsLine(c) {
    return '葷食 ' + c['葷'] + ' 份　素食 ' + c['素'] + ' 份　少糖 ' + c.diet['少糖'] + ' 份　軟食 ' + c.diet['軟食'] + ' 份';
  }
  function byTable() {
    var m = {};
    for (var i = 1; i <= state.tables; i++) m[i] = [];
    state.items.forEach(function (it) { (m[it.table] = m[it.table] || []).push(it); });
    Object.keys(m).forEach(function (k) {
      m[k].sort(function (a, b) { return a.label.localeCompare(b.label, 'zh-Hant', { numeric: true }); });
    });
    return m;
  }
  function buildPrint() {
    var s = $('printSheet'), c = counts();
    s.textContent = '';
    s.appendChild(el('h1', null, '共餐總表　' + today()));
    s.appendChild(el('div', 'tot', '總人數 ' + c.all + ' 人｜' + totalsLine(c)));
    var other = DIETS.slice(2).filter(function (d) { return c.diet[d.k] > 0; })
      .map(function (d) { return d.k + ' ' + c.diet[d.k] + ' 份'; });
    if (other.length) s.appendChild(el('div', 'tot', '其他忌口：' + other.join('、')));
    var m = byTable();
    Object.keys(m).forEach(function (k) {
      var wrap = el('div', 'tg');
      wrap.appendChild(el('h2', null, k + ' 桌（' + m[k].length + ' 人）'));
      if (!m[k].length) { wrap.appendChild(el('p', null, '無')); s.appendChild(wrap); return; }
      var t = el('table'), h = el('tr');
      ['號碼/暱稱', '葷素', '特殊飲食'].forEach(function (x) { h.appendChild(el('th', null, x)); });
      t.appendChild(h);
      m[k].forEach(function (it) {
        var r = el('tr');
        r.appendChild(el('td', null, it.label));
        r.appendChild(el('td', null, it.meal));
        r.appendChild(el('td', null, (it.diets || []).join('、') || '—'));
        t.appendChild(r);
      });
      wrap.appendChild(t); s.appendChild(wrap);
    });
  }
  function exportTxt() {
    var c = counts(), L = [];
    L.push('共餐登記總表　' + today());
    L.push('總人數：' + c.all);
    L.push(totalsLine(c));
    DIETS.slice(2).forEach(function (d) { if (c.diet[d.k]) L.push(d.k + '：' + c.diet[d.k] + ' 份'); });
    var m = byTable();
    Object.keys(m).forEach(function (k) {
      L.push(''); L.push('【' + k + ' 桌】' + m[k].length + ' 人（上限 ' + state.cap + '）');
      m[k].forEach(function (it) {
        L.push('  ' + it.label + '｜' + it.meal + '食｜' + ((it.diets || []).join('、') || '無特殊飲食'));
      });
    });
    var blob = new Blob(['﻿' + L.join('\r\n') + '\r\n'], { type: 'text/plain;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = '共餐登記_' + today().replace(/\//g, '-') + '.txt';
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    toast('💾 已匯出文字檔');
  }

  function renderAll() {
    renderStats(); renderTables(); renderList(); buildPrint();
    renderWizard();
  }

  /* ---------- 事件 ---------- */
  $('btnPrint').addEventListener('click', function () { buildPrint(); window.print(); });
  $('btnExport').addEventListener('click', exportTxt);
  $('btnClear').addEventListener('click', function () {
    if (!confirm('確定清除全部登記資料？此動作無法復原，建議先匯出備份。')) return;
    if (!confirm('再確認一次：真的要全部清除嗎？')) return;
    state.items = []; state.next = 1;
    try { localStorage.removeItem(KEY); } catch (e) {}
    save(); resetWizard(); renderAll(); toast('已清除全部資料');
  });
  $('setTables').addEventListener('change', function () {
    state.tables = clamp(this.value, 1, 30, state.tables); save(); renderAll();
  });
  $('setCap').addEventListener('change', function () {
    state.cap = clamp(this.value, 1, 30, state.cap); save(); renderAll();
  });

  draft = newDraft();
  renderAll();
})();
