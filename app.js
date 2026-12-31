'use strict';
const KEY='le-mie-finanze-v1',$=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const eur=n=>(Math.abs(n)<0.005?0:n).toLocaleString('it-IT',{style:'currency',currency:'EUR',useGrouping:'always'}).replace('-','−');
const iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const today=()=>iso(new Date());
const mName=m=>new Date(m+'-15').toLocaleDateString('it-IT',{month:'long',year:'numeric'});
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const num=v=>{let s=String(v).replace(/[€\s+]/g,'').replace('−','-').replace('EUR','');
 if(s.includes(',')&&s.lastIndexOf(',')>s.lastIndexOf('.'))s=s.replace(/\./g,'').replace(',','.');
 else if(/^-?\d{1,3}(\.\d{3})+$/.test(s))s=s.replace(/\./g,'');else s=s.replace(/,/g,'');
 const n=Number(s);return s&&isFinite(n)?Math.round(n*100)/100:null};
const Cap=t=>t[0].toUpperCase()+t.slice(1),perc=n=>String(n).replace('.',',')+'%',spese=n=>n+(n===1?' spesa':' spese');
let S=null,tab='home',month=today().slice(0,7),q='';
try{S=JSON.parse(localStorage.getItem(KEY))}catch(e){}
const r2=n=>Math.round(n*100)/100;
const tagFor=(date,category)=>(S.tags||[]).find(g=>g.from&&date>=g.from&&date<=(g.to||g.from)&&category!=='Casa e bollette')?.name;
function autoTag(t){if(t.type==='expense'&&!t.rec&&!t.tag&&!t.nd){const g=tagFor(t.date,t.cat);if(g)t.tag=g}return t}
function addMonths(d,n,day){const[y,m]=d.split('-').map(Number),last=new Date(y,m-1+n+1,0).getDate();return iso(new Date(y,m-1+n,Math.min(day,last),12))}
function migrate(){for(const r of S.recurring){if(r.every)continue;r.every=({Annual:12,Yearly:12,Quarterly:3})[r.freq]||1;r.type=r.type||'expense';
 if(r.every===1){const base=S.cutover.slice(0,8)+'01';r.next=addMonths(base,1,r.day);r.auto=true}else{r.next='';r.auto=false}}}
const sameAs=(r,date)=>S.tx.some(t=>t.acc===r.acc&&Math.abs(t.amt-r.amt)<.01&&Math.abs(new Date(t.date)-new Date(date))<=5*864e5&&!t.nd&&(!t.rec||t.rec===r.id));
function record(r,date){let amt=r.amt;if(r.type==='debt'){const d=debtOf(r.debt);if(!d)return;amt=Math.min(amt,owedOn(d,date).owed);if(amt<=0.005)return}
 S.tx.push({id:uid(),type:r.type,acc:r.acc,...(r.type==='transfer'?{to:r.to}:{}),cat:r.cat,desc:r.desc,amt,date,rec:r.id,...(r.type==='debt'?{debt:r.debt,ts:Date.now()}:{})})}
const balAt=(a,date)=>bal(a)-(bal(a)-a.opening-S.tx.reduce((s,t)=>{if(t.h||t.date>date)return s;
 if(t.acc===a.id)s+=t.type==='income'?t.amt:-t.amt;if(t.type==='transfer'&&t.to===a.id)s+=t.amt2??t.amt;return s},0));
function postInterest(){let n=0;for(const a of S.accounts){if(!a.rate||!a.intNext)continue;
 while(a.intNext<today().slice(0,7)){const[y,m]=a.intNext.split('-').map(Number),days=new Date(y,m,0).getDate();let v=0;
  for(let d=1;d<=days;d++)v+=Math.max(0,balAt(a,a.intNext+'-'+String(d).padStart(2,'0')))*a.rate/36500;
  v=r2(v);if(v>0){if(!S.categories.some(c=>c.name==='Interessi'))S.categories.push({name:'Interessi',kind:'income',budget:null,months:{}});
   S.tx.push(({id:uid(),type:'income',acc:a.id,cat:'Interessi',desc:'Interessi · '+a.name,amt:v,date:a.intNext+'-'+days,intFor:a.intNext}))}
  a.intNext=iso(new Date(y,m,1,12)).slice(0,7);n++}}return n}
function post(){if(!S)return 0;migrate();let n=0,moved=false;for(const r of S.recurring){if(!r.active||!r.auto||!r.next||!acc(r.acc)||(r.type==='transfer'&&!acc(r.to))||(r.type==='debt'&&!debtOf(r.debt)))continue;
 for(let i=0;i<120&&r.next<=today();i++){if(!sameAs(r,r.next)){record(r,r.next);n++}r.next=addMonths(r.next,r.every,r.day);moved=true}}const k=postInterest();if(moved||k)save();return n+k}
const freq=n=>n===1?'Ogni mese':n===12?'Ogni anno':n===24?'Ogni 2 anni':`Ogni ${n} mesi`;
const nice=d=>new Date(d+'T12:00').toLocaleDateString('it-IT',{day:'numeric',month:'short',year:'numeric'});
function recRow(r){return `<div class="row" data-editrec="${r.id}"><div><span class="t">${esc(r.desc)}</span><small class="${r.next?'':'bad'}">${freq(r.every)} · ${esc(acc(r.acc)?.name)}<br>${!r.active?'In pausa':!r.next?'Imposta la prossima data':(r.auto?'Automatico il ':'Previsto il ')+nice(r.next)}</small></div><span class="amt ${r.type==='income'?'good':''}">${r.type==='income'?'+':''}${eur(r.amt)}</span></div>`}
function save(){S.changed=Date.now();try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){alert('Non riesco a salvare su questo telefono. Fai subito una copia di sicurezza.')}}
const blank=()=>({v:1,cutover:today(),accounts:[{id:'main',name:'Conto corrente',type:'current',include:true,opening:0}],
 categories:[['Stipendio o pensione','income'],['Altre entrate','income'],['Casa e bollette','expense'],['Trasporti e viaggi','expense'],['Spesa alimentare','expense'],['Ristoranti e svago','expense'],['Acquisti','expense'],['Salute','expense'],['Sport','expense'],['Altro / Commissioni','expense'],['Risparmio','saving'],['Fondo pensione','saving'],['Giroconto','transfer'],['Rettifica','adjust']].map(([name,kind])=>({name,kind,budget:null,months:{}})),tx:[],rules:[],recurring:[],seen:[]});
const acc=id=>S.accounts.find(a=>a.id===id);
const cat=n=>S.categories.find(c=>c.name===n)||{name:n,kind:'expense',months:{}};
const bal=a=>Math.round((a.opening+S.tx.reduce((s,t)=>{if(t.h)return s;
 if(t.type==='income'&&t.acc===a.id)s+=t.amt;if(t.type!=='income'&&t.acc===a.id)s-=t.amt;if(t.type==='transfer'&&t.to===a.id)s+=t.amt;return s},0))*100)/100;
const spent=(c,m)=>S.tx.reduce((s,t)=>s+(t.type==='expense'&&t.cat===c&&t.date.startsWith(m)?t.amt:0),0);
const limit=(c,m)=>c.months?.[m]??c.budget;
const income=m=>S.tx.reduce((s,t)=>s+(t.type==='income'&&cat(t.cat).kind==='income'&&t.date.startsWith(m)?t.amt:0),0);

const bar=(v,max)=>`<div class="bar"><i class="${v>max+.004?'over':''}" style="width:${Math.max(0,Math.min(100,max?v/max*100:v?100:0))}%"></i></div>`;
const monthBar=()=>`<div class="month"><button data-do="prev" aria-label="Mese precedente">‹</button><span>${Cap(mName(month))}</span><button data-do="next" aria-label="Mese successivo">›</button></div>`;
function txRow(t){const sign=t.type==='income'?'+':t.type==='transfer'?'':'−';
 const where=t.type==='transfer'?`${esc(acc(t.acc)?.name)} → ${esc(acc(t.to)?.name)}`:`${esc(t.cat)} · ${esc(acc(t.acc)?.name)}`;
 const when=t.nd?'':new Date(t.date+'T12:00').toLocaleDateString('it-IT',{day:'numeric',month:'short'})+' · ';
 const extra=(t.tag?' · #'+esc(t.tag):'');
 return `<div class="row" data-tx="${t.id}"><div><span class="t">${esc(t.desc||t.cat)}</span><small>${when}${where}${extra}</small></div><span class="amt ${t.type==='income'?'good':''}">${sign}${eur(t.amt)}</span></div>`}
function catRows(all){const list=S.categories.filter(c=>c.kind==='expense').map(c=>({c,s:spent(c.name,month),l:limit(c,month)})).filter(x=>all||x.s||x.l);
 list.sort((a,b)=>b.s-a.s);
 return list.map(({c,s,l})=>`<div class="row" data-cat="${esc(c.name)}"><div><div style="display:flex;justify-content:space-between"><span>${esc(c.name)}</span><span class="amt">${eur(s)}</span></div>${bar(s,l??s)}<small class="${l!=null&&s>l+.004?'bad':''}">${l==null?'Nessun limite':s>l+.004?eur(s-l)+' oltre il limite di '+eur(l):'Restano '+eur(l-s)+' su '+eur(l)}${c.months?.[month]!=null?' · solo questo mese':''}</small></div></div>`).join('')||'<div class="row"><small>Ancora nulla questo mese.</small></div>'}
function totals(){let l=0,s=0,all=0;for(const c of S.categories.filter(c=>c.kind==='expense')){const x=spent(c.name,month),m=limit(c,month);all+=x;if(m!=null){l+=m;s+=x}}return{l,s,all}}

const views={
 home(){const inc=S.accounts.filter(a=>a.include),total=inc.reduce((s,a)=>s+bal(a),0),other=S.accounts.filter(a=>!a.include&&a.type!=='pension').reduce((s,a)=>s+bal(a),0),t=totals();
  const due=S.recurring.filter(r=>r.active&&r.type!=='income'&&r.next&&r.next.startsWith(month)&&r.next>=today()).sort((a,b)=>a.next.localeCompare(b.next));
  const stale=!S.backup||(S.changed>S.backup&&Date.now()-S.backup>7*864e5);
  return `<div style="display:flex;justify-content:space-between;align-items:center"><h1>Le mie finanze</h1><button data-do="settings">Impostazioni</button></div>
  ${stale?'<div class="banner" data-do="backup">I tuoi dati sono solo su questo telefono. Tocca qui per farne una copia.</div>':''}
  <div class="hero"><small>Disponibile da spendere</small><b>${eur(total)}</b><small>Risparmi, investimenti e salvadanai: ${eur(other)}</small></div>
  ${monthBar()}
  <div class="card"><div class="row" data-tab="budgets"><div><small>${t.l&&t.s>t.l?'Oltre il budget di':'Restano nel budget'}</small><div class="amt ${t.s>t.l&&t.l?'bad':''}" style="font-size:24px">${t.l?eur(Math.abs(t.l-t.s)):'Imposta i limiti'}</div>${bar(t.s,t.l)}<small>Speso ${eur(t.all)} · Entrate ${eur(income(month))}</small></div></div></div>
  <h2>Viaggi ed etichette</h2><div class="card">${(S.tags||[]).slice().reverse().map(g=>{const r=S.tx.filter(t=>t.tag===g.name&&t.type==='expense');return `<div class="row" data-tag="${esc(g.name)}"><div><span class="t">${esc(g.name)}</span><small>${g.from?nice(g.from)+' – '+nice(g.to||g.from)+' · ':''}${spese(r.length)}</small></div><span class="amt">${eur(r.reduce((s,t)=>s+t.amt,0))}</span></div>`}).join('')}<div class="row" data-do="newtag"><span>+ Nuovo viaggio o etichetta</span></div></div>
  ${trend()}
  ${debtPaid(month)?`<div class="card"><div class="row" data-seg="debts" data-tab="wealth"><div>Rate dei debiti<br><small>Fuori dai budget</small></div><span class="amt">${eur(debtPaid(month))}</span></div></div>`:''}
  <h2>Dove sono andati i soldi</h2><div class="card">${catRows(false)}</div>
  ${due.length?`<h2>In arrivo questo mese</h2><div class="card">${due.map(recRow).join('')}</div>`:''}`},
 recurring(){const sorted=[...S.recurring].sort((a,b)=>(b.active-a.active)||(a.next||'').localeCompare(b.next||''));
  const per=S.recurring.filter(r=>r.active&&(r.type==='expense'||r.type==='debt')).reduce((s,r)=>s+r.amt/r.every,0);
  const g=(title,k)=>{const a=sorted.filter(r=>r.type===k);return a.length?`<h2>${title}</h2><div class="card">${a.map(recRow).join('')}</div>`:''};
  return `<h1>Pagamenti ricorrenti</h1><div class="hero"><small>Pagamenti, media al mese</small><b>${eur(per)}</b></div><button class="p" data-do="newrec" style="margin:0">+ Nuovo pagamento ricorrente</button>${g('Rate dei debiti','debt')}${g('Pagamenti','expense')}${g('Entrate','income')}${g('Giroconti','transfer')}`},
 activity(){return `<h1>Movimenti</h1>${monthBar()}<input id="q" placeholder="Cerca in tutti i mesi" value="${esc(q)}"><div id="list" style="margin-top:10px">${list()}</div>`},
 budgets(){const t=totals();return `<h1>Budget</h1>${monthBar()}<div class="card"><div class="row"><div>Budget totale ${eur(t.l)}<br><small>Speso in queste categorie ${eur(t.s)}</small></div></div></div><div class="card">${catRows(true)}</div>${debtPaid(month)?`<div class="card"><div class="row" style="cursor:default"><div>Rate dei debiti<br><small>Fuori dai budget</small></div><span class="amt">${eur(debtPaid(month))}</span></div></div>`:''}${categoryPie()}<button class="g" data-do="newcat">+ Nuova categoria</button>`},
 pots(){const group=(title,f)=>{const a=S.accounts.filter(f);return a.length?`<h2>${title}</h2><div class="card">${a.map(x=>{const b=bal(x);return `<div class="row" data-acc="${x.id}"><div><span class="t">${esc(x.name)}</span>${x.target?bar(b,x.target).replace('over','')+`<small>${Math.round(b/x.target*100)}% di ${eur(x.target)}</small>`:`<small>${TYPES.find(y=>y[0]===x.type)?.[1]||''}</small>`}</div><span class="amt ${b<0?'bad':''}">${eur(b)}</span></div>`}).join('')}</div>`:''};
  return `<button class="p" data-do="newpot" style="margin:0">+ Nuovo conto o salvadanaio</button>${group('Salvadanai e risparmi',a=>['pot','reserve'].includes(a.type))}${group('Conti di tutti i giorni',a=>['current','card'].includes(a.type))}${group('Investimenti e fondo pensione',a=>['investment','pension'].includes(a.type))}`}
};
function list(){const r=S.tx.filter(t=>q?(t.desc+' '+t.cat+' '+(t.tag||'')).toLowerCase().includes(q.toLowerCase()):t.date.startsWith(month)).sort((a,b)=>b.date.localeCompare(a.date));
 return r.length?`<div class="card">${r.slice(0,250).map(txRow).join('')}</div>${r.length>250?'<small>Sono mostrati gli ultimi 250.</small>':''}`:'<small>Nessun movimento.</small>'}

