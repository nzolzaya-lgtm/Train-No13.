import test from 'node:test';
import assert from 'node:assert/strict';
import {Mystery,APP_ID,answerMatches} from '../src/engine.js';
import {ROOMS,PEOPLE,CLUES,PUZZLES,CHAPTERS,ENDINGS} from '../src/content.js';

function obtain(m,id){
 if(m.clues.includes(id))return;
 const c=CLUES.find(c=>c.id===id);assert.ok(c,'known clue '+id);
 if(c.provider){const p=PEOPLE.find(p=>p.id===c.provider),t=p.topics.find(t=>t.clue===id);assert.ok(m.go(m.personRoom(p)));assert.ok(m.meet(p.id));assert.ok(m.topic(p.id,t.id));}
 else {assert.ok(!c.reward,'required reward already granted: '+id);assert.ok(m.go(c.room));assert.ok(m.collect(id));}
 assert.ok(m.clues.includes(id));
}
function finish(m=new Mystery()){
 while(m.current){const p=m.current;for(const id of p.requires)obtain(m,id);assert.ok(m.roomOpen(p.room));const result=m.submit(p.id,structuredClone(p.solution));assert.ok(result.ok,p.id);}
 return m;
}
test('six chapters, eighteen distinct puzzles, eight passengers, three full endings',()=>{
 assert.equal(CHAPTERS.length,6);assert.equal(PUZZLES.length,18);assert.equal(PEOPLE.length,8);assert.equal(ENDINGS.length,3);assert.equal(ROOMS.length,6);
 assert.equal(new Set(PUZZLES.map(p=>p.id)).size,18);assert.ok(new Set(PUZZLES.map(p=>p.kind)).size>=8);
 for(let c=1;c<=6;c++)assert.equal(PUZZLES.filter(p=>p.chapter===c).length,3);
 for(const end of ENDINGS)assert.ok(end.paragraphs.join(' ').split(/\s+/).length>170);
});
test('every required clue and owner reference resolves',()=>{
 const ids=new Set(CLUES.map(c=>c.id));assert.equal(ids.size,CLUES.length);
 for(const p of PUZZLES){assert.equal(p.hints.length,3);assert.ok(answerMatches(p,p.solution),p.id);for(const id of [...p.requires,...p.grants??[]])assert.ok(ids.has(id),id);}
 for(const p of PEOPLE){assert.ok(ROOMS.some(r=>r.id===p.room));for(const t of p.topics)if(t.clue)assert.ok(ids.has(t.clue));}
});
test('the full case is solvable by exploring unlocked rooms and asking available questions',()=>{
 const m=finish();assert.equal(m.solved.length,18);assert.equal(m.chapter,6);assert.equal(m.current,null);assert.equal(m.loop,4);assert.equal(m.seals.join(''),'RELEASE');
});
test('all three endings are reachable and can be replayed without resetting the case',()=>{
 const m=finish();for(const e of ENDINGS){assert.ok(m.chooseEnding(e.id));assert.equal(m.finished,e.id);}assert.equal(m.endings.length,3);assert.equal(m.solved.length,18);assert.equal(m.chooseEnding('unknown'),false);
});
test('future puzzles, missing evidence, and early endings are gated',()=>{
 const m=new Mystery();assert.equal(m.submit('ticket_date','0311').reason,'sequence');assert.equal(m.submit('berth','12').reason,'evidence');assert.equal(m.go('engine'),false);assert.equal(m.chooseEnding('daybreak'),false);
});
test('a wrong answer preserves clues and progress; checking again can succeed',()=>{
 const m=new Mystery();for(const id of m.current.requires)obtain(m,id);const notes=[...m.clues];assert.equal(m.submit('berth','14').reason,'answer');assert.equal(m.solved.length,0);assert.deepEqual(m.clues,notes);assert.equal(m.loop,1);assert.ok(m.submit('berth','12').ok);
});
test('automatic loops preserve all investigation work and restore the clock and position',()=>{
 const m=new Mystery();for(const id of m.current.requires)obtain(m,id);m.submit('berth','12');m.remaining=.1;m.room='dining';assert.equal(m.tick(.2),true);assert.equal(m.loop,2);assert.equal(m.remaining,600);assert.equal(m.room,'sleeper');assert.equal(m.solved[0],'berth');assert.ok(m.clues.includes('ticket'));
});
test('story mode disables automatic loops while retaining scripted chapter loops',()=>{
 const m=new Mystery();m.storyMode=true;m.remaining=.1;assert.equal(m.tick(.5),false);assert.equal(m.remaining,.1);
 for(let i=0;i<3;i++){const p=m.current;p.requires.forEach(id=>obtain(m,id));m.submit(p.id,p.solution);}assert.equal(m.loop,2);assert.equal(m.chapter,2);
});
test('all puzzle answer kinds reject wrong values and accept their complete solution',()=>{
 for(const p of PUZZLES){assert.ok(answerMatches(p,structuredClone(p.solution)));assert.equal(answerMatches(p,null),false,p.id);}
 assert.ok(answerMatches(PUZZLES.find(p=>p.id==='telegraph'),' radio '));assert.equal(answerMatches(PUZZLES.find(p=>p.id==='ticket_date'),'311'),false);
 const match=PUZZLES.find(p=>p.id==='manifest'),wrong={...match.solution,'4R':'ada'};assert.equal(answerMatches(match,wrong),false);
});
test('hint levels are capped, persist, and do not reveal a future chapter',()=>{
 const m=new Mystery();assert.equal(m.hint('identity'),null);for(let i=0;i<5;i++)m.hint('berth');assert.equal(m.hints.berth,3);assert.equal(new Mystery(m.save()).hintCount,3);
});
test('save reload restores a full case, notebook, endings, settings, and corrected gates',()=>{
 const m=finish();m.chooseEnding('keeper');m.storyMode=true;m.go('engine');const r=new Mystery(JSON.parse(JSON.stringify(m.save())));assert.equal(r.solved.length,18);assert.deepEqual(r.clues,m.clues);assert.equal(r.finished,'keeper');assert.equal(r.room,'engine');assert.equal(r.storyMode,true);
});
test('corrupt and unrelated saves recover safely without unlocking arbitrary progression',()=>{
 const unrelated=new Mystery({app:'other',version:1,solved:PUZZLES.map(p=>p.id)});assert.equal(unrelated.solved.length,0);
 const m=new Mystery({app:APP_ID,version:1,solved:['berth','identity'],clues:['ticket','not-a-clue'],remaining:Infinity,room:'engine',player:{x:Infinity,y:-99},hints:{berth:999}});assert.equal(m.solved.length,1);assert.deepEqual(m.clues,['ticket']);assert.equal(m.room,'sleeper');assert.equal(m.remaining,600);assert.equal(m.hints.berth,3);assert.ok(Number.isFinite(m.player.x));
});
test('passenger testimony is collected only in the right room and at the right chapter',()=>{
 const m=new Mystery();assert.equal(m.topic('mina','mina_watch'),false);assert.equal(m.meet('iris'),false);assert.equal(m.collect('identity_photo'),false);assert.equal(m.collect('conductor_card'),false);
});
