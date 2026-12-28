// 保護者の画面。key = 家庭ごとの合言葉、または 'all-' ＋ 全員共通の合言葉
function mountParent(root, api, key) {
  var pub = key.indexOf('all-') === 0, share = pub ? key.slice(4) : '', tok = pub ? '' : key, D = null, view = 'load', msg = '', busy = false;
  var F = { ok: [], first: '', none: false, comment: '', email: '', name: '', grade: '', pin: '' }, mem = 'kondan-' + share;
  function saved() { try { return JSON.parse(localStorage.getItem(mem)); } catch (e) { return null; } }
  function remember() { try { localStorage.setItem(mem, JSON.stringify({ name: F.name, pin: F.pin })); } catch (e) { } }
  async function call(d, q) { return api(Object.assign({ side: 'parent', 'do': d, t: tok || share }, q)); }
  async function open() {
    if (pub && !tok) {
      var m = saved(); if (m) { F.name = m.name; F.pin = m.pin; if (await look(true)) return; }
      var r = await call('pubGet'); if (!r.ok) return bad(r.error);
      D = r.data; go(D.told && D.closed ? 'look' : 'top'); return;
    }
    var g = await call('get'); if (!g.ok) return bad(g.error);
    D = g.data; if (D.reply) { F.ok = D.reply.ok.filter(function (i) { return (D.slots || []).some(function (s) { return s.id === i; }); }); F.first = D.reply.first; F.none = !!D.reply.none; F.comment = D.reply.comment; }
    go(D.confirmed ? 'final' : D.reply ? 'done' : 'time');
  }
  async function look(quiet) {
    var r = await api({ side: 'parent', 'do': 'look', t: share, name: F.name, pin: F.pin });
    if (!r.ok) { if (!quiet) { msg = r.error; draw(); } return false; }
    remember();
    if (r.data.t) { tok = r.data.t; await open(); return true; }
    var g = await call('pubGet'); if (!g.ok) { bad(g.error); return true; } D = g.data; go('done'); return true;
  }
  function bad(m) { D = null; msg = m; view = 'bad'; draw(); }
  function go(v) { view = v; msg = ''; draw(); window.scrollTo(0, 0); }
  function chosen() { return D.slots.filter(function (s) { return F.ok.indexOf(s.id) >= 0; }); }
  function err() { return msg ? '<p class="err" role="alert">' + esc(msg) + '</p>' : ''; }
  function b(act, t, c) { return '<button type="button" data-act="' + act + '"' + (c ? ' class="' + c + '"' : '') + '>' + t + '</button>'; }
  function who(g) { return '<label><span>お子さまのお名前</span><input id="p-name" value="' + esc(F.name) + '" autocomplete="off" placeholder="例：山田 花子"></label>' + (g ? '<label><span>学年</span><input id="p-grade" value="' + esc(F.grade) + '" placeholder="例：小4"></label>' : '') + '<label><span>お電話番号の、最後の4つの数字</span><input id="p-pin" inputmode="numeric" maxlength="4" value="' + esc(F.pin) + '" placeholder="例：1234"><small class="sub">' + (g ? '決まった日時を見るときに、もう一度使います。' : '回答したときと同じ数字を入れてください。') + '</small></label>'; }
  var V = {
    load: function () { return '<p>読み込んでいます…</p>'; },
    bad: function () { return '<h1>開けませんでした</h1><p>' + esc(msg) + '</p>' + b('reload', 'もう一度読み込む'); },
    top: function () { if (D.told) return '<h1>どちらですか？</h1><h2>もう回答した方</h2>' + b('tolook', '決まった日時を見る', 'main') + '<h2>まだ回答していない方</h2>' + (D.deadline ? '<p>締切：<b>' + esc(KD.day(D.deadline)) + '</b></p>' : '') + b('who', '希望の時間を選ぶ', 'main'); return '<h1>日時のご希望をお知らせください</h1>' + (D.closed ? '<p>回答の受付は終わりました。まだの方は、教室へ直接ご連絡ください。</p>' : '<p>1分ほどで終わります。</p>' + (D.deadline ? '<p>締切：<b>' + esc(KD.day(D.deadline)) + '</b></p>' : '') + b('who', '希望の時間を選ぶ', 'main')) + '<div class="menu"><p class="sub">もう回答した方</p>' + b('tolook', '自分の回答・日時を見る') + '</div>'; },
    who: function () { return '<h1>お名前を教えてください</h1>' + who(true) + err() + b('totime', '次へ', 'main'); },
    look: function () { return '<h1>決まった日時を見る</h1>' + who(false) + err() + b('look', '見る', 'main') + (D.closed ? '<p class="sub">まだ回答していない方は、教室へ直接ご連絡ください。</p>' : '<div class="menu"><p class="sub">まだ回答していない方</p>' + b('who', '希望の時間を選ぶ') + '</div>'); },
    time: function () {
      if (D.closed) return '<h1>回答の受付は終わりました</h1><p>お手数ですが、教室へ直接ご連絡ください。</p>';
      return '<h1>来られる時間を、<br>ぜんぶ押してください</h1><p>多く選んでいただくほど、決まりやすくなります。</p>' + err() + (D.slots.length ? pickHtml(D.slots, F.ok) : '<p>いま選べる時間がありません。</p>') + '<div class="menu">' + b('none', 'どの時間も来られない') + '</div><div class="foot">' + b('tocheck', F.ok.length ? F.ok.length + 'つ選びました。次へ' : '時間を選んでください', 'main') + '</div>';
    },
    check: function () {
      return '<h1>これで送りますか？</h1>' + (F.none ? '<p><b>どの時間も来られない</b></p><p>下に、ご都合のよい日や時間を書いてください。</p>' : '<ul>' + chosen().map(function (s) { return '<li><b>' + esc(KD.when(s)) + '</b></li>'; }).join('') + '</ul>' + (F.ok.length > 1 ? '<label><span>この中で、いちばんよい時間</span><select id="p-first"><option value="">どれでもよい</option>' + chosen().map(function (s) { return '<option value="' + esc(s.id) + '"' + (s.id === F.first ? ' selected' : '') + '>' + esc(KD.when(s)) + '</option>'; }).join('') + '</select></label>' : '')) +
        '<label><span>教室に伝えたいこと（なくてもかまいません）</span><textarea id="p-comment" maxlength="500">' + esc(F.comment) + '</textarea></label>' + (D.hasEmail ? '' : '<label><span>メールアドレス（なくてもかまいません）</span><input id="p-email" type="email" autocomplete="email" value="' + esc(F.email) + '"><small class="sub">決まった日時が、メールでも届きます。</small></label>') + err() + b('send', '送る', 'main') + b('back', '時間を選び直す');
    },
    done: function () { return '<h1>受け付けました</h1><p>ありがとうございます。日時が決まったら、教室からお知らせします。</p>' + (F.ok.length && D.slots ? '<h2>選んだ時間</h2><ul>' + chosen().map(function (s) { return '<li><b>' + esc(KD.when(s)) + '</b>' + (s.id === F.first ? '<br>いちばんよい時間' : '') + '</li>'; }).join('') + '</ul>' : '') + (D.closed ? '' : b('edit', '回答を直す')); },
    final: function () { return '<h1>日時が決まりました</h1><div class="final"><b>' + esc(D.confirmed).replace(' ', '<br>') + '</b>' + (D.place ? '場所：' + esc(D.place) : '') + '</div>' + (D.seen ? '<p><b>ご確認ありがとうございました。</b>当日お待ちしております。</p>' : '<p>ご覧になったら、下を押してください。</p>' + b('seen', '確認しました', 'main')) + '<p class="sub">来られなくなったときは、教室へ直接お知らせください。</p>'; }
  };
  function draw() { root.innerHTML = '<div class="kd' + (busy ? ' busy' : '') + '"><div class="bar"><b>' + (D ? esc(D.title) + (D.name ? '<br>' + esc(D.name) + 'さん' : '') : '懇談会') + '</b></div><main>' + V[view]() + '</main></div>'; }
  root.oninput = function (e) { var k = (e.target.id || '').replace('p-', ''); if (k in F) F[k] = e.target.value; };
  root.onclick = async function (e) {
    var t = e.target.closest('[data-act]'); if (!t || busy) return; var a = t.dataset.act, r;
    if (a === 'pick') { F.none = false; var i = F.ok.indexOf(t.dataset.id); if (i < 0) F.ok.push(t.dataset.id); else F.ok.splice(i, 1); if (F.ok.indexOf(F.first) < 0) F.first = ''; t.setAttribute('aria-pressed', i < 0); var n = root.querySelector('[data-act=tocheck]'); n.textContent = F.ok.length ? F.ok.length + 'つ選びました。次へ' : '時間を選んでください'; return; }
    if (a === 'who') return go('who'); if (a === 'tolook') return go('look'); if (a === 'back') return go('time');
    if (a === 'totime') { if (!F.name.trim()) msg = 'お名前を入れてください'; else if (!/^\d{4}$/.test(F.pin.normalize('NFKC').trim())) msg = 'お電話番号の最後の4つの数字を入れてください'; else return go('time'); return draw(); }
    if (a === 'none') { F.none = true; F.ok = []; F.first = ''; return go('check'); }
    if (a === 'tocheck') { if (!F.ok.length) return toast('来られる時間を押してください'); return go('check'); }
    if (a === 'edit') { if (pub && !tok) return go('who'); return go('time'); }
    msg = ''; busy = true; root.firstChild.classList.add('busy');
    if (a === 'reload') await open();
    if (a === 'look') await look();
    if (a === 'seen') { r = await call('seen', { when: D.confirmed }); if (r.ok) D.seen = true; else { toast(r.error); await open(); } }
    if (a === 'send') {
      r = await call(tok ? 'reply' : 'pubReply', { ok: F.ok, first: F.first, none: F.none, comment: F.comment, email: F.email, name: F.name, grade: F.grade, pin: F.pin });
      if (r.ok) { if (tok) await open(); else { remember(); if (!(await look(true))) go('done'); } }
      else {
        msg = r.error;
        if (!r.net) { var g = await call(tok ? 'get' : 'pubGet'); if (g.ok) { D = g.data; if (D.confirmed) view = 'final'; else { var had = F.ok.length; F.ok = F.ok.filter(function (x) { return D.slots.some(function (s) { return s.id === x; }); }); if (F.ok.indexOf(F.first) < 0) F.first = ''; if (F.ok.length < had) view = 'time'; } } }
      }
    }
    busy = false; draw();
  };
  draw(); open();
}
