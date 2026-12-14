'use strict';
const $=id=>document.getElementById(id);
const dialog=document.querySelector('dialog');
const formats={short:'Короткая команда',system:'Системный промпт',template:'Шаблон',workflow:'Сценарий',meta:'Метапромпт',media:'Визуал'};
const normalize=s=>s.toLowerCase().replace(/ё/g,'е').replace(/\s+/g,' ').trim();
const label=n=>n+' '+(n%10===1&&n%100!==11?'промпт':n%10>=2&&n%10<=4&&!(n%100>=12&&n%100<=14)?'промпта':'промптов');
function el(tag,txt,parent){const e=document.createElement(tag);e.textContent=txt;parent.append(e);return e}
let timer;
function notify(msg){
 const t=$('toast');(dialog.open?dialog:document.body).append(t);t.textContent=msg;
 clearTimeout(timer);timer=setTimeout(()=>t.textContent='',2400)
}
async function copy(str,link=false){
 let done=false;
 try{await navigator.clipboard.writeText(str);done=true}catch{
  const input=el('textarea',str,dialog.open?dialog:document.body);
  input.style.cssText='position:fixed;left:0;top:0;opacity:0';input.select();
  try{done=document.execCommand('copy')}catch{}input.remove();
 }
 if(done)notify(link?'Ссылка скопирована':'Промпт скопирован');
 else {if(!link&&dialog.open){const r=document.createRange();r.selectNodeContents($('text'));getSelection().removeAllRanges();getSelection().addRange(r)}
 notify(link?'Скопируйте адрес из браузера':'Копирование недоступно. Выделите текст вручную.')}
}
async function init(){
 const offline=$('offline');
 const [data,texts]=offline?JSON.parse(offline.textContent):await Promise.all(['index','library'].map(async f=>{
  const r=await fetch('./prompts/'+f+'.json?v=114b');if(!r.ok)throw Error('Загрузка');return r.json()
 }));
 const {items,categories}=data, byId=new Map(items.map(x=>[x.id,x]));
 if(!items.length||items.some(x=>!texts[x.id]))throw Error('Данные');
 const key='lenar-bookmarks-v1'+(offline?'-private':'');
 let saved=new Set(),only=false,limit=12,current=null,innerLink=false;
 try{saved=new Set(JSON.parse(localStorage.getItem(key)||'[]').filter(id=>byId.has(id)))}catch{}
 const names=items.map(x=>normalize([x.name,x.source||'',x.desc,...x.tools.flatMap(t=>[t.name,t.purpose]),...x.kb.map(k=>k.field),categories[x.category],formats[x.format],...x.tags].join(' ')));
 const search=items.map(x=>normalize(texts[x.id]));
 const controls=['format','tag','lang','kb','tools','ready'];
 function options(id,list,dict){
  const node=$(id);for(const v of [...new Set(list)].sort((a,b)=>a.localeCompare(b,'ru')))node.add(new Option(dict?.[v]||v,v));
  node.parentElement.hidden=node.options.length<3
 }
 options('format',items.map(x=>x.format),formats);
 options('lang',items.map(x=>x.lang),{ru:'Русский',en:'Английский'});
 options('tag',items.flatMap(x=>x.tags));
 for(const f of ['kb','tools'])$(f).parentElement.hidden=!items.some(x=>x[f].length);
 if(offline){
  $('back').replaceWith(Object.assign(document.createElement('span'),{textContent:'Личный экземпляр'}));
  $('link').hidden=true;
  $('intro').textContent=label(items.length)+' в 12 разделах. Поиск и копирование работают без интернета.';
 }
 function mark(btn,x){
  const yes=saved.has(x.id),action=yes?'Убрать из избранного':'Добавить в избранное';
  btn.setAttribute('aria-pressed',yes);btn.title=action;btn.setAttribute('aria-label',action+' · '+x.name);
  btn.onclick=()=>{
   if(yes)saved.delete(x.id);else saved.add(x.id);
   try{localStorage.setItem(key,JSON.stringify([...saved]))}catch{notify('Избранное доступно до закрытия страницы')}
   if(dialog.open)mark($('mark'),current);
   if(only)render();else{mark(btn,x);$('total').textContent=saved.size;document.querySelectorAll('article').forEach(a=>{if(a.dataset.id===x.id)mark(a.querySelector('.bookmark'),x)})}
  };
 }
 const section=$('section'),nav=$('nav');
 const groups=[['','Все разделы'],...categories.map((name,i)=>[String(i),name]).filter(([i])=>items.some(x=>x.category===+i))];
 for(const [v,t] of groups){
  section.add(new Option(t,v));const b=el('button',t,nav);el('span','',b);b.onclick=()=>{section.value=v;refresh()}
 }
 function meta(x){return [formats[x.format],x.lang.toUpperCase(),x.size.toLocaleString('ru')+' зн.',x.kb.length?'Справочник':'',x.tools.length?'Инструменты':'',x.tools.length||x.kb.length?'':(x.featured?'Выбор автора':'')].filter(Boolean).join(' · ')}
 function render(){
  const words=normalize($('q').value).split(' ').filter(Boolean);
  const v=Object.fromEntries(controls.map(f=>[f,$(f).value]));
  const filters=Object.values(v).filter(Boolean).length;
  $('filters').querySelector('span').textContent='Фильтры'+(filters?' · '+filters:'');
  $('filters').classList.toggle('on',filters>0);
  $('reset').hidden=!(only||section.value||words.length||filters);
  $('total').textContent=saved.size;$('saved').setAttribute('aria-pressed',only);
  const hit=[],deep=[];
  items.forEach((x,i)=>{
   if(only&&!saved.has(x.id)||v.format&&v.format!==x.format||v.lang&&v.lang!==x.lang||v.tag&&!x.tags.includes(v.tag)||v.ready==='simple'&&(x.tools.length||x.kb.length)||v.ready==='featured'&&!x.featured)return;
   if(['kb','tools'].some(f=>v[f]&&!!x[f].length!==(v[f]==='yes')))return;
   if(words.every(w=>names[i].includes(w)))hit.push(x);
   else if(words.every(w=>names[i].includes(w)||search[i].includes(w)))deep.push(x)
  });
  const result=hit.concat(deep);
  groups.forEach(([id,t],i)=>{
   const n=id===''?result.length:result.filter(x=>x.category===+id).length;
   const b=nav.children[i];b.lastChild.textContent=n;b.classList.toggle('active',section.value===id);
   b.setAttribute('aria-pressed',section.value===id);section.options[i].textContent=t+' · '+n
  });
  const rows=result.filter(x=>section.value===''||x.category===+section.value);
  $('count').textContent=(only?'В избранном · ':'')+label(rows.length);
  const grid=$('grid');grid.replaceChildren();
  for(const x of rows.slice(0,limit)){
   const a=$('tpl').content.firstElementChild.cloneNode(true),find=s=>a.querySelector(s);a.dataset.id=x.id;
   find('.eyebrow').textContent=categories[x.category];find('.open').textContent=x.name;
   if(x.desc)find('p').textContent=x.desc;else find('p').remove();
   find('small').textContent=meta(x);mark(find('.bookmark'),x);
   find('.view').onclick=find('.open').onclick=()=>openItem(x);
   find('.copy').onclick=()=>copy(texts[x.id]);grid.append(a)
  }
  if(!rows.length)el('p',only&&!saved.size?'Нажмите на закладку в карточке, чтобы сохранить промпт на этом устройстве.':'Совпадений нет. Попробуйте другой запрос или сбросьте фильтры.',grid).className='empty';
  $('more').hidden=rows.length<=limit; $('more').textContent='Показать еще '+Math.max(0,Math.min(12,rows.length-limit))+' · '+Math.min(rows.length,limit)+' из '+rows.length;
 }
 function refresh(){limit=12;render()}
 let pending;
 $('q').oninput=()=>{clearTimeout(pending);pending=setTimeout(refresh,100)};
 for(const id of controls.concat('section'))$(id).onchange=refresh;
 $('reset').onclick=()=>{only=false;for(const id of controls.concat('section','q'))$(id).value='';refresh()};
 $('filters').onclick=()=>{$('panel').hidden=!$('panel').hidden;$('filters').setAttribute('aria-expanded',!$('panel').hidden)};
 $('saved').onclick=()=>{only=!only;refresh()};
 $('more').onclick=()=>{const prev=limit;limit+=12;render();$('grid').children[prev]?.querySelector('.open').focus({preventScroll:true})};
 function openItem(x){
  if(!offline){
   if(!dialog.open){history.pushState(null,'','#'+x.id);innerLink=true}
   else history.replaceState(null,'','#'+x.id)
  }
  show(x)
 }
 function show(x){
  current=x;$('heading').textContent=x.name;$('sectionName').textContent=categories[x.category];
  $('meta').textContent=meta(x);$('text').textContent=texts[x.id];mark($('mark'),x);
  const help=$('help');help.replaceChildren();
  if(x.edited)el('p','Адаптированный шаблон. Замените примеры и поля в скобках своими данными.',help);
  else if(/\{\{[^}]+\}\}/.test(texts[x.id]))el('p','Замените поля в двойных фигурных скобках своими данными.',help);
  if(x.kb.length||x.tools.length){
   const d=el('details','',help);el('summary','Что подключить перед запуском',d);
   for(const k of x.kb)el('p',k.field+' · '+k.instruction.replace(' Не вставляйте в каталог сайта клиентские материалы.',''),d);
   for(const t of x.tools)el('p',[t.name,t.purpose,t.description].filter(Boolean).join(' · '),d);
   el('p','Укажите свои данные и настройте вызовы в вашем ИИ-сервисе. Сайт их не выполняет.',d)
  }
  const rel=$('related');rel.replaceChildren();
  if(x.related.length)el('div','Похожие промпты',rel).className='kicker';
  for(const id of x.related){const y=byId.get(id);if(y)el('button',y.name+' →',rel).onclick=()=>openItem(y)}
  if(!dialog.open)dialog.showModal();$('reader').scrollTop=0;$('dismiss').focus({preventScroll:true});
 }
 function close(){
  dialog.close();if(offline)return;
  if(innerLink){innerLink=false;history.back()}else history.replaceState(null,'',location.pathname+location.search)
 }
 function route(){
  const x=byId.get(location.hash.slice(1));
  if(x)show(x);else{innerLink=false;if(dialog.open)dialog.close()}
 }
 $('copyText').onclick=()=>copy(texts[current.id]);$('link').onclick=()=>copy(location.href,true);
 $('dismiss').onclick=close;dialog.oncancel=e=>{e.preventDefault();close()};
 dialog.onclick=e=>{if(e.target===dialog)close()};
 refresh();if(!offline){window.addEventListener('hashchange',route);route()}
}
init().catch(e=>{console.error(e);$('count').textContent='Не удалось открыть каталог.';el('button','Загрузить еще раз',$('grid')).onclick=()=>location.reload()});
