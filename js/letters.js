/* وحدة الكتب الرسمية: قوالب، ختم وهامش إلكتروني، PDF */
(function(){
'use strict';
const {S,$,$$,esc,showD,todayStr,fmtD,pad,money,uid,save,logit,toast,exportFile}=APP;
const render=()=>APP.render();
  const nz=x=>x||'..........', dd=s=>s?showD(s):'..........', mo=x=>x?money(+x):'..........';
  const FM=f=>f.g==='f', gg=(f,a,b)=>FM(f)?b:a, sir=f=>FM(f)?'السيدة':'السيد', resp=f=>FM(f)?'المحترمة':'المحترم';
  const CO=()=>(S.settings&&S.settings.name)||'الشركة';
  const lns=t=>String(t||'').split('\n').map(x=>x.trim()).filter(Boolean);
  const bl=t=>{const l=lns(t);return l.length>1?l.map(x=>'• '+x):l};
  const toEmp=f=>sir(f)+' '+nz(f.name)+' '+resp(f);
  const F_NAME={k:'name',l:'اسم الموظف'},F_ROLE={k:'role',l:'المسمى الوظيفي'},F_DEPT={k:'dept',l:'القسم'},F_SAL={k:'sal',l:'الراتب الشهري',t:'number'},F_G={k:'g',l:'الجنس',t:'select',o:[['m','ذكر'],['f','أنثى']]};
  const TPL=[
    {id:'appoint',name:'كتاب تعيين',emp:true,fields:[F_NAME,F_ROLE,F_DEPT,F_SAL,{k:'start',l:'تاريخ المباشرة',t:'date',def:'@today'},{k:'prob',l:'فترة التجربة (أشهر)',t:'number',def:3},F_G],
      to:toEmp,subj:f=>'تعيين في وظيفة '+nz(f.role),
      body:f=>['تحية طيبة،',
        'استناداً إلى طلب التوظيف المقدم من قبلكم ونتيجة المقابلة الشخصية التي أُجريت، يسر شركة '+CO()+' أن تبلغكم بقرار تعيينكم في وظيفة ('+nz(f.role)+') ضمن قسم ('+nz(f.dept)+') اعتباراً من تاريخ '+dd(f.start)+'.',
        'وقد تقرر منحكم راتباً شهرياً قدره ('+mo(f.sal)+') على أن تخضعوا لفترة تجربة مدتها ('+nz(f.prob)+') أشهر، يجري خلالها تقييم كفاءتكم وأداؤكم، ويُثبَّت تعيينكم بصورة نهائية عند اجتيازها بنجاح.',
        'ويرجى مراجعة قسم الموارد البشرية لاستكمال الوثائق المطلوبة وتوقيع عقد العمل، مع التزامكم بأنظمة الشركة وتعليماتها النافذة.',
        'نتمنى لكم التوفيق في عملكم الجديد.']},
    {id:'terminate',name:'كتاب إنهاء خدمة (فصل)',emp:true,fields:[F_NAME,F_ROLE,{k:'end',l:'تاريخ انتهاء الخدمة',t:'date',def:'@today'},{k:'reason',l:'سبب الإنهاء',t:'select',o:['انتهاء مدة العقد','تقليص الكادر الوظيفي','عدم اجتياز فترة التجربة','مخالفة أنظمة وتعليمات الشركة','بناءً على رغبة الطرفين']},{k:'settle',l:'المستحقات',t:'textarea',def:'وسيجري تسوية مستحقاتكم المالية كاملة وفق الأنظمة النافذة',ph:'تسوية المستحقات'},F_G],
      to:toEmp,subj:()=>'إنهاء خدمات',
      body:f=>['تحية طيبة،',
        'نبلغكم بأنه تقرر إنهاء خدماتكم في وظيفة ('+nz(f.role)+') لدى شركة '+CO()+' اعتباراً من تاريخ '+dd(f.end)+'، وذلك بسبب: '+nz(f.reason)+'.',
        (f.settle||'').replace(/[.،\s]+$/,'')+'.',
        'وعليه يرجى تسليم ما بعهدتكم من أجهزة ومستندات وأدوات تعود للشركة إلى قسم الموارد البشرية قبل تاريخ انتهاء الخدمة، واستكمال إجراءات إخلاء الطرف.',
        'نشكر لكم ما بذلتموه من جهد خلال فترة عملكم، ونتمنى لكم التوفيق.']},
    {id:'salary',name:'تعريف بالراتب',emp:true,fields:[F_NAME,F_ROLE,F_DEPT,F_SAL,{k:'hired',l:'تاريخ التعيين',t:'date'},{k:'purpose',l:'الجهة المقدم إليها',def:'الجهات المعنية'},F_G],
      to:()=>'إلى من يهمه الأمر',subj:()=>'تعريف بالراتب',
      body:f=>['تحية طيبة،',
        'نؤيد نحن شركة '+CO()+' بأن '+sir(f)+' ('+nz(f.name)+') '+gg(f,'يعمل','تعمل')+' لدينا بوظيفة ('+nz(f.role)+') في قسم ('+nz(f.dept)+') منذ تاريخ '+dd(f.hired)+'، وما '+gg(f,'زال','زالت')+' على رأس عمل'+gg(f,'ه','ها')+' حتى تاريخ إصدار هذا الكتاب، و'+gg(f,'يتقاضى','تتقاضى')+' راتباً شهرياً إجمالياً قدره ('+mo(f.sal)+').',
        'وقد أُعطي هذا التعريف بناءً على طلب '+gg(f,'صاحبه','صاحبته')+' لتقديمه إلى ('+nz(f.purpose)+') دون أدنى مسؤولية مالية أو قانونية تترتب على الشركة.']},
    {id:'experience',name:'شهادة خبرة',emp:true,fields:[F_NAME,F_ROLE,{k:'hired',l:'من تاريخ',t:'date'},{k:'end',l:'إلى تاريخ',t:'date',def:'@today'},{k:'perf',l:'مستوى الأداء',t:'select',o:['ممتاز','جيد جداً','جيد']},F_G],
      to:()=>'إلى من يهمه الأمر',subj:()=>'شهادة خبرة',
      body:f=>['تحية طيبة،',
        'تشهد شركة '+CO()+' بأن '+sir(f)+' ('+nz(f.name)+') قد '+gg(f,'عمل','عملت')+' لدينا بوظيفة ('+nz(f.role)+') للفترة من '+dd(f.hired)+' ولغاية '+dd(f.end)+'.',
        'وقد '+gg(f,'أبدى','أبدت')+' خلال فترة عمل'+gg(f,'ه','ها')+' كفاءة ومستوى أداء ('+nz(f.perf)+')، والتزاماً بأنظمة الشركة وتعليماتها.',
        'وأُعطيت '+gg(f,'له','لها')+' هذه الشهادة بناءً على طلب'+gg(f,'ه','ها')+' دون أي مسؤولية على الشركة، ونتمنى '+gg(f,'له','لها')+' دوام التوفيق والنجاح.']},
    {id:'warning',name:'إنذار / لفت نظر',emp:true,fields:[F_NAME,F_ROLE,{k:'type',l:'نوع الإجراء',t:'select',o:['لفت نظر','إنذار أول','إنذار ثانٍ','إنذار نهائي']},{k:'inc',l:'تاريخ المخالفة',t:'date',def:'@today'},{k:'viol',l:'المخالفة',t:'textarea',ph:'التأخر المتكرر عن الدوام الرسمي'},F_G],
      to:toEmp,subj:f=>nz(f.type),
      body:f=>['تحية طيبة،',
        'نظراً لما بدر منكم بتاريخ '+dd(f.inc)+' من ('+nz(f.viol)+')، وهو ما يخالف أنظمة وتعليمات العمل المعتمدة في الشركة، فقد تقرر توجيه ('+nz(f.type)+') لكم.',
        'ونأمل منكم الالتزام التام بأنظمة الشركة وعدم تكرار ما حصل مستقبلاً، وإلا ستضطر الإدارة إلى اتخاذ الإجراءات الإدارية المناسبة بحقكم وفق الأنظمة النافذة.',
        'للتفضل بالعلم والالتزام.']},
    {id:'assign',name:'كتاب تكليف',emp:true,fields:[F_NAME,F_ROLE,{k:'task',l:'المهمة',t:'textarea',ph:'الإشراف على تنفيذ مشروع ...'},{k:'start',l:'من تاريخ',t:'date',def:'@today'},{k:'end',l:'إلى تاريخ',t:'date'},F_G],
      to:toEmp,subj:()=>'تكليف بمهمة',
      body:f=>['تحية طيبة،',
        'نبلغكم بتكليفكم بالمهمة الآتية: ('+nz(f.task)+')، وذلك اعتباراً من تاريخ '+dd(f.start)+' ولغاية '+dd(f.end)+'.',
        'ويرجى تنفيذ المهمة بالدقة والسرعة المطلوبتين، وموافاة الإدارة بتقرير عن سير العمل فور الانتهاء منها.',
        'للتفضل بالعلم والعمل بموجبه.']},
    {id:'thanks',name:'شكر وتقدير',emp:true,fields:[F_NAME,F_ROLE,{k:'reason',l:'سبب الشكر',t:'textarea',def:'لجهودكم المتميزة وإخلاصكم في العمل'},{k:'bonus',l:'مكافأة (اختياري)',t:'number'},F_G],
      to:toEmp,subj:()=>'شكر وتقدير',
      body:f=>['تحية طيبة،',
        'تتقدم إدارة شركة '+CO()+' بخالص الشكر والتقدير '+(f.reason||'لجهودكم المتميزة').replace(/[.،\s]+$/,'')+'، والتي كان لها أثر طيب في تحقيق أهداف الشركة.',
        f.bonus?'وقد تقرر منحكم مكافأة تشجيعية قدرها ('+mo(f.bonus)+') تقديراً لذلك.':null,
        'ونأمل أن نرى منكم المزيد من التميز والعطاء.'].filter(Boolean)},
    {id:'leave',name:'طلب إجازة',emp:true,from:true,fields:[F_NAME,F_ROLE,{k:'ltype',l:'نوع الإجازة',t:'select',o:['سنوية','مرضية','زمنية','بدون راتب','اضطرارية']},{k:'start',l:'من تاريخ',t:'date',def:'@today'},{k:'days',l:'عدد الأيام',t:'number',def:3},{k:'reason',l:'السبب (اختياري)'}],
      to:()=>'السيد المدير العام المحترم',subj:f=>'طلب إجازة '+nz(f.ltype),signer:f=>[f.name,f.role],
      body:f=>['تحية طيبة،',
        'أرجو التفضل بالموافقة على منحي إجازة '+nz(f.ltype)+' لمدة ('+nz(f.days)+') يوماً، اعتباراً من تاريخ '+dd(f.start)+'.'+(f.reason?' وذلك بسبب: '+f.reason+'.':''),
        'وأتعهد بتسليم ما بعهدتي من أعمال وإنجاز المهام العاجلة قبل مباشرة الإجازة.',
        'ولكم جزيل الشكر والتقدير.']},
    {id:'resign',name:'طلب استقالة',emp:true,from:true,fields:[F_NAME,F_ROLE,{k:'last',l:'آخر يوم عمل',t:'date'},{k:'reason',l:'السبب (اختياري)'}],
      to:()=>'السيد المدير العام المحترم',subj:()=>'طلب استقالة',signer:f=>[f.name,f.role],
      body:f=>['تحية طيبة،',
        'أتقدم إليكم بطلبي هذا لأعلمكم برغبتي في الاستقالة من وظيفتي ('+nz(f.role)+') لدى شركة '+CO()+'، على أن يكون آخر يوم عمل لي بتاريخ '+dd(f.last)+(f.reason?'، وذلك بسبب '+f.reason:'')+'.',
        'وأتعهد بتسليم جميع ما بعهدتي وإنجاز المهام المكلف بها قبل مغادرتي.',
        'وأشكر لكم الدعم والتعاون الذي لمسته خلال فترة عملي.']},
    {id:'circular',name:'تعميم داخلي',fields:[{k:'topic',l:'عنوان التعميم',ph:'مواعيد الدوام'},{k:'eff',l:'يسري اعتباراً من',t:'date',def:'@today'},{k:'content',l:'نص التعميم (كل سطر نقطة)',t:'textarea',ph:'ينتهي الدوام الرسمي في الثالثة عصراً أيام الخميس'}],
      to:()=>'إلى جميع الموظفين والأقسام المحترمين',subj:f=>'تعميم: '+nz(f.topic),
      body:f=>['تحية طيبة،','نود إعلامكم بما يلي:',...bl(f.content||'..........'),'وذلك اعتباراً من تاريخ '+dd(f.eff)+'، ويرجى التقيد بما ورد أعلاه وإبلاغ من يلزم.']},
    {id:'official',name:'مخاطبة جهة رسمية',fields:[{k:'topic',l:'موضوع الكتاب',ph:'طلب تمديد مدة العقد'},{k:'content',l:'نص الكتاب (كل سطر فقرة)',t:'textarea',ph:'نشير إلى العقد المبرم بيننا بتاريخ ...'}],
      to:()=>'السيد مدير .......... المحترم',subj:f=>nz(f.topic),
      body:f=>['تحية طيبة،',...lns(f.content||'..........'),'لذا نرجو التفضل بالاطلاع والإيعاز بما يلزم، مع فائق الشكر والتقدير.']},
    {id:'dunning',name:'مطالبة بسداد فاتورة',inv:true,fields:[{k:'client',l:'اسم الزبون'},{k:'no',l:'رقم الفاتورة'},{k:'amt',l:'المبلغ المستحق',t:'number'},{k:'due',l:'تاريخ الاستحقاق',t:'date'},{k:'days',l:'مهلة السداد (أيام)',t:'number',def:7}],
      to:f=>'السادة '+nz(f.client)+' المحترمين',subj:f=>'مطالبة بسداد الفاتورة '+nz(f.no),
      body:f=>['تحية طيبة،',
        'نشير إلى الفاتورة المرقمة ('+nz(f.no)+') المستحقة الدفع بتاريخ '+dd(f.due)+' بمبلغ ('+mo(f.amt)+')، ولم يرد ما يفيد تسديدها حتى تاريخ هذا الكتاب.',
        'نرجو التفضل بالإيعاز إلى من يلزم بتسديد المبلغ المستحق خلال ('+nz(f.days)+') أيام من تاريخ هذا الكتاب، تجنباً لأي تأخير في الأعمال القادمة بيننا.',
        'وإن كان قد جرى التسديد فعلاً، يرجى تزويدنا بما يثبت ذلك مع الاعتذار عن هذا التنبيه.']},
    {id:'contract',name:'عقد عمل',emp:true,noClose:true,fields:[F_NAME,F_ROLE,F_DEPT,F_SAL,{k:'start',l:'تاريخ المباشرة',t:'date',def:'@today'},{k:'dur',l:'مدة العقد (أشهر)',t:'number',def:12},{k:'prob',l:'فترة التجربة (أشهر)',t:'number',def:3},{k:'hours',l:'ساعات العمل اليومية',t:'number',def:8},{k:'notice',l:'مدة الإشعار (أيام)',t:'number',def:30}],
      to:()=>'',subj:()=>'عقد عمل',signer:()=>[S.settings.ceo,'الطرف الأول (صاحب العمل)'],sign2:f=>[f.name,'الطرف الثاني (الموظف)'],
      body:f=>['أُبرم هذا العقد بتاريخ '+showD(todayStr())+' بين كل من:',
        '• الطرف الأول: شركة '+CO()+'، ويمثلها '+nz(S.settings.ceo)+' بصفته المدير العام.',
        '• الطرف الثاني: '+nz(f.name)+'، ويعمل بوظيفة ('+nz(f.role)+').',
        '## البند الأول: موضوع العقد',
        'عيّن الطرف الأول الطرف الثاني في وظيفة ('+nz(f.role)+') ضمن قسم ('+nz(f.dept)+')، ويلتزم الطرف الثاني بأداء واجبات الوظيفة بأمانة وكفاءة وفق تعليمات الشركة.',
        '## البند الثاني: مدة العقد',
        'مدة هذا العقد ('+nz(f.dur)+') شهراً تبدأ من تاريخ '+dd(f.start)+'، ويخضع الطرف الثاني لفترة تجربة مدتها ('+nz(f.prob)+') أشهر.',
        '## البند الثالث: الأجر',
        'يتقاضى الطرف الثاني راتباً شهرياً قدره ('+mo(f.sal)+') يُدفع في نهاية كل شهر.',
        '## البند الرابع: ساعات العمل والإجازات',
        'ساعات العمل ('+nz(f.hours)+') ساعات يومياً، ويستحق الطرف الثاني الإجازات الرسمية والسنوية وفق القانون النافذ.',
        '## البند الخامس: السرية',
        'يلتزم الطرف الثاني بالمحافظة على أسرار العمل والمعلومات السرية للشركة وعدم إفشائها أثناء مدة العقد وبعد انتهائه.',
        '## البند السادس: إنهاء العقد',
        'يجوز لأي من الطرفين إنهاء العقد بإشعار خطي قبل ('+nz(f.notice)+') يوماً، وفق أحكام قانون العمل النافذ.',
        '## البند السابع: أحكام عامة',
        'يخضع هذا العقد لأحكام قانون العمل النافذ، وقد حُرر من نسختين بيد كل طرف نسخة للعمل بموجبها.']},
    {id:'minutes',name:'محضر اجتماع',noClose:true,fields:[{k:'topic',l:'عنوان الاجتماع',ph:'مراجعة تقدم المشاريع'},{k:'mdate',l:'تاريخ الاجتماع',t:'date',def:'@today'},{k:'place',l:'المكان',def:'مقر الشركة'},{k:'next',l:'موعد الاجتماع القادم (اختياري)',t:'date'},{k:'att',l:'الحضور (كل سطر اسم)',t:'textarea'},{k:'agenda',l:'جدول الأعمال (كل سطر بند)',t:'textarea'},{k:'dec',l:'القرارات والتوصيات (كل سطر قرار)',t:'textarea'}],
      to:()=>'ملف الاجتماعات',subj:f=>'محضر اجتماع: '+nz(f.topic),
      body:f=>{const L=t=>lns(t).length?lns(t).map(x=>'• '+x):['• ..........'];return ['عُقد اجتماع بعنوان ('+nz(f.topic)+') بتاريخ '+dd(f.mdate)+' في ('+nz(f.place)+')، بحضور كل من:',...L(f.att),'## جدول الأعمال',...L(f.agenda),'## القرارات والتوصيات',...L(f.dec),f.next?'يُعقد الاجتماع القادم بتاريخ '+dd(f.next)+'.':null,'وبعد انتهاء النقاش رُفعت الجلسة، وحُرر هذا المحضر للعمل بموجبه.'].filter(Boolean)}},
    {id:'quote',name:'عرض سعر',cli:true,fields:[{k:'client',l:'اسم الزبون'},{k:'project',l:'المشروع / الخدمة'},{k:'items',l:'البنود (كل سطر: الوصف | الكمية | سعر الوحدة)',t:'textarea',ph:'توريد وتركيب ألواح | 20 | 350'},{k:'pay',l:'شروط الدفع',def:'50% دفعة مقدمة والباقي عند التسليم'},{k:'valid',l:'مدة سريان العرض (أيام)',t:'number',def:15}],
      to:f=>'السادة '+nz(f.client)+' المحترمين',subj:f=>'عرض سعر: '+nz(f.project),
      body:f=>{const it=lns(f.items).map(l=>{const p=l.split('|').map(x=>x.trim()),q=+p[1]||1,pr=+p[2]||0;return{d:p[0],q,pr,t:q*pr}}),tot=it.reduce((a,x)=>a+x.t,0);
        return ['تحية طيبة،','يسر شركة '+CO()+' أن تقدم لكم عرض السعر الآتي بخصوص ('+nz(f.project)+'):',...(it.length?it.map(x=>'• '+x.d+': '+x.q+' × '+money(x.pr)+' = '+money(x.t)):['• ..........']),'## إجمالي العرض: '+money(tot),'شروط الدفع: '+nz(f.pay).replace(/[.،\s]+$/,'')+'.','مدة سريان هذا العرض ('+nz(f.valid)+') يوماً من تاريخه.','نتطلع إلى التعاون معكم.']}}
  ];
  const LET={tpl:null,edited:{},ready:false,busy:false};
  const curTpl=()=>TPL.find(t=>t.id===LET.tpl)||TPL[0];
  function fieldHtml(x){
    const val=x.def==='@today'?todayStr():(x.def!=null?x.def:'');let inp;
    if(x.t==='select')inp=`<select data-k="${x.k}">${x.o.map(o=>{const a=Array.isArray(o)?o:[o,o];return `<option value="${esc(a[0])}" ${String(a[0])===String(val)?'selected':''}>${esc(a[1])}</option>`}).join('')}</select>`;
    else if(x.t==='textarea')inp=`<textarea data-k="${x.k}" rows="3" placeholder="${esc(x.ph||'')}">${esc(val)}</textarea>`;
    else inp=`<input data-k="${x.k}" type="${x.t||'text'}" value="${esc(val)}" placeholder="${esc(x.ph||'')}" ${x.t==='number'?'min="0" step="1"':''}>`;
    return `<label ${x.t==='textarea'?'style="grid-column:1/-1"':''}>${esc(x.l)}${inp}</label>`;
  }
  const readF=()=>{const f={};$$('#lFields [data-k]').forEach(i=>f[i.dataset.k]=i.value);return f};
  function setF(k,val){const i=$('#lFields [data-k="'+k+'"]');if(i)i.value=val==null?'':val}
  function pickTpl(id){
    LET.tpl=id;LET.edited={};const t=curTpl();
    $$('#tplChips button').forEach(b=>b.classList.toggle('on',b.dataset.t===id));
    $('#tplTitle').textContent=t.name;
    $('#lFields').innerHTML=t.fields.map(fieldHtml).join('');
    $('#empWrap').hidden=!t.emp;$('#invWrap').hidden=!t.inv;$('#cliWrap').hidden=!t.cli;$('#lEmp').value='';$('#lInv').value='';$('#lCli').value='';$('#ltNote').value='';
    ['#lStampOn','#lEsign','#lMargin'].forEach(s=>{$(s).checked=!t.from});
    $('#ltDate').value=todayStr();$('#lCc').value='';
    regen();
  }
  function regen(force){
    const t=curTpl(),f=readF();
    if(force)LET.edited={};
    if(!LET.edited.to)$('#lTo').value=t.to(f);
    if(!LET.edited.subj)$('#lSubj').value=t.subj(f);
    if(!LET.edited.body)$('#lBody').value=t.body(f).join('\n');
    if(!LET.edited.sign){const sg=t.signer?t.signer(f):[S.settings.ceo,'المدير العام'];$('#lSignName').value=sg[0]||'';$('#lSignTitle').value=sg[1]||''}
    preview();
  }
  function nextNo(){
    const y=new Date().getFullYear();
    const mx=Math.max(0,...S.letters.filter(l=>String(l.no).includes('/'+y+'/')).map(l=>parseInt(String(l.no).split('/').pop())||0));
    return 'ص/'+y+'/'+String(mx+1).padStart(3,'0');
  }
  function collectLetter(){
    const t=curTpl();
    return {co:S.settings,no:nextNo(),date:$('#ltDate').value||todayStr(),to:$('#lTo').value,subj:$('#lSubj').value,cc:$('#lCc').value,body:$('#lBody').value,signName:$('#lSignName').value,signTitle:$('#lSignTitle').value,stamp:!t.from,stampOn:$('#lStampOn').checked,esign:$('#lEsign').checked,emargin:$('#lMargin').checked,note:$('#ltNote').value,sign2:t.sign2?t.sign2(readF()):null,noClose:!!t.noClose};
  }
  async function codeOf(d){
    const s=[d.no,d.date,d.to,d.subj,d.body,d.signName].join('|');let hex;
    try{const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s));hex=[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')}
    catch(e){let k=5381;for(const ch of s)k=((k<<5)+k+ch.charCodeAt(0))>>>0;hex=k.toString(16).padStart(8,'0').repeat(2)}
    return hex.slice(0,12).toUpperCase().replace(/(.{4})(?=.)/g,'$1-');
  }
  let logoCache={src:'',img:null};
  function getLogo(){
    const src=S.settings&&S.settings.logo;if(!src)return Promise.resolve(null);
    if(logoCache.src===src&&logoCache.img)return Promise.resolve(logoCache.img);
    return new Promise(r=>{const im=new Image();im.onload=()=>{logoCache={src,img:im};r(im)};im.onerror=()=>r(null);im.src=src});
  }
  async function prepLetter(d){d.code=d.code||await codeOf(d);d.issuedAt=d.issuedAt||new Date().toISOString();d.logoImg=await getLogo();return d}
  let fontsP=null;
  const loadFonts=()=>fontsP||(fontsP=Promise.all([document.fonts.load('400 28px "IBM Plex Sans Arabic"','كتاب'),document.fonts.load('700 28px "IBM Plex Sans Arabic"','كتاب'),document.fonts.load('700 28px "Reem Kufi"','كتاب'),document.fonts.load('700 28px "Aref Ruqaa"','كتاب')]).catch(()=>{}));

  /* draws the letter on A4 canvases (1240x1754) */
  function renderLetter(d){
    const W=1240,H=1754,M=110,CW=W-2*M,LH=54,FOOT=170;
    const INK='#14232a',BRAND='#0f4c5c',GOLD='#b7791f',MUTED='#5d6f76';
    const FB='"IBM Plex Sans Arabic",Tahoma,sans-serif',FD='"Reem Kufi","IBM Plex Sans Arabic",Tahoma,sans-serif';
    const co=d.co||{},pages=[];let cv,ctx,y;
    const SEAL={blue:'#1f3fa3',red:'#b3262e',black:'#222222'}[co.stampColor||'blue']||'#1f3fa3';
    const font=(w,s,f)=>{ctx.font=w+' '+s+'px '+(f||FB)};
    const rrp=(x,yy,w,h,r)=>{ctx.beginPath();if(ctx.roundRect)ctx.roundRect(x,yy,w,h,r);else ctx.rect(x,yy,w,h)};
    const wrapT=(txt,max)=>{const ws=txt.split(/\s+/).filter(Boolean),out=[];let cur='';ws.forEach(w=>{const t=cur?cur+' '+w:w;if(cur&&ctx.measureText(t).width>max){out.push(cur);cur=w}else cur=t});if(cur)out.push(cur);return out};
    function drawSeal(cx,cy,R){
      ctx.save();ctx.translate(cx,cy);ctx.rotate(-0.14);ctx.globalAlpha=.9;ctx.strokeStyle=SEAL;ctx.fillStyle=SEAL;ctx.direction='rtl';
      ctx.lineWidth=7;ctx.beginPath();ctx.arc(0,0,R,0,Math.PI*2);ctx.stroke();
      ctx.lineWidth=2.5;ctx.beginPath();ctx.arc(0,0,R-13,0,Math.PI*2);ctx.stroke();
      ctx.beginPath();for(let i=0;i<10;i++){const r=i%2?7:16,a=-Math.PI/2+i*Math.PI/5;ctx.lineTo(Math.cos(a)*r,-R*.55+Math.sin(a)*r)}ctx.closePath();ctx.fill();
      ctx.textAlign='center';ctx.textBaseline='alphabetic';
      const fit=(txt,max,size)=>{let s=size;font(700,s);while(ctx.measureText(txt).width>max&&s>13){s--;font(700,s)}};
      const nm=(co.name||'').trim();let l1=nm,l2='';font(700,28);
      if(ctx.measureText(nm).width>R*1.6){const w=nm.split(/\s+/),k=Math.ceil(w.length/2);l1=w.slice(0,k).join(' ');l2=w.slice(k).join(' ')}
      const ly=l2?-R*.2:-R*.05;fit(l1,R*1.55,28);ctx.fillText(l1,0,ly);
      if(l2){fit(l2,R*1.55,28);ctx.fillText(l2,0,ly+30)}
      ctx.lineWidth=1.6;ctx.beginPath();ctx.moveTo(-R*.62,R*.16);ctx.lineTo(R*.62,R*.16);ctx.stroke();
      const t2=co.stampText||'ختم إلكتروني';fit(t2,R*1.4,22);ctx.fillText(t2,0,R*.42);
      font(600,19);ctx.fillText(showD(d.date),0,R*.68);
      let seed=parseInt(String(d.code||'7').replace(/\D/g,'').slice(0,8))||7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
      ctx.globalAlpha=1;ctx.fillStyle='#fff';
      for(let i=0;i<110;i++){const a=rnd()*6.283,r=Math.sqrt(rnd())*R;ctx.beginPath();ctx.arc(Math.cos(a)*r,Math.sin(a)*r,.8+rnd()*1.8,0,6.283);ctx.fill()}
      ctx.restore();
    }
    function newPage(first){
      cv=document.createElement('canvas');cv.width=W;cv.height=H;ctx=cv.getContext('2d');
      ctx.fillStyle='#fff';ctx.fillRect(0,0,W,H);ctx.direction='rtl';ctx.textBaseline='alphabetic';
      pages.push({cv,ctx});
      ctx.fillStyle=BRAND;ctx.fillRect(0,0,W,22);
      if(first){
        const ls=96,lx=W-M-ls,ly=62;
        if(d.logoImg){const im=d.logoImg,s=Math.min(ls/im.width,ls/im.height),w=im.width*s,h=im.height*s;ctx.drawImage(im,lx+(ls-w)/2,ly+(ls-h)/2,w,h)}
        else{ctx.fillStyle=BRAND;rrp(lx,ly,ls,ls,18);ctx.fill();ctx.fillStyle='#fff';font(700,58,FD);ctx.textAlign='center';ctx.fillText(((co.name||'ش').trim()[0])||'ش',lx+ls/2,ly+68)}
        ctx.fillStyle=BRAND;ctx.textAlign='right';font(700,50,FD);ctx.fillText(co.name||'',lx-24,ly+44);
        ctx.fillStyle=MUTED;font(400,24);ctx.fillText(co.field||'',lx-24,ly+82);
        ctx.textAlign='left';font(400,22);
        if(co.phone)ctx.fillText(co.phone,M,ly+40);
        if(co.addr)ctx.fillText(co.addr,M,ly+76);
        ctx.fillStyle=GOLD;ctx.fillRect(M,196,CW,4);ctx.fillStyle=BRAND;ctx.fillRect(M,204,CW,1.5);
        y=270;
      }else{
        ctx.fillStyle=MUTED;ctx.textAlign='right';font(600,24);ctx.fillText(co.name||'',W-M,90);
        ctx.textAlign='left';ctx.fillText(d.no||'',M,90);
        ctx.fillStyle=GOLD;ctx.fillRect(M,110,CW,3);y=190;
      }
    }
    const ensure=h=>{if(y+h>H-FOOT)newPage(false)};
    function para(text,opt){
      opt=opt||{};const indent=opt.indent||0,maxW=CW-indent,wt=opt.bold?700:400;
      font(wt,29);ctx.fillStyle=INK;ctx.textAlign='right';
      const sp=ctx.measureText(' ').width,words=text.split(/\s+/).filter(Boolean),ls=[];let cur=[],cw=0;
      words.forEach(w=>{const ww=ctx.measureText(w).width;if(cur.length&&cw+sp+ww>maxW){ls.push(cur);cur=[w];cw=ww}else{cw+=(cur.length?sp:0)+ww;cur.push(w)}});
      if(cur.length)ls.push(cur);
      ls.forEach((ws,i)=>{
        ensure(LH);font(wt,29);ctx.fillStyle=opt.bold?BRAND:INK;ctx.textAlign='right';
        if(opt.bullet&&i===0)ctx.fillText('•',W-M-6,y);
        const tw=ws.reduce((t,w)=>t+ctx.measureText(w).width,0);
        let gap=sp;if(!opt.bold&&i<ls.length-1&&ws.length>1)gap=Math.min((maxW-tw)/(ws.length-1),sp*4);
        let x=W-M-indent;
        ws.forEach(w=>{ctx.fillText(w,x,y);x-=ctx.measureText(w).width+gap});
        y+=LH;
      });
    }
    newPage(true);
    const y0=y;
    ctx.fillStyle=INK;ctx.textAlign='right';font(700,27);ctx.fillText('الرقم: '+(d.no||''),W-M,y0);
    ctx.textAlign='left';ctx.fillText('التاريخ: '+showD(d.date),M,y0);y+=72;
    let noteBottom=0;const note=(d.note||'').trim();
    if(note){
      const bw=340,bx=M;font(400,22);const nl=wrapT(note,bw-28).slice(0,4),bh=34+nl.length*30+34,by=y0+24;
      ctx.fillStyle='#f3f8f8';rrp(bx,by,bw,bh,10);ctx.fill();ctx.strokeStyle=BRAND;ctx.lineWidth=2;rrp(bx,by,bw,bh,10);ctx.stroke();
      ctx.textAlign='right';ctx.fillStyle=GOLD;font(700,19);ctx.fillText('هامش التأشير',bx+bw-14,by+26);
      ctx.fillStyle=INK;font(400,22);nl.forEach((l,i)=>ctx.fillText(l,bx+bw-14,by+58+i*30));
      ctx.fillStyle=MUTED;font(400,17);ctx.fillText((d.signName||'')+' - '+showD(d.date),bx+bw-14,by+bh-12);
      noteBottom=by+bh;
    }
    ctx.fillStyle=INK;ctx.textAlign='right';font(700,30);
    lns(d.to).forEach(l=>{ctx.fillText(l,W-M,y);y+=48});y+=16;
    if(noteBottom)y=Math.max(y,noteBottom+24);
    if(d.subj){
      let fs=31;font(700,fs);const st='الموضوع: '+d.subj;
      while(ctx.measureText(st).width>CW&&fs>22){fs--;font(700,fs)}
      ctx.fillStyle=INK;ctx.textAlign='center';ctx.fillText(st,W/2,y);const tw=ctx.measureText(st).width;
      ctx.fillRect(W/2-tw/2,y+8,tw,2);y+=74;
    }
    String(d.body||'').split('\n').map(x=>x.trim()).filter(Boolean).forEach(l=>{
      if(/^##\s/.test(l)){y+=6;para(l.slice(3),{bold:true})}
      else if(/^(•|-)\s/.test(l))para(l.slice(2),{indent:40,bullet:true});else para(l);
      y+=14;
    });
    if(!d.noClose){ensure(LH+30);y+=8;font(400,29);ctx.fillStyle=INK;ctx.textAlign='right';ctx.fillText('وتفضلوا بقبول فائق الاحترام والتقدير،',W-M,y);y+=70}
    else y+=30;
    ensure(270);
    const sig=(sx,title,name,es)=>{
      ctx.textAlign='center';ctx.fillStyle=INK;font(700,30);ctx.fillText(title||'',sx,y);
      if(es&&name){
        ctx.save();ctx.translate(sx,y+108);ctx.rotate(-0.07);ctx.fillStyle='#1d2f7a';ctx.font='700 46px "Aref Ruqaa",'+FB;ctx.textAlign='center';ctx.fillText(name,0,0);ctx.restore();
        ctx.strokeStyle='#1d2f7a';ctx.lineWidth=2.5;ctx.beginPath();ctx.moveTo(sx-110,y+122);ctx.quadraticCurveTo(sx,y+104,sx+110,y+124);ctx.stroke();
      }else{ctx.fillStyle=MUTED;font(400,22);ctx.textAlign='center';ctx.fillText('التوقيع',sx,y+60)}
      ctx.fillStyle=INK;font(700,30);ctx.textAlign='center';ctx.fillText(name||'',sx,y+160);
      if(es){ctx.fillStyle=MUTED;font(400,18);ctx.fillText('موقّع إلكترونياً',sx,y+190)}
    };
    const sx=M+210;sig(sx,d.signTitle,d.signName,d.esign);
    if(d.sign2)sig(W-M-210,d.sign2[1],d.sign2[0],false);
    if(d.stampOn)drawSeal(sx+175,y+125,88);
    else if(d.stamp){ctx.save();ctx.setLineDash([9,9]);ctx.strokeStyle=MUTED;ctx.lineWidth=2;ctx.beginPath();ctx.arc(sx+270,y+80,70,0,Math.PI*2);ctx.stroke();ctx.restore();ctx.fillStyle=MUTED;font(400,21);ctx.textAlign='center';ctx.fillText('محل الختم',sx+270,y+87)}
    y+=240;
    const cc=lns(d.cc);
    if(cc.length){ensure(60+cc.length*38);ctx.fillStyle=INK;ctx.textAlign='right';font(700,24);ctx.fillText('نسخة منه إلى:',W-M,y);y+=38;font(400,24);cc.forEach(c=>{ctx.fillText('- '+c,W-M,y);y+=36})}
    const iso=d.issuedAt?new Date(d.issuedAt):new Date(),stampT=showD(fmtD(iso))+' '+pad(iso.getHours())+':'+pad(iso.getMinutes());
    pages.forEach((p,i)=>{
      const c=p.ctx;c.direction='rtl';c.fillStyle=GOLD;c.fillRect(M,H-120,CW,2);
      c.fillStyle=MUTED;c.textAlign='center';c.font='400 21px '+FB;
      c.fillText([co.name,co.addr,co.phone].filter(Boolean).join('  ·  '),W/2,H-80);
      c.fillText('صفحة '+(i+1)+' من '+pages.length,W/2,H-48);
      if(d.emargin){
        c.save();c.strokeStyle=GOLD;c.lineWidth=1.5;c.setLineDash([6,8]);c.beginPath();c.moveTo(80,250);c.lineTo(80,H-160);c.stroke();c.restore();
        c.save();c.translate(50,(250+H-160)/2);c.rotate(-Math.PI/2);c.textAlign='center';c.fillStyle=MUTED;c.font='500 19px '+FB;
        c.fillText('هامش إلكتروني  |  '+(co.name||'')+'  |  رقم الكتاب: '+(d.no||'')+'  |  رمز التحقق: '+(d.code||'')+'  |  صدر: '+stampT,0,0);c.restore();
      }
    });
    return pages.map(p=>p.cv);
  }

  /* minimal PDF writer: one JPEG per A4 page */
  async function buildPdf(cvs){
    const enc=new TextEncoder(),jp=[];
    for(const c of cvs){const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',0.92));jp.push({b:new Uint8Array(await blob.arrayBuffer()),w:c.width,h:c.height})}
    const parts=[],xr=[];let off=0;
    const push=x=>{const b=typeof x==='string'?enc.encode(x):x;parts.push(b);off+=b.length};
    const n=jp.length,begin=i=>{xr[i]=off;push(i+' 0 obj\n')};
    const hex=[...'كتاب رسمي'].map(ch=>ch.charCodeAt(0).toString(16).padStart(4,'0')).join('');
    push('%PDF-1.4\n%âãÏÓ\n');
    begin(1);push('<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
    begin(2);push('<< /Type /Pages /Kids ['+jp.map((_,i)=>(4+i*3)+' 0 R').join(' ')+'] /Count '+n+' >>\nendobj\n');
    begin(3);push('<< /Title <FEFF'+hex+'> /Producer (Company System) >>\nendobj\n');
    jp.forEach((p,i)=>{
      const pg=4+i*3,ct=5+i*3,im=6+i*3,cs='q 595.28 0 0 841.89 0 0 cm /Im0 Do Q';
      begin(pg);push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Contents '+ct+' 0 R /Resources << /XObject << /Im0 '+im+' 0 R >> >> >>\nendobj\n');
      begin(ct);push('<< /Length '+cs.length+' >>\nstream\n'+cs+'\nendstream\nendobj\n');
      begin(im);push('<< /Type /XObject /Subtype /Image /Width '+p.w+' /Height '+p.h+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+p.b.length+' >>\nstream\n');push(p.b);push('\nendstream\nendobj\n');
    });
    const total=3+n*3,xo=off;
    let x='xref\n0 '+(total+1)+'\n0000000000 65535 f \n';
    for(let i=1;i<=total;i++)x+=String(xr[i]).padStart(10,'0')+' 00000 n \n';
    push(x+'trailer\n<< /Size '+(total+1)+' /Root 1 0 R /Info 3 0 R >>\nstartxref\n'+xo+'\n%%EOF');
    const out=new Uint8Array(off);let p=0;parts.forEach(b=>{out.set(b,p);p+=b.length});
    return out;
  }
  async function makePdf(d){
    await loadFonts();
    d.code=d.code||await codeOf(d);d.issuedAt=d.issuedAt||new Date().toISOString();d.logoImg=await getLogo();
    const bytes=await buildPdf(renderLetter(d));
    await exportFile('letter-'+String(d.no).replace(/[^0-9]+/g,'-').replace(/^-|-$/g,'')+'.pdf',bytes);
  }
  let pvT=0,pvSeq=0;
  function preview(){
    clearTimeout(pvT);
    pvT=setTimeout(async()=>{
      const seq=++pvSeq;await loadFonts();if(seq!==pvSeq||!S.settings)return;
      const d=await prepLetter(collectLetter()),box=$('#lPages');if(seq!==pvSeq)return;box.innerHTML='';
      renderLetter(d).forEach(c=>{c.style.cssText='width:100%;height:auto;border:1px solid var(--line);border-radius:6px;margin-bottom:10px;background:#fff';box.append(c)});
      $('#lNo').textContent='الرقم القادم: '+d.no;
    },200);
  }
  function renderLetterArchive(){
    $('#letBody').innerHTML=S.letters.map(l=>`<tr><td><b>${esc(l.no)}</b></td><td>${esc(l.tpl)}</td><td>${esc(lns(l.to)[0]||l.subj||'')}</td><td>${showD(l.date)}</td><td class="muted">${esc(l.code||'—')}</td><td><button class="btn sm" data-act="let-pdf" data-id="${esc(l.id)}">تنزيل PDF</button> <button class="btn bad sm" data-act="let-del" data-id="${esc(l.id)}">حذف</button></td></tr>`).join('')||'<tr><td colspan="6" class="empty">ما صدر أي كتاب بعد. اختر قالب وجهّز أول كتاب.</td></tr>';
    const keep=(sel,html)=>{const v=sel.value;sel.innerHTML=html;if([...sel.options].some(o=>o.value===v))sel.value=v};
    keep($('#lEmp'),'<option value="">— اختر موظف —</option>'+S.staff.map(s=>`<option value="${esc(s.id)}">${esc(s.n)}</option>`).join(''));
    keep($('#lCli'),'<option value="">— اختر زبون —</option>'+S.clients.map(c=>`<option value="${esc(c.id)}">${esc(c.n)}</option>`).join(''));
    keep($('#lInv'),'<option value="">— اختر فاتورة —</option>'+S.invoices.map(i=>`<option value="${esc(i.id)}">${esc(i.no)} - ${esc(i.client)}</option>`).join(''));
  }
  function initLetters(){
    $('#tplChips').innerHTML=TPL.map(t=>`<button class="btn sm" type="button" data-t="${t.id}">${esc(t.name)}</button>`).join('');
    $('#tplChips').addEventListener('click',e=>{const b=e.target.closest('[data-t]');if(b)pickTpl(b.dataset.t)});
    const onIn=e=>{
      const t=e.target,id=t.id;
      if(t.closest('#lFields'))regen();
      else if(id==='lTo'){LET.edited.to=true;preview()}
      else if(id==='lSubj'){LET.edited.subj=true;preview()}
      else if(id==='lBody'){LET.edited.body=true;preview()}
      else if(id==='lSignName'||id==='lSignTitle'){LET.edited.sign=true;preview()}
      else if(['ltDate','lCc','ltNote','lStampOn','lEsign','lMargin'].includes(id)){preview()}
    };
    $('#v-letters').addEventListener('input',onIn);$('#v-letters').addEventListener('change',onIn);
    $('#lEmp').addEventListener('change',e=>{
      const s=S.staff.find(x=>x.id===e.target.value);if(!s)return;
      setF('name',s.n);setF('role',s.r);setF('dept',s.d);setF('sal',s.s);setF('hired',s.hired);regen();
    });
    $('#lInv').addEventListener('change',e=>{
      const i=S.invoices.find(x=>x.id===e.target.value);if(!i)return;
      setF('client',i.client);setF('no',i.no);setF('amt',i.amt);setF('due',i.due);regen();
    });
    $('#lRegen').addEventListener('click',()=>regen(true));
    $('#lIssue').addEventListener('click',async()=>{
      if(LET.busy)return;const d=await prepLetter(collectLetter());
      if(!d.body.trim()){toast('اكتب صيغة الكتاب أولاً');return}
      LET.busy=true;const btn=$('#lIssue');btn.disabled=true;btn.textContent='جاري التجهيز…';
      try{
        S.letters.unshift({id:uid(),no:d.no,tpl:curTpl().name,date:d.date,to:d.to,subj:d.subj,cc:d.cc,body:d.body,signName:d.signName,signTitle:d.signTitle,stamp:d.stamp,stampOn:d.stampOn,esign:d.esign,emargin:d.emargin,note:d.note,sign2:d.sign2,noClose:d.noClose,code:d.code,issuedAt:d.issuedAt});
        save('letters');logit('صدر '+curTpl().name+' رقم '+d.no);
        await makePdf(d);
      }catch(e){toast('تعذر تجهيز الملف')}
      finally{LET.busy=false;btn.disabled=false;btn.textContent='تجهيز PDF وإصدار';render();preview()}
    });
    $('#lCli').addEventListener('change',e=>{const c=S.clients.find(x=>x.id===e.target.value);if(c){setF('client',c.n);regen()}});
    $('#vBtn').addEventListener('click',()=>{
      const q=$('#vCode').value.toUpperCase().replace(/[^0-9A-F]/g,''),out=$('#vOut');
      if(q.length<12){out.textContent='اكتب الرمز كاملاً (12 خانة).';return}
      const l=S.letters.find(x=>String(x.code||'').replace(/[^0-9A-F]/g,'')===q);
      out.textContent=l?'كتاب صحيح ومسجل: '+l.tpl+' رقم '+l.no+' بتاريخ '+showD(l.date)+(lns(l.to)[0]?' موجّه إلى '+lns(l.to)[0]:''):'لا يوجد كتاب مسجل بهذا الرمز، قد يكون الكتاب غير صادر من هذه الشركة.';
    });
  }
document.addEventListener('click',e=>{
  const b=e.target.closest('button[data-act]');if(!b)return;
  const id=b.dataset.id;
  if(b.dataset.act==='let-pdf'){const l=S.letters.find(x=>x.id===id);if(l)makePdf({...l,co:S.settings})}
  else if(b.dataset.act==='let-del'){APP.confirm('حذف الكتاب من السجل؟','حذف').then(ok=>{if(ok){S.letters=S.letters.filter(x=>x.id!==id);save('letters');render()}})}
});
function lettersRender(){
  if(!S.settings)return;
  if(!LET.ready){LET.ready=true;pickTpl('appoint')}
  renderLetterArchive();
}
const ICON='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h7"/></svg>';
/* مشاركة محرك الكتب مع بقية الوحدات */
APP.letters={renderLetter,buildPdf,prepLetter,loadFonts,codeOf,TPL};
APP.reportPdf=async function(o){
  if(!S.settings)return;
  try{
    const y=new Date().getFullYear();
    const d={co:S.settings,no:o.no||'تقرير/'+y+'/'+String(Date.now()).slice(-5),date:todayStr(),to:o.to||'',subj:o.subj||o.title,cc:'',body:o.body.join('\n'),signName:S.settings.ceo,signTitle:'المدير العام',stamp:true,stampOn:true,esign:false,emargin:true,note:'',sign2:null,noClose:true};
    await loadFonts();await prepLetter(d);
    const bytes=await buildPdf(renderLetter(d));
    await exportFile((o.file||'report')+'-'+todayStr()+'.pdf',bytes);
  }catch(e){console.error(e);toast('تعذر تجهيز التقرير')}
};
APP.register({
  id:'letters',title:'الكتب الرسمية',keys:['letters'],html:`    <section class="view" id="v-letters">
      <div class="panel">
        <h2>اختر نوع الكتاب</h2>
        <div class="tplgrid" id="tplChips"></div>
      </div>
      <div class="grid" style="margin-top:16px">
        <div class="panel c6">
          <h2 id="tplTitle">كتاب</h2>
          <label id="empWrap" style="margin-bottom:10px">تعبئة من بيانات موظف (اختياري)<select id="lEmp"></select></label>
          <label id="invWrap" style="margin-bottom:10px" hidden>تعبئة من فاتورة (اختياري)<select id="lInv"></select></label>
          <label id="cliWrap" style="margin-bottom:10px" hidden>تعبئة من زبون مسجل (اختياري)<select id="lCli"></select></label>
          <div class="two" id="lFields" style="margin-bottom:14px"></div>
          <div class="two" style="margin-bottom:10px">
            <label>تاريخ الكتاب<input id="ltDate" type="date"></label>
            <label>نسخة منه إلى (سطر لكل جهة)<input id="lCc" maxlength="120" placeholder="قسم الموارد البشرية"></label>
            <label style="grid-column:1/-1">موجّه إلى<input id="lTo" maxlength="120"></label>
            <label style="grid-column:1/-1">الموضوع<input id="lSubj" maxlength="120"></label>
            <label>اسم الموقّع<input id="lSignName" maxlength="40"></label>
            <label>صفة الموقّع<input id="lSignTitle" maxlength="40"></label>
          </div>
          <label style="margin-bottom:10px">هامش التأشير (اختياري، يظهر بمربع بأعلى الكتاب)<input id="ltNote" maxlength="140" placeholder="يُحال إلى قسم المالية للتنفيذ"></label>
          <div class="row" style="justify-content:flex-start;gap:18px;margin-bottom:12px">
            <label class="chk"><input type="checkbox" id="lStampOn"> الختم الإلكتروني</label>
            <label class="chk"><input type="checkbox" id="lEsign"> التوقيع الإلكتروني</label>
            <label class="chk"><input type="checkbox" id="lMargin"> الهامش الإلكتروني</label>
          </div>
          <label>صيغة الكتاب (جاهزة وتقدر تعدلها، كل سطر فقرة)<textarea id="lBody" rows="13"></textarea></label>
          <div class="row" style="margin-top:12px">
            <button class="btn sm" id="lRegen" type="button">إعادة توليد الصيغة</button>
            <button class="btn primary" id="lIssue" type="button">تجهيز PDF وإصدار</button>
          </div>
          <p class="muted">عند الإصدار ينعطي الكتاب رقم صادر تلقائي وينحفظ في سجل الكتب الصادرة.</p>
        </div>
        <div class="panel c6">
          <h2>المعاينة <span class="muted" id="lNo"></span></h2>
          <div id="lPages"></div>
        </div>
      </div>
      <div class="panel">
        <h2>سجل الكتب الصادرة <span class="row" style="gap:6px"><input id="vCode" placeholder="رمز التحقق XXXX-XXXX-XXXX" style="width:230px" aria-label="رمز التحقق"><button class="btn sm" id="vBtn" type="button">تحقق من كتاب</button></span></h2><p class="muted" id="vOut" role="status"></p>
        <div class="tablewrap"><table><thead><tr><th>الرقم</th><th>النوع</th><th>موجّه إلى</th><th>التاريخ</th><th>رمز التحقق</th><th>إجراء</th></tr></thead><tbody id="letBody"></tbody></table></div>
      </div>
    </section>

    <!-- ASSISTANT -->`,
  nav:{icon:ICON,after:'staff'},
  init:initLetters,render:lettersRender,
  onShow(v){if(v==='letters'&&LET.ready)preview()},
  search(q,m){return S.letters.filter(l=>m(l.no)||m(l.subj)||m(l.to)||m(l.tpl)).map(l=>({t:'كتاب',s:l.no+' - '+(l.subj||l.tpl),h:'letters'}))},
  aiData(){return {الكتب_الصادرة:S.letters.slice(0,15).map(l=>({رقم:l.no,نوع:l.tpl,تاريخ:l.date,موضوع:l.subj}))}}
});
})();
