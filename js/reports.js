/* وحدة التقارير: تقرير شهري تنفيذي PDF، أعمار الديون، الأرباح والخسائر */
(function(){
'use strict';
const {S,$,esc,showD,todayStr,daysBetween,money,sum,totals,monthSeries,payroll,exportFile,csv,toast}=APP;
const ICON='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>';
const HTML=`<section class="view" id="v-reports"><div class="grid">
 <div class="panel c6"><h2>أرباح وخسائر آخر 6 أشهر</h2><div class="tablewrap"><table><thead><tr><th>الشهر</th><th>الإيراد</th><th>المصروف</th><th>الصافي</th></tr></thead><tbody id="rpPL"></tbody></table></div></div>
 <div class="panel c6"><h2>أعمار الديون (الفواتير غير المسددة)</h2><div id="rpAge"></div></div>
 <div class="panel c12"><h2>تقارير جاهزة</h2><div class="row" style="justify-content:flex-start;gap:8px">
  <button class="btn primary" id="rpExec" type="button">التقرير التنفيذي PDF (بختم وهامش إلكتروني)</button>
  <button class="btn" id="rpAll" type="button">تصدير كل الحركات المالية CSV</button></div>
  <p class="muted">التقرير التنفيذي يلخص الوضع المالي والمشاريع والفواتير المتأخرة والموظفين ويصدر بنفس ترويسة الشركة.</p></div></div></section>`;
function aging(){
  const b={'غير مستحقة':0,'1-30 يوم':0,'31-60 يوم':0,'أكثر من 60':0},t=todayStr();
  S.invoices.filter(i=>i.status==='unpaid').forEach(i=>{const d=daysBetween(i.due,t);const k=d<=0?'غير مستحقة':d<=30?'1-30 يوم':d<=60?'31-60 يوم':'أكثر من 60';b[k]+=i.amt});
  return Object.entries(b);
}
function renderR(){
  if(!S.settings)return;
  $('#rpPL').innerHTML=monthSeries(6).slice().reverse().map(m=>`<tr><td>${esc(m.label)}</td><td>${esc(money(m.inn))}</td><td>${esc(money(m.out))}</td><td style="color:var(${m.inn-m.out>=0?'--good':'--bad'});font-weight:600">${esc(money(m.inn-m.out))}</td></tr>`).join('');
  APP.hbars($('#rpAge'),aging().filter(x=>x[1]>0),money);
}
function exec(){
  const t=totals(),ms=monthSeries(2),cm=ms[1],td=todayStr(),act=S.projects.filter(p=>p.p<100),ov=S.invoices.filter(APP.isOverdue);
  const L=[ 'تقرير تنفيذي بتاريخ '+showD(td)+' لشركة '+S.settings.name+'.',
   '## الوضع المالي','• الرصيد النقدي: '+money(t.cash),'• إيراد الشهر الحالي: '+money(cm.inn)+' ومصروفه: '+money(cm.out)+' والصافي: '+money(cm.inn-cm.out),'• الرواتب الشهرية: '+money(payroll()),
   '## الفواتير','• غير المسددة: '+money(sum(S.invoices.filter(i=>i.status==='unpaid'),i=>i.amt)),'• المتأخرة: '+ov.length+' فاتورة بقيمة '+money(sum(ov,i=>i.amt)),
   '## المشاريع',...(act.length?act.map(p=>'• '+p.n+': إنجاز '+p.p+'% وتسليم '+showD(p.due)):['• لا مشاريع جارية']),
   '## الموارد البشرية','• عدد الموظفين: '+S.staff.length,'• طلبات بانتظار الموافقة: '+S.approvals.filter(a=>a.st==='pending').length];
  if(S.contracts)L.push('## العقود','• عقود سارية: '+S.contracts.filter(c=>c.st==='active').length);
  APP.reportPdf({title:'تقرير تنفيذي',subj:'التقرير التنفيذي',to:'مجلس الإدارة / المدير العام',body:L,file:'executive-report'});
}
function init(){
  $('#rpExec').onclick=()=>{toast('جاري تجهيز التقرير…');exec()};
  $('#rpAll').onclick=()=>exportFile('ledger-all.csv',csv(['التاريخ','النوع','البند','المبلغ','ملاحظة'],S.ledger.map(x=>[x.date,x.type==='in'?'إيراد':'مصروف',x.cat,x.amt,x.note])));
}
APP.register({id:'reports',title:'التقارير',html:HTML,nav:{icon:ICON,after:'finance'},init,render:renderR});
})();
