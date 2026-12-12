/* 동현전 화면: 동현랭 출전 → 키보드 전투 → 결과 → 다시 출전 준비 */
(function(){
const HINT0='<span><kbd>X</kbd>확인</span><span><kbd>Z</kbd>취소</span><span><kbd>↵</kbd>메뉴</span>'; // 전장 아래 조작 안내
const HINT_CPU='<span><kbd>Z</kbd><kbd>X</kbd>빨리 감기</span>'; // 동현AI™ 차례: Z나 X를 누르면 그 차례가 끝날 때까지 빨리 감기
const $=s=>document.querySelector(s), E=window.Engine, AI=window.AI, R=window.Render;
const canvas=$('#board'), g=canvas.getContext('2d');
/* 유닛의 이동·전투·차례 알림의 빠르기는 게임의 내용이므로 운영체제의 ‘동작 줄이기’(윈도우 ‘애니메이션 효과’ 끔 등)를 따라 짧아지지 않는다.
   동작을 줄여 보려면 주소 끝에 ?motion=reduce 를 붙인다. */
const reduced=new URLSearchParams(location.search).get('motion')==='reduce';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
// 상대(동현AI™)의 이름. 글자로 넣는 곳은 AI_T, HTML로 그리는 곳은 AI_H(TM 위첨자)
const AI_T='동현AI™', AI_H='동현AI<sup class="tm">TM</sup>';
const MAPNAME=id=>MAPS.find(m=>m.id===id).name;
const coName=n=>COS[n-1].name;
const PWNAME=(co,pw)=>!pw||pw===co?`${coName(co)} 그대로`:`${pw} · ${coName(pw)}의 ${COS[pw-1].cop.name}·${COS[pw-1].scop.name}`;
const INC=t=>t.owner&&S.players[t.owner].co===9?1100:1000;
const DIVE_WORD=(type,on)=>type==='stealth'?(on?'은폐':'은폐 해제'):(on?'잠항':'부상');
const UN=t=>UNITS[t].name;
const won=n=>n.toLocaleString('ko-KR');

/* ---------- 화면 전환과 탭 ---------- */
$('#theme').onclick=()=>{const dark=document.documentElement.dataset.theme!=='dark';document.documentElement.dataset.theme=dark?'dark':'light';$('#theme').setAttribute('aria-pressed',String(dark));};
const ATK_SND={inf:'gun',mech:'rocket',recon:'mg',tank:'cannon',md:'cannon',neo:'cannon',art:'shell',rocket:'rocket',aa:'flak',missile:'rocket',fighter:'rocket',bomber:'bomb',bcopter:'mg',stealth:'rocket',bship:'cannon',cruiser:'flak',sub:'torpedo',carrier:'rocket'};
const DOWN_SND='explode';
const SND=DHSFX('donghyun-jeon:sound'); let sndOver=null;
function sndUI(){ const b=$('#sound'); b.setAttribute('aria-pressed',String(SND.on)); b.classList.toggle('muted',!SND.on); b.title=SND.on?'효과음 켬 (M)':'효과음 끔 (M)'; }
$('#sound').onclick=()=>{ SND.set(!SND.on); sndUI(); }; sndUI();
document.addEventListener('keydown',e=>{ if(e.code!=='KeyM'||e.metaKey||e.ctrlKey||e.altKey) return; const el=document.activeElement; if(el&&(el.tagName==='TEXTAREA'||el.tagName==='SELECT'||el.tagName==='INPUT')) return; SND.set(!SND.on); sndUI(); if(S) status(SND.on?'효과음 켬':'효과음 끔'); });
let tab='play';
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{
  tab=b.dataset.tab;
  document.querySelectorAll('[data-tab]').forEach(x=>{x.classList.toggle('active',x===b);if(x===b)x.setAttribute('aria-current','page');else x.removeAttribute('aria-current');});
  document.querySelectorAll('.tab-panel').forEach(p=>p.hidden=p.id!=='tab-'+tab);
  if(tab==='play'){ fit(); if(S) $('#board-wrap').focus({preventScroll:true}); }
});
$('.brand').onclick=e=>{e.preventDefault();document.querySelector('[data-tab=play]').click();scrollTo({top:0,behavior:'smooth'});};

/* ---------- 규칙 문서 표 ---------- */
const coCard=c=>`<article><h4>${c.id} · ${c.name}<small>${c.role}</small></h4><p>${c.passive}</p><p><b>${c.cop.name}</b> ${'★'.repeat(c.cop.stars)} · ${c.cop.text}</p><p><b>${c.scop.name}</b> ${'★'.repeat(c.scop.stars)} · ${c.scop.text}</p><q>${c.line}</q></article>`;
$('#co-grid').innerHTML=COS.filter(c=>!c.army).map(coCard).join('');
$('#co-grid-bm').innerHTML=COS.filter(c=>c.army===2).map(coCard).join('');
const MT={foot:'보병',mech:'기계화',tread:'궤도',tire:'바퀴',air:'항공',ship:'함선',lander:'함선·모래톱'};
/* 병종표: 그림과 한 줄 쓰임새를 수치 앞에 둔다. */
const UNIT_NOTE={
  inf:'값이 싸다. 건물을 점령한다.',
  mech:'바주카로 전차를 친다. 산과 강에서도 느려지지 않는다. 건물을 점령한다.',
  recon:'가장 멀리 달린다. 보병에 강하고 전차에 약하다.',
  tank:'값과 힘이 고른 주력이다.',
  md:'느리지만 두껍고 세다.',
  neo:'가장 센 전차다. 연료도 넉넉하다.',
  apc:'보병 하나를 태운다. 이웃 아군의 연료·탄약을 매일 채운다.',
  art:'2~3칸 밖을 쏜다. 움직인 날에는 쏘지 못한다.',
  rocket:'3~5칸 밖을 쏜다. 붙어 온 적은 치지 못한다.',
  aa:'헬기와 비행기를 잡는다. 보병에도 강하다.',
  missile:'3~5칸 밖의 항공 유닛만 쏜다.',
  fighter:'항공 유닛만 잡는다. 가장 빠르다.',
  bomber:'땅과 바다의 유닛을 크게 부순다. 항공 유닛은 치지 못한다.',
  stealth:'땅·바다·하늘을 모두 친다. 은폐하면 전투기와 스텔스기에게만 맞는다.',
  bcopter:'값싼 항공 화력이다. 대공전차 곁은 피한다.',
  tcopter:'보병 하나를 태워 산과 바다를 넘는다.',
  bship:'2~6칸 밖의 땅과 바다를 쏜다.',
  cruiser:'잠수함과 항공 유닛을 잡는다. 헬기 둘을 싣는다.',
  lander:'보병이나 차량 둘을 싣고 모래톱에 댄다.',
  sub:'배를 잡는다. 잠항하면 잠수함과 순양함에게만 맞는다.',
  carrier:'3~8칸 밖의 항공 유닛을 쏜다. 항공 유닛 둘을 싣는다.',
  bboat:'보병 둘을 싣는다. 이웃 아군 하나를 수리한다.'
};
$('#unit-table').innerHTML='<thead><tr><th>병종</th><th>쓰임</th><th>가격</th><th>이동</th><th>이동 유형</th><th>연료</th><th>탄약</th><th>사거리</th><th>생산</th></tr></thead><tbody>'+
  UNIT_ORDER.map(t=>{const d=UNITS[t];const where=Object.keys(BUILD).find(k=>BUILD[k].includes(t));return `<tr><td><span class="unit-cell"><canvas width="16" height="16" class="on-${d.cls==="ship"?"sea":d.cls==="plane"||d.cls==="copter"?"sky":"land"}" data-unit="${t}" role="img" aria-label="${d.name} 그림"></canvas><b>${d.name}</b></span></td><td class="unit-note">${UNIT_NOTE[t]||''}</td><td>${won(d.cost)}</td><td>${d.move}</td><td>${MT[d.mt]}</td><td>${d.fuel}${d.daily?` (−${d.daily}/일)`:''}</td><td>${d.ammo||'—'}</td><td>${d.range?(d.range[0]===d.range[1]?d.range[0]:d.range.join('~')):'—'}</td><td>${{factory:'공장',airport:'공항',port:'항구'}[where]}</td></tr>`;}).join('')+'</tbody>';
document.querySelectorAll('#unit-table canvas').forEach(c=>{ const g=c.getContext('2d'); g.imageSmoothingEnabled=false; g.drawImage(R.sprite(c.dataset.unit,1),0,0); });

/* ---------- 동현랭 편집기(동현랭 시리즈와 같은 모양) ---------- */
for(const ex of examples){const o=document.createElement('option');o.value=ex.id;o.textContent=ex.title;$('#example').append(o);}
const DH_TOKEN=/(ㅋㅋ.*$)|(나는 동현이냐\?|동현이구나)|(오겡끼데스까)|(신중동역|신중동|뭉치)|(뿡뿡뿡|뿡뿡|포동이)|(꽥꽥)|(동+현아)|(동+현)|(도오*옹)|(ㅠ+)|(뚱띠|또치)/g;
const DH_CLS=[null,'t-cmt','t-frame','t-halt','t-ctl','t-out','t-in','t-assign','t-var','t-num','t-minus','t-op'];
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
function dhLine(line){let html='',last=0;line.replace(DH_TOKEN,(m,...gr)=>{const idx=gr[gr.length-2];html+=esc(line.slice(last,idx));const k=gr.slice(0,11).findIndex(x=>x!==undefined)+1;html+=`<span class="${DH_CLS[k]}">${esc(m)}</span>`;last=idx+m.length;return m;});return html+esc(line.slice(last));}
const code=$('#code'), area=document.createElement('div'), hl=document.createElement('div');
area.className='code-area'; hl.id='hl'; hl.setAttribute('aria-hidden','true'); code.parentNode.insertBefore(area,code); area.append(hl,code);
function hlSync(){hl.scrollTop=code.scrollTop;hl.scrollLeft=code.scrollLeft;}
function hlMetrics(){const cs=getComputedStyle(code);for(const p of ['paddingTop','paddingRight','paddingBottom','paddingLeft','fontFamily','fontSize','lineHeight','tabSize','letterSpacing'])hl.style[p]=cs[p];}
function highlight(){hlMetrics();hl.innerHTML=code.value.split('\n').map(l=>`<span class="ln">${dhLine(l)||' '}</span>`).join('')+'<span class="ln"> </span>';hlSync();}
code.addEventListener('scroll',()=>{hlSync();$('#lines').scrollTop=code.scrollTop;});addEventListener('resize',()=>{highlight();fit();});
function indent(){
  const text=code.value,lines=text.split('\n'),lead=l=>l.length-l.replace(/^[ \t]+/,'').length;
  const next=lines.map(l=>{const b=l.slice(lead(l));if(!b)return '';if(b.startsWith('ㅋㅋ'))return '   '+b;const s=b.split('~')[0].replace(/ㅋㅋ.*$/,'').trim();return (s==='나는 동현이냐?'||s==='동현이구나'?'':'  ')+b;});
  const {selectionStart:a,selectionEnd:b,selectionDirection:dir,scrollTop:y,scrollLeft:x}=code;
  const moved=p=>{let o=0,n=0;for(let i=0;i<lines.length;i++){const L=lines[i].length;if(p<=o+L){const c=p-o,ol=lead(lines[i]),nl=lead(next[i]);return n+Math.min(next[i].length,c<ol?nl:c-ol+nl);}o+=L+1;n+=next[i].length+1;}return n;};
  const value=next.join('\n'),na=moved(a),nb=moved(b);if(value===text&&na===a&&nb===b)return;if(value!==text)code.value=value;code.setSelectionRange(na,nb,dir);code.scrollTop=y;code.scrollLeft=x;
}
function codeChanged(e){if(!e?.isComposing)indent();const n=code.value.split('\n').length;$('#line-count').textContent=n+'줄';$('#lines').textContent=Array.from({length:n},(_,i)=>i+1).join('\n');highlight();}
code.addEventListener('compositionend',()=>codeChanged());
// 커서가 들여쓰기 안에 놓이면 들여쓰기 뒤로 옮기고, 들여쓰기 바로 뒤에서 Backspace를 누르면 윗줄과 합친다
function codeLead(){const a=code.selectionStart,v=code.value,ls=v.lastIndexOf('\n',a-1)+1,le=v.indexOf('\n',ls);return {a,ls,lead:/^[ \t]*/.exec(v.slice(ls,le<0?v.length:le))[0].length};}
document.addEventListener('selectionchange',()=>{if(document.activeElement!==code||code.selectionStart!==code.selectionEnd)return;const {a,ls,lead}=codeLead();if(a-ls<lead)code.setSelectionRange(ls+lead,ls+lead);});
code.addEventListener('beforeinput',e=>{
  const {a,ls,lead}=codeLead();
  if(a!==code.selectionEnd)return;
  if(e.inputType==='deleteContentBackward'&&ls>0&&a>ls&&a-ls<=lead){e.preventDefault();code.setRangeText('',ls-1,a,'end');codeChanged();}
});
code.oninput=codeChanged;
code.addEventListener('keydown',e=>{if((e.metaKey||e.ctrlKey)&&e.key==='Enter'){e.preventDefault();sortie();}});
function selectExample(){const ex=examples.find(e=>e.id===$('#example').value);code.value=ex.code;$('#example-note').textContent=ex.note;codeChanged();autoPreview();}
/* 실행 전 미리보기: 예제를 고르거나 코드를 고치면 코드가 고른 지도를 전장에 조용히 띄운다(출전 명령 6은 무시, 오류면 그대로 둔다) */
var pvTimer=0, pvKey='';
function autoPreview(now){
  clearTimeout(pvTimer);
  const go=()=>{ if(S) return; let p; try{ p=parseSortie(Donghyun.run(code.value,{maxSteps:300000}).output); }catch(e){ return; }
    if(p.err.length) return; cfg=p.c; sortieCard(cfg); const k=JSON.stringify(cfg); if(k!==pvKey){ pvKey=k; preview(cfg); } };
  if(now) go(); else pvTimer=setTimeout(go,300);
}
code.addEventListener('input',()=>autoPreview());
$('#example').onchange=selectExample; selectExample();
$('#save').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([code.value+'\n'],{type:'text/plain;charset=utf-8'}));a.download='sortie.dh';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);};
$('#open').onchange=async e=>{const f=e.target.files[0];if(!f)return;code.value=(await f.text()).replace(/\r/g,'').replace(/\n$/,'');codeChanged();autoPreview();e.target.value='';};
$('#run').onclick=()=>sortie();

