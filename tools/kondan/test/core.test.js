const KD=require('../src/core.js');const assert=require('assert');
let c=0;const mk=()=>{const sent=[];return {sent,now:Date.UTC(2027,0,5,3),id:()=>'k'+(++c),token:()=>'tok'+String(++c).padStart(15,'0'),quota:()=>100,_t:{},tries(k,n){return this._t[k]=(this._t[k]||0)+n},mail:(...a)=>{if(/bad/.test(a[0]))throw Error('宛先エラー');sent.push(a)}}};
const L='https://x.github.io/k/#dep.';
const run=(S,e,q,adm=true)=>{const r=KD.handle(S,q,e,adm);return r};
const A=(S,e,d,q={})=>{const r=run(S,e,{side:'admin',do:d,...q});assert(r.ok,d+': '+r.error);e.now+=1000;return r.data};
const nodup=S=>{assert.equal(new Set(S.assigns.map(a=>a.slot)).size,S.assigns.length);assert.equal(new Set(S.assigns.map(a=>a.family)).size,S.assigns.length)};
// 総当たりとの突き合わせ（乱数 1500 回）：決まる数が最大、その中で第1希望の数が最大、重複なし
let seed=7;const R=n=>{seed=(seed*1103515245+12345)&0x7fffffff;return (seed>>8)%n};
for(let t=0;t<1500;t++){const nf=1+R(5),ns=1+R(5);const S={slots:[],replies:[],assigns:[],families:[]};
 for(let j=0;j<ns;j++)S.slots.push({id:'s'+j,closed:R(8)===0?1:0});
 for(let i=0;i<nf;i++){const ok=S.slots.filter(()=>R(2)).map(s=>s.id);S.replies.push({family:'f'+i,at:R(3),ok:ok.join(' '),first:ok.length&&R(3)?ok[R(ok.length)]:''})}
 KD.assign(S,1);nodup(S);
 for(const a of S.assigns){assert(S.replies.find(r=>r.family===a.family).ok.split(' ').includes(a.slot));assert(!S.slots.find(s=>s.id===a.slot).closed)}
 const score=l=>[l.length,l.filter(([r,s])=>!r.first||r.first===s).length];let best=[0,0];
 (function go(i,used,l){if(i===nf){const x=score(l);if(x[0]>best[0]||x[0]===best[0]&&x[1]>best[1])best=x;return}go(i+1,used,l);for(const s of S.replies[i].ok.split(' '))if(s&&!used.has(s)&&!S.slots.find(z=>z.id===s).closed)go(i+1,new Set([...used,s]),[...l,[S.replies[i],s]])})(0,new Set,[]);
 assert.deepEqual(score(S.assigns.map(a=>[S.replies.find(r=>r.family===a.family),a.slot])),best)}
