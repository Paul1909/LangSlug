// Exercise the wardrobe after campaign tests, which can already have
// unlocked one or more pieces. The harness supplies ephemeral storage.
(()=>{
  window.dispatchEvent({type:'blur'});
  const read=()=>JSON.parse(localStorage.getItem('langstrasse.wardrobe.1')||'{}');
  Crew.open();
  const tap=key=>{
    mock.key(key);Crew.input();mock.key(key,false);clearJust();
  };
  for(const [index,id] of mock.heroes.entries()){
    State.heroIndex=index;
    const before=read();
    const n=before.worn?.[id]||0;
    tap('e');
    Crew.drawSelect();
    const next=(n+1)%4;
    const open=next===0 || (before.unlocked?.[id] & (1<<next));
    assert.equal(read().worn?.[id]||0,open ? next : n,'Locked preview keeps equipped outfit');
    Crew.pointer(15,137);
    assert.equal(read().worn?.[id]||0,n);
  }
  State.kills=40;State.missionResult={rank:'S'};
  const stats={maxCombo:5,sceneryDestroyed:10,drinks:5,rages:2,kebabs:3,melee:5,killsStart:0,
    deaths:0,perfects:2};
  const names=Wardrobe.award(stats,mock.heroes);
  assert.equal(new Set(names).size,names.length);
  assert.equal(Wardrobe.award(stats,mock.heroes).length,0,'Outfit awards never repeat');
  for(const [index,id] of mock.heroes.entries()){
    State.heroIndex=index;
    const hero=Crew.current();
    assert.equal(read().unlocked[id],14);
    Wardrobe.cycle(hero,4-(read().worn[id]||0));
    for(let n=1;n<=3;n++){
      tap('e');Crew.drawSelect();
      assert.equal(read().worn[id],n);
      const before=mock.drawCount;
      for(const dir of [-1,1])for(const crouch of [false,true]){
        const p={alive:true,crouch,onGround:true,vx:dir,animT:.35};
        for(let frame=0;frame<Math.min(hero.frames.length,5);frame++)
          Wardrobe.draw(p,hero,90,100,hero.height,dir,{frame});
        for(let frame=0;frame<3;frame++)
          Wardrobe.draw(p,hero,90,100,hero.height,dir,{close:{frame}});
      }
      assert(mock.drawCount>before,'Expected dyed sprite layers');
    }
    tap('e');assert.equal(read().worn[id],0);
    tap('q');assert.equal(read().worn[id],3);
    Crew.pointer(148,137);assert.equal(read().worn[id],0);
  }
  Crew.open();
  console.log('PASS Wardrobe unlocks, persistence, touch, keyboard and all twelve combat outfits');
})();