/* ---------- 출전 규약 ---------- */
const DEFAULT={map:1,co1:1,co2:1,pw1:0,pw2:0,first:1,funds:0,seed:0};
let cfg={...DEFAULT};
function parseSortie(out){
  const tok=out.split(/\s+/).filter(Boolean).map(Number), c={...DEFAULT}, err=[];
  let go=false;
  const rule={1:['지도','map',v=>v>=1&&v<=MAPS.length,'1~'+MAPS.length],2:['나의 지휘관','co1',v=>v>=1&&v<=COS.length,'1~'+COS.length],3:[AI_T+' 지휘관','co2',v=>v>=1&&v<=COS.length,'1~'+COS.length],
    4:['선공','first',v=>v===1||v===2,'1 또는 2'],5:['시작 자금','funds',v=>v>=0&&v<=30000&&v%1000===0,'0~30000, 1000 단위'],7:['난수 시드','seed',v=>v>=1&&v<=2147483646,'1~2147483646'],
    8:['나의 특수기술','pw1',v=>v>=1&&v<=COS.length,'1~'+COS.length],9:[AI_T+' 특수기술','pw2',v=>v>=1&&v<=COS.length,'1~'+COS.length]};
  for(let i=0;i<tok.length;i++){
    const n=tok[i];
    if(go){ err.push(`출전 명령 6 뒤에 ${tok.length-i}개의 정수가 더 나왔다. 6은 마지막에 출력하자.`); break; }
    if(n===6){ go=true; continue; }
    const r=rule[n];
    if(!r){ err.push(`${i+1}번째 정수 ${n}은 출전 명령이 아니다. 명령은 1~9이다.`); break; }
    if(i+1>=tok.length){ err.push(`명령 ${n}(${r[0]}) 뒤에 값이 없다.`); break; }
    const v=tok[++i];
    if(!r[2](v)){ err.push(`${r[0]} 값 ${v}은 쓸 수 없다. ${r[3]}만 된다.`); break; }
    c[r[1]]=v;
  }
  return {c,go,err};
}
function sortieCard(c){
  $('#sortie-card').innerHTML=[['지도',`${c.map} · ${MAPNAME(c.map)}`],['나의 지휘관',`${c.co1} · ${coName(c.co1)}`],[AI_H,`${c.co2} · ${coName(c.co2)}`],['나의 특수기술',PWNAME(c.co1,c.pw1)],[AI_H+' 특수기술',PWNAME(c.co2,c.pw2)],
    ['선공',c.first===1?'나':AI_H],['시작 자금',`${won(c.funds)} · 첫날 수입 +${won(firstIncome(c))}`],
    ['난이도 · 안개','보통 · 없음','only-m'],['난이도','보통','only-d'],['안개','없음','only-d']] // 휴대폰(2칸 줄)은 한 칸으로, 데스크톱(3칸 줄)은 두 칸으로 나눠 3×3을 채운다
    .map(([a,b,k])=>`<div${k?` class="${k}"`:''}><span>${a}</span><strong>${b}</strong></div>`).join('');
}
// 첫날 수입: 시작 자금과 별도로 첫날 차례가 시작될 때 가진 시설 수만큼 받는다(원작과 같다)
function firstIncome(c){ try{ const s=E.newGame({map:c.map,co1:c.co1,co2:c.co2,pw1:c.pw1,pw2:c.pw2,first:c.first,funds:0,seed:1}); return E.incomeOf(s,1); }catch(e){ return 0; }
}
function result(text,kind){ const r=$('#result'); r.textContent=text; r.dataset.kind=kind||''; }
function sortie(){
  if(S) return;
  let out;
  try{ const r=Donghyun.run(code.value,{maxSteps:300000}); out=r.output; if(r.halted && !out.trim()){} }
  catch(e){ result(`동현랭 오류${e.line?` (${e.line}줄)`:''}: ${e.message}`,'error'); status('동현랭 오류','error'); return; }
  const p=parseSortie(out);
  if(p.err.length){ result('출전 규약 오류: '+p.err[0],'error'); status('출전 규약 오류','error'); return; }
  cfg=p.c; sortieCard(cfg); preview(cfg);
  if(!p.go){ result(`설정을 읽었다(${MAPNAME(cfg.map)} · ${coName(cfg.co1)} 대 ${coName(cfg.co2)}). 출전 명령 6을 마지막에 출력하면 전장에 나간다.`); status('설정만 읽음'); return; }
  startGame(cfg);
}
function status(t,kind){ const s=$('#status'); s.textContent=t; s.dataset.kind=kind||''; }

