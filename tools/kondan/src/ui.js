// 画面の共通部品
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
function toast(m) { var o = document.querySelector('.toast'); if (o) o.remove(); var d = document.createElement('div'); d.className = 'toast'; d.setAttribute('role', 'status'); d.textContent = m; document.body.append(d); setTimeout(function () { d.remove(); }, 4500); }
async function copyText(t) {
  try { await navigator.clipboard.writeText(t); return true; } catch (e) { }
  var a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;top:0;opacity:0'; (document.querySelector('dialog[open]') || document.body).append(a); a.select(); a.setSelectionRange(0, t.length);
  var ok = false; try { ok = document.execCommand('copy'); } catch (e) { } a.remove(); return ok;
}
// 画面の中の確認の箱。押されたボタンの値と入力欄を返す
function ask(html, onOpen) {
  return new Promise(function (ok) {
    var d = document.createElement('dialog'); d.innerHTML = '<form method="dialog">' + html + '</form>'; document.body.append(d);
    var val = '';
    d.addEventListener('click', function (e) { var b = e.target.closest('button[value]'); if (b) { e.preventDefault(); val = b.value; d.close(); } });
    d.querySelector('form').addEventListener('submit', function (e) { e.preventDefault(); });
    d.addEventListener('close', function () { var f = {}; d.querySelectorAll('[name]').forEach(function (x) { f[x.name] = x.type === 'checkbox' ? x.checked : x.value; }); d.remove(); ok({ v: val, f: f }); });
    d.showModal(); if (onOpen) onOpen(d);
  });
}
function byDay(slots) { var m = {}, o = []; slots.forEach(function (s) { if (!m[s.date]) { m[s.date] = []; o.push([s.date, m[s.date]]); } m[s.date].push(s); }); return o; }
// 時間の一覧。1行に1つ、大きく出す。note(s) は時間の下に添える一言
function pickHtml(slots, sel, note) {
  return byDay(slots).map(function (d) { return '<h2>' + esc(KD.day(d[0])) + '</h2><div class="pick">' + d[1].map(function (s) { return '<button type="button" data-act="pick" data-id="' + esc(s.id) + '" aria-pressed="' + (sel.indexOf(s.id) >= 0) + '"><span>' + esc(s.start + ' 〜 ' + s.end) + (note && note(s) ? '<small>' + esc(note(s)) + '</small>' : '') + '</span></button>'; }).join('') + '</div>'; }).join('');
}
// Apps Script とのやりとり
function remote(dep, extra) {
  return async function (q) {
    try {
      var r = await fetch('https://script.google.com/macros/s/' + dep + '/exec', { method: 'POST', body: JSON.stringify(Object.assign({}, q, extra)) });
      return await r.json();
    } catch (e) { return { ok: false, net: true, error: 'つながりませんでした。電波を確かめて、もう一度お試しください' }; }
  };
}
