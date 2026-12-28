// ここから下は、Googleスプレッドシートとのつなぎ。
var TABS = {
  settings: ['設定', ['key', 'value']],
  families: ['名簿', ['id', 'name', 'grade', 'email', 'token', 'asked', 'told', 'seen', 'pin', 'alias', 'src']],
  slots: ['枠', ['id', 'date', 'start', 'end', 'closed']],
  replies: ['回答', ['family', 'at', 'ok', 'first', 'none', 'comment']],
  assigns: ['割り当て', ['family', 'slot', 'status', 'at']],
  inbox: ['確認待ち', ['id', 'at', 'name', 'grade', 'email', 'ok', 'first', 'none', 'comment', 'pin']],
  log: ['送信の記録', ['at', 'name', 'kind', 'how', 'result']]
};
var NUMS = { closed: 1, none: 1, at: 1, asked: 1, told: 1, seen: 1 };

function onOpen() {
  SpreadsheetApp.getUi().createMenu('懇談会アプリ').addItem('はじめの設定・合言葉を見る', 'setup').addToUi();
}
function setup() {
  var P = PropertiesService.getScriptProperties();
  P.setProperty('SHEET', SpreadsheetApp.getActiveSpreadsheet().getId());
  if (!P.getProperty('ADMIN')) P.setProperty('ADMIN', newCode_());
  MailApp.getRemainingDailyQuota(); // メール送信の許可をここで一緒にもらう
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try { var ss = book_(), S = KD.init(load_(ss), env_(ss)); save_(ss, S, null); } finally { lock.releaseLock(); }
  SpreadsheetApp.getUi().alert('合言葉\n\n' + P.getProperty('ADMIN') + '\n\n教材アプリの「懇談会」を最初に開いたときに入れます。ほかの人には見せないでください。');
}
function doGet() { return ContentService.createTextOutput('懇談会アプリの受付は動いています。'); }
function doPost(e) {
  var out;
  try {
    var q = JSON.parse(e.postData.contents);
    var admin = PropertiesService.getScriptProperties().getProperty('ADMIN');
    var isAdmin = !!admin && q.code === admin;
    if (q.side === 'admin' && !isAdmin) out = { ok: false, auth: true, error: '合言葉が違います' };
    else {
      var lock = LockService.getScriptLock(); lock.waitLock(25000); // 同時に来ても1件ずつ処理する
      try {
        var ss = book_(), S = load_(ss), before = JSON.parse(JSON.stringify(S));
        out = KD.handle(S, q, env_(ss), isAdmin);
        if (out.ok && out.changed) { save_(ss, S, before); SpreadsheetApp.flush(); }
      } finally { lock.releaseLock(); }
    }
  } catch (err) { out = { ok: false, error: '受付でエラーが起きました。少し待って、もう一度お試しください（' + err.message + '）' }; }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}
// 人が打てる合言葉（まぎらわしい文字を使わない31種類 × 10文字）
function newCode_() {
  var A = '23456789abcdefghjkmnpqrstuvwxyz', b = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid() + Utilities.getUuid(), Utilities.Charset.UTF_8), s = '';
  for (var i = 0; i < 10; i++) s += A.charAt((b[i] & 255) % 31);
  return s;
}
function newToken_() { return Utilities.getUuid().replace(/-/g, '').slice(0, 20); }
function book_() { return SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('SHEET')); }
function env_(ss) {
  return {
    now: Date.now(),
    id: function () { return 'k' + Utilities.getUuid().replace(/-/g, '').slice(0, 10); },
    token: newToken_,
    quota: function () { return MailApp.getRemainingDailyQuota(); },
    mail: function (to, subject, body, sender) { MailApp.sendEmail(to, subject, body, sender ? { name: sender } : {}); },
    tries: function (key, add) { // 名前ごとに、1時間に何回まちがえたか
      var C = CacheService.getScriptCache(), k = 'try' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, key, Utilities.Charset.UTF_8)), n = Number(C.get(k) || 0) + add;
      if (add) C.put(k, String(n), 3600);
      return n;
    },
    archive: function (S) {
      var sh = ss.getSheetByName('過去の記録') || ss.insertSheet('過去の記録');
      if (!sh.getLastRow()) put_(sh, 1, [['題名', '日時', '名前', '学年', '状態']]);
      var rows = board_(S).map(function (r) { return [S.settings.title].concat(r); });
      if (rows.length) put_(sh, sh.getLastRow() + 1, rows);
    }
  };
}
// 文字として書く。先頭が = などでも計算式にならないように ' を付ける
function cell_(v) { v = v == null ? '' : String(v); return /^[=+\-@']/.test(v) ? "'" + v : v; }
function put_(sh, row, rows) {
  var need = row + rows.length - 1; if (need > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), need - sh.getMaxRows());
  sh.getRange(row, 1, rows.length, rows[0].length).setNumberFormat('@').setValues(rows.map(function (r) { return r.map(cell_); }));
}
function load_(ss) {
  var S = {};
  Object.keys(TABS).forEach(function (k) {
    var sh = ss.getSheetByName(TABS[k][0]), cols = TABS[k][1], n = sh ? sh.getLastRow() - 1 : 0;
    var rows = n > 0 ? sh.getRange(2, 1, n, cols.length).getDisplayValues() : [];
    var list = rows.filter(function (r) { return r[0] !== ''  || (k === 'log' && r.join('')); }).map(function (r) {
      var o = {}; cols.forEach(function (c, i) { o[c] = NUMS[c] && r[i] !== '' ? Number(r[i]) : r[i]; }); return o;
    });
    if (k === 'settings') { S.settings = {}; list.forEach(function (o) { S.settings[o.key] = o.value; }); } else S[k] = list;
  });
  return S;
}
function save_(ss, S, before) {
  Object.keys(TABS).forEach(function (k) {
    if (before && JSON.stringify(before[k]) === JSON.stringify(S[k])) return;
    var cols = TABS[k][1];
    var list = k === 'settings' ? Object.keys(S.settings).map(function (x) { return { key: x, value: S.settings[x] }; }) : S[k];
    table_(ss, TABS[k][0], [cols].concat(list.map(function (o) { return cols.map(function (c) { return o[c]; }); })));
  });
  table_(ss, '日程表', [['日時', '名前', '学年', '状態']].concat(board_(S)));
}
function table_(ss, name, rows) {
  var sh = ss.getSheetByName(name) || ss.insertSheet(name), old = sh.getLastRow();
  put_(sh, 1, rows);
  if (old > rows.length) sh.getRange(rows.length + 1, 1, old - rows.length, rows[0].length).clearContent();
}
function board_(S) {
  return S.slots.map(function (s) {
    var a = S.assigns.filter(function (x) { return x.slot === s.id; })[0], f = a && S.families.filter(function (x) { return x.id === a.family; })[0];
    return [KD.when(s), f ? f.name : '', f ? f.grade : '', f ? (a.status === 'confirmed' ? '確定' : '仮') : s.closed ? '止めている' : '空き'];
  });
}
