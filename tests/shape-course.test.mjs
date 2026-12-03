import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {buildShapeCourse,selectShapeItem,shapeStageStats,shapeAnswerMatches,validateShapeResource} from '../public/shape-course.mjs';

const json=async name=>JSON.parse(await readFile(new URL('../public/data/'+name+'.json',import.meta.url)));
const wangma=await json('wangma'),order=await json('shape-wangma-order');
const stage=(course,id)=>course.stages.find(stage=>stage.id===id).items;
const byText=(course,id,text)=>stage(course,id).find(item=>item.text===text);

test('seven source schemes keep original answers and pictures, numeral schemes teach their own stroke keys',()=>{
  for(const id of wangma.columns){
    const wordExamples=['科学技术','中华人民共和国'];
    const course=buildShapeCourse(id,wangma,{...order,words:[...new Set([...order.words,...wordExamples])]}),column=wangma.columns.indexOf(id);
    const chars=stage(course,'char'),roots=stage(course,'root');
    assert.equal(chars.length,15432);
    assert.ok(roots.length>=7);
    for(const item of chars) assert.equal(item.code,wangma.characters[item.text][column]);
    if(id.startsWith('wubi')){
      const min=byText(course,'char','民');
      assert.equal(min.code,'NAV');
      assert.deepEqual(min.parts.map(p=>p.src),wangma.roots['民'][column].map(i=>wangma.images[i].src));
      assert.ok(roots.every(root=>root.promptImage&&root.example));
      assert.match(byText(course,'char','人').note,/键名/);
      for(const [text,answer] of [['生产','TGUT'],['经济','XCIY'],['太平洋','DGIU'],['科学技术','TIRS'],['中华人民共和国','KWWL'],['一直','GGFH']]){
        const word=byText(course,'word',text);
        assert.equal(word.code,answer,id+' '+text);
        assert.equal(word.parts.map(part=>part.code).join(''),answer);
      }
    }else{
      assert.ok(!course.stages.some(s=>s.id==='word'));
      if(id==='numeric6_first4_last1')assert.equal(byText(course,'root','日').code,'66');
    }
  }
});
test('guided lessons introduce the actual roots and characters before a word; manual stages share cards',()=>{
  const d={version:1,id:'light',name:'光华',source:'https://shurufa.app/',roots:[['日','A'],['月','b'],['人','c']],
    characters:[['日','aa','日'],['明','ab','日月'],['人','cc','人'],['月','bb','月']],words:[['明月','abb']]};
  validateShapeResource(d,'shape-light');
  assert.throws(()=>validateShapeResource(d,'shape-star'));
  const c=buildShapeCourse('light',d),guided=stage(c,'guided');
  assert.equal(new Set(guided.map(i=>i.id)).size,8);
  for(const item of stage(c,'char')){
    assert.ok(guided.includes(item));
    for(const part of item.parts)assert.ok(guided.indexOf(byText(c,'root',part.text))<guided.indexOf(item));
  }
  const word=byText(c,'word','明月');
  assert.equal(guided.at(-1),word);
  assert.equal(guided[0],byText(c,'root','日'));
  const progress={cards:{[word.id]:{due:'2001-01-01T00:00:00Z'}},pending:null};
  assert.equal(selectShapeItem(c,'guided',progress),word);
  assert.equal(selectShapeItem(c,'word',progress),word);
  assert.deepEqual(shapeStageStats(c,'guided',progress),{learned:1,due:1,total:8});
  progress.pending={stageId:'guided',itemId:'char:明'};
  assert.equal(selectShapeItem(c,'guided',progress),byText(c,'char','明'));
  assert.ok(shapeAnswerMatches(guided[0],'a'));
  assert.ok(!shapeAnswerMatches(guided[0],'Aa'));
});
test('a short guided opening interleaves root, character and word cards in actual courses',async()=>{
  for(const id of ['wubi86','light']){
    const c=id==='wubi86'?buildShapeCourse(id,wangma,order):buildShapeCourse(id,await json('shape-'+id));
    const first=stage(c,'guided').slice(0,45);
    assert.deepEqual(new Set(first.map(i=>i.type)),new Set(['root','char','word']));
    const w=first.find(i=>i.type==='word');
    for(const form of w.text)assert.ok(first.indexOf(byText(c,'char',form))<first.indexOf(w));
  }
});

test('Mengma punctuation, Xu named roots and Yima practical short codes survive teaching adapters',async()=>{
  for(const id of ['sbmm','xuma','yima']){
    const data=await json('shape-'+id);validateShapeResource(data,'shape-'+id);
    const c=buildShapeCourse(id,data);
    if(id==='sbmm'){
      assert.equal(byText(c,'char','明').code,'wmv/');
      assert.equal(byText(c,'char','码').code,"osm'");
      assert.ok(shapeAnswerMatches(byText(c,'char','马'),"smm'"));
      assert.deepEqual(byText(c,'char','明').parts.map(r=>r.text),['日','月']);
    }else if(id==='xuma'){
      assert.equal(byText(c,'char','明').code,'KSv');
      assert.deepEqual(byText(c,'char','临').parts.map(r=>r.text),['〢','{⺮右}','{橫日}']);
    }else{
      assert.equal(byText(c,'char','这').code.toLowerCase(),'oa');
      assert.equal(byText(c,'char','近').code.toLowerCase(),'oap');
    }
  }
});