function render(){
 if(!S){$('#nav').innerHTML='';$('#m').innerHTML=`<h1>Le mie finanze</h1><div class="card"><div class="row"><div>I tuoi dati restano su questo telefono.</div></div></div><button class="p" data-do="empty">Inizia</button><button class="g" data-do="load">Ripristina una copia</button>`;return}
 $('#m').innerHTML=views[tab]();
 const more=['more','recurring','forecast','wealth'],I={home:'<path d="M3 11l9-8 9 8v10h-6v-6H9v6H3z"/>',activity:'<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',budgets:'<path d="M12 3a9 9 0 1 0 9 9h-9z"/><path d="M16 3.5A9 9 0 0 1 20.5 8H16z"/>',more:'<path d="M4 6h16M4 12h16M4 18h16"/>'};
 const b=(id,l)=>`<button data-tab="${id}" class="${tab===id||(id==='more'&&more.includes(tab))?'on':''}"><svg viewBox="0 0 24 24" aria-hidden="true">${I[id]}</svg>${l}</button>`;
 if(more.includes(tab)&&tab!=='more')$('#m').insertAdjacentHTML('afterbegin','<button data-tab="more">‹ Altro</button>');
 $('#nav').innerHTML=b('home','Home')+b('activity','Movimenti')+'<button class="add" data-do="add" aria-label="Aggiungi">+</button>'+b('budgets','Budget')+b('more','Altro');
 const i=$('#q');if(i)i.oninput=()=>{q=i.value;$('#list').innerHTML=list()};
}
const D=$('#d');
function sheet(title,body){D.innerHTML=`<div class="head"><h1 style="font-size:20px;margin:0">${title}</h1><button data-do="close">Chiudi</button></div>${body}`;D.querySelectorAll('input[inputmode=decimal]').forEach(i=>{for(const k of['value','placeholder'])if(/^-?\d+\.\d+$/.test(i[k]))i[k]=i[k].replace('.',',')});if(!D.open)D.showModal();D.scrollTop=0}
const close=()=>{D.close();render()};
const opts=(list,sel)=>list.map(([v,l])=>`<option value="${esc(v)}" ${v===sel?'selected':''}>${esc(l)}</option>`).join('');
const accOpts=s=>opts(S.accounts.map(a=>[a.id,a.name]),s);
const catOpts=(s,kinds)=>opts(S.categories.filter(c=>kinds.includes(c.kind)).map(c=>[c.name,c.name]),s);

/* round-ups: a payment sends the difference to the next pound into the chosen pot */
const roundUp=n=>n>0?((100-Math.round(n*100)%100)%100)/100:0;
const linkedRound=id=>S.tx.find(t=>t.roundOf===id);
function setRoundUp(p,on){const old=linkedRound(p.id);if(old?.key)return;if(old)S.tx=S.tx.filter(x=>x!==old);
 const a=acc(p.acc),to=a&&acc(a.roundTo),n=roundUp(p.amt);
 if(on&&p.type==='expense'&&to&&to!==a&&n)S.tx.push(({id:uid(),type:'transfer',acc:a.id,to:to.id,cat:'Giroconto',desc:'Arrotondamento',amt:n,date:p.date,roundOf:p.id}))}
