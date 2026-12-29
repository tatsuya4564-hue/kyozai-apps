// 練習。サーバーを使わず、ブラウザの中だけで動く。閉じると消える
function startPractice(done, exit) {
  var n = 0, tries = {}, S = {}, stop = null, who = '';
  function iso(d) { return new Date(Date.now() + 9 * 3600e3 + d * 864e5).toISOString().slice(0, 10); }
  function env() { return { now: Date.now() + n, id: function () { return 'x' + Date.now().toString(36) + (++n); }, token: function () { return 'demo' + Math.random().toString(36).slice(2).padEnd(14, '0') + (++n); }, quota: function () { return 100; }, mail: function () { }, tries: function (k, a) { return tries[k] = (tries[k] || 0) + a; } }; }
  async function api(q) { return JSON.parse(JSON.stringify(KD.handle(S, JSON.parse(JSON.stringify(q)), env(), true))); }
  function A(d, q) { var r = KD.handle(S, Object.assign({ side: 'admin', 'do': d }, q), env(), true); if (!r.ok) throw Error(r.error); }
  A('saveSettings', { v: { title: '保護者懇談会', place: '教室', sender: '見本教室', deadline: iso(10) } });
  A('addFamilies', { list: ['青木 そら,小3', '石井 はる,小4', '上野 りん,小2', '江口 ゆうと,小5', '大西 めい,小1', '加藤 そうた,小4', '木村 あおい,小3', '小林 みなと,小6'].map(function (x) { x = x.split(','); return { name: x[0], grade: x[1] }; }) });
  async function sample() {
    // 1回目は4家庭だけ答える。残りは2回目（先に決定された時間は、本番と同じで選べない）
    var pat = [[0, 1], [0], [1, 2, 3], [0, 1, 2], [4, 5, 6], [4], [3, 7, 8], [5, 6, 9]], all = S.slots.map(function (x) { return x.id; });
    S.families.map(function (f, i) { return [f, i]; }).filter(function (x) { return !S.replies.some(function (r) { return r.family === x[0].id; }) && !S.assigns.some(function (a) { return a.family === x[0].id; }); }).slice(0, 4).forEach(function (x) {
      var free = S.slots.filter(function (s) { return !s.closed && !S.assigns.some(function (a) { return a.slot === s.id && a.status !== 'auto'; }); }).map(function (s) { return s.id; });
      var ok = (pat[x[1]] || [x[1]]).map(function (k) { return all[k % all.length]; }).filter(function (v, k, a) { return free.indexOf(v) >= 0 && a.indexOf(v) === k; }); if (!ok.length) ok = free.slice(0, 2);
      n++; KD.handle(S, { side: 'parent', 'do': 'reply', t: x[0].token, ok: ok, first: ok[0], none: !ok.length }, env(), false);
    });
  }
  function show(w) {
    who = w; if (stop) { stop(); stop = null; } document.body.innerHTML = '<div class="prac"><span>' + (w ? '練習用：保護者のスマホ' : '練習用：本物の保護者には届きません') + '</span><button type="button">' + (w ? '塾の画面に戻る' : '保護者の画面を見る') + '</button></div><div id="app"></div>' + (w || !exit ? '' : '<div class="kd"><main style="padding-top:0;margin-top:-90px"><button type="button" id="p-exit">はじめからやり直す</button></main></div>');
    var r = document.getElementById('app'); scrollTo(0, 0); document.querySelector('.prac button').onclick = w ? function () { show(''); } : pick;
    if (document.getElementById('p-exit')) document.getElementById('p-exit').onclick = function () { if (stop) stop(); exit(); };
    if (w) mountParent(r, api, w); else stop = mountAdmin(r, api, { base: 'demo:', demo: true, home: done, sample: sample });
  }
  async function pick() {
    if (!S.slots.length) return toast('先に、日にちと時間を決めてください');
    var r = await ask('<h1>どの保護者の画面を見ますか？</h1><button value="all" class="main">LINEのリンクを開いたところ</button>' + S.families.map(function (f) { return '<button value="' + esc(f.id) + '">' + esc(f.name) + 'さん</button>'; }).join('') + '<button value="">やめる</button>');
    if (!r.v) return; if (r.v === 'all') { try { localStorage.removeItem('kondan-' + S.settings.share); } catch (e) { } return show('all-' + S.settings.share); }
    show(S.families.find(function (f) { return f.id === r.v; }).token);
  }
  show('');
}
