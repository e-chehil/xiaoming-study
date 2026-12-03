import { WANGMA } from './wangma.mjs';
import { applyRating, Rating } from './engine.mjs';
import { ProgressConflictError } from './storage.mjs';

const officialSchemes = {
  light:'光华', star:'星陈', joy:'卿云', ming:'日月', ling:'灵明', wafel:'吉旦饼',
  moling:'魔灵', xingyue:'星月', yueling:'月灵', yaoling:'妖灵', weiyang:'未央', tianma:'天码', xuma:'徐码', sbmm:'声笔猛码', yima:'易码',
};
export const SHAPE_SCHEMES = Object.freeze([
  ...Object.entries(WANGMA).map(([id,name]) => ({id,name,group:id.startsWith('wubi')?'五笔':'数字王码',resource:'wangma'})),
  ...Object.entries(officialSchemes).map(([id,name]) => ({id,name,group:['light','star','joy','ming','ling'].includes(id)?'宇浩':'形码大观',resource:'shape-'+id})),
]);
const schemes = new Map(SHAPE_SCHEMES.map(s => [s.id,s]));
const stageNames = {guided:'循序学习',root:'字根键位',char:'单字取码',word:'词语取码'};
const wangmaSource = 'http://www.wangma.net.cn/search.aspx?sm=7';
const fsrsRatings = {again:Rating.Again,hard:Rating.Hard,good:Rating.Good};
function schemeFor(id) {
  const scheme=schemes.get(id);
  if (!scheme) throw new Error('未收录的形码方案');
  return scheme;
}
export function validateShapeResource(raw,resourceId) {
  const id=resourceId.replace(/^shape-/,'');
  if (raw?.version!==1 || raw.id!==id || !Object.hasOwn(officialSchemes,id) ||
      typeof raw.name!=='string' || typeof raw.source!=='string' || !/^https?:\/\//.test(raw.source)) {
    throw new Error('形码课程与方案不匹配');
  }
  for (const field of ['roots','characters','words']) {
    const rows=raw[field];
    if (!Array.isArray(rows) || (field==='characters'&&!rows.length)) throw new Error('形码课程条目不完整');
    const seen=new Set();
    const validCode=id==='sbmm'?/^[a-zA-Z]+[1-5,;/.']?$/:/^[A-Za-z]+$/;
    for (const row of rows) {
      if (!Array.isArray(row) || !row[0] || typeof row[0]!=='string' || seen.has(row[0]) ||
          typeof row[1]!=='string' || !validCode.test(row[1]) ||
          (field==='characters'&&typeof row[2]!=='string'&&!(id==='xuma'&&Array.isArray(row[2])&&row[2].every(p=>typeof p==='string'&&p)))) throw new Error('形码课程有无效条目');
      seen.add(row[0]);
    }
  }
}

function guidedItems(roots,chars,words) {
  const component=new Map(roots.map(item=>[item.promptImage?item.code+':'+item.promptImage.src:item.text,item]));
  const characters=new Map(chars.map(item=>[item.text,item]));
  const seen=new Set(),items=[];
  function add(item) {
    if(item&&!seen.has(item.id)){seen.add(item.id);items.push(item);}
  }
  function introduceChar(item) {
    if(!item||seen.has(item.id))return;
    for(const part of item.parts)add(component.get(part.src?part.code+':'+part.src:part.text));
    add(item);
  }
  const coveredWords=words.filter(item=>[...item.text].every(glyph=>characters.has(glyph)));
  let wordIndex=0,newCharsSinceWord=0;
  for(const item of chars){
    if(seen.has(item.id))continue;
    introduceChar(item);
    // A frequent word brings its remaining constituent characters and their roots
    // into the same early lesson sequence. Reuse the same cards as stage practice.
    if(++newCharsSinceWord===3 && wordIndex<coveredWords.length){
      const word=coveredWords[wordIndex++];
      for(const glyph of word.text)introduceChar(characters.get(glyph));
      add(word);newCharsSinceWord=0;
    }
  }
  for(const item of roots)add(item);
  for(const item of coveredWords)add(item);
  return items;
}
function stagesFor(roots,chars,words) {
  return Object.entries({guided:guidedItems(roots,chars,words),root:roots,char:chars,word:words})
    .filter(([,items])=>items.length)
    .map(([id,items])=>({id,name:stageNames[id],items}));
}
function shapeItem(type,text,code,parts=[],details={}) {
  return {id:type+':'+text,type,text,code,parts,...details};
}
const wubiZones='GFDSAHJKLMTREWQYUIOPNBVCX';
const strokeZones=['横','竖','撇','点','折'];
function imageRoots(raw,column,order,characters) {
  const stems=order.imageNames,alphabetic=raw.columns[column].startsWith('wubi');
  const examples=new Map();
  for(const glyph of characters) {
    const parts=raw.roots[glyph][column],code=raw.characters[glyph][column];
    // Never infer a key from a character in which the original code and picture disagree.
    if(parts.map(id=>stems[id][0]).join('')!==code) continue;
    for(const id of parts) {
      if(!examples.has(id))examples.set(id,glyph);
      if(code.length===4&&parts.every(part=>part===id))examples.set(id,glyph);
    }
  }
  const zone=alphabetic?wubiZones:'123456789',seen=new Set();
  return [...examples.keys()]
    .filter(id=>!alphabetic||!stems[id].endsWith('00')) // These pictures mark an identification key.
    .sort((a,b)=>zone.indexOf(stems[a][0])-zone.indexOf(stems[b][0]) || stems[a].localeCompare(stems[b],'en'))
    .flatMap(id=>{
      const pic=raw.images[id],key=stems[id][0],signature=key+':'+pic.src;
      if(seen.has(signature))return [];
      seen.add(signature);
      return [shapeItem('root','看图取键',key,[{...pic,code:key}],{
        id:'root:'+stems[id],promptImage:pic,example:examples.get(id),
        note:alphabetic?strokeZones[Math.floor(zone.indexOf(key)/5)]+'区第'+(zone.indexOf(key)%5+1)+'位。':'按图示笔形取数字键。',
      })];
    });
}
function strokeRoots(raw,column) {
  return [...'一丨丿丶乙口日'].map(text=>{
    const code=raw.characters[text][column];
    return shapeItem('root',text,code,[{text,code}],{example:text});
  });
}
const phraseNotes=['两字词各取前两码。','三字词前两字各取首码，末字取前两码。','四字词每字取首码。','多字词取第一、第二、第三及末字的首码。'];
function phrasePieces(text,lookup) {
  const chars=[...text];
  if(chars.length<2) return [];
  const count=chars.length;
  const glyphs=count>4?[...chars.slice(0,3),chars.at(-1)]:chars;
  return glyphs.map((glyph,i)=>{
    const length=count===2||(count===3&&i===2)?2:1;
    const charCode=lookup.get(glyph);
    if(!charCode||charCode.length<length)return null;
    return {text:glyph,code:charCode.slice(0,length)};
  });
}
class WangmaWord {
  constructor(text,code,lookup) {
    this.id='word:'+text;this.type='word';this.text=text;this.code=code;this.lookup=lookup;
  }
  get parts(){return phrasePieces(this.text,this.lookup);}
  get note(){return phraseNotes[Math.min([...this.text].length,5)-2];}
}
function buildWangma(id,raw,order) {
  const column=raw.columns.indexOf(id);
  if (column<0||!order?.imageNames||order.imageNames.length!==raw.images.length) throw new Error('王码数据与教学索引不匹配');
  const sequence=[...new Set([...order.characters,...Object.keys(raw.characters)])].filter(g=>Object.hasOwn(raw.characters,g));
  const roots=id==='numeric6_first4_last1'?strokeRoots(raw,column):imageRoots(raw,column,order,sequence);
  const chars=[],codes=new Map();
  for(const glyph of sequence) {
    const code=raw.characters[glyph][column],split=raw.roots[glyph][column];
    codes.set(glyph,code);
    const parts=typeof split==='string'?[...split].map(text=>({text})):split.map(idx=>({...raw.images[idx],code:order.imageNames[idx][0]}));
    const warning=typeof split!=='string' && parts.map(part=>part.code).join('')!==code;
    let note='';
    if(warning)note='王码查典在此字的图示与所列编码有出入。图示按原序，练习答案采用原表编码。';
    else if(id.startsWith('wubi')&&split.length===4&&split.every(i=>i===split[0]))note='键名汉字连按所在键四次。';
    else if(id.startsWith('wubi')&&order.imageNames[split.at(-1)].endsWith('00'))note='末图是识别码，按末笔与字型确定键位。';
    chars.push(shapeItem('char',glyph,code,parts,note?{note}:{}));
  }
  const words=[];
  if(id.startsWith('wubi')){
    for(const text of order.words){
      const pieces=phrasePieces(text,codes);
      if(pieces.length && pieces.every(Boolean) && [...text].every(g=>codes.has(g))) {
        words.push(new WangmaWord(text,pieces.map(p=>p.code).join(''),codes));
      }
    }
  }
  return {id,name:WANGMA[id],source:wangmaSource,stages:stagesFor(roots,chars,words)};
}

class OfficialWord {
  constructor(text,code,characters) {
    this.id='word:'+text;this.type='word';this.text=text;this.code=code;this.characters=characters;
  }
  get parts(){return [...this.text].map(text=>({text,code:this.characters.get(text)||''}));}
  get note(){return '各字下方为单字全码。';}
}
function buildOfficial(id,raw) {
  if(raw.id!==id) throw new Error('方案不匹配');
  const rootKeys=new Map(raw.roots.map(([form,code])=>[form,code]));
  const roots=raw.roots.map(([form,code,note])=>shapeItem('root',form,code,[{text:form,code}],note?{note}:{}));
  const codes=new Map(raw.characters.map(([text,code])=>[text,code]));
  const chars=raw.characters.map(([text,code,split])=>{
    const parts=[...split].map(form=>({text:form,code:rootKeys.get(form)||''}));
    const note=id==='sbmm'?(parts.length?'参考卿云拆分，前三键已与猛码码表核对；末键取末根首笔。':'本题使用猛码原表全码，尚无可核对的拆分。'):'';
    return shapeItem('char',text,code,parts,note?{note}:{});
  });
  const words=raw.words.map(([text,code])=>new OfficialWord(text,code,codes));
  return {id,name:raw.name,source:raw.source,stages:stagesFor(roots,chars,words)};
}
export function buildShapeCourse(id,raw,order) {
  return schemeFor(id).resource==='wangma'?buildWangma(id,raw,order):buildOfficial(id,raw);
}
export async function loadShapeCourse(id,{onStatus}={}) {
  const {resourceStore}=await import('./resource-store.mjs');
  const scheme=schemeFor(id);
  const raw=await resourceStore.load(scheme.resource,{onStatus});
  const order=scheme.resource==='wangma'?await resourceStore.load('wangma-order',{onStatus}):undefined;
  return buildShapeCourse(id,raw,order);
}
export function shapeAnswerMatches(item,input) {
  return typeof input==='string' && input.trim().toLowerCase()===item.code.toLowerCase();
}

function getStage(course,id) {
  const stage=course.stages.find(stage=>stage.id===id);
  if(!stage)throw new Error('未收录的学习阶段');
  return stage;
}
const stageIndex=new WeakMap();
function indexedStage(stage) {
  if(!stageIndex.has(stage)) stageIndex.set(stage,new Map(stage.items.map(item=>[item.id,item])));
  return stageIndex.get(stage);
}
export function shapeStageStats(course,stageId,progress,now=new Date()) {
  const stage=getStage(course,stageId),known=indexedStage(stage);
  let learned=0,due=0;
  for(const [id,card] of Object.entries(progress.cards)){
    if(!known.has(id)) continue;
    learned++;
    if(Date.parse(card.due)<=+now)due++;
  }
  return {total:stage.items.length,learned,due};
}
export function selectShapeItem(course,stageId,progress,now=new Date()) {
  const stage=getStage(course,stageId),byId=indexedStage(stage);
  if(progress.pending?.stageId===stageId && byId.has(progress.pending.itemId)) return byId.get(progress.pending.itemId);
  let dueItem=null,firstDue=Infinity;
  for(const [id,card] of Object.entries(progress.cards)){
    const when=Date.parse(card.due);
    if(when<=+now && when<firstDue && byId.has(id)){dueItem=byId.get(id);firstDue=when;}
  }
  return dueItem || stage.items.find(item=>!Object.hasOwn(progress.cards,item.id)) || null;
}

const openDatabases=new Map(),liveProgress=new Map();
const requestValue=req=>new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
const committed=tx=>new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onabort=tx.onerror=()=>reject(tx.error||new Error('学习记录写入失败'));});
async function shapeDatabase(id) {
  schemeFor(id);
  if(!openDatabases.has(id)){
    const req=indexedDB.open('shape-study-v1-'+id,1);
    req.onupgradeneeded=()=>{
      req.result.createObjectStore('cards',{keyPath:'id'});
      req.result.createObjectStore('meta');
    };
    const opening=requestValue(req).then(db=>{
      db.onversionchange=()=>{db.close();openDatabases.delete(id);liveProgress.delete(id);};
      return db;
    }).catch(error=>{openDatabases.delete(id);throw error;});
    openDatabases.set(id,opening);
  }
  return openDatabases.get(id);
}
export async function loadShapeProgress(id) {
  const db=await shapeDatabase(id),tx=db.transaction(['cards','meta']);
  const meta=tx.objectStore('meta');
  const [rows,pending,revision]=await Promise.all([
    requestValue(tx.objectStore('cards').getAll()),requestValue(meta.get('pending')),requestValue(meta.get('revision')),
  ]);
  const result={cards:Object.fromEntries(rows.map(card=>[card.id,card])),pending:pending??null,revision:revision??0};
  liveProgress.set(id,result);
  return result;
}
// Compare the revision, update the FSRS card and change the correction prompt in one transaction.
async function updateProgress(id,expectedRevision,change) {
  const db=await shapeDatabase(id),tx=db.transaction(['meta','cards'],'readwrite');
  const done=committed(tx),meta=tx.objectStore('meta'),cards=tx.objectStore('cards');
  let result;
  try {
    const revision=await requestValue(meta.get('revision'))??0;
    if(expectedRevision!==undefined&&revision!==expectedRevision) throw new ProgressConflictError();
    const pending=await requestValue(meta.get('pending'));
    const update=await change(cards,pending);
    if(update.pending)meta.put(update.pending,'pending');else meta.delete('pending');
    meta.put(revision+1,'revision');
    await done;
    const cached=liveProgress.get(id);
    if(update.allCards)result={cards:update.allCards};
    else if(cached?.revision===revision){
      result={cards:update.card?{...cached.cards,[update.card.id]:update.card}:cached.cards};
    }
    if(result)Object.assign(result,{pending:update.pending??null,revision:revision+1});
  } catch(error) {
    try{tx.abort();}catch{}
    await done.catch(()=>{});
    throw error;
  }
  if(!result)return loadShapeProgress(id);
  liveProgress.set(id,result);
  return result;
}
export async function gradeShapeItem(id,item,rating,{now=new Date(),expectedRevision,stageId=item.type}={}) {
  if(stageId!=='guided'&&stageId!==item.type)throw new Error('题目不属于当前阶段');
  if(!Object.hasOwn(fsrsRatings,rating)) throw new Error('无效评分');
  return updateProgress(id,expectedRevision,async(cards,pending)=>{
    if(pending)throw new ProgressConflictError();
    const previous=await requestValue(cards.get(item.id));
    const {card}=applyRating(previous,fsrsRatings[rating],new Date(now));
    Object.assign(card,{id:item.id,answerCode:item.code});
    cards.put(card);
    return {card,pending:rating==='again'?{itemId:item.id,stageId}:null};
  });
}
export function clearShapeCorrection(id,progress) {
  return updateProgress(id,progress.revision,(_cards,pending)=>{
    if(!pending || pending.itemId!==progress.pending?.itemId)throw new ProgressConflictError();
    return {pending:null};
  });
}
export async function exportShapeProgress(id) {
  const {cards,pending}=await loadShapeProgress(id);
  return {app:'shape-study',version:1,scheme:id,exportedAt:new Date().toISOString(),cards:Object.values(cards),pending};
}
function checkBackup(id,backup,course) {
  if(backup?.app!=='shape-study'||backup.version!==1||backup.scheme!==id||course?.id!==id||!Array.isArray(backup.cards)){
    throw new Error('备份与当前形码课程不匹配');
  }
  const result=Object.create(null);
  for(const card of backup.cards){
    const stage=course.stages.find(s=>card?.id?.startsWith(s.id+':')),item=stage&&indexedStage(stage).get(card.id);
    if(!item || item.code!==card.answerCode || Object.hasOwn(result,card.id) ||
        typeof card.due!=='string'||!Number.isFinite(Date.parse(card.due))||
        typeof card.last_review!=='string'||!Number.isFinite(Date.parse(card.last_review))||
        ![0,1,2,3].includes(card.state)||
        ['reps','lapses','learning_steps'].some(k=>!Number.isInteger(card[k])||card[k]<0)||
        ['stability','difficulty','elapsed_days','scheduled_days'].some(k=>!Number.isFinite(card[k])||card[k]<0)){
      throw new Error('备份含有无法还原的题目或复习数据');
    }
    const {due,last_review,state,reps,lapses,learning_steps,stability,difficulty,elapsed_days,scheduled_days}=card;
    result[item.id]={id:item.id,answerCode:item.code,due,last_review,state,reps,lapses,learning_steps,stability,difficulty,elapsed_days,scheduled_days};
  }
  if(backup.pending!=null && (!result[backup.pending.itemId] ||
      (backup.pending.stageId!=='guided'&&!backup.pending.itemId.startsWith(backup.pending.stageId+':')) || !Object.hasOwn(stageNames,backup.pending.stageId))){
    throw new Error('备份中的订正题不完整');
  }
  const pending=backup.pending?{itemId:backup.pending.itemId,stageId:backup.pending.stageId}:null;
  return {allCards:result,pending};
}
export function importShapeProgress(id,backup,{expectedRevision,course}={}) {
  const replacement=checkBackup(id,backup,course);
  return updateProgress(id,expectedRevision,cards=>{
    cards.clear();
    for(const card of Object.values(replacement.allCards))cards.put(card);
    return replacement;
  });
}
