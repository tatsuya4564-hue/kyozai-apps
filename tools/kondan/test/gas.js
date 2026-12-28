// 本物の Code.gs を、スプレッドシートのまねの上で動かすサーバー
const vm=require('vm'),fs=require('fs'),crypto=require('crypto'),path=require('path');
module.exports=function(){const sheets={},props={},cache={},sent=[],alerts=[];
 class Sh{constructor(){this.d=[]}getLastRow(){return this.d.length}getMaxRows(){return Math.max(1000,this.d.length)}insertRowsAfter(){}
  setColumnWidth(){}
  getRange(r,c,h,w){const t=this;const o={setNumberFormat(){return o},setValues(v){if(v.length!==h||v.some(x=>x.length!==w))throw Error('範囲の形が違う');v.forEach((x,i)=>{while(t.d.length<r+i)t.d.push([]);t.d[r-1+i]=x.map(y=>{if(/^=/.test(y))throw Error('計算式になる');return String(y).replace(/^'/,'')})});return o},
   getDisplayValues(){return Array.from({length:h},(_,i)=>Array.from({length:w},(_,j)=>(t.d[r-1+i]||[])[c-1+j]??''))},clearContent(){t.d.splice(r-1,h)}};return o}}
 const ss={getId:()=>'ID',getSheetByName:n=>sheets[n]||null,insertSheet:n=>sheets[n]=new Sh()};
 const G={console,SpreadsheetApp:{getActiveSpreadsheet:()=>ss,openById:()=>ss,flush(){},getUi:()=>({alert:m=>alerts.push(m)})},PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]??null,setProperty:(k,v)=>{props[k]=v}})},LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},
  MailApp:{getRemainingDailyQuota:()=>100-sent.length,sendEmail:(...a)=>sent.push(a)},CacheService:{getScriptCache:()=>({get:k=>cache[k]??null,put:(k,v)=>{cache[k]=v}})},ContentService:{MimeType:{JSON:1},createTextOutput:t=>({t,setMimeType(){return this}})},
  Utilities:{getUuid:()=>crypto.randomUUID(),base64EncodeWebSafe:b=>Buffer.from(b).toString('base64url'),computeDigest:(a,k)=>crypto.createHash('sha256').update(k).digest(),DigestAlgorithm:{SHA_256:1},Charset:{UTF_8:1}}};
 vm.createContext(G);vm.runInContext(fs.readFileSync(process.env.OUT+'tools/kondan/Code.gs.txt','utf8'),G);vm.runInContext('setup()',G);
 return {sheets,props,sent,alerts,post:b=>{G.__e={postData:{contents:b}};return vm.runInContext('doPost(__e)',G).t}}};
