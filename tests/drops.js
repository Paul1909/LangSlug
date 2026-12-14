(() => {
  const {step,press,release}=window.RUSTED_CANNON;
  const stops=[2,3,4,Roadblock.stop,5];
  function start(index, hero=0) {
    window.dispatchEvent({type:'blur'});
    State.heroIndex=hero;
    State.difficultyIndex=1;
    Venues.start(Math.floor(stops[index]),false,stops[index]===Roadblock.stop);
    assert.equal(Drops.level(),index,'Direct venue begins with preceding rewards');
    const r=State.level.route;
    assert.equal(r.active,stops[index]);
    assert.equal(r.drops.length,0);
    return r;
  }
  function clear(index) {
    const r=State.level.route;
    const group=State.entities.filter(e=>e.arena===stops[index]);
    const final=group.pop();
    for(const e of group) damageEnemy(e,1000,State.player.x);
    step(2);
    assert.equal(r.drops.length,0,'Every target must be down, including the car');
    damageEnemy(final,1000,State.player.x);
    step(6);
    assert(!r.active);
    assert.equal(r.drops.length,1,'One chip per cleared encounter');
    assert.equal(Drops.level(),index,'The animation itself gives no power');
    Drops.draw();
  }
  for(const i of stops.keys()) {
    const r=start(i);
    clear(i);
    step(72);
    const chip=r.drops[0];
    assert(chip && chip.age>1 && chip.x===chip.landing,'Chip waits for the player');
    Drops.draw();
    assert.equal(Drops.level(),i);
    if(i===0) {
      killPlayer(); respawnOrGameOver();
      assert.equal(r.drops[0],chip,'A missed item survives respawn');
    }
    const p=State.player;
    p.grenadeCd=4;
    press('d');press('x');step();release('x');step(13);
    press('x');step();release('x');
    for(let n=0;n<36 && r.drops.length;n++) step();
    release('d');
    assert(!p.onGround,'The pickup also reaches a jumping player');
    assert.equal(Drops.level(),i+1);
    assert.equal(r.power,Math.min(i+1,3));
    assert.equal(r.bonus,Math.max(0,i-2));
    assert(p.grenadeCd>3 && p.grenadeCd<4,'No free special recharge');
    assert.equal(r.drops.length,0);
    step(34);
    killPlayer(); respawnOrGameOver();
    step(4);
    assert.equal(Drops.level(),i+1,'A lost life keeps upgrades');
    assert.equal(r.drops.length,0,'Cleared fights never repeat a drop');
  }
  // Confirm that both post-tier upgrades affect actual hits for each hero,
  // and that only the regular move benefits from them.
  function damage(hero,bonus,attack) {
    State.heroIndex=hero;
    Venues.start(0); Bus.skip();
    const p=State.player;
    Object.assign(State.level.route,{power:3,bonus});
    const distance=attack==='melee' ? 16 : 65;
    Street.spawn({type:'enemy',kind:'thug',x:p.x+distance,y:GROUND_BASE-32});
    const e=State.entities[0];
    e.hp=e.maxHp=100;
    if(attack==='special') Moves.special(p);
    else Moves.fire(p);
    for(let i=0;i<(attack==='special'?300:90);i++) Moves.update(1/60);
    return 100-e.hp;
  }
  for(const [i,id] of mock.heroes.entries()) {
    for(const attack of ['ranged','melee','special']) {
      const [third,fourth,fifth]=[0,1,2].map(bonus=>damage(i,bonus,attack));
      assert(third>0);
      if(attack==='special') assert(third===fourth && fourth===fifth,id+' special remains independent');
      else assert(third<fourth && fourth<fifth,id+' '+attack+' damage should grow on both chips');
    }
  }

  // Even the fastest player exiting Lambada at the extreme right must
  // collect the chip before entering the Viadukt.
  const r=start(2,3);
  Night.bonus('speed');
  State.player.x=State.camX+W-State.player.w-5;
  clear(2);
  press('d');
  for(let n=0;n<60 && !r.active;n++) step();
  release('d');
  assert.equal(r.active,Roadblock.stop);
  assert.equal(Drops.level(),3);
  Venues.start(6);
  assert.equal(Drops.level(),5);
  Night.retry();
  assert.equal(Drops.level(),0);
  assert.equal(State.level.route.drops.length,0);
  Crew.open();State.heroIndex=0;
  console.log('PASS Five physical attack chips, magnet, bonus tiers, respawn, special cooldown and reset');
})();
