# dist/ を作る。DEP.txt には、Apps Script のウェブアプリのID（…/macros/s/ここ/exec）を入れる
import os
os.chdir(os.path.dirname(os.path.abspath(__file__)))
R=lambda f:open(f,encoding='utf8').read()
OUT=os.environ.get('OUT') or '../../../'  # 試験のときは OUT を別の場所にする
core,ui,css=R('core.js'),R('ui.js'),R('app.css'); dep=os.environ.get('DEP') or R('DEP.txt').strip()
def W(f,s):
    f=OUT+f; os.makedirs(os.path.dirname(f),exist_ok=True); open(f,'w',encoding='utf8').write(s)
def page(title,js,extra=''):
    assert '</script' not in js
    return f'<!DOCTYPE html>\n<html lang="ja"><head>{extra}\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n<title>{title}</title>\n<style>\n{css}</style></head>\n<body><div id="app"></div>\n<script>\n{js}\n</script></body></html>\n'
priv='<meta name="robots" content="noindex"><meta name="referrer" content="no-referrer">'
site=lambda t:'<link rel="apple-touch-icon" href="../../icons/icon-180.png"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="'+t+'"><meta name="theme-color" content="#ffd338">'
sw='\nif("serviceWorker"in navigator)navigator.serviceWorker.register("../../sw.js").catch(function(){});'
W('kondan/index.html',page('懇談会の日程',core+ui+R('parent.js')+R('boot-parent.js'),priv))
W('apps/kondan/index.html',page('懇談会（本番）',"var DEP = '"+dep+"';\n"+core+ui+R('parent.js')+R('admin.js')+R('boot-admin.js')+sw,site('懇談会')+priv))
# 練習用は別のアプリ。つなぎ先（DEP）を入れない
W('apps/kondan-renshu/index.html',page('懇談会（練習）',core+ui+R('parent.js')+R('admin.js')+R('practice.js')+R('boot-practice.js')+sw,site('懇談会の練習')+priv+'<style>.kd .bar{background:#bfe3c8}</style>'))
W('tools/kondan/Code.gs.txt','/**\n * @OnlyCurrentDoc\n */\n'+core.replace("if (typeof module !== 'undefined') module.exports = KD;\n",'')+R('sheet.js'))