/* ---------- 상태 ---------- */
let S=null, mode='setup', ui={cursor:null,fx:[],terrainVer:0}, sel=null, orig=null, reachR=null, menu=null, tgt=null, spots=null, busy=false, fast=false, committed=false, info=null;
let previewS=null;
function preview(c){ previewS=E.newGame({map:c.map,co1:c.co1,co2:c.co2,first:1,funds:0,seed:1}); previewS.units=[]; ui={cursor:null,fx:[],terrainVer:(ui.terrainVer||0)+1}; size(previewS); $('#day').textContent=MAPNAME(c.map); $('#turn-badge').textContent=''; $('#turn-badge').className=''; $('#tile-info').textContent=MAPS.find(m=>m.id===c.map).note; }
function size(s){ canvas.width=s.map.W*R.T; canvas.height=s.map.H*R.T+R.PAD; fit(); }
function fit(){
  if(!canvas.width) return;
  const full=document.getElementById('stage-full');
  if(full&&full.classList.contains('fs')){ /* 전체 화면: 띠와 화면 버튼을 뺀 자리에 비율을 지켜 최대로 */
    const side=full.classList.contains('side'), cs=getComputedStyle(full), h=el=>el&&el.offsetHeight||0;
    let aw=full.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight), ah=full.clientHeight-parseFloat(cs.paddingTop)-parseFloat(cs.paddingBottom);
    if(side) aw-=2*190+20; else ah-=h(full.querySelector('.board-top'))+h(full.querySelector('.board-bottom'))+h(full.querySelector('.touchpad'))+30;
    canvas.style.width=Math.max(120,Math.min(aw,ah*canvas.width/canvas.height))+'px'; canvas.style.margin='0 auto'; return; }
  const st=canvas.parentElement, w=st.clientWidth; if(!w) return;
  const maxH=Math.max(260,innerHeight-230), byH=maxH*canvas.width/canvas.height;
  canvas.style.width=Math.min(w,byH)+'px'; canvas.style.margin='0 auto';
}
function frame(now){
  const s=S||previewS;
  if(s){ g.clearRect(0,0,canvas.width,canvas.height); R.draw(g,s,ui,now); }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

/* ---------- 게임 시작·종료 ---------- */
function startGame(c){
  S=E.newGame({map:c.map,co1:c.co1,co2:c.co2,pw1:c.pw1||0,pw2:c.pw2||0,first:c.first,funds:c.funds,seed:c.seed||undefined});
  S.events.length=0;
  ui={cursor:null,fx:[],terrainVer:(ui.terrainVer||0)+1}; size(S);
  const hq=findHQ(1); ui.cursor=[hq[0],hq[1]];
  $('#setup-panel').hidden=true; $('#hud').hidden=false; $('#board-wrap').classList.add('live'); $('#touchpad').classList.add('on'); $('#full').disabled=false;
  $('#log').innerHTML=''; log(`${MAPNAME(c.map)} · ${coName(c.co1)} 대 ${coName(c.co2)} · 출전.`,0);
  fit(); $('#board-wrap').focus({preventScroll:true}); $('#board-wrap').scrollIntoView({block:'nearest',behavior:reduced?'auto':'smooth'});
  mode='idle'; hud();
  beginTurn();
}
function findHQ(p){ for(let y=0;y<S.map.H;y++) for(let x=0;x<S.map.W;x++){ const t=S.map.grid[y][x]; if(t.t==='hq'&&t.owner===p) return [x,y]; } return [0,0]; }
function backToSetup(){
  S=null; mode='setup'; closeMenu(); $('#result-card').hidden=true; $('#banner').hidden=true;
  $('#setup-panel').hidden=false; $('#hud').hidden=true; $('#board-wrap').classList.remove('live'); $('#touchpad').classList.remove('on'); exitFull(); $('#full').disabled=true;
  preview(cfg); renderSlotList(); status('출전 준비'); result('다시 출전하려면 코드를 고치거나 그대로 출전을 누르자.'); $('#hint').innerHTML=HINT0;
}
$('#concede').onclick=()=>{ if(!S||S.winner||mode==='cpu') return; confirmMenu('항복하고 출전 준비로 돌아갈까?',[['항복한다',()=>{E.concede(S,1);finishCheck();}],['계속 싸운다',()=>{}]]); };
async function banner(text,sub,cls,ms=950){
  const b=$('#banner'); b.className='banner '+(cls||''); b.innerHTML=esc(text)+(sub?`<small>${esc(sub)}</small>`:''); b.hidden=false;
  await sleep(reduced||fast?Math.min(ms,350):ms); b.hidden=true;
}
async function beginTurn(){
  busy=true; processEvents(); $('#hint').innerHTML=HINT0;
  const p=S.turn; if(p===2) mode='cpu'; hud();
  await banner(`${S.day}일째 · ${p===1?'나의 차례':AI_T+' 차례'}`,`${coName(S.players[p].co)} · 자금 ${won(S.players[p].funds)}`,'p'+p);
  busy=false;
  if(finishCheck()) return;
  if(p===2) runCPU(); else { mode='idle'; const r=E.readyUnits(S,1); if(r.length){} hud(); }
}
/* 승리 축하: 팡파르(약 10초)와 꽃비. 결과 카드가 닫히거나 다른 판이 열리면 함께 멈춘다. 소리를 꺼 두어도 꽃비는 내린다. 꽃잎은 결과 카드 자리를 비켜 간다.
   `?motion=reduce`로 열면 꽃잎이 떨어지지 않고 멈춘 채로 보인다 */
function fete(){ const s=S; SND.play('pomp'); DHPETALS.start($('.board-stage'),{dur:10.4,still:reduced,hole:()=>{ const c=$('#result-card>div'); if(!c) return null; const a=c.getBoundingClientRect(), b=$('.board-stage').getBoundingClientRect(); return [a.left-b.left,a.top-b.top,a.width,a.height]; },alive:()=>S===s&&!$('#result-card').hidden,cut:()=>SND.stop()}); }
function finishCheck(){
  if(!S||!S.winner) return false;
  processEvents(); mode='over'; closeMenu(); hud();
  const win=S.winner===1, P=S.players;
  if(sndOver!==S){ sndOver=S; if(win) fete(); else SND.play('lose'); }
  const card=$('#result-card');
  card.innerHTML=`<div><h3>${win?'승리':'패배'}</h3><p>${S.day}일째 · ${esc(S.reason)}${win?' · 붉은 진영이 이겼다.':' · 푸른 진영이 이겼다.'}</p>
  <dl><dt></dt><dt>나</dt><dt>${AI_H}</dt><dt>만든 유닛</dt><dd>${P[1].built}</dd><dd>${P[2].built}</dd><dt>무찌른 유닛</dt><dd>${P[1].kills}</dd><dd>${P[2].kills}</dd><dt>잃은 유닛</dt><dd>${P[1].lost}</dd><dd>${P[2].lost}</dd><dt>거점</dt><dd>${E.propsOf(S,1)}</dd><dd>${E.propsOf(S,2)}</dd></dl>
  <button id="again">출전 준비로 <kbd>X</kbd></button></div>`;
  card.hidden=false; $('#again').onclick=backToSetup;
  status(win?'승리':'패배'); log(`${win?'승리':'패배'} · ${S.reason}`,0);
  return true;
}

/* ---------- 기록과 효과 ---------- */
function log(html,p){ const li=document.createElement('li'); li.className=p?'p'+p:''; li.innerHTML=html; const l=$('#log'); l.prepend(li); $('#fs-log').textContent=li.textContent; while(l.children.length>80) l.lastChild.remove(); }
const side=p=>p===1?'나':AI_T;
const TN=t=>TERRAIN[t].name;
function processEvents(){
  if(!S) return; const now=performance.now();
  for(const e of S.events){
    if(e.k==='attack'){ log(`<b>${UN(e.at)}</b> → ${UN(e.dt)} ${e.dmg}%${e.counter?` · 반격 ${e.counter}%`:''}${e.bonds?` · 전쟁 채권 +${won(e.bonds)}`:''}`,e.ao); if(S.turn===1){ if(e.first&&e.counter) { SND.play(ATK_SND[e.dt]||'gun'); SND.play(ATK_SND[e.at]||'gun',0.3); } else { SND.play(ATK_SND[e.at]||'gun'); if(e.counter) SND.play(ATK_SND[e.dt]||'gun',0.35); } }
      ui.fx.push({k:'hit',x:e.dx,y:e.dy,t0:now,dur:420},{k:'num',x:e.dx,y:e.dy,t0:now,dur:900,text:'-'+e.dmg,col:'#ffe27a'});
      if(e.counter) ui.fx.push({k:'hit',x:e.ax,y:e.ay,t0:now+260,dur:420},{k:'num',x:e.ax,y:e.ay,t0:now+260,dur:900,text:'-'+e.counter,col:'#ffb0a0'}); }
    else if(e.k==='destroy'){ log(`${side(e.owner)}의 <b>${UN(e.type)}</b> 격파`,3-e.owner); if(S.turn===1) SND.play(DOWN_SND,0.45); ui.fx.push({k:'boom',x:e.x,y:e.y,t0:now+120,dur:650}); }
    else if(e.k==='crash'){ log(`${side(e.owner)}의 <b>${UN(e.type)}</b> 연료가 떨어져 사라졌다`,e.owner); }
    else if(e.k==='capture'){ log(e.done?`<b>${UN(e.type)}</b> ${TN(e.tt)} 점령 완료`:`<b>${UN(e.type)}</b> ${TN(e.tt)} 점령 중 · 남은 ${e.left}`,e.owner); if(e.done&&!S.winner) SND.play(e.owner===1?'cheer':'alert'); if(e.done) ui.terrainVer++; }
    else if(e.k==='build'){ log(`<b>${UN(e.type)}</b> 생산`,e.owner); }
    else if(e.k==='power'){ log(`<b>${coName(S.players[e.p].co)}</b> · ${e.name}`,e.p); ui.fx.push({k:'power',x:0,y:0,t0:now,dur:900}); }
    else if(e.k==='load'){ log(`<b>${UN(e.type)}</b> ${UN(e.into)}에 탑승`,e.owner); }
    else if(e.k==='unload'){ log(`<b>${UN(e.type)}</b> 하차`,e.owner); }
    else if(e.k==='repair'){ log(`<b>${UN(e.type)}</b> → ${UN(e.tt)} ${e.heal?`수리 +1 · 값 ${won(e.price)}`:e.poor?'자금이 모자라 보충만':'보충'}`,e.owner); if(S.turn===1) SND.play('rows');
      ui.fx.push({k:'num',x:e.x,y:e.y,t0:now,dur:900,text:e.heal?'+1':'+',col:'#b8f2a0'}); }
    else if(e.k==='join'){ log(`<b>${UN(e.type)}</b> 합류`,e.owner); }
    else if(e.k==='turn'){ log(`${e.day}일째 · ${side(e.p)} 차례 · 수입 ${won(e.income)}`,e.p); }
  }
  S.events.length=0;
}

/* ---------- 정보 표시 ---------- */
function stars(P,co){ const max=co.scop.stars, have=P.meter/STAR_VALUE; let h='';
  for(let i=0;i<max;i++){ const on=have>=i+1; h+=`<i class="${on?'on':''} ${i>=co.cop.stars?'big':''}" title="${i+1}"></i>`; } return h; }
function hud(){
  if(!S) return;
  $('#co-cards').innerHTML=[1,2].map(p=>{const P=S.players[p], co=COS[P.co-1], pw=E.powOf(S,p), n=S.units.filter(u=>u.owner===p).length;
    return `<div class="co-card p${p} ${S.turn===p&&!S.winner?'turn':''}"><div class="who"><span>${p===1?'나 · 붉은 진영':AI_H+' · 푸른 진영'}</span><span>${S.turn===p?'차례':''}</span></div>
    <div class="nm"><span class="co-face">${co.name[0]}</span><div><strong>${co.name}</strong><small>${co.role}${pw!==co?` · 특수기술 ${pw.name}`:''}</small></div></div>
    <dl><dt>자금</dt><dd>${won(P.funds)}</dd><dt>거점</dt><dd>${E.propsOf(S,p)}</dd><dt>유닛</dt><dd>${n}</dd></dl>
    <div class="stars" aria-label="지휘관 능력 별 ${Math.floor(P.meter/STAR_VALUE)}개">${stars(P,pw)}</div>
    ${P.power?`<span class="power-tag">${P.power===2?pw.scop.name:pw.cop.name} 사용 중</span>`:''}</div>`;}).join('');
  $('#fs-co').innerHTML=[1,2].map(p=>{const P=S.players[p], co=COS[P.co-1], pw=E.powOf(S,p); return `<span class="fc p${p}${S.turn===p&&!S.winner?' turn':''}"><b>${p===1?'나':AI_H}</b> ${co.name} · 자금 ${won(P.funds)} · 거점 ${E.propsOf(S,p)} · 유닛 ${S.units.filter(u=>u.owner===p).length} · ★${Math.floor(P.meter/STAR_VALUE)}${P.power?` · ${P.power===2?pw.scop.name:pw.cop.name} 사용 중`:''}</span>`;}).join('');
  $('#day').textContent=`${S.day}일째`;
  const tb=$('#turn-badge'); tb.textContent=S.turn===1?'나의 차례':AI_T+' 차례'; tb.className='p'+S.turn;
  if(!S.winner) status(mode==='cpu'||S.turn===2?AI_T+'가 생각하는 중':'나의 차례 · '+({idle:'유닛을 고르자',move:'갈 곳을 고르자',action:'명령을 고르자',target:'공격 대상을 고르자',unload:'내릴 곳을 고르자',repair:'수리할 유닛을 고르자',menu:'메뉴',build:'생산',info:'정보'}[mode]||''));
  infoCard();
}
function infoCard(){
  const box=$('#info-card'); if(!S||!ui.cursor){ box.innerHTML=''; return; }
  if(mode==='target'&&tgt){ const t=tgt.list[tgt.i], f=E.forecast(S,sel,t,sel.x,sel.y);
    box.innerHTML=`<h3>${UN(sel.type)} → ${UN(t.type)}<small>예상</small></h3><div class="forecast"><div><span>내 공격</span><strong>${f.lo}~${f.hi}%</strong></div><div><span>상대 반격</span><strong>${f.counterMin===f.counter?f.counter:f.counterMin+'~'+f.counter}%</strong></div></div><p>상대 체력 ${Math.ceil(t.hp/10)} · ${TN(S.map.grid[t.y][t.x].t)} ★${UNITS[t.type].mt==='air'?0:TERRAIN[S.map.grid[t.y][t.x].t].def}. 운에 따라 범위 안에서 정해진다.</p>`;
    $('#tile-info').textContent=`예상 피해 ${f.lo}~${f.hi}% · 반격 최대 ${f.counter}%`; return; }
  if(mode==='repair'&&spots){ const t=spots.units[spots.i], pl=E.repairPlan(S,sel,t), dd=UNITS[t.type];
    const what=pl.heal?`체력 ${pl.hp} → ${pl.hp+1} · 값 ${won(pl.price)}`:pl.full?'체력이 가득하다 · 보충만 한다':`자금이 모자라다(값 ${won(pl.price)}) · 보충만 한다`;
    box.innerHTML=`<h3>${UN(sel.type)} → ${UN(t.type)}<small>수리</small></h3><div class="row"><span>${what}</span><span>연료 <b>${t.fuel}</b> → ${dd.fuel}</span><span>탄약 <b>${dd.ammo?t.ammo+' → '+dd.ammo:'—'}</b></span></div><p>수리받은 유닛은 이번 차례에 그대로 움직일 수 있다.</p>`;
    $('#tile-info').textContent=`수리 · ${UN(t.type)} · ${what}`;
    if($('#stage-full').classList.contains('fs')) $('#fs-info').textContent=`수리 · ${UN(t.type)} · ${what}`; return; }
  const [x,y]=ui.cursor, t=S.map.grid[y][x], u=E.unitAt(S,x,y), td=TERRAIN[t.t];
  let h=`<h3>${td.name}${td.prop?` · ${t.owner?side(t.owner):'중립'}`:''}<small>방어 ★${td.def}</small></h3>`;
  if(td.prop) h+=`<div class="row"><span>점령값 <b>${t.capId?t.cp:20}</b>/20</span><span>${t.t==='hq'?'점령하면 승리':t.t==='city'?`수입 ${INC(t)} · 회복`:`수입 ${INC(t)} · 생산`}</span></div>`;
  if(u){ const d=UNITS[u.type], r=E.rangeOf(S,u);
    h+=`<h3 style="margin-top:8px">${d.name} · ${side(u.owner)}<small>체력 ${Math.ceil(u.hp/10)}/10</small></h3><div class="row"><span>이동 <b>${E.moveOf(S,u)}</b></span><span>연료 <b>${u.fuel}</b>/${d.fuel}</span><span>탄약 <b>${d.ammo?u.ammo+'/'+d.ammo:'—'}</b></span><span>사거리 <b>${r?(r[0]===r[1]?r[0]:r.join('~')):'—'}</b></span>${u.dived?`<span><b>${u.type==='stealth'?'은폐':'잠항'} 중</b></span>`:''}${u.cargo.length?`<span>탑재 <b>${u.cargo.map(c=>UN(c.type)).join(', ')}</b></span>`:''}${u.dived?'<span><b>잠항 중</b></span>':''}</div>`;
    if(u.owner===1&&S.turn===1&&mode==='idle') h+=`<p>${u.done?'이번 차례에 행동을 마쳤다.':'X로 고르면 이동 범위가 보인다.'}</p>`;
  } else if(mode==='idle'&&S.turn===1){ const b=E.canBuildAt(S,1,x,y); h+=`<p>${b.length?'X로 생산 메뉴를 연다.':'Enter로 메뉴(지휘관 능력 · 턴 종료)를 연다.'}</p>`; }
  box.innerHTML=h;
  $('#tile-info').textContent=`${td.name} ★${td.def}${u?` · ${UNITS[u.type].name} ${Math.ceil(u.hp/10)}`:''}`;
  if($('#stage-full').classList.contains('fs')) $('#fs-info').textContent=box.innerText.split('\n').map(t=>t.trim()).filter(Boolean).join(' · ');
}

/* ---------- 메뉴 ---------- */
function openMenu(title,items,onCancel){
  menu={title,items,i:Math.max(0,items.findIndex(it=>!it.off)),onCancel};
  drawMenu(); hud();
}
function drawMenu(){
  const m=$('#menu'); if(!menu){ m.hidden=true; return; }
  m.innerHTML=(menu.title?`<h4>${esc(menu.title)}</h4>`:'')+menu.items.map((it,i)=>`<div class="mi ${i===menu.i?'sel':''} ${it.off?'off':''}" role="menuitem" data-i="${i}"><span>${esc(it.label)}</span>${it.note?`<small>${esc(it.note)}</small>`:''}</div>`).join('');
  m.hidden=false;
  const right=ui.cursor && ui.cursor[0] < S.map.W/2;
  m.style.left=right?'auto':'8px'; m.style.right=right?'8px':'auto'; m.style.top='8px';
  m.querySelectorAll('.mi').forEach(el=>el.onclick=()=>{menu.i=+el.dataset.i;drawMenu();key('z');});
  m.querySelector('.sel')?.scrollIntoView({block:'nearest'});
}
function closeMenu(){ menu=null; $('#menu').hidden=true; }
function confirmMenu(q,opts){ const prev=mode; mode='menu'; openMenu(q,opts.map(([label,fn])=>({label,fn:()=>{closeMenu();mode=prev==='menu'?'idle':prev;fn();hud();}})),()=>{mode=prev==='menu'?'idle':prev;}); }
function mainMenu(){
  const P=S.players[1], co=E.powOf(S,1), items=[];
  if(!P.power){
    items.push({label:co.cop.name,note:'★'.repeat(co.cop.stars),off:P.meter<co.cop.stars*STAR_VALUE,fn:()=>usePower(1)});
    items.push({label:co.scop.name,note:'★'.repeat(co.scop.stars),off:P.meter<co.scop.stars*STAR_VALUE,fn:()=>usePower(2)});
  }
  items.push({label:'턴 종료',fn:endTurnAsk});
  items.push({label:'저장',fn:saveMenu});
  items.push({label:'불러오기',fn:loadMenu});
  items.push({label:'항복',fn:()=>$('#concede').click()});
  mode='menu'; openMenu(`${S.day}일째 · ${coName(P.co)}`,items,()=>{mode='idle';});
}

/* ---------- 저장 · 불러오기 ----------
   판 전체(지도 점령 상태·유닛·자금·별·날짜·차례·난수 상태)를 JSON으로 옮긴다.
   수송 유닛의 cargo는 유닛 객체를 직접 가리키므로 id로 바꿔 저장하고, 불러올 때 다시 잇는다. */
const SAVE_FORMAT='donghyun-jeon-save', SAVE_VERSION=1, SLOT_KEY=n=>'donghyun-jeon:slot'+n, SLOTS=3;
function snapshot(){
  const state=JSON.parse(JSON.stringify(S,(k,v)=>k==='cargo'?v.map(c=>c.id):(k==='events'?[]:v)));
  const logs=[...$('#log').children].reverse().map(li=>({c:li.className,h:li.innerHTML}));
  return {format:SAVE_FORMAT,version:SAVE_VERSION,savedAt:new Date().toISOString(),
    summary:{map:S.map.id,mapName:MAPNAME(S.map.id),day:S.day,co1:coName(S.players[1].co),co2:coName(S.players[2].co)},state,logs};
}
function restore(data){
  if(!data||data.format!==SAVE_FORMAT) throw new Error('동현전 저장 파일이 아니다.');
  if(data.version!==SAVE_VERSION) throw new Error('지원하지 않는 저장 형식 버전이다('+data.version+').');
  const st=data.state, m=MAPS.find(m=>m.id===st?.map?.id);
  if(!m||st.map.W!==m.W||st.map.H!==m.H||!Array.isArray(st.map.grid)||st.map.grid.length!==m.H) throw new Error('지도 정보가 맞지 않는다.');
  if(!Array.isArray(st.units)||st.units.some(u=>!UNITS[u.type])) throw new Error('유닛 정보가 맞지 않는다.');
  if(!st.players||!st.players[1]||!st.players[2]||!COS[st.players[1].co-1]||!COS[st.players[2].co-1]||(st.players[1].pw&&!COS[st.players[1].pw-1])||(st.players[2].pw&&!COS[st.players[2].pw-1])) throw new Error('지휘관 정보가 맞지 않는다.');
  if(st.winner) throw new Error('이미 끝난 판이다.');
  const byId=new Map(st.units.map(u=>[u.id,u]));
  for(const u of st.units){ u.cargo=(u.cargo||[]).map(id=>byId.get(id)).filter(Boolean); }
  st.events=[];
  closeMenu(); $('#result-card').hidden=true; $('#banner').hidden=true; clearSel();
  S=st; ui={cursor:null,fx:[],terrainVer:(ui.terrainVer||0)+1}; size(S);
  const hq=findHQ(1); ui.cursor=[hq[0],hq[1]];
  $('#setup-panel').hidden=true; $('#hud').hidden=false; $('#board-wrap').classList.add('live'); $('#touchpad').classList.add('on'); $('#full').disabled=false;
  const l=$('#log'); l.innerHTML=''; for(const e of (data.logs||[]).slice(-79)){ const li=document.createElement('li'); li.className=String(e.c||'').replace(/[^a-z0-9 ]/gi,''); li.innerHTML=String(e.h||''); l.prepend(li); }
  log(`${S.day}일째 판을 불러왔다.`,0);
  fit(); $('#board-wrap').focus({preventScroll:true});
  busy=false; fast=false; mode='idle'; $('#hint').innerHTML=HINT0; hud();
  if(S.turn===2) runCPU();
}
function readSlot(n){ try{ const t=localStorage.getItem(SLOT_KEY(n)); return t?JSON.parse(t):null; }catch(e){ return null; } }
function slotNote(d){ if(!d) return '비어 있음'; const t=new Date(d.savedAt); const pad=v=>String(v).padStart(2,'0');
  return `${d.summary.mapName} · ${d.summary.day}일째 · ${t.getMonth()+1}/${t.getDate()} ${pad(t.getHours())}:${pad(t.getMinutes())}`; }
function toast(t){ log(t,0); status(t); }
function saveToSlot(n){
  try{ localStorage.setItem(SLOT_KEY(n),JSON.stringify(snapshot())); toast(`브라우저 칸 ${n}에 저장했다.`); }
  catch(e){ toast('브라우저 저장에 실패했다. 파일로 내려받아 저장하자.'); }
}
function deleteSlot(n){ try{ localStorage.removeItem(SLOT_KEY(n)); }catch(e){} }
function saveToFile(){
  const d=snapshot(), a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify(d)],{type:'application/json'}));
  a.download=`donghyun-jeon-map${d.summary.map}-day${d.summary.day}.dhsave`; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  toast('저장 파일을 내려받았다.');
}
function saveMenu(){
  const items=[];
  for(let n=1;n<=SLOTS;n++){ const d=readSlot(n);
    items.push({label:`브라우저 칸 ${n}`,note:slotNote(d),fn:()=>{ if(d) confirmMenu(`칸 ${n}에 덮어쓸까?`,[['덮어쓴다',()=>saveToSlot(n)],['그만둔다',()=>{}]]); else { closeMenu(); mode='idle'; saveToSlot(n); hud(); } }}); }
  items.push({label:'파일로 내려받기',note:'.dhsave',fn:()=>{ closeMenu(); mode='idle'; saveToFile(); hud(); }});
  items.push({label:'브라우저 칸 지우기',note:'',off:!Array.from({length:SLOTS},(_,i)=>readSlot(i+1)).some(Boolean),fn:()=>{ closeMenu(); deleteMenu(); }});
  mode='menu'; openMenu('저장',items,()=>{ mainMenu(); return false; });
}
function deleteMenu(){
  const items=[];
  for(let n=1;n<=SLOTS;n++){ const d=readSlot(n);
    items.push({label:`브라우저 칸 ${n}`,note:slotNote(d),off:!d,fn:()=>confirmMenu(`칸 ${n}${n===2?"를":"을"} 지울까? 되돌릴 수 없다.`,[['지운다',()=>{ deleteSlot(n); toast(`브라우저 칸 ${n}${n===2?"를":"을"} 지웠다.`); }],['그만둔다',()=>{}]])}); }
  mode='menu'; openMenu('지울 칸',items,()=>{ saveMenu(); return false; });
}
function loadFrom(d){ try{ restore(d); }catch(e){ const msg='불러오기 실패: '+e.message; if(S){ toast(msg); } else { result(msg,'error'); status('불러오기 실패','error'); } } }
function loadMenu(){
  const items=[];
  for(let n=1;n<=SLOTS;n++){ const d=readSlot(n);
    items.push({label:`브라우저 칸 ${n}`,note:slotNote(d),off:!d,fn:()=>confirmMenu('지금 판을 버리고 불러올까?',[['불러온다',()=>loadFrom(readSlot(n))],['그만둔다',()=>{}]])}); }
  items.push({label:'파일에서 불러오기',note:'.dhsave',fn:()=>{ closeMenu(); mode='idle'; hud(); $('#load-file').click(); }});
  mode='menu'; openMenu('불러오기',items,()=>{ mainMenu(); return false; });
}
$('#load-file').onchange=async e=>{ const f=e.target.files[0]; e.target.value=''; if(!f) return;
  try{ loadFrom(JSON.parse(await f.text())); }catch(err){ loadFrom(null); } };