function editTx(t,preset){
 const isNew=!t;t=t||{type:'expense',amt:'',desc:'',cat:'Spesa alimentare',acc:S.accounts[0].id,date:today(),...preset};
 let type=t.type,tagTouched=!isNew,ru=isNew||!!linkedRound(t.id);
 const draw=()=>{
  const el=(id,d)=>$('#'+id)?.value??d;
  const v={amt:el('amt',t.amt),desc:el('desc',t.desc),date:el('date',t.date),a:el('a',t.acc),to:el('to',t.to),c:el('c',t.cat),tag:el('tag',t.tag||'')};
  if(!tagTouched&&type==='expense')v.tag=tagFor(v.date,v.c)||'';
  sheet(isNew?'Aggiungi':'Modifica',`<div class="seg">${[['expense','Spesa'],['income','Entrata'],['transfer','Sposta'],...((S.debts||[]).length?[['debt','Debito']]:[])].map(([k,l])=>`<button data-type="${k}" class="${type===k?'on':''}">${l}</button>`).join('')}</div>
  <label>Importo (€)${type==='expense'?' · usa il meno per un rimborso':''}</label><input id="amt" inputmode="decimal" value="${esc(v.amt)}">
  <label>${type==='transfer'?'Da':'Conto o salvadanaio'}</label><select id="a">${accOpts(v.a)}</select>
  ${type==='transfer'?`<label>A</label><select id="to">${accOpts(v.to)}</select>`:''}
  ${type==='debt'?`<label>Quale debito</label><select id="debt">${opts(S.debts.map(d=>[d.id,d.name]),el('debt',t.debt))}</select>`:`<label>Categoria</label><select id="c">${catOpts(v.c,type==='expense'?['expense']:type==='income'?['income','adjust']:['transfer','saving'])}</select>`}
  ${type==='expense'?`<label>Viaggio o etichetta</label><select id="tag">${opts([['','Nessuna'],...(S.tags||[]).map(g=>[g.name,g.name])],v.tag)}</select>`:''}
  <label>Descrizione</label><input id="desc" value="${esc(v.desc)}">
  <label>Data</label><input id="date" type="date" value="${esc(v.date)}">
  <label id="rul" style="display:none;gap:10px;align-items:center"><input type="checkbox" id="ru" ${ru?'checked':''}> <span id="rut"></span></label>
  <button class="p" id="ok">Salva</button>${isNew?'':'<button class="g x" id="del">Elimina</button>'}`);
  const showRound=()=>{const a=acc($('#a').value),to=type==='expense'&&a&&acc(a.roundTo),n=to?roundUp(num($('#amt').value)):0;
   $('#rul').style.display=n?'flex':'none';if(n)$('#rut').textContent=`Arrotonda ${eur(n)} in ${to.name}`};
  $('#ru').onchange=e=>ru=e.target.checked;
  showRound();$('#amt').oninput=showRound;$('#a').onchange=showRound;
  const tg=$('#tag');if(tg)tg.onchange=()=>tagTouched=true;
  for(const id of['date','c']){const x=$('#'+id);if(x)x.onchange=draw}
  $$('[data-type]').forEach(b=>b.onclick=()=>{type=b.dataset.type;draw()});
  $('#ok').onclick=()=>{const amt=num($('#amt').value);if(!amt)return alert('Inserisci un importo.');
   const n={...t,id:t.id||uid(),type,amt,acc:$('#a').value,cat:type==='debt'?'Rate e debiti':$('#c').value,desc:$('#desc').value.trim(),date:$('#date').value||today()};
   delete n.tag;delete n.debt;if(type==='debt'){n.debt=$('#debt').value;if(isNew)n.ts=Date.now()}
   if(type==='transfer'){n.to=$('#to').value;if(n.to===n.acc)return alert('Scegli due conti diversi.')}else delete n.to;
   if($('#tag')&&$('#tag').value)n.tag=$('#tag').value;
   if(n.date!==t.date)delete n.nd;
   if(isNew)S.tx.push(n);else{S.tx[S.tx.findIndex(x=>x.id===t.id)]=n;
    if(n.key&&(n.cat!==t.cat||n.type!==t.type||n.to!==t.to))learn(n)}
   if(isNew||!t.roundOf)setRoundUp(n,ru);
   save();close()};
  const del=$('#del');if(del)del.onclick=()=>{if(confirm('Eliminare questo movimento?')){S.tx=S.tx.filter(x=>x.id!==t.id&&(x.roundOf!==t.id||x.key));save();close()}};
 };
 D.innerHTML='';draw();
}
function editCat(c){
 const isNew=!c;
 sheet(isNew?'Nuova categoria':esc(c.name),`${isNew?'<label>Nome</label><input id="n">':''}
 <label>Limite mensile (€), valido ogni mese</label><input id="b" inputmode="decimal" value="${c?.budget??''}">
 ${isNew?'':`<label>Limite diverso solo per ${mName(month)} (vuoto = quello mensile)</label><input id="o" inputmode="decimal" value="${c.months?.[month]??''}">`}
 <button class="p" id="ok">Salva</button>`);
 $('#ok').onclick=()=>{if(isNew){const name=$('#n').value.trim();if(!name||S.categories.some(x=>x.name===name))return alert('Scegli un nome nuovo.');c={name,kind:'expense',months:{}};S.categories.push(c)}
  c.budget=num($('#b').value);const o=$('#o');if(o){c.months=c.months||{};const v=num(o.value);if(v==null)delete c.months[month];else c.months[month]=v}save();close()};
}
function viewCat(c){
 const r=S.tx.filter(t=>t.type==='expense'&&t.cat===c.name&&t.date.startsWith(month)).sort((a,b)=>b.date.localeCompare(a.date)||b.amt-a.amt);
 const s=spent(c.name,month),l=limit(c,month);
 sheet(esc(c.name),`<div class="month"><button id="pm">‹</button><span>${Cap(mName(month))}</span><button id="nm">›</button></div><p><small>${spese(r.length)}</small></p><div class="amt" style="font-size:28px">${eur(s)}</div>${l==null?'<small>Nessun limite</small>':bar(s,l)+`<small class="${s>l+.004?'bad':''}">${s>l+.004?eur(s-l)+' oltre il limite di '+eur(l):'Restano '+eur(l-s)+' su '+eur(l)}</small>`}
 <button class="g" id="lim">Cambia limite</button>${r.length?pie('Suddivisione',inside(r),''):''}<h2>Nel dettaglio</h2>${r.map(txRow).join('')||'<small>Nulla questo mese.</small>'}`);
 $('#lim').onclick=()=>editCat(c);$('#pm').onclick=()=>{shift(-1);viewCat(c)};$('#nm').onclick=()=>{shift(1);viewCat(c)};
}
function editTag(g){
 sheet(g?'Modifica viaggio o etichetta':'Nuovo viaggio o etichetta',`<label>Nome</label><input id="n" value="${esc(g?.name)}" placeholder="Vacanze al mare">
 <label>Dal (facoltativo)</label><input id="f" type="date" value="${g?.from||''}"><label>Al (facoltativo)</label><input id="u" type="date" value="${g?.to||''}">
 <p style="margin-top:10px"><small>Se metti le date, le spese di quel periodo ricevono l’etichetta da sole, tranne i pagamenti ricorrenti e Casa e bollette. Puoi aggiungerla o toglierla da ogni spesa.</small></p>
 <button class="p" id="ok">Salva</button>${g?'<button class="g x" id="del">Elimina etichetta</button>':''}`);
 $('#ok').onclick=()=>{const name=$('#n').value.trim(),from=$('#f').value,to=$('#u').value||from;
  if(!name||(S.tags||[]).some(x=>x!==g&&x.name===name))return alert('Scegli un nome nuovo.');
  if(from&&to<from)return alert('La data di fine viene prima di quella di inizio.');
  S.tags=S.tags||[];if(g){S.tx.forEach(t=>{if(t.tag===g.name)t.tag=name});Object.assign(g,{name,from,to})}else S.tags.push({name,from,to});
  S.tx.forEach(autoTag);save();viewTag(name)};
 if(g)$('#del').onclick=()=>{if(confirm('Eliminare questa etichetta? Le spese restano.')){S.tx.forEach(t=>{if(t.tag===g.name)delete t.tag});S.tags=S.tags.filter(x=>x!==g);save();close()}};
}
function viewTag(name){
 const g=S.tags.find(x=>x.name===name),r=S.tx.filter(t=>t.tag===name&&t.type==='expense').sort((a,b)=>b.date.localeCompare(a.date));
 const total=r.reduce((s,t)=>s+t.amt,0),by={};r.forEach(t=>by[t.cat]=(by[t.cat]||0)+t.amt);
 const days=g.from?Math.round((new Date(g.to||g.from)-new Date(g.from))/864e5)+1:0;
 sheet(esc(name),`<div class="amt" style="font-size:30px">${eur(total)}</div><small>${spese(r.length)}${days?` · ${days===1?'1 giorno':days+' giorni'} · ${eur(total/days)} al giorno`:''}</small>
 <button class="g" id="ed">Modifica nome o date</button>${r.length?`<h2>Per categoria</h2>${Object.entries(by).sort((a,b)=>b[1]-a[1]).map(([c,v])=>`<div class="row" style="cursor:default"><span>${esc(c)}</span><span class="amt">${eur(v)}</span></div>`).join('')}<h2>Spese</h2>${r.map(txRow).join('')}`:'<p><small>Ancora nulla. Scegli questa etichetta quando aggiungi una spesa.</small></p>'}`);
 $('#ed').onclick=()=>editTag(g);
}
function newPot(){
 sheet('Nuovo conto o salvadanaio',`<label>Nome</label><input id="n" placeholder="Vacanze estive"><label>Tipo</label><select id="k">${opts(TYPES,'pot')}</select><label>Obiettivo (facoltativo)</label><input id="t" inputmode="decimal">
 <label>Importo iniziale (facoltativo)</label><input id="s" inputmode="decimal"><label>Da dove arrivano i soldi?</label><select id="f">${opts([['','Ci sono già'],...S.accounts.map(a=>[a.id,'Sposta da '+a.name])],'')}</select><button class="p" id="ok">Crea</button>`);
 $('#ok').onclick=()=>{const name=$('#n').value.trim();if(!name)return alert('Scrivi un nome.');const s=num($('#s').value)||0,f=$('#f').value,type=$('#k').value;
  const a={id:uid(),name,type,include:type==='current'||type==='card',opening:f?0:s,target:num($('#t').value)};S.accounts.push(a);
  if(f&&s)S.tx.push({id:uid(),type:'transfer',acc:f,to:a.id,amt:s,cat:'Giroconto',desc:'Apertura '+name,date:today()});save();close()};
}
function viewAcc(a){
 const r=S.tx.filter(t=>t.acc===a.id||t.to===a.id).sort((x,y)=>y.date.localeCompare(x.date)).slice(0,15);
 sheet(esc(a.name),`<div class="hero"><small>Saldo</small><b>${eur(bal(a))}</b></div>
 <button class="p" id="in" style="margin:0">Aggiungi soldi</button><button class="g" id="out">Preleva soldi</button>
 <label>Nome</label><input id="n" value="${esc(a.name)}"><label>Tipo</label><select id="k">${opts(TYPES,a.type)}</select><label>Obiettivo (€, facoltativo)</label><input id="t" inputmode="decimal" value="${a.target??''}">
 <label>Saldo reale di oggi (€), se diverso</label><input id="s" inputmode="decimal" placeholder="${bal(a)}">
 <label style="display:flex;gap:10px;align-items:center"><input type="checkbox" id="i" ${a.include?'checked':''}> Conta come disponibile da spendere</label>
 ${a.type==='card'||a.type==='pension'?'':`<label>Interesse fisso, % annuo, pagato ogni mese (vuoto = nessuno)</label><input id="ir" inputmode="decimal" value="${a.rate??''}">`}
 <button class="g" id="mr">Aggiungi un versamento regolare</button>
 <label>Arrotonda i pagamenti e metti il resto in</label><select id="ru2">${opts([['','Non arrotondare'],...S.accounts.filter(x=>x!==a).map(x=>[x.id,x.name])],a.roundTo||'')}</select>
 <button class="g" id="ok">Salva modifiche</button><button class="g x" id="del">Elimina</button>${r.length?`<h2>Ultimi movimenti</h2>${r.map(txRow).join('')}`:''}`);
 const other=S.accounts.find(x=>x.id!==a.id&&x.type==='current')?.id||a.id;
 $('#in').onclick=()=>editTx(null,{type:'transfer',acc:other,to:a.id,cat:'Giroconto'});
 $('#out').onclick=()=>editTx(null,{type:'transfer',acc:a.id,to:other,cat:'Giroconto'});
 $('#ok').onclick=()=>{a.name=$('#n').value.trim()||a.name;a.type=$('#k').value;if(a.type==='pension')$('#i').checked=false;a.target=num($('#t').value);a.include=$('#i').checked;a.roundTo=$('#ru2').value;const rt=$('#ir')?num($('#ir').value):null;if(rt>0){if(!a.rate)a.intNext=today().slice(0,7);a.rate=rt}else{delete a.rate;delete a.intNext}const v=num($('#s').value);if(v!=null)a.opening=Math.round((a.opening+v-bal(a))*100)/100;save();post();close()};
 $('#mr').onclick=()=>editRec(null,{type:'transfer',acc:other,to:a.id,cat:'Giroconto',desc:'Versamento '+a.name});
 $('#del').onclick=()=>{if(S.tx.some(t=>t.acc===a.id||t.to===a.id))return alert('Questo conto ha dei movimenti e non si può eliminare. Sposta i soldi altrove e cambiagli nome.');
  if(S.accounts.length>1&&confirm('Eliminare '+a.name+'?')){S.accounts=S.accounts.filter(x=>x!==a);save();close()}};
}
function editRec(r,preset){
 const n=r?{...r}:{desc:'',amt:'',type:'expense',every:1,next:today(),auto:true,active:true,acc:S.accounts[0].id,cat:'Casa e bollette',...preset};
 let type=n.type;
 const draw=()=>{
  const val=(id,d)=>$('#'+id)?.value??d,chk=(id,d)=>$('#'+id)?.checked??d;
  const v={n:val('n',n.desc),v:val('v',n.amt),a:val('a',n.acc),to:val('to',n.to),c:val('c',n.cat),e:val('e',n.every),next:val('next',n.next),auto:chk('auto',n.auto),on:chk('on',n.active)};
  sheet(r?'Modifica ricorrente':'Nuovo ricorrente',`<div class="seg">${[['expense','Spesa'],['income','Entrata'],['transfer','Giroconto'],...((S.debts||[]).length?[['debt','Debito']]:[])].map(([k,l])=>`<button data-type="${k}" class="${type===k?'on':''}">${l}</button>`).join('')}</div>
  <label>Descrizione</label><input id="n" value="${esc(v.n)}"><label>Importo (€)</label><input id="v" inputmode="decimal" value="${esc(v.v)}">
  <label>${type==='transfer'?'Da':type==='income'?'Accreditato su':'Addebitato su'}</label><select id="a">${accOpts(v.a)}</select>
  ${type==='transfer'?`<label>A</label><select id="to">${accOpts(v.to)}</select>`:''}
  ${type==='debt'?`<label>Quale debito</label><select id="debt">${opts(S.debts.map(d=>[d.id,d.name]),val('debt',n.debt))}</select>`:`<label>Categoria</label><select id="c">${catOpts(v.c,type==='expense'?['expense']:type==='income'?['income']:['transfer','saving'])}</select>`}
  <label>Si ripete</label><select id="e">${opts([1,2,3,4,5,6,7,8,9,10,11,12,18,24].map(k=>[String(k),freq(k)]),String(v.e))}</select>
  <label>Prossima data</label><input id="next" type="date" value="${esc(v.next)}">
  <label style="display:flex;gap:10px;align-items:center"><input type="checkbox" id="auto" ${v.auto?'checked':''}> Registralo da solo in quella data</label>
  <label style="display:flex;gap:10px;align-items:center"><input type="checkbox" id="on" ${v.on?'checked':''}> Attivo (togli la spunta per metterlo in pausa)</label>
  <button class="p" id="ok">Salva</button>${r?'<button class="g" id="now">Registra un pagamento oggi</button><button class="g x" id="del">Elimina</button>':''}`);
  $$('[data-type]').forEach(b=>b.onclick=()=>{type=b.dataset.type;draw()});
  $('#ok').onclick=()=>{const amt=num($('#v').value),desc=$('#n').value.trim(),next=$('#next').value,auto=$('#auto').checked,active=$('#on').checked;
   if(!amt||amt<0||!desc)return alert('Inserisci descrizione e importo.');
   if(active&&!next)return alert('Scegli la prossima data.');
   if(active&&auto&&next<today()&&next!==n.next)return alert('Scegli oggi o una data successiva.');
   const o={...n,id:n.id||uid(),type,desc,amt,acc:$('#a').value,cat:type==='debt'?'Rate e debiti':$('#c').value,every:+$('#e').value,next,day:next?+next.slice(8):n.day,auto,active};
   if(next===n.next&&n.day)o.day=n.day;
   if(type==='transfer'){o.to=$('#to').value;if(o.to===o.acc)return alert('Scegli due conti diversi.')}else delete o.to;
   delete o.freq;if(type==='debt')o.debt=$('#debt').value;else delete o.debt;if(r)S.recurring[S.recurring.findIndex(x=>x.id===r.id)]=o;else S.recurring.push(o);
   save();post();close()};
  if(r){$('#del').onclick=()=>{if(confirm('Eliminare? I movimenti già registrati restano.')){S.recurring=S.recurring.filter(x=>x.id!==r.id);save();close()}};
   $('#now').onclick=()=>{if(!confirm(`Registrare ${eur(r.amt)} oggi?`))return;record(r,today());const x=S.recurring.find(x=>x.id===r.id);if(x.next)x.next=addMonths(x.next,x.every,x.day);save();close()}}
 };
 D.innerHTML='';draw();
}
function settings(){
 sheet('Impostazioni',`<button class="p" data-do="import">Importa estratto conto (CSV o XLS)</button><button class="g" data-do="backup">Fai una copia di sicurezza</button><button class="g" data-do="load">Ripristina una copia</button><button class="g x" data-do="erase">Cancella tutto da questo telefono</button>
 <p style="margin-top:12px"><small>${S.tx.length} movimenti. Ultima copia: ${S.backup?new Date(S.backup).toLocaleDateString('it-IT'):'mai'}.</small></p>`);
}
async function backup(){
 const now=Date.now(),file=new File([JSON.stringify({...S,backup:now})],`le-mie-finanze-backup-${today()}.json`,{type:'application/json'});
 try{if(navigator.canShare?.({files:[file]}))await navigator.share({files:[file]});
  else{const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=file.name;a.click()}
  S.backup=now;save();S.changed=now;localStorage.setItem(KEY,JSON.stringify(S));if(D.open)D.close();render()}catch(e){}
}
function pick(accept,fn){const f=$('#file');f.accept=accept;f.value='';f.onchange=()=>{const x=f.files[0];if(x)x.arrayBuffer().then(b=>{if(new DataView(b).byteLength>512&&new DataView(b).getUint32(0)===0xD0CF11E0)return xlsRows(b);try{return new TextDecoder('utf-8',{fatal:true}).decode(b)}catch(e){return new TextDecoder('windows-1252').decode(b)}}).then(fn).catch(e=>alert('Non riesco a leggere il file: '+e.message))};f.click()}
function load(text){
 const d=JSON.parse(text);if(!d.accounts||!d.tx||!d.categories)throw Error('non è una copia di Le mie finanze');
 if(S&&!confirm('Sostituire tutti i dati di questo telefono con questo file?'))return;
 S=d;S.seen=S.seen||[];save();post();if(D.open)D.close();tab='home';render();
}
/* ---------- Excel 97-2003 (.xls) ---------- */
function xlsRows(buf){
 const u=new Uint8Array(buf),v=new DataView(buf),w=(d,o)=>d.getUint16(o,true),l=(d,o)=>d.getUint32(o,true);
 const size=1<<w(v,30),at=i=>(i+1)*size,difat=[];
 for(let i=0;i<109;i++)difat.push(l(v,76+i*4));
 for(let s=l(v,68),n=l(v,72);n>0&&s<0xFFFFFFF0;n--){for(let i=0;i<size/4-1;i++)difat.push(l(v,at(s)+i*4));s=l(v,at(s)+size-4)}
 const fat=[];for(const s of difat.slice(0,l(v,44)))for(let i=0;i<size/4;i++)fat.push(l(v,at(s)+i*4));
 const join=a=>{const o=new Uint8Array(a.reduce((n,x)=>n+x.length,0));let p=0;for(const x of a){o.set(x,p);p+=x.length}return o};
 const chain=s=>{const a=[];while(s<0xFFFFFFF0&&a.length<=fat.length){a.push(u.subarray(at(s),at(s)+size));s=fat[s]}return join(a)};
 const dir=chain(l(v,48)),dv=new DataView(dir.buffer),entries=[];
 for(let o=0;o+128<=dir.length;o+=128){let name='';for(let i=0;i<w(dv,o+64)-2;i+=2)name+=String.fromCharCode(w(dv,o+i));entries.push({name,start:l(dv,o+116),size:l(dv,o+120)})}
 const e=entries.find(x=>x.name==='Workbook');if(!e)throw Error('questo file Excel non è in un formato che so leggere.');
 let book;
 if(e.size>=4096)book=chain(e.start).subarray(0,e.size);
 else{const mini=chain(entries[0].start),t=chain(l(v,60)),tv=new DataView(t.buffer),a=[];for(let s=e.start;s<0xFFFFFFF0&&a.length<64;s=l(tv,s*4))a.push(mini.subarray(s*64,s*64+64));book=join(a).subarray(0,e.size)}
 const d=new DataView(book.buffer,book.byteOffset,book.byteLength),recs=[];
 for(let o=0;o+4<=book.length;){const id=w(d,o),n=w(d,o+2);recs.push({id,o,p:o+4,n});o+=4+n}
 const str=(p,short)=>{const n=short?book[p]:w(d,p);p+=short?1:2;const f=book[p++];if(f&8)p+=2;if(f&4)p+=4;let s='';for(let i=0;i<n;i++)s+=String.fromCharCode(f&1?w(d,p+i*2):book[p+i]);return s};
 const sst=[],formats={},xf=[];let sheet=null,base1904=false;
 for(let k=0;k<recs.length&&recs[k].id!==0x0A;k++){const r=recs[k];
  if(r.id===0x85&&sheet==null)sheet=l(d,r.p);
  else if(r.id===0x22)base1904=w(d,r.p)===1;
  else if(r.id===0x41E)formats[w(d,r.p)]=str(r.p+2);
  else if(r.id===0xE0)xf.push(w(d,r.p+2));
  else if(r.id===0xFC){ /* shared strings, possibly split over several records */
   const parts=[r];while(recs[k+1]?.id===0x3C)parts.push(recs[++k]);
   let i=0,p=r.p+8,end=r.p+r.n;
   const next=()=>{const x=parts[++i];p=x.p;end=x.p+x.n};
   const byte=()=>{if(p>=end)next();return book[p++]},two=()=>byte()|byte()<<8;
   for(let n=l(d,r.p+4);n>0;n--){let len=two(),f=byte(),s='';const rich=f&8?two():0,ext=f&4?two()+two()*65536:0;
    while(len--){if(p>=end){next();f=(f&~1)|(book[p++]&1)}s+=String.fromCharCode(f&1?two():byte())}
    for(let j=rich*4+ext;j>0;j--)byte();sst.push(s)}}}
 const isDate=x=>{const f=xf[x];return(f>=14&&f<=17)||f===22||/[dy]/i.test((formats[f]||'').replace(/"[^"]*"|\[[^\]]*\]|\\./g,''))};
 const rows=[],set=(r,c,val)=>{(rows[r]=rows[r]||[])[c]=val};
 const number=(r,c,x,n)=>set(r,c,isDate(x)?new Date(Date.UTC(1899,11,30)+(Math.floor(n)+(base1904?1462:0))*864e5).toISOString().slice(0,10):String(Math.round(n*100)/100).replace('.',','));
 const rk=p=>{const x=l(d,p);let n;if(x&2)n=d.getInt32(p,true)>>2;else{const t=new DataView(new ArrayBuffer(8));t.setUint32(4,x&~3,true);n=t.getFloat64(0,true)}return x&1?n/100:n};
 for(let k=recs.findIndex(r=>r.o===sheet),last;k>=0&&k<recs.length&&recs[k].id!==0x0A;k++){const{id,p,n}=recs[k],row=()=>w(d,p),col=()=>w(d,p+2),x=()=>w(d,p+4);
  if(id===0xFD)set(row(),col(),sst[l(d,p+6)]);
  else if(id===0x204)set(row(),col(),str(p+6));
  else if(id===0x203)number(row(),col(),x(),d.getFloat64(p+6,true));
  else if(id===0x27E)number(row(),col(),x(),rk(p+6));
  else if(id===0xBD)for(let i=0;i<(n-6)/6;i++)number(row(),col()+i,w(d,p+4+i*6),rk(p+6+i*6));
  else if(id===0x06){if(w(d,p+12)!==0xFFFF)number(row(),col(),x(),d.getFloat64(p+6,true));else last=[row(),col()]}
  else if(id===0x207&&last)set(...last,str(p))}
 return Array.from(rows,r=>Array.from(r||[],c=>c??''))}
/* Italian bank statements: keep the name that matters, drop card numbers and reference codes */
function pulisci(raw){
 const s=raw.replace(/\s+/g,' ').replace(/ ?CARTA N\. ?[\d*]+.*$/i,'').trim();let m,date=null;
 if(m=s.match(/^(PAGAMENTO|PRELIEVO)\b.*? DEL (\d\d)\/(\d\d)\/(\d\d) .*?C\/O (.+)$/i)){date=`20${m[4]}-${m[3]}-${m[2]}`;return{date,desc:(m[1].toUpperCase()==='PRELIEVO'?'Prelievo contanti ':'')+m[5]}}
 const note=()=>{const n=s.match(/Cro: ?\S+ (.+)$/i);return n?' – '+n[1]:''};
 if(m=s.match(/^(?:ADDEBITO BONIFICO DA HOME BANKING|VS DISPOSIZIONE DI BONIFICO) (.+?) Bonifico Disposto/i))return{date,desc:'Bonifico a '+m[1]+note()};
 if(m=s.match(/^BONIFICO A VOSTRO FAVORE (.+?) (?:Data |Cod\.)/i))return{date,desc:'Bonifico da '+m[1]};
 if(/^PAGAMENTO UTENZA/i.test(s)&&(m=s.match(/.*BENEFICIARIO (.+)$/i)||s.match(/a favore di (.+?) (?:PAGOPA|N\.DOC)/i)))return{date,desc:m[1]};
 if(m=s.match(/^ADDEBITO DIRETTO .*?\bIT\d{2}\w{8,} (.+?) - /i))return{date,desc:(/\bRATA\b/i.test(s)?'Rata ':'Addebito ')+m[1]};
 if(/^ACCREDITO PENSIONE/i.test(s))return{date,desc:'Accredito pensione'};
 if(/^IMPOSTA DI BOLLO/i.test(s))return{date,desc:'Imposta di bollo'};
 return{date,desc:s}}
/* the category printed by the bank, when it says something useful */
const BANCA={'food spesa':'Spesa alimentare','farmacia':'Salute','utenze domestiche e personali':'Casa e bollette','prodotti e servizi per la casa':'Casa e bollette','commissioni bancarie':'Altro / Commissioni','tasse':'Altro / Commissioni','shopping':'Acquisti','stipendio/pensione':'Stipendio o pensione','altri bonus o versamenti in entrata':'Altre entrate'};
/* ---------- statement import ---------- */
function csv(text){const rows=[];let r=[],c='',quote=false;text=text.replace(/^\uFEFF/,'');
 const head=text.split('\n').slice(0,15).join(''),sep=head.split(';').length>head.split(',').length?';':',';
 for(let i=0;i<text.length;i++){const ch=text[i];
  if(quote){if(ch==='"'){if(text[i+1]==='"'){c+='"';i++}else quote=false}else c+=ch}
  else if(ch==='"')quote=true;else if(ch===sep){r.push(c);c=''}else if(ch==='\n'){r.push(c);rows.push(r);r=[];c=''}else if(ch!=='\r')c+=ch}
 if(c||r.length){r.push(c);rows.push(r)}return rows}
const MESI=['gen','feb','mar','apr','mag','giu','lug','ago','set','ott','nov','dic'];
function pdate(s){s=s.trim();let m;if(m=s.toLowerCase().match(/^(\d{1,2})\s+([a-z]{3})[a-z]*\.?\s+(\d{4})/)){const k=MESI.indexOf(m[2]);if(k>=0)return `${m[3]}-${String(k+1).padStart(2,'0')}-${m[1].padStart(2,'0')}`}
 if(m=s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4}|\d{2})(?!\d)/))return `${m[3].length===2?'20'+m[3]:m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`;
 if(/^\d{4}-\d\d-\d\d/.test(s))return s.slice(0,10);const d=new Date(s);return isNaN(d)?null:iso(d)}
