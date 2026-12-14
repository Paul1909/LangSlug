// Isolate the roof AI from the route clock. The main route suite exercises
// actual falls. Here both roofs stay still so contact distances are exact.
(() => {
  const {deckAt,shove}=Train;
  const left={left:8,right:173}, right={left:212,right:377};
  const hits=[];
  const dt=1/60;
  const make=(variant,dir=1,gap=55,hero=0)=>{
    window.dispatchEvent({type:'blur'});
    State.difficultyIndex=1;
    State.heroIndex=hero;
    Venues.start(0);
    State.level.spawns=[];
    Bus.skip();
    const p=State.player, x=dir===1?34:146;
    Object.assign(p,{x:x+gap*dir-p.w/2,y:GROUND_BASE-p.h,invuln:0,facing:-dir,onGround:true});
    const e=Inspectors.spawn(x-9,dir,variant);
    assert.equal(e.kind,'inspector');
    assert.equal(e.type,'enemy');
    assert.equal(e.y+e.h,GROUND_BASE);
    assert(e.hp>=12 && e.hp<=19);
    hits.length=0;
    return {p,e};
  };
  const step=(e,n=1)=>{
    for(let i=0;i<n;i++){
      Inspectors.update(e,State.player,dt);
      Inspectors.draw(e);
    }
  };
  const ready=e=>{
    step(e);
    assert(e.windup>.35,'Every attack starts with a readable warning');
    assert.equal(hits.length,0);
    for(let i=0;i<60 && e.action==='windup';i++)step(e);
    assert.notEqual(e.action,'windup','Attack follows the windup');
    assert.equal(hits.length,0);
  };
  try {
    Train.deckAt=x=>x>=left.left && x<=left.right ? left :
      x>=right.left && x<=right.right ? right : null;
    Train.shove=(dir,force)=>{hits.push({dir,force});return true;};
    for(const dir of [-1,1]) for(const variant of [0,1,2]) {
      const {e}=make(variant,dir);
      ready(e);
      step(e,31);
      assert.equal(hits.length,1,'A pass may hit only once');
      assert.equal(hits[0].dir,dir);
      assert(hits[0].force>=45 && hits[0].force<=85);
      const {e:miss,p}=make(variant,dir);
      ready(miss);
      if(variant===2) setPlayerCrouch(p,true);
      else {p.onGround=false;p.y-=40;}
      step(miss,31);
      assert.equal(hits.length,0);
      assert.equal(State.missionStats.perfects,1,'A real evasion opens one counter window');
      const {e:evaded,p:quick}=make(variant,dir);
      ready(evaded);
      quick.x=dir===1?9:154;
      step(evaded,31);
      assert(!hits.length,'Stepping behind an attack avoids it');
      assert.equal(State.missionStats.perfects,0);
      const {e:cross,p:far}=make(variant,dir);
      const next=dir===1?right:left;
      far.x=dir===1?304:77;
      if(dir===-1) {cross.x=313;cross.deck=right;}
      step(cross,138);
      assert.equal(cross.deck,next,'Inspector follows across a roof gap');
      assert(cross.x>=next.left && cross.x+cross.w<=next.right);
    }
    {
      const {e}=make(0);
      const partner=Inspectors.spawn(137,-1,2);
      step(e);
      step(partner);
      assert.equal(e.action,'windup');
      assert.equal(partner.action,'pursue','A jump and duck warning cannot overlap');
      Night.launch(e,-1,310);
      for(let i=0;i<20;i++) {
        Night.push(e,dt);
        step(e);
        step(partner);
      }
      assert(e.x>=left.left,'Counter cannot strand an inspector in a gap');
      assert.equal(e.action,'recover','Counter cancels a windup');
      assert.equal(partner.action,'windup','The other inspector can now attack');
    }
    for(let hero=0;hero<4;hero++){
      const {e,p}=make(hero%3,-1,63,hero);
      Moves.fire(p);
      for(let i=0;i<26;i++)Moves.update(dt);
      assert(e.hp<e.maxHp,'Regular attack hits inspector');
      const hp=e.hp;
      Moves.special(p);
      for(let i=0;i<120;i++)Moves.update(dt);
      assert(e.hp<hp,'Special hits inspector');
      const {e:near,p:brawler}=make(hero%3,1,18,hero);
      Moves.fire(brawler);
      assert(near.hp<near.maxHp,'Melee hits inspector');
      damageEnemy(near,100,brawler.x);
      assert(!near.alive);
      Inspectors.draw(near);
    }
    console.log('PASS Inspector shoves, warnings, perfect dodges, gap vaults, firing, specials and melee');
  } finally {
    Train.deckAt=deckAt;
    Train.shove=shove;
    Crew.open();
  }
})();
