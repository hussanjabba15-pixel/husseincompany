/* وحدة الأرشيف المتكامل: وثائق، ملفات، إصدارات، وسوم، تواريخ انتهاء، ربط بالكيانات */
(function(){
'use strict';
const {S,$,$$,esc,showD,showT,todayStr,addDays,daysBetween,uid,save,logit,toast,csv,exportFile,sum}=APP;
const render=()=>APP.render();
const CATS=['عقود','مراسلات','فواتير وإيصالات','مستندات موظفين','تراخيص وشهادات','مخططات وتقارير فنية','محاضر','قانونية','أخرى'];
const CONF={0:'عادي',1:'سري',2:'سري جداً'};
const Q={q:'',cat:'',tag:'',st:'',sort:'new'};
const ICON='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 7h18v4H3zM5 11v9h14v-9M10 15h4"/></svg>';
const fmtSize=n=>n>=1048576?(n/1048576).toFixed(1)+' MB':n>=1024?Math.round(n/1024)+' KB':n+' B';
const expState=d=>{if(!d.expiry)return '';const n=daysBetween(todayStr(),d.expiry);return n<0?'expired':n<=30?'soon':'ok'};
const fidOf=(d,i)=>d.id+'_'+i;

const HTML=`<section class="view" id="v-archive">
  <div class="tiles" id="arTiles"></div>
  <div class="panel">
    <div class="row" style="margin-bottom:10px"><h2 style="margin:0">الأرشيف</h2>
      <span class="row" style="gap:6px"><button class="btn primary" id="arNew" type="button">+ وثيقة جديدة</button><button class="btn sm" id="arCsv" type="button">تصدير الفهرس CSV</button></span></div>
    <div class="inline" style="margin-bottom:6px">
      <label>بحث<input id="arQ" placeholder="عنوان، رقم، وسم، ملاحظة…"></label>
      <label>التصنيف<select id="arCat"></select></label>
      <label>الوسم<select id="arTag"></select></label>
      <label>الحالة<select id="arSt"><option value="">الكل</option><option value="soon">تنتهي قريباً (30 يوم)</option><option value="expired">منتهية الصلاحية</option><option value="conf">سرية</option><option value="nofile">بدون ملف</option></select></label>
      <label>الترتيب<select id="arSort"><option value="new">الأحدث</option><option value="old">الأقدم</option><option value="exp">الأقرب انتهاءً</option><option value="title">العنوان</option></select></label>
    </div>
    <div class="muted" id="arCount"></div>
    <div class="cards" id="arList" style="margin-top:10px"></div>
  </div>
  <div class="panel" style="margin-top:16px"><h2>الكتب الصادرة (من وحدة الكتب الرسمية)</h2><div class="tablewrap"><table><thead><tr><th>الرقم</th><th>النوع</th><th>الموضوع</th><th>التاريخ</th><th>رمز التحقق</th></tr></thead><tbody id="arLetters"></tbody></table></div></div>
</section>`;

function filtered(){
  let r=S.archive.slice();const q=Q.q.trim().toLowerCase();
  if(q)r=r.filter(d=>[d.title,d.ref,d.notes,d.cat,(d.tags||[]).join(' '),d.link].join(' ').toLowerCase().includes(q));
  if(Q.cat)r=r.filter(d=>d.cat===Q.cat);
  if(Q.tag)r=r.filter(d=>(d.tags||[]).includes(Q.tag));
  if(Q.st==='soon')r=r.filter(d=>expState(d)==='soon');
  else if(Q.st==='expired')r=r.filter(d=>expState(d)==='expired');
  else if(Q.st==='conf')r=r.filter(d=>d.conf>0);
  else if(Q.st==='nofile')r=r.filter(d=>!(d.files&&d.files.length));
  const so={new:(a,b)=>String(b.created).localeCompare(a.created),old:(a,b)=>String(a.created).localeCompare(b.created),exp:(a,b)=>(a.expiry||'9999').localeCompare(b.expiry||'9999'),title:(a,b)=>String(a.title).localeCompare(b.title,'ar')};
  return r.sort(so[Q.sort]);
}
function renderArchive(){
  if(!S.settings)return;
  const all=S.archive,sizeAll=sum(all,d=>sum(d.files||[],f=>f.size));
  const soon=all.filter(d=>expState(d)==='soon').length,exp=all.filter(d=>expState(d)==='expired').length;
  $('#arTiles').innerHTML=`<div class="tile"><span>عدد الوثائق</span><strong>${all.length}</strong><em>${all.reduce((n,d)=>n+(d.files||[]).length,0)} ملف</em></div><div class="tile gold"><span>حجم الملفات</span><strong>${esc(fmtSize(sizeAll))}</strong></div><div class="tile red"><span>تنتهي خلال 30 يوم</span><strong>${soon}</strong></div><div class="tile red"><span>منتهية الصلاحية</span><strong>${exp}</strong></div><div class="tile green"><span>كتب صادرة</span><strong>${S.letters.length}</strong></div>`;
  const keep=(sel,html)=>{const v=sel.value;sel.innerHTML=html;if([...sel.options].some(o=>o.value===v))sel.value=v};
  const cats=[...new Set([...CATS,...all.map(d=>d.cat)])],tags=[...new Set(all.flatMap(d=>d.tags||[]))].sort();
  keep($('#arCat'),'<option value="">الكل</option>'+cats.map(c=>`<option>${esc(c)}</option>`).join(''));
  keep($('#arTag'),'<option value="">الكل</option>'+tags.map(c=>`<option>${esc(c)}</option>`).join(''));
  const r=filtered();$('#arCount').textContent=r.length+' من '+all.length+' وثيقة';
  $('#arList').innerHTML=r.map(d=>{
    const es=expState(d),files=d.files||[];
    return `<div class="card"><div class="row"><h3>${esc(d.title)}</h3>${d.conf?`<span class="pill bad">${CONF[d.conf]}</span>`:''}</div>
    <div class="row"><span class="pill info">${esc(d.cat)}</span>${es==='expired'?'<span class="pill bad">منتهية '+showD(d.expiry)+'</span>':es==='soon'?'<span class="pill">تنتهي '+showD(d.expiry)+'</span>':d.expiry?'<span class="muted">تنتهي '+showD(d.expiry)+'</span>':''}</div>
    <div class="muted">${d.ref?'المرجع: '+esc(d.ref)+' · ':''}التاريخ: ${showD(d.date)}${d.link?'<br>مرتبط بـ: '+esc(d.link):''}</div>
    ${(d.tags||[]).length?`<div>${d.tags.map(t=>`<span class="pill">${esc(t)}</span>`).join(' ')}</div>`:''}
    ${d.notes?`<div class="muted">${esc(d.notes.slice(0,140))}</div>`:''}
    <div class="muted">${files.length?files.length+' ملف/إصدار · آخر ملف: '+esc(files[files.length-1].name):'بدون ملف'}</div>
    <div class="row" style="justify-content:flex-start;gap:6px"><button class="btn sm" data-ar="open" data-id="${esc(d.id)}">فتح</button><button class="btn sm" data-ar="edit" data-id="${esc(d.id)}">تعديل</button><button class="btn bad sm" data-ar="del" data-id="${esc(d.id)}">حذف</button></div></div>`}).join('')||'<div class="empty panel" style="grid-column:1/-1">لا وثائق مطابقة. أضف أول وثيقة بزر «وثيقة جديدة».</div>';
  $('#arLetters').innerHTML=S.letters.map(l=>`<tr><td><b>${esc(l.no)}</b></td><td>${esc(l.tpl)}</td><td>${esc(l.subj||'')}</td><td>${showD(l.date)}</td><td class="muted">${esc(l.code||'')}</td></tr>`).join('')||'<tr><td colspan="5" class="empty">لا كتب صادرة</td></tr>';
}
function links(){
  return [...S.projects.map(p=>'مشروع: '+p.n),...S.clients.map(c=>'زبون: '+c.n),...S.staff.map(s=>'موظف: '+s.n),...S.invoices.map(i=>'فاتورة: '+i.no)];
}
function form(d){
  const isNew=!d;d=d||{title:'',cat:CATS[0],tags:[],date:todayStr(),expiry:'',ref:'',notes:'',link:'',conf:0,files:[]};
  APP.modal({title:isNew?'وثيقة جديدة':'تعديل الوثيقة',wide:true,html:`<form id="arF" class="inline" style="grid-template-columns:1fr 1fr">
    <label style="grid-column:1/-1">العنوان<input id="afT" required maxlength="100" value="${esc(d.title)}"></label>
    <label>التصنيف<input id="afC" list="afCl" maxlength="30" value="${esc(d.cat)}"><datalist id="afCl">${CATS.map(c=>`<option>${esc(c)}</option>`).join('')}</datalist></label>
    <label>رقم المرجع<input id="afR" maxlength="40" value="${esc(d.ref)}"></label>
    <label>تاريخ الوثيقة<input id="afD" type="date" value="${esc(d.date)}"></label>
    <label>تاريخ الانتهاء (اختياري)<input id="afE" type="date" value="${esc(d.expiry)}"></label>
    <label>مرتبطة بـ<input id="afL" list="afLl" maxlength="60" value="${esc(d.link)}" placeholder="مشروع / زبون / موظف"><datalist id="afLl">${links().map(c=>`<option value="${esc(c)}">`).join('')}</datalist></label>
    <label>السرية<select id="afS">${Object.keys(CONF).map(k=>`<option value="${k}" ${+k===d.conf?'selected':''}>${CONF[k]}</option>`).join('')}</select></label>
    <label style="grid-column:1/-1">وسوم (مفصولة بفاصلة)<input id="afTg" value="${esc((d.tags||[]).join('، '))}"></label>
    <label style="grid-column:1/-1">ملاحظات<textarea id="afN" rows="3" maxlength="800">${esc(d.notes)}</textarea></label>
    <label style="grid-column:1/-1">إرفاق ملف جديد (يُحفظ كإصدار جديد) — الحد: ${esc(APP.files.max()>1048576?Math.round(APP.files.max()/1048576)+' MB':Math.round(APP.files.max()/1024)+' KB')}${APP.backend==='firebase'&&!(APP.fb&&APP.fb.hasStorage)?' (فعّل Storage لرفع ملفات أكبر)':''}<input id="afF" type="file"></label>
    <div style="grid-column:1/-1" class="muted" id="afMsg"></div>
    <div class="row" style="grid-column:1/-1;justify-content:flex-start"><button class="btn primary" type="submit" id="afOk">حفظ</button><button class="btn" type="button" id="afNo">إلغاء</button></div></form>`,
  onMount(b){
    b.querySelector('#afNo').onclick=APP.closeModal;
    b.querySelector('#arF').onsubmit=async e=>{
      e.preventDefault();const ok=b.querySelector('#afOk'),msg=b.querySelector('#afMsg');ok.disabled=true;
      const rec=isNew?{id:uid(),created:new Date().toISOString(),files:[]}:d;
      rec.title=b.querySelector('#afT').value.trim();rec.cat=b.querySelector('#afC').value.trim()||'أخرى';rec.ref=b.querySelector('#afR').value.trim();
      rec.date=b.querySelector('#afD').value;rec.expiry=b.querySelector('#afE').value;rec.link=b.querySelector('#afL').value.trim();rec.conf=+b.querySelector('#afS').value;
      rec.tags=b.querySelector('#afTg').value.split(/[,،]/).map(x=>x.trim()).filter(Boolean);rec.notes=b.querySelector('#afN').value.trim();
      const f=b.querySelector('#afF').files[0];
      if(f){
        try{
          msg.textContent='جاري رفع الملف…';let blob=f;
          if(/^image\//.test(f.type)&&f.size>APP.files.max()*0.6)blob=await APP.compressImage(f,1800,.78);
          const idx=(rec.files||[]).length,fid=fidOf(rec,idx+'_'+Date.now().toString(36));
          const meta=await APP.files.put(fid,blob,f.name);meta.fid=fid;meta.at=new Date().toISOString();meta.v=idx+1;
          rec.files=(rec.files||[]).concat(meta);
        }catch(er){
          ok.disabled=false;
          msg.textContent=er&&er.code==='too_large'?'الملف أكبر من الحد المسموح ('+fmtSize(APP.files.max())+').':'تعذر رفع الملف: '+((er&&(er.code||er.message))||'');return;
        }
      }
      if(isNew)S.archive.unshift(rec);
      save('archive');logit((isNew?'أُرشفت وثيقة: ':'عُدّلت وثيقة: ')+rec.title);APP.closeModal();toast('تم الحفظ');render();
    };
  }});
}
function openDoc(d){
  const files=d.files||[];
  APP.modal({title:d.title,wide:true,html:`<div class="muted">${esc(d.cat)} · ${d.ref?'مرجع '+esc(d.ref)+' · ':''}${showD(d.date)}${d.expiry?' · تنتهي '+showD(d.expiry):''}${d.link?' · '+esc(d.link):''}</div>
    ${d.notes?`<p>${esc(d.notes)}</p>`:''}
    <h3 style="margin:10px 0 6px">الملفات والإصدارات</h3>
    <div class="tablewrap"><table><thead><tr><th>الإصدار</th><th>الاسم</th><th>الحجم</th><th>التاريخ</th><th></th></tr></thead><tbody>${files.slice().reverse().map(f=>`<tr><td>v${f.v||1}</td><td>${esc(f.name)}</td><td>${esc(fmtSize(f.size||0))}</td><td>${f.at?showT(f.at):''}</td><td><button class="btn sm" data-fo="view" data-fid="${esc(f.fid)}">عرض</button> <button class="btn sm" data-fo="dl" data-fid="${esc(f.fid)}">تنزيل</button> <button class="btn bad sm" data-fo="rm" data-fid="${esc(f.fid)}">حذف</button></td></tr>`).join('')||'<tr><td colspan="5" class="empty">لا ملفات. افتح «تعديل» لإرفاق ملف.</td></tr>'}</tbody></table></div><div id="foPrev" style="margin-top:10px"></div>`,
  onMount(b){
    b.onclick=async e=>{
      const x=e.target.closest('[data-fo]');if(!x)return;const f=files.find(z=>z.fid===x.dataset.fid);if(!f)return;
      try{
        if(x.dataset.fo==='rm'){if(!await APP.confirm('حذف هذا الملف نهائياً؟','حذف'))return;await APP.files.del(f,f.fid);d.files=files.filter(z=>z!==f);save('archive');logit('حذفت ملفاً من '+d.title);APP.closeModal();render();return}
        const u=await APP.files.url(f,f.fid);
        if(x.dataset.fo==='dl'){const a=document.createElement('a');a.href=u;a.download=f.name;document.body.append(a);a.click();a.remove()}
        else{
          const p=b.querySelector('#foPrev');
          if(/^image\//.test(f.type))p.innerHTML=`<img src="${u}" alt="" style="max-width:100%;border-radius:8px">`;
          else if(f.type==='application/pdf')p.innerHTML=`<iframe src="${u}" style="width:100%;height:60vh;border:1px solid var(--line);border-radius:8px"></iframe>`;
          else{const a=document.createElement('a');a.href=u;a.download=f.name;document.body.append(a);a.click();a.remove();p.textContent='هذا النوع لا يُعرض داخل الصفحة، تم تنزيله.'}
        }
      }catch(er){toast('تعذر فتح الملف'+(er&&er.code==='missing'?' (غير موجود)':''))}
    };
  }});
}
function init(){
  const v=$('#v-archive');
  $('#arNew').onclick=()=>form();
  $('#arCsv').onclick=()=>exportFile('archive-index.csv',csv(['العنوان','التصنيف','المرجع','التاريخ','الانتهاء','الوسوم','السرية','عدد الملفات'],S.archive.map(d=>[d.title,d.cat,d.ref,d.date,d.expiry,(d.tags||[]).join(' '),CONF[d.conf||0],(d.files||[]).length])));
  const bind=(id,k)=>$(id).addEventListener('input',e=>{Q[k]=e.target.value;renderArchive()});
  bind('#arQ','q');bind('#arCat','cat');bind('#arTag','tag');bind('#arSt','st');bind('#arSort','sort');
  v.addEventListener('click',async e=>{
    const b=e.target.closest('[data-ar]');if(!b)return;const d=S.archive.find(x=>x.id===b.dataset.id);if(!d)return;
    if(b.dataset.ar==='open')openDoc(d);
    else if(b.dataset.ar==='edit')form(d);
    else if(b.dataset.ar==='del'){
      if(!await APP.confirm('حذف الوثيقة «'+d.title+'» مع كل ملفاتها نهائياً؟','حذف'))return;
      for(const f of d.files||[])await APP.files.del(f,f.fid);
      S.archive=S.archive.filter(x=>x!==d);save('archive');logit('حذفت وثيقة من الأرشيف: '+d.title);render();
    }
  });
}
APP.register({id:'archive',title:'الأرشيف',keys:['archive'],html:HTML,nav:{icon:ICON,after:'letters'},init,render:renderArchive,
  seed(){S.archive=[{id:uid(),title:'عقد مشروع برج بغداد السكني',cat:'عقود',ref:'CT-2026-001',date:addDays(todayStr(),-90),expiry:addDays(todayStr(),20),tags:['برج بغداد','أمانة بغداد'],notes:'العقد الأساسي مع أمانة بغداد.',link:'زبون: أمانة بغداد',conf:1,files:[],created:new Date().toISOString()},{id:uid(),title:'رخصة مزاولة المهنة',cat:'تراخيص وشهادات',ref:'LIC-77',date:addDays(todayStr(),-300),expiry:addDays(todayStr(),65),tags:['ترخيص'],notes:'',link:'',conf:0,files:[],created:new Date().toISOString()}]},
  alerts(){const a=[];S.archive.forEach(d=>{const s=expState(d);if(s==='expired')a.push(['bad','وثيقة منتهية: '+d.title,'archive']);else if(s==='soon')a.push(['info','وثيقة تنتهي قريباً: '+d.title+' ('+showD(d.expiry)+')','archive'])});return a},
  search(q,m){return S.archive.filter(d=>m(d.title)||m(d.ref)||m((d.tags||[]).join(' '))).map(d=>({t:'أرشيف',s:d.title,h:'archive',open:()=>openDoc(d)}))},
  aiData(){return {الارشيف:S.archive.map(d=>({عنوان:d.title,تصنيف:d.cat,انتهاء:d.expiry||null}))}}
});
})();