const merchant=s=>s.toLowerCase().replace(/ - [^ ]*\d[^ ]*$/,'').trim();
function learn(t){if(t.type==='debt'){const m=t.desc.toLowerCase();if(!m)return;S.rules=S.rules.filter(r=>r.match!==m);S.rules.unshift({match:m,exact:true,type:'debt',debt:t.debt,cat:t.cat,dir:'out'});return}const match=merchant(t.desc);S.rules=S.rules.filter(r=>r.match!==match);S.rules.unshift({match,cat:t.cat,type:t.type,to:t.to,from:t.type==='transfer'&&t.acc,dir:t.dir})}
const hit=(d,m)=>m.length>4?d.includes(m):new RegExp('(^|[^a-zà-ù0-9])'+m.replace(/[^a-zà-ù0-9 ]/g,'\\$&')+'($|[^a-zà-ù0-9])').test(d);
/* first guess for well-known names, used only when no choice was learned */
const NOTI=[[/\b(temu|amazon|media ?world|unieuro|zalando|shein|ikea|decathlon|ebay)\b/,'Acquisti'],[/\b(tim|iliad|vodafone|windtre|wind tre|fastweb|enel|eni plenitude|google one|netflix|spotify)\b/,'Casa e bollette'],[/\b(conad|coop|esselunga|lidl|eurospin|carrefour|despar|supermercato|panificio)\b/,'Spesa alimentare'],[/\bfarmacia\b/,'Salute'],[/\b(trenitalia|italo|autostrade|telepass|q8|tamoil|ryanair)\b/,'Trasporti e viaggi'],[/\b(ristorante|pizzeria|trattoria|bar|mcdonald.?s)\b/,'Ristoranti e svago']];
function classify(desc,signed,account,bank){
 const d=desc.toLowerCase(),dir=signed<0?'out':'in';
 const rule=S.rules.find(r=>(!r.dir||r.dir===dir)&&(r.exact?d===r.match:hit(d,r.match)));
 if(rule?.type==='debt'&&dir==='out'&&debtOf(rule.debt))return {type:'debt',debt:rule.debt,acc:account,cat:'Rate e debiti'};
 if(rule&&rule.type!=='debt'){if(rule.type==='transfer'&&rule.to){const other=dir==='out'?rule.to:(rule.from||rule.to);if(other!==account&&acc(other))return dir==='out'?{type:'transfer',acc:account,to:other,cat:rule.cat}:{type:'transfer',acc:other,to:account,cat:rule.cat}}
  else if(rule.type!=='transfer')return rule.type==='income'&&dir==='out'?{type:'expense',acc:account,cat:'Altro / Commissioni',unsure:true}:{type:dir==='in'&&rule.type==='expense'?'expense':rule.type,acc:account,cat:rule.cat,refund:dir==='in'&&rule.type==='expense'}}
 const top=dir==='in'&&/^(ricarica di \*|top-?up)/.test(d)&&S.accounts.find(a=>a.id!==account&&a.type==='current');
 if(top)return {type:'transfer',acc:top.id,to:account,cat:'Giroconto',unsure:true};
 const known=NOTI.find(k=>k[0].test(d)&&S.categories.some(c=>c.name===k[1]));
 if(known)return {type:'expense',acc:account,cat:known[1],refund:dir==='in'};
 const theirs=BANCA[(bank||'').trim().toLowerCase()],kind=S.categories.find(c=>c.name===theirs)?.kind;
 if(kind===(dir==='out'?'expense':'income'))return {type:kind,acc:account,cat:theirs};
 return {type:dir==='out'?'expense':'income',acc:account,cat:dir==='out'?'Altro / Commissioni':'Altre entrate',unsure:true}}
