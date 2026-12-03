import {
  SHAPE_SCHEMES,loadShapeCourse,loadShapeProgress,selectShapeItem,gradeShapeItem,
  clearShapeCorrection,shapeStageStats,shapeAnswerMatches,exportShapeProgress,importShapeProgress,
} from './shape-course.mjs';

const escapeText=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const number=value=>Number(value).toLocaleString('zh-CN');
const app=document.querySelector('#app');
const schemes=[{id:'xiaoming',name:'潇明',group:'宇浩'},...SHAPE_SCHEMES];
const infoFor=id=>schemes.find(row=>row.id===id);
const option=(value,label,selected)=>`<option value="${escapeText(value)}"${selected?' selected':''}>${escapeText(label)}</option>`;
const arrow='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 10 5 5 5-5"/></svg>';
function css(){
  if(document.querySelector('[data-shape-style]'))return;
  const link=document.createElement('link');link.rel='stylesheet';link.href=new URL('./shape.css',import.meta.url).href;
  link.dataset.shapeStyle='';document.head.append(link);
}
function schemeUrl(id){
  const url=new URL(location.href);url.search='';url.hash='';url.searchParams.set('scheme',id);return url.href;
}
function remember(key,value){try{localStorage.setItem(key,value);}catch{}}
function recall(key){try{return localStorage.getItem(key);}catch{return null;}}
function modal(title,content,opener,onClose){
  const dialog=document.createElement('dialog');
  dialog.className='shape-dialog';dialog.setAttribute('aria-labelledby','shape-dialog-title');
  dialog.innerHTML=`<div class="shape-dialog-head"><h2 id="shape-dialog-title">${escapeText(title)}</h2><button type="button" class="quiet-button" data-close>关闭</button></div>${content}`;
  (document.querySelector('#modal-root')||document.body).append(dialog);
  dialog.querySelector('[data-close]').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('keydown',event=>event.stopPropagation());
  dialog.addEventListener('close',()=>{dialog.remove();if(opener?.isConnected)opener.focus({preventScroll:true});onClose?.();},{once:true});
  dialog.showModal();return dialog;
}
export function openSchemePicker(current,opener,onClose){
  css();
  if(document.querySelector('dialog.shape-dialog[open]'))return;
  const groups=new Map();
  for(const row of schemes){if(!groups.has(row.group))groups.set(row.group,[]);groups.get(row.group).push(row);}
  const content=[...groups].map(([group,rows])=>`<fieldset class="scheme-list"><legend>${escapeText(group)}</legend>${rows.map(row=>`<a class="scheme-choice" data-scheme="${escapeText(row.id)}" href="${escapeText(schemeUrl(row.id))}"${row.id===current?' aria-current="true"':''}><span>${escapeText(row.name)}</span>${row.id===current?'<small>主修中</small>':''}</a>`).join('')}</fieldset>`).join('');
  const dialog=modal('选择主修方案',content,opener,onClose);
  dialog.addEventListener('click',event=>{
    const link=event.target.closest('a[data-scheme]');if(!link||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
    if(link.dataset.scheme===current){event.preventDefault();dialog.close();return;}
    remember('shape-study-scheme',link.dataset.scheme);
  });
}
const pageSize=18;
let scheme,course,progress,stage,item,view,phase,freeCard,busy=false;
let hinted=0,search='',page=1,feedback='',lastRating='',suspended=null;
let restoreBlocked=false,resumeStage,queuedInput='';
const input=()=>document.querySelector('#shape-input');
const activeStages=()=>course.stages.filter(entry=>entry.items.length);
const stageById=id=>activeStages().find(entry=>entry.id===id);
const currentStats=()=>shapeStageStats(course,stage.id,progress);
const params=()=>new URL(location.href).searchParams;
function writeRoute(push,overrides={}){
  const url=new URL(schemeUrl(scheme.id));
  const state={view,stage:stage?.id,search,page,...overrides};
  if(state.view!=='practice')url.searchParams.set('view',state.view);
  if(state.stage)url.searchParams.set('stage',state.stage);
  if(state.view==='library'){
    if(state.search)url.searchParams.set('q',state.search);
    if(state.page>1)url.searchParams.set('page',state.page);
  }
  if(url.href!==location.href)history[push?'pushState':'replaceState'](null,'',url);
}
function setTheme(){
  const html=document.documentElement;
  html.dataset.theme=html.dataset.theme==='dark'?'light':'dark';remember('xiaoming-theme',html.dataset.theme);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content',html.dataset.theme==='light'?'#f3f4f1':'#1e2327');
  const button=document.querySelector('[data-shape-action="theme"]');
  if(button)button.textContent=html.dataset.theme==='dark'?'浅色':'深色';
}
function header(){
  return `<header class="shape-header"><button class="brand scheme-brand" data-action="choose-scheme" aria-label="切换主修方案，当前为${escapeText(scheme.name)}" aria-haspopup="dialog"><strong>${escapeText(scheme.name)}</strong>${arrow}</button><nav aria-label="学习导航">${[['practice','练习'],['library','课程'],['progress','进度']].map(([name,title])=>`<button data-shape-view="${name}"${view===name?' aria-current="page"':''}>${title}</button>`).join('')}</nav><button class="quiet-button shape-theme" data-shape-action="theme">${document.documentElement.dataset.theme==='dark'?'浅色':'深色'}</button></header>`;
}
function stageSelect(){
  return `<label class="shape-stage-label" for="shape-stage">练习内容</label><select id="shape-stage">${activeStages().map(entry=>option(entry.id,entry.name,stage===entry)).join('')}</select>`;
}
function chapterBar(){
  const counts=currentStats();
  return `<div class="shape-chapter"><div>${stageSelect()}</div><span id="shape-counts">已练 ${number(counts.learned)} / ${number(counts.total)}</span></div>`;
}
function partMarkup(part){
  if(part.src)return `<img class="shape-root-image" src="${escapeText(part.src)}" width="${Number(part.width)}" height="${Number(part.height)}" alt="${escapeText(part.text||'字根')}">`;
  return `<span class="root-font" translate="no">${escapeText(part.text)}</span>`;
}
function targetMarkup(card){
  if(card.promptImage)return partMarkup({...card.promptImage,text:card.example?'「'+card.example+'」所用的字根':'字根图'});
  return `<span class="root-font" translate="no">${escapeText(card.text)}</span>`;
}
function splitMarkup(card){
  if(!card.parts?.length)return '';
  return `<div class="shape-components" aria-label="拆分顺序">${card.parts.map(part=>`<span class="shape-part">${partMarkup(part)}${part.code?`<small>${escapeText(part.code)}</small>`:''}</span>`).join('')}</div>`;
}
function stageHelp(){
  return item.type==='root'?'看字根，输入对应键码。':item.type==='word'?'按本方案的取码规则输入词语。':'按拆分顺序输入这个字的编码。';
}
function focusCode(){if(view==='practice'&&item)input()?.focus({preventScroll:true});}
function getPending(){
  const pending=progress.pending;if(!pending)return null;
  const group=stageById(pending.stageId);
  const card=group?.items.find(row=>row.id===pending.itemId);
  return card?{group,card}:null;
}
function chooseItem(){
  freeCard=false;hinted=0;feedback='';lastRating='';suspended=null;
  const pending=getPending();
  if(pending){stage=pending.group;item=pending.card;phase='correction';return;}
  item=selectShapeItem(course,stage.id,progress);
  phase=item&&!Object.hasOwn(progress.cards,item.id)?'guided':'recall';
}
function saveDraft(){
  if(view==='practice'&&item)suspended={stageId:stage.id,item,phase,value:input()?.value||'',freeCard,hinted,feedback,lastRating};
}
function restoreDraft(){
  if(suspended?.stageId!==stage.id){chooseItem();return;}
  ({item,phase,freeCard,hinted,feedback,lastRating}=suspended);
}
function practice(){
  return `<main id="main-content" class="shape-main shape-practice">${chapterBar()}<section class="shape-exercise" aria-label="编码练习"><div id="shape-card"></div><form id="shape-answer" autocomplete="off"><label class="sr-only" for="shape-input">输入编码</label><input id="shape-input" type="text" spellcheck="false" autocorrect="off" autocapitalize="none" enterkeyhint="done" placeholder="输入编码" aria-describedby="shape-message"><button type="submit" class="sr-only">提交</button></form><div id="shape-message" role="status"></div></section><div class="shape-actions"></div></main>`;
}
function updateCard(focus=false){
  const card=document.querySelector('#shape-card'),field=input();if(!card||!field)return;
  const actions=document.querySelector('.shape-actions');
  card.dataset.itemType=item?.type||'';
  const counters=currentStats();document.querySelector('#shape-counts').textContent=`已练 ${number(counters.learned)} / ${number(counters.total)}`;
  if(!item){
    card.innerHTML='<h1>本阶段已练完</h1><p>到期的题目会回到这里，也可以在课程中选题练习。</p>';
    field.form.hidden=true;
    const next=activeStages()[activeStages().indexOf(stage)+1];
    actions.innerHTML=(next?`<button class="solid-button" data-next-stage="${escapeText(next.id)}">进入${escapeText(next.name)}</button>`:'')+'<button class="plain-button" data-shape-view="library">查看课程</button>';return;
  }
  field.form.hidden=false;field.readOnly=restoreBlocked;
  field.inputMode=/^[0-9]+$/.test(item.code)?'numeric':'text';
  const show=phase==='guided'||phase==='correction';
  const displayed=show?item.code:hinted?item.code.slice(0,hinted):'';
  const cue=freeCard?'自由练习':phase==='guided'?'初识':phase==='correction'?'订正':'独立回忆';
  const lessonType=stageById(item.type)?.name||stage.name;
  const caption=item.promptImage&&item.example?`<small>例字 · ${escapeText(item.example)}</small>`:'';
  card.innerHTML=`<div class="shape-kind">${cue} · ${escapeText(lessonType)}</div><h1 class="shape-target" data-length="${item.promptImage?1:Math.min([...item.text].length,5)}">${targetMarkup(item)}</h1>${caption}${show&&item.type!=='root'?splitMarkup(item):''}<div class="shape-code" translate="no" aria-label="编码">${[...item.code].map((c,i)=>`<span class="${i<displayed.length?'shown':'missing'}">${i<displayed.length?escapeText(c):'·'}</span>`).join('')}</div>`;
  actions.innerHTML=`<button type="button" class="quiet-button" data-shape-action="hint"${busy||show?' disabled':''}>下一码</button><button type="button" class="quiet-button" data-shape-action="answer"${busy?' disabled':''}>${show?'取码说明':'查看答案'}</button>${freeCard?'<button class="quiet-button" data-shape-view="library">返回课程</button>':'<button class="quiet-button" data-shape-action="pause">暂停</button>'}`;
  document.querySelector('#shape-message').textContent=feedback||(phase==='correction'?'照着完整编码订正':phase==='guided'?(item.note||stageHelp()):'');
  field.setAttribute('aria-invalid',String(phase==='correction'&&!!lastRating));
  if(focus)focusCode();
}
function library(){
  return `<main id="main-content" class="shape-main shape-library"><h1>课程</h1>${chapterBar()}<label for="shape-search" class="sr-only">查字、词或编码</label><input id="shape-search" type="search" value="${escapeText(search)}" placeholder="查字、词或编码" autocomplete="off"><div id="shape-results"></div></main>`;
}
function showResults(){
  const query=search.trim().toLowerCase();
  const matches=query?stage.items.filter(row=>row.text.toLowerCase().includes(query)||row.code.toLowerCase().startsWith(query)||row.example?.includes(query)):stage.items;
  const pages=Math.max(1,Math.ceil(matches.length/pageSize));page=Math.min(page,pages);
  const slice=matches.slice((page-1)*pageSize,page*pageSize);
  document.querySelector('#shape-results').innerHTML=`<p class="shape-result-count">共 ${number(matches.length)} 项</p>${slice.length?`<ul class="shape-rows">${slice.map(row=>`<li><button class="shape-row" data-card-id="${escapeText(row.id)}"><span class="shape-row-target">${targetMarkup(row)}${row.promptImage&&row.example?`<small>例字 · ${escapeText(row.example)}</small>`:''}</span><span class="shape-row-code">${escapeText(row.code)}</span><span class="shape-row-open">练习 <span aria-hidden="true">›</span></span></button></li>`).join('')}</ul>`:'<p>这一阶段没有匹配项。可以换个字、编码或阶段。</p>'}${pages>1?`<nav class="shape-pages" aria-label="课程分页"><button class="plain-button" data-shape-action="prev"${page===1?' disabled':''}>上一页</button><span>${number(page)} / ${number(pages)}</span><button class="plain-button" data-shape-action="next"${page===pages?' disabled':''}>下一页</button></nav>`:''}`;
}
function progressPage(){
  const combined=stageById('guided')&&shapeStageStats(course,'guided',progress);
  const stages=activeStages().filter(row=>row.id!=='guided').map(row=>{
    const stats=shapeStageStats(course,row.id,progress);
    return `<tr><th scope="row">${escapeText(row.name)}</th><td>${number(stats.learned)} / ${number(stats.total)}</td><td>${number(stats.due)}</td></tr>`;
  }).join('');
  return `<main id="main-content" class="shape-main shape-progress"><h1>学习进度</h1><p>${escapeText(scheme.name)} · <a href="${escapeText(course.source)}" target="_blank" rel="noopener noreferrer">方案资料</a></p>${combined?`<p>已练 ${number(combined.learned)} 项，共 ${number(combined.total)} 项。当前到期 ${number(combined.due)} 项。</p>`:''}<table><thead><tr><th scope="col">阶段</th><th scope="col">已练 / 全部</th><th scope="col">到期</th></tr></thead><tbody>${stages}</tbody></table><h2>备份与恢复</h2><p>备份保存本方案的练习记录。换设备时可在相同方案中恢复。</p><div class="shape-actions"><button class="plain-button" data-shape-action="export">导出进度</button><button class="plain-button" data-shape-action="import">导入进度</button><input id="shape-backup" type="file" accept=".json,application/json" hidden></div><p id="shape-storage-message" role="status"></p></main>`;
}
function draw({focus=false}={}){
  document.title=scheme.name+' · 形码习字';
  app.innerHTML=`<div class="shape-workspace">${header()}${view==='practice'?practice():view==='library'?library():progressPage()}</div>`;
  if(view==='library')showResults();
  if(view==='practice'){
    updateCard(focus);
    if(suspended?.stageId===stage.id&&suspended.item===item)input().value=suspended.value;
  }
}
function navigate(next,push=true){
  if(busy||restoreBlocked)return;
  if(view==='practice')saveDraft();
  view=next;
  if(view==='practice')restoreDraft();
  draw({focus:view==='practice'});writeRoute(push);window.scrollTo(0,0);
}
function details(opener){
  if(!item)return;
  const caption=item.example&&(!item.promptImage||item.example!==item.text)?`<p>例字 · ${escapeText(item.example)}</p>`:'';
  const notes=item.note?`<p>${escapeText(item.note)}</p>`:'';
  modal('取码说明',`<div class="shape-detail-glyph"${item.type==='root'?' data-root':''}>${targetMarkup(item)} <code>${escapeText(item.code)}</code></div>${splitMarkup(item)}${caption}${notes}`,opener,focusCode);
}
async function recover(error){
  if(error?.name==='ProgressConflictError'){
    try{progress=await loadShapeProgress(scheme.id);chooseItem();feedback='已同步另一页面的进度。';draw({focus:true});return;}catch{}
  }
  restoreBlocked=true;feedback='进度未能保存。请重试以恢复练习。';
  if(view==='practice'){updateCard();document.querySelector('.shape-actions').innerHTML='<button class="plain-button" data-shape-action="retry">重试</button>';}
  else document.querySelector('#shape-storage-message').textContent=feedback;
}
async function submit(answer,reveal=false){
  if(!item||busy||restoreBlocked)return;
  const field=input();
  const correct=!reveal&&shapeAnswerMatches(item,answer);
  if(phase==='correction'&&!correct){
    feedback='请照着完整编码订正';updateCard(true);field.select();return;
  }
  busy=true;queuedInput='';field.value='';
  try{
    if(!correct){
      if(!freeCard)progress=await gradeShapeItem(scheme.id,item,'again',{stageId:stage.id,expectedRevision:progress.revision});
      phase='correction';lastRating='again';feedback=reveal?'看过答案后，请输入一次完整编码。':'编码有误，请照着订正。';
      field.value='';updateCard();return;
    }
    if(freeCard){view='library';suspended=null;freeCard=false;draw();writeRoute(false);return;}
    if(phase==='correction'){
      progress=await clearShapeCorrection(scheme.id,progress);
      if(resumeStage)stage=stageById(resumeStage)||stage;
      resumeStage=null;
    }
    else progress=await gradeShapeItem(scheme.id,item,phase==='guided'||hinted?'hard':'good',{stageId:stage.id,expectedRevision:progress.revision});
    const previousStage=document.querySelector('#shape-stage').value;
    chooseItem();
    if(previousStage!==stage.id){draw();writeRoute(false);}else{field.value='';updateCard();}
  }catch(error){await recover(error);}
  finally{
    busy=false;
    if(view==='practice'&&!restoreBlocked){
      updateCard(true);
      // Keep the same editable field while IndexedDB commits so the mobile keyboard stays open.
      // Keystrokes arriving during a successful grade belong to the next question.
      if(correct&&item&&queuedInput){
        const buffered=queuedInput;queuedInput='';input().value=buffered;
        if(buffered.length>=item.code.length)void submit(buffered);
      }
    }
  }
}
function routeSettings(){
  const query=params();view=['library','progress'].includes(query.get('view'))?query.get('view'):'practice';
  stage=stageById(query.get('stage'))||stageById(recall('shape-study-stage:'+scheme.id))||activeStages()[0];
  search=(query.get('q')||'').slice(0,500);
  page=Math.max(1,Number.parseInt(query.get('page'),10)||1);
  if(view==='practice')chooseItem();
}
async function load(){
  const name=scheme.name;
  app.innerHTML=`<main id="main-content" class="loading"><div class="brand-symbol">习</div><h1 id="shape-loading" role="status">正在打开${escapeText(name)}课程…</h1><progress id="shape-download" max="100" aria-label="课程下载进度" hidden></progress><button class="quiet-button" data-action="choose-scheme">切换主修方案</button></main>`;
  try{
    const onStatus=status=>{
      const meter=document.querySelector('#shape-download');
      if(meter&&status.total&&status.phase==='downloading'){meter.hidden=false;meter.value=100*status.received/status.total;}
    };
    [course,progress]=await Promise.all([loadShapeCourse(scheme.id,{onStatus}),loadShapeProgress(scheme.id)]);
    if(!activeStages().length)throw Error('Empty course');
    restoreBlocked=false;routeSettings();draw({focus:view==='practice'&&matchMedia('(pointer:fine)').matches});writeRoute(false);
  }catch(error){
    console.error('Shape course failed to open',error);
    app.innerHTML=`<main id="main-content" class="loading"><h1>${escapeText(name)}课程暂时无法打开</h1><p>请检查网络和浏览器的存储权限，然后重试。</p><button class="solid-button" data-shape-action="retry">重试</button><button class="quiet-button" data-action="choose-scheme">切换主修方案</button></main>`;
  }
}
function pause(opener){
  const dialog=modal('已暂停',`<p>${escapeText(scheme.name)} · ${escapeText(stage.name)}</p><div class="shape-actions"><button type="button" class="solid-button" data-return>继续练习</button><button type="button" class="plain-button" data-library>查看课程</button></div>`,opener,focusCode);
  dialog.querySelector('[data-return]').addEventListener('click',()=>dialog.close());
  dialog.querySelector('[data-library]').addEventListener('click',()=>{dialog.close();navigate('library');});
}
function hint(){
  if(!item||phase!=='recall')return;
  hinted=Math.min(item.code.length,Math.max(hinted,input().value.length)+1);updateCard(true);
}
async function exportBackup(){
  const msg=document.querySelector('#shape-storage-message');
  try{
    const backup=await exportShapeProgress(scheme.id);
    const url=URL.createObjectURL(new Blob([JSON.stringify(backup)],{type:'application/json'}));
    const link=document.createElement('a');link.href=url;link.download=`形码习字-${scheme.id}-${new Date().toISOString().slice(0,10)}.json`;
    link.click();setTimeout(()=>URL.revokeObjectURL(url),1500);msg.textContent='已生成备份文件。';
  }catch{msg.textContent='备份未能导出，请重试。';}
}
async function importBackup(file){
  const msg=document.querySelector('#shape-storage-message');
  if(!file||!msg)return;
  try{
    if(file.size>64*1024*1024)throw Error('size');
    const backup=JSON.parse(await file.text()),expectedRevision=progress.revision;
    const dialog=modal('恢复本方案进度',`<p>将用文件「${escapeText(file.name)}」替换当前${escapeText(scheme.name)}的学习记录。</p><button class="solid-button" type="button" data-confirm>恢复进度</button>`,document.querySelector('[data-shape-action="import"]'));
    const confirm=dialog.querySelector('[data-confirm]');
    confirm.addEventListener('click',async()=>{
      confirm.disabled=true;busy=true;
      try{
        progress=await importShapeProgress(scheme.id,backup,{expectedRevision,course});suspended=null;dialog.close();draw();
        document.querySelector('#shape-storage-message').textContent='进度已恢复。';
      }catch{dialog.close();msg.textContent='未能导入。请核对方案、文件和当前进度。';}
      finally{busy=false;}
    });
  }catch{msg.textContent='无法读取该备份文件。';}
}
function openCard(id){
  const selected=stage.items.find(entry=>String(entry.id)===id);
  if(!selected)return;
  freeCard=true;hinted=0;lastRating='';suspended=null;phase='recall';item=selected;view='practice';feedback='选题练习，不计入复习记录。';
  draw({focus:true});
}
function bind(){
  app.addEventListener('click',event=>{
    const el=event.target.closest('button');if(!el||el.disabled||busy)return;
    if(el.matches('[data-action="choose-scheme"]')){openSchemePicker(scheme?.id,el,focusCode);return;}
    if(el.dataset.nextStage){
      stage=stageById(el.dataset.nextStage);remember('shape-study-stage:'+scheme.id,stage.id);chooseItem();draw({focus:true});writeRoute(true);return;
    }
    if(el.dataset.shapeView){navigate(el.dataset.shapeView);return;}
    if(el.dataset.cardId){openCard(el.dataset.cardId);return;}
    switch(el.dataset.shapeAction){
      case 'retry':void load();break;
      case 'theme':setTheme();break;
      case 'pause':pause(el);break;
      case 'hint':hint();break;
      case 'answer':if(phase==='recall')void submit('',true);else details(el);break;
      case 'prev':case 'next':page+=el.dataset.shapeAction==='next'?1:-1;showResults();writeRoute(false);document.querySelector('#shape-search')?.scrollIntoView({block:'nearest'});break;
      case 'export':void exportBackup();break;
      case 'import':document.querySelector('#shape-backup')?.click();break;
    }
  });
  app.addEventListener('change',event=>{
    if(event.target.id==='shape-stage'&&!busy){
      stage=stageById(event.target.value);remember('shape-study-stage:'+scheme.id,stage.id);
      search='';page=1;suspended=null;
      if(view==='practice'){if(getPending())resumeStage=stage.id;chooseItem();if(getPending())feedback='先完成待订正题，再进入其他阶段。';}
      draw({focus:view==='practice'});writeRoute(true);
    }else if(event.target.id==='shape-backup'){void importBackup(event.target.files?.[0]);event.target.value='';}
  });
  app.addEventListener('input',event=>{
    if(event.target.id==='shape-search'){search=event.target.value.slice(0,500);page=1;showResults();writeRoute(false);return;}
    if(event.target.id!=='shape-input'||event.isComposing||!item)return;
    const value=event.target.value;
    if(busy){queuedInput=value;return;}
    if(value.length>=item.code.length)void submit(value);
  });
  app.addEventListener('submit',event=>{
    if(event.target.id==='shape-answer'){event.preventDefault();const value=input().value;if(value)void submit(value);else if(phase==='recall')void submit('',true);}
  });
  document.addEventListener('keydown',event=>{
    if(view!=='practice'||!item||busy||event.isComposing||event.keyCode===229||event.ctrlKey||event.metaKey||event.altKey||document.querySelector('dialog[open]'))return;
    if(event.key==='Escape'){event.preventDefault();if(!event.repeat)pause(document.activeElement);return;}
    if(event.target!==input())return;
    if(event.key==='Tab'&&!event.shiftKey&&phase==='recall'&&hinted<item.code.length){event.preventDefault();hint();}
    if(event.key===' '){event.preventDefault();if(!event.repeat){const value=input().value;if(value)void submit(value);else if(phase==='recall')void submit('',true);}}
  });
  window.addEventListener('popstate',()=>{if(course){suspended=null;routeSettings();draw();}});
}
export async function startShapeStudy(id){
  css();bind();document.documentElement.lang='zh-Hans';scheme=infoFor(id);
  if(!scheme||scheme.id==='xiaoming'){
    app.innerHTML='<main id="main-content" class="loading"><h1>未找到这个主修方案</h1><button class="solid-button" data-action="choose-scheme">选择方案</button></main>';return;
  }
  const sizeForKeyboard=()=>{
    const visible=window.visualViewport?.height??window.innerHeight;
    document.documentElement.classList.toggle('shape-short-height',visible<=480);
  };
  sizeForKeyboard();window.visualViewport?.addEventListener('resize',sizeForKeyboard);
  document.documentElement.dataset.shapeScheme=id;
  remember('shape-study-scheme',id);await load();
}
