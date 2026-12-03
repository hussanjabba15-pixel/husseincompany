/* غرفة قيادة الشركة - النواة: البيانات، التخزين (Firebase / محلي)، الواجهات الأساسية، الذكاء الاصطناعي */
(function(){
'use strict';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const months=['كانون الثاني','شباط','آذار','نيسان','أيار','حزيران','تموز','آب','أيلول','تشرين الأول','تشرين الثاني','كانون الأول'];
const KEYS=['settings','staff','projects','clients','invoices','ledger','tasks','approvals','log','ann','meets','payruns'];
const S={settings:null};KEYS.slice(1).forEach(k=>S[k]=[]);
const STAGES={lead:'محتمل',nego:'تفاوض',won:'تم التعاقد',lost:'خسرنا'};
const PRI={high:['عالية','bad'],mid:['متوسطة',''],low:['منخفضة','info']};
const MODS=[],hooks={},seeders=[];
const APP={S,KEYS,MODS,hooks,seeders,months,STAGES,$,$$,esc,backend:'local',user:null,fb:null};
window.APP=APP;

/* ---------- helpers ---------- */
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const pad=n=>String(n).padStart(2,'0');
const fmtD=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const todayStr=()=>fmtD(new Date());
const addDays=(s,n)=>{const d=new Date(s+'T12:00:00');d.setDate(d.getDate()+n);return fmtD(d)};
const daysBetween=(a,b)=>Math.round((new Date(b+'T12:00:00')-new Date(a+'T12:00:00'))/864e5);
const showD=s=>{if(!s)return '—';const p=String(s).split('-');return p.length<3?s:p[2]+'/'+p[1]+'/'+p[0]};
const showT=iso=>{const d=new Date(iso);return pad(d.getDate())+'/'+pad(d.getMonth()+1)+' '+pad(d.getHours())+':'+pad(d.getMinutes())};
const cur=()=>(S.settings&&S.settings.cur)||'$';
const money=n=>{const v=Math.round(Math.abs(n)).toLocaleString('en-US');return (n<0?'-':'')+(cur()==='$'?'$'+v:v+' د.ع')};
const sum=(a,f)=>a.reduce((t,x)=>t+(+f(x)||0),0);
const lns=t=>String(t||'').split('\n').map(x=>x.trim()).filter(Boolean);
const clone=v=>JSON.parse(JSON.stringify(v));
const fmtK=v=>Math.abs(v)>=1000?(Math.round(v/100)/10)+'k':String(Math.round(v));
function toast(m){const t=$('#toast');t.textContent=m;t.style.opacity=1;clearTimeout(toast.h);toast.h=setTimeout(()=>t.style.opacity=0,3200)}
function setStatus(k,txt){const el=$('#status');el.className='status '+(k==='cloud'?'cloud':k==='error'?'error':'');el.textContent=txt||{cloud:'● محفوظ سحابياً',local:'وضع محلي (على هذا المتصفح فقط)',sync:'جاري الاتصال…',error:'تعذر الحفظ السحابي'}[k]}
Object.assign(APP,{uid,pad,fmtD,todayStr,addDays,daysBetween,showD,showT,cur,money,sum,lns,clone,fmtK,toast,setStatus});

/* ---------- modal ---------- */
APP.modal=function(o){
  const d=$('#dlg');$('#dlgT').textContent=o.title||'';$('#dlgB').innerHTML=o.html||'';
  d.classList.toggle('wide',!!o.wide);
  if(!d.open)d.showModal();
  if(o.onMount)o.onMount($('#dlgB'));
};
APP.closeModal=function(){const d=$('#dlg');if(d.open)d.close()};
APP.confirm=function(msg,okLabel){
  return new Promise(res=>{
    APP.modal({title:'تأكيد',html:`<p>${esc(msg)}</p><div class="row" style="justify-content:flex-start"><button class="btn bad" id="cfOk">${esc(okLabel||'نعم، تأكيد')}</button><button class="btn" id="cfNo">إلغاء</button></div>`,onMount:b=>{
      b.querySelector('#cfOk').onclick=()=>{APP.closeModal();res(true)};
      b.querySelector('#cfNo').onclick=()=>{APP.closeModal();res(false)};
      $('#dlg').addEventListener('close',()=>res(false),{once:true});
    }});
  });
};

/* ---------- storage: local cache + backend (Firebase | Claude db | none) ---------- */
const BK={name:'local',chunk:300000,write:null,remove:null};
let LOADED=false,synced=false,migrated=false,unsub=null;
const busy={},chain={},known={};
function addKey(k){if(!KEYS.includes(k)){KEYS.push(k);S[k]=[]}}
function lsSave(k){try{localStorage.setItem('co_'+k,JSON.stringify(S[k]))}catch(e){}}
function lsLoad(){KEYS.forEach(k=>{try{const v=localStorage.getItem('co_'+k);if(v)S[k]=JSON.parse(v)}catch(e){}})}
function encodeKey(k){
  if(k==='settings')return [{id:'settings',data:S.settings}];
  const items=S[k];
  if(JSON.stringify(items).length<=BK.chunk)return [{id:k,data:{items}}];
  const parts=[];let cur=[],size=0;
  items.forEach(it=>{const l=JSON.stringify(it).length+1;if(cur.length&&size+l>BK.chunk){parts.push(cur);cur=[];size=0}cur.push(it);size+=l});
  if(cur.length)parts.push(cur);
  return [{id:k,data:{n:parts.length,items:[]}},...parts.map((p,i)=>({id:k+'~'+i,data:{items:p}}))];
}
async function pushKey(k){
  const docs=encodeKey(k),n=docs.length>1?docs.length-1:0;
  for(const d of docs.slice(1))await BK.write(d.id,d.data);
  await BK.write(docs[0].id,docs[0].data);
  const old=known[k]||0;
  for(let i=n;i<old;i++){try{await BK.remove(k+'~'+i)}catch(e){}}
  known[k]=n;
}
function save(k){
  lsSave(k);
  if(!BK.write||(k==='settings'&&!S.settings))return;
  busy[k]=(busy[k]||0)+1;
  chain[k]=(chain[k]||Promise.resolve()).then(()=>pushKey(k))
    .catch(e=>{setStatus('error');toast('تعذر الحفظ السحابي ('+((e&&(e.code||e.message))||'خطأ')+'). بياناتك محفوظة على هذا الجهاز.')})
    .then(()=>{busy[k]--});
}
function applyDocs(map){
  KEYS.forEach(k=>{
    if(busy[k]>0)return;
    const m=map[k];if(!m)return;
    if(k==='settings'){S.settings=clone(m);lsSave(k);return}
    let items;
    if(m.n){items=[];for(let i=0;i<m.n;i++){const c=map[k+'~'+i];if(!c)return;items=items.concat(c.items||[])};known[k]=m.n}
    else{items=m.items||[];known[k]=0}
    S[k]=clone(items);lsSave(k);
  });
}
function onServerDocs(map,fromCache,label){
  const server=!fromCache;
  if(server){synced=true;LOADED=true;setStatus('cloud',label)}
  const empty=!Object.keys(map).length;
  if(server&&empty&&S.settings&&!migrated){migrated=true;KEYS.forEach(k=>{if(k==='settings'||S[k].length)save(k)})}
  else applyDocs(map);
  render();
}
function wipeLocal(){
  KEYS.forEach(k=>{S[k]=k==='settings'?null:[];try{localStorage.removeItem('co_'+k)}catch(e){}});
  synced=false;migrated=false;LOADED=false;
}
async function connect(){
  let fb=null;try{fb=await window.FB_READY}catch(e){}
  if(fb){
    BK.name='firebase';BK.chunk=300000;BK.write=(id,d)=>fb.write(id,d);BK.remove=id=>fb.remove(id);APP.fb=fb;APP.backend='firebase';
    $('#logoutBtn').hidden=false;setStatus('sync');
    fb.onAuth(user=>{
      if(user){
        APP.user=user;$('#login').classList.remove('on');$('#userMail').textContent=user.email||'';
        if(unsub)unsub();
        unsub=fb.subscribe((map,fc)=>onServerDocs(map,fc,'● Firebase (سحابي)'),()=>setStatus('error'));
        renderAI();
      }else{
        if(unsub){unsub();unsub=null}
        wipeLocal();APP.user=null;$('#login').classList.add('on');render();
      }
    });
    setTimeout(()=>{if(!LOADED&&APP.user){LOADED=true;render()}},9000);
    return;
  }
  if(window.claude&&claude.use){
    const timer=setTimeout(()=>{if(!synced){setStatus('local');LOADED=true;render()}},10000);
    claude.use('db').then(d=>{
      if(!d){clearTimeout(timer);setStatus('local');LOADED=true;render();return}
      BK.name='claude';BK.chunk=100000;BK.write=(id,x)=>d.doc('co/'+id).set(x);BK.remove=id=>d.doc('co/'+id).delete();APP.cdb=d;APP.backend='claude';
      d.collection('co').onSnapshot(snap=>{const map={};snap.docs.forEach(x=>map[x.id]=x.data());clearTimeout(timer);onServerDocs(map,snap.metadata.fromCache,'● محفوظ سحابياً')},()=>setStatus('error'));
    }).catch(()=>{setStatus('local');LOADED=true;render()});
    claude.use('downloads').then(x=>{APP.dl=x}).catch(()=>{});
    claude.use('sample').then(x=>{AI.sample=x;renderAI()}).catch(()=>{});
    return;
  }
  BK.name='local';APP.backend='local';setStatus('local');LOADED=true;render();
}

/* ---------- files (archive attachments) ---------- */
const b64=blob=>new Promise((res,rej)=>{const fr=new FileReader();fr.onload=()=>res(String(fr.result).split(',')[1]||'');fr.onerror=rej;fr.readAsDataURL(blob)});
const safeName=n=>String(n||'file').replace(/[^\w.\-؀-ۿ]+/g,'_').slice(0,80);
const FILES={
  max(){if(BK.name==='firebase')return APP.fb&&APP.fb.hasStorage?25*1024*1024:520*1024;if(BK.name==='claude')return 150*1024;return 700*1024},
  async put(id,blob,name){
    const type=blob.type||'application/octet-stream',size=blob.size;
    if(size>this.max())throw {code:'too_large'};
    if(BK.name==='firebase'&&APP.fb.hasStorage){const path='archive/'+id+'/'+safeName(name);await APP.fb.upload(path,blob);return {storage:'bucket',path,name,type,size}}
    const obj={name,type,size,data:await b64(blob)};
    if(BK.name==='firebase')await APP.fb.putFile(id,obj);
    else if(BK.name==='claude')await APP.cdb.doc('files/'+id).set(obj);
    else localStorage.setItem('co_file_'+id,JSON.stringify(obj));
    return {storage:'inline',name,type,size};
  },
  async url(meta,id){
    if(meta.storage==='bucket')return APP.fb.url(meta.path);
    let obj=null;
    if(BK.name==='firebase')obj=await APP.fb.getFile(id);
    else if(BK.name==='claude'){const s=await APP.cdb.doc('files/'+id).get();obj=s.exists?s.data():null}
    else{try{obj=JSON.parse(localStorage.getItem('co_file_'+id))}catch(e){}}
    if(!obj)throw {code:'missing'};
    const bin=atob(obj.data),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
    return URL.createObjectURL(new Blob([u],{type:obj.type}));
  },
  async del(meta,id){
    try{
      if(meta.storage==='bucket'){await APP.fb.removeObj(meta.path);return}
      if(BK.name==='firebase')await APP.fb.delFile(id);
      else if(BK.name==='claude')await APP.cdb.doc('files/'+id).delete();
      else localStorage.removeItem('co_file_'+id);
    }catch(e){}
  }
};
APP.files=FILES;
APP.compressImage=function(file,max,q){
  max=max||1800;q=q||.8;
  return new Promise((res,rej)=>{const fr=new FileReader();fr.onload=()=>{const im=new Image();im.onload=()=>{
    const sc=Math.min(1,max/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(im.width*sc));c.height=Math.max(1,Math.round(im.height*sc));
    const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(im,0,0,c.width,c.height);
    c.toBlob(b=>b?res(b):rej(new Error('compress')),'image/jpeg',q)};im.onerror=rej;im.src=fr.result};fr.onerror=rej;fr.readAsDataURL(file)});
};

/* ---------- exports ---------- */
const csvCell=v=>{let s=String(v==null?'':v);if(/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};
const csv=(head,rows)=>'﻿'+[head,...rows].map(r=>r.map(csvCell).join(',')).join('\n');
async function exportFile(name,data){
  try{
    if(APP.dl){await APP.dl.save({filename:name,data});toast('تم التصدير');return}
    if(window.claude&&!APP.dl){toast('التصدير غير متاح هنا');return}
    const ext=name.split('.').pop(),mime={csv:'text/csv;charset=utf-8',json:'application/json',pdf:'application/pdf'}[ext]||'application/octet-stream';
    const url=URL.createObjectURL(new Blob([data],{type:mime})),a=document.createElement('a');
    a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),4000);toast('تم التصدير');
  }catch(e){if(!e||e.code!=='declined')toast('تعذر التصدير')}
}
Object.assign(APP,{csv,exportFile,save,addKey});

/* ---------- domain ---------- */
function logit(m){S.log.unshift({id:uid(),h:new Date().toISOString(),m});S.log=S.log.slice(0,120);save('log')}
function addLedger(type,cat,amt,note,ref,date){S.ledger.push({id:uid(),date:date||todayStr(),type,cat,amt:+amt,note:note||'',ref:ref||''});save('ledger')}
function totals(){const inn=sum(S.ledger.filter(x=>x.type==='in'),x=>x.amt),out=sum(S.ledger.filter(x=>x.type==='out'),x=>x.amt);return{inn,out,cash:((S.settings&&+S.settings.capital)||0)+inn-out}}
function monthSeries(n){
  const res=[],now=new Date();
  for(let i=n-1;i>=0;i--){const t=new Date(now.getFullYear(),now.getMonth()-i,1);res.push({key:t.getFullYear()+'-'+pad(t.getMonth()+1),label:months[t.getMonth()],inn:0,out:0})}
  S.ledger.forEach(x=>{const m=res.find(r=>r.key===String(x.date).slice(0,7));if(m){if(x.type==='in')m.inn+=x.amt;else m.out+=x.amt}});
  return res;
}
const payroll=()=>sum(S.staff,s=>s.s);
const isOverdue=i=>i.status==='unpaid'&&i.due<todayStr();
const openTasks=()=>S.tasks.filter(t=>t.st!=='done');
Object.assign(APP,{logit,addLedger,totals,monthSeries,payroll,isOverdue,openTasks});

/* ---------- charts ---------- */
function lineChart(el,labels,series){
  const W=640,h=250,P={l:48,r:12,t:12,b:34},iw=W-P.l-P.r,ih=h-P.t-P.b;
  const max=Math.max(1,...series.flatMap(s=>s.v))*1.1;
  const x=i=>W-P.r-(labels.length>1?i/(labels.length-1):0.5)*iw,y=v=>P.t+ih-v/max*ih;
  let g='';
  for(let k=0;k<=4;k++){const v=max/4*k,yy=y(v);g+=`<line x1="${P.l}" x2="${W-P.r}" y1="${yy}" y2="${yy}" stroke="var(--line)"/><text x="${P.l-6}" y="${yy+4}" text-anchor="end">${fmtK(v)}</text>`}
  labels.forEach((m,i)=>{g+=`<text x="${x(i)}" y="${h-12}" text-anchor="middle">${esc(m)}</text>`});
  series.forEach(s=>{
    const pts=s.v.map((v,i)=>x(i)+','+y(v));
    if(s.area&&s.v.length>1)g+=`<polygon points="${x(0)},${y(0)} ${pts.join(' ')} ${x(s.v.length-1)},${y(0)}" fill="${s.c}" opacity=".12"/>`;
    g+=`<polyline points="${pts.join(' ')}" fill="none" stroke="${s.c}" stroke-width="2.5" stroke-linejoin="round"/><circle cx="${x(0)}" cy="${y(s.v[0])}" r="4.5" fill="${s.c}"/>`;
  });
  el.innerHTML=`<svg viewBox="0 0 ${W} ${h}" width="100%" role="img" aria-label="رسم بياني">${g}</svg>`;
}
function barNet(el,labels,vals){
  const W=640,h=250,p={l:48,r:12,t:12,b:34},iw=W-p.l-p.r,ih=h-p.t-p.b;
  const hi=Math.max(1,...vals,0)*1.1,lo=Math.min(0,...vals)*1.1,y=v=>p.t+ih-(v-lo)/(hi-lo)*ih,bw=iw/vals.length*.55;
  let g='';
  for(let k=0;k<=4;k++){const v=lo+(hi-lo)/4*k,yy=y(v);g+=`<line x1="${p.l}" x2="${W-p.r}" y1="${yy}" y2="${yy}" stroke="var(--line)"/><text x="${p.l-6}" y="${yy+4}" text-anchor="end">${fmtK(v)}</text>`}
  vals.forEach((v,i)=>{const cx=W-p.r-(i+.5)*iw/vals.length,y0=y(0),y1=y(v);g+=`<rect x="${cx-bw/2}" y="${Math.min(y0,y1)}" width="${bw}" height="${Math.max(2,Math.abs(y0-y1))}" rx="3" fill="${v>=0?'var(--good)':'var(--bad)'}"/><text x="${cx}" y="${h-12}" text-anchor="middle">${esc(labels[i])}</text>`});
  el.innerHTML=`<svg viewBox="0 0 ${W} ${h}" width="100%" role="img" aria-label="الصافي الشهري">${g}</svg>`;
}
function hbars(el,entries,fmt){
  if(!entries.length){el.innerHTML='<div class="empty">لا بيانات بعد</div>';return}
  const max=Math.max(...entries.map(e=>e[1]),1);
  el.innerHTML=entries.map(([k,v])=>`<div style="margin-bottom:10px"><div class="row"><span>${esc(k)}</span><b>${esc(fmt(v))}</b></div><div class="bar"><i style="width:${v/max*100}%"></i></div></div>`).join('');
}
Object.assign(APP,{lineChart,barNet,hbars});

/* ---------- renderers ---------- */
function renderChrome(){
  const st=S.settings||{};
  $('#brandName').textContent=st.name||'شركتك';
  $('#logo').textContent=(st.name||'ش').trim()[0]||'ش';
  document.title=st.name?st.name+' - غرفة القيادة':'غرفة قيادة الشركة';
  const ceo=st.ceo||'المدير';
  $('#ceoShow').textContent=ceo;$('#avatar').textContent=ceo.replace(/^م\.\s*/,'')[0]||'م';
  const h=new Date().getHours(),g=h<12?'صباح الخير':h<18?'مساء الخير':'مساء النور';
  $('#greeting').textContent=g+' '+ceo+'، هذا وضع الشركة الآن.';
  const pend=S.approvals.filter(a=>a.st==='pending').length,ov=S.invoices.filter(isOverdue).length,ot=openTasks().length;
  [['#navApprovals',pend],['#navTasks',ot],['#navInv',ov]].forEach(([s,n])=>{$(s).textContent=n;$(s).style.display=n?'':'none'});
}
function renderDashboard(){
  const t=totals(),ms=monthSeries(6),cm=ms[ms.length-1];
  const ar=S.invoices.filter(i=>i.status==='unpaid'),ovd=ar.filter(isOverdue);
  $('#kCash').textContent=money(t.cash);$('#kCashD').textContent=t.cash<0?'رصيد بالسالب':'بعد رأس المال والحركات';
  $('#kIn').textContent=money(cm.inn);$('#kInD').textContent=ms.length>1?'الشهر الماضي: '+money(ms[ms.length-2].inn):'';
  $('#kOut').textContent=money(cm.out);$('#kOutD').textContent='الصافي: '+money(cm.inn-cm.out);
  $('#kAr').textContent=money(sum(ar,i=>i.amt));$('#kArD').textContent=ar.length+' فاتورة'+(ovd.length?' ('+ovd.length+' متأخرة)':'');
  $('#kStaff').textContent=S.staff.length;$('#kStaffD').textContent='رواتب '+money(payroll())+' شهرياً';
  const act=S.projects.filter(p=>p.p<100);
  $('#kProj').textContent=act.length;$('#kProjD').textContent=(S.projects.length-act.length)+' مكتمل';
  lineChart($('#chartMain'),ms.map(m=>m.label),[{v:ms.map(m=>m.inn),c:'var(--brand)',area:true},{v:ms.map(m=>m.out),c:'var(--accent)'}]);
  const al=[],td=todayStr(),pend=S.approvals.filter(a=>a.st==='pending').length;
  if(pend)al.push(['bad',pend+' طلب ينتظر موافقتك','approvals']);
  ovd.forEach(i=>al.push(['bad','فاتورة '+i.no+' ('+i.client+') متأخرة، المبلغ '+money(i.amt),'invoices']));
  S.tasks.filter(x=>x.st!=='done'&&x.due&&x.due<td).forEach(x=>al.push(['bad','مهمة متأخرة: '+x.t,'tasks']));
  S.projects.filter(p=>p.p<100&&p.due&&p.due<td).forEach(p=>al.push(['bad','مشروع '+p.n+' تجاوز موعد التسليم','projects']));
  if(t.cash<0)al.push(['bad','الرصيد النقدي بالسالب','finance']);
  if(S.staff.length&&!S.ledger.some(x=>x.cat==='رواتب'&&String(x.date).slice(0,7)===td.slice(0,7)))al.push(['info','رواتب هذا الشهر لم تُصرف بعد','staff']);
  S.meets.filter(m=>m.date===td).forEach(m=>al.push(['info','اجتماع اليوم '+m.time+': '+m.title,'office']));
  MODS.forEach(m=>{try{if(m.alerts)m.alerts().forEach(a=>al.push(a))}catch(e){console.error(m.id,e)}});
  $('#alerts').innerHTML=al.length?al.slice(0,12).map(a=>`<li><span class="dot ${a[0]}"></span><a href="#${a[2]}" style="color:inherit">${esc(a[1])}</a></li>`).join(''):'<li><span class="dot good"></span><span>كل شي تمام، ما في تنبيهات.</span></li>';
  $('#dashProjects').innerHTML=S.projects.length?S.projects.slice(0,6).map(p=>`<div><div class="row"><span>${esc(p.n)}</span><b>${p.p}%</b></div><div class="bar"><i class="${p.p>=100?'done':''}" style="width:${p.p}%"></i></div></div>`).join(''):'<div class="empty">ما عندك مشاريع. أطلق أول مشروع من صفحة المشاريع.</div>';
  $('#feed').innerHTML=S.log.slice(0,8).map(l=>`<li><span class="dot"></span><div>${esc(l.m)}<div class="muted">${showT(l.h)}</div></div></li>`).join('')||'<li class="empty">لا نشاط بعد</li>';
}
function renderApprovals(){
  const p=S.approvals.filter(a=>a.st==='pending'),d=S.approvals.filter(a=>a.st!=='pending').sort((a,b)=>String(b.at).localeCompare(String(a.at)));
  $('#apCount').textContent=p.length+' طلب';
  $('#apList').innerHTML=p.map(a=>`<li><div class="row"><b>${esc(a.t)}</b><span class="pill info">${esc(a.w)}</span></div><div>${esc(a.d)}</div><div class="row"><span class="muted">${a.a?'المبلغ: '+esc(money(a.a)):'بدون كلفة مالية'}</span><span><button class="btn good sm" data-act="ap-ok" data-id="${esc(a.id)}">موافق</button> <button class="btn bad sm" data-act="ap-no" data-id="${esc(a.id)}">رفض</button></span></div></li>`).join('')||'<li class="empty">ما في طلبات معلقة. ارتاح شوي يا مدير.</li>';
  $('#decLog').innerHTML=d.slice(0,40).map(a=>`<tr><td>${showT(a.at)}</td><td>${esc(a.t)} - ${esc(a.w)}</td><td>${a.a?esc(money(a.a)):'—'}</td><td><span class="pill ${a.st==='ok'?'good':'bad'}">${a.st==='ok'?'موافق':'مرفوض'}</span></td></tr>`).join('')||'<tr><td colspan="4" class="empty">ما اتخذت أي قرار بعد</td></tr>';
}
function renderProjects(){
  $('#projCards').innerHTML=S.projects.map(p=>{
    const late=p.p<100&&p.due&&p.due<todayStr();
    return `<div class="card"><div class="row"><h3>${esc(p.n)}</h3><span class="pill ${p.p>=100?'good':late?'bad':'info'}">${p.p>=100?'مكتمل':late?'متأخر':'قيد التنفيذ'}</span></div><div class="muted">الزبون: ${esc(p.cl||'—')} · الميزانية ${esc(money(p.b))}<br>التسليم: ${showD(p.due)}</div><div class="bar"><i class="${p.p>=100?'done':''}" style="width:${p.p}%"></i></div><label>الإنجاز: <b>${p.p}%</b><input type="range" min="0" max="100" step="5" value="${p.p}" data-prog="${esc(p.id)}" aria-label="نسبة الإنجاز"></label><div class="row"><span></span><button class="btn bad sm" data-act="proj-del" data-id="${esc(p.id)}">حذف</button></div></div>`}).join('')||'<div class="empty panel" style="grid-column:1/-1">ما عندك مشاريع بعد. أطلق أول مشروع من النموذج فوق.</div>';
}
function renderTasks(){
  const cols=[['todo','للتنفيذ'],['doing','قيد العمل'],['done','منجزة']],td=todayStr();
  $('#kanban').innerHTML=cols.map(([k,label])=>{
    const items=S.tasks.filter(t=>t.st===k);
    return `<div class="col"><h3>${label}<span class="pill info">${items.length}</span></h3>${items.map(t=>{
      const late=k!=='done'&&t.due&&t.due<td;
      return `<div class="kc"><b>${esc(t.t)}</b><div class="row"><span class="muted">${esc(t.who||'بدون مسؤول')}</span><span class="pill ${PRI[t.pri||'mid'][1]}">${PRI[t.pri||'mid'][0]}</span></div>${t.due?`<span class="muted" style="${late?'color:var(--bad)':''}">الموعد: ${showD(t.due)}${late?' (متأخرة)':''}</span>`:''}<div class="row">${k==='todo'?`<button class="btn sm" data-act="task-go" data-id="${esc(t.id)}" data-st="doing">بدء</button>`:k==='doing'?`<button class="btn good sm" data-act="task-go" data-id="${esc(t.id)}" data-st="done">إنجاز</button>`:`<button class="btn sm" data-act="task-go" data-id="${esc(t.id)}" data-st="doing">إعادة فتح</button>`}<button class="btn bad sm" data-act="task-del" data-id="${esc(t.id)}">حذف</button></div></div>`}).join('')||'<div class="empty">لا مهام</div>'}</div>`}).join('');
}
function renderClients(){
  $('#pipe').innerHTML=Object.keys(STAGES).map(k=>{
    const items=S.clients.filter(c=>c.stage===k);
    return `<div class="col"><h3>${STAGES[k]}<span class="pill info">${items.length}</span></h3><div class="muted">القيمة: ${esc(money(sum(items,c=>c.value)))}</div>${items.map(c=>`<div class="kc"><b>${esc(c.n)}</b><span class="muted">${esc(c.contact||'')} ${esc(c.phone||'')}</span><b>${esc(money(c.value))}</b><label>المرحلة<select data-stage="${esc(c.id)}">${Object.keys(STAGES).map(s=>`<option value="${s}" ${s===c.stage?'selected':''}>${STAGES[s]}</option>`).join('')}</select></label><div class="row"><button class="btn sm" data-act="cl-inv" data-id="${esc(c.id)}">فاتورة</button><button class="btn bad sm" data-act="cl-del" data-id="${esc(c.id)}">حذف</button></div></div>`).join('')||'<div class="empty">فارغ</div>'}</div>`}).join('');
}
function renderInvoices(){
  const un=S.invoices.filter(i=>i.status==='unpaid'),ov=un.filter(isOverdue),paid=S.invoices.filter(i=>i.status==='paid');
  $('#invTiles').innerHTML=`<div class="tile red"><span>غير مدفوعة</span><strong>${esc(money(sum(un,i=>i.amt)))}</strong><em>${un.length} فاتورة</em></div><div class="tile red"><span>متأخرة</span><strong>${esc(money(sum(ov,i=>i.amt)))}</strong><em>${ov.length} فاتورة</em></div><div class="tile green"><span>محصّلة</span><strong>${esc(money(sum(paid,i=>i.amt)))}</strong><em>${paid.length} فاتورة</em></div>`;
  $('#invBody').innerHTML=[...S.invoices].sort((a,b)=>b.no.localeCompare(a.no)).map(i=>`<tr><td><b>${esc(i.no)}</b></td><td>${esc(i.client)}</td><td>${esc(i.note||'')}</td><td>${esc(money(i.amt))}</td><td>${showD(i.due)}</td><td><span class="pill ${i.status==='paid'?'good':isOverdue(i)?'bad':''}">${i.status==='paid'?'مدفوعة':isOverdue(i)?'متأخرة':'بانتظار الدفع'}</span></td><td>${i.status==='unpaid'?`<button class="btn good sm" data-act="inv-pay" data-id="${esc(i.id)}">تم الدفع</button> `:''}<button class="btn bad sm" data-act="inv-del" data-id="${esc(i.id)}">حذف</button></td></tr>`).join('')||'<tr><td colspan="7" class="empty">ما أصدرت فواتير بعد</td></tr>';
}
function renderFinance(){
  const t=totals(),ms=monthSeries(6),td=todayStr().slice(0,7);
  $('#fCash').textContent=money(t.cash);$('#fIn').textContent=money(t.inn);$('#fOut').textContent=money(t.out);$('#fPay').textContent=money(payroll());
  barNet($('#chartNet'),ms.map(m=>m.label),ms.map(m=>m.inn-m.out));
  const cats={};S.ledger.filter(x=>x.type==='out'&&String(x.date).slice(0,7)===td).forEach(x=>cats[x.cat]=(cats[x.cat]||0)+x.amt);
  hbars($('#expCats'),Object.entries(cats).sort((a,b)=>b[1]-a[1]),money);
  const rows=[...S.ledger].sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  $('#ledBody').innerHTML=rows.slice(0,60).map(x=>`<tr><td>${showD(x.date)}</td><td>${esc(x.cat)}</td><td><span class="pill ${x.type==='in'?'good':'bad'}">${x.type==='in'?'إيراد':'مصروف'}</span></td><td style="color:${x.type==='in'?'var(--good)':'var(--bad)'};font-weight:600">${x.type==='in'?'+':'-'}${esc(money(x.amt))}</td><td>${esc(x.note||'')}</td><td><button class="btn bad sm" data-act="led-del" data-id="${esc(x.id)}">حذف</button></td></tr>`).join('')+(rows.length>60?`<tr><td colspan="6" class="muted">يظهر آخر 60 حركة من ${rows.length}. التصدير يشمل الكل.</td></tr>`:'')||'<tr><td colspan="6" class="empty">ما في حركات مالية. سجّل أول إيراد أو مصروف.</td></tr>';
}
function renderStaff(){
  const q=$('#sSearch').value.trim();
  const rows=S.staff.filter(s=>!q||s.n.includes(q));
  $('#staffBody').innerHTML=rows.map(s=>`<tr><td><b>${esc(s.n)}</b></td><td>${esc(s.r)}</td><td>${esc(s.d)}</td><td>${esc(money(s.s))}</td><td>${showD(s.hired)}</td><td><span class="pill ${s.p>=85?'good':s.p>=78?'':'bad'}">${s.p}%</span></td><td><button class="btn good sm" data-act="staff-up" data-id="${esc(s.id)}">ترقية</button> <button class="btn bad sm" data-act="staff-del" data-id="${esc(s.id)}">إنهاء خدمة</button></td></tr>`).join('')||'<tr><td colspan="7" class="empty">ما عندك موظفين بعد. وظّف أول موظف من النموذج فوق.</td></tr>';
  const depts=[...new Set(S.staff.map(s=>s.d))];
  $('#deptList').innerHTML=depts.map(d=>`<option value="${esc(d)}">`).join('');
  hbars($('#deptChart'),depts.map(d=>[d,S.staff.filter(s=>s.d===d).length]),v=>v+' موظف');
  $('#payBody').innerHTML=S.payruns.map(p=>`<tr><td><b>${esc(p.month)}</b></td><td>${esc(money(p.gross))}</td><td style="color:var(--bad)">${p.ded?'-'+esc(money(p.ded)):'—'}</td><td><b>${esc(money(p.net))}</b></td><td>${p.rows.length}</td><td><button class="btn sm" data-act="pay-csv" data-id="${esc(p.id)}">CSV</button> <button class="btn sm" data-act="pay-pdf" data-id="${esc(p.id)}">كشف PDF</button></td></tr>`).join('')||'<tr><td colspan="6" class="empty">ما انصرفت رواتب بعد. استخدم «صرف رواتب هذا الشهر» من صفحة المالية.</td></tr>';
}
function renderOffice(){
  $('#annList').innerHTML=S.ann.map(a=>`<li><div>${esc(a.t)}</div><div class="row"><span class="muted">نُشر ${showT(a.h)}</span><button class="btn bad sm" data-act="ann-del" data-id="${esc(a.id)}">حذف</button></div></li>`).join('')||'<li class="empty">لا إعلانات</li>';
  const td=todayStr(),ms=S.meets.filter(m=>m.date>=td).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
  $('#meetBody').innerHTML=ms.map(m=>`<tr><td>${showD(m.date)} ${esc(m.time)}</td><td>${esc(m.title)}</td><td>${esc(m.who||'')}</td><td><button class="btn bad sm" data-act="meet-del" data-id="${esc(m.id)}">إلغاء</button></td></tr>`).join('')||'<tr><td colspan="4" class="empty">لا اجتماعات قادمة</td></tr>';
  $('#auditLog').innerHTML=S.log.map(l=>`<li><span class="dot"></span><div>${esc(l.m)}<div class="muted">${showT(l.h)}</div></div></li>`).join('')||'<li class="empty">لا أحداث</li>';
  const m=AI.mode();
  $('#aiModeNow').textContent=m?{claude:'يعمل عبر حساب Claude الحالي',proxy:'يعمل عبر الوسيط (Cloud Function)',key:'يعمل بمفتاح API المحفوظ في هذا المتصفح'}[m]:'غير مفعّل: أضف مفتاح API أو رابط الوسيط';
  $('#bkInfo').textContent={firebase:'متصل بـ Firebase'+(APP.user&&APP.user.email?' ('+APP.user.email+')':''),claude:'قاعدة بيانات Claude',local:'وضع محلي: البيانات على هذا المتصفح فقط'}[BK.name];
}
function fillSelects(){
  const keep=(sel,html)=>{const v=sel.value;sel.innerHTML=html;if([...sel.options].some(o=>o.value===v))sel.value=v};
  keep($('#pClient'),'<option value="">— بدون —</option>'+S.clients.map(c=>`<option>${esc(c.n)}</option>`).join(''));
  keep($('#tWho'),'<option value="">— بدون مسؤول —</option>'+S.staff.map(s=>`<option>${esc(s.n)}</option>`).join(''));
  $('#clientList').innerHTML=S.clients.map(c=>`<option value="${esc(c.n)}">`).join('');
  [['#pDue',addDays(todayStr(),30)],['#iDue',addDays(todayStr(),14)],['#lDate',todayStr()],['#mDate',todayStr()]].forEach(([s,v])=>{if(!$(s).value)$(s).value=v});
}
function render(){
  $('#loading').classList.toggle('on',!S.settings&&!LOADED);
  $('#wizard').classList.toggle('on',!S.settings&&LOADED);
  if(!S.settings)return;
  renderChrome();fillSelects();
  renderDashboard();renderApprovals();renderProjects();renderTasks();renderClients();renderInvoices();renderFinance();renderStaff();renderOffice();
  MODS.forEach(m=>{try{if(m.render)m.render()}catch(e){console.error('module '+m.id,e)}});
  if(!$('#sName').dataset.f){
    const st=S.settings;$('#sName').value=st.name;$('#sCeo').value=st.ceo;$('#sCur').value=st.cur||'$';$('#sCap').value=st.capital||0;$('#sWork').value=st.workdays||26;
    $('#sAddr').value=st.addr||'';$('#sPhone').value=st.phone||'';$('#sStampText').value=st.stampText||'';$('#sStampColor').value=st.stampColor||'blue';
    $('#aiModel').value=st.aiModel||'';$('#aiProxy').value=st.aiProxy||'';$('#aiKey').value=AI.key();$('#sName').dataset.f=1;
  }
}
APP.render=render;

/* ---------- seed demo ---------- */
function seed(){
  const t=todayStr(),id=uid;
  const mk=(off,day)=>{const n=new Date(),d=new Date(n.getFullYear(),n.getMonth()-off,day),s=fmtD(d);return s>t?t:s};
  S.staff=[['علي حسين','مدير المشاريع','الهندسة',2400,92],['سارة الجبوري','مهندسة معمارية','الهندسة',1700,88],['مصطفى كاظم','مهندس موقع','الهندسة',1300,81],['زينب العبيدي','مهندسة كهرباء','الهندسة',1500,90],['حيدر الساعدي','مدير مبيعات','المبيعات',1800,85],['أحمد الربيعي','محاسب أول','المالية',1400,94],['كرار التميمي','مسؤول موارد بشرية','الموارد البشرية',1200,83],['هدى النجار','مسؤولة مشتريات','التشغيل',900,84]].map((x,i)=>({id:id(),n:x[0],r:x[1],d:x[2],s:x[3],p:x[4],hired:addDays(t,-(120+i*40))}));
  S.clients=[['أمانة بغداد','م. رائد','0770 000 0001',480000,'won'],['وزارة الكهرباء','أ. سلمى','0770 000 0002',320000,'won'],['شركة نفط الجنوب','م. جاسم','0770 000 0003',150000,'nego'],['مستشفى الأمل','د. هدى','0770 000 0004',72000,'nego'],['مستثمر خاص','أبو علي','0770 000 0005',90000,'lead']].map(x=>({id:id(),n:x[0],contact:x[1],phone:x[2],value:x[3],stage:x[4]}));
  S.projects=[['برج بغداد السكني','أمانة بغداد',480000,62,90],['محطة طاقة شمسية','وزارة الكهرباء',320000,45,150],['تأهيل مدرسة','أمانة بغداد',90000,96,12]].map(x=>({id:id(),n:x[0],cl:x[1],b:x[2],p:x[3],due:addDays(t,x[4])}));
  S.invoices=[['INV-001','أمانة بغداد','دفعة أولى - البرج',60000,-70,'paid'],['INV-002','وزارة الكهرباء','دفعة مقدمة',45000,-40,'paid'],['INV-003','أمانة بغداد','مرحلة الأساسات',38000,-6,'unpaid'],['INV-004','وزارة الكهرباء','توريد الألواح',52000,9,'unpaid']].map(x=>({id:id(),no:x[0],client:x[1],note:x[2],amt:x[3],due:addDays(t,x[4]),issued:addDays(t,x[4]-14),status:x[5]}));
  S.ledger=[];const sal=sum(S.staff,s=>s.s);
  for(let o=4;o>=0;o--){
    S.ledger.push({id:id(),date:mk(o,5),type:'in',cat:'فواتير',amt:[48000,52000,61000,58000,45000][4-o],note:'تحصيل فواتير',ref:''});
    if(o<4)S.ledger.push({id:id(),date:mk(o,18),type:'in',cat:'مبيعات',amt:[9000,12000,8000,15000][3-o],note:'خدمات استشارية',ref:''});
    S.ledger.push({id:id(),date:mk(o,25),type:'out',cat:'رواتب',amt:sal,note:'رواتب '+months[new Date(new Date().getFullYear(),new Date().getMonth()-o,1).getMonth()],ref:''});
    S.ledger.push({id:id(),date:mk(o,3),type:'out',cat:'إيجار',amt:4500,note:'إيجار المكتب',ref:''});
    S.ledger.push({id:id(),date:mk(o,12),type:'out',cat:'معدات',amt:[6000,3200,8800,4100,2500][4-o],note:'معدات وأدوات',ref:''});
  }
  S.ledger=S.ledger.filter(x=>!(x.cat==='رواتب'&&x.date.slice(0,7)===t.slice(0,7)));
  S.tasks=[['مراجعة مخططات البرج','علي حسين','high',3,'doing'],['طلب عروض أسعار للألواح','هدى النجار','mid',6,'todo'],['إغلاق ملف تأهيل المدرسة','سارة الجبوري','high',-1,'doing'],['تحديث قائمة الموردين','كرار التميمي','low',14,'todo'],['إعداد عرض مستشفى الأمل','حيدر الساعدي','high',4,'todo'],['جرد المعدات','مصطفى كاظم','mid',-10,'done']].map(x=>({id:id(),t:x[0],who:x[1],pri:x[2],due:addDays(t,x[3]),st:x[4]}));
  S.approvals=[['شراء','هدى النجار','جهازا مسح ليزري لموقع البصرة',14500],['إجازة','مصطفى كاظم','7 أيام إجازة سنوية',0],['توظيف','كرار التميمي','مهندس مدني حديث التخرج',1100]].map(x=>({id:id(),t:x[0],w:x[1],d:x[2],a:x[3],st:'pending',at:new Date().toISOString()}));
  S.meets=[{id:id(),date:t,time:'12:00',title:'غداء عمل مع أمانة بغداد',who:'حيدر'},{id:id(),date:addDays(t,1),time:'10:00',title:'مراجعة تقدم المشاريع',who:'الهندسة'}];
  S.ann=[{id:id(),t:'أهلاً بكم في نظام الشركة الجديد. أي استفسار يوصلني مباشرة.',h:new Date().toISOString()}];
  S.log=[];S.payruns=[];
  MODS.forEach(m=>{try{if(m.seed)m.seed()}catch(e){console.error('seed '+m.id,e)}});
}

/* ---------- actions ---------- */
document.addEventListener('click',async e=>{
  const b=e.target.closest('button[data-act]');if(!b)return;
  const act=b.dataset.act,id=b.dataset.id;
  if(act==='ap-ok'||act==='ap-no'){
    const a=S.approvals.find(x=>x.id===id);if(!a)return;
    a.st=act==='ap-ok'?'ok':'no';a.at=new Date().toISOString();save('approvals');
    logit((a.st==='ok'?'وافقت على ':'رفضت ')+a.t+' ('+a.w+')'+(a.a?' - '+money(a.a):''));
    if(a.st==='ok'&&a.a&&(a.t==='شراء'||a.t==='ميزانية')){addLedger('out',a.t==='شراء'?'معدات':'تسويق',a.a,a.d,'ap:'+a.id);toast('تمت الموافقة وتسجيل المصروف')}else toast(a.st==='ok'?'تم اعتماد القرار':'تم رفض الطلب');
  }
  else if(act==='proj-del'){const p=S.projects.find(x=>x.id===id);S.projects=S.projects.filter(x=>x.id!==id);save('projects');logit('حذفت مشروع '+(p&&p.n))}
  else if(act==='task-go'){const t=S.tasks.find(x=>x.id===id);if(t){t.st=b.dataset.st;save('tasks');if(t.st==='done')logit('أُنجزت مهمة: '+t.t)}}
  else if(act==='task-del'){S.tasks=S.tasks.filter(x=>x.id!==id);save('tasks')}
  else if(act==='cl-del'){const c=S.clients.find(x=>x.id===id);S.clients=S.clients.filter(x=>x.id!==id);save('clients');logit('حذفت زبون '+(c&&c.n))}
  else if(act==='cl-inv'){const c=S.clients.find(x=>x.id===id);if(c){$('#iClient').value=c.n;$('#iAmt').value=c.value||'';location.hash='invoices'}}
  else if(act==='inv-pay'){
    const i=S.invoices.find(x=>x.id===id);if(!i||i.status==='paid')return;
    i.status='paid';i.paidAt=todayStr();save('invoices');
    addLedger('in','فواتير',i.amt,'تحصيل '+i.no+' - '+i.client,'inv:'+i.id);
    logit('تحصيل فاتورة '+i.no+' من '+i.client+' بمبلغ '+money(i.amt));toast('تم تسجيل الدفع وإضافته للمالية');
  }
  else if(act==='inv-del'){const i=S.invoices.find(x=>x.id===id);S.invoices=S.invoices.filter(x=>x.id!==id);save('invoices');logit('حذفت فاتورة '+(i&&i.no))}
  else if(act==='led-del'){S.ledger=S.ledger.filter(x=>x.id!==id);save('ledger')}
  else if(act==='staff-up'){const s=S.staff.find(x=>x.id===id);if(s){s.s=Math.round(s.s*1.1/10)*10;s.p=Math.min(100,s.p+3);save('staff');logit('رقّيت '+s.n+' وزدت راتبه 10%')}}
  else if(act==='staff-del'){const s=S.staff.find(x=>x.id===id);S.staff=S.staff.filter(x=>x.id!==id);save('staff');logit('أنهيت خدمة '+(s&&s.n))}
  else if(act==='ann-del'){S.ann=S.ann.filter(x=>x.id!==id);save('ann')}
  else if(act==='meet-del'){S.meets=S.meets.filter(x=>x.id!==id);save('meets')}
  else if(act==='payroll'){
    const mk=todayStr().slice(0,7);
    if(S.ledger.some(x=>x.cat==='رواتب'&&String(x.date).slice(0,7)===mk))return toast('رواتب هذا الشهر انصرفت من قبل');
    if(!payroll())return toast('ما عندك موظفين برواتب');
    const rows=S.staff.map(s=>{const ded=Math.max(0,Math.min(s.s,Math.round(hooks.deduction?hooks.deduction(s,mk):0)));return{id:s.id,n:s.n,gross:s.s,ded,net:s.s-ded}});
    const gross=sum(rows,r=>r.gross),ded=sum(rows,r=>r.ded),net=gross-ded;
    const ok=ded?await APP.confirm('سيتم صرف رواتب '+rows.length+' موظف. الإجمالي '+money(gross)+'، خصم الغياب '+money(ded)+'، الصافي '+money(net)+'. متابعة؟','صرف الرواتب'):true;
    if(!ok)return;
    addLedger('out','رواتب',net,'رواتب '+months[new Date().getMonth()]+' ('+rows.length+' موظف)'+(ded?' بعد خصم غياب '+money(ded):''));
    S.payruns.unshift({id:uid(),month:mk,rows,gross,ded,net,at:new Date().toISOString()});save('payruns');
    logit('صرفت رواتب الشهر: '+money(net));toast('تم صرف الرواتب وتسجيلها');
  }
  else if(act==='pay-csv'){const p=S.payruns.find(x=>x.id===id);if(p)exportFile('payroll-'+p.month+'.csv',csv(['الموظف','الراتب','الخصم','الصافي'],p.rows.map(r=>[r.n,r.gross,r.ded,r.net])));return}
  else if(act==='pay-pdf'){const p=S.payruns.find(x=>x.id===id);if(p&&APP.reportPdf)APP.reportPdf({title:'كشف رواتب '+p.month,subj:'كشف رواتب شهر '+p.month,to:'قسم المالية',body:['## كشف الرواتب - '+p.month,...p.rows.map(r=>'• '+r.n+': الراتب '+money(r.gross)+(r.ded?'، خصم '+money(r.ded):'')+'، الصافي '+money(r.net)),'## الإجمالي','إجمالي الرواتب: '+money(p.gross)+'، إجمالي الخصم: '+money(p.ded)+'، الصافي المصروف: '+money(p.net)+'.']});else toast('وحدة التقارير غير متاحة');return}
  else if(act==='logo-del'){S.settings.logo='';save('settings');toast('تمت إزالة الشعار')}
  else if(act==='exp-ledger'){exportFile('ledger.csv',csv(['التاريخ','النوع','البند','المبلغ','ملاحظة'],S.ledger.map(x=>[x.date,x.type==='in'?'إيراد':'مصروف',x.cat,x.amt,x.note])));return}
  else if(act==='exp-staff'){exportFile('staff.csv',csv(['الاسم','المسمى','القسم','الراتب','تاريخ التعيين','الأداء'],S.staff.map(s=>[s.n,s.r,s.d,s.s,s.hired,s.p])));return}
  else if(act==='exp-backup'){const o={};KEYS.forEach(k=>o[k]=S[k]);exportFile('backup-'+todayStr()+'.json',JSON.stringify(o,null,1));return}
  else if(act==='reset'){
    const ok=await APP.confirm('سيتم مسح كل بيانات الشركة نهائياً (الموظفون، المالية، الأرشيف، الكتب...). لا يمكن التراجع. تأكد أنك أخذت نسخة احتياطية.','نعم، امسح كل شي');
    if(!ok)return;
    KEYS.forEach(k=>{if(k==='settings')S.settings=null;else S[k]=[];try{localStorage.removeItem('co_'+k)}catch(x){}
      if(BK.remove){BK.remove(k).catch(()=>{});for(let i=0;i<(known[k]||0);i++)BK.remove(k+'~'+i).catch(()=>{});known[k]=0}});
    $('#sName').dataset.f='';toast('تم مسح كل البيانات');
  }
  else if(act==='ai-test'){
    const out=$('#aiTestOut');out.textContent='جاري الاختبار…';
    try{const r=await AI.ask({system:'أجب بكلمة واحدة فقط.',turns:[{role:'user',content:'قل: جاهز'}],max:20});out.textContent='نجح الاتصال: '+r.text.slice(0,60)}
    catch(er){out.textContent=AI.errText(er)}
    return;
  }
  render();
});
document.addEventListener('change',e=>{
  const r=e.target.closest('input[data-prog]');
  if(r){const p=S.projects.find(x=>x.id===r.dataset.prog);if(p){p.p=+r.value;save('projects');logit(p.p>=100?'اكتمل مشروع '+p.n:'تقدم '+p.n+' إلى '+p.p+'%');render()}return}
  const s=e.target.closest('select[data-stage]');
  if(s){const c=S.clients.find(x=>x.id===s.dataset.stage);if(c){c.stage=s.value;save('clients');logit('نقلت '+c.n+' إلى مرحلة «'+STAGES[c.stage]+'»');render()}}
});
const on=(sel,fn)=>$(sel).addEventListener('submit',e=>{e.preventDefault();fn(e);render()});
on('#projForm',()=>{S.projects.unshift({id:uid(),n:$('#pName').value.trim(),cl:$('#pClient').value,b:+$('#pBudget').value||0,p:0,due:$('#pDue').value});save('projects');logit('أطلقت مشروع '+$('#pName').value.trim());$('#pName').value=''});
on('#taskForm',()=>{S.tasks.unshift({id:uid(),t:$('#tTitle').value.trim(),who:$('#tWho').value,pri:$('#tPri').value,due:$('#tDue').value,st:'todo'});save('tasks');logit('أضفت مهمة: '+$('#tTitle').value.trim());$('#tTitle').value='';$('#tDue').value=''});
on('#clForm',()=>{S.clients.unshift({id:uid(),n:$('#cName').value.trim(),contact:$('#cContact').value.trim(),phone:$('#cPhone').value.trim(),value:+$('#cValue').value||0,stage:$('#cStage').value});save('clients');logit('أضفت زبون '+$('#cName').value.trim());['#cName','#cContact','#cPhone'].forEach(s=>$(s).value='');$('#cValue').value=0});
on('#invForm',()=>{
  const mx=Math.max(0,...S.invoices.map(i=>parseInt(String(i.no).replace(/\D/g,''))||0)),no='INV-'+String(mx+1).padStart(3,'0');
  S.invoices.push({id:uid(),no,client:$('#iClient').value.trim(),note:$('#iNote').value.trim(),amt:+$('#iAmt').value,due:$('#iDue').value,issued:todayStr(),status:'unpaid'});
  save('invoices');logit('أصدرت فاتورة '+no+' لـ '+$('#iClient').value.trim()+' بمبلغ '+money(+$('#iAmt').value));$('#iClient').value='';$('#iAmt').value='';$('#iNote').value='';toast('صدرت الفاتورة '+no);
});
on('#ledForm',()=>{const ty=$('#lType').value;addLedger(ty,$('#lCat').value.trim(),+$('#lAmt').value,$('#lNote').value.trim(),'',$('#lDate').value);logit('سجلت '+(ty==='in'?'إيراد ':'مصروف ')+$('#lCat').value.trim()+' بمبلغ '+money(+$('#lAmt').value));$('#lAmt').value='';$('#lNote').value='';$('#lCat').value=''});
on('#hireForm',()=>{S.staff.push({id:uid(),n:$('#hName').value.trim(),r:$('#hRole').value.trim(),d:$('#hDept').value.trim(),s:+$('#hSal').value||0,p:75,hired:todayStr()});save('staff');logit('وظّفت '+$('#hName').value.trim()+' في '+$('#hDept').value.trim());$('#hName').value='';$('#hRole').value=''});
on('#apForm',()=>{S.approvals.unshift({id:uid(),t:$('#aType').value,w:$('#aWho').value.trim(),d:$('#aDesc').value.trim(),a:+$('#aAmt').value||0,st:'pending',at:new Date().toISOString()});save('approvals');logit('وصل طلب '+$('#aType').value+' من '+$('#aWho').value.trim());$('#aWho').value='';$('#aDesc').value='';$('#aAmt').value=0});
on('#annForm',()=>{S.ann.unshift({id:uid(),t:$('#annText').value.trim(),h:new Date().toISOString()});save('ann');logit('نشرت إعلاناً للشركة');$('#annText').value=''});
on('#meetForm',()=>{S.meets.push({id:uid(),date:$('#mDate').value,time:$('#mTime').value,title:$('#mTitle').value.trim(),who:$('#mWho').value.trim()});save('meets');$('#mTitle').value='';$('#mWho').value=''});
on('#setForm',()=>{const st=S.settings;st.name=$('#sName').value.trim();st.ceo=$('#sCeo').value.trim();st.cur=$('#sCur').value;st.capital=+$('#sCap').value||0;st.workdays=+$('#sWork').value||26;st.addr=$('#sAddr').value.trim();st.phone=$('#sPhone').value.trim();st.stampText=$('#sStampText').value.trim();st.stampColor=$('#sStampColor').value;save('settings');logit('عدّلت إعدادات الشركة');toast('تم حفظ الإعدادات')});
on('#aiSet',()=>{
  const st=S.settings;st.aiModel=$('#aiModel').value.trim();st.aiProxy=$('#aiProxy').value.trim();save('settings');
  try{const k=$('#aiKey').value.trim();if(k)localStorage.setItem('co_ai_key',k);else localStorage.removeItem('co_ai_key')}catch(e){}
  toast('تم حفظ إعدادات الذكاء الاصطناعي');renderAI();
});
$('#sSearch').addEventListener('input',renderStaff);
$('#sLogo').addEventListener('change',e=>{
  const f=e.target.files&&e.target.files[0];if(!f||!S.settings)return;
  const fr=new FileReader();
  fr.onload=()=>{const im=new Image();
    im.onload=()=>{
      const sc=Math.min(1,240/Math.max(im.width,im.height)),c=document.createElement('canvas');
      c.width=Math.max(1,Math.round(im.width*sc));c.height=Math.max(1,Math.round(im.height*sc));
      const x=c.getContext('2d');x.drawImage(im,0,0,c.width,c.height);let url=c.toDataURL('image/png');
      if(url.length>120000){x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(im,0,0,c.width,c.height);url=c.toDataURL('image/jpeg',0.85)}
      S.settings.logo=url;save('settings');logit('حدّثت شعار الشركة');toast('تم رفع الشعار');render();
    };
    im.onerror=()=>toast('تعذر قراءة الصورة');im.src=fr.result};
  fr.readAsDataURL(f);e.target.value='';
});
$('#impFile').addEventListener('change',e=>{
  const f=e.target.files&&e.target.files[0];e.target.value='';if(!f)return;
  const fr=new FileReader();
  fr.onload=async()=>{
    let o;try{o=JSON.parse(fr.result)}catch(x){toast('الملف غير صالح');return}
    const ks=KEYS.filter(k=>o&&o[k]!==undefined);
    if(!ks.length||!o.settings){toast('هذا ليس ملف نسخة احتياطية لهذا النظام');return}
    const ok=await APP.confirm('سيتم استبدال بيانات الشركة الحالية ببيانات النسخة ('+ks.length+' قسم). متابعة؟','استعادة النسخة');
    if(!ok)return;
    ks.forEach(k=>{S[k]=k==='settings'?o[k]:(Array.isArray(o[k])?o[k]:[]);save(k)});
    $('#sName').dataset.f='';logit('استعدت نسخة احتياطية');toast('تمت الاستعادة');render();
  };
  fr.readAsText(f);
});
$('#wizForm').addEventListener('submit',e=>{
  e.preventDefault();
  const mode=(e.submitter&&e.submitter.dataset.mode)||'empty';
  S.settings={name:$('#wName').value.trim(),ceo:$('#wCeo').value.trim(),field:$('#wField').value,cur:$('#wCur').value,capital:+$('#wCap').value||0,workdays:26,created:todayStr()};
  if(mode==='demo')seed();
  KEYS.forEach(k=>save(k));
  logit('تأسست الشركة'+(mode==='demo'?' (بيانات تجريبية)':''));
  $('#sName').dataset.f='';location.hash='dashboard';render();
});
/* login */
$('#loginForm').addEventListener('submit',async e=>{
  e.preventDefault();const out=$('#loginErr');out.textContent='';
  if(!APP.fb){out.textContent='Firebase غير مفعّل.';return}
  try{await APP.fb.login($('#lgMail').value.trim(),$('#lgPass').value);$('#lgPass').value=''}
  catch(er){const c=er&&er.code||'';out.textContent=/invalid-credential|wrong-password|user-not-found|invalid-email/.test(c)?'البريد أو كلمة المرور غير صحيحة.':/too-many/.test(c)?'محاولات كثيرة، انتظر قليلاً ثم جرّب.':/network/.test(c)?'مشكلة اتصال بالإنترنت.':'تعذر تسجيل الدخول ('+c+'). تأكد من إضافة نطاق الموقع في Authentication > Settings > Authorized domains.'}
});
$('#logoutBtn').addEventListener('click',()=>{if(APP.fb)APP.fb.logout()});

/* ---------- theme, routing, nav ---------- */
$('#themeBtn').addEventListener('click',()=>{
  const r=document.documentElement,dark=r.dataset.theme?r.dataset.theme==='dark':matchMedia('(prefers-color-scheme: dark)').matches;
  r.dataset.theme=dark?'light':'dark';$('#themeBtn').textContent=dark?'الوضع الليلي':'الوضع النهاري';
});
const titles={dashboard:'لوحة القيادة',approvals:'الموافقات',projects:'المشاريع',tasks:'المهام',clients:'الزبائن',invoices:'الفواتير',finance:'المالية',staff:'الموظفون',office:'مكتب المدير',assistant:'المستشار الذكي'};
function route(){
  let v=location.hash.slice(1).split('?')[0];if(!titles[v])v='dashboard';
  $$('.view').forEach(s=>s.classList.toggle('on',s.id==='v-'+v));
  $$('.nav').forEach(n=>{if(n.dataset.view===v)n.setAttribute('aria-current','page');else n.removeAttribute('aria-current')});
  $('#pageTitle').textContent=titles[v];
  MODS.forEach(m=>{try{if(m.onShow)m.onShow(v)}catch(e){console.error(e)}});
  window.scrollTo(0,0);
}
$('#rail').addEventListener('click',e=>{const n=e.target.closest('.nav');if(n)location.hash=n.dataset.view});
addEventListener('hashchange',route);
APP.route=route;

APP.register=function(m){
  MODS.push(m);
  (m.keys||[]).forEach(addKey);
  titles[m.id]=m.title;
  if(m.html){const w=document.createElement('div');w.innerHTML=m.html.trim();$('#views').append(w.firstElementChild)}
  if(m.nav){
    const b=document.createElement('button');b.className='nav';b.dataset.view=m.id;b.innerHTML=m.nav.icon+esc(m.title)+(m.nav.badge?'<span class="badge" id="'+m.nav.badge+'">0</span>':'');
    const after=$('.nav[data-view="'+(m.nav.after||'staff')+'"]');
    if(after)after.insertAdjacentElement('afterend',b);else $('#rail').insertBefore(b,$('.rail-foot'));
  }
  if(m.init)m.init();
};

/* ---------- global search ---------- */
function gsearch(q){
  q=q.trim().toLowerCase();if(q.length<2)return [];
  const m=x=>String(x==null?'':x).toLowerCase().includes(q),r=[];
  S.staff.filter(s=>m(s.n)||m(s.r)||m(s.d)).forEach(s=>r.push({t:'موظف',s:s.n+' - '+s.r,h:'staff'}));
  S.clients.filter(c=>m(c.n)||m(c.contact)||m(c.phone)).forEach(c=>r.push({t:'زبون',s:c.n,h:'clients'}));
  S.projects.filter(p=>m(p.n)||m(p.cl)).forEach(p=>r.push({t:'مشروع',s:p.n+' ('+p.p+'%)',h:'projects'}));
  S.invoices.filter(i=>m(i.no)||m(i.client)||m(i.note)).forEach(i=>r.push({t:'فاتورة',s:i.no+' - '+i.client+' - '+money(i.amt),h:'invoices'}));
  S.tasks.filter(t=>m(t.t)||m(t.who)).forEach(t=>r.push({t:'مهمة',s:t.t,h:'tasks'}));
  MODS.forEach(mod=>{try{if(mod.search)mod.search(q,m).forEach(x=>r.push(x))}catch(e){}});
  return r.slice(0,16);
}
let gres=[];
$('#gsearch').addEventListener('input',e=>{
  gres=gsearch(e.target.value);const box=$('#gres');
  box.hidden=!e.target.value.trim();
  box.innerHTML=gres.length?gres.map((r,i)=>`<button type="button" data-i="${i}"><span class="pill info">${esc(r.t)}</span> ${esc(r.s)}</button>`).join(''):'<div class="empty">لا نتائج</div>';
});
$('#gres').addEventListener('click',e=>{
  const b=e.target.closest('[data-i]');if(!b)return;const r=gres[+b.dataset.i];
  $('#gres').hidden=true;$('#gsearch').value='';location.hash=r.h;if(r.open)setTimeout(r.open,50);
});
document.addEventListener('click',e=>{if(!e.target.closest('.gs'))$('#gres').hidden=true});

/* ---------- AI advisor (Claude: via artifact | API key | Firebase proxy) ---------- */
const AI={
  sample:null,
  key(){try{return localStorage.getItem('co_ai_key')||''}catch(e){return ''}},
  model(){return (S.settings&&S.settings.aiModel)||'claude-sonnet-5-5'},
  proxy(){return (S.settings&&S.settings.aiProxy)||''},
  mode(){if(this.sample)return 'claude';if(this.proxy()&&APP.fb)return 'proxy';if(this.key())return 'key';return null},
  available(){return !!this.mode()},
  errText(e){const c=e&&e.code;return {no_ai:'الذكاء الاصطناعي غير مفعّل. أضف مفتاح API أو رابط الوسيط من «مكتب المدير».',bad_key:'مفتاح API غير صحيح أو منتهي.',rate_limited:'طلبات كثيرة أو انتهى رصيدك، جرّب بعد قليل.',unauthorized:'انتهت جلسة الدخول، سجّل دخولك من جديد.',not_granted:'لم تسمح للصفحة باستخدام Claude.',upstream_error:'صار خلل مؤقت عند الخدمة، جرّب مرة ثانية.',network:'تعذر الاتصال. إن كنت تستعمل مفتاح API مباشرة تأكد من الإنترنت.',cancelled:'تم الإيقاف.'}[c]||('تعذر الحصول على رد'+(e&&e.message?': '+String(e.message).slice(0,140):'.'))},
  async ask({system,turns,onText,signal,max}){
    const mode=this.mode();max=max||2000;
    try{
      if(mode==='claude'){const r=await this.sample([{role:'user',content:system},...turns],{cache:false,signal,onText:u=>onText&&onText(u)});return {text:r.text}}
      if(mode==='proxy'){
        const tok=await APP.fb.idToken();
        const res=await fetch(this.proxy(),{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+tok},body:JSON.stringify({system,messages:turns,model:this.model(),max_tokens:max}),signal});
        if(!res.ok)throw {code:res.status===401||res.status===403?'unauthorized':res.status===429?'rate_limited':'upstream_error',message:await res.text()};
        const j=await res.json();onText&&onText({text:j.text});return {text:j.text};
      }
      if(mode==='key'){
        const res=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',signal,headers:{'content-type':'application/json','x-api-key':this.key(),'anthropic-version':'2023-06-01','anthropic-dangerous-direct-browser-access':'true'},body:JSON.stringify({model:this.model(),max_tokens:max,stream:true,system,messages:turns})});
        if(!res.ok)throw {code:res.status===401?'bad_key':res.status===429?'rate_limited':'upstream_error',message:await res.text()};
        const rd=res.body.getReader(),dec=new TextDecoder();let buf='',text='';
        for(;;){
          const {done,value}=await rd.read();if(done)break;buf+=dec.decode(value,{stream:true});
          let i;while((i=buf.indexOf('\n'))>=0){
            const line=buf.slice(0,i).trim();buf=buf.slice(i+1);
            if(!line.startsWith('data:'))continue;const j=line.slice(5).trim();if(!j||j==='[DONE]')continue;
            let ev;try{ev=JSON.parse(j)}catch(x){continue}
            if(ev.type==='content_block_delta'&&ev.delta&&ev.delta.type==='text_delta'){text+=ev.delta.text;onText&&onText({text})}
            else if(ev.type==='error')throw {code:'upstream_error',message:ev.error&&ev.error.message};
          }
        }
        return {text};
      }
    }catch(e){
      if(e&&e.name==='AbortError')throw {code:'cancelled'};
      if(e instanceof TypeError)throw {code:'network'};
      throw e;
    }
    throw {code:'no_ai'};
  },
  async json(system,prompt){
    const r=await this.ask({system,turns:[{role:'user',content:prompt}],max:1200});
    const t=r.text.trim();let m=t.match(/```(?:json)?\s*([\s\S]*?)```/);const body=m?m[1]:t;
    const a=body.search(/[\[{]/),z=Math.max(body.lastIndexOf('}'),body.lastIndexOf(']'));
    if(a<0||z<a)throw {code:'invalid_json',message:'لم يرجع الذكاء الاصطناعي JSON'};
    return JSON.parse(body.slice(a,z+1));
  }
};
APP.ai=AI;
const turns=[];let ctl=null;
const QUICK=['لخّص لي وضع الشركة بدقة','شنو أكبر المخاطر المالية عندي؟','حلل التدفق النقدي واقترح خطوات','أي المشاريع أو المهام متأخرة وشنو أسوي؟','اقترح خطة للشهر الجاي','شنو الوثائق والعقود التي تحتاج متابعة؟'];
function dataText(){
  const t=totals(),ms=monthSeries(6),td=todayStr(),st=S.settings;
  const d={الشركة:st.name,المجال:st.field,العملة:cur(),اليوم:td,الرصيد_النقدي:t.cash,رأس_المال:st.capital,الاشهر:ms.map(m=>({شهر:m.label,ايراد:m.inn,مصروف:m.out})),رواتب_شهرية:payroll(),
    الموظفون:S.staff.map(s=>({اسم:s.n,مسمى:s.r,قسم:s.d,راتب:s.s,اداء:s.p})),
    المشاريع:S.projects.map(p=>({اسم:p.n,زبون:p.cl,ميزانية:p.b,انجاز:p.p,تسليم:p.due})),
    الزبائن:S.clients.map(c=>({اسم:c.n,مرحلة:STAGES[c.stage],قيمة:c.value})),
    فواتير_غير_مدفوعة:S.invoices.filter(i=>i.status==='unpaid').map(i=>({رقم:i.no,زبون:i.client,مبلغ:i.amt,استحقاق:i.due,متاخرة:i.due<td})),
    مهام_مفتوحة:openTasks().map(x=>({مهمة:x.t,مسؤول:x.who,اولوية:x.pri,موعد:x.due,حالة:x.st})),
    طلبات_معلقة:S.approvals.filter(a=>a.st==='pending').map(a=>({نوع:a.t,من:a.w,مبلغ:a.a,تفاصيل:a.d}))};
  MODS.forEach(m=>{try{if(m.aiData)Object.assign(d,m.aiData())}catch(e){}});
  return JSON.stringify(d).slice(0,70000);
}
APP.aiRules=()=>'انت مستشار تنفيذي وسكرتير ذكي لمدير الشركة. جاوب بالعربية بلهجة مهنية بسيطة وبشكل مختصر وعملي (نقاط قصيرة وأرقام). اعتمد فقط على بيانات الشركة التالية ولا تخترع أرقام، وإذا المعلومة ناقصة قلها بوضوح. هذي بيانات الشركة الحالية بصيغة JSON:\n'+dataText();
function addMsg(cls,text){const m=document.createElement('div');m.className='msg '+cls;m.textContent=text;$('#chat').append(m);$('#chat').scrollTop=1e9;return m}
function renderAI(){
  const ok=AI.available();
  $('#aiForm').hidden=!ok;$('#aiChips').hidden=!ok;
  $('#aiOff').hidden=ok;
  if(ok)$('#aiChips').innerHTML=QUICK.map(q=>`<button class="btn sm" type="button" data-q="${esc(q)}">${esc(q)}</button>`).join('');
  if(S.settings)renderOffice();
}
APP.renderAI=renderAI;
async function ask(q){
  if(!AI.available()||!S.settings||!q.trim())return;
  $('#aiWarn').hidden=true;addMsg('u',q);turns.push({role:'user',content:q});
  const out=addMsg('a','جاري التفكير…');ctl=new AbortController();
  $('#aiSend').disabled=true;$('#aiStop').hidden=false;
  try{
    const {text}=await AI.ask({system:APP.aiRules(),turns:turns.slice(-8),signal:ctl.signal,onText:({text})=>{out.textContent=text;$('#chat').scrollTop=1e9}});
    turns.push({role:'assistant',content:text});
  }catch(e){
    turns.pop();
    if(e&&e.code==='cancelled'){out.textContent='تم الإيقاف.'}
    else{out.remove();$('#aiWarn').hidden=false;$('#aiWarn').textContent=AI.errText(e)}
  }finally{$('#aiSend').disabled=false;$('#aiStop').hidden=true;ctl=null}
}
$('#aiForm').addEventListener('submit',e=>{e.preventDefault();const q=$('#aiQ').value;$('#aiQ').value='';ask(q)});
$('#aiStop').addEventListener('click',()=>{if(ctl)ctl.abort()});
$('#aiChips').addEventListener('click',e=>{const b=e.target.closest('[data-q]');if(b)ask(b.dataset.q)});

/* ---------- boot ---------- */
APP.boot=function(){
  lsLoad();setStatus('sync');
  try{const t=localStorage.getItem('co_theme');if(t)document.documentElement.dataset.theme=t}catch(e){}
  route();render();renderAI();connect();
};
})();