function parseStatement(text,account,flip){
 const rows=Array.isArray(text)?text:csv(text),h=rows.findIndex(r=>r.some(c=>/^((completed |started |transaction )?date|data( .*)?)$/i.test(c.trim()))&&r.some(c=>/amount|importo|denaro in entrata|money in|^\s*(entrate|accredit|avere)/i.test(c)));
 if(h<0)throw Error('servono le colonne Data e Importo (oppure Entrate e Uscite).');
 const head=rows[h].map(c=>c.trim().toLowerCase()),col=re=>head.findIndex(c=>re.test(c));
 const iD=[/^date$/,/^completed date$/,/^started date$/,/^transaction date$/,/^data (contabile|operazione|registrazione|di completamento)/,/^data$/,/^data /].map(col).find(i=>i>=0),iC=[/^divisa$/,/^(currency|valuta)$/].map(col).find(i=>i>=0)??-1,iS=col(/^(state|stato)$/),iF=col(/^(fee|costo)$/),iIn=col(/^(entrate|accredit|avere)/),iOut=col(/^(uscite|addebit|dare)/),iA=col(/^(amount|importo|denaro in entrata\/uscita)/),iX=[/description|merchant|payee|descrizione/,/reference|causale/].map(col).find(i=>i>=0)??-1,iK=col(/^categoria$/),iT=col(/^time$/),rv=col(/denaro in entrata\/uscita/),iB=rv>=0?col(/^saldo$/):col(/^balance$/),n={},out=[];
 for(const r of rows.slice(h+1)){if(rv>=0){if(/^-{3,}$/.test((r[0]||'').trim())){if(out.length)break;continue}if(/[£$]|\b(?!EUR)[A-Z]{3}\b/.test(r[rv]||''))continue}if(iC>=0&&/^[A-Z]{3}$/.test((r[iC]||'').trim())&&r[iC].trim()!=='EUR')continue;if(iS>=0&&!/complet|contabil|esegui/i.test(r[iS]||''))continue;
  let date=pdate((r[iD]||'').split(' ').length===2&&/:/.test(r[iD])?r[iD].split(' ')[0]:r[iD]||'');let raw=iA>=0?num(r[iA]||''):Math.abs(num(r[iIn]||'')||0)-Math.abs(num(r[iOut]||'')||0);if(raw!=null&&iF>=0)raw=r2(raw-(num(r[iF])||0));if(!date||raw==null||raw===0)continue;
  const signed=flip?-raw:raw,info=pulisci((r[iX]||'').replace(/&amp;/g,'&')),desc=info.desc;
  date=info.date||date;
  let key=iB>=0?`${account}|${date}|${r[iT]||''}|${signed}|${num(r[iB])}`:`${account}|${date}|${desc}|${signed}`;
  if(iB<0){n[key]=(n[key]||0)+1;key+='|'+n[key]}
  const c=classify(desc,signed,account,r[iK]);
  out.push({id:uid(),...c,amt:c.refund?-Math.abs(signed):Math.abs(signed),desc,date,dir:signed<0?'out':'in',key,balance:iB>=0?num(r[iB]):null,time:r[iT]||''})}
 return out}
function mergeInfo(items){const known=new Set([...S.tx.map(t=>t.key).filter(Boolean),...S.seen]),used=new Set();
 return items.map(x=>{if(known.has(x.key))return{...x,dup:true};
  const est=x.dir==='in'&&/interess|competenze/i.test(x.desc)&&S.tx.find(t=>t.intFor&&!t.key&&!used.has(t.id)&&t.acc===x.acc&&Math.abs(new Date(t.date)-new Date(x.date))<=5*864e5);
  if(est){used.add(est.id);return{...x,match:est.id}}
  const m=S.tx.find(t=>!t.key&&!t.h&&!used.has(t.id)&&Math.abs(t.amt)===Math.abs(x.amt)&&(t.acc===x.acc||(t.to&&t.to===x.to))&&Math.abs(new Date(t.date)-new Date(x.date))<=3*864e5);
  if(m){used.add(m.id);return{...x,match:m.id}}return{...x,old:x.date<S.cutover}})}
function importStart(){
 sheet('Importa estratto conto',`<label>Di quale conto è l’estratto?</label><select id="a">${accOpts(S.accounts[0].id)}</select>
 <label style="display:flex;gap:10px;align-items:center"><input type="checkbox" id="flip"> Le spese sono numeri positivi (alcune carte di credito)</label><button class="p" id="ok">Scegli il file (CSV o XLS)</button>`);
 $('#ok').onclick=()=>{const a=$('#a').value,flip=$('#flip').checked;pick('.csv,.xls,text/csv,application/vnd.ms-excel',t=>review(mergeInfo(parseStatement(t,a,flip)),a))};
}
/* the same transfer may already be there from the other account's statement */
const twin=x=>x.type==='transfer'&&S.tx.find(t=>t.type==='transfer'&&t.key&&!t.twin&&!t.key.startsWith(x.key.split('|')[0]+'|')&&t.acc===x.acc&&t.to===x.to&&Math.abs(t.amt-x.amt)<.005&&Math.abs(new Date(t.date)-new Date(x.date))<=3*864e5);
function review(items,account){
 const fresh=items.filter(x=>!x.dup&&!x.match),dups=items.filter(x=>x.dup).length,matched=items.filter(x=>x.match);
 const pickOf=x=>x.type==='debt'?'debt:'+x.debt:x.type==='transfer'?'move:'+(x.dir==='in'?x.acc:x.to):x.cat,start=fresh.map(pickOf);
 const choices=x=>{const v=pickOf(x);return catOpts(v,x.dir==='out'?['expense']:x.type==='expense'?['expense','income']:['income','adjust'])+(x.dir==='out'?opts((S.debts||[]).map(d=>['debt:'+d.id,'Debito: '+d.name]),v):'')+opts(S.accounts.filter(a=>a.id!==account).map(a=>['move:'+a.id,(x.dir==='in'?'Spostamento da: ':'Spostamento a: ')+a.name]),v)};
 const setPick=(x,v)=>{const n=Math.abs(x.amt);delete x.debt;delete x.to;x.acc=account;x.amt=n;
  if(v.startsWith('debt:'))Object.assign(x,{type:'debt',debt:v.slice(5),cat:'Rate e debiti'});
  else if(v.startsWith('move:'))Object.assign(x,{type:'transfer',cat:'Giroconto'},x.dir==='in'?{acc:v.slice(5),to:account}:{to:v.slice(5)});
  else{x.cat=v;x.type=x.dir==='out'||cat(v).kind==='expense'?'expense':'income';if(x.dir==='in'&&x.type==='expense')x.amt=-n}};
 sheet('Controlla prima di aggiungere',`<p><small>${items.length} righe: ${fresh.length} nuove, ${dups} già importate, ${matched.length} già inserite a mano. Se cambi una voce, cambiano anche le altre con lo stesso nome.${fresh.some(x=>x.old)?' Le righe precedenti alla data di inizio entrano nello storico senza cambiare il saldo.':''}</small></p>
 ${fresh.length?'<button class="g" id="all" style="margin-bottom:8px">Togli tutte le spunte</button>':''}
 ${fresh.map((x,i)=>`<div class="row" style="cursor:default"><input type="checkbox" data-i="${i}" checked><div style="flex:1;min-width:0"><div style="display:flex;justify-content:space-between;gap:8px"><span class="t" style="white-space:normal;overflow-wrap:anywhere;min-width:0">${esc(x.desc)}</span><span class="amt ${x.dir==='in'?'good':''}">${x.dir==='in'?'+':'−'}${eur(Math.abs(x.amt))}</span></div>
 <small class="${x.unsure?'bad':''}">${nice(x.date)}${x.unsure?' · da controllare':''}</small><select data-c="${i}">${choices(x)}</select></div></div>`).join('')}
 <button class="p" id="ok">Aggiungi le righe spuntate</button>`);
 const boxes=$$('[data-i]'),sel=$$('[data-c]'),hand=new Set();
 sel.forEach((s,i)=>s.onchange=()=>{hand.add(i);sel.forEach((o,k)=>{if(!hand.has(k)&&fresh[k].desc===fresh[i].desc&&fresh[k].dir===fresh[i].dir)o.value=s.value})});
 if(fresh.length)$('#all').onclick=()=>{const on=!boxes.some(c=>c.checked);boxes.forEach(c=>c.checked=on);$('#all').textContent=on?'Togli tutte le spunte':'Spunta tutte'};
 $('#ok').onclick=()=>{
  sel.forEach((s,i)=>{if(s.value&&s.value!==start[i]){setPick(fresh[i],s.value);learn(fresh[i])}});
  const ticked=boxes.filter(c=>c.checked).map(c=>fresh[c.dataset.i]),chosen=[];
  for(const x of ticked){const w=twin(x);if(w){w.twin=true;S.seen.push(x.key)}else chosen.push(x)}
  for(const x of chosen){const{unsure,refund,old,balance,time,...t}=x;if(old)t.h=true;S.tx.push(autoTag(t))}
  for(const x of matched){const t=S.tx.find(t=>t.id===x.match);if(t){t.key=x.key;if(t.intFor)t.amt=Math.abs(x.amt)}}
  save();
  const withBal=items.filter(x=>x.balance!=null);let note='';
  if(withBal.length){const last=withBal.reduce((a,b)=>(b.date+b.time)>=(a.date+a.time)?b:a),a=acc(account),now=bal(a);
   if(Math.abs(now-last.balance)>.009&&confirm(`L’estratto conto finisce con ${eur(last.balance)}, ma l’app mostra ${eur(now)} per ${a.name}. Usare il saldo dell’estratto?`)){a.opening=Math.round((a.opening+last.balance-now)*100)/100;save()}}
  close();alert(`Movimenti aggiunti: ${chosen.length}.${ticked.length>chosen.length?` Già presenti dall’altro conto: ${ticked.length-chosen.length}.`:''}`+note)};
}
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-do],[data-tab],[data-tx],[data-cat],[data-acc],[data-rec],[data-editrec],[data-tag]');if(!el)return;const x=el.dataset;
 if(x.tab){tab=x.tab;render();scrollTo(0,0)}
 else if(x.tx)editTx(S.tx.find(t=>t.id===x.tx));
 else if(x.cat)viewCat(cat(x.cat));
 else if(x.acc)viewAcc(acc(x.acc));
  else if(x.tag)viewTag(x.tag);
 else if(x.editrec)editRec(S.recurring.find(r=>r.id===x.editrec));
 else({add:()=>editTx(),close,settings,newrec:()=>editRec(),newtag:()=>editTag(),newpot:newPot,newcat:()=>editCat(),backup,import:importStart,
  load:()=>pick('.json,application/json',load),empty:()=>{S=blank();save();render()},
  erase:()=>{if(confirm('Cancellare tutti i dati da questo telefono? Fai prima una copia.')){localStorage.removeItem(KEY);S=null;D.close();render()}},
  prev:()=>shift(-1),next:()=>shift(1)})[x.do]?.()});
