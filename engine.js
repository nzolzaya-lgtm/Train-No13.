import {ROOMS,PEOPLE,CLUES,PUZZLES,CHAPTERS,ENDINGS} from './content.js';
export const APP_ID='train-no-13-last-station';
const ids=new Set(CLUES.map(c=>c.id));
const normal=v=>typeof v==='string'?v.trim().toUpperCase().replace(/\s+/g,' '):v;
export function answerMatches(p,value){
 const expected=p.solution;
 if(typeof expected==='string')return normal(value)===normal(expected);
 if(Array.isArray(expected))return Array.isArray(value)&&value.length===expected.length&&expected.every((v,i)=>normal(v)===normal(value[i]));
 if(!value||typeof value!=='object'||Array.isArray(value))return false;
 return Object.keys(expected).length===Object.keys(value).length&&Object.entries(expected).every(([k,v])=>normal(value[k])===normal(v));
}
export class Mystery{
 constructor(saved=null){
  this.solved=[];this.clues=[];this.met=[];this.topics=[];this.loop=1;this.remaining=600;this.room='sleeper';this.player={x:51,y:77};this.hints={};this.attempts={};this.endings=[];this.readChapters=[];this.storyMode=false;this.playSeconds=0;this.finished=null;this.version=1;
  if(saved?.app===APP_ID&&saved.version===1){
   if(Array.isArray(saved.solved))for(let i=0;i<PUZZLES.length;i++){if(saved.solved[i]!==PUZZLES[i].id)break;this.solved.push(saved.solved[i]);}
   this.clues=Array.isArray(saved.clues)?[...new Set(saved.clues.filter(x=>ids.has(x)))]:[];
   this.met=Array.isArray(saved.met)?[...new Set(saved.met.filter(x=>PEOPLE.some(p=>p.id===x)))]:[];
   this.topics=Array.isArray(saved.topics)?[...new Set(saved.topics.filter(x=>PEOPLE.some(p=>p.topics.some(t=>t.id===x))))]:[];
   this.loop=Number.isInteger(saved.loop)?Math.max(1,Math.min(saved.loop,999)):1;
   this.remaining=Number.isFinite(saved.remaining)?Math.max(1,Math.min(saved.remaining,600)):600;
   this.hints={};this.attempts={};for(const p of PUZZLES){this.hints[p.id]=Math.max(0,Math.min(Number.isInteger(saved.hints?.[p.id])?saved.hints[p.id]:0,3));this.attempts[p.id]=Math.max(0,Math.min(Number.isInteger(saved.attempts?.[p.id])?saved.attempts[p.id]:0,999));}
   this.endings=Array.isArray(saved.endings)?[...new Set(saved.endings.filter(id=>ENDINGS.some(e=>e.id===id)))]:[];
   this.finished=this.solved.length===18&&this.endings.includes(saved.finished)?saved.finished:null;
   this.readChapters=Array.isArray(saved.readChapters)?[...new Set(saved.readChapters.filter(n=>Number.isInteger(n)&&n>=1&&n<=this.chapter))]:[];
   this.storyMode=!!saved.storyMode;this.playSeconds=Number.isFinite(saved.playSeconds)?Math.max(0,Math.min(saved.playSeconds,999999)):0;
   if(ROOMS.some(r=>r.id===saved.room&&r.unlock<=this.chapter))this.room=saved.room;
   if(saved.player&&Number.isFinite(saved.player.x)&&Number.isFinite(saved.player.y))this.player={x:Math.max(9,Math.min(saved.player.x,91)),y:Math.max(27,Math.min(saved.player.y,84))};
   for(const p of PUZZLES.filter(p=>this.solved.includes(p.id)))for(const id of p.grants??[])this.collect(id,true);
  }
 }
 get chapter(){return Math.min(6,Math.floor(this.solved.length/3)+1);}
 get current(){return PUZZLES[this.solved.length]??null;}
 get seals(){return CHAPTERS.map((c,i)=>this.solved.length>=(i===5?17:(i+1)*3)?c.seal:'—');}
 get hintCount(){return Object.values(this.hints).reduce((a,b)=>a+b,0);}
 get score(){return this.solved.length*100-this.hintCount*5;}
 roomOpen(id){return ROOMS.some(r=>r.id===id&&r.unlock<=this.chapter);}
 go(id){if(!this.roomOpen(id))return false;this.room=id;this.player={x:51,y:77};return true;}
 personRoom(p){return p.earlyRoom&&this.chapter<3?p.earlyRoom:p.room;}
 meet(id){const p=PEOPLE.find(p=>p.id===id);if(!p||this.personRoom(p)!==this.room)return false;if(!this.met.includes(id))this.met.push(id);return true;}
 topic(person,id){const p=PEOPLE.find(p=>p.id===person),t=p?.topics.find(t=>t.id===id);if(!t||this.personRoom(p)!==this.room||(t.min??1)>this.chapter)return false;if(!this.topics.includes(id))this.topics.push(id);if(t.clue)this.collect(t.clue,true);return true;}
 collect(id,reward=false){const c=CLUES.find(c=>c.id===id);if(!c||this.clues.includes(id))return false;if(!reward&&(c.provider||c.reward||(c.min??1)>this.chapter||c.room!==this.room))return false;this.clues.push(id);return true;}
 missing(p=this.current){return p?p.requires.filter(id=>!this.clues.includes(id)):[];}
 hint(id){const p=PUZZLES.find(p=>p.id===id);if(!p||p.chapter>this.chapter)return null;const n=Math.min((this.hints[id]??0)+1,3);this.hints[id]=n;return p.hints[n-1];}
 submit(id,value){
  const p=this.current;if(!p||p.id!==id)return {ok:false,reason:'sequence'};
  if(this.missing(p).length)return {ok:false,reason:'evidence',missing:this.missing(p)};
  this.attempts[id]=(this.attempts[id]??0)+1;
  if(!answerMatches(p,value))return {ok:false,reason:'answer'};
  this.solved.push(id);for(const c of p.grants??[])this.collect(c,true);
  const chapterDone=this.solved.length%3===0,forcedLoop=[3,9,15].includes(this.solved.length);
  if(forcedLoop)this.resetLoop();
  return {ok:true,puzzle:p,chapterDone,forcedLoop,chapter:p.chapter,readyToEnd:this.solved.length===18};
 }
 resetLoop(){this.loop++;this.remaining=600;this.room='sleeper';this.player={x:51,y:77};}
 tick(dt){dt=Math.max(0,Math.min(dt,1));this.playSeconds+=dt;if(this.storyMode||this.solved.length===18)return false;this.remaining-=dt;if(this.remaining<=0){this.resetLoop();return true;}return false;}
 chooseEnding(id){if(this.solved.length!==18||!ENDINGS.some(e=>e.id===id))return false;if(!this.endings.includes(id))this.endings.push(id);this.finished=id;return true;}
 save(){return {app:APP_ID,version:1,solved:[...this.solved],clues:[...this.clues],met:[...this.met],topics:[...this.topics],loop:this.loop,remaining:this.remaining,room:this.room,player:{...this.player},hints:{...this.hints},attempts:{...this.attempts},endings:[...this.endings],readChapters:[...this.readChapters],storyMode:this.storyMode,playSeconds:this.playSeconds,finished:this.finished};}
}
