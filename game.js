import {ROOMS,PEOPLE,CLUES,PUZZLES,CHAPTERS,ENDINGS} from './content.js';
import {Mystery,APP_ID} from './engine.js';

const $=id=>document.getElementById(id),KEY='train13-mystery-save-v1';
const clueById=Object.fromEntries(CLUES.map(c=>[c.id,c]));
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let previous=null,storageOK=true;try{const raw=localStorage.getItem(KEY);if(raw&&raw.length<200000)previous=JSON.parse(raw);}catch{storageOK=false;}
let game=new Mystery(previous),mode=null,context={},keys=new Set(),target=null,pending=null,sound=false,audio=null,reduceMotion=matchMedia('(prefers-reduced-motion: reduce)').matches,last=0,lastSave=0,lastUI=0,toastTimer=0;
const drafts={},roman=['I','II','III','IV','V','VI'];
const seenSave=()=>game.solved.length||game.clues.length||game.met.length;
const paragraph=t=>`<p>${esc(t)}</p>`;
function save(){try{localStorage.setItem(KEY,JSON.stringify(game.save()));storageOK=true;}catch{storageOK=false;}$('save-state').textContent=storageOK?'Progress saved':'Use notebook export to save';}
function notify(text){$('toast').textContent=text;$('toast').hidden=false;$('announcer').textContent=text;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,3600);}
function isPaused(){return !$('welcome').hidden||$('dialog').open||document.hidden;}
function clearMovement(){keys.clear();target=null;pending=null;}
function action(label,fn,cls=''){const b=document.createElement('button');b.textContent=label;b.className=cls;b.type='button';b.onclick=fn;$('dialog-actions').append(b);return b;}
function closeDialog(){$('dialog').close();mode=null;context={};clearMovement();$('scene').focus();updateUI();}
function show(kind,data={}){mode=kind;context=data;clearMovement();renderDialog();if(!$('dialog').open)$('dialog').showModal();updateClock();}
function heading(kicker,title){$('dialog-kicker').textContent=kicker;$('dialog-title').textContent=title;}
function getPerson(id){return PEOPLE.find(p=>p.id===id);}
function currentRoom(){return ROOMS.find(r=>r.id===game.room);}
function goRoom(id){if(!game.go(id)){notify('That carriage opens later in the story.');return false;}clearMovement();renderScene();updateUI();save();return true;}
function locateClue(id){
 const c=clueById[id];if(!c)return;
 if(game.clues.includes(id)){show('clue',{id});return;}
 if($('dialog').open)closeDialog();
 if(c.provider){const p=getPerson(c.provider);if(goRoom(game.personRoom(p)))notify(`Speak with ${p.name}. Ask the question marked with a diamond.`);}
 else if(c.room){if(goRoom(c.room))notify(`Find “${c.title}” in this carriage.`);}
 else notify('This record is earned by solving an earlier part of the case.');
}
function noteText(c){return `<div class="paper"><span class="stamp">${c.provider?'RECORDED TESTIMONY':c.reward?'RECOVERED EVIDENCE':'ALDERWICK NIGHT SERVICE'}</span><h3>${esc(c.title)}</h3><pre>${esc(c.text)}</pre>${c.detail?`<p class="detail">${esc(c.detail)}</p>`:''}</div>`;}
function portrait(p,mini=false){
 const glasses=['ada','iris','silas'].includes(p.id),moustache=['otto','elias'].includes(p.id);
 return `<svg viewBox="0 0 100 130" aria-hidden="true"><defs><linearGradient id="p-${p.id}" x2="0" y2="1"><stop stop-color="#3d596a"/><stop offset="1" stop-color="#1d3343"/></linearGradient></defs><rect width="100" height="130" fill="url(#p-${p.id})"/><ellipse cx="53" cy="138" rx="47" ry="48" fill="${p.coat}"/><path d="M39 95l11 19 13-19" fill="#c9c5b6"/><path d="M32 130l8-29 10 16-7 13m26 0l-9-29-10 16 7 13" fill="#1f32414d"/><path d="M43 81v20q7 10 15 0V80" fill="${p.skin}"/><ellipse cx="51" cy="59" rx="28" ry="34" fill="${p.skin}"/><path d="M24 61Q10 17 48 16Q85 11 80 58L72 43Q54 49 41 33Q27 44 28 64Z" fill="${p.hair}"/><path d="M25 64l-2 22 9 5-3-28m48-2l3 23-8 6 1-27" fill="${['mina','nora','iris'].includes(p.id)?p.hair:'transparent'}"/><path d="M31 51l12-2m18 0l10 3" stroke="#5c4b45" stroke-width="2"/><ellipse cx="39" cy="57" rx="2" ry="2.5" fill="#24323b"/><ellipse cx="64" cy="57" rx="2" ry="2.5" fill="#24323b"/><path d="M50 58l-2 13 6 1m-11 10q9 6 16-1" fill="none" stroke="#865b51" stroke-width="1.5"/>${glasses?'<path d="M28 55h20v10H28zm27 0h20v10H55zm-7 2h7" stroke="#384957" fill="#ccdde311" stroke-width="2"/>':''}${moustache?'<path d="M40 77q10-8 22 0l-10 2z" fill="#62534b"/>':''}${p.id==='silas'?'<path d="M22 32q27-27 59 1L78 42H22Z" fill="#464e5a"/>':''}</svg>`;
}
function playerArt(){return '<svg viewBox="0 0 36 60"><ellipse cx="20" cy="55" rx="13" ry="4" fill="#06111e88"/><path d="M11 41v14m14-14v14" stroke="#3b4755" stroke-width="6"/><path d="M8 24h20l4 22H5Z" fill="#bd9160"/><path d="M17 24v22" stroke="#ddc397" stroke-width="2"/><path d="M7 28L3 39m25-11 4 11" stroke="#a5784d" stroke-width="5"/><circle cx="18" cy="17" r="10" fill="#d4a47f"/><path d="M7 18Q2 1 18 1q17-1 11 23l-6-11-14 4Z" fill="#564943"/><path d="M10 23l-3 9h6" fill="#564943"/></svg>';}
function icon(kind){
 const shapes={ticket:'<rect x="4" y="8" width="28" height="20" rx="3"/><path d="M24 8v20M9 14h10M9 19h7"/>',chart:'<rect x="5" y="4" width="26" height="28" rx="2"/><path d="M13 4v28M5 13h26M5 22h26"/>',map:'<path d="M3 8l10-5 10 5 10-5v25l-10 5-10-5-10 5Z M13 3v25M23 8v25"/>',paper:'<path d="M9 3h14l6 7v23H9Z M23 3v8h6M13 17h12M13 23h12M13 28h8"/>',ledger:'<rect x="5" y="4" width="27" height="29" rx="2"/><path d="M12 4v29M17 11h10M17 17h10M17 23h8"/>',trunk:'<rect x="3" y="10" width="30" height="22" rx="4"/><path d="M12 10V5h12v5M10 10v22M26 10v22M16 20h5"/>',cases:'<rect x="3" y="9" width="19" height="22" rx="3"/><path d="M9 9V4h8v5M23 15h10v17H23"/>',telegraph:'<path d="M4 7h28v24H4Z M9 13h2m4 0h6m4 0h2M9 19h7m4 0h2m4 0h2M9 25h2m4 0h7"/>',radio:'<rect x="3" y="9" width="30" height="23" rx="3"/><path d="M9 9l17-7M8 17h10M8 22h10M8 27h10"/><circle cx="26" cy="21" r="4"/>',circuit:'<path d="M5 5v10h9m8 0h9v17M5 24h9m8 0h9M14 10h8v19h-8Z"/><circle cx="5" cy="5" r="2"/><circle cx="5" cy="24" r="2"/>',music:'<path d="M12 26V7l17-4v19M12 12l17-4"/><ellipse cx="8" cy="27" rx="5" ry="4"/><ellipse cx="25" cy="24" rx="5" ry="4"/>',route:'<path d="M5 31l12-15V3M17 16l15 15M12 8h10M8 23h9M21 23h9"/>',manifest:'<rect x="5" y="3" width="26" height="30" rx="2"/><path d="M10 10h4m7 0h5M10 17h4m7 0h5M10 24h4m7 0h5M18 3v30"/>',console:'<rect x="2" y="4" width="32" height="25" rx="3"/><path d="M8 12l5 5-5 5M18 22h10M10 33h16"/>'};
 return `<svg viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${shapes[kind]??shapes.paper}</svg>`;
}
function artForRoom(room){
 const windows=Array.from({length:5},(_,i)=>`<rect x="${120+i*160}" y="89" width="119" height="83" rx="13" fill="#6c9dab22" stroke="#5f7480" stroke-width="4"/><path d="M${125+i*160} 94h110" stroke="#d4b98855" stroke-width="2"/>`).join('');
 const floor=Array.from({length:18},(_,i)=>`<path d="M${100+i*48} 205v205" stroke="#a7a18d0b" stroke-width="2"/>`).join('');
 const seats='<g fill="#375064" stroke="#677e86" stroke-width="2"><rect x="135" y="194" width="152" height="69" rx="15"/><rect x="135" y="314" width="152" height="65" rx="15"/><rect x="684" y="194" width="152" height="69" rx="15"/><rect x="684" y="314" width="152" height="65" rx="15"/></g>';
 let decor='';
 if(room==='sleeper')decor=seats+'<g fill="#6a7e8c"><rect x="143" y="205" width="48" height="48" rx="6"/><rect x="691" y="326" width="48" height="43" rx="6"/></g><path d="M214 213h65m-65 8h65M764 334h64m-64 8h64" stroke="#ac9b7e66" stroke-width="5"/>';
 if(room==='dining')decor=seats+'<g fill="#8b7760" stroke="#b2a084" stroke-width="3"><rect x="314" y="229" width="115" height="85" rx="15"/><rect x="570" y="275" width="118" height="85" rx="15"/></g><g fill="#d3cbb5"><circle cx="346" cy="262" r="11"/><circle cx="395" cy="282" r="11"/><circle cx="603" cy="303" r="11"/></g><path d="M332 261h26m-13-13v25M589 303h27" stroke="#7f806f"/>';
 if(room==='observation')decor='<path d="M125 192q375-120 750 0" stroke="#547282" stroke-width="8" fill="none"/>'+seats+'<rect x="390" y="228" width="210" height="110" rx="18" fill="#796b55" stroke="#a49477" stroke-width="3"/><path d="M421 245l120 11-12 62-117-11Z" fill="#c0c6b0"/><path d="M441 258l59 44m-45-49 61 12-61 29" stroke="#6a877e" stroke-width="2" fill="none"/>';
 if(room==='luggage')decor='<g fill="#655d4c" stroke="#9a876c" stroke-width="3"><rect x="152" y="208" width="145" height="100" rx="6"/><rect x="705" y="280" width="122" height="85" rx="6"/><rect x="437" y="194" width="137" height="84" rx="7"/></g><g stroke="#b39b74" stroke-width="6"><path d="M166 210v96m117-96v96M451 196v79m107-79v79M718 282v82m95-82v82"/></g><path d="M130 385h730M130 188h730" stroke="#7d8b8b" stroke-width="5"/>';
 if(room==='staff')decor='<rect x="130" y="188" width="318" height="100" rx="10" fill="#52656c" stroke="#87928a" stroke-width="3"/><rect x="160" y="206" width="100" height="61" rx="6" fill="#172d38"/><g stroke="#8da7a9" stroke-width="2"><path d="M174 218h72m-72 11h72m-72 11h72m-72 11h72"/></g><g fill="#afa688"><circle cx="305" cy="236" r="18"/><circle cx="365" cy="236" r="18"/></g><rect x="630" y="205" width="190" height="105" rx="7" fill="#3b4f5d" stroke="#738791" stroke-width="3"/><path d="M658 233h133M658 253h133M658 273h98" stroke="#c5ac7955" stroke-width="3"/>';
 if(room==='engine')decor='<path d="M130 192Q500 143 870 192v116H130Z" fill="#3b4f5d" stroke="#8a9494" stroke-width="3"/><g fill="#0b2330" stroke="#688591" stroke-width="2"><rect x="166" y="197" width="142" height="80" rx="6"/><rect x="428" y="181" width="143" height="81" rx="6"/><rect x="691" y="197" width="142" height="80" rx="6"/></g><path d="M181 245l28-18 32 10 48-26M443 241l41-38 28 19 38-17M708 249l37-23 30 14 38-20" stroke="#b8a169" stroke-width="3" fill="none"/><g fill="#ba9a63"><circle cx="357" cy="237" r="15"/><circle cx="623" cy="237" r="15"/></g>';
 return `<defs><linearGradient id="floor" x2="0" y2="1"><stop stop-color="#354654"/><stop offset="1" stop-color="#263c4c"/></linearGradient><radialGradient id="lamp"><stop stop-color="#d8af6044"/><stop offset="1" stop-color="#d8af6000"/></radialGradient></defs><path d="M75 67Q500 0 925 67v350H75Z" fill="#0e2230" stroke="#76838a" stroke-width="7"/><path d="M88 75Q500 16 912 75v111H88Z" fill="#273e4b55"/>${windows}<path d="M90 185h820v224H90Z" fill="url(#floor)"/>${floor}<path d="M94 195h812M92 404h815" stroke="#c1aa7b55" stroke-width="5"/><rect x="112" y="277" width="779" height="40" rx="6" fill="#20364299"/>${decor}<g fill="#dfc38b"><ellipse cx="340" cy="71" rx="28" ry="7"/><ellipse cx="660" cy="71" rx="28" ry="7"/></g><ellipse cx="340" cy="228" rx="190" ry="150" fill="url(#lamp)"/><ellipse cx="660" cy="228" rx="190" ry="150" fill="url(#lamp)"/><path d="M82 418h835" stroke="#111d29" stroke-width="14"/><path d="M95 423h810" stroke="#526c7b" stroke-width="3"/>`;
}
function sceneObjects(){return [
 ...PEOPLE.filter(p=>game.personRoom(p)===game.room).map(p=>({type:'person',id:p.id,x:p.x,y:p.y,label:p.name,person:p})),
 ...CLUES.filter(c=>c.room===game.room&&!c.reward&&(c.min??1)<=game.chapter).map(c=>({type:'clue',id:c.id,x:c.x,y:c.y,label:c.title,clue:c}))
 ];}
