// Integration checks for the second leg of Saturday Night.
(() => {
  const {step,press,release}=window.RUSTED_CANNON;
  function hb(hero=3) {
    window.dispatchEvent({type:'blur'});
    State.difficultyIndex=1;
    State.heroIndex=hero;
    Train.start(true);
    assert(Night.practice());
    assert.equal(Drops.level(),5);
    assert.equal(Train.status().phase,'platform');
    assert(!State.boss);
    assert(!Bus.hidden());
  }
  function jumpOn() {
    press('d');press('x');step();release('x');step(48);release('d');
    assert.equal(Train.status().coach,1);
    assert(State.player.onGround);
  }
  for(let i=0;i<4;i++) {hb(i);jumpOn();}
  const p=State.player;
  const target=Inspectors.spawn(p.x+12,-1,0);
  const before=target.hp;
  Moves.special(p);
  for(let i=0;i<15;i++) Moves.update(1/60);
  assert.equal(target.hp,before-1.25,'Ottini has a stronger bite');
  assert(p.grenadeCd>=5.99);
  // Let the first inspector connect without input. The live AI must be
  // able to knock someone off and allow a recovery on the same carriage.
  hb(1);jumpOn();
  for(let i=0;i<280 && !Train.status().falls;i++) step();
  assert(Train.status().shoves>0 && Train.status().falls>0);
  step(32);
  assert.equal(Train.status().coach,1);
  assert(State.player.onGround);
  hb(1);
  // Walking to a platform edge waits for jump input.
  press('d');step(54);release('d');
  assert.equal(Train.status().falls,0);
  assert.equal(State.player.x+8,132);
  jumpOn();
  const u=State.player, hp=u.hp;
  u.x=172;u.invuln=0;
  assert(Train.shove(-1,77));
  step(65);
  assert.equal(Train.status().falls,1);
  assert.equal(u.hp,hp-1,'No double damage from the shove and fall');
  assert(u.onGround && Train.deckAt(u.x+8).left===168);
  assert.equal(Drops.level(),5);
  u.invuln=0;u.hp=1;damagePlayer(1);step(150);
  assert.equal(State.player.hero,'uli');
  assert(State.player.alive && State.player!==u);
  assert.equal(Train.status().coach,1);
  assert.equal(Drops.level(),5);
  const travel=Train.status().progress;
  press('escape');step();release('escape');step(40);
  assert.equal(State.mode,'PAUSE');
  assert.equal(Train.status().progress,travel);
  press('r');step();release('r');
  assert.equal(State.mode,'SELECT');
  hb(0);jumpOn();
  const l=State.player;
  l.x=185; l.invuln=0;
  Train.shove(-1,70);
  step(7);press('x');press('d');step(52);
  release('x');release('d');
  assert.equal(Train.status().falls,0,'Air jump recovers from a shove');
  assert(l.onGround && l.x>185);
  hb();
  assert(mock.rideTrain(true)<2050,'The train should not leave a long empty wait at the end');
  assert.equal(Train.status().signals,2);
  assert.equal(Train.status().progress,1);
  assert.equal(Train.status().cleared,3);
  assert.equal(State.missionStats.falls,0);
  assert.equal(Train.status().phase,'home');
  hardResetCampaign();startMission(0);
  assert(!Train.active() && Drops.level()===0 && Bus.hidden());
  console.log('PASS Boarding, Ottini, shove, air recovery, fall, respawn, pause, all carriages, Schlieren and fresh run');
})();
