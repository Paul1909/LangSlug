// Shared systems for a single Saturday night. All timers stop with the game.
// The fixed-step simulation slows down on a perfect dodge or a finishing hit.
// Clock time and the 8-second boost use unscaled seconds.
const Night = (() => {
  const duration=8, cyan='#72ffe3', pink='#ff558e', gold='#ffda66', ink='#10091f';
  // Meter points out of 100. Even after a hit, one ranged K.O. nets progress.
  const charge={ranged:10,melee:20,dodge:20,car:20,hit:-5};
  let meter, rage, clock, slow, slowFactor, counter, parry, finish, buff, lastDodge;
  let rehearsal=false, motes=[], trails=[], streak=0, chainCount=0, surge=0;
  const center=a=>a.x+a.w/2;
  const active=()=>rage>0;
  const heroes=()=>[State.player?.hero || Crew.current().id];
  const players=()=>State.player?.alive ? [State.player] : [];
  const practice=()=>rehearsal;
  const scale=()=>State.mode==='PLAY' && slow>0 ? slowFactor : 1;
  const status=()=>({meter,rage,clock,counter,slow,buff,practice:rehearsal});
  function reset() {
    clock=meter=rage=slow=counter=parry=streak=chainCount=surge=0;
    finish=null; slowFactor=1; lastDodge=-10; rehearsal=false; buff='';
    motes=[]; trails=[];
  }
  reset();
  function begin(preview) {
    reset();
    rehearsal=preview;
    Object.assign(State.missionStats,{perfects:0,counters:0,rages:0,melee:0,fines:0,chains:0,car:0});
    StreetEvents.reset();
  }
  function retry() { clearInputs(); hardResetCampaign(); startMission(0); }
  function select() { clearInputs(); Crew.open(); }
  function continueRun() {
    if(State.continues<=0) return select();
    clearInputs();
    State.continues--;
    State.lives=3;
    State.score=Math.floor(State.score*.9);
    startMission(0);
    AudioFX.ui();
  }
  const cue=(event,p=State.player)=>SoundStage.cue(event,p);
  function slowMo(span,factor) {
    slowFactor=slow>0 ? Math.min(slowFactor,factor) : factor;
    slow=Math.max(span,slow);
  }
  function gain(amount) {
    if (State.mode!=='PLAY' || active() || !State.player?.alive || !Number.isFinite(amount)) return;
    meter=clamp(meter+amount,0,100);
    if(meter<100) return;
    meter=0;
    rage=duration;
    State.missionStats.rages++;
    burst(center(State.player),State.player.y+14,22,cyan);
    State.shake=Math.max(3,State.shake);
    cue('rage');
  }
  function bonus(type) {
    const p=State.player;
    buff=type==='speed' || type==='power' ? type : '';
    if(!buff) p.hp=p.maxHp;
    p.grenadeCd=0;
  }
  const speed=p=>(p.hero==='bibi'?1.12:1)*(buff==='speed'?1.2:1);
  const power=()=>buff==='power'?1.28:1;
  function tookHit(p) {
    counter=0;
    gain(charge.hit);
    if (p.hp>0) cue(p.hp<=2?'low':'hurt',p);
  }
  function hurt(p,dmg=1) {
    if(p!==State.player || !p.alive || p.invuln>0) return false;
    damagePlayer(dmg); return true;
  }
  function dodge(enemy,p=State.player) {
    if(!p?.alive || p.invuln>0 || State.mode!=='PLAY' || clock-lastDodge<.62) return false;
    if(enemy && clock-(enemy.perfectAt??-10)<.89) return false;
    if(enemy) enemy.perfectAt=clock;
    lastDodge=clock;
    State.missionStats.perfects++;
    counter=1.15; parry=.38;
    slowMo(.24,.44);
    addScore(125);
    gain(charge.dodge);
    burst(center(p),p.y+p.h-4,7,cyan);
    cue('perfect',p);
    return true;
  }
  function bullet(b,p) {
    if(!b.vx || b.evaded || p.invuln>0) return;
    // A ticket or shockwave must actually cross the player's centreline.
    if(Math.abs(center(b)-center(p))>Math.abs(b.vx)*.55+.5) return;
    b.evaded=true;
    if((p.crouch && b.y+b.h<=p.y && b.y+b.h>=GROUND_BASE-p.standingH) ||
       (!p.onGround && b.y>=p.y+p.h && b.y<GROUND_BASE && b.y>GROUND_BASE-p.standingH)) dodge(b,p);
  }
  function melee(p,e,kick) {
    e.punchedAt=State.runTime;
    if(counter<=0) {
      if(kick && active()) launch(e,p.facing,310);
      return 1;
    }
    counter=0;
    State.missionStats.counters++;
    launch(e,p.facing,380);
    slowMo(.13,.55);
    burst(center(e),e.y+9,16,gold);
    floatText(center(e)-16,e.y-17,'COUNTER!',gold);
    addScore(250);
    cue('counter',p);
    return 3;
  }

  // Sweep the short slide in world space. A given impact may transfer
  // momentum only once to each neighbour, even across overlapping sprites.
  function launch(en,dir,speed,chain) {
    if(!en || en===State.boss || en.entering || en.kind==='policeCar' || en.flight>0) return;
    if(en.shove && Math.abs(en.shove.v)>speed) return;
    const seen=chain || new Set();
    seen.add(en);
    en.shove={v:(Math.sign(dir)||1)*Math.min(speed,380),t:0,life:en.alive ? .23 : .33,seen};
  }
  function push(en,dt) {
    const s=en.shove;
    if(!s) return false;
    s.t+=dt;
    const t=Math.min(1,s.t/s.life), dir=Math.sign(s.v);
    const left=en.arena ? en.arena*Street.block : State.camX;
    const right=left+W;
    const from=en.x;
    en.x=clamp(en.x+s.v*dt*(1-.61*t),left+1,right-en.w-1);
    if(en.alive && en.action && (en.action==='windup'||en.action==='recover')) en.hurtT=.08;
    const hard=Math.abs(s.v)>=260;
    if(hard && t<.94 && en.x!==from) {
      const box={x:Math.min(from,en.x),y:en.y+3,w:en.w+Math.abs(en.x-from),h:en.h-4};
      if(!s.hitProps) Smash.strike(s,box,2);
      for(const e of State.entities) {
        if(s.seen.has(e) || !e.alive || e.type!=='enemy' || e.entering || e.carried ||
           e.kind==='policeCar' || e.flight>0 || e.x<State.camX || e.x+e.w>State.camX+W ||
           (center(e)-center(en))*dir < -2 || !aabb(e,box)) continue;
        s.seen.add(e);
        State.missionStats.chains++;
        burst(center(e),e.y+11,7,pink);
        damageEnemy(e,2,center(en));
        launch(e,dir,Math.abs(s.v)*.84,s.seen);
        addScore(75);
      }
    }
    if(t>=1 || en.x===from) en.shove=null;
    // Never interrupt a scheduled landing, escape, attack or retreat.
    return en.alive && en.onGround && !en.entering && !en.action && !en.vaulting && !en.windup;
  }
  function finisher(en) {
    if(!en || finish?.life>.15) return;
    finish={x:center(en),y:en.y+en.h*.48,life:.44};
    slowMo(.29,.33);
    cue('finish');
    State.shake=Math.max(3,State.shake);
  }
  function ko(en,srcX) {
    const close=en.punchedAt===State.runTime;
    if(close) State.missionStats.melee++;
    const last=en.arena && !State.entities.some(e=>e.alive && e.arena===en.arena);
    if(last) finisher(en);
    if(active() || close || last) launch(en,Math.sign(center(en)-(srcX??center(State.player))),active()||last?375:285);
    gain(close ? charge.melee : charge.ranged);
  }
  function car() {
    State.missionStats.car=1;
    gain(charge.car);
    if(!Street.status().remaining && State.level.route.car) finisher(State.level.route.car);
  }
  function combo() {
    if(State.combo>=2) {streak=.22;chainCount=State.combo;}
    cue('combo');
  }
  function clockStep(dt) {
    if(Bus.hidden()) return;
    const elapsed=dt/scale();
    clock+=elapsed;
    slow=Math.max(0,slow-elapsed);
    rage=Math.max(0,rage-elapsed);
    if(rage<.00001) rage=0;
    streak=Math.max(0,streak-elapsed);
    parry=Math.max(0,parry-elapsed);
    counter=Math.max(0,counter-dt);
    if(finish && (finish.life-=elapsed)<=0) finish=null;
    for(const t of trails) t.age+=dt;
    trails=trails.filter(t=>t.age<.22);
    for(const s of motes) {s.life-=dt;s.y-=s.v*dt;s.x+=s.dx*dt;}
    motes=motes.filter(s=>s.life>0);
    const p=State.player;
    if(!p?.alive) { counter=0; return; }
    if((active() || parry>0) && (surge-=dt)<=0) {
      surge=1/24;
      const x=center(p), y=p.y+p.h;
      trails.push({x,y,age:0});
      for(let i=0;i<2;i++) motes.push({x:x+rand(-19,19),y:y-rand(0,23),v:rand(31,86),
        dx:rand(-13,13),life:rand(.25,.52),col:i?cyan:gold});
    }
  }
  const rect=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(Math.round(x),Math.round(y),w,h);};
  const label=(msg,x,y,size,col,align='left',width=175)=>{
    ctx.fillStyle=col;ctx.font='bold '+size+'px monospace';ctx.textAlign=align;ctx.textBaseline='alphabetic';
    ctx.fillText(msg,x,y,width);
  };
  function rays(x,y,amount,life,seed) {
    for(let i=0;i<amount;i++) {
      const a=i*2*Math.PI/amount+seed,s=Math.sin(a),c=Math.cos(a);
      const r=10+(1-life)*31, len=life*(i%2?21:13);
      ctx.fillStyle=i%3===0?cyan:i%3===1?gold:'#fffde6';
      ctx.beginPath();
      ctx.moveTo(x+r*c-1.8*s,y+r*s+1.8*c);
      ctx.lineTo(x+(r+len)*c,y+(r+len)*s);
      ctx.lineTo(x+r*c+1.8*s,y+r*s-1.8*c);
      ctx.fill();
    }
  }
  // Draw behind the player, in world coordinates, so the hands, costumes
  // and enemy warning poses remain legible throughout the boost.
  function aura(p) {
    if(!p.alive || (!active() && !counter && !finish && !motes.length)) return;
    ctx.save();
    const x=center(p), y=p.y+p.h;
    if(finish) rays(finish.x,finish.y,18,finish.life/.44,1);
    if(active()) {
      const glow=ctx.createRadialGradient(x,y-19,3,x,y-19,38);
      glow.addColorStop(0,'#fff2ab9e');glow.addColorStop(.62,'#ff398c55');glow.addColorStop(1,'#fe268400');
      rect(x-39,y-58,78,78,glow);
      for(let i=0;i<12;i++) {
        const a=i*Math.PI/6+clock*5, b=a+.23;
        ctx.beginPath();ctx.strokeStyle=i%3?cyan:pink;ctx.lineWidth=1.4;
        ctx.moveTo(x+21*Math.cos(a),y+5*Math.sin(a)-1);
        ctx.lineTo(x+21*Math.cos(b),y+5*Math.sin(b)-1);ctx.stroke();
      }
    }
    for(const s of trails) {
      ctx.globalAlpha=Math.max(0,.45-s.age*2);
      rect(s.x-12,s.y-1,24,2,cyan);
    }
    ctx.globalAlpha=1;
    for(const s of motes) rect(s.x,s.y,1.4,4,s.col);
    if(counter>0) {
      const top=p.y-21;
      rect(x-24,top,48,10,ink);
      label('COUNTER Z',x,top+7.5,8,cyan,'center');
      rect(x-23,top+9,Math.ceil(46*counter/1.15),1,cyan);
      if(parry>0) rays(x,y-17,11,parry/.38,-.25);
    }
    ctx.restore();
  }
  function lights() {
    if(!active()) return;
    ctx.save();
    // Smooth perimeter wash, with no alternating full-screen flashes.
    const wash=ctx.createLinearGradient(0,0,W,0);
    wash.addColorStop(0,'#ef248e61');wash.addColorStop(.24,'#8917dc14');
    wash.addColorStop(.7,'#1117890c');wash.addColorStop(1,'#08dac357');
    rect(0,27,W,H-27,wash);
    for(let i=0;i<16;i++) {
      const d=(clock*53+i*23)%52, side=i%2;
      rect(side?W-d:d,49+(i*47)%165,3+(i%4)*2,1,i%3?'#fff3af73':'#58ffedba');
    }
    ctx.restore();
  }
  function hud() {
    if(!State.level?.route) return;
    ctx.save();
    const hot=active(), y=Claus.active()?27:40, col=hot?cyan:pink;
    rect(0,y,76,15,'#0e091df0');
    rect(0,y,2,15,col);
    label('BORDELLO',5,y+8,8,hot?cyan:'#ffd8e9');
    label(hot?'×5 '+Math.ceil(rage)+'s':Math.round(meter)+'%',73,y+8,8,hot?gold:'#ffd8e9','right',27);
    for(let i=0;i<20;i++) {
      const filled=i<(hot?rage/duration:meter/100)*20;
      rect(5+3.4*i,y+10,2.8,3,filled?(hot?i%2?cyan:gold:i<10?pink:'#ffba4f'):'#463346');
    }
    if(buff) {
      rect(0,y+15,38,10,ink);
      label(buff==='power'?'POWER':'SPEED',19,y+23,8,gold,'center');
    }
    if(State.combo>=2 && State.comboTimer>0) {
      const n=State.combo, multi=comboMultiplier(), pop=chainCount===n && streak>.1;
      const x=80, hi=n>=5?gold:cyan;
      rect(x,y,69,15,ink);
      label(n+' K.O.',x+4,y+9,pop?10:9,hi);
      label('×'+multi,x+63,y+9,9,'#fff6ef','right');
      rect(x+4,y+11,61,2,'#503351');
      rect(x+4,y+11,Math.ceil(61*State.comboTimer/2.8),2,hi);
    }
    if(hot && rage>duration-1.2 && (!State.level.train || (State.level.train.phase==='fight' && !State.level.train.signal))) {
      const t=duration-rage;
      ctx.globalAlpha=Math.min(1,(1.2-t)*4);
      ctx.translate(W/2,78); ctx.transform(1,0,-.13,1,0,0);
      rect(-91,-16,182,31,ink);
      rect(-93,-16,183,2,pink);rect(-89,13,182,2,cyan);
      drawPixelText('BORDELLO!',0,-11,{scale:2,align:'center',color:gold,shadow:false});
      label('POWER UP!    5× SCORE',0,11,8,cyan,'center');
    }
    ctx.restore();
  }
  return {begin,reset,active,gain,bonus,power,speed,car,players,hurt,dodge,bullet,melee,combo,
    ko,push,launch,finisher,tookHit,clockStep,aura,lights,hud,scale,status,heroes,practice,
    setPractice(value){rehearsal=!!value;},time:()=>clock,retry,select,continueRun};
})();
