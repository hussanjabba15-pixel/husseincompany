/* وحدة الحضور والإجازات: تسجيل يومي، ملخص شهري، خصم الغياب عند صرف الرواتب */
(function(){
'use strict';
const {S,$,esc,showD,todayStr,pad,uid,save,logit,toast,money,sum,hooks}=APP;
const render=()=>APP.render();
const ST={p:['حاضر','good'],a:['غائب','bad'],l:['متأخر',''],v:['إجازة','info'],h:['عطلة','info']};
const ICON='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
const HTML=`<section class="view" id="v-attendance">
 <div class="panel"><div class="row"><h2 style="margin:0">الحضور اليومي</h2><span class="row"><label class="chk">التاريخ <input type="date" id="atD"></label><button class="btn sm" id="atAll" type="button">الكل حاضر</button></span></div>
 <div class="tablewrap"><table><thead><tr><th>الموظف</th><th>الحالة</th><th>ملاحظة</th></tr></thead><tbody id="atBody"></tbody></table></div></div>
 <div class="panel" style="margin-top:16px"><h2>ملخص الشهر <input type="month" id="atM" style="font-size:13px"></h2><div class="tablewrap"><table><thead><tr><th>الموظف</th><th>حضور</th><th>تأخير</th><th>غياب</th><th>إجازة</th><th>خصم مقترح</th></tr></thead><tbody id="atSum"></tbody></table></div><p class="muted">خصم الغياب = (الراتب ÷ أيام العمل في الشهر) × أيام الغياب. يُطبّق تلقائياً عند «صرف رواتب هذا الشهر» ويُطلب تأكيدك قبل الصرف.</p></div></section>`;
const rec=(d,id)=>S.attend.find(a=>a.d===d&&a.s===id);
function setSt(d,id,st,note){let r=rec(d,id);if(!r){r={id:uid(),d,s:id,st:'p',n:''};S.attend.push(r)}if(st)r.st=st;if(note!=null)r.n=note;save('attend')}
function stats(id,mk){const rs=S.attend.filter(a=>a.s===id&&String(a.d).slice(0,7)===mk);const c=k=>rs.filter(r=>r.st===k).length;return{p:c('p'),l:c('l'),a:c('a'),v:c('v')}}
const dedFor=(s,mk)=>{const w=(S.settings&&+S.settings.workdays)||26,a=stats(s.id,mk).a;return Math.round(s.s/w*a)};
hooks.deduction=dedFor;
function renderA(){
  if(!S.settings)return;
  const d=$('#atD').value||($('#atD').value=todayStr()),mk=$('#atM').value||($('#atM').value=todayStr().slice(0,7));
  $('#atBody').innerHTML=S.staff.map(s=>{const r=rec(d,s.id),st=r?r.st:'';return `<tr><td><b>${esc(s.n)}</b></td><td>${Object.keys(ST).map(k=>`<button class="btn sm ${st===k?'on':''}" data-at="${k}" data-s="${esc(s.id)}">${ST[k][0]}</button>`).join(' ')}</td><td><input data-atn="${esc(s.id)}" value="${esc(r?r.n:'')}" maxlength="60" style="width:100%"></td></tr>`}).join('')||'<tr><td colspan="3" class="empty">أضف موظفين أولاً</td></tr>';
  $('#atSum').innerHTML=S.staff.map(s=>{const x=stats(s.id,mk),d=dedFor(s,mk);return `<tr><td>${esc(s.n)}</td><td>${x.p}</td><td>${x.l}</td><td>${x.a}</td><td>${x.v}</td><td>${d?'<span style="color:var(--bad)">'+esc(money(d))+'</span>':'—'}</td></tr>`}).join('');
}
function init(){
  const v=$('#v-attendance');
  v.addEventListener('click',e=>{
    const b=e.target.closest('[data-at]');if(b){setSt($('#atD').value,b.dataset.s,b.dataset.at);render();return}
    if(e.target.id==='atAll'){S.staff.forEach(s=>{if(!rec($('#atD').value,s.id))setSt($('#atD').value,s.id,'p')});logit('سجلت حضور '+showD($('#atD').value));render()}
  });
  v.addEventListener('change',e=>{if(e.target.id==='atD'||e.target.id==='atM')renderA();const n=e.target.closest('[data-atn]');if(n){setSt($('#atD').value,n.dataset.atn,null,n.value)}});
}
APP.register({id:'attendance',title:'الحضور',keys:['attend'],html:HTML,nav:{icon:ICON,after:'staff'},init,render:renderA,
  alerts(){const t=todayStr(),a=S.attend.filter(r=>r.d===t&&r.st==='a').length;return a?[['info',a+' موظف غائب اليوم','attendance']]:[]},
  aiData(){const mk=todayStr().slice(0,7);return {حضور_الشهر:S.staff.map(s=>({موظف:s.n,...stats(s.id,mk)}))}}
});
})();