function activateObject(obj){
 game.player={x:obj.x,y:Math.min(83,obj.y+10)};renderPlayer();
 if(obj.type==='person'){game.meet(obj.id);show('person',{id:obj.id});}
 else {const fresh=game.collect(obj.id);show('clue',{id:obj.id,fresh});}
 save();updateUI();renderSceneObjects();
}
function renderPlayer(){$('player').style.left=game.player.x+'%';$('player').style.top=game.player.y+'%';}
function renderSceneObjects(){
 const objects=sceneObjects(),needed=game.current?.requires??[];
 $('scene-objects').innerHTML=objects.map(o=>{const marked=o.type==='clue'?needed.includes(o.id)&&!game.clues.includes(o.id):needed.some(id=>clueById[id].provider===o.id&&!game.clues.includes(id));const seen=o.type==='clue'?game.clues.includes(o.id):game.met.includes(o.id);return `<button type="button" class="scene-object ${o.type==='person'?'is-person':''} ${marked?'needed':''} ${seen?'seen':''}" style="left:${o.x}%;top:${o.y}%" data-object="${o.id}" aria-label="${o.type==='person'?'Talk to':'Inspect'} ${esc(o.label)}"><span class="object-icon">${o.person?portrait(o.person,true):icon(o.clue.kind)}</span><span class="object-label">${esc(o.label)}</span></button>`;}).join('');
 document.querySelectorAll('[data-object]').forEach(b=>b.onclick=()=>activateObject(objects.find(o=>o.id===b.dataset.object)));
}
function renderScene(){
 const r=currentRoom(),i=ROOMS.indexOf(r);$('room-art').innerHTML=artForRoom(r.id);$('room-number').textContent=`CARRIAGE ${String(i+1).padStart(2,'0')}`;$('room-title').textContent=r.name;$('room-desc').textContent=r.desc;
 $('carriage-map').innerHTML=ROOMS.map((room,i)=>`<button type="button" class="carriage-btn ${r.id===room.id?'active':''} ${!game.roomOpen(room.id)?'locked':''}" data-room="${room.id}" ${!game.roomOpen(room.id)?'disabled':''} aria-label="${room.name}${game.roomOpen(room.id)?'':', opens in chapter '+room.unlock}"><svg viewBox="0 0 60 24" aria-hidden="true"><rect x="3" y="3" width="54" height="15" rx="4"/><path d="M13 6v8m10-8v8m10-8v8m10-8v8M10 21h6m29 0h6"/></svg><span>${room.short}</span>${!game.roomOpen(room.id)?`<small>Chapter ${room.unlock}</small>`:''}</button>`).join('');
 document.querySelectorAll('[data-room]').forEach(b=>b.onclick=()=>goRoom(b.dataset.room));
 $('previous-room').hidden=i===0;$('previous-room').disabled=i===0||!game.roomOpen(ROOMS[i-1]?.id);$('next-room').hidden=i===ROOMS.length-1;$('next-room').disabled=!game.roomOpen(ROOMS[i+1]?.id);
 $('previous-room').onclick=()=>goRoom(ROOMS[i-1]?.id);$('next-room').onclick=()=>goRoom(ROOMS[i+1]?.id);
 $('player').innerHTML=playerArt();renderPlayer();renderSceneObjects();
}
function updateClock(){
 const elapsed=600-game.remaining,m=50+Math.floor(elapsed/60),s=Math.floor(600-elapsed);$('clock').textContent=game.storyMode?'23:50':`23:${String(Math.min(59,m)).padStart(2,'0')}`;
 $('loop-label').textContent=`LOOP ${String(game.loop).padStart(2,'0')}`;$('clock-status').textContent=game.storyMode?'Story mode':isPaused()?'Clock paused':`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')} remaining`;
}
function updateUI(){
 const c=CHAPTERS[game.chapter-1],p=game.current;$('chapter-tag').textContent=`CHAPTER ${roman[c.id-1]}`;$('chapter-title').textContent=c.title;$('chapter-subtitle').textContent=c.subtitle;
 $('lead-title').textContent=p?p.title:'The final station';$('puzzle-position').textContent=`${String(Math.min(18,game.solved.length+1)).padStart(2,'0')} / 18`;
 $('lead-desc').textContent=p?'Gather the marked evidence, compare what it says, then test your answer.':'The case is complete. Read the passengers’ final thoughts and choose an ending.';
 $('needed-clues').innerHTML=p?p.requires.map(id=>`<button class="needed-clue ${game.clues.includes(id)?'done':''}" data-needed="${id}"><span class="clue-tick">${game.clues.includes(id)?'✓':'◇'}</span><span>${esc(clueById[id].title)}</span></button>`).join(''):'';
 document.querySelectorAll('[data-needed]').forEach(b=>b.onclick=()=>locateClue(b.dataset.needed));
 $('investigate-btn').textContent=p?'Open the puzzle':'Choose an ending';$('lead-location').textContent=p?`Case location: ${ROOMS.find(r=>r.id===p.room).short} carriage`:'All three endings are available.';
 $('case-fraction').textContent=`${game.solved.length} / 18`;$('case-progress').value=game.solved.length;$('clue-count').textContent=game.clues.length;$('passengers-met').textContent=`${game.met.length} / 8 passengers met`;
 $('chapter-footer').textContent=`${game.solved.length} PUZZLES SOLVED · ${game.hintCount} HINTS REVEALED · ${game.endings.length} / 3 ENDINGS READ`;
 $('route-destination').textContent=game.solved.length>=15?'WESTBRIDGE':'GREYHAVEN';$('sound-btn').textContent=sound?'Sound on':'Sound off';$('sound-btn').setAttribute('aria-pressed',sound);updateClock();
}
function renderDialog(){
 $('dialog-actions').replaceChildren();const body=$('dialog-body');body.innerHTML='';
 if(mode==='chapter'){
  const c=CHAPTERS[(context.id??game.chapter)-1];heading(`CHAPTER ${roman[c.id-1]} · ${c.subtitle.toUpperCase()}`,c.title);
  if(!game.readChapters.includes(c.id))game.readChapters.push(c.id);
  body.innerHTML=`<div class="chapter-list">${CHAPTERS.map(ch=>`<button ${ch.id>game.chapter?'disabled':''} class="${ch.id===c.id?'active':''}" data-chapter="${ch.id}">Chapter ${ch.id}</button>`).join('')}</div><article class="story-text">${c.intro.map((p,i)=>i?paragraph(p):`<p><span class="initial">${esc(p[0])}</span>${esc(p.slice(1))}</p>`).join('')}${game.solved.length>=c.id*3?`<div class="thin-line"></div>${paragraph(c.outro)}`:''}</article>`;
  document.querySelectorAll('[data-chapter]').forEach(b=>b.onclick=()=>show('chapter',{id:Number(b.dataset.chapter)}));
  action('Return to the investigation',()=>{closeDialog();if(game.current&&c.id===game.chapter)goRoom(game.current.room);},'gold-btn');save();
 }else if(mode==='clue'){
  const c=clueById[context.id];heading(game.clues.includes(c.id)?'NOTEBOOK · RECORDED EVIDENCE':'EVIDENCE',c.title);body.innerHTML=noteText(c);
  action('Back to the carriage',closeDialog,'gold-btn');action('Open notebook',()=>show('notebook'),'quiet');
 }else if(mode==='person'){
  const p=getPerson(context.id);heading('PASSENGER CONVERSATION',p.name);
  body.innerHTML=`<div class="passenger-intro"><div class="portrait">${portrait(p)}</div><div><div class="person-role">${esc(p.role)} · ${esc(ROOMS.find(r=>r.id===game.personRoom(p)).short)} carriage</div>${paragraph(p.intro)}</div></div><div class="topic-list">${p.topics.filter(t=>(t.min??1)<=game.chapter).map(t=>`<button data-topic="${t.id}" class="${game.topics.includes(t.id)?'read':''}">${t.clue&&game.current?.requires.includes(t.clue)&&!game.clues.includes(t.clue)?'◇ ':''}${esc(t.label)}${game.topics.includes(t.id)?' · noted':''}</button>`).join('')}</div>${context.topic?`<div class="dialogue-answer">${paragraph(p.topics.find(t=>t.id===context.topic).text)}<p class="recorded">${p.topics.find(t=>t.id===context.topic).clue?'Evidence added to your notebook.':'Conversation kept in your notes.'}</p></div>`:''}`;
  document.querySelectorAll('[data-topic]').forEach(b=>b.onclick=()=>{game.topic(p.id,b.dataset.topic);save();updateUI();renderSceneObjects();show('person',{id:p.id,topic:b.dataset.topic});});
  action('Leave the conversation',closeDialog,'gold-btn');action('Passenger index',()=>show('people'),'quiet');
 }else if(mode==='puzzle')renderPuzzle(context.id??game.current?.id);
 else if(mode==='solved'){
  const result=context.result,p=result.puzzle;heading(`CASE FILE ${String(PUZZLES.indexOf(p)+1).padStart(2,'0')} · SOLVED`,p.title);
  body.innerHTML=`<div class="puzzle-feedback good">Evidence checked. Your answer fits.</div>${paragraph(p.explain)}${(p.grants??[]).map(id=>`<div class="recorded">Added to notebook: ${esc(clueById[id].title)}</div>`).join('')}${result.chapterDone?`<div class="thin-line"></div><div class="eyebrow">CHAPTER ${roman[result.chapter-1]} · AFTER THE DISCOVERY</div>${paragraph(CHAPTERS[result.chapter-1].outro)}`:''}${result.forcedLoop?'<div class="hint-box">The tunnel starts a new loop. Your clues, notes, and solved puzzles stay with you.</div>':''}`;
  if(result.readyToEnd)action('Choose the final station',()=>show('endings'),'gold-btn');
  else if(result.chapterDone)action(`Read Chapter ${game.chapter}`,()=>show('chapter',{id:game.chapter}),'gold-btn');
  else action('Continue the investigation',()=>{closeDialog();if(game.current)goRoom(game.current.room);},'gold-btn');
  action('Review notebook',()=>show('notebook'),'quiet');
 }else if(mode==='notebook'){
  heading('PERSISTENT FIELD NOTES','The notebook remembers.');
  body.innerHTML=`<div class="notebook-top"><input id="note-search" aria-label="Search notebook" placeholder="Search a clue, person, or phrase"><span class="notebook-stats">${game.solved.length}/18 solved · ${game.clues.length} records<br>${game.hintCount} hints · ${game.endings.length}/3 endings</span></div><div class="eyebrow">CHAPTER SEAL FRAGMENTS · READ IN ORDER</div><div class="seal-row">${game.seals.map((s,i)=>`<div class="seal"><b>${s}</b><small>CHAPTER ${roman[i]}</small></div>`).join('')}</div><div id="notebook-grid" class="clue-grid"></div><details style="margin-top:22px"><summary style="cursor:pointer;color:#c7b58e;font-size:14px">Conversation notes</summary><div id="conversation-notes">${PEOPLE.flatMap(p=>p.topics.filter(t=>game.topics.includes(t.id)).map(t=>`<section class="mission-entry"><h3>${esc(p.name)} · ${esc(t.label)}</h3>${paragraph(t.text)}</section>`)).join('')||'<p>No conversations recorded yet.</p>'}</div></details>`;
  const grid=()=>{const q=$('note-search').value.toLowerCase();const notes=[...game.clues].reverse().map(id=>clueById[id]).filter(c=>(c.title+' '+c.text).toLowerCase().includes(q));$('notebook-grid').innerHTML=notes.map(c=>`<button class="clue-card" data-note="${c.id}"><b>${esc(c.title)}</b><small>${c.provider?getPerson(c.provider).name.toUpperCase():c.reward?'RECOVERED RECORD':ROOMS.find(r=>r.id===c.room)?.short.toUpperCase()+' CARRIAGE'}</small></button>`).join('')||'<p>No matching notes yet. Inspect objects or speak to passengers.</p>';document.querySelectorAll('[data-note]').forEach(b=>b.onclick=()=>show('clue',{id:b.dataset.note}));};grid();$('note-search').oninput=grid;
  action('Back to the train',closeDialog,'gold-btn');action('Export progress',exportSave,'quiet');action('Import progress',()=>$('import-save').click(),'quiet');action('Passenger index',()=>show('people'),'quiet');
 }else if(mode==='people'){
  heading('EIGHT PEOPLE · EIGHT POINTS OF VIEW','Passenger index');
  body.innerHTML='<p>The printed passenger register lists these eight travelers. Their object descriptions can help with luggage matching. Meet them in the carriages to hear their stories.</p><div class="people-grid">'+PEOPLE.map(p=>`<button class="person-card ${game.met.includes(p.id)?'':'unmet'}" data-person="${p.id}"><div class="portrait">${portrait(p)}</div><b>${esc(p.name)}</b><small>${esc(p.role)}</small><small>${game.met.includes(p.id)?'Conversation available':'Not yet met'}</small></button>`).join('')+'</div>';
  document.querySelectorAll('[data-person]').forEach(b=>b.onclick=()=>show('profile',{id:b.dataset.person}));action('Back to the train',closeDialog,'gold-btn');
 }else if(mode==='profile'){
  const p=getPerson(context.id);heading('PASSENGER REGISTER',p.name);body.innerHTML=`<div class="passenger-intro"><div class="portrait">${portrait(p)}</div><div><div class="person-role">${esc(p.role)}</div>${paragraph(p.note)}<p>Last known location: ${esc(ROOMS.find(r=>r.id===game.personRoom(p)).name)}.</p></div></div>`;
  action(`Find ${p.name}`,()=>{closeDialog();goRoom(game.personRoom(p));},'gold-btn').disabled=!game.roomOpen(game.personRoom(p));action('Back to passenger index',()=>show('people'),'quiet');
 }else if(mode==='hint'){
  const p=PUZZLES.find(p=>p.id===context.id)??game.current;if(!p){show('endings');return;}heading('A GENTLE NUDGE',p.title);const n=game.hints[p.id]??0;
  body.innerHTML=`<p>Hints are optional. Each revealed level reduces the case score by 5 points; clues and story progress stay intact.</p>${n?p.hints.slice(0,n).map((h,i)=>`<div class="hint-box"><b>Hint ${i+1}</b><br>${esc(h)}</div>`).join(''):'<p>Start with one small hint. The third level gives a direct solution.</p>'}<p class="hint-meta">${n} / 3 hint levels revealed for this puzzle.</p>`;
  if(n<3)action(`Reveal hint ${n+1}`,()=>{game.hint(p.id);save();updateUI();show('hint',{id:p.id});},'gold-btn');action('Return to this puzzle',()=>show('puzzle',{id:p.id}),'quiet');
 }else if(mode==='loop'){
  heading(`LOOP ${String(game.loop).padStart(2,'0')}`,'The tunnel, again.');body.innerHTML=paragraph('The windows turn black. The clock returns to 23:50. Your body is back in the sleeper carriage, but the notebook is still full of your handwriting. Every collected clue and every solved puzzle is safe.')+paragraph('You may continue where you left off. If you prefer to explore without an automatic countdown, Story mode is available in Settings. The scripted tunnel scenes will still be part of the story.');
  action('Keep investigating',()=>{closeDialog();if(game.current)goRoom(game.current.room);},'gold-btn');action('Settings',()=>show('settings'),'quiet');
 }else if(mode==='settings'||mode==='pause'){
  heading('THE TRAIN IS WAITING',mode==='pause'?'Take your time.':'Settings & how to play');
  body.innerHTML=`<p>Click a person or object to inspect it. Change carriages using the train map below the scene. You can also move with WASD or arrow keys and press E near a person or object. N opens the notebook. P pauses.</p><div class="settings-row"><div><h3>Story mode</h3><p>Turn off automatic ten-minute resets. Scripted tunnel scenes remain; your notes survive either way.</p></div><input id="story-toggle" type="checkbox" aria-label="Story mode" ${game.storyMode?'checked':''}></div><div class="settings-row"><div><h3>Reduced motion</h3><p>Stop the moving scenery and soften character movement.</p></div><input id="motion-toggle" type="checkbox" aria-label="Reduced motion" ${reduceMotion?'checked':''}></div><div class="settings-row"><div><h3>Sound</h3><p>Optional bell tones for the note puzzle. All puzzles can be solved using written clues.</p></div><input id="audio-toggle" type="checkbox" aria-label="Sound" ${sound?'checked':''}></div><p style="font-size:13px">This is an original fictional story. All people, places, railway records, circuits, and train procedures are invented. Progress is stored in this browser on this device. Use Export progress to keep a separate copy.</p>`;
  $('story-toggle').onchange=e=>{game.storyMode=e.target.checked;save();$('start-story-mode').checked=game.storyMode;updateClock();};$('motion-toggle').onchange=e=>{reduceMotion=e.target.checked;document.body.classList.toggle('has-reduced-motion',reduceMotion);};$('audio-toggle').onchange=e=>{sound=e.target.checked;updateUI();if(sound)tone('middle');};
  action('Return to the train',closeDialog,'gold-btn');action('Read current chapter',()=>show('chapter',{id:game.chapter}),'quiet');action('Export progress',exportSave,'quiet');action('Start a new case',()=>show('reset'),'danger');
 }else if(mode==='reset'){
  heading('NEW CASE','Begin the night again?');body.innerHTML=paragraph('This clears your solved puzzles, notes, and endings in this browser. Export your progress first if you want to keep this case. Your other apps and games are not affected.');
  action('Keep my current case',()=>show('settings'),'gold-btn');action('Export first',exportSave,'quiet');action('Reset this game',()=>{game=new Mystery();for(const k of Object.keys(drafts))delete drafts[k];save();renderScene();updateUI();closeDialog();$('welcome').hidden=false;$('start-btn').textContent='Board Train No. 13';},'danger');
 }else if(mode==='endings'){
  heading('THE FINAL STATION','Where should the next minute lead?');
  if(game.solved.length<18){body.innerHTML=paragraph('Complete the investigation before choosing a final station.');action('Return',closeDialog,'gold-btn');return;}
  body.innerHTML='<p>The route display is waiting for you. Each ending is available. Once you read one, you can return here and explore the others without repeating the case.</p><div class="ending-choices">'+ENDINGS.map(e=>`<button class="ending-card" data-ending="${e.id}"><strong>${esc(e.title)}</strong><span>${esc(e.label)}<br>${esc(e.subtitle)}</span>${game.endings.includes(e.id)?'<small>ENDING READ</small>':''}</button>`).join('')+'</div>';
  document.querySelectorAll('[data-ending]').forEach(b=>b.onclick=()=>{game.chooseEnding(b.dataset.ending);save();updateUI();show('ending',{id:b.dataset.ending});});action('Read the notebook first',()=>show('notebook'),'quiet');
 }else if(mode==='ending'){
  const e=ENDINGS.find(e=>e.id===context.id);heading(`ENDING ${ENDINGS.indexOf(e)+1} OF 3`,e.title);body.innerHTML=`<div class="ending-head">${esc(e.subtitle)}</div><article class="story-text">${e.paragraphs.map(paragraph).join('')}</article><div class="hint-box">Case complete · ${game.solved.length}/18 puzzles · ${game.clues.length} evidence records · ${game.hintCount} hints revealed · ${game.endings.length}/3 endings read</div>`;
  action('Explore another ending',()=>show('endings'),'gold-btn');action('Export this case',exportSave,'quiet');action('Return to the train',closeDialog,'quiet');
 }
}

