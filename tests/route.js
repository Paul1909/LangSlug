// Ordinary movement, fire and specials from Bus 31 to the boss. No teleports,
// direct damage, difficulty tweaks or forced progress on this path.
mock.playStreet = (render=false) => {
  const {press,release,step} = window.RUSTED_CANNON;
  const roster = {2:['bouncer',3], 3:['rocker',5], 4:['pickpocket',3], 4.5:['police',4], 5:['rapper',3]};
  const enemies = new Set(), visited = new Set(), fights = new Set(), powers = new Set();
  const crossings = new Set(), cars = new Set();
  const center = actor => actor.x + actor.w / 2;
  const controls = ['arrowleft','arrowright','c','x'];
  // Jump the marked landings and dash attacks, stay low on a vault.
  const threatened = (p,e) => {
    if(e.action==='leap') return ['slam','dive','drums'].includes(e.move) &&
      e.duration-e.elapsed<.32 && Math.abs(e.end-center(p))<35;
    if(e.action==='windup') return !e.apex && e.windup<.23 && Math.abs(center(e)-center(p))<80;
    return e.action==='dash' && Math.abs(center(e)-center(p))<80;
  };
  let n=0, reachedDoor=false;
  press('z');
  while (State.mode === 'PLAY' && !State.boss && n++ < 8400) {
    const p=State.player, {active,stop,total,refilled}=Street.status();
    visited.add(stop);
    powers.add(State.level.route.power);
    if (p.x%Street.block>=W) crossings.add(Math.floor(p.x/Street.block));
    if (stop===6 && p.x>=6*Street.block+230) reachedDoor=true;
    controls.forEach(release);
    if (!active) {
      // Don't sprint past a bottle in mid-air. Leap over a telegraphed
      // punch or fine and use a ready special against a group.
      const lane=State.entities.filter(e=>e.alive && e.type==='enemy' && e.section!=null);
      const drink=State.entities.some(e=>e.alive && e.kind==='drink' && Math.abs(center(e)-center(p))<7);
      if (!drink || p.onGround) press('arrowright');
      if (p.onGround && !State.hitstop && p.invuln<=0) {
        const fine=State.bullets.some(b=>b.kind==='ticket' && (center(p)-center(b))*b.vx>0 &&
          Math.abs(center(p)-center(b))<61);
        const punch=lane.some(e=>e.kind==='thug' && (e.punch>0 || e.windup>0 && e.windup<.14) &&
          Math.abs(center(p)-center(e))<82);
        if (fine || punch) press('x');
        else if (lane.length>=2 && p.grenadeCd<=0) press('c');
      }
    } else {
      fights.add(stop);
      assert(refilled,'Passing Olé must refill the player');
      assert.equal(State.level.route.power,Math.min(3,Math.ceil(stop)-2));
      assert.equal(total, roster[stop][1]);
      // A Bordello shot can defeat an officer on the very frame the
      // roadblock opens. Count the whole squad, but aim only at live foes.
      const rosterHere=State.entities.filter(e=>e.arena===stop);
      for (const e of rosterHere) {
        if (e.kind==='policeCar') {
          assert.equal(stop,4.5);
          cars.add(e);
          continue;
        }
        assert.equal(e.kind,roster[stop][0]);
        if (e.entering) assert.equal(e.hp,e.maxHp,'Door and stage entrants are outside the combat lane');
        enemies.add(e);
      }
      const rivals=rosterHere.filter(e=>e.alive && e.type==='enemy');
      const dx=rivals.map(e=>center(e)-center(p)).sort((a,b)=>Math.abs(a)-Math.abs(b))[0];
      // The fifth drink is just inside the roadblock. Don't let a ticket
      // dodge carry the player past it while lining up the next target.
      const bottle=stop===4.5 && State.entities.find(e=>e.kind==='drink' && e.alive && e.x>=4.5*Street.block);
      if (bottle) {
        const gap=center(bottle)-center(p);
        if (Math.abs(gap)>6) press(gap>0?'arrowright':'arrowleft');
      } else if (dx && (Math.abs(dx)>125 || p.facing!==Math.sign(dx))) {
        press(dx>0?'arrowright':'arrowleft');
      }
      if (p.onGround && !State.hitstop) {
        const incoming=State.bullets.some(b=>b.from==='enemy' && (center(p)-center(b))*b.vx>0 && Math.abs(center(p)-center(b))<65);
        const close=rivals.some(e=>threatened(p,e));
        if ((incoming || close) && p.invuln<=0) press('x');
        else if (dx && Math.abs(dx)<145 && p.grenadeCd<=0) press('c');
      }
    }
    const kills=State.kills, cam=State.camX;
    if(render && n%35===0) mock.frames(); else step();
    if (p.alive && p===State.player && !State.boss)
      assert(Math.abs(State.camX-cam)<8,'Camera cut at x='+cam);
    if(State.kills>kills) assert(!State.entities.some(e=>!e.alive && e.deadT>0 && e.x>State.camX+W),'No offscreen eliminations');
  }
  controls.forEach(release); release('z');
  assert(State.boss, 'Failed to reach Klaus: '+JSON.stringify(window.RUSTED_CANNON.getState())+' '+JSON.stringify(Street.status()));
  visited.add(Street.status().stop);
  assert.deepEqual([...visited],[0,1,2,3,4,4.5,5,6]);
  assert.deepEqual([...crossings],[0,1,2,3,4,5]);
  assert.deepEqual([...fights],[2,3,4,4.5,5]);
  assert.deepEqual([...powers],[0,1,2,3]);
  assert.equal(cars.size,1,'One police car per run');
  const [car]=cars;
  assert(!car.alive && car.hp<=0,'The car must be destroyed before reaching Gotthard');
  for (const [stop,[kind,count]] of Object.entries(roster)) {
    const rivals=[...enemies].filter(e=>e.arena===Number(stop));
    assert.equal(rivals.length,count,kind+' count');
    assert(rivals.every(e=>!e.alive && e.hp<=0),kind+' must be defeated');
    if(kind==='rocker'||kind==='rapper') assert.equal(new Set(rivals.map(e=>e.variant)).size,count);
  }
  assert(Claus.active());
  assert(reachedDoor, 'The street must continue to the actual door of House of Klaus');
  assert(Math.abs(State.player.x-State.camX-42)<4, 'Enter the lounge on the left');
  assert.equal(State.camX,6*Street.block);
  assert.equal(State.level.route.power,3);
  assert.equal(State.missionStats.drinks,5);
  assert.equal(State.level.spawnIndex,State.level.spawns.length);
  return n;
};

