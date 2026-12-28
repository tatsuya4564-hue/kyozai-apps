(function () { var m = /^#([\w-]+)\.([\w-]+)$/.exec(location.hash), r = document.getElementById('app'); addEventListener('hashchange', function () { location.reload(); });
  if (!m) r.innerHTML = '<div class="kd"><div class="bar"><b>懇談会</b></div><main><h1>リンクが途中で切れています</h1><p>教室から届いたリンクを、もう一度そのまま開いてください。</p></main></div>'; else mountParent(r, remote(m[1]), m[2]); })();