$('#load-file-setup').onchange=$('#load-file').onchange;
document.querySelector('.load-head label').addEventListener('keydown',e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); $('#load-file-setup').click(); } });
function renderSlotList(){
  const box=$('#slot-list'); box.innerHTML='';
  for(let n=1;n<=SLOTS;n++){ const d=readSlot(n); const b=document.createElement('button'); b.className='slot-btn'; b.disabled=!d;
    b.innerHTML=`<b>칸 ${n}</b><span>${esc(slotNote(d))}</span>${d?`<small>${esc(d.summary.co1)} 대 ${esc(d.summary.co2)}</small>`:''}`;
    b.onclick=()=>loadFrom(readSlot(n));
    const row=document.createElement('div'); row.className='slot-row'; row.append(b);
    if(d){ const x=document.createElement('button'); x.className='slot-del'; x.type='button'; x.textContent='지우기'; x.setAttribute('aria-label',`칸 ${n} 지우기`);
      let t=0; x.onclick=()=>{ if(!x.classList.contains('armed')){ x.classList.add('armed'); x.textContent='정말 지운다'; t=setTimeout(()=>{ x.classList.remove('armed'); x.textContent='지우기'; },4000); return; }
        clearTimeout(t); deleteSlot(n); renderSlotList(); status(`브라우저 칸 ${n}${n===2?"를":"을"} 지웠다.`); };
      row.append(x); }
    box.append(row); }
}
async function usePower(level){
  closeMenu(); mode='idle';
  if(!E.usePower(S,1,level)) return;
  const co=E.powOf(S,1), p=level===2?co.scop:co.cop;
  busy=true; processEvents(); hud(); await banner(`${coName(S.players[1].co)} · ${p.name}`,p.text,'power',1100); busy=false; hud();
}
function endTurnAsk(){
  closeMenu(); const n=E.readyUnits(S,1).length;
  if(n) confirmMenu(`아직 움직이지 않은 유닛이 ${n}개다. 턴을 끝낼까?`,[['턴을 끝낸다',endTurn],['돌아간다',()=>{}]]);
  else endTurn();
}
function endTurn(){ mode='idle'; clearSel(); E.endTurn(S); hud(); beginTurn(); }
function buildMenu(x,y){
  const P=S.players[1], list=E.canBuildAt(S,1,x,y);
  mode='build';
  openMenu(`${TN(S.map.grid[y][x].t)} · 자금 ${won(P.funds)}`,list.map(t=>{const pr=E.priceOf(S,1,t);return {label:UN(t),note:won(pr),off:pr>P.funds,type:t,fn:()=>{closeMenu();mode='idle';E.build(S,1,x,y,t);processEvents();hud();}};}),()=>{mode='idle';});
}

