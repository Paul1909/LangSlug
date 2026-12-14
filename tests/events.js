// Exercise the real game step and input path. Isolate the crossing from the
// normal crowd and pickups, so every point and HP change is attributable.
(() => {
  const home=location.search, {press,release,step}=window.RUSTED_CANNON;
  const kinds=['cyclist','trolley','raid','stag','rat','kebab','tram','pensioner'];
  const reset=(preset='',atBus=false)=>{
    window.dispatchEvent({type:'blur'});
    location.search=preset ? '?events='+preset : '';
    State.heroIndex=0;
    State.difficultyIndex=1;
    Venues.start(0);
    Bus.skip();
    State.level.spawns=[];
    State.score=800;
    if(!atBus) {
      State.player.x=W-34;
      State.camX=State.player.x-120;
    }
    return State.player;
  };
  const random=Math.random;
  try {
    // Both plan lengths and all eight events, without a flaky probability test.
    reset();
    let seed=31;
    const lengths=new Set(), types=new Set();
    Math.random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
    for(let i=0;i<80;i++) {
      StreetEvents.reset();
      const {plan}=StreetEvents.status();
      assert.equal(plan[0].kind,'inspector');
      assert.equal(plan[0].section,-1);
      const slots=plan.slice(1);
      lengths.add(slots.length);
      assert.equal(new Set(slots.map(o=>o.kind)).size,slots.length);
      assert.equal(new Set(slots.map(o=>o.section)).size,slots.length);
      for (const s of slots) {
        assert([0,1,2,3,5].includes(s.section),'Never interrupt the roadblock');
        types.add(s.kind);
      }
    }
    Math.random=random;
    assert.deepEqual(lengths,new Set([2,3]));
    assert.deepEqual(types,new Set(kinds));

    for(const escape of [false,true]) {
      const p=reset('rat',true);
      if (escape) press('d');
      for(let n=0;n<230;n++) { step(); StreetEvents.draw(); }
      release('d');
      assert.equal(State.missionStats.fines,escape?0:90);
      assert.equal(State.score,escape?1000:710);
      assert.deepEqual(StreetEvents.status().won,escape?['inspector']:[]);
      p.x=40;
      step(200);
      assert.equal(State.missionStats.fines,escape?0:90,'No second ticket on backtracking');
      assert.equal(State.score,escape?1000:710);
    }

    const jumpAt={cyclist:103,rat:76,tram:98,stag:104};
    const duckAt={pensioner:93,trolley:108,kebab:142};
    for (const win of [false,true]) for (const kind of kinds) {
      const p=reset(kind);
      if (kind==='raid' && win) press('z');
      else press('d');
      for(let i=0;i<325;i++) {
        if(win && i===jumpAt[kind]) press('x');
        if(win && i===duckAt[kind]) press('s');
        step(); release('x'); StreetEvents.draw();
      }
      release('d');release('s');release('z');
      const status=StreetEvents.status();
      assert.deepEqual(status.seen,[kind]);
      assert.deepEqual(status.won,win?[kind]:[],kind+' response');
      assert.equal(State.missionStats.eventsSeen,1);
      assert.equal(State.missionStats.eventsWon||0,Number(win));
      assert.equal(status.active,null,kind+' must expire');
      assert.equal(State.level.route.active,0,'No camera lock');
      if(win) assert(State.score>800,kind+' bonus missing');
      if (['cyclist','tram'].includes(kind)) assert.equal(p.hp,win?7:6,'One impact per hazard');
      if (['rat','pensioner','trolley'].includes(kind) && !win) assert(State.score<800);
      if (kind==='raid' && win) assert.equal(State.kills,2);
      if (kind==='kebab') {
        assert.equal(p.maxHp,win?8:7);
        assert.equal(State.missionStats.kebabs,Number(win));
      }
      p.x=W-34;
      step(5);
      assert.equal(StreetEvents.status().active,null,'Backtracking cannot farm '+kind);
      assert.equal(State.missionStats.eventsSeen,1);
      if (kind==='kebab' && win) {
        killPlayer(); respawnOrGameOver();
        assert.equal(State.player.maxHp,8,'The kebab bonus lasts through a lost life');
      }
    }
    reset('tram');
    Night.setPractice(true);
    step(60);
    assert.deepEqual(StreetEvents.status().seen,[],'No events during rehearsal');
    console.log('PASS Random plans, single inspector fine, eight timed encounters, counterplay, no backtracking exploits and quiet rehearsal');
  } finally {
    Math.random=random;
    location.search=home;
    window.dispatchEvent({type:'blur'});
    Crew.open();
  }
})();