function shift(n){const [y,m]=month.split('-').map(Number);month=iso(new Date(y,m-1+n,1)).slice(0,7);render()}
const F=n=>eur(n),V=t=>t.amt,B=a=>bal(a),FX=r=>r.amt,SYM='€';
const PAL=['#1d4f91','#e08e0b','#2a9d8f','#c8553d','#7a5cc0','#6aa9e0','#8a9a2b','#d176a8','#8c6a4f','#7b8794'];
/* ---------- wealth, debts, forecast ---------- */
let seg='overview';
const EVERY=a=>['current','card'].includes(a.type),SAVE=a=>['pot','reserve','investment'].includes(a.type),PENS=a=>a.type==='pension';
const sum=(list,f)=>list.reduce((s,x)=>s+f(x),0);
const TYPES=[['current','Conto di tutti i giorni'],['card','Carta di credito'],['pot','Salvadanaio'],['reserve','Conto risparmio'],['investment','Investimento'],['pension','Fondo pensione (bloccato)']];
function pie(title,items,empty){
 const pos=items.filter(i=>i.v>0.004).sort((a,b)=>b.v-a.v),total=sum(pos,i=>i.v),neg=items.filter(i=>i.v<-0.004);
 let at=0;const slices=pos.map((i,k)=>{const p=i.v/total*100,c=`<circle r="15.9155" cx="21" cy="21" fill="none" stroke="${PAL[k%PAL.length]}" stroke-width="10" stroke-dasharray="${p} ${100-p}" stroke-dashoffset="${25-at}"/>`;at+=p;return c}).join('');
 return `<h2>${title}</h2><div class="card pie">${total?`<svg viewBox="0 0 42 42" role="img" aria-label="${title}">${slices}</svg><div class="amt total">${F(total)}</div>${pos.map((i,k)=>`<div class="leg"><i style="background:${PAL[k%PAL.length]}"></i><span>${esc(i.n)}</span><small>${Math.round(i.v/total*100)}%</small><b class="amt">${F(i.v)}</b></div>`).join('')}`:`<div class="row"><small>${empty}</small></div>`}${neg.length?`<p class="note"><small>Fuori dal grafico (sotto zero): ${neg.map(i=>esc(i.n)+' '+F(i.v)).join(', ')}</small></p>`:''}</div>`}
const slices=f=>S.accounts.filter(f).map(a=>({n:a.name,v:B(a)}));
function overview(){
 const e=sum(S.accounts.filter(EVERY),B),s=sum(S.accounts.filter(SAVE),B),p=sum(S.accounts.filter(PENS),B),d=sum(S.debts||[],x=>owedNow(x));
 return `<div class="hero"><small>Patrimonio disponibile (senza fondo pensione)</small><b>${F(e+s)}</b><small>Conti ${F(e)} · Risparmi e investimenti ${F(s)}</small></div>
 <div class="card"><div class="row" style="cursor:default"><div>Fondo pensione<br><small>Bloccato, contato a parte</small></div><span class="amt">${F(p)}</span></div><div class="row" data-seg="debts"><div>Debiti<br><small>Tocca per gestirli</small></div><span class="amt ${d?'bad':''}">${F(d)}</span></div></div>
 ${pie('Patrimonio totale',slices(a=>!PENS(a)),'Ancora nessun saldo.')}${pie('Conti di tutti i giorni',slices(EVERY),'Nessun saldo nei conti.')}${pie('Risparmi e investimenti',slices(SAVE),'Ancora nessun risparmio.')}${S.accounts.some(PENS)?pie('Fondo pensione',slices(PENS),'Ancora nulla.'):''}`}
/* debts: interest builds up daily, is added to the balance monthly and is covered first by each payment */
const debtOf=id=>(S.debts||[]).find(d=>d.id===id);
const linkOf=d=>S.recurring.find(r=>r.type==='debt'&&r.debt===d.id&&r.active);
const nextDay=s=>{const x=new Date(s+'T12:00');x.setDate(x.getDate()+1);return iso(x)};
const paymentsOf=d=>S.tx.filter(t=>t.type==='debt'&&t.debt===d.id);
function owedOn(d,date){const pays={};for(const t of paymentsOf(d))if(t.date>d.updated||(t.date===d.updated&&(t.ts||0)>(d.set||0)))pays[t.date]=(pays[t.date]||0)+V(t);
 let P=d.owed,I=0,charged=0,day=d.updated;const r=(d.rate||0)/36500;
 if(pays[day])P=Math.max(0,P-pays[day]);
 for(let k=0;day<date&&k<20000;k++){day=nextDay(day);const i=P*r;I+=i;charged+=i;if(pays[day]){P=Math.max(0,P+I-pays[day]);I=0}else if(day.endsWith('-01')){P+=I;I=0}}
 return {owed:r2(P+I),charged:r2(charged)}}
const owedNow=d=>owedOn(d,today()).owed;
function schedule(d){const link=linkOf(d),every=link?link.every:1,pay=link?link.amt:d.monthly,r=(d.rate||0)/36500;
 let P=owedNow(d),I=0,day=today(),next=link?.next,dom=link?.day||+d.updated.slice(8);if(!next)next=addMonths(day.slice(0,8)+'01',1,dom);
 const byMonth={},years=[],points=[P];let interest=0,y=null,end=null;
 if(P<=0.005)end=day; else if(pay>0)for(let k=0;k<18300&&!end;k++){day=nextDay(day);const yr=day.slice(0,4);
  if(!y||y.year!==yr){y={year:yr,paid:0,interest:0,end:P+I};years.push(y)}
  const i=P*r;I+=i;interest+=i;y.interest+=i;
  if(day>=next){const p=Math.min(pay,P+I);P=P+I-p;I=0;y.paid+=p;byMonth[day.slice(0,7)]=(byMonth[day.slice(0,7)]||0)+p;next=addMonths(next,every,dom)}else if(day.endsWith('-01')){P+=I;I=0}
  y.end=P+I;if(day.endsWith('-01'))points.push(P+I);
  if(P+I<=0.005){end=day;points.push(0)}
  if(P>d.owed*3+1000)break}
 return {end,interest,years,points,byMonth,pay,every,link}}
const mShort=s=>new Date(s+'T12:00').toLocaleDateString('it-IT',{month:'long',year:'numeric'});
function finish(d,s){if(owedNow(d)<=0.005)return 'Estinto';if(!s.pay)return 'Aggiungi la rata per vedere quando finisce';if(!s.end)return 'Questa rata non basta a estinguerlo';return 'Fine prevista: '+mShort(s.end)}
function curve(points,label){if(points.length<2)return '';const hi=Math.max(...points,1),n=points.length-1,x=i=>8+i/n*284,y=v=>108-v/hi*100,first=new Date().getFullYear(),last=first+Math.floor((new Date().getMonth()+n)/12);
 return `<svg viewBox="0 0 300 126" class="line" role="img" aria-label="${label}"><line x1="8" x2="292" y1="108" y2="108" stroke="var(--line)"/><polyline fill="none" stroke="var(--acc)" stroke-width="3" points="${points.map((v,i)=>x(i)+','+y(v)).join(' ')}"/><text x="8" y="122" font-size="10" fill="var(--mute)">${first}</text><text x="292" y="122" font-size="10" text-anchor="end" fill="var(--mute)">${last}</text></svg>`}
function debts(){const l=S.debts||[],info=l.map(d=>({d,s:schedule(d),now:owedNow(d)}));
 const total=sum(info,x=>x.now),open=info.filter(x=>x.now>0.005),free=open.length&&open.every(x=>x.s.end)?open.map(x=>x.s.end).sort().pop():null;
 const len=Math.max(0,...info.map(x=>x.s.points.length)),all=Array.from({length:len},(_,i)=>sum(info,x=>x.s.end||i<x.s.points.length?(x.s.points[i]||0):x.s.points.at(-1)));
 return `<div class="hero"><small>Debito residuo di oggi</small><b>${F(total)}</b><small>${free?'Tutto estinto: '+mShort(free):open.length?'Aggiungi le rate per vedere quando finirai':''}</small></div>
 ${free&&info.length>1?`<div class="card"><p class="note"><small>Tutti i debiti negli anni</small></p>${curve(all,'Tutti i debiti negli anni')}</div>`:''}
 ${info.map(({d,s,now})=>`<div class="card"><div class="row" data-debt="${d.id}"><div><div style="display:flex;justify-content:space-between;gap:8px"><span class="t">${esc(d.name)}</span><span class="amt">${F(now)}</span></div>${d.original?bar(d.original-now,d.original).replace('over','')+`<small>${Math.max(0,Math.round((1-now/d.original)*100))}% pagato di ${F(d.original)}</small><br>`:''}<small>${s.pay?F(s.pay)+(s.every===1?' al mese':' ogni '+s.every+' mesi'):'Nessuna rata impostata'}${d.rate?' · '+perc(d.rate)+' · +'+F(now*d.rate/36500)+' al giorno':''}</small><br><small>${finish(d,s)}</small></div></div></div>`).join('')}
 <button class="p" data-do="newdebt">+ Aggiungi un debito</button><p class="note"><small>Sono stime: interessi giornalieri al tasso che inserisci, uguale fino alla fine. Ogni tanto confronta con i documenti della banca e aggiorna il totale.</small></p>`}
function viewDebt(d){const s=schedule(d),o=owedOn(d,today()),paid=paymentsOf(d).sort((a,b)=>b.date.localeCompare(a.date));
 sheet(esc(d.name),`<div class="hero"><small>Debito residuo di oggi</small><b>${F(o.owed)}</b><small>${finish(d,s)}</small></div>
 <div class="card"><div class="row" style="cursor:default"><span>Inserito il ${nice(d.updated)}</span><span class="amt">${F(d.owed)}</span></div><div class="row" style="cursor:default"><span>Interessi maturati da allora</span><span class="amt">${F(o.charged)}</span></div>${s.end&&o.owed>0?`<div class="row" style="cursor:default"><span>Interessi ancora da pagare</span><span class="amt">${F(s.interest)}</span></div>`:''}${d.date?`<div class="row" style="cursor:default"><span>Data importante</span><span>${nice(d.date)}</span></div>`:''}</div>
 <button class="p" id="ed">Aggiorna totale o rata</button><button class="g" id="extra">Registra un pagamento extra</button><button class="g" id="past">Sposta qui i pagamenti passati</button>
 ${s.years.length?`<h2>Negli anni</h2>${curve(s.points,'Debito residuo negli anni')}<div class="card">${s.years.map(y=>`<div class="row" style="cursor:default"><div>${y.year}<br><small>Pagato ${F(y.paid)} · Interessi ${F(y.interest)}</small></div><span class="amt">${F(y.end)}<br><small>residuo</small></span></div>`).join('')}</div>`:''}
 <h2>Pagamenti fatti</h2>${paid.slice(0,60).map(txRow).join('')||'<small>Ancora nessuno.</small>'}`);
 $('#ed').onclick=()=>editDebt(d);$('#extra').onclick=()=>editTx(null,{type:'debt',debt:d.id,desc:d.name,amt:''});$('#past').onclick=()=>pastPayments(d)}
function pastPayments(d){const pay=linkOf(d)?.amt||d.monthly||0;
 const list=S.tx.filter(t=>t.type==='expense'&&pay&&Math.abs(t.amt-pay)<=pay*0.2).sort((a,b)=>b.date.localeCompare(a.date));
 sheet('Pagamenti passati',`<p><small>Le voci spuntate diventano rate: escono da categorie e budget e compaiono sotto ${esc(d.name)}. I saldi non cambiano.</small></p>${list.map((t,i)=>`<div class="row" style="cursor:default"><input type="checkbox" data-pp="${i}" ${Math.abs(t.amt-pay)<=pay*0.015?'checked':''}><div style="flex:1"><span class="t">${esc(t.desc||t.cat)}</span><small>${t.nd?mName(t.date.slice(0,7)):nice(t.date)} · ${esc(t.cat)}</small></div><span class="amt">${F(V(t))}</span></div>`).join('')||'<small>Nessun pagamento simile trovato.</small>'}<button class="p" id="ok">${list.length?'Sposta le voci spuntate':'Fatto'}</button>`);
 $('#ok').onclick=()=>{$$('[data-pp]').filter(x=>x.checked).forEach(x=>{const t=list[x.dataset.pp];Object.assign(t,{type:'debt',debt:d.id,cat:'Rate e debiti'});delete t.tag;if(t.key)learn(t)});save();close();viewDebt(d)}}