console.log('OK 割り当て：総当たり1500通りと一致');
// 流れ
const e=mk(),S={};A(S,e,'state');
A(S,e,'saveSettings',{v:{title:'冬の懇談会',place:'教室',sender:'塾',deadline:'2027-01-12'}});
A(S,e,'addFamilies',{list:[{name:'A子',grade:'小4',email:'a@x.jp'},{name:'B太',grade:'小3',email:''},{name:'C美',grade:'小2',email:'bad@x.jp'},{name:'D',grade:''}]});
let r=A(S,e,'addSlots',{dates:['2027-01-20'],from:'16:00',to:'17:00',len:15,gap:5,bfrom:'16:15',bto:'16:30'});
assert.deepEqual(S.slots.map(s=>s.start+'-'+s.end),['16:00-16:15','16:30-16:45']);
r=A(S,e,'addSlots',{dates:['2027-01-20'],from:'16:00',to:'17:00',len:15,gap:0});assert.deepEqual([r.added,r.skip],[2,2]);assert.equal(S.slots.length,4);
const P=(d,q)=>run(S,e,{side:'parent',do:d,...q},false);const [a,b,m,d]=S.families,s=S.slots.map(x=>x.id);
assert(!run(S,e,{side:'admin',do:'state'},false).ok);assert(!P('constructor',{}).ok);assert(!P('get',{t:'zzz'}).ok);assert(!P('get',{t:''}).ok);
assert.equal(P('get',{t:a.token}).data.slots.length,4);assert(!JSON.stringify(P('get',{t:a.token})).includes('B太'));
assert(!P('reply',{t:a.token,ok:[]}).ok);
assert(P('reply',{t:a.token,ok:[s[0],s[1]],first:s[0]}).ok);e.now+=1000;assert(P('reply',{t:b.token,ok:[s[0]]}).ok);nodup(S);
assert.equal(S.assigns.find(x=>x.family===b.id).slot,s[0]);assert.equal(S.assigns.find(x=>x.family===a.id).slot,s[1]);
assert(P('reply',{t:m.token,ok:[s[2]],comment:'=IMPORTXML("x")'}).ok);
// 確定：見ていたものと違えば確定しない／送信失敗は残る
r=A(S,e,'confirm',{link:L,mail:1,list:[{family:a.id,slot:s[0]}]});assert(r.res[0].changed);assert.equal(S.assigns.find(x=>x.family===a.id).status,'auto');
r=A(S,e,'confirm',{link:L,mail:1,list:[{family:a.id,slot:s[1]},{family:m.id,slot:s[2]},{family:b.id,slot:s[0]}]});
assert.deepEqual(r.res.map(x=>x.ok),[true,false,false]);{const F=S.families;assert(F[0].told&&!F[2].told&&!F[1].told)};assert.equal(e.sent.length,1);assert(e.sent[0][2].includes('1月20日（水） 16:15〜16:30'),e.sent[0][2]);
assert(P('get',{t:a.token}).data.confirmed);assert(!P('reply',{t:a.token,ok:[s[3]]}).ok);
assert.deepEqual(P('get',{t:d.token}).data.slots.map(x=>x.id),[s[3]]);assert(!P('reply',{t:d.token,ok:[s[0]]}).ok);
// 確定した枠には入れられない・止められない・消せない
for(const q of [['place',{family:d.id,slot:s[0]}],['closeSlot',{id:s[0],closed:1}],['delSlots',{ids:[s[3],s[0]]}]])assert(!run(S,e,{side:'admin',do:q[0],...q[1]}).ok);assert.equal(S.slots.length,4);
A(S,e,'place',{family:a.id,slot:s[3]});assert.equal(S.assigns.find(x=>x.family===a.id).status,'fixed');assert(!S.families[0].told);nodup(S);
// 確認しました
A(S,e,'confirm',{link:L,list:[{family:a.id,slot:s[3]}]});let g=P('get',{t:a.token}).data;assert(!g.seen);assert(!P('seen',{t:a.token,when:'x'}).ok);assert(P('seen',{t:a.token,when:g.confirmed}).ok);assert(S.families[0].seen);
// 共通リンク
const share=S.settings.share,Q=(name,o)=>P('pubReply',{t:share,name,pin:'1234',ok:[s[1]],...o});
assert(!Q('D',{pin:'12'}).ok);assert(Q('Ｄ',{pin:'１２３４'}).ok);assert.equal(S.replies.filter(x=>x.family===d.id).length,1);
assert.equal(P('look',{t:share,name:'D',pin:'1234'}).data.t,S.families[3].token);assert(!P('look',{t:share,name:'D',pin:'9999'}).ok);
assert(Q('D',{pin:'5555'}).ok);assert.equal(S.inbox.length,1);assert(!P('look',{t:share,name:'A子',pin:''}).ok);
assert(Q('知らない',{email:'q@x.jp'}).ok);assert(Q('知らない').ok);assert.equal(S.inbox.length,2);assert(P('look',{t:share,name:'知らない',pin:'1234'}).data.pending);
A(S,e,'inboxLink',{id:S.inbox[1].id});assert.equal(S.families.length,5);assert(P('look',{t:share,name:'知らない',pin:'1234'}).data.t);A(S,e,'inboxDrop',{id:S.inbox[0].id});nodup(S);
for(let i=0;i<12;i++)g=P('look',{t:share,name:'B太',pin:String(1000+i)});assert(/しばらく/.test(g.error));
assert(!P('reply',{t:d.token,ok:[s[1]],email:'a@x.jp,b@x.jp'}).ok);
e.now=Date.UTC(2027,0,12,14,59);assert(P('reply',{t:d.token,ok:[s[1]]}).ok);e.now=Date.UTC(2027,0,12,15,0);assert(!P('reply',{t:d.token,ok:[s[1]]}).ok);
A(S,e,'newEvent',{title:'春'});assert.equal(S.slots.length,0);assert.equal(S.families.length,5);
{const S2={},e2=mk();A(S2,e2,'addSlots',{dates:['2027-01-20'],from:'16:00',to:'17:00',len:15});
 for(const n of['あ','い','あ'])assert(KD.handle(S2,{side:'parent',do:'pubReply',t:S2.settings.share,name:n,pin:n+'1'===''?'':'1111',ok:[S2.slots[0].id]},e2,false).ok);assert.equal(S2.families.length,2);assert.equal(S2.assigns.length,1);assert.equal(S2.inbox.length,1)}
console.log('OK 一連の流れ・権限・締切・送信失敗');
{const S={slots:[],replies:[],assigns:[]};for(let i=0;i<300;i++)S.slots.push({id:'s'+i});for(let i=0;i<200;i++)S.replies.push({family:'f'+i,at:i,ok:S.slots.filter(()=>R(3)==0).map(x=>x.id).join(' '),first:''});const t=Date.now();KD.assign(S,1);nodup(S);console.log('200家庭×300枠',Date.now()-t,'ms',S.assigns.length)}
