(() => {
  const dt=1/60;
  const props=page=>State.level.smash.props.filter(p=>p.page===page);
  const tick=(update,n=75)=>{ for(let i=0;i<n;i++) update(dt); };
  const tap=key=>{ mock.key(key); mock.frames(); mock.key(key,false); mock.frames(); };

  // Let shots fly through the postbox to a stationary target behind it.
  // A single projectile overlaps the box for several consecutive frames.
  function atBus(hero) {
    State.heroIndex=hero;
    Venues.start(0);
    Bus.skip();
    Street.spawn({type:'enemy',kind:'thug',x:180,y:GROUND_BASE-32});
    return props(0).find(p=>p.kind==='post');
  }
  for(const [i,hero] of mock.heroes.entries()) {
    const post=atBus(i), enemy=State.entities[0];
    assert.equal(State.player.hero,hero);
    Moves.fire(State.player);
    tick(Moves.update,40);
    assert.equal(post.hp,post.max-1,hero+' regular attack should hit a prop once');
    assert(enemy.hp<enemy.maxHp,hero+' should still hit the opponent');
    const intact=atBus(i);
    Moves.special(State.player);
    tick(Moves.update);
    assert(intact.hp<intact.max,hero+' special missed the postbox');
  }

  const post=atBus(0), distant=props(1)[0];
  const blast=p=>Smash.blast(p.x+p.w/2,p.y+p.h/2,32,100);
  blast(distant);
  assert.equal(distant.hp,distant.max,'No offscreen damage');
  blast(post);
  const score=State.score;
  assert(!post.hp && score>0);
  blast(post);
  assert.equal(State.score,score);
  assert.equal(State.missionStats.sceneryDestroyed,1);
  killPlayer(); respawnOrGameOver();
  assert(!props(0).find(p=>p.kind==='post').hp,'A lost life must not restore bonus objects');
  props(0).forEach(blast);
  tick(Smash.update);
  assert.equal(Smash.progress(0),1,'Breaking both props wrecks the bus');

  // Passing the former collapse point is harmless. Even partial damage
  // persists until the player comes back to finish the job.
  Venues.start(0,false,true);
  State.player.x=W+250;
  tick(Smash.update);
  assert.equal(Smash.progress(1),0);
  assert(props(1).every(p=>p.hp===p.max));
  assert.equal(State.score,0);
  assert.equal(State.missionStats.sceneryDestroyed,0);
  const [stand,boxes]=props(1);
  blast(stand);
  Smash.strike({damage:1},boxes);
  tick(Smash.update);
  assert.equal(Smash.progress(1),0);
  assert.equal(boxes.hp,boxes.max-1);
  assert.equal(State.missionStats.sceneryDestroyed,1);
  blast(boxes);
  tick(Smash.update);
  assert.equal(Smash.progress(1),1);
  assert.equal(State.missionStats.sceneryDestroyed,2);

  for(const breakBoth of [false,true]) {
    Venues.start(1);
    if (breakBoth) props(2).forEach(blast);
    tick(Smash.update);
    assert.equal(Smash.progress(2),0,'The Olé refill remains visible until collected');
    State.player.x=2*W+250;
    Street.tick(dt);
    tick(Smash.update);
    assert(Street.status().refilled);
    assert.equal(Smash.progress(2),Number(breakBoth),'The refill alone does not break Olé');
  }

  const finishFight=()=>{
    const arena=State.level.route.active;
    for(const e of State.entities.filter(e=>e.arena===arena)) damageEnemy(e,1000,State.player.x);
    Street.tick(dt);
    assert(!State.level.route.active);
    tick(Smash.update);
  };
  Venues.start(2);
  props(4).forEach(blast);
  State.player.x=4*W+250;
  tick(Smash.update);
  assert.equal(Smash.progress(4),0,'Walking past the door cannot clear an active fight');
  finishFight();
  assert.equal(Smash.progress(4),1,'Both props were broken before the fight ended');
  Venues.start(5);
  blast(props(10)[0]);
  finishFight();
  assert.equal(Smash.progress(10),0,'Winning at Gotthard leaves the last object standing');
  assert.equal(props(10)[1].hp,props(10)[1].max);
  blast(props(10)[1]);
  tick(Smash.update);
  assert.equal(Smash.progress(10),1,'The player can still wreck Gotthard after the fight');
  Venues.start(4,false,true);
  finishFight();
  assert.equal(Smash.progress(9),0,'Destroying the patrol car does not destroy the street');
  assert(props(9).every(p=>p.hp===p.max));

  for(const breaks of [0,1,2]) {
    Venues.start(6);
    props(12).slice(0,breaks).forEach(blast);
    tick(Smash.update);
    assert.equal(Smash.progress(12),0,'Keep the floor visible during the fight');
    for(let phase=1;phase<=3;phase++) {
      State.boss.protected=false;
      Claus.damage(State.boss.maxHp);
    }
    assert(!State.boss.alive);
    tick(Smash.update);
    assert.equal(Smash.progress(12),Number(breaks===2),'Klaus victory alone cannot wreck the club');
    assert.equal(State.missionStats.sceneryDestroyed,breaks);
    assert.equal(props(12).filter(p=>p.hp===0).length,breaks);
    assert.equal(Smash.progress(Smash.doorway),0);
  }

  Venues.start(2,true);
  assert.equal(Smash.previewing(),location.searchParams.get('ruins')==='1');
  if(Smash.previewing()) tap('v');
  assert.equal(Smash.progress(4),0);
  tap('v'); tap('arrowright');
  assert.equal(Smash.progress(5),1,'Comparison view follows the tour');
  assert(State.level.smash.props.every(p=>p.hp===p.max),'Preview must not deal damage');
  tap('enter');
  assert.equal(State.mode,'PLAY');
  assert(!Smash.previewing());
  for(let i=0;i<13;i++) {
    assert.equal(Smash.progress(i),0);
    assert(props(i).length && props(i).every(p=>p.hp===p.max),'Fresh scene '+i);
  }
  console.log('PASS Four movesets, prop bonuses, optional scene destruction, respawn, preview and reset');
})();