/* ---------- 유닛 조작 ---------- */
function clearSel(){ sel=null; orig=null; reachR=null; tgt=null; spots=null; committed=false; ui.moveSet=null; ui.atkSet=null; ui.path=null; ui.spots=null; }
function rangeTiles(u){
  const set=new Set(), r=E.rangeOf(S,u); if(!r) return set;
  if(UNITS[u.type].indirect){ for(let y=0;y<S.map.H;y++) for(let x=0;x<S.map.W;x++){ const d=E.dist(x,y,u.x,u.y); if(d>=r[0]&&d<=r[1]) set.add(E.key(x,y)); } }
  else { const R2=E.reach(S,u); for(const k of R2.dist.keys()){ const x=k%1000,y=Math.floor(k/1000); for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){ const nx=x+dx,ny=y+dy; if(nx>=0&&ny>=0&&nx<S.map.W&&ny<S.map.H) set.add(E.key(nx,ny)); } } }
  set.view=true; return set;
}
function select(u){
  sel=u; orig={x:u.x,y:u.y}; reachR=E.reach(S,u); mode='move';
  ui.moveSet=new Set([...reachR.dist.keys()]); ui.atkSet=null; ui.path=[[u.x,u.y]]; hud();
}
function updatePath(){
  if(mode!=='move') return; const [x,y]=ui.cursor;
  ui.path=reachR.dist.has(E.key(x,y))?E.pathTo(reachR,orig.x,orig.y,x,y):null;
}
async function moveTo(){
  const [x,y]=ui.cursor; if(!reachR.dist.has(E.key(x,y))||!E.stopOK(S,sel,x,y)) return;
  const path=E.pathTo(reachR,orig.x,orig.y,x,y);
  busy=true; ui.moveSet=null; ui.path=null;
  if(path.length>1){ ui.anim={id:sel.id,path,t0:performance.now(),dur:(reduced?20:70)*(path.length-1)}; const ud=UNITS[sel.type]; SND.move(ud.mt,ui.anim.dur/1000,ud.cls==='copter'); await sleep(ui.anim.dur); ui.anim=null; }
  sel.x=x; sel.y=y; busy=false; actionMenu();
}
function actionMenu(){
  const u=sel, moved=u.x!==orig.x||u.y!==orig.y, t=S.map.grid[u.y][u.x], d=UNITS[u.type];
  const o=S.units.find(v=>v!==u&&!v.carried&&v.x===u.x&&v.y===u.y);
  const items=[];
  if(o){ if(E.canJoin(S,u,o)) items.push({label:'합류',fn:()=>act('join',o)}); if(E.canLoad(S,u,o)) items.push({label:'탑승',fn:()=>act('load',o)}); }
  else {
    if(!committed){
      if(E.targetsFrom(S,u,u.x,u.y,moved).length) items.push({label:'공격',fn:startTarget});
      if(d.cap && TERRAIN[t.t].prop && t.owner!==1) items.push({label:'점령',note:`남은 ${t.capId===u.id?t.cp:20}`,fn:()=>act('capture')});
      if(d.supply && S.units.some(v=>v.owner===1&&v!==u&&!v.carried&&E.dist(v.x,v.y,u.x,u.y)===1)) items.push({label:'보급',fn:()=>act('supply')});
      if(d.dive) items.push({label:DIVE_WORD(u.type,!u.dived),fn:()=>act('dive')});
      if(d.repair && E.repairTargets(S,u).length) items.push({label:'수리',fn:startRepair});
    }
    if(u.cargo.length && u.cargo.some(c=>E.unloadSpots(S,u,c).length)) items.push({label:'하차',fn:startUnload});
    items.push({label:'대기',fn:()=>act('wait')});
  }
  mode='action'; ui.cursor=[u.x,u.y];
  openMenu(UN(u.type),items,()=>{ if(committed) return false; sel.x=orig.x; sel.y=orig.y; select(sel); ui.cursor=[...ui.cursor]; updatePath(); });
}
function commit(){
  if(committed) return; committed=true;
  const dx=sel.x,dy=sel.y,cost=reachR.dist.get(E.key(dx,dy))||0; sel.x=orig.x; sel.y=orig.y; E.commitMove(S,sel,dx,dy,cost);
}
function act(kind,o){
  closeMenu(); commit(); const u=sel;
  if(kind==='join') E.join(S,u,o);
  else if(kind==='load') E.load(S,u,o);
  else if(kind==='capture') E.capture(S,u);
  else if(kind==='supply'){ const n=E.supplyAround(S,u); log(`<b>${UN(u.type)}</b> 이웃 ${n}개 유닛 보급`,1); }
  else if(kind==='dive'){ u.dived=!u.dived; log(`<b>${UN(u.type)}</b> ${DIVE_WORD(u.type,u.dived)}`,1); }
  if(S.units.includes(u)) u.done=true;
  done();
}
function done(){ processEvents(); const last=sel; clearSel(); mode='idle'; if(finishCheck()) return; hud(); if(!E.readyUnits(S,1).length) $('#hint').innerHTML='<span>모든 유닛이 움직였다</span><span><kbd>↵</kbd>턴 종료</span>'; }
function startTarget(){
  closeMenu(); const moved=sel.x!==orig.x||sel.y!==orig.y;
  const list=E.targetsFrom(S,sel,sel.x,sel.y,moved); tgt={list,i:0}; mode='target';
  ui.atkSet=new Set(list.map(t=>E.key(t.x,t.y))); ui.cursor=[list[0].x,list[0].y]; hud();
}
async function fire(){
  const t=tgt.list[tgt.i]; commit(); ui.atkSet=null; tgt=null; busy=true;
  E.attack(S,sel,t); if(S.units.includes(sel)) sel.done=true; processEvents(); hud();
  await sleep(reduced?100:520); busy=false; done();
}
function startRepair(){
  closeMenu(); const list=E.repairTargets(S,sel);
  spots={units:list,list:list.map(t=>[t.x,t.y]),i:0}; mode='repair'; ui.spots=spots.list; ui.cursor=[...spots.list[0]]; hud();
}
function doRepair(){
  const t=spots.units[spots.i]; commit(); E.repair(S,sel,t); spots=null; ui.spots=null;
  if(S.units.includes(sel)) sel.done=true; done();
}
function startUnload(){
  closeMenu(); const can=sel.cargo.filter(c=>E.unloadSpots(S,sel,c).length);
  const pick=c=>{ closeMenu(); spots={c,list:E.unloadSpots(S,sel,c),i:0}; mode='unload'; ui.spots=spots.list; ui.cursor=[...spots.list[0]]; hud(); };
  if(can.length===1) pick(can[0]);
  else { mode='menu'; openMenu('누구를 내릴까',can.map(c=>({label:UN(c.type),note:'체력 '+Math.ceil(c.hp/10),fn:()=>pick(c)})),()=>{mode='action';actionMenu();}); }
}
function doUnload(){
  commit(); const [x,y]=spots.list[spots.i]; E.unload(S,sel,spots.c,x,y); processEvents(); spots=null; ui.spots=null;
  sel.done=true;
  if(sel.cargo.some(c=>E.unloadSpots(S,sel,c).length)) actionMenu(); else done();
}
function showInfo(){
  const [x,y]=ui.cursor, u=E.unitAt(S,x,y); if(!u) return;
  const d=UNITS[u.type], bs=[];
  for(const t of UNIT_ORDER){ const w=DMG[u.type]; const i=UNIT_ORDER.indexOf(t); const v=(w.pri&&w.pri[i]!=null&&u.ammo>0)?w.pri[i]:(w.sec&&w.sec[i]!=null?w.sec[i]:null); if(v!=null) bs.push([t,v]); }
  bs.sort((a,b)=>b[1]-a[1]);
  mode='info'; info=true;
  openMenu(`${d.name} · ${side(u.owner)} · ${won(d.cost)}`,[{label:`이동 ${E.moveOf(S,u)} (${MT[d.mt]}) · 연료 ${u.fuel}/${d.fuel}`},{label:`탄약 ${d.ammo?u.ammo+'/'+d.ammo:'—'} · 사거리 ${(r=>r?(r[0]===r[1]?r[0]:r.join('~')):'—')(E.rangeOf(S,u))}`},
    ...(bs.length?bs.slice(0,6).map(([t,v])=>({label:'기본 피해 → '+UN(t),note:v+'%'})):[{label:'공격할 수 없다'}])],()=>{mode='idle';info=null;});
}