function draftFor(p){
 if(!drafts[p.id])drafts[p.id]={value:'',matches:{},switches:[false,false,true,true],sequence:[],order:p.items?.map(a=>a[0])??[],radio:{frequency:'',call:''},route:{branch:'east',crossing:'marsh',platform:'six'}};
 return drafts[p.id];
}
function renderPuzzle(id){
 const p=PUZZLES.find(p=>p.id===id)??game.current;if(!p){show('endings');return;}
 heading(`CASE FILE ${String(PUZZLES.indexOf(p)+1).padStart(2,'0')} · CHAPTER ${roman[p.chapter-1]}`,p.title);
 const missing=game.missing(p),d=draftFor(p),body=$('dialog-body');
 const refs=p.requires.map(id=>{const c=clueById[id];return `<details ${p.kind==='code'||p.kind==='order'||p.kind==='manifest'?'open':''}><summary>${esc(c.title)}${game.clues.includes(id)?' · recorded':' · not yet collected'}</summary><div class="ref-text">${game.clues.includes(id)?esc(c.text)+(c.detail?'\n\n'+esc(c.detail):''):'Find this evidence in the train before checking the puzzle.'}</div></details>`;}).join('');
 body.innerHTML=`<div class="puzzle-layout"><div class="puzzle-main"><p>${esc(p.prompt)}</p>${missing.length?`<div class="missing-evidence"><p>Collect ${missing.length} missing evidence record${missing.length===1?'':'s'} before checking this puzzle.</p>${missing.map(id=>`<button data-find="${id}">Find ${esc(clueById[id].title)}</button>`).join('')}</div>`:''}<div id="puzzle-form"></div><div id="puzzle-feedback" role="status"></div></div><aside class="reference-stack" aria-label="Evidence references">${p.id==='release'?`<div class="seal-row">${game.seals.map(s=>`<div class="seal"><b>${s}</b></div>`).join('')}</div>`:''}${refs}${p.id==='six_cases'?'<button id="puzzle-index" class="secondary-btn">Passenger descriptions</button>':''}</aside></div>`;
 document.querySelectorAll('[data-find]').forEach(b=>b.onclick=()=>locateClue(b.dataset.find));if($('puzzle-index'))$('puzzle-index').onclick=()=>show('people');
 renderForm(p,d);
 if(game.solved.includes(p.id)){const m=$('puzzle-feedback');m.className='puzzle-feedback good';m.textContent='Already solved. Your notebook remembers this one.';action('Back to the train',closeDialog,'gold-btn');}
 else {action('Check my answer',()=>submitPuzzle(p),'gold-btn').disabled=!!missing.length;action('Reveal a hint',()=>show('hint',{id:p.id}),'quiet');action('Back to the train',closeDialog,'quiet');}
}
function renderForm(p,d){
 const f=$('puzzle-form');
 if(p.kind==='choice'){
  f.innerHTML=`<div class="choice-list">${p.options.map(([value,label])=>`<label class="choice-label"><input type="radio" name="puzzle-choice" value="${value}" ${d.value===value?'checked':''}><span>${esc(label)}</span></label>`).join('')}</div>`;f.querySelectorAll('input').forEach(x=>x.onchange=()=>d.value=x.value);
 }else if(p.kind==='code'){
  f.innerHTML=`<label class="form-label" for="code-answer">Your answer</label><input id="code-answer" class="code-field" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="${esc(p.placeholder)}" value="${esc(d.value)}">`;$('code-answer').oninput=e=>d.value=e.target.value;$('code-answer').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();submitPuzzle(p);}};
 }else if(p.kind==='match'||p.kind==='manifest'){
  f.innerHTML=p.items.map(([key,label])=>`<div class="match-row"><label for="match-${key}">${esc(label)}</label><select id="match-${key}" data-match="${key}"><option value="">Choose a person or record</option>${p.choices.map(([v,l])=>`<option value="${v}" ${d.matches[key]===v?'selected':''}>${esc(l)}</option>`).join('')}</select></div>`).join('');f.querySelectorAll('[data-match]').forEach(s=>s.onchange=()=>d.matches[s.dataset.match]=s.value);
 }else if(p.kind==='radio'){
  f.innerHTML=`<div class="radio-fields"><label class="form-label">Frequency<select id="frequency" aria-label="Frequency"><option value="">Choose channel</option>${['99.2','101.3','104.6','108.0'].map(n=>`<option ${d.radio.frequency===n?'selected':''}>${n}</option>`).join('')}</select></label><label class="form-label">Call sign<select id="call-sign" aria-label="Call sign"><option value="">Choose name</option>${['ELIAS','IRIS','MARA','ROWAN'].map(n=>`<option ${d.radio.call===n?'selected':''}>${n}</option>`).join('')}</select></label></div>`;$('frequency').onchange=e=>d.radio.frequency=e.target.value;$('call-sign').onchange=e=>d.radio.call=e.target.value;
 }else if(p.kind==='switches'){
  f.innerHTML=`<div class="switch-grid">${p.labels.map((label,i)=>`<button type="button" class="switch" data-switch="${i}" aria-label="${label}" aria-pressed="${d.switches[i]}"><span class="toggle"></span>${label}<span style="display:block;margin-top:8px;font-size:11px" data-switch-status>${d.switches[i]?'ON':'OFF'}</span></button>`).join('')}</div>`;
  f.querySelectorAll('[data-switch]').forEach(b=>b.onclick=()=>{const i=Number(b.dataset.switch);d.switches[i]=!d.switches[i];b.setAttribute('aria-pressed',d.switches[i]);b.querySelector('[data-switch-status]').textContent=d.switches[i]?'ON':'OFF';});
 }else if(p.kind==='sequence'){
  f.innerHTML=`<div class="note-buttons">${p.buttons.map(([id,label])=>`<button type="button" data-note-key="${id}">${label}</button>`).join('')}</div><div id="sequence-display" class="sequence-display" aria-live="polite">${d.sequence.length?d.sequence.map(s=>s.toUpperCase()).join(' · '):'Four notes will appear here.'}</div><button id="clear-sequence" class="text-btn">Clear the notes</button>`;
  f.querySelectorAll('[data-note-key]').forEach(b=>b.onclick=()=>{if(d.sequence.length>=4){notify('Clear the notes to try a different pattern.');return;}d.sequence.push(b.dataset.noteKey);tone(b.dataset.noteKey);$('sequence-display').textContent=d.sequence.map(s=>s.toUpperCase()).join(' · ');});$('clear-sequence').onclick=()=>{d.sequence=[];$('sequence-display').textContent='Four notes will appear here.';};
 }else if(p.kind==='order'){
  f.innerHTML=d.order.map((id,i)=>`<div class="order-row"><small>${i+1}</small><span class="order-text">${esc(p.items.find(x=>x[0]===id)[1])}</span><button type="button" data-move="${id}" data-delta="-1" ${i===0?'disabled':''} aria-label="Move ${esc(p.items.find(x=>x[0]===id)[1])} earlier">Earlier</button><button type="button" data-move="${id}" data-delta="1" ${i===d.order.length-1?'disabled':''} aria-label="Move ${esc(p.items.find(x=>x[0]===id)[1])} later">Later</button></div>`).join('');
  f.querySelectorAll('[data-move]').forEach(b=>b.onclick=()=>{const i=d.order.indexOf(b.dataset.move),j=i+Number(b.dataset.delta);[d.order[i],d.order[j]]=[d.order[j],d.order[i]];renderForm(p,d);});
 }else if(p.kind==='route'){
  f.innerHTML=`<svg id="route-preview" class="route-diagram" viewBox="0 0 440 85" aria-label="Selected route preview"></svg><div class="route-controls">${p.groups.map(g=>`<label><span>${g.label}</span><select class="route-select" data-route="${g.key}" aria-label="${g.label}">${g.options.map(([v,l])=>`<option value="${v}" ${d.route[g.key]===v?'selected':''}>${l}</option>`).join('')}</select></label>`).join('')}</div>`;
  const paint=()=>{$('route-preview').innerHTML=`<path d="M15 43H120L215 15H325l100 28M120 43l95 28h110l100-28" stroke="#4b6878" stroke-width="4" fill="none"/><path d="M15 43H120L215 ${d.route.branch==='west'?15:71}H325L425 43" stroke="#d4b27c" stroke-width="4" fill="none"/><g fill="#b8d0d2"><circle cx="120" cy="43" r="6"/><circle cx="215" cy="${d.route.branch==='west'?15:71}" r="6"/><circle cx="325" cy="${d.route.branch==='west'?15:71}" r="6"/></g>`;};paint();f.querySelectorAll('[data-route]').forEach(s=>s.onchange=()=>{d.route[s.dataset.route]=s.value;paint();});
 }
}
function submitPuzzle(p){
 const d=draftFor(p),answer=p.kind==='choice'||p.kind==='code'?d.value:p.kind==='match'||p.kind==='manifest'?d.matches:p.kind==='switches'?d.switches:p.kind==='sequence'?d.sequence:p.kind==='order'?d.order:p.kind==='radio'?d.radio:d.route;
 const result=game.submit(p.id,answer);save();
 if(result.ok){renderScene();updateUI();tone('high');show('solved',{result});}
 else {const e=$('puzzle-feedback');e.className='puzzle-feedback';e.textContent=result.reason==='evidence'?'Collect the missing evidence before checking.':result.reason==='sequence'?'This puzzle is not the current lead.':'That answer does not fit all the evidence yet. Nothing was lost. Check the references, adjust your answer, or reveal a hint.';$('announcer').textContent=e.textContent;}
}
function exportSave(){const blob=new Blob([JSON.stringify(game.save(),null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='Train_No_13_Progress.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);notify('Progress exported. Keep the JSON file to restore this case.');}
function tone(note){if(!sound)return;try{audio??=new (window.AudioContext||window.webkitAudioContext)();audio.resume();const o=audio.createOscillator(),g=audio.createGain();o.type='sine';o.frequency.value={low:261.63,middle:392,high:523.25}[note]??392;g.gain.setValueAtTime(.035,audio.currentTime);g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.35);o.connect(g);g.connect(audio.destination);o.start();o.stop(audio.currentTime+.36);}catch{sound=false;updateUI();notify('Sound is unavailable. Written note labels still work.');}}
$('start-btn').onclick=()=>{game.storyMode=$('start-story-mode').checked;$('welcome').hidden=true;save();renderScene();updateUI();if(!game.readChapters.includes(game.chapter))show('chapter',{id:game.chapter});else $('scene').focus();};
$('notebook-btn').onclick=()=>show('notebook');$('people-btn').onclick=()=>show('people');$('settings-btn').onclick=()=>show('settings');$('read-story-btn').onclick=()=>show('chapter',{id:game.chapter});$('investigate-btn').onclick=()=>game.current?show('puzzle',{id:game.current.id}):show('endings');$('hint-btn').onclick=()=>game.current?show('hint',{id:game.current.id}):show('endings');$('sound-btn').onclick=()=>{sound=!sound;updateUI();if(sound)tone('middle');};$('close-dialog').onclick=closeDialog;
$('dialog').addEventListener('close',()=>{clearMovement();mode=null;context={};$('scene').focus();updateUI();});
$('import-save').onchange=async e=>{const f=e.target.files?.[0];if(!f)return;try{if(f.size>200000)throw new Error('too large');const value=JSON.parse(await f.text());if(value.app!==APP_ID||value.version!==1||!Array.isArray(value.solved))throw new Error('wrong game');game=new Mystery(value);for(const k of Object.keys(drafts))delete drafts[k];save();renderScene();updateUI();show('notebook');notify('Your case has been restored.');}catch{notify('Choose a valid Train No. 13 progress JSON file under 200 KB.');}e.target.value='';};
$('scene').tabIndex=0;$('scene').addEventListener('click',e=>{if(e.target.closest('button')||isPaused())return;const r=$('scene').getBoundingClientRect();target={x:Math.max(9,Math.min(91,(e.clientX-r.left)/r.width*100)),y:Math.max(27,Math.min(84,(e.clientY-r.top)/r.height*100))};pending=null;$('scene').focus();});
window.addEventListener('keydown',e=>{
 const k=e.key.toLowerCase();if(['input','textarea','select'].includes(e.target.tagName?.toLowerCase()))return;
 if(!$('welcome').hidden)return;
 if($('dialog').open){if(k==='p'&&mode==='pause')closeDialog();return;}
 if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(k)){e.preventDefault();keys.add(k);target=null;pending=null;}
 if(e.repeat)return;if(k==='n')show('notebook');if(k==='p'){save();show('pause');}if(k==='e'){const near=sceneObjects().map(o=>({...o,d:Math.hypot(o.x-game.player.x,o.y-game.player.y)})).filter(o=>o.d<22).sort((a,b)=>a.d-b.d)[0];if(near)activateObject(near);else notify('Move closer to a person or document, or click it to inspect.');}
});window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));window.addEventListener('blur',clearMovement);document.addEventListener('visibilitychange',()=>{clearMovement();save();});window.addEventListener('beforeunload',save);
function frame(time){const dt=last?Math.min((time-last)/1000,.3):0;last=time;if(!isPaused()){
 let dx=(keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('a')||keys.has('arrowleft')?1:0),dy=(keys.has('s')||keys.has('arrowdown')?1:0)-(keys.has('w')||keys.has('arrowup')?1:0);
 if(target){const d=Math.hypot(target.x-game.player.x,target.y-game.player.y);if(d<1){target=null;if(pending){const f=pending;pending=null;f();}}else{dx=(target.x-game.player.x)/d;dy=(target.y-game.player.y)/d;}}
 const length=Math.hypot(dx,dy);if(length){const step=Math.min(23*dt,target?Math.hypot(target.x-game.player.x,target.y-game.player.y):999);game.player.x=Math.max(9,Math.min(91,game.player.x+dx/length*step));game.player.y=Math.max(27,Math.min(84,game.player.y+dy/length*step));renderPlayer();}
 if(game.tick(dt)){save();renderScene();updateUI();show('loop');}
 }
 if(time-lastUI>400){updateClock();lastUI=time;}if(time-lastSave>5000&&$('welcome').hidden){save();lastSave=time;}requestAnimationFrame(frame);
}
$('start-btn').textContent=seenSave()?'Continue your case':'Board Train No. 13';$('start-story-mode').checked=game.storyMode;document.body.classList.toggle('has-reduced-motion',reduceMotion);renderScene();updateUI();requestAnimationFrame(frame);
