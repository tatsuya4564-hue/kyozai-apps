// 懇談会の日程調整：処理の本体。Apps Script でも、体験版（ブラウザの中）でも、試験でも、同じこのコードを使う。
// S = { settings, families, slots, replies, assigns, inbox, log }  env = { now, id(), token(), mail(to,subject,body), quota() }
var KD = (function () {
  var WD = ['日', '月', '火', '水', '木', '金', '土'];
  var DEFAULTS = {
    title: '保護者懇談会', place: '', sender: '', deadline: '', share: '', announced: '', toldAll: '',
    tplAsk: '{名前}さんの保護者様\n\nいつもお世話になっております。{差出人}です。\n「{題名}」の日程について、ご都合のよい時間をお知らせください。下のページを開き、来られる時間をすべて押して送信をお願いいたします。\n\n{URL}\n\nご回答の締切：{締切}\n日時が決まりましたら、あらためてご連絡いたします。',
    tplAll: '保護者の皆様\n\nいつもお世話になっております。{差出人}です。\n「{題名}」の日程について、ご都合のよい時間をお知らせください。下のページを開き、来られる時間をすべて押して送信をお願いいたします。\n\n{URL}\n\nご回答の締切：{締切}\n日時が決まりましたら、あらためてご連絡いたします。',
    tplRemindAll: '保護者の皆様\n\nいつもお世話になっております。{差出人}です。\n「{題名}」のご希望の時間を、まだお知らせいただいていない方は、{締切}までに下のページからお願いいたします。\n\n{URL}\n\nすでにご回答いただいた方は、何もしていただく必要はありません。',
    tplConfirmAll: '保護者の皆様\n\nお世話になっております。{差出人}です。\n「{題名}」の日時が決まりました。下のページを開いて、ご自身の日時をご確認のうえ、「確認しました」を押してください。\n\n{URL}\n\n場所：{場所}\nご都合が悪くなった場合は、お早めにお知らせください。',
    tplAgain: '{名前}さんの保護者様\n\nご回答ありがとうございます。{差出人}です。\n「{題名}」について、ご希望の時間では調整がつきませんでした。申し訳ございませんが、下のページで、ほかに来られる時間がないかご確認いただけますでしょうか。\n\n{URL}\n\n難しい場合は、ご都合のよい日時をそのままお知らせください。',
    tplConfirm: '{名前}さんの保護者様\n\nお世話になっております。{差出人}です。\n「{題名}」の日時が決まりましたので、ご連絡いたします。\n\n日時：{日時}\n場所：{場所}\n\n下のページを開いて、「確認しました」を押してください。\n{URL}\n\nご都合が悪くなった場合は、お早めにお知らせください。当日お会いできることを楽しみにしております。'
  };
  function fail(m) { var e = new Error(m); e.user = true; throw e; }
  function str(v, n) { return String(v == null ? '' : v).replace(/\r/g, '').trim().slice(0, n); }
  function line(v, n) { return str(v, n).replace(/\s*\n\s*/g, ' '); }
  function email(v) {
    v = line(v, 200);
    if (!v) return '';
    if (!/^[^\s@,;<>"()]+@[^\s@,;<>"()]+\.[^\s@,;<>"()]+$/.test(v)) fail('メールアドレスの形を確かめてください：' + v);
    return v;
  }
  function norm(s) { return String(s || '').normalize('NFKC').replace(/\s+/g, '').toLowerCase(); }
  function find(a, id) { for (var i = 0; i < a.length; i++) if (a[i].id === id) return a[i]; return null; }
  function must(a, id, m) { return find(a, id) || fail(m || '見つかりませんでした。画面を更新してください'); }
  function byFam(a, f) { for (var i = 0; i < a.length; i++) if (a[i].family === f) return a[i]; return null; }
  function drop(a, fn) { for (var i = a.length - 1; i >= 0; i--) if (fn(a[i])) a.splice(i, 1); }
  function today(now) { return new Date(now + 9 * 3600e3).toISOString().slice(0, 10); }
  function isDate(d) { return /^\d{4}-\d\d-\d\d$/.test(d) && new Date(d + 'T00:00:00Z').toISOString().slice(0, 10) === d; }
  function mins(t) { var m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(t); return m ? m[1] * 60 + +m[2] : NaN; }
  function hm(n) { return ('0' + Math.floor(n / 60)).slice(-2) + ':' + ('0' + n % 60).slice(-2); }
  function day(d) { if (!d) return ''; var p = d.split('-'); return +p[1] + '月' + +p[2] + '日（' + WD[new Date(d + 'T00:00:00Z').getUTCDay()] + '）'; }
  function when(s) { return day(s.date) + ' ' + s.start + '〜' + s.end; }
  function sortSlots(S) { S.slots.sort(function (a, b) { return (a.date + a.start) < (b.date + b.start) ? -1 : 1; }); }
  function oks(r) { return r && r.ok ? r.ok.split(' ') : []; }

  // 最小費用の割り当て（ハンガリアン法）。c[i][j]、行の数 <= 列の数。
  function hungarian(c) {
    var n = c.length, m = n ? c[0].length : 0, u = [], v = [], p = [], way = [], i, j;
    for (i = 0; i <= n; i++) u[i] = 0;
    for (j = 0; j <= m; j++) { v[j] = 0; p[j] = 0; way[j] = 0; }
    for (i = 1; i <= n; i++) {
      p[0] = i; var j0 = 0, minv = [], used = [];
      for (j = 0; j <= m; j++) { minv[j] = Infinity; used[j] = false; }
      do {
        used[j0] = true; var i0 = p[j0], d = Infinity, j1 = 0;
        for (j = 1; j <= m; j++) if (!used[j]) {
          var cur = c[i0 - 1][j - 1] - u[i0] - v[j];
          if (cur < minv[j]) { minv[j] = cur; way[j] = j0; }
          if (minv[j] < d) { d = minv[j]; j1 = j; }
        }
        for (j = 0; j <= m; j++) if (used[j]) { u[p[j]] += d; v[j] -= d; } else minv[j] -= d;
        j0 = j1;
      } while (p[j0] !== 0);
      do { var j2 = way[j0]; p[j0] = p[j2]; j0 = j2; } while (j0);
    }
    var out = [];
    for (j = 1; j <= m; j++) if (p[j]) out[p[j] - 1] = j - 1;
    return out;
  }

  // 仮の割り当てを作り直す。確定ずみ・手で決めた分は動かさない。
  // 優先順：①決まる家庭の数を最大に ②「いちばん都合がよい」時間に入る家庭を多く ③先に答えた家庭を優先
  function assign(S, now) {
    drop(S.assigns, function (a) { return a.status === 'auto'; });
    var taken = {}, placed = {};
    S.assigns.forEach(function (a) { taken[a.slot] = 1; placed[a.family] = 1; });
    var slots = S.slots.filter(function (s) { return !s.closed && !taken[s.id]; });
    var rs = S.replies.filter(function (r) { return !placed[r.family] && r.ok; });
    rs.sort(function (a, b) { return a.at < b.at ? -1 : a.at > b.at ? 1 : 0; });
    var n = rs.length; if (!n) return;
    var NG = 1e12, NONE = 1e9;
    var c = rs.map(function (r, i) {
      var ok = oks(r), row = slots.map(function (s, j) {
        if (ok.indexOf(s.id) < 0) return NG;
        return (r.first && s.id !== r.first ? 1e6 + (n - i) * 10 : 0) + j / 1000;
      });
      for (var k = 0; k < n; k++) row.push(NONE + (n - i) * 10);
      return row;
    });
    hungarian(c).forEach(function (j, i) {
      if (j < slots.length && c[i][j] < NG) S.assigns.push({ family: rs[i].family, slot: slots[j].id, status: 'auto', at: now });
    });
  }

  function fill(t, S, f, slot, url) {
    var g = S.settings, m = { '名前': f ? f.name : '', '題名': g.title, '差出人': g.sender || '（差出人が未設定です）', '締切': g.deadline ? day(g.deadline) : '（締切が未設定です）', '日時': slot ? when(slot) : '', '場所': g.place || '（場所が未設定です）', 'URL': url || '' };
    return t.replace(/\{(名前|題名|差出人|締切|日時|場所|URL)\}/g, function (_, k) { return m[k]; });
  }
  var SUBJ = { ask: '日程のご希望をお知らせください', again: '日程の再調整のお願い', confirm: '日時が決まりました' };
  function message(S, f, kind, link) {
    var a = byFam(S.assigns, f.id);
    if (kind === 'confirm' && !(a && a.status === 'confirmed')) fail('まだ確定していません');
    var t = S.settings[{ ask: 'tplAsk', again: 'tplAgain', confirm: 'tplConfirm' }[kind]] || fail('種類が違います');
    return { subject: line('【' + S.settings.title + '】' + SUBJ[kind], 150), body: fill(t, S, f, a && find(S.slots, a.slot), link + f.token) };
  }
  function log(S, env, f, kind, how, result) {
    S.log.push({ at: env.now, name: f ? f.name : '', kind: kind, how: how, result: result });
    if (S.log.length > 1000) S.log.splice(0, S.log.length - 1000);
  }
  function mark(f, kind, now) { if (kind === 'confirm') f.told = now; else f.asked = now; }
  function mailTo(S, env, f, kind, link) {
    if (!f.email) return { id: f.id, ok: false, why: 'メールの登録がありません' };
    try {
      if (env.quota() < 1) fail('今日送れるメールの数を超えました');
      var m = message(S, f, kind, link);
      env.mail(f.email, m.subject, m.body, S.settings.sender);
      mark(f, kind, env.now); log(S, env, f, kind, 'メール', '送信');
      return { id: f.id, ok: true };
    } catch (e) {
      log(S, env, f, kind, 'メール', '失敗：' + e.message);
      return { id: f.id, ok: false, why: e.message };
    }
  }
  function linkBase(q) {
    if (!/^https:\/\/[^\s"<>]+#[\w-]+\.$/.test(q.link || '') && q.link !== 'demo:') fail('リンクの形が正しくありません');
    return q.link;
  }

  function freeSlots(S, famId) {
    var held = {};
    S.assigns.forEach(function (a) { if (a.status !== 'auto' && a.family !== famId) held[a.slot] = 1; });
    return S.slots.filter(function (s) { return !s.closed && !held[s.id]; });
  }
  function closed(S, now) { return !!(S.settings.deadline && today(now) > S.settings.deadline); }
  function readReply(S, q, famId) {
    var free = {}; freeSlots(S, famId).forEach(function (s) { free[s.id] = 1; });
    var ask = (Array.isArray(q.ok) ? q.ok : []).slice(0, 1000).map(String);
    var ok = ask.filter(function (id, i) { return free[id] && ask.indexOf(id) === i; });
    if (ask.length && ok.length < ask.length) fail('選んだ時間の一部が、先に埋まりました。お手数ですが、もう一度お選びください');
    var none = !!q.none;
    if (!ok.length && !none) fail('来られる時間を1つ以上選んでください');
    if (none) ok = [];
    return { ok: ok.join(' '), first: ok.indexOf(q.first) >= 0 ? q.first : '', none: none ? 1 : 0, comment: str(q.comment, 500) };
  }
  function putReply(S, f, r, now) {
    drop(S.replies, function (x) { return x.family === f.id; });
    r.family = f.id; r.at = now; S.replies.push(r);
  }
  function head(S, now) { var g = S.settings; return { title: g.title, place: g.place, sender: g.sender, deadline: g.deadline, closed: closed(S, now) }; }
  function openList(S, famId, now) { var t = today(now); return freeSlots(S, famId).filter(function (s) { return s.date >= t; }).map(function (s) { return { id: s.id, date: s.date, start: s.start, end: s.end }; }); }

  var PARENT = {
    get: function (S, q, env) {
      var f = famByToken(S, q.t), a = byFam(S.assigns, f.id), r = byFam(S.replies, f.id), out = head(S, env.now);
      out.name = f.name; out.hasEmail = !!f.email;
      if (a && a.status === 'confirmed') { out.confirmed = when(find(S.slots, a.slot)); out.seen = !!f.seen; return out; }
      out.slots = openList(S, f.id, env.now);
      if (r) out.reply = { ok: oks(r), first: r.first, none: r.none, comment: r.comment };
      return out;
    },
    reply: function (S, q, env) {
      var f = famByToken(S, q.t), a = byFam(S.assigns, f.id);
      if (a && a.status === 'confirmed') fail('日時はすでに決まっています。変更は、教室へ直接ご連絡ください');
      if (closed(S, env.now)) fail('回答の締切を過ぎています。教室へ直接ご連絡ください');
      var m = email(q.email), r = readReply(S, q, f.id);
      if (m) f.email = m;
      putReply(S, f, r, env.now); assign(S, env.now); return { done: true };
    },
    seen: function (S, q, env) { var f = famByToken(S, q.t), a = byFam(S.assigns, f.id); if (!a || a.status !== 'confirmed') fail('日時が変わりました。画面を開き直してください'); if (when(find(S.slots, a.slot)) !== q.when) fail('日時が変わりました。画面を開き直してください'); if (!f.seen) f.seen = env.now; },
    // 全員共通のリンクから、名前と電話番号の下4桁で自分の回答・決まった日時を見る
    look: function (S, q, env) {
      checkShare(S, q.t);
      var name = line(q.name, 60), pin = pinOf(q.pin);
      if (env.tries(norm(name), 0) >= 10) fail('続けて違ったため、しばらく見られません。1時間ほどあとに、もう一度お試しください');
      var f = S.families.filter(function (x) { return isMe(x, name, pin); })[0];
      if (f) return { t: f.token };
      if (S.inbox.some(function (x) { return x.pin === pin && norm(x.name) === norm(name); })) return { pending: true };
      env.tries(norm(name), 1);
      fail('ご回答が見つかりませんでした。お名前と、回答したときの電話番号の下4桁を確かめてください');
    },
    pubGet: function (S, q, env) { checkShare(S, q.t); var o = head(S, env.now); o.pub = true; o.told = !!S.settings.toldAll; o.slots = openList(S, '', env.now); return o; },
    pubReply: function (S, q, env) {
      checkShare(S, q.t);
      if (closed(S, env.now)) fail('回答の締切を過ぎています。教室へ直接ご連絡ください');
      var name = line(q.name, 60) || fail('お子さまのお名前を入れてください');
      if (S.inbox.length >= 300) fail('受付が混み合っています。教室へ直接ご連絡ください');
      var m = email(q.email), r = readReply(S, q, '');
      var pin = pinOf(q.pin), hit = S.families.filter(function (f) { return norm(f.name) === norm(name) || norm(f.alias) === norm(name); }), f = hit[0];
      // 名簿を使っていないときは、答えた人をそのまま名簿に加える
      if (!f && !S.families.some(function (x) { return x.src !== 'web'; })) {
        f = { id: env.id(), name: name, grade: line(q.grade, 20), email: '', token: env.token(), asked: '', told: '', seen: '', pin: '', alias: '', src: 'web' };
        S.families.push(f); hit = [f];
      }
      // 名簿と1件だけ一致し、まだ回答のない家庭だけ自動でつなぐ。ほかは塾で確認する（返す内容は同じにして、名簿にあるかどうかを外から分からなくする）
      if (hit.length === 1 && !byFam(S.replies, f.id) && !byFam(S.assigns, f.id) && !(m && f.email && f.email !== m)) {
        if (m) f.email = m;
        f.pin = pin; f.alias = name;
        putReply(S, f, r, env.now); assign(S, env.now);
      } else {
        drop(S.inbox, function (x) { return x.pin === pin && norm(x.name) === norm(name); }); // 同じ人の送り直しは新しいほうだけ残す
        r.id = env.id(); r.at = env.now; r.name = name; r.grade = line(q.grade, 20); r.email = m; r.pin = pin; S.inbox.push(r);
      }
      return { done: true };
    }
  };
  function pinOf(v) { v = String(v || '').normalize('NFKC').trim(); if (!/^\d{4}$/.test(v)) fail('電話番号の下4桁を、数字4つで入れてください'); return v; }
  function isMe(f, name, pin) { return f.pin && f.pin === pin && (norm(f.name) === norm(name) || norm(f.alias) === norm(name)); }
  function famByToken(S, t) { t = String(t || ''); for (var i = 0; i < S.families.length; i++) if (t.length >= 12 && S.families[i].token === t) return S.families[i]; fail('このリンクは使えません。教室へお問い合わせください'); }
  function checkShare(S, t) { if (!S.settings.share || String(t) !== S.settings.share) fail('このリンクは使えません。教室へお問い合わせください'); }

  var ADMIN = {
    state: function () { },
    saveSettings: function (S, q) {
      var g = S.settings, v = q.v || {};
      ['title', 'place', 'sender'].forEach(function (k) { if (k in v) g[k] = line(v[k], 200); });
      if (!g.title) fail('題名を入れてください');
      if ('deadline' in v) { if (v.deadline && !isDate(v.deadline)) fail('締切の日付を確かめてください'); g.deadline = v.deadline || ''; }
      ['tplAsk', 'tplAll', 'tplRemindAll', 'tplAgain', 'tplConfirm', 'tplConfirmAll'].forEach(function (k) {
        if (!(k in v)) return;
        g[k] = str(v[k], 3000) || DEFAULTS[k];
        if (k === 'tplConfirm' ? g[k].indexOf('{日時}') < 0 : g[k].indexOf('{URL}') < 0) fail(k === 'tplConfirm' ? '確定の文面には {日時} を残してください' : '案内の文面には {URL} を残してください');
      });
    },
    addFamilies: function (S, q, env) {
      var n = 0, dup = [];
      (q.list || []).slice(0, 500).forEach(function (x) {
        var name = line(x.name, 60); if (!name) return;
        var grade = line(x.grade, 20);
        if (S.families.some(function (f) { return norm(f.name) === norm(name) && norm(f.grade) === norm(grade); })) { dup.push(name); return; }
        S.families.push({ id: env.id(), name: name, grade: grade, email: email(x.email), token: env.token(), asked: '', told: '', seen: '', pin: '', alias: '', src: '' }); n++;
      });
      if (!n && !dup.length) fail('お子さまの名前を入れてください');
      return { added: n, dup: dup };
    },
    saveFamily: function (S, q) { var f = must(S.families, q.id), name = line(q.name, 60) || fail('名前を入れてください'), m = email(q.email); f.name = name; f.grade = line(q.grade, 20); f.email = m; },
    delFamily: function (S, q, env) { must(S.families, q.id); var fn = function (x) { return x.family === q.id; }; drop(S.families, function (f) { return f.id === q.id; }); drop(S.replies, fn); drop(S.assigns, fn); assign(S, env.now); },
    addSlots: function (S, q, env) {
      var L = +q.len, G = +q.gap || 0, a = mins(q.from), b = mins(q.to), ba = q.bfrom ? mins(q.bfrom) : null, bb = q.bto ? mins(q.bto) : null, n = 0, skip = 0;
      if (!(L >= 5 && L <= 180) || !(G >= 0 && G <= 120)) fail('1回の時間と間の時間を確かめてください');
      if (!(a < b)) fail('始まりと終わりの時刻を確かめてください');
      if ((ba == null) !== (bb == null) || (ba != null && !(ba < bb))) fail('休憩の時刻を確かめてください');
      var ds = (q.dates || []).slice(0, 60); if (!ds.length) fail('日付を選んでください');
      ds.forEach(function (d) {
        if (!isDate(d)) fail('日付を確かめてください');
        if (d < today(env.now)) fail('過ぎた日付が入っています：' + day(d));
        for (var t = a; t + L <= b;) {
          if (ba != null && t < bb && t + L > ba) { t = bb; continue; }
          var clash = S.slots.some(function (s) { return s.date === d && mins(s.start) < t + L && mins(s.end) > t; });
          if (clash) skip++; else { S.slots.push({ id: env.id(), date: d, start: hm(t), end: hm(t + L), closed: 0 }); n++; }
          t += L + G;
        }
      });
      if (S.slots.length > 600) fail('枠が多すぎます（600まで）');
      if (!n && !skip) fail('その時間の中に、1つも枠が入りません');
      sortSlots(S); assign(S, env.now); return { added: n, skip: skip };
    },
    closeSlot: function (S, q, env) { var s = must(S.slots, q.id); if (q.closed) unpinned(S, s.id); s.closed = q.closed ? 1 : 0; assign(S, env.now); },
    delSlots: function (S, q, env) {
      var ids = q.ids || []; ids.forEach(function (id) { unpinned(S, id); });
      drop(S.slots, function (s) { return ids.indexOf(s.id) >= 0; });
      S.replies.concat(S.inbox).forEach(function (r) { r.ok = oks(r).filter(function (i) { return ids.indexOf(i) < 0; }).join(' '); if (ids.indexOf(r.first) >= 0) r.first = ''; });
      assign(S, env.now);
    },
    place: function (S, q, env) {
      var f = must(S.families, q.family), cur = byFam(S.assigns, f.id);
      if (q.slot) {
        var s = must(S.slots, q.slot); if (s.closed) fail('その枠は止めてあります');
        if (cur && cur.slot === s.id && cur.status !== 'auto') return;
        unpinned(S, s.id);
      }
      drop(S.assigns, function (a) { return a.family === f.id || (q.slot && a.slot === q.slot); });
      if (q.slot) S.assigns.push({ family: f.id, slot: q.slot, status: 'fixed', at: env.now });
      f.told = f.seen = ''; assign(S, env.now);
    },
    confirm: function (S, q, env) {
      var link = linkBase(q), res = [];
      (q.list || []).forEach(function (x) {
        var f = find(S.families, x.family), a = f && byFam(S.assigns, f.id);
        if (!a || a.slot !== x.slot) { res.push({ id: x.family, ok: false, changed: true, why: '見ている間に日時が変わったので、確定していません' }); return; }
        if (a.status === 'confirmed') return;
        a.status = 'confirmed'; a.at = env.now; f.told = f.seen = '';
        log(S, env, f, 'confirm', '確定', when(find(S.slots, a.slot)));
        if (q.mail) res.push(mailTo(S, env, f, 'confirm', link));
      });
      assign(S, env.now); return { res: res };
    },
    send: function (S, q, env) { var link = linkBase(q); return { res: (q.ids || []).map(function (id) { return mailTo(S, env, must(S.families, id), q.kind, link); }) }; },
    mark: function (S, q, env) { var f = must(S.families, q.id); if (q.kind === 'confirm') { var a = byFam(S.assigns, f.id); if (!a || a.status !== 'confirmed') fail('まだ確定していません'); } if (q.kind === 'confirm') f.seen = q.undo ? '' : env.now; else f.asked = q.undo ? '' : env.now; log(S, env, f, q.kind, '手で記録', q.undo ? '取り消した' : '伝えたことにした'); },
    announce: function (S, q, env) {
      var k = q.kind === 'confirm' ? 'toldAll' : 'announced';
      S.settings[k] = q.undo ? '' : env.now; log(S, env, null, q.kind, 'LINE（全員）', q.undo ? '取り消した' : '送ったことにした');
    },
    reply: function (S, q, env) {
      var f = must(S.families, q.id), a = byFam(S.assigns, f.id); if (a && a.status === 'confirmed') fail('確定ずみです。日時を変えるときは、日程表から移してください');
      putReply(S, f, readReply(S, q, f.id), env.now); assign(S, env.now);
    },
    inboxLink: function (S, q, env) {
      var x = must(S.inbox, q.id), f;
      if (q.family) f = must(S.families, q.family);
      else { f = { id: env.id(), name: x.name, grade: x.grade, email: '', token: env.token(), asked: env.now, told: '', seen: '', pin: '', alias: '', src: 'web' }; S.families.push(f); }
      var a = byFam(S.assigns, f.id); if (a && a.status === 'confirmed') fail(f.name + 'さんは確定ずみです。日時を変えるときは、日程表から移してください');
      if (x.email) f.email = x.email;
      f.pin = x.pin; f.alias = x.name;
      putReply(S, f, { ok: x.ok, first: x.first, none: x.none, comment: x.comment }, x.at);
      drop(S.inbox, function (i) { return i.id === x.id; }); assign(S, env.now);
    },
    inboxDrop: function (S, q) { drop(S.inbox, function (i) { return i.id === q.id; }); },
    testMail: function (S, q, env) { var m = email(q.to) || fail('送り先を入れてください'); if (env.quota() < 1) fail('今日送れるメールの数を超えました'); env.mail(m, '【テスト】' + line(S.settings.title, 100), '懇談会の日程調整アプリからのテストメールです。', S.settings.sender); },
    newEvent: function (S, q, env) {
      if (env.archive) env.archive(S);
      S.slots.length = S.replies.length = S.assigns.length = S.inbox.length = 0;
      S.settings.title = line(q.title, 200) || S.settings.title; S.settings.deadline = ''; S.settings.share = env.token();
      S.families.forEach(function (f) { f.asked = ''; f.told = f.seen = f.pin = f.alias = ''; f.token = env.token(); });
      S.settings.announced = S.settings.toldAll = '';
    }
  };
  function unpinned(S, slotId) { S.assigns.forEach(function (a) { if (a.slot === slotId && a.status !== 'auto') fail((find(S.families, a.family) || {}).name + 'さんが決まっている枠です。先に、別の枠へ移してください'); }); }

  function init(S, env) {
    ['families', 'slots', 'replies', 'assigns', 'inbox', 'log'].forEach(function (k) { S[k] = S[k] || []; });
    S.settings = S.settings || {};
    Object.keys(DEFAULTS).forEach(function (k) { if (S.settings[k] == null || (S.settings[k] === '' && /^tpl/.test(k))) S.settings[k] = DEFAULTS[k]; });
    if (!S.settings.share) S.settings.share = env.token();
    return S;
  }
  // 窓口。admin は、合言葉を確かめた後にだけ true にして渡すこと。
  function handle(S, q, env, admin) {
    try {
      init(S, env);
      var side = q.side === 'admin' ? ADMIN : PARENT;
      if (side === ADMIN && !admin) return { ok: false, auth: true, error: '合言葉が違います' };
      if (!Object.prototype.hasOwnProperty.call(side, q.do)) fail('この操作はできません');
      var before = JSON.stringify(S), out;
      try { out = side[q.do](S, q, env) || {}; }
      catch (e) { var b = JSON.parse(before); Object.keys(b).forEach(function (k) { S[k] = b[k]; }); throw e; }
      if (side === ADMIN) { out.state = S; out.today = today(env.now); }
      return { ok: true, data: out, changed: JSON.stringify(S) !== before };
    } catch (e) { return { ok: false, error: e.user ? e.message : 'うまくいきませんでした：' + e.message }; }
  }
  return { handle: handle, init: init, assign: assign, when: when, day: day, fill: fill, message: message, oks: oks, norm: norm, DEFAULTS: DEFAULTS };
})();
if (typeof module !== 'undefined') module.exports = KD;