/* ---------- 동현AI 차례 ---------- */
async function runCPU(){
  mode='cpu'; hud(); let guard=0; $('#hint').innerHTML=HINT_CPU;
  const wait=ms=>sleep(fast?ms/5:ms);
  while(S && !S.winner && S.turn===2 && guard++<400){
    const a=AI.next(S);
    if(a.k==='end'){ AI.apply(S,a); break; }
    if(a.k==='power'){ AI.apply(S,a); const co=E.powOf(S,2), p=a.level===2?co.scop:co.cop; processEvents(); hud(); await banner(`${AI_T} ${coName(S.players[2].co)} · ${p.name}`,p.text,'power',1000); continue; }
    if(a.k==='build'){ ui.cursor=[a.x,a.y]; hud(); await wait(220); AI.apply(S,a); processEvents(); hud(); await wait(160); continue; }
    if(a.k==='move'){
      const u=S.units.find(v=>v.id===a.id); ui.cursor=[u.x,u.y]; hud(); await wait(240);
      if(a.path.length>1){ ui.anim={id:u.id,path:a.path,t0:performance.now(),dur:(fast||reduced?14:65)*(a.path.length-1)}; await sleep(ui.anim.dur); ui.anim=null; }
      ui.cursor=[a.x,a.y];
      AI.apply(S,a); processEvents(); hud();
      await wait(a.act==='attack'?560:a.act==='capture'||a.act==='repair'?300:120);
      if(finishCheck()) return;
    }
  }
  fast=false; $('#hint').innerHTML=HINT0;
  if(finishCheck()) return;
  if(S.turn===2){ E.endTurn(S); }
  const hq=findHQ(1); const first=E.readyUnits(S,1)[0]; ui.cursor=first?[first.x,first.y]:hq;
  hud(); beginTurn();
}

