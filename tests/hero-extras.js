// Isolate projectile motion so movement, dodges and camera motion do not
// change the targets between a regular attack and the Bordello variant.
(() => {
  const {press,release}=window.RUSTED_CANNON;
  function start(hero,dir=1) {
    window.dispatchEvent({type:'blur'});
    State.heroIndex=mock.heroes.indexOf(hero);
    Venues.start(0);
    Bus.skip();
    State.level.spawns=[];
    const p=State.player;
    p.x=dir===1 ? 76 : W-76-p.w;
    p.facing=dir;
    return p;
  }
  function target(p,distance) {
    const x=p.x+p.w/2+p.facing*distance-9;
    Street.spawn({type:'enemy',kind:'thug',variant:0,x,y:GROUND_BASE-32});
    const e=State.entities[State.entities.length-1];
    return Object.assign(e,{hp:100,maxHp:100,onGround:true,recovery:10});
  }
  function tick(frames) {
    for(let i=0;i<frames;i++) {
      Moves.update(1/60);
      if (i%10===0) Moves.draw();
    }
  }
  for(const dir of [-1,1]) {
    const lucky=start('lucky',dir);
    const listener=target(lucky,71);
    for(let beat=1;beat<=4;beat++) {
      lucky.shootCd=0;
      Moves.fire(lucky);
      tick(36);
      assert.equal(!!listener.shove,beat===4,'Lucky accents every fourth note');
    }
    assert.equal(Math.sign(listener.shove.v),dir,'Knockback follows the note');

    const uli=start('uli',dir);
    const first=target(uli,67), second=target(uli,-35);
    for(let throwNo=1;throwNo<=3;throwNo++) {
      uli.shootCd=0;
      Moves.fire(uli);
      tick(60);
      assert.equal(first.hp,100-throwNo,'Each throw should hit the first target once');
      assert.equal(second.hp<100,throwNo===3,'The gold bottle bounces back over Uli’s shoulder');
    }

    const drago=start('marco',dir), distant=target(drago,222);
    press('z'); Moves.fire(drago); tick(20); release('z'); tick(60);
    assert.equal(distant.hp,100,'A short tap does not launch a dragon');
    press('z'); tick(60);
    assert.equal(distant.hp,100,'Wait for release to use the charge');
    release('z'); tick(60);
    assert.equal(distant.hp,97,'A charged shot reaches past regular range');
    tick(60); assert.equal(distant.hp,97,'Only one charged shot per release');

    for(const hero of mock.heroes) {
      const p=start(hero,dir);
      const opponent=target(p,hero==='bibi'?222:90);
      Night.gain(100);
      assert(Night.active());
      Moves.fire(p);
      tick(hero==='bibi'?146:75);
      assert(opponent.hp<99,hero+' Bordello attack must add damage');
      if(hero==='bibi') assert(Math.abs(100-opponent.hp-12*.48)<1e-6,
        'All twelve puppies get a bite as they cross the stage');
      assert.equal(p.grenadeCd,0,'Bordello attacks never consume the special');
      Moves.special(p);
      assert.equal(p.grenadeCd,6);
      tick(30);
      Moves.reset();
      const hp=opponent.hp;
      tick(150);
      assert.equal(opponent.hp,hp,'A reset removes all lingering attacks');
    }
  }
  console.log('PASS Lucky knockback, Uli ricochets, Drago charge and four Bordello attacks in both directions');
})();
