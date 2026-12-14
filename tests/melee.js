(() => {
  const {press,release,step}=window.RUSTED_CANNON;
  const calls=()=>mock.tracks.filter(t=>t.src.includes('/voices/')).length;
  function start(hero=0,dir=1,power=0) {
    window.dispatchEvent({type:'blur'});
    State.heroIndex=hero;
    Venues.start(0);
    Bus.skip();
    State.level.spawns=[];
    State.level.route.power=power;
    return Object.assign(State.player,{x:174,facing:dir});
  }
  // Place the near edge a known distance from the player's centre.
  function opponent(distance,extra={}) {
    const p=State.player;
    const x=p.x+p.w/2+p.facing*distance-(p.facing<0?18:0);
    Street.spawn({type:'enemy',kind:'thug',variant:0,x,y:GROUND_BASE-32});
    const e=State.entities[State.entities.length-1];
    return Object.assign(e,{hp:100,maxHp:100,onGround:true,recovery:10},extra);
  }
  const near=(actual,expected)=>assert(Math.abs(actual-expected)<1e-6,actual+' expected '+expected);

  // Capture the actual rasterized frame to catch swapped skins and stale
  // attacks, including cached frames on the second facing direction.
  const seen=new Set();
  function checkPose(paint,sheet) {
    let source;
    mock.onDraw=image=>{if(image.sourceCrop)source=image.sourceCrop;};
    try { paint(); } finally { mock.onDraw=null; }
    assert(source,'Expected a combat pose');
    const [img,x,y,w,h]=source;
    assert.equal(img.src,'assets/'+sheet+'.png');
    assert(x>=0 && y>=0 && x+w<=img.width && y+h<=img.height);
    seen.add([sheet,x,y].join('/'));
  }
  for (let variant=0;variant<3;variant++) {
    const actor={kind:'rapper',variant,alive:true,x:25,y:GROUND_BASE-32,w:18,h:32,facing:-1};
    for (const move of [{},{windup:.3},{punch:.1}]) {
      checkPose(()=>Cast.draw({...actor,...move}),'gotthard');
    }
  }
  assert.equal(seen.size,9,'Each MC has a distinct guard, windup and strike');

  // Hold the regular control. Both strikes must land exactly once, in order.
  for (const hero of mock.heroes.keys()) for (const dir of [-1,1]) {
    const p=start(hero,dir);
    const pose=()=>checkPose(()=>Crew.drawPlayer(p),hero<2?'duo':'melee');
    const target=opponent(12), before=calls();
    assert.equal(Moves.closePose(p)?.frame,0,'Hands up in reach');
    pose();
    const key=dir===1?'z':'j';
    press(key); step();
    near(target.hp,98.5);
    assert.equal(Moves.closePose(p)?.frame,1);
    pose();
    assert.equal(Moves.closePose(p).dir,dir);
    step(10);
    near(target.hp,98.5);
    step(5); release(key);
    near(target.hp,96.25);
    assert.equal(Moves.closePose(p)?.frame,2);
    pose();
    step(10);
    near(target.hp,96.25);
    assert.equal(calls(),before,'No ranged call during a combo');
    press('c'); step(); release('c');
    assert.equal(p.grenadeCd,6,'Close combat leaves the special available');
    assert.equal(Moves.closePose(p),null,'The special takes over the pose');
    assert.equal(calls(),before+1);
  }

  assert.equal(seen.size,21,'The four playable characters use all 12 close-combat poses');

  // Put a farther opponent first in the entity list. A second hit on either
  // target would also catch a projectile accidentally emitted with a punch.
  for(const [power,scale] of [1,1.25,1.65,2.1].entries()) {
    const p=start(0,1,power);
    const far=opponent(21), target=opponent(10);
    Moves.fire(p);
    for(let i=0;i<45;i++) Moves.update(1/60);
    near(target.hp,100-1.5*scale);
    assert.equal(far.hp,100);
  }

  // Only opponents in the lane should switch the player out of ranged mode.
  for(const extra of [
    {type:'ambient',kind:'rat'}, {kind:'policeCar'}, {kind:'truck'}, {kind:'bodyguard',carried:true},
    {type:'entrant',entering:true}, {alive:false}, {y:GROUND_BASE-90}
  ]) {
    const p=start(), e=opponent(10,extra);
    assert.equal(Moves.closePose(p),null,e.kind+' should not trigger a guard');
    Moves.fire(p);
    assert.equal(e.hp,100);
  }
  {
    const p=start(), target=opponent(21);
    assert.equal(Moves.closePose(p)?.frame,0);
    p.facing=-1;
    assert.equal(Moves.closePose(p),null,'No attack behind the player');
    p.facing=1;
    target.x+=1;
    assert.equal(Moves.closePose(p),null,'Out of reach');
    Moves.fire(p);
    assert.equal(target.hp,100);
    step(8);
    near(target.hp,99);
  }
  {
    const p=start(), target=opponent(13);
    Moves.fire(p);
    step(40);
    Moves.fire(p);
    near(target.hp,97); // Pausing longer than the combo window starts a new jab.
    State.entities=[];
    Moves.reset();
    assert.equal(Moves.closePose(p),null);
  }
  {
    Venues.start(6);
    const p=State.player,b=State.boss;
    p.x=b.x-p.w-6;
    b.intro=0;
    assert.equal(Moves.closePose(p),null,'Shielded Klaus does not trigger melee');
    b.protected=false;
    const hp=b.hp;
    Moves.fire(p);
    assert(b.hp<hp,'Exposed Klaus can be hit from the camera limit');
  }
  console.log('PASS Close guard, four jab/kick combos in both directions, upgrades, targets, reach, reset and Klaus');
})();
