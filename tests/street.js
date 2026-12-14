(() => {
  const {press,release,step}=window.RUSTED_CANNON;
  const frame=1/60;
  const reset = (i=0,d=1) => {
    window.dispatchEvent({type:'blur'});
    hardResetCampaign();State.heroIndex=i;State.difficultyIndex=d;startMission(0);
  };
  const streetThief = {type:'enemy',kind:'pickpocket',x:740,y:GROUND_BASE-28};
  const walkUntil = (test,limit) => {
    press('d');
    for(let i=0;i<limit && !test();i++) step();
    release('d');
    assert(test(),'Walking timed out: '+JSON.stringify(Street.status()));
  };
  const testFrames=(count)=>{for(let i=0;i<count;i++)updateEnemies(frame)};
  reset();
  const counts={};let lastX=-Infinity;
  for (const d of State.level.spawns) {
    counts[d.kind]=(counts[d.kind]||0)+1;assert(d.x>=lastX);lastX=d.x;
    assert(!State.level.solids.some(s=>s.type==='crate'&&aabb({...d,w:16,h:d.type==='pickup'?20:28},s)));
    spawnFromDef(d);
  }
  assert.equal(counts.drink,5);assert.equal(counts.kebab,5);
  assert.equal(counts.pusher,3);assert.equal(counts.rat,4);
  assert.equal(counts.thug,7);assert.equal(counts.police,4);assert.equal(counts.pickpocket,4);
  assert.equal(new Set(State.entities.filter(e=>e.kind==='thug').map(e=>e.variant)).size,4);
  assert.equal(Street.block,2*W,'A full street scene fits between each pair of venues');
  assert.equal(State.level.length,6*Street.block+W);
  assert.equal(State.entities.length,State.level.spawns.length);
  for(const e of State.entities)assert(Street.draw(e),e.kind+' sprite');
  console.log('Spawns, sort, crate clearance, initial rendering',counts);

  // All 20 designs share a pixel grid. Walking must never substitute a
  // shorter attack frame, even at the extremes of the stride.
  {
    const capture = actor => {
      let tile;
      mock.onDraw = img => { if (img.sourceCrop) tile=img; };
      try {
        assert(Cast.draw(actor) && tile,actor.kind+' missing frame');
        const [image,x,y,w,h]=tile.sourceCrop;
        assert(x>=0 && y>=0 && x+w<=image.width && y+h<=image.height,actor.kind+' crop');
        return tile;
      } finally { mock.onDraw=null; }
    };
    const shapes=new Set();
    const moves={bouncer:{slam:.2},thug:{punch:.1},pickpocket:{action:'dash'},
      pusher:{knifeSlash:.1},police:{ticketT:.2}};
    const variants={bouncer:3,thug:4,pickpocket:3,pusher:1,police:1,rapper:3,rocker:5};
    for (const [kind,count] of Object.entries(variants)) {
      for (let variant=0;variant<count;variant++) {
        const actor={kind,variant,x:10,y:GROUND_BASE-32,w:18,h:32,alive:true,facing:1};
        const base=capture(actor);
        const [sheet,x,y]=base.sourceCrop;
        shapes.add([sheet.src,x,y].join('/'));
        // Three samples per game pixel and one outline pixel on each edge.
        assert.equal((base.height-2)/3,kind==='bouncer'?38:36,kind+' height');
        assert((base.width-2)/3>=20 && (base.width-2)/3<=23,kind+' width');
        for(const walkPhase of [Math.PI/3.2,3*Math.PI/3.2]) {
          assert(capture({...actor,vx:-1,facing:-1,walkPhase})===base,kind+' walking changed size');
        }
        if (moves[kind]) assert(capture({...actor,...moves[kind]})!==base,kind+' missing action');
        if (kind==='bouncer' && !variant) {
          assert(capture({...actor,kind:'bodyguard',carried:true})===base);
        }
      }
    }
    assert.equal(shapes.size,20);
    console.log('PASS 20 distinct opponents keep their size through both halves of a stride');
  }

  // The waiting pair are visible as the bus arrives but cannot hit the
  // passenger. Both engage even if the player stands still after arrival.
  reset();
  step(40);
  const pair=State.entities.filter(e=>e.kind==='thug');
  assert.equal(pair.length,2);
  const atStop=pair.map(e=>e.x);
  step(40); assert(Bus.hidden());
  assert.deepEqual(pair.map(e=>e.x),atStop);
  assert.equal(State.player.hp,State.player.maxHp);
  step(23);
  assert(!Bus.hidden() && State.hudBanner==='GO! GO! GO!' && State.bannerTimer>0);
  assert(pair.every((e,i)=>e.type==='enemy' && e.x<atStop[i]));
  const swinging=new Set();
  for(let i=0;i<160;i++) {
    step();
    for (const e of pair) if (e.punch>0) {
      assert(Street.draw(e));
      swinging.add(e.rising?'jump':'rush');
    }
  }
  assert(swinging.has('jump') && swinging.has('rush'));
  assert(State.player.hp<State.player.maxHp);
  console.log('PASS Bus crew wait for the passenger, then rush and jump');

  // Isolate the police attack and check the two warning heights, the
  // damage window and both ways to avoid it using real inputs.
  for(const dodge of [false,true]) {
    reset();Bus.skip();
    State.level.spawns=[{type:'patrol',kind:'police',section:0,x:190,y:GROUND_BASE-34}];
    step(12);
    const officer=State.entities[0];
    assert(officer.windup>0 && !State.bullets.length);
    assert(Street.draw(officer));
    const hp=State.player.hp;
    for(const low of [true,false]) {
      for(let i=0;i<120 && !State.bullets.length;i++) step();
      const ticket=State.bullets[0];
      assert(ticket && ticket.kind==='ticket' && Street.drawBullet(ticket));
      assert.equal(ticket.y,GROUND_BASE-(low?13:31));
      if (dodge) {
        while (ticket.x>State.player.x+65 && State.bullets.includes(ticket)) step();
        press(low?'x':'arrowdown');
      }
      step(63);
      release(low?'x':'arrowdown');
      assert.equal(State.player.hp,hp-(dodge?0:low?1:2));
    }
  }
  console.log('PASS Police fines alternate low and high, with jump and crouch counters');

  // The bus arch, takeaway and laundry share the entrance physics.
  // They only release a fighter when the door comes into view.
  for (const source of State.level.spawns.filter(d=>d.kind==='pusher')) {
    reset();
    Bus.skip();
    spawnFromDef(source);
    const fighter=State.entities[0];
    assert(fighter.entering && fighter.type==='entrant');
    testFrames(45);
    assert.equal(fighter.entry.time,0);
    State.player.x=source.x-200;
    State.camX=Math.max(0,State.player.x-126);
    testFrames(20);
    assert(fighter.entering && fighter.y+fighter.h<GROUND_BASE);
    assert(Street.draw(fighter));
    testFrames(35);
    assert.equal(fighter.type,'enemy');
    assert.equal(fighter.y+fighter.h,GROUND_BASE);
    State.player.x=fighter.x-112;
    testFrames(18);
    assert(fighter.vaulting && fighter.y+fighter.h<GROUND_BASE);
  }
  console.log('PASS All three shop and arch entrants land and vault again');

  // Canvas here records geometry, not pixels. Check both edges of each
  // crossing at fractional camera positions, above and below the curb.
  reset();
  const crossings=new Set();
  for(let i=0;i<6;i++) {
    const start=i*Street.block+W, end=(i+1)*Street.block;
    let crossing;
    for(const cam of [start-W/2+.25,end-W/2-.25]) {
      const seam=cam<start ? start : end;
      const coverage=[80,195].map(y=>({y,venue:false,street:false}));
      mock.onDraw=(img,...args)=>{
        const [x,y,w,h]=args.slice(-4);
        const street=img.tagName==='CANVAS' && w>=W;
        if (!street && (!/^assets\/(clubs|locales)\.png/.test(img.src) || w<W)) return;
        const left=cam+x, right=left+w;
        if (street) {
          assert(left<start && right>end,'Connecting artwork overlaps both venues');
          if(crossing) assert.equal(img,crossing,'The same street spans both seams');
          crossing=img;
        }
        for(const row of coverage) {
          if(row.y>=y && row.y<y+h && left<=seam && right>=seam)
            row[street?'street':'venue']=true;
        }
      };
      assert(Venues.drawStreet(cam));
      mock.onDraw=null;
      for (const row of coverage) assert(row.street && row.venue,'Art gap at x='+seam+' y='+row.y);
    }
    crossings.add(crossing);
  }
  assert.equal(crossings.size,6);
  console.log('PASS Six crossing backdrops cover all 12 joins from buildings to pavement');

  for(const i of [0,1,2,3,5]) {
    reset();
    Bus.skip();
    Street.preview(i,true);
    const patrol=State.entities.filter(e=>e.section===i);
    assert(patrol.length>=2,'Street '+i+' has multiple opponents');
    assert(patrol.every(e=>!e.arena),'No new arena locks on the street');
    step(24);
    assert.equal(State.camX,i*Street.block+W,'Street preview stays in frame');
    assert.equal(State.level.route.power,clamp(i-1,0,3));
    assert(!Street.status().active);
    press('z');
    walkUntil(()=>i===0 ? Street.status().refilled : i===5 ? !!State.boss : Street.status().active,440);
    release('z');
    assert.equal(Street.status().stop,i+1,'A playable street reaches the next venue');
  }

  // The Viadukt has two independent objectives. Even a jump or a skipped
  // frame across the rest of the map cannot bypass the unfinished one.
  for (const carFirst of [true,false]) {
    reset();
    Bus.skip(); Street.preview(4,true);
    const left=4.5*Street.block;
    const group=State.entities.filter(e=>e.arena===4.5);
    const squad=group.filter(e=>e.kind==='police');
    const car=group.find(e=>e.kind==='policeCar');
    assert.equal(group.length,5);
    assert.equal(squad.length,4);
    assert(squad.every(e=>e.variant===0 && e.hp>0));
    assert(group.every(e=>e.alive && e.type==='enemy'));
    assert(car && car.hp===car.maxHp && car.hp>1);
    assert(!State.entities.some(e=>e.section===4),'No extra patrol at the Viadukt');
    const checkLock=(remaining,hp)=>{
      const s=Street.status();
      assert.equal(s.stop,4.5);
      assert(s.active && !State.boss);
      assert.equal(s.total,4);
      assert.equal(s.remaining,remaining);
      assert.equal(s.carHp,hp);
      assert.equal(s.carMaxHp,car.maxHp);
      assert.equal(s.power,3);
      assert.equal(State.camX,left);
      assert.equal(State.level.route.car,car);
      assert(State.player.x>=left && State.player.x+State.player.w<=left+W);
    };
    checkLock(4,car.hp);
    const breakCar=()=>{
      const kills=State.kills;
      damageEnemy(car,car.hp+1,State.player.x);
      assert(!car.alive && car.hp<=0);
      assert.equal(State.kills,kills,'A wreck does not count as a defeated officer');
      const score=State.score;
      damageEnemy(car,1,State.player.x);
      assert.equal(State.score,score,'No duplicate car bonus');
    };
    const defeat=e=>damageEnemy(e,e.hp,State.player.x);
    if (carFirst) breakCar();
    else {
      damageEnemy(car,1,State.player.x);
      assert(car.hp>0 && car.hp<car.maxHp);
      squad.forEach(defeat);
    }
    const hp=carFirst ? 0 : car.hp;
    if (carFirst) assert(squad.every(e=>e.dazed>1.5 && !e.windup),'Early car wreck interrupts all four officers');
    const remaining=carFirst ? 4 : 0;
    State.player.x=State.level.length-32;
    step(2);
    press('d'); press('x'); step(); release('x');
    step(12); press('x'); step(); release('x');
    step(60); release('d');
    checkLock(remaining,hp);
    killPlayer(); step(52);
    assert(State.player.alive && State.lives===2);
    assert.equal(State.player.x,left+42);
    checkLock(remaining,hp);
    assert.equal(State.entities.filter(e=>e.alive && e.arena===4.5 && e.kind==='police').length,remaining);
    mock.frames();
    if (carFirst) {
      squad.slice(0,3).forEach(defeat);
      step(3); checkLock(1,0);
      defeat(squad[3]);
    } else breakCar();
    step(8);
    assert.equal(State.kills,4);
    assert(!Street.status().active && !State.boss);
    assert.equal(State.level.route.next,5);
    assert.equal(State.level.route.power,3);
    assert(!State.bullets.some(b=>b.kind==='ticket'));
    walkUntil(()=>Street.status().active,320);
    assert.equal(Street.status().stop,5);
    assert.equal(Street.status().remaining,3);
  }
  console.log('PASS Viadukt locks until four officers and car are down in either order, including respawn');

  // Isolate the parked vehicle to exercise actual projectile, blast and
  // dog collisions independently of officers intercepting an attack.
  for (const [i,hero] of mock.heroes.entries()) {
    for (const special of [false,true]) {
      reset(i);
      Bus.skip(); Street.preview(4,true);
      const car=State.level.route.car;
      for (const e of State.entities) if (e.kind==='police') damageEnemy(e,e.hp,State.player.x);
      State.player.x=car.x-100;
      const hp=car.hp;
      if (special) Moves.special(State.player);
      else Moves.fire(State.player);
      for (let n=0;n<180 && car.hp===hp;n++) Moves.update(frame);
      assert(car.hp<hp,hero+' '+(special?'special':'regular')+' must damage the police car');
    }
  }
  console.log('PASS All four regular attacks and specials damage the police car');

  // The lead pair splits formation before Grande Drago's wave passes.
  reset(2);
  Bus.skip(); Street.preview(4,true);
  press('c'); step(); release('c');
  step(29);
  const jumping=State.entities.filter(e=>e.kind==='police' && e.alive && e.y+e.h<GROUND_BASE-8);
  assert.equal(jumping.length,2);
  step(42);
  assert(Street.status().remaining>0 && Street.status().remaining<4);
  assert(Street.status().carHp<Street.status().carMaxHp);
  console.log('PASS Viadukt officers split up, and the opening Hadouken reaches the car');

  // Measure one trigger pull against a stationary, durable target. Advance
  // only move physics so enemy movement never changes how many hits land.
  function attackTrace(i,power,special) {
    reset(i);
    State.level.route.power=power;
    const p=State.player;
    spawnFromDef({...streetThief,x:p.x+60});
    const target=State.entities[0];
    target.hp=target.maxHp=100;
    if(special) {
      Moves.special(p);
      assert.equal(p.grenadeCd,6);
    } else Moves.fire(p);
    const hits=[];
    for (let f=0;f<(special?300:120);f++) {
      const before=target.hp;
      Moves.update(frame);
      if (before!==target.hp) hits.push([f,100-target.hp]);
    }
    assert(hits.length, p.hero+' at tier '+power+' must hit the target');
    return hits;
  }
  for (const [i,hero] of mock.heroes.entries()) {
    const special=attackTrace(i,0,true);
    const names=new Set();
    let damage=0;
    for(let power=0;power<=3;power++) {
      const name=Moves.upgradeName(hero,power);
      assert(name && name.length<=18); names.add(name);
      const hits=attackTrace(i,power,false);
      const total=hits[hits.length-1][1];
      if (power===0) assert.equal(total,1,hero+' base power');
      assert(total>damage,hero+' should hit harder at tier '+power);
      damage=total;
      if(power) assert.deepEqual(attackTrace(i,power,true),special,hero+' special timing and damage');
    }
    assert.equal(names.size,4);
  }
  // Check that each top-tier shot can reach something its base shot misses.
  function reaches(hero,power,gap=25) {
    reset(mock.heroes.indexOf(hero));
    State.level.route.power=power;
    const x=State.player.x;
    if (hero!=='lucky') spawnFromDef({...streetThief,x:x+115});
    Moves.fire(State.player);
    if (hero==='bibi') {
      // A second foe steps into the lane after the slipper has passed.
      for(let i=0;i<16;i++) Moves.update(frame);
      spawnFromDef({...streetThief,x:x+56});
    } else if (hero==='lucky') spawnFromDef({...streetThief,x:x+80,y:streetThief.y-40});
    else spawnFromDef({...streetThief,x:x+115+gap});
    const target=State.entities[State.entities.length-1];
    for(let i=0;i<90;i++) Moves.update(frame);
    return target.hp<target.maxHp;
  }
  for(const hero of mock.heroes) {
    assert(!reaches(hero,0),hero+' base shot');
    assert(reaches(hero,3),hero+' upgraded reach');
  }
  console.log('PASS All four heroes gain three stronger regular attacks with identical special timing, damage and recharge');

  // Observe one throw on the canvas without exposing the game's private shots.
  const uli=mock.heroes.indexOf('uli');
  function bottleFlight(power,dir) {
    reset(uli);
    State.level.route.power=power;
    State.player.x=W/2;
    State.player.facing=dir;
    Moves.fire(State.player);
    const translate=ctx.translate, text=drawPixelText, path=[];
    try {
      drawPixelText=()=>assert.fail('A regular bottle throw drew a speech bubble');
      for(let i=0;i<60;i++) {
        let center;
        ctx.translate=(x,y)=>{ if (!center) center={x,y}; };
        Moves.draw();
        if (!center) break;
        path.push(center);
        Moves.update(frame);
      }
    } finally {
      ctx.translate=translate;
      drawPixelText=text;
    }
    assert(path.length>2,'Uli launches a visible projectile');
    const start=path[0], end=path[path.length-1], peak=Math.min(...path.map(pt=>pt.y));
    assert(peak<start.y && peak<end.y,'The bottle rises and falls');
    assert((end.x-start.x)*dir>0,'Uli throws in the facing direction');
    return Math.abs(end.x-start.x)/(path.length-1);
  }
  for(const dir of [-1,1]) {
    const speed=bottleFlight(0,dir);
    assert(bottleFlight(1,dir)>speed,'The first upgrade speeds up the throw');
  }
  assert(!reaches('uli',1) && reaches('uli',2),'Shards can strike a second opponent at +2');
  assert(!reaches('uli',2,42) && reaches('uli',3,42),'The final upgrade sends shards farther');
  console.log('PASS Uli throws bottles both ways, with faster throws and longer shard reach');
  reset();
  const firstKebab=State.level.spawns.find(d=>d.kind==='kebab');
  spawnFromDef(firstKebab);
  State.player.x=firstKebab.x;testFrames(1);
  assert.equal(State.entities.length,1);
  State.player.hp=6;testFrames(1);
  assert.equal(State.player.hp,7);
  assert.equal(State.missionStats.kebabs,1);
  assert.equal(State.entities.length,0);
  spawnFromDef(firstKebab);
  State.player.hp=2;testFrames(5);
  assert.equal(State.player.hp,4);
  assert.equal(State.missionStats.kebabs,2);
  console.log('Kebabs: HP +2, overheal cap, full-health reserve OK');
  for (const cash of [0,35,150,700]) {
    reset();State.score=cash;State.camX=600;
    const d=streetThief;spawnFromDef(d);
    const thief=State.entities[0];State.player.x=d.x-15;
    State.player.invuln=1;testFrames(20);
    assert.equal(State.score,cash);
    State.player.invuln=0;testFrames(1);assert(thief.reachT>0);Street.draw(thief);
    testFrames(15);assert.equal(State.player.hp,7);
    assert.equal(State.score,Math.max(0,cash-150));assert.equal(thief.stolen,Math.min(150,cash));
    assert(thief.escapeT>0);Street.draw(thief);damageEnemy(thief,10,State.player.x);Street.draw(thief);
    assert.equal(State.score,cash+250);
    Street.onDefeat(thief);
    assert.equal(State.score,cash+250);
    testFrames(60);assert.equal(State.entities.length,0);
  }
  console.log('Invulnerability, theft, no HP damage, no negative score, full refund once + separate points OK');
  reset();State.score=600;spawnFromDef(streetThief);
  const thief=State.entities[0];State.player.x=thief.x-15;State.camX=thief.x-120;
  testFrames(2);State.player.vy=-4.35;
  for(let i=0;i<20;i++){moveActor(State.player,frame);testFrames(1)}
  assert.equal(State.score,600);assert.equal(thief.stolen,0);
  for(let i=0;i<65;i++){moveActor(State.player,frame);testFrames(1);Street.draw(thief)}
  assert.equal(State.score,450);testFrames(150);assert.equal(State.entities.length,0);
  assert.equal(State.score,450);assert.equal(State.kills,0);
  console.log('Jump dodge, retry, wallet escape and despawn OK');
  reset();
  assert.equal(Street.status().stop,0);
  assert(Bus.hidden());
  mock.frames(24);
  assert(Bus.hidden());
  assert.equal(State.camX,0);
  step(120);
  assert(!Bus.hidden());
  assert.equal(State.missionStats.deaths,0);
  reset();
  press('z'); step();
  assert(!Bus.hidden());
  walkUntil(()=>State.player.x>Street.block+88,620);
  release('z');
  assert.equal(Street.status().stop,1);
  assert(!Street.status().refilled);
  State.player.hp=1;
  press('c'); step(); release('c');
  assert(State.player.grenadeCd>5);
  walkUntil(()=>Street.status().refilled,90);
  assert.equal(State.player.hp,State.player.maxHp);
  assert.equal(State.player.grenadeCd,0);
  State.player.hp--;
  press('c');step();release('c');
  press('a');step(18);release('a');
  press('d');step(26);release('d');
  assert.equal(State.player.hp,State.player.maxHp-1);
  assert(State.player.grenadeCd>4);
  reset();
  assert(!Street.status().refilled);
  console.log('PASS Bus 31 arrival, skip, Olé health and special refill exactly once per run');

  // Olé is a walk-through choice. A tapped direction sets the order,
  // even when released before the player reaches the glowing cross.
  for(const [key,order] of [['arrowup','speed'],['arrowdown','power']]) {
    reset(); Bus.skip(); Street.preview(1);
    const p=State.player, hp=p.hp;
    p.x=Street.block+159;
    press(key); step(); release(key);
    assert.equal(State.level.route.order,order);
    walkUntil(()=>Street.status().refilled,50);
    assert.equal(Night.status().buff,order);
    assert.equal(p.hp,hp,'An upgrade replaces the heal');
    assert.equal(p.grenadeCd,0);
    press('a');step(10);release('a');
    press('d');step(15);release('d');
    assert.equal(Night.status().buff,order);
  }
  reset(); Bus.skip(); Street.preview(2);
  State.player.x=2*Street.block+150;
  for(let n=0;n<260 && !State.player.flung;n++) step();
  assert(State.player.flung,'Gonzo throws an exposed player');
  const spot=State.player.x;
  step(30);
  assert(Math.abs(State.player.x-spot)>20 && !State.player.flung);
  assert.equal(State.missionStats.sceneryDestroyed,0,'The throw itself must not wreck the bar');
  reset(); Bus.skip(); Street.preview(3);
  assert.equal(Street.bandMask(),31);
  const drummer=State.entities.find(e=>e.arena===3 && e.variant===2);
  for(let n=0;n<290 && drummer.entering;n++) step();
  assert(!drummer.entering);
  damageEnemy(drummer,100,State.player.x);
  assert.equal(Street.bandMask(),27,'Only the drummer has dropped out');
  reset(); Bus.skip(); Street.preview(4);
  State.score=1000;
  let escaping;
  for(let n=0;n<320 && !escaping;n++) {
    step();
    escaping=State.entities.find(e=>e.arena===4 && e.action==='escape' && e.stolen);
  }
  assert(escaping,'Lambada thieves must open a chase window');
  damageEnemy(escaping,1,State.player.x);
  step(5);
  assert.equal(escaping.stolen,0);
  assert.equal(State.score,1500,'Catching the escaping thief returns the money and adds 500');
  assert(!Fights.jackpot(escaping),'No repeated payout');
  reset(); Bus.skip(); Street.preview(6);
  const boss=State.boss;
  for (let i=0;i<2;i++) {
    boss.protected=false;
    Claus.damage(boss.maxHp);
  }
  assert(boss.enraged && boss.phase===3 && boss.protected);
  for(let n=0;n<210 && boss.mark==null;n++) Claus.update(frame);
  const mark=boss.mark;
  assert(Number.isFinite(mark),'The third phase marks an area of the floor');
  State.player.x+=45;
  State.player.invuln=0;
  const life=State.player.hp;
  for(let n=0;n<80 && boss.mark!=null;n++) Claus.update(frame);
  assert.equal(boss.lastMark,mark);
  assert.equal(State.player.hp,life,'Stepping aside dodges the spotlight');
  for(let n=0;n<220 && boss.mark==null;n++) Claus.update(frame);
  State.player.invuln=0;
  const before=State.player.hp;
  for(let n=0;n<80 && boss.mark!=null;n++) Claus.update(frame);
  assert.equal(State.player.hp,before-1,'The spotlight hits a stationary target');
  console.log('PASS Olé choices, Gonzo toss, Roxy ensemble, Lambada chase and Klaus spotlight');

  const watchArtists=ids=>(img,x,y,w,h)=>{
    if (img.sourceCrop) [img,x,y,w,h]=img.sourceCrop;
    if(!img.src || !img.src.startsWith('assets/artists.png')) return;
    assert(x>=0 && y>=0 && w>0 && h>0 && x+w<=img.width && y+h<=img.height);
    ids.add(Math.floor(4*(x+w/2)/img.width)+4*Math.floor(2*(y+h/2)/img.height));
  };
  // Running straight through the screen or triggering far-away spawns
  // must not bypass any venue. Keep the defenders alive and lose a life.
  for (const [stop,count] of [[2,3],[3,5],[4,3],[5,3]]) {
    reset();
    Bus.skip(); Street.preview(stop);
    const left=stop*Street.block;
    const power=Math.min(3,stop-2);
    assert.equal(State.level.route.power,power);
    walkUntil(()=>Street.status().active,160);
    const before = Street.status();
    assert.equal(before.stop,stop);
    assert.equal(before.remaining,count);
    const group=State.entities.filter(en=>en.arena===stop);
    assert.equal(group.length,count);
    if(stop===3) assert(group.every(en=>en.playing), 'Roxy band starts on stage together');
    else {
      const door=left+({2:259,4:177,5:190})[stop];
      assert(group.every(en=>en.x+en.w/2===door && en.delay>0),'Everyone starts inside the door at stop '+stop);
    }
    const artists=new Set();
    mock.onDraw=watchArtists(artists);
    mock.frames();
    mock.onDraw=null;
    if(stop===3) assert.deepEqual([...artists].sort(),[0,1,2,3,4]);
    if(stop===5) assert(group.every(e=>e.entering && e.type==='entrant'),'Rappers start inside Gotthard');
    State.score=1000;
    State.player.x=State.level.length-32;
    step();
    assert(!State.boss);
    assert(State.player.x+State.player.w<=left+W);
    press('d');press('x');step();release('x');
    step(80);release('d');
    assert(Street.status().active);
    assert.equal(State.camX,left);
    assert(State.player.x+State.player.w<=left+W);
    for(let i=0;i<120 && !group.some(e=>e.type==='enemy');i++) step();
    const rival=group.find(e=>e.type==='enemy' && e.alive);
    assert(rival);
    damageEnemy(rival,100,State.player.x);step(5);
    assert.equal(Street.status().remaining,count-1);
    killPlayer();step(52);
    assert(State.player.alive);
    assert.equal(State.lives,2);
    assert.equal(State.camX,left);
    assert.equal(State.player.x,State.checkpointX);
    assert(Street.status().active);
    assert.equal(Street.status().remaining,count-1);
    assert.equal(State.level.route.power,power,'No early upgrades or losses on respawn');
    mock.frames();
  }
  console.log('PASS All four combat screens lock the camera, block skips, preserve progress on respawn');
  // Isolate the Gotthard fighters, starting them behind the real door.
  // Each pattern must connect at rest and miss with the matching input.
  const gotthardMoves=['jab','sweep','flykick'];
  for (const [variant,move] of gotthardMoves.entries()) {
    for (const evade of [false,true]) {
      reset();Bus.skip();Street.preview(5);
      const rival=State.entities.find(e=>e.arena===5 && e.variant===variant);
      State.entities=[rival];
      const p=State.player, hp=p.hp;
      for (let n=0;n<350 && !rival.windup;n++) step();
      assert.equal(rival.move,move);
      assert(rival.windup>.2 && !rival.punch && p.hp===hp,'Warn before '+move);
      const key=variant===1?'x':'arrowdown';
      let windows=0, striking=false;
      for (let n=0;n<100 && rival.action!=='recover';n++) {
        if (evade && rival.windup>0 && rival.windup<.17) press(key);
        step();
        if (rival.punch && !striking) windows++;
        striking=rival.punch>0;
        assert(!State.bullets.length,'Gotthard attacks stay in contact range');
        assert(Street.draw(rival));
      }
      release(key);
      assert.equal(windows,variant===0?2:1,'Strike windows for '+move);
      assert.equal(p.hp,hp-(evade?0:1),(evade?'Dodge ':'Take ')+move);
      assert.equal(rival.action,'recover');
      assert(!rival.punch && rival.onGround && rival.y+rival.h===GROUND_BASE);
      const start=rival.x;
      for(let n=0;n<45 && rival.action!=='dodge';n++) step();
      assert.equal(rival.action,'dodge');
      step(10);
      assert(rival.x>start && rival.y+rival.h<GROUND_BASE-10,'Hop back after '+move);
    }
  }
  console.log('PASS Gotthard high one-two, low sweep and flying kick each have an active window, a counter and a retreat');

  // Let each group attack without interference. A fleeing pickpocket
  // must return to the fight, and all three MCs must attack up close.
  const signatures={
    2:['slam','charge'], 3:['dive','guitar','drums','bass','sax'],
    4:['vault','snatch'], 5:gotthardMoves
  };
  for (const stop of [2,3,4,5]) {
    reset();
    Bus.skip(); Street.preview(stop);
    State.score=1000;
    const shots=new Set(), arrivals=new Map();
    const opponents=State.entities.filter(e=>e.arena===stop);
    assert(opponents.every(e=>e.entering && e.type!=='enemy'),'No street spawns at stop '+stop);
    const jumps=new Set(), moves=new Set();
    let hurt=false;
    for (let i=0;i<(stop===5?800:450);i++) {
      if (i%10===0) mock.frames(); else step();
      if (State.player.hp<State.player.maxHp) hurt=true;
      for (const e of opponents) {
        if (e.entering) {
          assert.notEqual(e.type,'enemy');
          assert.equal(e.hp,e.maxHp);
        } else if (e.type==='enemy') {
          if (!arrivals.has(e)) {
            assert.equal(e.y+e.h,GROUND_BASE,'Entrance ends at street level');
            arrivals.set(e,i);
          }
          if ((e.action==='leap' || e.action==='dodge') && e.y+e.h<GROUND_BASE-12) jumps.add(e);
          if (e.move && (stop!==5 || e.punch)) moves.add(e.move);
        }
      }
      if (stop===5) {
        assert(!State.bullets.length,'No projectiles from the Gotthard trio');
        const live=opponents.filter(e=>e.alive && e.type==='enemy');
        assert(live.length<=1,'Only one opponent in the Gotthard ring');
        const [rival]=live;
        if (rival && jumps.has(rival) && moves.has(rival.move)) {
          if (rival.variant===2) break;
          damageEnemy(rival,100,State.player.x);
        }
      }
      for (const b of State.bullets) if (b.kind==='riff' && !shots.has(b.variant)) {
        assert(Street.drawBullet(b));
        shots.add(b.variant);
      }
    }
    assert(hurt, 'Attack at stop '+stop+' deals damage');
    assert.equal(jumps.size,opponents.length,'Each enemy jumps after arrival at stop '+stop);
    for (const move of signatures[stop]) assert(moves.has(move),'Missing '+move+' at stop '+stop);
    assert.equal(arrivals.size,opponents.length);
    assert.equal(new Set(arrivals.values()).size,opponents.length,'Staggered entrance at stop '+stop);
    assert.equal(Street.status().remaining,stop===5 ? 1 : Street.status().total);
    if(stop===3) {
      assert(opponents.every(e=>!e.playing));
      assert(shots.size,'Rockers launch riffs');
    }
    if(stop===4) {
      assert(State.score<1000);
      assert.equal(State.score+opponents.reduce((total,e)=>total+e.stolen,0),1000);
    }
    if(stop===5) {
      assert(opponents.every(e=>e.move===gotthardMoves[e.variant]));
    }
    for(const e of opponents)damageEnemy(e,100,State.player.x);
    step(4);
    assert(!Street.status().active);
    assert(Street.status().cleared);
    assert.equal(State.level.route.power,Math.min(3,stop-2));
    assert.equal(State.level.route.drops.length,1);
    assert(!State.bullets.some(b=>b.kind==='riff'));
  }
  console.log('PASS Staggered entrances, combat jumps, slams, five band attacks, theft and three Gotthard fighting styles');
  for (const diff of [1,0,2]) {
    for(const [i,hero] of mock.heroes.entries()){
      reset(i,diff);
      assert.equal(State.player.hero,hero);
      const n=mock.playStreet()+mock.playKlaus();
      console.log(hero,diff,'Time',n,'Kills',State.kills,'HP',State.player.hp,'Lives',State.lives,'Drinks',State.missionStats.drinks);
      assert.equal(State.lives,3-State.missionStats.deaths);
      assert(State.lives>0);
    }
  }
  console.log('PASS All four friends beat Klaus and reach Schlieren with five bottles on all three difficulties');
})();
