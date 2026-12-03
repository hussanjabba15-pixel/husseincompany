/* وحدة الأصول والمخزون: أجهزة وعهد، مواد بحدود دنيا وحركات */
(function(){
'use strict';
const {S,$,esc,showD,todayStr,uid,save,logit,toast,money,sum,addLedger}=APP;
const render=()=>APP.render();
const ICON='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 8l9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5M12 13v8"/></svg>';
const HTML=`<section class="view" id="v-assets"><div class="tiles" id="asTiles"></div><div class="grid">
 <div class="panel c6"><h2>الأصول والعهد</h2>
  <form class="inline" id="asForm"><label>الأصل<input id="asN" required maxlength="50"></label><label>القيمة<input id="asV" type="number" min="0" required></label><label>العهدة عند<select id="asW"></select></label><label>تاريخ الشراء<input id="asD" type="date"></label><button class="btn primary">إضافة</button></form>
  <div class="tablewrap"><table><thead><tr><th>الأصل</th><th>القيمة الحالية</th><th>العهدة</th><th></th></tr></thead><tbody id="asBody"></tbody></table></div><p class="muted">القيمة الحالية بإهلاك 20% سنوياً (خط مستقيم) كتقدير.</p></div>
 <div class="panel c6"><h2>المخزون</h2>
  <form class="inline" id="stForm"><label>المادة<input id="stN" required maxlength="50"></label><label>الوحدة<input id="stU" value="قطعة" maxlength="12"></label><label>الكمية<input id="stQ" type="number" min="0" required></label><label>الحد الأدنى<input id="stM" type="number" min="0" value="5"></label><label>سعر الوحدة<input id="stP" type="number" min="0" value="0"></label><button class="btn primary">إضافة</button></form>
  <div class="tablewrap"><table><thead><tr><th>المادة</th><th>الكمية</th><th>الحد الأدنى</th><th>حركة</th></tr></thead><tbody id="stBody"></tbody></table></div></div></div></section>`;
const val=a=>{const y=(Date.now()-new Date((a.date||todayStr())+'T12:00:00'))/(365.25*864e5);return Math.max(0,Math.round(a.v*(1-0.2*y)))};
function renderS(){
  if(!S.settings)return;
  $('#asW').innerHTML='<option value="">— المخزن —</option>'+S.staff.map(s=>`<option>${esc(s.n)}</option>`).join('');
  if(!$('#asD').value)$('#asD').value=todayStr();
  const low=S.stock.filter(x=>x.q<=x.min);
  $('#asTiles').innerHTML=`<div class="tile"><span>عدد الأصول</span><strong>${S.assets.length}</strong></div><div class="tile green"><span>القيمة الحالية</span><strong>${esc(money(sum(S.assets,val)))}</strong></div><div class="tile gold"><span>قيمة المخزون</span><strong>${esc(money(sum(S.stock,x=>x.q*x.p)))}</strong></div><div class="tile red"><span>مواد تحت الحد الأدنى</span><strong>${low.length}</strong></div>`;
  $('#asBody').innerHTML=S.assets.map(a=>`<tr><td><b>${esc(a.n)}</b><div class="muted">${showD(a.date)}</div></td><td>${esc(money(val(a)))}</td><td>${esc(a.who||'المخزن')}</td><td><button class="btn bad sm" data-as="del" data-id="${esc(a.id)}">حذف</button></td></tr>`).join('')||'<tr><td colspan="4" class="empty">لا أصول</td></tr>';
  $('#stBody').innerHTML=S.stock.map(x=>`<tr><td><b>${esc(x.n)}</b><div class="muted">${esc(x.u)} · ${esc(money(x.p))}</div></td><td><span class="pill ${x.q<=x.min?'bad':'good'}">${x.q}</span></td><td>${x.min}</td><td><button class="btn sm" data-st="in" data-id="${esc(x.id)}">+ وارد</button> <button class="btn sm" data-st="out" data-id="${esc(x.id)}">- صادر</button> <button class="btn bad sm" data-st="del" data-id="${esc(x.id)}">حذف</button></td></tr>`).join('')||'<tr><td colspan="4" class="empty">لا مواد</td></tr>';
}
function init(){
  $('#asForm').addEventListener('submit',e=>{e.preventDefault();S.assets.unshift({id:uid(),n:$('#asN').value.trim(),v:+$('#asV').value,who:$('#asW').value,date:$('#asD').value});save('assets');logit('سجلت أصلاً: '+$('#asN').value.trim());e.target.reset();render()});
  $('#stForm').addEventListener('submit',e=>{e.preventDefault();S.stock.unshift({id:uid(),n:$('#stN').value.trim(),u:$('#stU').value.trim(),q:+$('#stQ').value,min:+$('#stM').value||0,p:+$('#stP').value||0});save('stock');logit('أضفت مادة للمخزون: '+$('#stN').value.trim());e.target.reset();render()});
  $('#v-assets').addEventListener('click',e=>{
    const a=e.target.closest('[data-as]');if(a){S.assets=S.assets.filter(x=>x.id!==a.dataset.id);save('assets');render();return}
    const b=e.target.closest('[data-st]');if(!b)return;const x=S.stock.find(z=>z.id===b.dataset.id);if(!x)return;
    if(b.dataset.st==='del'){S.stock=S.stock.filter(z=>z!==x);save('stock');render();return}
    APP.modal({title:(b.dataset.st==='in'?'وارد: ':'صادر: ')+x.n,html:`<form id="mvF" class="inline"><label>الكمية<input id="mvQ" type="number" min="1" required></label>${b.dataset.st==='in'?'<label class="chk"><input type="checkbox" id="mvL"> سجّل كمصروف شراء في المالية</label>':''}<button class="btn primary">تأكيد</button></form>`,
     onMount:m=>m.querySelector('#mvF').onsubmit=ev=>{ev.preventDefault();const q=+m.querySelector('#mvQ').value;
       if(b.dataset.st==='out'&&q>x.q){toast('الكمية أكبر من المتوفر ('+x.q+')');return}
       x.q+=b.dataset.st==='in'?q:-q;save('stock');
       if(b.dataset.st==='in'&&m.querySelector('#mvL')&&m.querySelector('#mvL').checked&&x.p)addLedger('out','معدات',q*x.p,'شراء '+q+' '+x.u+' '+x.n,'stock:'+x.id);
       logit((b.dataset.st==='in'?'استلمت ':'صرفت ')+q+' '+x.u+' من '+x.n);APP.closeModal();render()}});
  });
}
APP.register({id:'assets',title:'الأصول والمخزون',keys:['assets','stock'],html:HTML,nav:{icon:ICON,after:'contracts'},init,render:renderS,
  seed(){const t=todayStr();S.assets=[{id:uid(),n:'جهاز مسح ليزري',v:6500,who:'مصطفى كاظم',date:APP.addDays(t,-200)},{id:uid(),n:'حاسبات مكتبية (5)',v:4000,who:'',date:APP.addDays(t,-400)}];S.stock=[{id:uid(),n:'خوذ سلامة',u:'قطعة',q:12,min:10,p:8},{id:uid(),n:'أسمنت',u:'كيس',q:3,min:20,p:5}]},
  alerts(){return S.stock.filter(x=>x.q<=x.min).map(x=>['info','مخزون منخفض: '+x.n+' ('+x.q+' '+x.u+')','assets'])},
  search(q,m){return [...S.assets.filter(a=>m(a.n)||m(a.who)).map(a=>({t:'أصل',s:a.n,h:'assets'})),...S.stock.filter(x=>m(x.n)).map(x=>({t:'مخزون',s:x.n+' ('+x.q+')',h:'assets'}))]},
  aiData(){return {الاصول:S.assets.map(a=>({اسم:a.n,قيمة:a.v,عهدة:a.who})),المخزون:S.stock.map(x=>({مادة:x.n,كمية:x.q,حد_ادنى:x.min}))}}
});
})();
