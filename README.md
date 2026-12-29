# 教材アプリ（先生用サイト）

ほかの教室の先生に配るためのサイト。GitHub Pages で公開し、このリポジトリに push すると1〜2分で全員の端末に反映される。

- 入口：`index.html`（アプリ一覧。ホーム画面に追加するのはこのページ）
- アプリ本体：`apps/<名前>/index.html`（1アプリ＝1ファイル。claude.ai のアーティファクトから取り出したもの）
- `sw.js`：ネット優先で最新版を出し、オフラインのときだけ保存した版を出す。デプロイのたびに VERSION を変える
- パスはすべて相対パス（GitHub Pages の /kyozai-apps/ の下でも動くように）

## 更新のしかた（Claude 向け）
※ このリポジトリが正本。プロジェクトファイルの build.py で作り直すと、あとから足したアプリ（juken-print など）が消えるので使わないこと。

1. `apps/<名前>/index.html` を直す（または claude.ai 側で直した HTML を取り出して置きかえる）。
   置きかえるときは、`<head>` 直後の manifest などのタグと、`</body>` 直前の「◀一覧」タブ＋service worker 登録を残すこと。
   claude.ai 専用の `window.claude.use('downloads')` は外では使えないので、ふつうのダウンロードにする（英語マップ・漢字語句ツールは対応済み）。
2. `sw.js` の `VERSION` と `index.html` の更新日を新しくする。
3. 新しいアプリを足すときは `apps/<名前>/` を作り、`index.html` の `APPS`（`sub` に教科タブ：eigo / math / kokugo / rika / shakai / juken / seito / drive）と `sw.js` の `CORE` に足す。
4. commit して main に push。

## アプリと元のアーティファクト
| フォルダ | 元のアーティファクト |
|---|---|
| eigo-map | 英語さかのぼりマップ（f96f23c3-b35c-4608-be1c-47c9b17dcb01） |
| sansu-sugaku-map | 算数・数学さかのぼりマップ（e6b9b7d3-cf11-4ccc-913a-fd2feeccdd48） |
| sansu-map | 算数さかのぼりマップ（cf9e614e-5dbc-427f-83e1-2860db9e309a） |
| rika-map | 理科さかのぼりマップ（fe11e357-1b4c-48e8-a27e-01f2c8e13386） |
| kanji-goku | 漢字・語句ツール（0b97954c-7535-4af1-9373-33ae150e2f59） |
| kanji50 | 漢字50問テスト練習プリント（517d6211-e3bb-4e7d-a09c-3b16e25b5d0f） |
| chikyugi | 世界地理 地球儀（78bbcd2f-c210-4333-bb31-a996842e3556） |
| benkyokku | ベンキョック 縦スワイプ学習（95812f39-369c-468d-acdd-6fbef0bae07e）。サーバーなしのデモモード（記録は端末に保存） |
| juken-print | 受験プリント印刷アプリ（9a932ea6-5281-43d7-880b-f63fde278ce3）。ページ画像（pages/・thumbs/）も同じフォルダに置く。中身の元データとページ生成は別管理（画像を差しかえて更新） |

## 懇談会の日程（apps/kondan・apps/kondan-renshu・kondan）
- アーティファクトではなく、`tools/kondan/src/` を直して `python3 tools/kondan/src/build.py` で作る。**`apps/kondan/`・`apps/kondan-renshu/`・`kondan/` の index.html は手で直さない**
- `apps/kondan/` … 塾の画面（本番用）。専用リンク（`#k-合言葉`）から開く。リンクはスプレッドシートのシート「開くリンク」にある。合言葉なしでは名簿と回答は取り出せない。iPhoneのホーム画面から直接開けるように、このページには manifest を付けない
- `apps/kondan-renshu/` … 練習用のアプリ。だれでも使える。サーバーにはつながらず、閉じると消える
- `kondan/` … 保護者の画面。LINEで送ったリンクからだけ開く。一覧へのリンクは置かない
- データはGoogleスプレッドシート（Apps Script のコードは `tools/kondan/Code.gs.txt`）。つなぎ先は `tools/kondan/src/DEP.txt`（公開されてよいID）。**合言葉・名簿・回答はこのリポジトリに入れない**
- 試験: `node tools/kondan/test/core.test.js`、`node tools/kondan/test/e2e.js`（Playwright。DEP=DEP-1_x で build したものを使う）