/* ---------- 키보드 ---------- */
const KEYMAP={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',KeyX:'z',KeyZ:'x',KeyS:'a',KeyA:'s',Enter:'enter',NumpadEnter:'enter',Space:'z'};
document.addEventListener('keydown',e=>{
  if(!S||tab!=='play') return;
  const el=document.activeElement; if(el&&(el.tagName==='TEXTAREA'||el.tagName==='SELECT'||el.tagName==='INPUT')) return;
  if(e.metaKey||e.ctrlKey||e.altKey) return;
  if(e.key==='Shift'){ if(mode==='idle'){ const u=E.unitAt(S,...ui.cursor); if(u){ ui.atkSet=rangeTiles(u); } } return; }
  const k=KEYMAP[e.code]||({x:'z',z:'x',s:'a',a:'s',X:'z',Z:'x',S:'a',A:'s'})[e.key]||(e.key==='Enter'?'enter':null)||({ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right'})[e.key];
  if(!k) return;
  e.preventDefault(); key(k);
});
document.addEventListener('keyup',e=>{ if(S&&e.key==='Shift'&&mode==='idle'){ ui.atkSet=null; } });
/* 게임패드: GP는 키보드 글자 이름(x·z·s·a)을 주므로, 키보드 처리와 같은 뒤집기(KeyX→z 확인, KeyZ→x 취소, KeyS→a, KeyA→s)를 거쳐 key()로 보낸다 */
const GPKEY={x:'z',z:'x',s:'a',a:'s'};
GP.start({repeat:true,hint:'A 확인 · B 취소 · X 다음 유닛 · Y 정보 · L 사거리 · + 메뉴',status:t=>status(t),
  down(k){ if(!S||tab!=='play') return; if(k==='shift'){ if(mode==='idle'){ const u=E.unitAt(S,...ui.cursor); if(u){ ui.atkSet=rangeTiles(u); } } return; } key(GPKEY[k]||k); },
  up(k){ if(S&&k==='shift'&&mode==='idle'){ ui.atkSet=null; } }});
function key(k){
  if(!S) return;
  if(mode==='over'){ if(k==='z'||k==='enter') backToSetup(); return; }
  if(mode==='cpu'){ if(k==='x'||k==='z'){ fast=true; } return; }
  if(busy) return;
  const mv={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]}[k];
  if(menu){
    if(mv&&mv[1]){ const n=menu.items.length; let i=menu.i; for(let s=0;s<n;s++){ i=(i+mv[1]+n)%n; if(!menu.items[i].off||mode==='info') break; } menu.i=i; drawMenu(); }
    else if(k==='z'){ if(mode==='info'){ closeMenu(); mode='idle'; return hud(); } const it=menu.items[menu.i]; if(it&&!it.off&&it.fn) it.fn(); }
    else if(k==='x'||(k==='s'&&mode==='info')){ const cb=menu.onCancel; const keep=cb&&cb()===false; if(!keep){ closeMenu(); } hud(); }
    return;
  }
  if(mode==='target'){
    if(mv){ const n=tgt.list.length; tgt.i=(tgt.i+(mv[0]+mv[1]>0?1:-1)+n)%n; const t=tgt.list[tgt.i]; ui.cursor=[t.x,t.y]; hud(); }
    else if(k==='z') fire();
    else if(k==='x'){ tgt=null; ui.atkSet=null; actionMenu(); }
    return;
  }
  if(mode==='repair'){
    if(mv){ const n=spots.list.length; spots.i=(spots.i+(mv[0]+mv[1]>0?1:-1)+n)%n; ui.cursor=[...spots.list[spots.i]]; hud(); }
    else if(k==='z') doRepair();
    else if(k==='x'){ spots=null; ui.spots=null; actionMenu(); }
    return;
  }
  if(mode==='unload'){
    if(mv){ const n=spots.list.length; spots.i=(spots.i+(mv[0]+mv[1]>0?1:-1)+n)%n; ui.cursor=[...spots.list[spots.i]]; hud(); }
    else if(k==='z') doUnload();
    else if(k==='x'){ spots=null; ui.spots=null; actionMenu(); }
    return;
  }
  if(mv){ const [x,y]=ui.cursor; ui.cursor=[Math.max(0,Math.min(S.map.W-1,x+mv[0])),Math.max(0,Math.min(S.map.H-1,y+mv[1]))]; if(mode==='idle') ui.atkSet=null; updatePath(); hud(); return; }
  if(mode==='move'){
    if(k==='z') moveTo();
    else if(k==='x'){ ui.cursor=[orig.x,orig.y]; clearSel(); mode='idle'; hud(); }
    return;
  }
  if(mode==='idle'){
    const [x,y]=ui.cursor, u=E.unitAt(S,x,y);
    if(k==='z'){
      if(u&&u.owner===1&&!u.done) select(u);
      else if(u&&u.owner===2){ ui.atkSet=ui.atkSet?null:rangeTiles(u); }
      else if(!u&&E.canBuildAt(S,1,x,y).length) buildMenu(x,y);
      else mainMenu();
    } else if(k==='x'){ ui.atkSet=null; }
    else if(k==='a'){ const r=E.readyUnits(S,1); if(r.length){ const i=r.findIndex(v=>v.x===x&&v.y===y); const n=r[(i+1)%r.length]; ui.cursor=[n.x,n.y]; hud(); } }
    else if(k==='s') showInfo();
    else if(k==='enter') mainMenu();
  }
}
document.querySelectorAll('#touchpad [data-key]').forEach(b=>{
  b.addEventListener('pointerdown',e=>{e.preventDefault();const m={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',x:'z',z:'x',s:'a',a:'s',Enter:'enter'}[b.dataset.key];key(m);});
});
canvas.addEventListener('click',e=>{
  if(!S||mode==='cpu'||busy||menu) return;
  const r=canvas.getBoundingClientRect(), x=Math.floor((e.clientX-r.left)/r.width*S.map.W), y=Math.floor(((e.clientY-r.top)/r.height*canvas.height-R.PAD)/R.T);
  if(x<0||y<0||x>=S.map.W||y>=S.map.H) return;
  if(mode==='target'){ const i=tgt.list.findIndex(t=>t.x===x&&t.y===y); if(i<0) return; if(i===tgt.i) return key('z'); tgt.i=i; ui.cursor=[x,y]; return hud(); }
  if(mode==='repair'){ const i=spots.list.findIndex(([a,b])=>a===x&&b===y); if(i<0) return; if(i===spots.i) return key('z'); spots.i=i; ui.cursor=[x,y]; return hud(); }
  if(ui.cursor[0]===x&&ui.cursor[1]===y) return key('z');
  ui.cursor=[x,y]; updatePath(); hud();
});

/* ---------- 시험용 연결 ---------- */
window.render_game_to_text=()=>JSON.stringify(S?{mode,day:S.day,turn:S.turn,winner:S.winner,cursor:ui.cursor,menu:menu?menu.items.map(i=>i.label):null,menuIndex:menu?menu.i:null,
  funds:[S.players[1].funds,S.players[2].funds],meter:[S.players[1].meter,S.players[2].meter],
  units:S.units.filter(u=>!u.carried).map(u=>({id:u.id,t:u.type,o:u.owner,x:u.x,y:u.y,hp:u.hp,done:u.done}))}:{mode:'setup',cfg});
window.__dongHyunJeon={get state(){return S;},key,get mode(){return mode;},get sounds(){return SND.played;},get ringing(){return SND.ringing;}};
sortieCard(cfg); preview(cfg); renderSlotList(); autoPreview(true);
/* ---------- 전체 화면(동현둠과 같은 규칙) ---------- */
const stageFull=$('#stage-full');
const fullEl=()=>document.fullscreenElement||document.webkitFullscreenElement;
const canNativeFull=!!((document.fullscreenEnabled||document.webkitFullscreenEnabled)&&(stageFull.requestFullscreen||stageFull.webkitRequestFullscreen));
const isPseudo=()=>stageFull.classList.contains('pseudo-full');
const isFull=()=>fullEl()===stageFull||isPseudo();
const SIDE_MQ=matchMedia('(orientation: landscape) and (pointer: coarse)');
function setPseudo(on){ stageFull.classList.toggle('pseudo-full',on); document.documentElement.classList.toggle('pseudo-full-on',on); onFull(); }
function exitFull(){ if(isPseudo()) return setPseudo(false); if(fullEl()===stageFull) (document.exitFullscreen||document.webkitExitFullscreen||(()=>{})).call(document); }
let hintTimer=0;
function onFull(){ const on=isFull(); stageFull.classList.toggle('fs',on); stageFull.classList.toggle('side',on&&SIDE_MQ.matches);
  $('#exit-full').hidden=!on; $('#full').textContent=on?'전체 화면 닫기':'전체 화면';
  clearTimeout(hintTimer); $('#full-hint').hidden=!on; if(on) hintTimer=setTimeout(()=>$('#full-hint').hidden=true,5000);
  fit(); setTimeout(fit,60); if(on) $('#full').blur(); if(S) hud(); }
document.addEventListener('fullscreenchange',onFull); document.addEventListener('webkitfullscreenchange',onFull);
SIDE_MQ.addEventListener?SIDE_MQ.addEventListener('change',onFull):SIDE_MQ.addListener(onFull);
$('#exit-full').onclick=exitFull;
$('#full').onclick=()=>{ if(isFull()) return exitFull(); if(!S) return;
  if(!canNativeFull) return setPseudo(true);
  try{ const r=stageFull.requestFullscreen?stageFull.requestFullscreen():stageFull.webkitRequestFullscreen();
    if(r&&r.catch) r.catch(()=>setPseudo(true)); }catch(e){ setPseudo(true); } };
})();
