(function () {
  var K = 'kondan-admin', HOME = '../../', code = '', stop = null;
  try { code = localStorage.getItem(K) || ''; } catch (e) { }
  var m = /^#k-([a-z0-9]{8,})$/.exec(location.hash); // 専用リンクで開いたら、入力なしで本番に入る
  if (m) { code = m[1]; try { localStorage.setItem(K, code); } catch (e) { } }
  addEventListener('hashchange', function () { if (/^#k-/.test(location.hash)) location.reload(); });
  function app() { document.body.innerHTML = '<div id="app"></div>'; return document.getElementById('app'); }
  function live() {
    if (stop) stop(); var parent = new URL('../../kondan/', location.href.split('#')[0]).href;
    stop = mountAdmin(app(), remote(DEP, { code: code }), { base: parent + '#' + DEP + '.', home: HOME, handover: location.href.split('#')[0] + '#k-' + code, onAuth: function (e) { stop(); stop = null; try { localStorage.removeItem(K); } catch (x) { } first(e); } });
  }
  function first(msg) {
    var r = app(); window.scrollTo(0, 0);
    r.innerHTML = '<div class="kd"><div class="bar"><a href="' + HOME + '">◀ 一覧</a><b>懇談会（本番）</b></div><main><h1>専用のリンクから開いてください</h1><p>LINEなどで届いた<b>専用のリンク</b>を押すと、すぐに使えます。一度開けば、次からはここを開くだけで使えます。</p><details' + (msg ? ' open' : '') + '><summary>合言葉で開く</summary><label><span>合言葉</span><input id="c-code" autocomplete="off" autocapitalize="none" value=""></label><p class="err" role="alert">' + esc(msg || '') + '</p><button type="button" class="main" id="c-go">始める</button></details><div class="menu"><p>使い方をためしたい方は、練習用のアプリへどうぞ。</p><a class="btn" href="../kondan-renshu/">練習用のアプリを開く</a></div></main></div>';
    document.getElementById('c-go').onclick = function () { var v = document.getElementById('c-code').value.normalize('NFKC').replace(/[\s-]/g, '').toLowerCase(); if (!v) return toast('合言葉を入れてください'); code = v; try { localStorage.setItem(K, v); } catch (e) { } live(); };
  }
  if (code) live(); else first();
})();
