// Exercise the result and local board using tests/run.js's private mock storage.
(() => {
  const store='langstrasse.records.v1',saved=localStorage.getItem(store);
  const data=()=>JSON.parse(localStorage.getItem(store)).rows;
  const tap=k=>{ just[k]=true; Receipt.input(); clearJust(); };
  const end=(score,hero=0,level=1,continues=2,won=true,practice=false)=>{
    hardResetCampaign();
    State.heroIndex=hero; State.difficultyIndex=level;
    startMission(0);
    Night.setPractice(practice);
    State.continues=continues; State.mode=won?'CLEAR':'GAMEOVER';
    State.score=score; State.kills=42;
    State.player.hp=won?3:0;
    Object.assign(State.missionStats,{drinks:5,kebabs:3,maxCombo:7,fines:180,sceneryDestroyed:1});
    State.level.smash.props[0].hp=0;
    State.level.route.car={alive:false};
    if(won) State.missionResult=calculateMissionResult();
    Receipt.finish(won);
    State.runTime+=.6;
    Receipt.draw();
  };
  try {
    localStorage.removeItem(store);
    end(30500);
    assert.equal(data()[0].rank,'A');
    assert(Receipt.status().includes('CHF 28’680'));
    assert(Receipt.status().includes('For rank S, collect 5 bottles'));
    assert(Receipt.help().includes('T Share receipt'));
    Receipt.finish(true);
    assert.equal(data().length,1,'Only one record per run');
    tap('n');
    assert(Receipt.help().includes('Enter Save'));
    Receipt.draw(); tap('arrowup'); tap('enter');
    assert.equal(data()[0].tag,'ZOU');
    tap('h'); assert.equal(State.mode,'RECORDS');
    assert(Receipt.help().includes('↑ ↓ Difficulty'));
    Receipt.draw(); assert(Receipt.status().includes('ZOU Lucky 30500'));
    Receipt.pointer(186,44); assert(Receipt.status().includes('Lucky.'));
    tap('arrowdown'); assert(!Receipt.status().includes('30500'));
    tap('escape'); assert.equal(State.mode,'CLEAR');
    end(95000,1,1,1);
    assert.equal(data().length,1,'Continued scores are ineligible');
    end(99000,1,1,2,true,true);
    assert.equal(data().length,1,'Practice scores are ineligible');
    assert(Receipt.status().includes('Practice · unranked'));
    end(24000,2,1,2,false); assert.equal(data().length,2);
    end(50000,2,2); assert.equal(data()[0].level,2);
    for(let i=0;i<7;i++) end(i*500);
    assert.equal(data().length,8,'Six scores per character and difficulty');
    const copy=navigator.clipboard;
    try {
      let shared='';
      navigator.clipboard={writeText:s=>{shared=s;}};
      Receipt.pointer(166,206);
      assert(shared.includes('Rank A') && shared.includes('Fines CHF 180'));
    } finally { navigator.clipboard=copy; }
    Receipt.pointer(37,210); assert.equal(State.mode,'SELECT');
    Receipt.best(); Receipt.pointer(36,13); Receipt.draw();
    assert.equal(State.mode,'RECORDS'); Receipt.pointer(20,206);
    assert.equal(State.mode,'SELECT');
    end(16000,3);tap('r');
    assert.equal(State.mode,'PLAY');assert.equal(State.player.hero,'bibi');assert.equal(State.score,0);
    console.log('PASS End receipt, local initials, sharing fallback, rank, records, continued runs and retry');
  } finally {
    if(saved==null) localStorage.removeItem(store);
    else localStorage.setItem(store,saved);
    hardResetCampaign(); State.mode='TITLE';State.heroIndex=0;State.difficultyIndex=1;
  }
})();