mock.playKlaus = (expectMusic) => {
  const api=window.RUSTED_CANNON;
  const hero=State.player.hero;
  const guards=new Set();
  assert(Claus.active() && State.boss.protected);
  // Keep Z released until the first guard takes off again. With all three
  // upgrades Lucky can defeat every guard before a leap starts on easy.
  api.release('z');
  let phase=0, n=0, dodgedLaser=false, leapt=false;
  while(State.mode==='PLAY' && !Train.active() && n++<3200){
    assert(Claus.active());
    const p=State.player, b=State.boss;
    phase=Math.max(b.phase,phase);
    const group=State.entities.filter(e=>e.kind==='bodyguard');
    const target=group.filter(e=>e.alive && !e.flight)
      .sort((a,c)=>Math.abs(a.x-p.x)-Math.abs(c.x-p.x))[0] || b;
    const aimAt = Math.sign(target.x+target.w/2-p.x-p.w/2);
    // In the final round the mirror ball locks onto the player's position
    // between sweeps. Take one sidestep, then turn back to the target.
    if(b.mark!=null && Math.abs(b.mark-p.x-p.w/2)<23)
      api.press(b.mark-State.camX<W/2?'arrowright':'arrowleft');
    else if(aimAt && p.facing!==aimAt) api.press(aimAt===1?'arrowright':'arrowleft');
    for(const e of group) {
      guards.add(e);
      if(!leapt && e.leap && e.flight>0) {
        leapt=true;
        api.press('z');
      }
    }
    if (p.alive && p.onGround && b.alive && State.hitstop<=0) {
      // The floor lights warn of a low sweep. Guards mark their landing spot.
      const laser=b.laserIn>0 && b.laserIn<.4;
      const impact=group.some(g=>g.alive && g.flight>0 && g.flight<.36 && Math.abs(g.landing-p.x-p.w/2)<32);
      if(laser || impact) api.press('x');
      else if(group.some(g=>g.alive && g.windup>0 && !g.leap)) api.press('arrowdown');
      else if(!b.protected && p.grenadeCd<=0) api.press('c');
    }
    if (b.dodgeBonus) dodgedLaser=true;
    if (expectMusic && (n%35===0 || n===2)) mock.frames(); else api.step();
    if (expectMusic && n===2) expectMusic('nachtzug');
    api.release('arrowleft');api.release('arrowright');
    api.release('c');api.release('x');api.release('arrowdown');
  }
  api.release('z');
  assert.equal(phase,3);assert.equal(guards.size,5);
  assert(leapt,'A bodyguard leaps after landing');
  assert(dodgedLaser,hero+' jumped over a Klaus laser');
  assert(Train.active());assert.equal(State.mode,'PLAY');assert.equal(Drops.level(),5);
  assert.equal(State.player.hero,hero);
  n+=mock.rideTrain(!!expectMusic);
  assert(State.missionResult.objectiveComplete);
  return n;
};

// Finish the rail section using ordinary player inputs, including all four gaps.
mock.rideTrain = (render=false) => {
  const {press,release,step}=window.RUSTED_CANNON;
  const mid=e=>e.x+e.w/2;
  const keys=['d','a','x','s','c','z'];
  let n=0;
  while(State.mode==='PLAY' && ++n<4200){
    keys.forEach(release);
    const p=State.player,s=State.level.train,x=mid(p),d=Train.deckAt(x);
    if(p.alive&&!s.fall){
      if(s.phase==='platform'||s.phase==='cross') {
        press('d');
        if(p.onGround && d && d.right-x<14)press('x');
      } else if(s.phase==='fight') {
        const e=State.entities.filter(e=>e.alive&&e.kind==='inspector')
          .sort((a,b)=>Math.abs(mid(a)-x)-Math.abs(mid(b)-x))[0];
        press('z');
        if(s.signal&&!s.signal.hit && s.signal.t>.92)press('s');
        else if(e) {
          const dx=mid(e)-x;
          if(p.facing!==Math.sign(dx)||Math.abs(dx)>140)press(dx>0?'d':'a');
          if(p.grenadeCd<=0&&Math.abs(dx)<145)press('c');
          if(p.onGround&&e.windup>0&&e.windup<.18)press(e.variant===2?'s':'x');
        }
      }
    }
    if(render && n%36===0)mock.frames();else step();
  }
  keys.forEach(release);
  assert.equal(State.mode,'CLEAR',JSON.stringify(Train.status()));
  assert.equal(State.missionStats.controllers,8);
  assert(State.missionStats.home);
  return n;
};