function editDebt(d){
 const link=d&&linkOf(d),f=(id,label,v)=>`<label>${label}</label><input id="${id}" inputmode="decimal" value="${v??''}">`;
 const free=S.recurring.filter(r=>r.type==='expense'||(r.type==='debt'&&d&&r.debt===d.id));
 sheet(d?esc(d.name):'Nuovo debito',`<label>Nome</label><input id="n" value="${esc(d?.name)}" placeholder="Auto, mutuo">${f('o',`Totale ancora da pagare oggi (${SYM})`,d?owedNow(d):'')}${f('r','Tasso di interesse, % annuo (0 se il totale comprende già gli interessi)',d?.rate)}${f('g',`Importo iniziale (${SYM}, facoltativo)`,d?.original)}
 <h2>Rata mensile</h2><label>Usa un pagamento ricorrente già inserito</label><select id="use">${opts([['','No, la imposto qui'],...free.map(r=>[r.id,r.desc+' · '+F(r.amt)])],link?.id||'')}</select>
 ${f('mp',`Importo (${SYM})`,link?.amt??d?.monthly)}<label>Addebitato su</label><select id="from">${opts([['','Non registrarla da sola'],...S.accounts.map(a=>[a.id,a.name])],link?.acc||'')}</select><label>Data della prossima rata</label><input id="nx" type="date" value="${link?.next||''}">
 <label>Data importante, come la fine del tasso fisso (facoltativa)</label><input id="k" type="date" value="${d?.date||''}"><button class="p" id="ok">Salva</button>${d?'<button class="g x" id="del">Elimina</button>':''}`);
 $('#use').onchange=()=>{const r=S.recurring.find(r=>r.id===$('#use').value);if(r){$('#mp').value=r.amt;$('#from').value=r.acc;$('#nx').value=r.next||''}};
 $('#ok').onclick=()=>{const name=$('#n').value.trim(),owed=num($('#o').value),monthly=num($('#mp').value),from=$('#from').value,nx=$('#nx').value,use=$('#use').value;
  if(!name||owed==null)return alert('Inserisci il nome e quanto resta da pagare.');
  if(from&&(!monthly||!nx))return alert('Inserisci l’importo della rata e la prossima data.');
  if(from&&nx<today()&&nx!==link?.next)return alert('La prossima rata deve essere oggi o più avanti.');
  const same=d&&Math.abs(owed-owedNow(d))<0.005;
  const o={id:d?.id||uid(),name,original:num($('#g').value),monthly,rate:num($('#r').value),date:$('#k').value,
   owed:same&&num($('#r').value)===d.rate?d.owed:owed,updated:same&&num($('#r').value)===d.rate?d.updated:today(),set:same&&num($('#r').value)===d.rate?d.set:Date.now()};
  S.debts=S.debts||[];if(d)S.debts[S.debts.indexOf(d)]=o;else S.debts.push(o);
  let rec=S.recurring.find(r=>r.id===use)||(link&&!use?link:null),lower=null;
  if(from&&!rec)rec=S.recurring.find(r=>r.type==='expense'&&r.active&&Math.abs(r.amt-monthly)<0.01)||null;
  if(from){if(!rec){rec={id:uid(),every:1,auto:true};S.recurring.push(rec)}
   if(rec.type==='expense'){const c=S.categories.find(c=>c.name===rec.cat);if(c?.budget)lower={c,by:rec.amt/(rec.every||1)}}
   if(link&&link!==rec)link.active=false;
   Object.assign(rec,{type:'debt',debt:o.id,cat:'Rate e debiti',desc:rec.desc||name,amt:monthly,acc:from,next:nx,day:nx===rec.next&&rec.day?rec.day:+nx.slice(8),active:true,auto:true})}
  else if(link)link.active=false;
  if(lower){const n=Math.max(0,Math.round(lower.c.budget-lower.by));if(confirm(`Questa rata non fa più parte di ${lower.c.name}. Abbassare quel budget da ${F(lower.c.budget)} a ${F(n)}?`))lower.c.budget=n}
  save();post();close();if(!link&&from)pastPayments(o);else viewDebt(o)};
 if(d)$('#del').onclick=()=>{if(confirm('Eliminare '+d.name+'? La rata automatica va in pausa.')){S.debts=S.debts.filter(x=>x!==d);S.recurring.forEach(r=>{if(r.debt===d.id)r.active=false});save();close()}};
}
/* savings planner: a what-if that changes nothing in the accounts */
function planner(){S.plan=S.plan||{months:{}};
 const saving=S.accounts.filter(SAVE),have=r2(sum(saving,B)),avg=S.plan.yield??(have>0?r2(sum(saving,a=>Math.max(0,B(a))*(a.rate||0))/have):0);
 const c={start:have,rate:avg,years:5,monthly:200,target:null,...S.plan.calc};
 const f=(id,l,v)=>`<label>${l}</label><input id="${id}" inputmode="decimal" value="${v??''}">`;
 sheet('Quanto risparmiare',`<p><small>È solo una simulazione: conti e previsioni non cambiano.</small></p>${f('cs',`Importo di partenza (${SYM})`,c.start)}${f('cm',`Risparmi ogni mese (${SYM})`,c.monthly)}${f('cr','Interesse medio, % annuo',c.rate)}${f('cy','Per quanti anni',c.years)}${f('ct',`Obiettivo (${SYM}, facoltativo)`,c.target)}<div id="res"></div>`);
 const calc=()=>{const start=num($('#cs').value)||0,monthly=num($('#cm').value)||0,rate=num($('#cr').value)||0,years=Math.min(50,num($('#cy').value)||0),target=num($('#ct').value),n=Math.round(years*12),i=rate/1200;
  S.plan.calc={start,monthly,rate,years,target};save();
  if(n<1){$('#res').innerHTML='';return}
  const grow=k=>start*Math.pow(1+i,k),unit=k=>i?(Math.pow(1+i,k)-1)/i:k,at=(k,m)=>grow(k)+m*unit(k),end=at(n,monthly),need=target?Math.ceil(Math.max(0,(target-grow(n))/unit(n))*100)/100:null;
  const rows=[];for(let k=12;k<n+12;k+=12){const m=Math.min(k,n);rows.push(`<div class="row" style="cursor:default"><div>Dopo ${m%12?m+' mesi':m/12+(m===12?' anno':' anni')}<br><small>Versati ${F(start+monthly*m)} · Interessi ${F(at(m,monthly)-start-monthly*m)}</small></div><span class="amt">${F(at(m,monthly))}</span></div>`)}
  $('#res').innerHTML=`<div class="hero" style="margin-top:14px">${target?`<small>Per arrivare a ${F(target)} risparmia ogni mese</small><b>${F(need)}</b><small>Con ${F(monthly)} arrivi a ${F(end)}</small>`:`<small>Avresti</small><b>${F(end)}</b><small>Di cui interessi: ${F(end-start-monthly*n)}</small>`}</div><div class="card">${rows.join('')}</div><button class="g" id="mk">Imposta un giroconto di ${F(need??monthly)} al mese</button>`;
  $('#mk').onclick=()=>editRec(null,{type:'transfer',amt:need??monthly,desc:'Risparmio mensile',cat:'Giroconto',acc:S.accounts.find(a=>a.type==='current')?.id||S.accounts[0].id,to:saving[0]?.id})};
 for(const id of ['cs','cm','cr','cy','ct'])$('#'+id).oninput=calc;calc()}
/* what you own */
function netWorth(){const A=S.assets||[],money=sum(S.accounts.filter(a=>!PENS(a)),B),pension=sum(S.accounts.filter(PENS),B),own=sum(A,a=>a.value),owed=sum(S.debts||[],owedNow),net=money+own-owed;
 const row=(n,v,note)=>`<div class="row" style="cursor:default"><div>${n}${note?`<br><small>${note}</small>`:''}</div><span class="amt ${v<0?'bad':''}">${F(v)}</span></div>`;
 return `<div class="hero"><small>Patrimonio netto (senza fondo pensione)</small><b>${F(net)}</b><small>Con il fondo pensione: ${F(net+pension)}</small></div>
 <div class="card">${row('Conti, risparmi e investimenti',money)}${row('Casa, auto e altri beni',own)}${row('Debiti',-owed)}${row('Fondo pensione',pension,'Bloccato')}</div>
 <h2>I tuoi beni</h2><div class="card">${A.map(a=>{const d=a.debt&&debtOf(a.debt);return `<div class="row" data-asset="${a.id}"><div><span class="t">${esc(a.name)}</span><small>${d?'Al netto di '+esc(d.name)+': '+F(a.value-owedNow(d))+' · ':''}Valore al ${nice(a.updated)}</small></div><span class="amt">${F(a.value)}</span></div>`}).join('')||'<div class="row"><small>Aggiungi la casa, l’auto o altri beni di valore.</small></div>'}</div>
 <button class="p" data-do="newasset">+ Aggiungi un bene</button>
 ${pie('Che cosa possiedi',[{n:'Conti e investimenti',v:money},...A.map(a=>({n:a.name,v:a.value}))],'Ancora nulla.')}`}
function editAsset(a){sheet(a?esc(a.name):'Nuovo bene',`<label>Nome</label><input id="n" value="${esc(a?.name)}" placeholder="Casa, auto"><label>Quanto vale oggi (${SYM})</label><input id="v" inputmode="decimal" value="${a?.value??''}">
 <label>Debito collegato (facoltativo)</label><select id="l">${opts([['','Nessuno'],...(S.debts||[]).map(d=>[d.id,d.name])],a?.debt||'')}</select><button class="p" id="ok">Salva</button>${a?'<button class="g x" id="del">Elimina</button>':''}`);
 $('#ok').onclick=()=>{const name=$('#n').value.trim(),value=num($('#v').value);if(!name||value==null)return alert('Inserisci nome e valore.');
  const o={id:a?.id||uid(),name,value,debt:$('#l').value,updated:today()};S.assets=S.assets||[];if(a)S.assets[S.assets.indexOf(a)]=o;else S.assets.push(o);save();close()};
 if(a)$('#del').onclick=()=>{if(confirm('Eliminare '+a.name+'?')){S.assets=S.assets.filter(x=>x!==a);save();close()}}}
/* category charts */
function topN(items){items.sort((a,b)=>b.v-a.v);return items.length>9?[...items.slice(0,8),{n:'Tutto il resto',v:sum(items.slice(8),x=>x.v)}]:items}
function inside(list){const by={};for(const t of list){const label=(t.desc||t.cat).replace(/ - [^ ]*\d[^ ]*$/,''),k=label.toLowerCase();(by[k]=by[k]||{n:label,v:0}).v+=V(t)}return topN(Object.values(by))}
const categoryPie=()=>pie('Spese per categoria',topN(S.categories.filter(c=>c.kind==='expense').map(c=>({n:c.name,v:spent(c.name,month)})).filter(x=>x.v)),'Nessuna spesa questo mese.');
const debtPaid=m=>sum(S.tx.filter(t=>t.type==='debt'&&t.date.startsWith(m)),V);
function monthsBack(n){const now=new Date();return Array.from({length:n},(_,i)=>iso(new Date(now.getFullYear(),now.getMonth()-n+1+i,1,12)).slice(0,7))}
function saved(m){return sum(S.tx.filter(t=>t.type==='transfer'&&t.date.startsWith(m)),t=>{const a=acc(t.acc),b=acc(t.to);if(!a||!b)return 0;return (SAVE(b)?V(t):0)-(SAVE(a)?V(t):0)})}
function trend(){const ms=monthsBack(6),d=ms.map(m=>({m,i:income(m),s:sum(S.tx.filter(t=>t.type==='expense'&&t.date.startsWith(m)),V),v:saved(m)}));
 const max=Math.max(1,...d.flatMap(x=>[x.i,x.s,x.v])),h=v=>Math.max(0,v)/max*100;
 return `<h2>Ultimi 6 mesi</h2><div class="card"><div class="cols">${d.map(x=>`<div data-month="${x.m}" class="${x.m===month?'on':''}"><div><i style="height:${h(x.i)}%;background:var(--good)"></i><i style="height:${h(x.s)}%;background:var(--acc)"></i><i style="height:${h(x.v)}%;background:#8b8fd8"></i></div><small>${new Date(x.m+'-15').toLocaleDateString('it-IT',{month:'short'})}</small></div>`).join('')}</div>
 <p class="note"><small><i class="dot" style="background:var(--good)"></i>Entrate <i class="dot" style="background:var(--acc)"></i>Spese <i class="dot" style="background:#8b8fd8"></i>Messi da parte</small></p>
 ${(x=>`<div class="row" style="cursor:default"><small>${Cap(mName(month))}: entrate ${F(x.i)} · spese ${F(x.s)} · rate ${F(debtPaid(month))} · messi da parte ${F(x.v)}</small></div>`)({i:income(month),s:sum(S.tx.filter(t=>t.type==='expense'&&t.date.startsWith(month)),V),v:saved(month)})}</div>`}
