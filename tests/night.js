// Drive Z/C, pause, the power-up clock and physical contact using live entities.
(() => {
  const {press,release,step}=window.RUSTED_CANNON;
  const reset=(hero=0)=>{
    window.dispatchEvent({type:'blur'});
    State.difficultyIndex=1;
    State.heroIndex=hero;
    Venues.start(0);
    Bus.skip();
    State.level.spawns=[];
    return Object.assign(State.player,{x:174,facing:1,invuln:0});
  };
  function thug(x) {
    Street.spawn({type:'enemy',kind:'thug',variant:0,x,y:GROUND_BASE-32});
    return Object.assign(State.entities[State.entities.length-1],{hp:100,maxHp:100,onGround:true,recovery:20});
  }
  let p=reset();
  const opponent=thug(p.x+p.w/2+12);
  const neighbour=thug(opponent.x+26);
  assert(Night.dodge(opponent,p));
  assert(!Night.dodge(opponent,p),'One dodge per attack');
  assert.equal(Night.status().meter,20);
  assert(Night.scale()<1);
  press('z'); step(); release('z');
  assert.equal(opponent.hp,95.5,'Counter triples punch damage');
  assert.equal(State.missionStats.counters,1);
  assert.equal(Night.status().counter,0);
  step(19);
  assert.equal(neighbour.hp,98,'A launched opponent hits a neighbour exactly once');
  assert.equal(State.missionStats.chains,1);
  assert.equal(Night.scale(),1);
  damagePlayer();
  assert.equal(Night.status().meter,15,'Taking a hit only costs five points');
  damagePlayer();
  assert.equal(Night.status().meter,15,'Invulnerable hits do not drain charge');
  assert(!Night.dodge(opponent,p),'Respawn or damage immunity cannot earn a dodge');
  for(const close of [false,true]) {
    p=reset();
    const amount=close ? 20 : 10;
    for(let i=1;i<=100/amount;i++) {
      const en=thug(p.x+(close ? 14 : 92));
      if(close) Night.melee(p,en,false);
      damageEnemy(en,en.hp,p.x);
      assert.equal(Night.status().meter,i*amount%100);
      assert.equal(Night.active(),i*amount===100);
    }
    assert.equal(State.missionStats.rages,1);
  }
  p=reset();
  Night.gain(99);
  assert(!Night.active());
  Night.gain(1);
  assert.equal(Night.status().rage,8);
  Night.gain(100);
  assert.equal(State.missionStats.rages,1);
  const prev=State.score;
  addScore(70);
  assert.equal(State.score,prev+350);
  press('c'); step(); release('c');
  assert(Math.abs(p.grenadeCd-6)<.02);
  step(119);
  press('escape');step();release('escape');
  assert.equal(State.mode,'PAUSE');
  const paused=Night.status();
  step(200);
  assert.deepEqual(Night.status(),paused);
  press('escape');step();release('escape');
  assert.equal(State.mode,'PLAY');
  step(359);
  assert(Night.active());
  assert(p.grenadeCd<=0);
  step(2);
  assert(!Night.active());
  assert.equal(Night.status().meter,0);
  const normal=State.score;
  addScore(70);
  assert.equal(State.score,normal+70);
  for(let i=0;i<4;i++){
    p=reset(i); p.x=40;
    const box=State.level.smash.props.find(prop=>prop.kind==='post');
    press('z');step(100);release('z');
    assert.equal(box.hp,box.max-1,p.hero+' holding fire should preserve unmarked scenery');
    press('arrowdown');press('z');step(105);release('z');release('arrowdown');
    assert.equal(box.hp,0,p.hero+' crouch + fire must wreck the postbox');
    assert.equal(Smash.progress(0),0);
  }
  assert.equal(Night.speed(p),1.12);
  Night.gain(80);
  Night.bonus('speed');
  Night.retry();
  assert.equal(Night.status().meter,0);
  assert.equal(Night.status().buff,'');
  assert.equal(State.missionStats.chains,0);
  assert.equal(Night.practice(),false);
  openOptions('PAUSE');
  const extra=SoundStage.extras();
  State.optionsIndex=7;
  confirmOption();
  assert.equal(SoundStage.extras(),!extra);
  adjustOption(1);
  assert.equal(SoundStage.extras(),extra);
  State.optionsIndex=0;
  adjustOption(1);
  assert(State.missionStats.changedDifficulty);
  closeOptions();
  State.difficultyIndex=1;
  hardResetCampaign(); State.mode='TITLE';
  console.log('Night: counter, collision chain, clock, pause, specials, scenery and retry passed');
})();
