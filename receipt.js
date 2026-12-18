// The receipt freezes a run before the next player resets the level.
// Results, aliases and standings stay on this device. Sharing is opt-in.
const Receipt = (() => {
  const store='langstrasse.records.v1';
  const names={lucky:'Lucky',uli:'Uli',marco:'Grande Drago',bibi:'Bibini',nora:'Nora'};
  const levels=['Recruit','Arcade','Veteran'], filters=['all',...Object.keys(names)];
  const ink='#171128', chalk='#fff4df', mint='#54f1d2', pink='#ff86a5', gold='#ffd365', dull='#c1b3d3';
  const count=n=>Number.isFinite(n)?Math.max(0,Math.round(n)):0;
  const pad=n=>String(n).padStart(2,'0');
  const clock=n=>pad(Math.floor(n/60))+':'+pad(n%60);
  const swiss=n=>String(n).replace(/\B(?=(\d{3})+(?!\d))/g,'’');
  const group=r=>[r.level,r.hero].join('/');
  const byScore=(a,b)=>b.score-a.score || a.time-b.time;
  const validTag=t=>typeof t==='string' && /^[A-Z0-9]{3}$/.test(t);
  const validRow=r=>r && filters.indexOf(r.hero)>0 && validTag(r.tag) &&
    Number.isInteger(r.level) && levels[r.level] && typeof r.id==='string' &&
    [r.score,r.time].every(Number.isFinite) && ['S','A','B','C','-'].includes(r.rank);
  let rows=[], tag='YOU', local=true, result=null, board=null, edit=null;

  function load() {
    if (!local) return;
    try {
      const data=JSON.parse(localStorage.getItem(store)||'{}');
      rows=Array.isArray(data?.rows) ? data.rows.filter(validRow).sort(byScore) : [];
      tag=validTag(data?.tag) ? data.tag : 'YOU';
    } catch (_) { /* Bad or blocked storage must never prevent a rematch. */ }
  }
  function save() {
    try { localStorage.setItem(store,JSON.stringify({rows,tag})); }
    catch (_) { local=false; }
  }
  function remember(row) {
    // Keep a separate podium for each crew, even if everyone plays Lucky.
    const matches=entry=>group(entry)===group(row);
    const top=rows.find(matches);
    const rank=rows.filter(entry=>matches(entry)&&byScore(entry,row)<=0).length;
    if (rank<6) {
      rows.push(row);
      rows.sort(byScore);
      let kept=0;
      rows=rows.filter(entry=>!matches(entry)||++kept<=6);
      save();
    }
    return !top || byScore(row,top)<0 ? 'New high score!' :
      'Best   '+swiss(top.score)+' pts';
  }

  function finish(won) {
    const stats=State.missionStats;
    if (!stats || result?.stats===stats) return;
    load();
    edit=board=null;
    const p=State.player;
    const row={
      id:Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8),
      tag, level:State.difficultyIndex, hero:p.hero,
      time:Math.floor(Night.time()), score:count(State.score),
      rank:won ? State.missionResult.rank : '-'
    };
    const practice=Night.practice() || !!stats.preset || !!stats.changedDifficulty, continued=State.continues<2;
    const eligible=!practice && !continued;
    const props=State.level?.smash?.props||[];
    const car=State.level?.route?.car;
    // A comic bill in francs. Only damage actually caused counts towards it.
    const damage=props.reduce((bill,obj)=>bill+(obj.hp<=0?250*obj.max:0),0) +
      (car && !car.alive?28000:0);
    const fines=count(stats.fines);
    result={
      stats, row, won, eligible, since:State.runTime, color:Crew.current().color,
      damage, fines, bill:damage+fines, kills:count(State.kills-stats.killsStart),
      hp:count(p?.hp), needed:Math.ceil((p?.maxHp||7)/2),
      note:eligible ? remember(row) : practice ? 'Practice · unranked' : 'Continued · unranked',
      unlocked:eligible ? Wardrobe.award(stats,[row.hero]) : [],
      more:!won && !practice && State.continues>0,
      message:'', expires:0
    };
  }

  const age=()=>State.runTime-result.since;
  const onSlip=()=>State.mode==='CLEAR'||State.mode==='GAMEOVER';
  function headline() {
    return result.won ? (result.stats.home?'SCHLIEREN!':'KLAUS DEFEATED!') : 'GAME OVER';
  }
  function body(r) {
    const {row,stats}=r;
    return [
      'LANGSTRASSE BORDELLO   /   Züri 4',
      row.tag+' · '+names[row.hero]+' · '+levels[row.level],
      headline()+(r.won?' · Rank '+row.rank:'')+' · '+swiss(row.score)+' pts · '+clock(row.time),
      'KOs '+r.kills+' · Bottles '+stats.drinks+' · Kebabs '+stats.kebabs+' · Best combo '+stats.maxCombo,
      ...(stats.train ? ['Zürich HB → Schlieren · Inspectors beaten '+stats.controllers+' · Falls '+stats.falls] : []),
      'Damage CHF '+swiss(r.damage)+' + Fines CHF '+swiss(r.fines),
      'Total CHF '+swiss(r.bill)+'.–',
      r.eligible?'Zürich wants its money back.':r.note
    ].join('\n');
  }

  async function share() {
    const slip=result, text=body(slip);
    const notice=message=>{slip.message=message;slip.expires=State.runTime+3;};
    if(navigator.share) {
      try { await navigator.share({title:'Langstrasse Bordello',text}); notice('Receipt shared!'); return; }
      catch(error) { if(error?.name==='AbortError') return; }
    }
    try { await navigator.clipboard.writeText(text); notice('Receipt copied!'); }
    catch (_) {
      if(result!==slip || !onSlip()) return;
      try { window.prompt('Copy your receipt',text.replace(/\n/g,'  •  ')); }
      catch (_) { notice('Sharing unavailable.'); }
    }
  }

  const box=(x,y,w,h,col)=>{ctx.fillStyle=col;ctx.fillRect(x,y,w,h);};
  const px=(s,x,y,color,scale=1,align='left')=>drawPixelText(s,x,y,{color,scale,align,shadow:false});
  function label(s,x,y,size,color,align='left',width=384) {
    ctx.fillStyle=color; ctx.textAlign=align; ctx.textBaseline='alphabetic';
    ctx.font='bold '+size+'px monospace';
    ctx.fillText(s,x,y,width);
  }
  function background(accent) {
    if(!drawLangstrasseBackdrop(1,2)) drawSoftBg(0);
    box(0,0,W,H,'#0d061cc9');
    for(let i=0;i<32;i++) {
      const x=(i*73+Math.floor(State.runTime*5))%W;
      const y=(i*41+H-Math.floor(State.runTime*15)%H)%H;
      box(x,y,2,1,accent+'88');
    }
  }
  function button(x,y,w,h,shortcut,name,col=chalk,filled=false) {
    box(x,y,w,h,filled?col:'#332644');
    box(x,y+h-2,w,2,filled?'#0004':col+'80');
    const k=shortcut.length*6+5;
    box(x+4,y+Math.floor(h/2)-6,k,12,filled?ink:'#130e22');
    px(shortcut,x+7,y+Math.floor(h/2)-3,col);
    label(name,x+k+6+(w-k-7)/2,y+Math.floor(h/2)+3,9,filled?ink:col,'center',w-k-12);
  }
  function best() {
    // Small tab over the unoccupied corner of the crew portrait.
    ctx.save();
    box(4,4,62,16,ink);
    box(4,4,2,16,gold);
    box(9,7,10,10,gold);
    px('H',11,9,ink);
    px('SCORES',24,9,gold);
    ctx.restore();
  }
  function paper() {
    const {row,kills,stats,damage,fines,bill}=result;
    const print='#302135', red='#bc2543';
    ctx.save();
    ctx.translate(10,8-Math.round(196*Math.pow(Math.max(0,1-age()/.28),3)));
    box(3,4,171,180,'#090512aa');
    box(0,0,171,180,'#fff0cf');
    for(let x=0;x<171;x+=6) {
      box(x,-1,3,1,'#fff0cf'); box(x,180,3,1,'#fff0cf');
      box(x+1,-2,1,1,'#fff0cf'); box(x+1,181,1,1,'#fff0cf');
    }
    for(let i=0;i<160;i++) box((i*71)%171,(i*29)%180,2,1,'#7746270c');
    box(9,7,14,14,red); box(15,9,2,10,chalk); box(11,13,10,2,chalk);
    px('LANGSTRASSE',30,7,print,2);
    label('BORDELLO  /  8004 ZÜRI',85,32,9,print,'center');
    for(const y of [37,103,128]) for(let x=10;x<163;x+=5) box(x,y,3,1,'#9d816e');
    const entries=[['KOs',kills],['Bottles',stats.drinks],['Kebabs',stats.kebabs],
      ['Props smashed',stats.sceneryDestroyed],['Best combo',stats.maxCombo],['Time',clock(row.time)],
      ['Damage','CHF '+swiss(damage)],['Fines','CHF '+swiss(fines)]];
    entries.forEach(([name,value],i)=>{
      const y=48+i*10+(i>=6?6:0);
      label(name,10,y,9,print);label(value,161,y,9,print,'right',78);
    });
    box(8,132,155,15,print);
    label('TOTAL',12,143,11,chalk);
    label('CHF '+swiss(bill)+'.–',158,143,11,chalk,'right',105);
    label('Zürich wants its money back.',85,158,8,red,'center',153);
    // Decorative thermal-printer bars encode a different pattern for each bill.
    for(let x=19;x<151;) {
      const w=1+(bill+x*x)%3;
      box(x,164,w,x%2?9:10,print); x+=w+1+(x%3===0?1:0);
    }
    ctx.restore();
  }
  function goals() {
    const {stats,won,hp,needed}=result;
    label(won?'FOR RANK S':'NEXT RUN GOALS',200,112,8,dull);
    box(won?258:276,108,won?108:90,1,'#665474');
    const entries=[
      ['Bottles',stats.drinks+'/5',stats.drinks>=5],
      ['No lives lost',stats.deaths===0?'Yes':'No',stats.deaths===0],
      ['KO streak',stats.maxCombo+'/5',stats.maxCombo>=5],
      ['Final HP',hp+' / min. '+needed,hp>=needed]
    ];
    entries.forEach(([name,val,good],i)=>{
      const y=125+i*12, color=good?mint:pink;
      if(good) {
        box(200,y-4,2,2,color); box(202,y-2,2,2,color);
        box(204,y-4,2,2,color); box(206,y-6,2,2,color);
      } else box(200,y-4,7,2,color);
      label(name,213,y,9,chalk); label(val,365,y,9,color,'right');
    });
  }
  function actions() {
    const crew=result.more ? ['ESC','Crew'] : ['ENTER','Crew'];
    const buttons=[[5,76,...crew,Night.select],[84,71,'H','Scores',records],[158,64,'T','Share',share]];
    if(result.more) {
      buttons.push([225,61,'R','Retry',Night.retry],[289,90,'ENTER','Continue ×'+State.continues,Night.continueRun]);
    } else buttons.push([225,154,'R','Play again',Night.retry]);
    return buttons;
  }
  function summary() {
    const {row,color:accent,unlocked,note,message,expires,eligible}=result;
    background(accent);
    paper();
    box(191,6,185,183,'#110c20ed');box(191,6,185,2,accent);
    const heading=headline();
    px(heading,283,14,accent,heading.length>15?1:2,'center');
    label(names[row.hero],200,43,11,chalk,'left',123);
    button(325,31,46,16,'N',row.tag,accent);
    label((result.stats.train?'Zürich HB → Schlieren':'Saturday Night')+'  /  '+levels[row.level],200,55,8,dull);
    const size=row.score>9999999 ? 2:3;
    px(String(row.score).padStart(7,'0'),199,63,chalk,size);
    const feedback=!local && eligible?'Session scores only':note;
    label(feedback,200,97,9,accent,'left',126);
    ctx.save();
    ctx.translate(349,78);ctx.rotate(-.085);
    box(-18,-18,36,37,accent);box(-16,-16,32,33,ink);
    px('RANK',0,-13,accent,1,'center');
    px(row.rank,0,-3,accent,2,'center'); ctx.restore();
    goals();
    const stats=result.stats;
    const banner=expires>State.runTime?message:
      stats.train && Math.floor(age()/3)%2===0 ? 'Inspectors '+stats.controllers+'  /  Falls '+stats.falls:
      unlocked.length?'NEW!  '+unlocked[Math.floor(age()/2.2)%unlocked.length]:
      'Counters '+(stats.counters||0)+'   /   Bordello ×'+(stats.rages||0);
    box(196,168,175,17,accent+'24');
    label(banner,283,180,9,unlocked.length?gold:accent,'center',167);
    box(0,192,W,32,'#0b0719');
    const buttons=actions();
    buttons.forEach(([x,w,key,name],i)=>button(x,196,w,24,key,name,i===buttons.length-1?accent:chalk,i===buttons.length-1));
  }

  function records() {
    load();
    board={from:State.mode,level:State.difficultyIndex,filter:0};
    State.mode='RECORDS';
    AudioFX.ui();
  }
  function back() {
    State.mode=board.from;
    board=null;
    AudioFX.ui();
  }
  function shift(field,d) {
    const len=field==='filter'?filters.length:levels.length;
    board[field]=(board[field]+d+len)%len;
    AudioFX.ui();
  }
  function displayRows() {
    return rows.filter(r=>r.level===board.level && (!board.filter || r.hero===filters[board.filter])).slice(0,6);
  }
  function standings() {
    background(gold);
    box(9,6,366,182,'#130e24ef');
    box(9,6,366,2,gold);
    px('HIGH SCORES',18,15,gold,2);
    label(local?'LOCAL  /  ZÜRI 4':'THIS SESSION ONLY',364,27,10,chalk,'right');
    const filter=filters[board.filter];
    for(const [x,s] of [[18,names[filter]||'All characters'],[196,levels[board.level]]]) {
      box(x,36,170,20,'#3e2b50');
      label('◀',x+6,50,10,gold);label('▶',x+164,50,10,gold,'right');
      px(s,x+85,43,chalk,1,'center');
    }
    for(const [x,s] of [[23,'#'],[49,'NAME'],[87,'CHARACTER'],[182,'RANK'],[228,'TIME'],[308,'SCORE']])
      label(s,x,68,8,dull);
    const leaders=displayRows();
    for(let i=0;i<6;i++) {
      const row=leaders[i], y=73+i*18;
      const current=board.from!=='SELECT' && row && row.id===result.row.id;
      const color=current?mint:!i?gold:chalk;
      box(18,y,348,16,current?'#154237':i%2?'#241931':'#302242');
      label(pad(i+1),24,y+11,9,i<3?[gold,chalk,'#ffaa72'][i]:dull);
      if(!row) { label('—',50,y+11,10,dull); continue; }
      px(row.tag,50,y+5,color);
      label(names[row.hero],87,y+11,10,color);
      px(row.rank,191,y+5,color);
      label(clock(row.time),227,y+11,10,color);
      px(swiss(row.score).replace(/’/g,"'"),358,y+5,color,1,'right');
    }
    if(!leaders.length) {
      box(40,103,304,42,'#100b22');
      label('Be the first on the board!',192,120,11,gold,'center');
      label('Start at Bus 31 and play without continues.',192,135,9,dull,'center');
    }
    button(10,195,80,23,'ESC','Back',gold,true);
    label('← →  Character    ↑ ↓  Difficulty',364,210,10,chalk,'right');
  }

  const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  function rename() {
    edit={letters:[...result.row.tag],cursor:0};
    AudioFX.ui();
  }
  function letter(d) {
    const {letters,cursor}=edit;
    letters[cursor]=alphabet[(alphabet.indexOf(letters[cursor])+d+alphabet.length)%alphabet.length];
    AudioFX.ui();
  }
  function stopEdit(ok) {
    if(ok) {
      const next=edit.letters.join('');
      load();
      const record=rows.find(r=>r.id===result.row.id);
      if(record) record.tag=next;
      result.row.tag=tag=next;
      save();
    }
    edit=null;
    AudioFX.ui();
  }
  function editor() {
    box(0,0,W,H,'#090519db');box(80,33,224,158,mint);box(82,35,220,154,ink);
    px('YOUR INITIALS',192,46,mint,2,'center');
    label('Enter 3 letters or numbers',192,75,9,chalk,'center');
    edit.letters.forEach((letter,i)=>{
      const x=119+i*50, sel=i===edit.cursor, shade=sel?mint:dull;
      box(x,84,46,62,sel?'#254e50':'#302242');
      label('▲',x+23,96,10,shade,'center');label('▼',x+23,142,10,shade,'center');
      px(letter,x+23,104,shade,3,'center');
    });
    button(90,157,92,23,'ESC','Cancel');
    button(192,157,102,23,'ENTER','Save',mint,true);
  }

  // Capture only letters typed into the open arcade initials editor, before
  // game hotkeys ('M' for audio and others) can act on the same character.
  window.addEventListener('keydown',e=>{
    if(!edit || !onSlip() || e.metaKey || e.ctrlKey || e.altKey) return;
    const char=(e.key||'').toUpperCase();
    if(char.length!==1 || !alphabet.includes(char)) return;
    e.preventDefault(); e.stopImmediatePropagation?.();
    if(e.repeat) return;
    edit.letters[edit.cursor]=char;
    edit.cursor=(edit.cursor+1)%3;
  },true);

  function input() {
    if(State.mode==='RECORDS') {
      if(tapped('escape')||tapped('h')||tapped('enter')) back();
      else if(tapped('arrowleft')) shift('filter',-1);
      else if(tapped('arrowright')) shift('filter',1);
      else if(tapped('arrowup')) shift('level',-1);
      else if(tapped('arrowdown')) shift('level',1);
      return;
    }
    if(!result || age()<.25) return;
    if(edit) {
      if(tapped('escape') || tapped('enter')) stopEdit(tapped('enter'));
      else if(tapped('arrowleft')) edit.cursor=(edit.cursor+2)%3;
      else if(tapped('arrowright')) edit.cursor=(edit.cursor+1)%3;
      else if(tapped('arrowup')) letter(1);
      else if(tapped('arrowdown')) letter(-1);
      return;
    }
    if(tapped('escape')) Night.select();
    else if(tapped('r')) Night.retry();
    else if(tapped('h')) records();
    else if(tapped('n')) rename();
    else if(tapped('t')) share();
    else if(tapped('enter')||shootTap()) {
      if(result.more) Night.continueRun(); else Night.select();
    }
  }
  function pointer(x,y) {
    if(State.mode==='SELECT') {
      if(x<2 || x>=69 || y<2 || y>=23) return false;
      records(); return true;
    }
    if(State.mode==='RECORDS') {
      if(y>=192 && x<94) back();
      else if(y>=32 && y<=60) {
        if(x<192) shift('filter',x<103?-1:1); else shift('level',x<281?-1:1);
      }
      return true;
    }
    if(!result || !onSlip() || age()<.25) return false;
    if(edit) {
      if(y>=157 && y<181 && x>=90 && x<=294) stopEdit(x>=192);
      else if(x>=119 && x<269 && y>=84 && y<=146) {
        edit.cursor=Math.floor((x-119)/50);
        if(y<105 || y>124) letter(y<105?1:-1);
      }
      return true;
    }
    if(y>=194) {
      const action=actions().find(([left,w])=>x>=left && x<left+w);
      if(action) action[4]();
    } else if(x>=321 && x<=375 && y>=28 && y<=51) rename();
    return true;
  }
  function draw() {
    ctx.save();
    if(State.mode==='RECORDS') standings();
    else if(result) { summary(); if(edit) editor(); }
    ctx.restore();
  }
  function status() {
    if(State.mode==='RECORDS') return 'High scores. '+(names[filters[board.filter]]||'All characters')+
      '. '+levels[board.level]+'. '+displayRows().map(r=>r.tag+' '+names[r.hero]+' '+r.score).join('. ');
    if(edit) return 'Your initials. '+edit.letters.join(' ')+'. Position '+(edit.cursor+1);
    if(!result) return '';
    const {stats,hp,needed}=result;
    return [body(result),result.eligible ? result.note : '',
      'For rank S, collect 5 bottles, get 5 KOs in a row and finish with no lives lost and at least '+needed+' HP.',
      'Lives lost '+stats.deaths+'. Final HP '+hp+'.',result.unlocked.join(', ')].join(' ');
  }
  function help() {
    if(State.mode==='RECORDS') return '← → Character · ↑ ↓ Difficulty · Esc Back';
    if(edit) return 'Type 3 characters or use the arrows · Enter Save · Esc Cancel';
    return (result?.more?'Enter Continue · ':'')+'R Retry · Esc Crew · H Scores · N Initials · T Share receipt';
  }
  return {finish,draw,input,pointer,records,best,status,help};
})();