function assumptions(){
 const p=S.plan=S.plan||{months:{}};p.months=p.months||{};
 const last=S.tx.filter(t=>t.type==='income'&&t.cat==='Stipendio o pensione').sort((a,b)=>b.date.localeCompare(a.date))[0];
 const rec=S.recurring.filter(r=>r.active);
 const salaryRec=rec.filter(r=>r.type==='income'&&r.cat==='Stipendio o pensione');
 const fixed=sum(rec.filter(r=>r.type==='expense'),r=>FX(r)/r.every),budgets=sum(S.categories.filter(c=>c.kind==='expense'),c=>c.budget||0);
 return {p,rec,salary:p.income??(salaryRec.length?null:last?V(last):0),salaryFrom:p.income!=null?'importo scelto da te':salaryRec.length?'dalle entrate ricorrenti':last?'dall’ultima entrata registrata':'da impostare',spend:p.spend??Math.max(0,Math.round(budgets-fixed)),spendFrom:p.spend!=null?'importo scelto da te':'budget meno pagamenti ricorrenti',save:p.save||0}}
function occurrences(r,ym){if(!r.next)return 0;let d=r.next,n=0;for(let i=0;i<400&&d.slice(0,7)<=ym;i++){if(d.startsWith(ym))n++;d=addMonths(d,r.every,r.day)}return n}
let years=1;
function project(){
 const A=assumptions(),now=new Date();let spend=sum(S.accounts.filter(a=>a.include&&!PENS(a)),B),savings=sum(S.accounts.filter(a=>SAVE(a)&&!a.include),B),pension=sum(S.accounts.filter(PENS),B),grown=0;
 const pot=id=>{const a=acc(id);return !a?null:PENS(a)?'pension':a.include?'spend':'save'};
 const own=A.p.allSame?[]:S.accounts.filter(a=>a.rate&&!PENS(a)&&a.type!=='card').map(a=>({a,v:B(a)}));
 const move=(id,v)=>own.forEach(x=>{if(x.a.id===id)x.v+=v});
 const loans=(S.debts||[]).map(d=>({d,s:schedule(d),left:owedNow(d)}));
 const g=y=>Math.pow(1+(y||0)/100,1/12)-1,gs=g(A.p.yield),gp=g(A.p.pyield);
 const rows=[];for(let i=1;i<=years*12;i++){const ym=iso(new Date(now.getFullYear(),now.getMonth()+i,1,12)).slice(0,7),o=A.p.months[ym]||{};
  let inc=0,out=0,d={spend:0,save:0,pension:0};
  const is=Math.max(0,savings-sum(own.filter(x=>pot(x.a.id)==='save'),x=>x.v))*gs,ip=Math.max(0,pension)*gp;savings+=is;pension+=ip;grown+=is+ip;
  for(const x of own){const it=Math.max(0,x.v)*x.a.rate/1200;x.v+=it;if(pot(x.a.id)==='spend')spend+=it;else savings+=it;grown+=it}
  const salary=o.income??A.salary;if(salary!=null){inc+=salary;d.spend+=salary}
  for(const r of A.rec){if(r.type==='debt')continue;const v=FX(r)*occurrences(r,ym);if(!v)continue;const where=pot(r.acc);
   if(r.type==='income'){if(r.cat==='Stipendio o pensione'&&salary!=null)continue;inc+=v;if(where)d[where]+=v;move(r.acc,v)}
   else if(r.type==='expense'){out+=v;if(where)d[where]-=v;move(r.acc,-v)}
   else{const to=pot(r.to);if(where)d[where]-=v;if(to)d[to]+=v;move(r.acc,-v);move(r.to,v)}}
  for(const x of loans){if(!x.s.link)continue;const v=x.s.byMonth[ym]||0,where=pot(x.s.link.acc);out+=v;if(where)d[where]-=v}
  out+=A.spend+(o.extra||0);d.spend-=A.spend+(o.extra||0)+A.save;d.save+=A.save;
  spend+=d.spend;savings+=d.save;pension+=d.pension;rows.push({ym,inc,out,save:d.save,spend,savings,pension,o,grown})}
 const owedEnd=sum(loans,x=>{const last=rows.at(-1).ym;if(x.s.end&&x.s.end.slice(0,7)<=last)return 0;const yr=x.s.years.find(y=>y.year===last.slice(0,4));return x.s.pay&&yr?x.s.points[Math.min(years*12,x.s.points.length-1)]:x.left});
 return {A,rows,owedEnd}}
function line(rows){const all=rows.flatMap(r=>[r.spend,r.savings,0]),lo=Math.min(...all),hi=Math.max(...all,1),x=i=>8+i*(284/(rows.length-1)),y=v=>112-(v-lo)/(hi-lo||1)*104;
 const path=(k,c)=>`<polyline fill="none" stroke="${c}" stroke-width="3" stroke-linejoin="round" points="${rows.map((r,i)=>x(i)+','+y(r[k])).join(' ')}"/>`;
 return `<svg viewBox="0 0 300 120" class="line" role="img" aria-label="Previsione di disponibilità e risparmi"><line x1="8" x2="292" y1="${y(0)}" y2="${y(0)}" stroke="var(--line)"/>${path('spend','var(--acc)')}${path('savings','#8b8fd8')}</svg>`}
function forecast(){const{A,rows,owedEnd}=project(),end=rows.at(-1),neg=rows.find(r=>r.spend<0);
 const monthly=rows.map(r=>`<div class="row" data-plan="${r.ym}"><div><span class="t">${Cap(mName(r.ym))}${r.o.income!=null||r.o.extra?' *':''}</span><small>Entrate ${F(r.inc)} · Uscite ${F(r.out)}${r.save?' · Da parte '+F(r.save):''}</small></div><div style="text-align:right"><span class="amt ${r.spend<0?'bad':''}">${F(r.spend)}</span><br><small>+ ${F(r.savings)} risparmi</small></div></div>`).join('');
 const yearly=()=>{const by={};rows.forEach(r=>{const y=r.ym.slice(0,4),o=by[y]=by[y]||{inc:0,out:0};o.inc+=r.inc;o.out+=r.out;o.last=r});return Object.entries(by).map(([y,o])=>`<div class="row" style="cursor:default"><div><span class="t">${y}</span><small>Entrate ${F(o.inc)} · Uscite ${F(o.out)}</small></div><div style="text-align:right"><span class="amt">${F(o.last.spend)}</span><br><small>+ ${F(o.last.savings)} risparmi</small></div></div>`).join('')};
 return `<h1>Previsioni</h1><div class="seg">${[1,5,10].map(n=>`<button data-years="${n}" class="${years===n?'on':''}">${n} ann${n>1?'i':'o'}</button>`).join('')}</div>
 <button class="g" id="planner" data-do="planner" style="margin:0 0 10px">Quanto dovrei risparmiare?</button>
 <div class="hero"><small>Entro ${mName(end.ym)}</small><b>${F(end.spend+end.savings)}</b><small>Disponibile ${F(end.spend)} · Risparmi ${F(end.savings)}<br>Fondo pensione, a parte: ${F(end.pension)}${end.grown?'<br>Di cui rendimenti: '+F(end.grown):''}${(S.debts||[]).length?'<br>Debiti residui: '+F(owedEnd):''}</small></div>
 ${neg?`<div class="banner">Attenzione: soldi disponibili sotto zero da ${mName(neg.ym)}.</div>`:''}
 <div class="card">${[['Entrata mensile prevista',A.salaryFrom,A.salary==null?'Ricorrente':F(A.salary)],['Spese di tutti i giorni',A.spendFrom,F(A.spend)],['Risparmio extra al mese','Oltre ai giroconti ricorrenti',F(A.save)],['Rendimento medio annuo',A.p.allSame?'Tutti i risparmi · fondo pensione':[...S.accounts.filter(a=>a.rate).map(a=>esc(a.name)+' '+perc(a.rate)),'Altri risparmi · fondo pensione'].join('<br>'),perc(A.p.yield||0)+' · '+perc(A.p.pyield||0)]].map(([a,b,c])=>`<div class="row" data-do="assume"><div>${a}<br><small>${b}</small></div><span class="amt">${c}</span></div>`).join('')}</div>
 <button class="g" data-do="assume" style="margin:0 0 10px">Modifica questi valori</button>
 <div class="card">${line(rows)}<p class="note"><small><i class="dot" style="background:var(--acc)"></i>Disponibile <i class="dot" style="background:#8b8fd8"></i>Risparmi</small></p></div>
 <h2>${years===1?'Mese per mese · tocca per modificare':'Anno per anno'}</h2><div class="card">${years===1?monthly:yearly()}</div>
 <p class="note"><small>È una stima dai saldi attuali, a partire dal mese prossimo. I rendimenti sono una tua ipotesi e gli investimenti possono anche scendere. Entrate e spese restano uguali, se non modifichi un mese.</small></p>`}
function editAssumptions(){const{A}=assumptions()&&{A:assumptions()};
 sheet('Impostazioni previsioni',`<label>Entrata mensile prevista (${SYM}), vuoto = automatica</label><input id="i" inputmode="decimal" value="${A.p.income??''}"><label>Spese di tutti i giorni al mese (${SYM}), vuoto = automatiche</label><input id="s" inputmode="decimal" value="${A.p.spend??''}"><label>Risparmio extra al mese (${SYM})</label><input id="v" inputmode="decimal" value="${A.p.save??''}"><label>Rendimento medio annuo di risparmi e investimenti senza un tasso proprio (%)</label><input id="y" inputmode="decimal" value="${A.p.yield??''}"><label style="display:flex;gap:10px;align-items:center"><input type="checkbox" id="as" ${A.p.allSame?'checked':''}> Usa questo tasso per tutti i risparmi</label><label>Rendimento annuo previsto del fondo pensione (%)</label><input id="py" inputmode="decimal" value="${A.p.pyield??''}"><button class="p" id="ok">Salva</button>`);
 $('#ok').onclick=()=>{S.plan.income=num($('#i').value);S.plan.spend=num($('#s').value);S.plan.save=num($('#v').value);S.plan.yield=num($('#y').value);S.plan.allSame=$('#as').checked;S.plan.pyield=num($('#py').value);save();close()};}
function editPlanMonth(ym){const A=assumptions(),o=A.p.months[ym]||{};
 sheet(Cap(mName(ym)),`<label>Entrata di questo mese (${SYM}), se diversa</label><input id="i" inputmode="decimal" value="${o.income??''}"><label>Spese straordinarie (${SYM}), come una vacanza</label><input id="x" inputmode="decimal" value="${o.extra??''}"><button class="p" id="ok">Salva</button>`);
 $('#ok').onclick=()=>{const income=num($('#i').value),extra=num($('#x').value);if(income==null&&!extra)delete A.p.months[ym];else A.p.months[ym]={...(income!=null?{income}:{}),...(extra?{extra}:{})};save();close()};}
views.forecast=forecast;
views.more=()=>`<h1>Altro</h1><div class="card menu">${[['wealth','Patrimonio','Conti, risparmi, debiti e beni'],['recurring','Pagamenti ricorrenti','Bollette, rate e abbonamenti'],['forecast','Previsioni','I prossimi mesi e quanto risparmiare']].map(([k,t,n])=>`<div class="row" data-tab="${k}"><div>${t}<br><small>${n}</small></div><b>›</b></div>`).join('')}<div class="row" data-do="settings"><div>Impostazioni<br><small>Copia di sicurezza ed estratto conto</small></div><b>›</b></div></div>`;
views.wealth=()=>`<h1>Patrimonio</h1><div class="seg">${[['overview','Quadro'],['accounts','Conti'],['debts','Debiti'],['net','Totale']].map(([k,l])=>`<button data-seg="${k}" class="${seg===k?'on':''}">${l}</button>`).join('')}</div>${seg==='overview'?overview():seg==='accounts'?views.pots():seg==='debts'?debts():netWorth()}`;
document.addEventListener('click',e=>{const el=e.target.closest('[data-seg],[data-debt],[data-plan],[data-month],[data-years],[data-asset],[data-do="newdebt"],[data-do="newasset"],[data-do="assume"],[data-do="planner"]');if(!el||!S)return;const x=el.dataset;
 if(x.seg){seg=x.seg;render()}else if(x.debt)viewDebt(debtOf(x.debt));else if(x.years){years=+x.years;render()}else if(x.asset)editAsset(S.assets.find(a=>a.id===x.asset));else if(x.do==='newasset')editAsset();else if(x.do==='planner')planner();else if(x.plan)editPlanMonth(x.plan);else if(x.month){month=x.month;render()}else if(x.do==='newdebt')editDebt();else editAssumptions()});
navigator.storage?.persist?.();
post();
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&post()&&!D.open)render()});
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
render();
