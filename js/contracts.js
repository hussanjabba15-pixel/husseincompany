/* وحدة العقود والالتزامات: عقود الزبائن والموردين، دفعات، تنبيهات التجديد */
(function(){
'use strict';
const {S,$,esc,showD,todayStr,addDays,daysBetween,uid,save,logit,toast,money,sum,addLedger}=APP;
const render=()=>APP.render();
const ST={active:'ساري',draft:'مسودة',ended:'منتهي',cancel:'ملغي'};
const ICON='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 3h10l4 4v14H5zM9 12h6M9 16h6M9 8h3"/></svg>';
const left=c=>c.end?daysBetween(todayStr(),c.end):null;
const paid=c=>sum((c.pays||[]).filter(p=>p.paid),p=>p.amt);
const HTML=`<section class="view" id="v-contracts">
 <div class="tiles" id="ctTiles"></div>
 <form class="inline panel" id="ctForm">
  <label>عنوان العقد<input id="ctT" required maxlength="80"></label>
  <label>النوع<select id="ctK"><option value="client">عقد زبون (إيراد)</option><option value="vendor">عقد مورد/مقاول (التزام)</option></select></label>
  <label>الطرف الآخر<input id="ctP" required maxlength="60"></label>
  <label>القيمة<input id="ctV" type="number" min="0" step="1" required></label>
  <label>من<input id="ctS" type="date" required></label>
  <label>إلى<input id="ctE" type="date" required></label>
  <button class="btn primary" type="submit">إضافة عقد</button>
 </form>
 <div class="cards" id="ctList"></div></section>`;
function renderC(){
  if(!S.settings)return;
  const act=S.contracts.filter(c=>c.st==='active'),cl=act.filter(c=>c.kind==='client'),vd=act.filter(c=>c.kind==='vendor');
  const due=S.contracts.flatMap(c=>c.st==='active'?(c.pays||[]).filter(p=>!p.paid&&p.due&&p.due<=addDays(todayStr(),14)):[]);
  $('#ctTiles').innerHTML=`<div class="tile green"><span>عقود زبائن سارية</span><strong>${cl.length}</strong><em>${esc(money(sum(cl,c=>c.val)))}</em></div><div class="tile gold"><span>التزامات موردين</span><strong>${vd.length}</strong><em>${esc(money(sum(vd,c=>c.val)))}</em></div><div class="tile red"><span>دفعات خلال 14 يوم</span><strong>${due.length}</strong></div><div class="tile red"><span>تنتهي خلال 30 يوم</span><strong>${act.filter(c=>left(c)!==null&&left(c)<=30&&left(c)>=0).length}</strong></div>`;
  $('#ctList').innerHTML=S.contracts.map(c=>{
    const l=left(c),pc=(c.pays||[]).length;
    return `<div class="card"><div class="row"><h3>${esc(c.t)}</h3><span class="pill ${c.st==='active'?'good':''}">${ST[c.st]}</span></div>
    <div class="muted">${c.kind==='client'?'زبون':'مورد'}: ${esc(c.party)} · القيمة ${esc(money(c.val))}<br>${showD(c.start)} ← ${showD(c.end)}${c.st==='active'&&l!==null?(l<0?' <b style="color:var(--bad)">(انتهت منذ '+(-l)+' يوم)</b>':' (باقي '+l+' يوم)'):''}</div>
    <div class="muted">الدفعات: ${(c.pays||[]).filter(p=>p.paid).length}/${pc} · المسدد ${esc(money(paid(c)))} من ${esc(money(c.val))}</div>
    <div class="bar"><i style="width:${c.val?Math.min(100,paid(c)/c.val*100):0}%"></i></div>
    ${(c.pays||[]).map((p,i)=>`<div class="row"><span>${esc(p.name)} - ${esc(money(p.amt))} <span class="muted">${showD(p.due)}</span></span>${p.paid?'<span class="pill good">مسددة</span>':`<button class="btn good sm" data-ct="pay" data-id="${esc(c.id)}" data-i="${i}">تسجيل ${c.kind==='client'?'قبض':'دفع'}</button>`}</div>`).join('')}
    <div class="row" style="justify-content:flex-start;gap:6px"><button class="btn sm" data-ct="addpay" data-id="${esc(c.id)}">+ دفعة</button>${c.st==='active'?`<button class="btn sm" data-ct="renew" data-id="${esc(c.id)}">تجديد 12 شهر</button><button class="btn sm" data-ct="end" data-id="${esc(c.id)}">إنهاء</button>`:''}<button class="btn bad sm" data-ct="del" data-id="${esc(c.id)}">حذف</button></div></div>`}).join('')||'<div class="empty panel" style="grid-column:1/-1">لا عقود بعد.</div>';
}
function init(){
  $('#ctForm').addEventListener('submit',e=>{e.preventDefault();
    S.contracts.unshift({id:uid(),t:$('#ctT').value.trim(),kind:$('#ctK').value,party:$('#ctP').value.trim(),val:+$('#ctV').value||0,start:$('#ctS').value,end:$('#ctE').value,st:'active',pays:[]});
    save('contracts');logit('أضفت عقداً: '+$('#ctT').value.trim());e.target.reset();render()});
  $('#v-contracts').addEventListener('click',async e=>{
    const b=e.target.closest('[data-ct]');if(!b)return;const c=S.contracts.find(x=>x.id===b.dataset.id);if(!c)return;const a=b.dataset.ct;
    if(a==='pay'){const p=c.pays[+b.dataset.i];if(!p||p.paid)return;p.paid=true;p.at=todayStr();
      addLedger(c.kind==='client'?'in':'out',c.kind==='client'?'عقود':'مقاولون وموردون',p.amt,(c.kind==='client'?'قبض ':'دفع ')+p.name+' - '+c.t,'ct:'+c.id);
      save('contracts');logit('تسجيل دفعة عقد: '+c.t+' ('+p.name+')');toast('تم التسجيل في المالية')}
    else if(a==='addpay'){
      APP.modal({title:'دفعة جديدة',html:`<form id="cpF" class="inline"><label>الاسم<input id="cpN" required value="دفعة"></label><label>المبلغ<input id="cpA" type="number" min="1" required></label><label>الاستحقاق<input id="cpD" type="date" required value="${addDays(todayStr(),30)}"></label><button class="btn primary">إضافة</button></form>`,
       onMount:m=>m.querySelector('#cpF').onsubmit=ev=>{ev.preventDefault();c.pays=(c.pays||[]).concat({name:m.querySelector('#cpN').value,amt:+m.querySelector('#cpA').value,due:m.querySelector('#cpD').value,paid:false});save('contracts');APP.closeModal();render()}});return}
    else if(a==='renew'){const d=new Date((c.end||todayStr())+'T12:00:00');d.setFullYear(d.getFullYear()+1);c.end=APP.fmtD(d);save('contracts');logit('جددت عقد '+c.t)}
    else if(a==='end'){c.st='ended';save('contracts');logit('أنهيت عقد '+c.t)}
    else if(a==='del'){if(!await APP.confirm('حذف العقد «'+c.t+'»؟','حذف'))return;S.contracts=S.contracts.filter(x=>x!==c);save('contracts')}
    render();
  });
}
APP.register({id:'contracts',title:'العقود',keys:['contracts'],html:HTML,nav:{icon:ICON,after:'clients'},init,render:renderC,
  seed(){const t=todayStr();S.contracts=[{id:uid(),t:'عقد تنفيذ برج بغداد',kind:'client',party:'أمانة بغداد',val:480000,start:addDays(t,-90),end:addDays(t,200),st:'active',pays:[{name:'دفعة مقدمة',amt:60000,due:addDays(t,-80),paid:true,at:addDays(t,-80)},{name:'مرحلة الأساسات',amt:38000,due:addDays(t,6),paid:false}]},{id:uid(),t:'توريد حديد التسليح',kind:'vendor',party:'شركة الفرات للحديد',val:90000,start:addDays(t,-30),end:addDays(t,25),st:'active',pays:[{name:'دفعة أولى',amt:30000,due:addDays(t,10),paid:false}]}]},
  alerts(){const a=[],t=todayStr();S.contracts.filter(c=>c.st==='active').forEach(c=>{const l=left(c);if(l!==null&&l<0)a.push(['bad','عقد منتهي ولم يُجدد: '+c.t,'contracts']);else if(l!==null&&l<=30)a.push(['info','عقد ينتهي خلال '+l+' يوم: '+c.t,'contracts']);(c.pays||[]).filter(p=>!p.paid&&p.due&&p.due<t).forEach(p=>a.push(['bad','دفعة متأخرة: '+p.name+' - '+c.t,'contracts']))});return a},
  search(q,m){return S.contracts.filter(c=>m(c.t)||m(c.party)).map(c=>({t:'عقد',s:c.t+' - '+c.party,h:'contracts'}))},
  aiData(){return {العقود:S.contracts.map(c=>({عنوان:c.t,نوع:c.kind,طرف:c.party,قيمة:c.val,انتهاء:c.end,حالة:c.st,مسدد:paid(c)}))}}
});
})();
