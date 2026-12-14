// The second leg of Saturday Night uses the same hero, inventory, run and
// results. Physics is relative to the carriages. The railway moves underneath.
const Train=(()=>{
  const decks=[
    {left:0,right:132},
    {left:168,right:488},
    {left:526,right:846},
    {left:885,right:1205},
    {left:1242,right:1480}
  ];
  const waves=[[],[0,1],[2,1,0],[1,0,2]];
  const total=5200, cruise=270;
  const state=()=>State.level?.train;
  const active=()=>!!state();
  const mid=p=>p.x+p.w/2;
  const inspectors=()=>State.entities.filter(e=>e.alive && e.kind==='inspector');
  const deckAt=x=>decks.find(d=>x>=d.left && x<=d.right)||null;
  const arrived=s=>s.distance>=total;
  const clampX=(p,x)=>{p.x=x-p.w/2;};
  const checkpoint=i=>decks[i].left+(i===0?106:68)-8;
  const status=()=>{
    const s=state();
    return s ? {phase:s.phase,coach:s.coach,progress:s.progress,inspectors:inspectors().length,
      cleared:s.cleared,falls:s.falls,shoves:s.shoves,signals:s.signals} : null;
  };
  function start(preview=false) {
    if(preview) {
      hardResetCampaign();
      startMission(0);
      Night.setPractice(true);
      Object.assign(State.level.route,{power:3,bonus:2,refilled:true});
    }
    const l=State.level,p=State.player;
    const s=l.train={phase:'platform',t:0,leg:0,distance:0,rolling:0,progress:0,speed:0,coach:0,
      sent:0,cleared:0,signals:0,falls:0,shoves:0,signal:null,fall:0,push:0,
      braking:false,finished:false,fade:preview?0:.46};
    // Preserve street destruction for the bill, but don't reuse street
    // collisions at these coordinates.
    Object.assign(l,{length:decks[4].right,solids:[],spawns:[],spawnIndex:0,triggers:[],decors:[]});
    Object.assign(l.route,{active:0,hold:0,upgradeT:0,drops:[]});
    Object.assign(State,{entities:[],bullets:[],particles:[],floats:[],boss:null,vehicle:null,
      camX:0,checkpointX:checkpoint(0),hitstop:0,shake:0,bannerTimer:0,caption:null,captionQueue:[]});
    Object.assign(State.missionStats,{train:true,controllers:0,falls:0});
    Bus.skip(); Moves.reset(); clearInputs(); breakCombo();
    const hp=Math.min(p.maxHp,p.hp+2);
    Object.assign(p,makePlayer(),{x:State.checkpointX,maxHp:p.maxHp,hp});
    Music.play(0);
    RailAudio.cue('station');
    caption('No ticket. Get home to Schlieren!', 'HB', 3);
    return s;
  }
  function camera(dt=0) {
    const s=state(),p=State.player;
    const locked=s.phase==='fight' || s.phase==='approach';
    const target=locked ? decks[s.coach].left-32 :
      Math.max(s.coach?decks[s.coach].left-32:0,mid(p)-W*.35);
    const aim=clamp(target,0,State.level.length-W);
    if(dt) State.camX+=clamp((aim-State.camX)*Math.min(1,9*dt),-310*dt,310*dt);
    else State.camX=aim;
  }
  function board(i) {
    const s=state(),p=State.player;
    s.coach=i;
    s.leg=0;
    s.sent=0;
    s.phase=i===4?'home':'fight';
    s.signal=null;
    State.checkpointX=checkpoint(i);
    if(i===4) {
      s.finished=true;
      State.missionStats.home=true;
      State.bannerTimer=0;
      State.caption=null;
      Moves.reset();
      addScore(2000);
      burst(mid(p),p.y+8,27,'#ffcd60');
      RailAudio.cue('arrival');
      return;
    }
    if(i===1) RailAudio.cue('depart');
    const words=['','S Billett, bitte!','Ohni Billett? Use mit dir!','Nächschte Halt, Schlierä!'];
    caption(words[i],'INSPECTOR',1.7);
    burst(mid(p),GROUND_BASE,9,'#75e8ff');
  }
  function respawn() {
    const s=state();
    s.push=s.fall=0;
    s.signal=null;
    s.next=Math.max(s.next||0,s.leg+.6);
    camera();
  }
  function shove(dir,force) {
    const s=state(),p=State.player;
    if(!s || s.phase!=='fight' || !p.alive || p.invuln>0 || s.fall) return false;
    damagePlayer(1); s.shoves++;
    RailAudio.cue('shove');
    if(p.alive) {
      s.push=.32;
      s.speedX=(Math.sign(dir)||1)*clamp(force,40,90)*2/.32;
      p.vy=Math.min(p.vy,-1.95);
      p.onGround=false;
      p._airJumpReady=true;
      p._coyote=0;
    }
    return true;
  }
  // A caught edge costs health and resets only the current carriage.
  // The player can still spend their air jump while their feet are visible.
  function recover(dt) {
    const s=state(),p=State.player;
    if(!s.fall) return false;
    s.fall=Math.max(0,s.fall-dt);
    if(s.fall===0) {
      clampX(p,s.rescue);
      Object.assign(p,{onGround:true,y:GROUND_BASE-p.h,vy:0,vx:0,invuln:1.65,_airJumpReady:true});
      burst(mid(p),GROUND_BASE-6,10,'#83eeff');
    }
    return true;
  }
  // Plug into moveActor before the street's hard floor can close the gaps.
  function move(p,dt) {
    const s=state(),d=decks[s.coach];
    if(s.push>0) {
      if(p.vy< -3.5) s.push=0; // air jump breaks a shove
      else {
        p.vx+=s.speedX*(s.push/.32)*dt;
        s.push=Math.max(0,s.push-dt);
      }
    }
    const before=mid(p);
    p.x+=p.vx;
    p.vy=Math.min(6,p.vy+.18);
    const foot=p.y+p.h;
    p.y+=p.vy;
    // Walking stops at the lip. A jump or a shove leaves the deck,
    // with enough room for an air jump back to safety.
    if(p.onGround && before<=d.right && mid(p)>d.right) clampX(p,d.right);
    if(p.onGround && mid(p)<d.left+6) clampX(p,d.left+6);
    p.onGround=false;
    const next=s.phase==='cross' || s.phase==='platform';
    const limit=next ? decks[s.coach+1].right : d.right+27;
    clampX(p,clamp(mid(p),Math.max(8,d.left-27),limit));
    const x=mid(p),surface=deckAt(x);
    if(p.vy>=0 && foot<=GROUND_BASE+.15 && p.y+p.h>=GROUND_BASE &&
       (surface===d || (next && surface===decks[s.coach+1]))) {
      p.y=GROUND_BASE-p.h;p.onGround=true;p.vy=0;s.push=0;
      if(surface!==d) board(s.coach+1);
    }
    if(p.y+p.h>GROUND_BASE+13 && p.vy>0 && !s.fall) {
      s.fall=.42;s.push=0;
      s.falls++; State.missionStats.falls++;
      s.rescue=clamp(x,d.left+49,d.right-24);
      // Do not charge twice for the same impact.
      if(p.invuln<=0) damagePlayer();
      p.invuln=1.65;
      p.y=H+4;p.vy=p.vx=0;
      Moves.reset();
      RailAudio.cue('fall');
      floatText(x-25,GROUND_BASE-13,'YOU FELL!','#ffa082');
    }
  }
  function travel(s,dt) {
    if(!s.coach) return;
    const goal=(s.phase==='approach'||s.cleared===3)?total:[0,1650,3480,4590][s.coach];
    const remaining=goal-s.distance;
    // Run fast enough for a clean clear. Ease into each approach while
    // a slower player is still clearing the roof or lining up their jump.
    const target=clamp(Math.sqrt(Math.max(0,remaining)*370), goal===total ? 0 : 120, cruise);
    s.speed=clamp(target,s.speed-204*dt,s.speed+194*dt);
    s.rolling+=s.speed*dt;
    s.distance=Math.min(goal,s.distance+s.speed*dt);
    if(total-s.distance<.1) {s.distance=total;s.speed=0;}
    s.progress=s.distance/total;
    if(!s.braking && s.distance>total-308) {s.braking=true;RailAudio.cue('brake');}
    if(arrived(s) && s.phase==='approach') {
      s.phase='cross'; s.leg=0;
      RailAudio.cue('station');
      caption('Schlieren! Jump onto the platform!', 'SBB',2.4);
    }
  }
  function signal(s,dt) {
    const p=State.player;
    if(!s.signal && s.coach>1 && s.signals<s.coach-1 && s.leg>=2.6) {
      s.signals++;
      s.signal={t:0,x:W+18,hit:false};
      RailAudio.cue('inspection');
    }
    const g=s.signal;
    if(!g) return;
    g.t+=dt;
    const before=g.x;
    g.x=W+18-Math.max(0,g.t-1.08)*242;
    const dx=mid(p)-State.camX;
    if(!g.hit && before>=dx-8 && g.x<=dx+8 && !s.fall) {
      g.hit=true;
      if(p.y<GROUND_BASE-22) shove(-1,51);
      else if(p.crouch) {Night.dodge(g,p);addScore(200,mid(p),p.y-9);}
    }
    if(g.x<-20) s.signal=null;
  }
  function fight(s,dt) {
    const wave=waves[s.coach], d=decks[s.coach], p=State.player;
    signal(s,dt);
    if(s.sent<wave.length && s.leg>=(s.next||0) && s.leg>.85 && !s.fall) {
      const dir=mid(p)>d.left+158?1:-1;
      const x=dir===1 ? d.left+17 : d.right-39;
      Inspectors.spawn(x,dir,wave[s.sent]);
      s.sent++; s.next=s.leg+1.83;
      if(s.sent===1) RailAudio.cue('inspection');
    }
    if(s.sent!==wave.length || inspectors().length || s.fall || !p.alive || s.signal) return;
    s.cleared=s.coach;
    s.leg=0; s.next=0;
    s.phase=s.coach===3?'approach':'cross';
    s.push=0;
    p.hp=Math.min(p.hp+1,p.maxHp);
    p.grenadeCd=0;
    burst(mid(p),p.y+9,12,'#75ffe0');
    RailAudio.cue('jump');
    caption(s.coach===3?'All clear! Almost home.':'Next coach!  +1 HP  ·  Special ready', 'SBB',2);
  }
  function tick(dt) {
    const s=state();
    s.t+=dt; s.leg+=dt;
    s.fade=Math.max(0,s.fade-dt);
    if(s.finished) {
      if(s.leg>=1.48) missionClear();
      return;
    }
    travel(s,dt);
    if(s.phase==='fight') fight(s,dt);
  }
  function draw(cam) {
    const s=state();
    RailScape.draw(s);
    Carriages.draw(s,cam,decks);
  }
  function onDefeat(en) {
    const s=state();
    State.missionStats.controllers++;
    if(s.coach===3 && s.sent===waves[3].length && inspectors().length===0) Night.finisher(en);
  }
  return {active,start,onDefeat,cruise,total,shove,move,recover,respawn,camera,tick,deckAt,draw,status,
    hud:()=>Carriages.hud(state(),decks,inspectors().length,waves),
    foreground:()=>Carriages.foreground(state())};
})();
