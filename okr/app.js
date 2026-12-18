'use strict';
const $ = id => document.getElementById(id);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const img = (file, alt='') => '<img src="assets/'+file+'" alt="'+esc(alt)+'">';
const fontIcon=(code,size=24,extra='')=>'<span class="ds-icon ds-icon-'+size+(extra?' '+extra:'')+'" aria-hidden="true">&#x'+code+';</span>';
const trendIcon=(more)=>fontIcon('E634',24,more?'':'reverse-trend');
const unitGlyph=unit=>fontIcon(unit.glyph);
const closeIcon = () => img('790936a8823fc8ee.svg');
const asset = {check:'855208da668e17cd.svg',dot:'a316cbc22b5aa8d9.svg',radio:'5848720ea9a1f8f0.svg'};
const units = [{id:'logical',title:'Логическая (да/нет)',glyph:'EA6A'},{id:'money',title:'Деньги',glyph:'E696',multi:true},{id:'number',title:'Число',glyph:'EAAF',multi:true},{id:'percent',title:'Процент',glyph:'E703'},{id:'time',title:'Время',glyph:'EB5B'}];
const unit = id=>units.find(u=>u.id===id)||units[2];
const stages = {repeat:'Повторение',value:'Значение',interim:'Промежуточные итоги',total:'Общий итог'};
const valueNames = {manual:'Вручную',metric:'KPI',formula:'По формуле',tasks:'По задачам',subgoals:'По подцелям'};
const testPeople = ['Балдина Анна','Иванов Иван','Петрова Мария','Отдел продаж','Управление'];
const testMetrics = [{name:'Объем продаж',short:'ОбъПрод'},{name:'Издержки',short:'Издерж'},{name:'Выручка',short:'Выручка'},{name:'Количество клиентов',short:'Клиенты'}];
const labels = {month:'По месяцам',quarter:'По кварталам'};
const multipliers = ['полный формат','тыс','млн'];
const storageKey = 'design-demos-okr-goals-v1';
let year=2024, pageMode='closed', draft=null, step='initial', pop=null, dialog='', error='', toastTimer;
let goals=[];
try { goals=JSON.parse(localStorage.getItem(storageKey)||'[]'); if(!Array.isArray(goals)) goals=[]; }catch{}
const persist=()=>{try{localStorage.setItem(storageKey,JSON.stringify(goals))}catch{}};
function draftGoal(type,multiplier=''){return {id:null,type,multiplier,name:'',shortName:'',serviceName:'',nameCustom:false,serviceCustom:false,showNames:false,parent:'ЦЕЛЬ КОМПАНИИ',owner:'Балдина Анна',plan:'',description:'',trend:'more',thresholds:false,bad:'',good:'',repeat:'',startYear:year,start:year+'-01',end:year+'-12',due:'',value:'manual',metric:'',object:'',formula:'',depends:[],periods:['month'],total:'Суммировать',step:'initial'};}
function stageList(){if(draft.type==='group')return [];return draft.type==='logical'?['repeat','value','interim']:['repeat','value','interim','total']}
function selectedUnit(){return unit(draft.type)}
function visibleSteps(){return stageList().filter(s=>s!=='total'||(draft.value!=='metric'&&draft.periods.length>0))}
function periodText(){if(draft.repeat==='regular')return 'Регулярная с '+draft.startYear;if(draft.repeat==='once')return 'Разовая '+monthLabel(draft.start)+' — '+monthLabel(draft.end);return 'Повторение';}
function monthLabel(v){if(!v)return '';const [y,m]=v.split('-');return m+'.'+y;}
function resultText(){return draft.value==='metric'?(draft.metric?'KPI: '+draft.metric+(draft.object?' ('+draft.object+')':''):'Равно показателю'):valueNames[draft.value]||'Значение'}
function interimText(){return draft.periods.length?draft.periods.map(x=>labels[x]).join(', '):'Без промежуточных итогов'}
function summaryValue(s){return s==='repeat'?periodText():s==='value'?resultText():s==='interim'?interimText():draft.total}
function updateRegistry(){
  const saved=goals.filter(g=>g.repeat==='regular'?year>=Number(g.startYear||year):g.repeat==='once'?String(g.start||'').slice(0,4)<=String(year)&&String(g.end||'').slice(0,4)>=String(year):true);
  $('currentYear').textContent=year;$('empty').hidden=saved.length>0;$('goalList').hidden=saved.length===0;
  $('goalList').innerHTML='<div class="registry-head"><span>Цель</span><span>План</span><span>Факт</span><span class="goal-due">Срок</span><span class="goal-owner">Ответственный</span><span></span></div>'+saved.map(g=>{
    const plan=g.type==='logical'?'Да':g.type==='group'?'—':esc(g.plan||'0')+(g.multiplier?' '+esc(g.multiplier):'')+(g.type==='percent'?' %':'');
    return '<div class="goal-row"><button class="goal-title" data-action="edit-goal" data-id="'+esc(g.id)+'">'+(g.type==='group'?'▱ ':'')+esc(g.name)+'<span class="tiny" style="display:block">'+(g.type==='group'?'Группа':esc(g.repeat==='regular'?'Регулярная':g.repeat==='once'?'Разовая':''))+'</span></button><span>'+plan+'</span><span>'+(g.type==='logical'?'Нет':g.type==='group'?'—':'0')+'</span><span class="goal-due">'+esc(g.due||'до 31.12')+'</span><span class="goal-owner">'+esc(g.owner||'—')+'</span><button type="button" class="delete" data-action="remove-goal" data-id="'+esc(g.id)+'" aria-label="Удалить цель">×</button></div>'
  }).join('');
}
function showMenu(){
  pageMode='menu';draft=null;step='initial';dialog='';error='';hidePopover();$('shade').hidden=false;$('wizard').hidden=true;$('unitMenu').hidden=false;
  const row=(u)=>{
    const primary='<button type="button" class="unit-main" data-action="start" data-type="'+u.id+'" data-mult="'+(u.multi?'тыс':'')+'"><span class="unit-icon">'+unitGlyph(u)+'</span><span class="unit-label">'+esc(u.title)+'</span></button>';
    return '<div class="unit-item'+(u.multi?' with-mult':'')+'">'+primary+(u.multi?'<button type="button" class="unit-tail" data-action="mult-menu" data-type="'+u.id+'" aria-label="Выбрать множитель: '+esc(u.title)+'" aria-expanded="false">тыс '+fontIcon('E9AB',16)+'</button>':'')+'</div>';
  };
  $('unitMenu').innerHTML='<div class="unit-head"><span>ЦЕЛЬ</span><button type="button" class="unit-close" data-action="close" title="Закрыть" aria-label="Закрыть">'+img('9600bfd2d934ae82.svg')+'</button></div><div class="unit-formats">'+units.map(row).join('')+'</div><div class="unit-divider" aria-hidden="true"><span></span></div>'+row({id:'group',title:'Группа',glyph:'E668'});
}
let multHoverTimer;
function closeMultiplier(){
  clearTimeout(multHoverTimer);
  $('unitMenu').querySelector('.mult-menu')?.remove();
  $('unitMenu').querySelectorAll('.unit-tail[aria-expanded="true"]').forEach(b=>b.setAttribute('aria-expanded','false'));
}
function showMultiplier(el){
  if(pageMode!=='menu'||!el?.isConnected)return;
  const current=$('unitMenu').querySelector('.mult-menu');
  if(current?.dataset.type===el.dataset.type)return;
  closeMultiplier();
  const div=document.createElement('div');div.className='mult-menu';div.dataset.type=el.dataset.type;
  const menuRect=$('unitMenu').getBoundingClientRect(),rowRect=el.closest('.unit-item').getBoundingClientRect();
  div.style.top=(rowRect.top-menuRect.top)+'px';
  div.innerHTML=multipliers.map(x=>'<button type="button" class="list-option" data-action="start" data-type="'+el.dataset.type+'" data-mult="'+esc(x)+'">'+esc(x)+'</button>').join('');
  $('unitMenu').append(div);el.setAttribute('aria-expanded','true');
}
$('unitMenu').addEventListener('pointerover',e=>{
  const tail=e.target.closest('.unit-tail');
  if(tail){
    if(tail.contains(e.relatedTarget))return;
    clearTimeout(multHoverTimer);
    if(tail.dataset.type==='number')showMultiplier(tail);
    else multHoverTimer=setTimeout(()=>showMultiplier(tail),500);
  }else if(e.target.closest('.unit-main')||e.target.closest('.unit-close')){
    clearTimeout(multHoverTimer);
    multHoverTimer=setTimeout(closeMultiplier,500);
  }else if(e.target.closest('.mult-menu'))clearTimeout(multHoverTimer);
});
$('unitMenu').addEventListener('pointerout',e=>{
  if(e.target.closest('.unit-tail')&&!e.target.closest('.unit-tail').contains(e.relatedTarget))clearTimeout(multHoverTimer);
  if(!e.relatedTarget||!$('unitMenu').contains(e.relatedTarget)){clearTimeout(multHoverTimer);multHoverTimer=setTimeout(closeMultiplier,250);}
});
function startGoal(type,mult=''){
  closeMultiplier();
  if(mult==='полный формат')mult='';
  draft=draftGoal(type,mult);step='initial';pageMode='wizard';error='';$('unitMenu').hidden=true;$('shade').hidden=false;$('wizard').hidden=false;render(true)
}
function closeAll(){hidePopover();closeEditor();pageMode='closed';draft=null;error='';$('unitMenu').hidden=true;$('wizard').hidden=true;$('shade').hidden=true;$('addGoal').focus()}
function nextButton(){return '<button type="button" class="next" data-action="next">Далее</button>'}
function futureSteps(from){const visible=visibleSteps();const i=visible.indexOf(from);const following=from==='initial'?visible:visible.slice(i+1);return following.length?'<div class="future after-next">'+following.map(s=>'<span>'+stages[s]+'</span>').join('')+'</div>':''}
function summary(){
  const ss=visibleSteps(), index=step==='done'?ss.length:ss.indexOf(step);
  if(index<=0)return '';
  return '<div class="summary">'+ss.slice(0,index).map((s,i)=>(i?img(asset.dot):'')+'<button data-action="goto" data-step="'+s+'" title="Изменить '+stages[s]+'">'+esc(summaryValue(s))+'</button>').join('')+'</div>';
}
function detailMarkup(){
  const group=draft.type==='group',numeric=draft.type!=='logical'&&!group, u=selectedUnit();
  const label='План'+(draft.multiplier?', '+draft.multiplier:'');
  return '<div class="details"><div class="name-line"><div class="inline-input '+(error==='name'?'error':'')+'"><input id="goalName" data-field="name" placeholder="Название" aria-label="Название" value="'+esc(draft.name)+'" autocomplete="off"><button class="name-list" data-action="choose-name" title="Выбрать цель" aria-label="Выбрать цель">'+img('e14e9029afa82629.svg')+'</button></div>'+(!group?'<button type="button" class="icon-btn chevron" data-action="toggle-names" title="Краткое и служебное имя" aria-label="Краткое и служебное имя">'+fontIcon('E9AA',24,draft.showNames?'up':'')+'</button>':'')+'</div>'+
  (error==='name'?'<div class="error-text">Укажите название цели</div>':'')+
  (draft.showNames?'<div class="short-names"><label>Краткое имя<input data-field="shortName" id="shortName" value="'+esc(draft.shortName)+'"></label><label>Служебное имя<input data-field="serviceName" id="serviceName" value="'+esc(draft.serviceName)+'"></label></div>':'')+
  (numeric?'<div class="plan-line"><label class="plan-field">'+esc(label)+'<input id="plan" data-field="plan" value="'+esc(draft.plan)+'" placeholder="0" inputmode="decimal" aria-label="План"></label><button class="icon-btn" data-action="thresholds" title="Пороги" aria-label="Пороги">'+fontIcon('E9D9')+'</button><button class="unit-button" data-action="change-unit" title="Единицы измерения" aria-label="Единицы измерения">'+unitGlyph(u)+'</button><button class="trend-button" data-action="trend" title="Что лучше" aria-label="Что лучше">'+trendIcon(draft.trend==='more')+'</button></div>'+
  (draft.thresholds?'<div class="scale '+(draft.trend==='less'?'reverse':'')+'"><div class="scale-track"><i></i><i></i></div><div class="scale-labels"><button data-action="thresholds">'+esc(draft.bad||'?')+'</button><button data-action="thresholds">'+esc(draft.good||draft.plan||'0')+'</button></div></div>':''):'')+
  '<textarea class="description" data-field="description" aria-label="Описание" placeholder="Опишите цель, каких результатов хотите достичь">'+esc(draft.description)+'</textarea></div>';
}
function repeatMarkup(){
 const r=draft.repeat;
 return '<div class="step-current"><h2 class="step-header">Повторение</h2><div class="choice repeat-choice '+(r==='regular'?'chosen':'')+'" role="button" tabindex="0" data-action="repeat" data-value="regular">Регулярная'+(r==='regular'?'<button class="period-link" data-action="year-picker">с '+esc(draft.startYear)+' ▾</button>':'')+'<small>Повторяется каждый год. Может отличаться набором подцелей, составом участников, ответственными.</small></div><div class="choice repeat-choice '+(r==='once'?'chosen':'')+'" role="button" tabindex="0" data-action="repeat" data-value="once">Разовая'+(r==='once'?'<button class="period-link" data-action="period-picker">'+esc(monthLabel(draft.start)+' — '+monthLabel(draft.end))+' ▾</button>':'')+'<small>Создается на ограниченный период времени без повторений. Используется для обозначения крупной текущей задачи.</small></div>'+(r?nextButton():'')+futureSteps('repeat')+'</div>'
}
function valueMarkup(){
  if(draft.type==='logical')return '<div class="step-current"><h2 class="step-header">Значение</h2>'+[{id:'manual',name:'Заполняется вручную'},{id:'tasks',name:'По задачам',hint:'Цель выполнена, если выполнены все задачи'},{id:'subgoals',name:'По подцелям',hint:'Цель выполнена, если выполнены все подцели'}].map(o=>'<button class="choice" data-action="logical-value" data-value="'+o.id+'">'+o.name+(o.hint?'<small>'+o.hint+'</small>':'')+'</button>').join('')+futureSteps('value')+'</div>';
  const options=[['manual','Заполняется вручную'],['metric','Равно показателю'],['formula','По формуле']];
  return '<div class="step-current"><h2 class="step-header">Значение</h2>'+options.map(([key,name])=>'<button type="button" class="choice radio-choice" data-action="value" data-value="'+key+'" aria-pressed="'+(draft.value===key)+'"><span class="radio">'+(draft.value===key?img(asset.radio):'')+'</span><span>'+name+(key==='metric'&&draft.metric?' <span class="value-inline">: '+esc(draft.metric)+(draft.object?' ('+esc(draft.object)+')':'')+'</span>':'')+'</span></button>'+(key==='formula'&&draft.value==='formula'?'<div class="formula-box"><textarea data-field="formula" spellcheck="false" aria-label="Формула" placeholder="// Введите код">'+esc(draft.formula)+'</textarea><button class="expand" data-action="edit-formula" aria-label="Развернуть формулу">⛶</button></div><div class="dependencies"><button type="button" class="link" data-action="dependency">Зависит от... ＋</button>'+draft.depends.map(x=>'<span>'+esc(x)+'</span>').join('')+'</div>':'')).join('')+nextButton()+(error==='metric'?'<div class="error-text">Выберите показатель</div>':error==='formula'?'<div class="error-text">Введите формулу</div>':'')+futureSteps('value')+'</div>';
}
function interimMarkup(){return '<div class="step-current"><h2 class="step-header">Промежуточные итоги</h2>'+['month','quarter'].map(k=>'<button class="check-option" data-action="toggle-period" data-value="'+k+'" role="checkbox" aria-checked="'+draft.periods.includes(k)+'"><span class="box-check '+(draft.periods.includes(k)?'checked':'')+'">'+(draft.periods.includes(k)?img(asset.check):'')+'</span>'+labels[k]+'</button>').join('')+nextButton()+futureSteps('interim')+'</div>'}
function totalMarkup(){return '<div class="step-current"><h2 class="step-header">Итог по периодам</h2>'+['Суммировать','Среднее','Минимальное','Максимальное'].map(x=>'<button class="choice" data-action="total" data-value="'+x+'">'+x+'</button>').join('')+'</div>'}
function render(focusName=false){
  if(!draft)return;hidePopover();
  const group=draft.type==='group';
  $('wizard').innerHTML='<div class="wizard-head"><button class="parent" data-action="parent" title="Родительская цель">'+esc(draft.parent)+'</button><span class="spacer"></span>'+
  (draft.repeat&&!group?'<button class="due" data-action="due">'+esc(draft.due||'до 31.12')+'</button>'+img('83f4afd7ef73c4cd.svg'):'')+
  (!group?'<button class="owner" data-action="owner" title="Ответственный"><span class="owner-name">'+esc(draft.owner||'Ответственный')+'</span>'+(draft.owner==='Балдина Анна'?'<img src="assets/avatar.png" alt="">':'')+'</button>':'')+
  '<button class="save" type="button" data-action="save" title="Сохранить" aria-label="Сохранить">'+fontIcon('E75E',16)+'</button><button class="close" type="button" data-action="close" title="Закрыть" aria-label="Закрыть">'+closeIcon()+'</button></div>'+
  detailMarkup()+(group?'<div class="wizard-steps"><button class="link" data-action="group-period">Выбрать период</button>'+(draft.start&&draft.end?' <span class="link">'+esc(monthLabel(draft.start)+' — '+monthLabel(draft.end))+'</span>':'')+'</div>':'<div class="wizard-steps '+(step==='done'?'finished':'')+'">'+summary()+
    (step==='initial'?'<div class="step-current initial">'+nextButton()+futureSteps('initial')+'</div>':step==='repeat'?repeatMarkup():step==='value'?valueMarkup():step==='interim'?interimMarkup():step==='total'?totalMarkup():'')+'</div>');
  if(focusName)$('goalName')?.focus();
}
function advance(){
  error='';
  if(step==='initial'){if(!draft.name.trim()){error='name';render(true);return}step='repeat'}
  else if(step==='repeat'){if(!draft.repeat)return;step='value'}
  else if(step==='value'){
    if(draft.value==='metric'&&!draft.metric){error='metric';render();return}
    if(draft.value==='formula'&&!draft.formula.trim()){error='formula';render();return}
    step='interim'
  }else if(step==='interim'){step=draft.type!=='logical'&&draft.value!=='metric'&&draft.periods.length?'total':'done'}
  render();
}
function saveGoal(){
  if(!draft.name.trim()){step='initial';error='name';render(true);return}
  // The confirm button can save early; defaults are used for unfinished settings.
  if(draft.type!=='group'&&!draft.repeat)draft.repeat='regular';
  if(draft.value==='metric'&&!draft.metric){step='value';error='metric';render();return}
  if(draft.value==='formula'&&!draft.formula.trim()){step='value';error='formula';render();return}
  draft.name=draft.name.trim();draft.step='done';
  if(!draft.id){draft.id=Date.now().toString(36)+Math.random().toString(36).slice(2,6);goals.push(draft)}
  else goals=goals.map(g=>g.id===draft.id?draft:g);
  persist();if(draft.repeat==='regular')year=Math.max(year,Number(draft.startYear));else if(draft.repeat==='once')year=Number(draft.start.slice(0,4));
  closeAll();updateRegistry();showToast('Цель сохранена');
}
function showToast(msg){clearTimeout(toastTimer);$('toast').textContent=msg;$('toast').hidden=false;toastTimer=setTimeout(()=>$('toast').hidden=true,2200)}
function hidePopover(){pop=null;$('popover').hidden=true;$('popover').innerHTML='';closeMultiplier()}
function openPopover(anchor,html,width=220){
  hidePopover();const p=$('popover');p.style.width=width+'px';p.innerHTML=html;p.hidden=false;pop=anchor;
  const r=anchor.getBoundingClientRect(),body=p.getBoundingClientRect();
  let top=r.bottom+4;if(top+body.height>innerHeight-8&&r.top>=body.height+8)top=r.top-body.height-4;
  top=Math.max(8,Math.min(top,innerHeight-body.height-8));
  p.style.top=top+'px';p.style.left=Math.max(8,Math.min(r.left,innerWidth-width-8))+'px';
}
function optionList(items,action,selected=''){
  return items.map(x=>{const v=typeof x==='object'?x.name:x;return '<button class="list-option '+(selected===v?'selected':'')+'" data-action="'+action+'" data-value="'+esc(v)+'">'+esc(v)+(typeof x==='object'&&x.short?'<small class="option-comment">'+esc(x.short)+'</small>':'')+'</button>'}).join('');
}
function selectList(anchor,title,items,action,selected='',width=250){
  openPopover(anchor,'<h3>'+esc(title)+'</h3><input class="search-input" placeholder="Поиск" aria-label="Поиск"><div class="options">'+optionList(items,action,selected)+'</div>',width);
  $('popover').querySelector('.search-input').focus();
}
function monthPicker(anchor,kind='period'){
  openPopover(anchor,'<h3>Период действия</h3><label class="field">Начало<input type="month" id="periodStart" value="'+esc(draft.start)+'"></label><label class="field">Окончание<input type="month" id="periodEnd" value="'+esc(draft.end)+'"></label><div class="popup-actions"><button class="close" data-action="dismiss-pop">×</button><button class="save" data-action="apply-period" aria-label="Применить">'+fontIcon('E75E',16)+'</button></div>',270);
}
function metricPicker(anchor,forDependency=false){selectList(anchor,forDependency?'Зависит от':'Показатели',testMetrics,forDependency?'set-dependency':'set-metric',draft.metric,330)}
function openEditor(){
  hidePopover();dialog='formula';$('editorShade').hidden=false;$('editor').hidden=false;
  $('editor').innerHTML='<div class="editor-head"><span>Формула</span><div style="display:flex;align-items:center;gap:8px"><button class="save" data-action="apply-editor" aria-label="Сохранить формулу">'+fontIcon('E75E',16)+'</button><button class="close" data-action="close-editor">'+closeIcon()+'</button></div></div><textarea id="formulaEdit" spellcheck="false" aria-label="Редактировать формулу" placeholder="// Введите код">'+esc(draft.formula)+'</textarea><div class="dependencies">Зависит от '+draft.depends.map(x=>'<span>'+esc(x)+'</span>').join('')+'</div>';
  $('formulaEdit').focus();
}
function closeEditor(){$('editor').hidden=true;$('editorShade').hidden=true;dialog=''}
function perform(el){
 const a=el.dataset.action,v=el.dataset.value;
 if(a==='close'){closeAll();return}
 if(a==='start'){startGoal(el.dataset.type,el.dataset.mult);return}
 if(a==='mult-menu'){showMultiplier(el);return}
 if(a==='edit-goal'){const found=goals.find(x=>x.id===el.dataset.id);if(!found)return;draft=structuredClone(found);step='done';error='';pageMode='wizard';$('shade').hidden=false;$('wizard').hidden=false;render();return}
 if(a==='remove-goal'){if(confirm('Удалить цель?')){goals=goals.filter(x=>x.id!==el.dataset.id);persist();updateRegistry()}return}
 if(!draft)return;
 switch(a){
  case 'next':advance();break;
  case 'save':saveGoal();break;
  case 'goto':step=el.dataset.step;error='';render();break;
  case 'toggle-names':draft.showNames=!draft.showNames;render();break;
  case 'repeat':draft.repeat=v;render();break;
  case 'year-picker':openPopover(el,'<h3>С года</h3>'+optionList(Array.from({length:13},(_,i)=>String(year+3-i)),'set-year',String(draft.startYear)),130);break;
  case 'set-year':draft.startYear=Number(v);draft.start=v+'-01';draft.end=v+'-12';render();break;
  case 'period-picker':case 'group-period':monthPicker(el);break;
  case 'apply-period':{
    const start=$('periodStart').value,end=$('periodEnd').value;if(!start||!end||start>end){showToast('Проверьте период действия');break}draft.start=start;draft.end=end;if(draft.type==='group')draft.repeat='once';render();break
  }
  case 'due':openPopover(el,'<h3>Срок</h3><label class="field">Дата<input type="date" id="dueDate" value="'+esc(draft.dueDate||year+'-12-31')+'"></label><div class="popup-actions"><button class="save" data-action="apply-due" aria-label="Применить">'+fontIcon('E75E',16)+'</button></div>',210);break;
  case 'apply-due':{const t=$('dueDate').value;if(t){draft.dueDate=t;const [_,m,d]=t.split('-');draft.due='до '+d+'.'+m;}render();break;}
  case 'logical-value':draft.value=v;step='interim';render();break;
  case 'value':draft.value=v;error='';render();if(v==='metric')metricPicker($('wizard').querySelector('[data-action="value"][data-value="metric"]'));if(v==='formula')$('wizard').querySelector('[data-field="formula"]').focus();break;
  case 'toggle-period':draft.periods=draft.periods.includes(v)?draft.periods.filter(x=>x!==v):[...draft.periods,v];render();break;
  case 'total':draft.total=v;step='done';render();break;
  case 'parent':selectList(el,'Цели',['ЦЕЛЬ КОМПАНИИ',...goals.filter(g=>g.id!==draft.id).map(g=>g.name)],'set-parent',draft.parent,290);break;
  case 'set-parent':draft.parent=v;render();break;
  case 'choose-name':selectList(el,'Цели',['Финансовый результат','Увеличить объем продаж','Сократить издержки','Повысить удовлетворенность клиентов',...goals.map(g=>g.name)],'set-name','',310);break;
  case 'set-name':draft.name=v;autoNames();error='';render();break;
  case 'owner':selectList(el,'Ответственный',testPeople,'set-owner',draft.owner,270);break;
  case 'set-owner':draft.owner=v;render();break;
  case 'set-metric':draft.metric=v;draft.object='';openPopover($('wizard').querySelector('[data-action="value"][data-value="metric"]'),'<h3>Объект</h3>'+optionList(['Все объекты','1-й дивизион','2-й дивизион','Отдел продаж'],'set-object'),240);break;
  case 'set-object':draft.object=v==='Все объекты'?'':v;render();break;
  case 'dependency':metricPicker(el,true);break;
  case 'set-dependency':if(!draft.depends.includes(v))draft.depends.push(v);render();break;
  case 'edit-formula':openEditor();break;
  case 'apply-editor':draft.formula=$('formulaEdit').value;closeEditor();render();break;
  case 'close-editor':closeEditor();break;
  case 'trend':openPopover(el,'<button class="list-option '+(draft.trend==='more'?'selected':'')+'" data-action="set-trend" data-value="more">'+trendIcon(true)+'　Больше</button><button class="list-option '+(draft.trend==='less'?'selected':'')+'" data-action="set-trend" data-value="less">'+trendIcon(false)+'　Меньше</button>',160);break;
  case 'set-trend':draft.trend=v;render();break;
  case 'change-unit':openPopover(el,optionList(units.filter(u=>u.id!=='logical').map(u=>u.title),'set-unit',selectedUnit().title)+'<hr class="unit-divider">'+optionList(multipliers,'set-mult',draft.multiplier||'полный формат'),180);break;
  case 'set-unit':draft.type=units.find(u=>u.title===v).id;if(!selectedUnit().multi)draft.multiplier='';render();break;
  case 'set-mult':draft.multiplier=v==='полный формат'?'':v;render();break;
  case 'thresholds':openPopover(el,'<h3>Пороги</h3><label class="field">Критическое значение<input id="badValue" inputmode="decimal" value="'+esc(draft.bad)+'" placeholder="0"></label><label class="field">Целевое значение<input id="goodValue" inputmode="decimal" value="'+esc(draft.good||draft.plan)+'" placeholder="0"></label><div class="popup-actions"><button class="link" data-action="clear-thresholds">Удалить</button><button class="save" data-action="apply-thresholds" aria-label="Применить">'+fontIcon('E75E',16)+'</button></div>',245);break;
  case 'apply-thresholds':draft.bad=$('badValue').value;draft.good=$('goodValue').value;draft.thresholds=true;render();break;
  case 'clear-thresholds':draft.thresholds=false;draft.bad='';draft.good='';render();break;
  case 'dismiss-pop':hidePopover();break;
 }
}
function autoNames(){
 const words=draft.name.trim().split(/\s+/).filter(Boolean);
 if(!draft.nameCustom)draft.shortName=words.slice(0,3).join(' ').slice(0,40);
 if(!draft.serviceCustom)draft.serviceName=words.map(w=>w.charAt(0).toUpperCase()+w.slice(1)).join('').replace(/[^\p{L}\p{N}_]/gu,'').slice(0,40);
 if($('shortName'))$('shortName').value=draft.shortName;if($('serviceName'))$('serviceName').value=draft.serviceName;
}
document.addEventListener('input',e=>{
 const el=e.target;if(el.matches('.search-input')){const q=el.value.toLowerCase();$('popover').querySelectorAll('.options button').forEach(b=>b.hidden=!b.textContent.toLowerCase().includes(q));return}
 if(!draft||!el.dataset.field)return;
 const field=el.dataset.field;draft[field]=el.value;
 if(field==='name'){autoNames();if(error==='name'){error='';el.parentElement.classList.remove('error');$('wizard').querySelector('.error-text')?.remove()}}
 if(field==='shortName')draft.nameCustom=true;if(field==='serviceName')draft.serviceCustom=true;
});
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-action]');if(el){e.stopPropagation();perform(el);return}
 if(pop&&!e.target.closest('#popover')&&!e.target.closest('#editor'))hidePopover();
 if(e.target===$('shade')){if(pageMode==='menu')closeAll();else if(pageMode==='wizard')hidePopover()}
 if(pageMode==='menu'&&!e.target.closest('#unitMenu'))closeMultiplier();
});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'){if(dialog)closeEditor();else if(pop||document.querySelector('.mult-menu'))hidePopover();else if(pageMode!=='closed')closeAll();return}
 if((e.key==='Enter'||e.key===' ')&&e.target.getAttribute('role')==='button'&&e.target.dataset.action&&!e.target.matches('button')){e.preventDefault();perform(e.target)}
 if(e.key==='Enter'&&e.target.id==='goalName'){e.preventDefault();if(step==='initial')advance()}
});
$('addGoal').addEventListener('click',showMenu);$('startGoal').addEventListener('click',showMenu);
$('prevYear').addEventListener('click',()=>{year--;updateRegistry()});$('nextYear').addEventListener('click',()=>{year++;updateRegistry()});
window.addEventListener('resize',()=>{if(pop)hidePopover()});
updateRegistry();
