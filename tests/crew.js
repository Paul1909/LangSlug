(() => {
  window.dispatchEvent({type:'blur'});
  const press = key => { mock.key(key); mock.frames(); mock.key(key,false); mock.frames(); };
  const click = (x,y) => {
    canvas.dispatchEvent({type:'pointerdown',clientX:x*canvas.width/W,clientY:y*canvas.height/H});
    mock.frames(2);
  };
  const last = () => mock.tracks[mock.tracks.length-1];
  const clipCount = () => mock.tracks.filter(a=>a.src.includes('/voices/')).length;
  function playing(id,event,folder) {
    if (folder===undefined) folder=(id==='bibi' || (id==='lucky' && event==='special')) ? 'play/' : 'announcer/';
    const clip=last();
    assert.equal(clip.src.split(/[?#]/)[0],'assets/audio/voices/'+folder+id+'-'+event+'.wav');
    if (folder) assert.equal(clip.playbackRate,1,'Recorded voices keep their natural pitch and timing');
    assert(Math.abs(clip.fileSeconds-Tunes.duration(id,event))<.0011,'Fallback timing follows the actual WAV');
    assert(!clip.paused && clip.volume>0);
    return clip;
  }
  assert.equal(Tunes.gameBank(),'announcer');
  const calls = [
    ['1','lucky','Tortello, tortello!',null],
    ['2','uli','Cento Percento','Dio Kan'],
    ['3','marco','A Bombazza','Grande Drago'],
    ['4','bibi','Miao Miao','Ottini']
  ];

  const displayNames={lucky:'LUCKY',uli:'ULI',marco:'GRANDE DRAGO',bibi:'BIBINI'};
  function checkSelection(index) {
    const id=mock.heroes[index], name=displayNames[id];
    assert.equal(Crew.current().id,id);
    assert.equal(Crew.current().name,name);
    const status=document.getElementById('selection-status').textContent;
    assert.equal(status.split('.')[0],name,'Live status announces the displayed name');
    assert(status.includes(Moves.upgradeName(id,0)),'Selection announces the actual base move');
  }
  Crew.open();
  // Lucky and Uli have their own portraits. The others share a sheet.
  // The selected portrait must be the largest, even when every face is visible.
  function checkPortrait(index) {
    assert.equal(State.mode,'SELECT');
    checkSelection(index);
    const portraits=[];
    mock.onDraw=(img,...args)=>{
      const src=img.src?.split(/[?#]/)[0];
      const lucky=src==='assets/lucky-portrait.png';
      const uli=src==='assets/uli-portrait.png';
      if(!lucky && !uli && src!=='assets/portraits.png') return;
      const [x,y,w,h,dx,dy,dw,dh]=args.length===4 ? [0,0,img.width,img.height,...args] : args;
      assert(x>=0 && y>=0 && w>0 && h>0 && x+w<=img.width && y+h<=img.height);
      const col=Number(x+w/2>=img.width/2), row=Number(y+h/2>=img.height/2);
      const face=lucky ? 0 : uli ? 1 : row*2+col;
      assert(lucky || uli || face>=2,'Lucky and Uli use their standalone portraits');
      portraits.push({face,area:dw*dh,cx:dx+dw/2,cy:dy+dh/2});
    };
    mock.frames();
    mock.onDraw=null;
    assert.equal(new Set(portraits.map(p=>p.face)).size,4,'All four faces are displayed');
    portraits.sort((a,b)=>b.area-a.area);
    assert.equal(portraits[0].face,index,'The featured face matches the selected hero');
    assert(portraits[0].area>portraits[1].area,'The selected face is enlarged');
    for(const {face,cx,cy} of portraits.slice(1)){
      const tile=Number(cx>=285)+2*Number(cy>=94);
      assert.equal(face,tile,'Thumbnail matches its grid position');
    }
  }
  for(const i of mock.heroes.keys()) {
    press(String(i+1));checkPortrait(i);
    press('5');checkPortrait(i);
  }
  press('arrowright');checkPortrait(0);
  press('arrowleft');checkPortrait(3);
  press('arrowup');checkPortrait(1);
  press('arrowdown');checkPortrait(3);
  for(const i of mock.heroes.keys()){
    click(239+(i%2)*92,i<2?61:127);checkPortrait(i);
  }
  click(331,127);checkPortrait(3);
  click(135,209);assert.equal(State.mode,'CREW');
  for(const i of mock.heroes.keys()){
    click(48+i*96,90);checkSelection(i);
  }
  press('1');
  console.log('PASS Four portraits, display names, live status, number keys, wrapping, grid navigation and touch selection');
  const frames=new Set();
  mock.onDraw=(img,x,y,w,h)=>{
    if(!img.src || !(img.src==='assets/lucky.png' || (img.src==='assets/duo.png' && y<630)))return;
    assert(x>=0 && y>=0 && x+w<=img.width && y+h<=img.height);
    frames.add(x+','+y);
  };
  click(322,15); mock.frames(55);
  assert.equal(frames.size,4);
  press('c');
  assert.equal(frames.size,5,'Special has a separate pose');
  press('x');
  for(const [key,id,regular,special] of calls){
    press(key);assert.equal(Crew.current().id,id);
    assert.equal(Tunes.line(id,'attack'),regular);
    assert.equal(Tunes.line(id,'special'),special);
    assert(mock.texts.some(s=>s.includes(regular)) && mock.texts.some(s=>s.includes(special || 'Synth-Bass')));
    const beforeNote=mock.soundCount;
    click(90,182);
    const primary=playing(id,'attack');
    assert.equal(mock.soundCount,beforeNote,'Hear the regular take on its own');
    click(300,180);
    assert(primary.paused);
    const preview=playing(id,'special');
    assert.equal(mock.soundCount,beforeNote,'Hear the special take on its own');
    if (id==='lucky') {
      for (const version of ['n','b','o','r']) {
        press(version);
        playing('lucky','special');
        assert.equal(Tunes.line('lucky','special'),null);
      }
    }
    press('enter');assert.equal(State.mode,'BRIEF');assert(preview.paused);
    press('enter');assert.equal(State.mode,'PLAY');assert.equal(State.player.hero,id);
    const n=clipCount();
    mock.key('z');mock.frames(32);
    assert.equal(clipCount(),n+1);
    const regularClip=playing(id,'attack');
    press('c');
    assert(regularClip.paused);
    const specialClip=playing(id,'special');
    mock.frames(20);assert.equal(clipCount(),n+2);
    assert(!specialClip.paused,'Held attack must not interrupt the special');
    if(id==='lucky'){
      mock.key('arrowdown');mock.frames(3);mock.key('arrowdown',false);
      assert.equal(frames.size,6,'Crouch has a dedicated pose');
      mock.onDraw=null;
      mock.frames(85);
      assert.equal(clipCount(),n+3);
      playing(id,'attack');
    } else if(id==='marco'){
      // Protect the entire take even before media metadata arrives.
      mock.frames(Math.floor(specialClip.fileSeconds*60)-24);
      assert(!specialClip.paused,'A held attack must let Grande Drago finish');
      mock.frames(30);
      assert.equal(clipCount(),n+3);
      playing(id,'attack');
    }
    mock.key('z',false);
    press('escape');assert(specialClip.paused);press('r');press('v');
  }
  press('1');press('z');
  const tortello=playing('lucky','attack');
  press('5');assert.equal(Crew.current().id,'lucky');assert(!tortello.paused);
  press('4');assert(tortello.paused,'Changing friend cancels preview');
  assert.equal(Crew.current().id,'bibi');
  const n=clipCount();
  press('arrowright');assert.equal(Crew.current().id,'lucky');
  press('arrowleft');assert.equal(Crew.current().id,'bibi');
  press('m');press('z');press('c');assert.equal(clipCount(),n);
  press('m');press('escape');assert.equal(State.mode,'SELECT');
  console.log('PASS Five announcer clips, original Bibini calls, Synth Wave, voice priority, natural pitch and mute');

  Venues.start(5,true);
  press('s');assert.equal(State.mode,'CREW');
  press('2');press('c');
  let take=playing('uli','special');
  for (const [key,folder] of [['n','clean/'],['o','play/'],['n','clean/'],['b','']]) {
    press(key);
    assert(take.paused,'Switching versions stops the previous preview');
    take=playing('uli','special',folder);
  }
  press('enter');assert(take.paused);
  assert.equal(State.mode,'PLAY');assert.equal(Street.status().stop,5);
  press('z');playing('uli','attack','clean/'); // Synth is comparison only.
  press('escape');press('r');press('v');press('r');press('escape');
  console.log('PASS Compare voices and play Gotthard with the selected recording');

  State.heroIndex=0;
  hardResetCampaign();startMission(0);
  const beforeBass=mock.soundCount, beforeClips=clipCount();
  Moves.special(State.player);
  Tunes.play('lucky','specialHit',150,130);
  Moves.fire(State.player);
  playing('lucky','special');
  assert.equal(clipCount(),beforeClips+1);
  assert.equal(mock.soundCount,beforeBass,'No piano, hit jingle or regular notes over Synth Wave');

  for (const [i,key] of ['x','k',' ','touch'].entries()) {
    const jump=down=>key==='touch' ? (down ? virtualPress('x',9) : virtualRelease(9)) : mock.key(key,down);
    State.heroIndex=i;
    hardResetCampaign();startMission(0);
    State.level.spawns=[]; // Isolate the two jump arcs from street encounters.
    const p=State.player, floor=p.y;
    jump(true);mock.frames(12);
    if (key!=='touch') window.dispatchEvent({type:'keydown',key,repeat:true,preventDefault(){}});
    mock.frames(14);jump(false);
    assert(!Bus.hidden() && p.vy>0 && Math.abs(p.y-floor+50)<1,'Holding jump launches just once from Bus 31');
    const apex=p.y;
    jump(true);mock.frames();jump(false);
    assert(p.vy<-3 && p.y<apex,'Second tap reverses a fall for '+p.hero);
    assert(State.particles.some(pt=>pt.col===Crew.current().color));
    mock.frames(22);
    assert(p.y<apex-40 && p.vy>0);
    jump(true);mock.frames();jump(false);
    assert(p.vy>0,'No third boost');
    mock.frames(38);
    assert(p.onGround && p.y===floor);
    jump(true);mock.frames(18);jump(false);
    State.hitstop=0.025;
    jump(true);mock.frames();jump(false);mock.frames(2);
    assert(p.vy<-3,'Landing recharges the boost and hitstop preserves the press');
  }
  const p=State.player;
  for(let i=0;i<70 && !(p.vy>0 && p.y+p.h>GROUND_BASE-10);i++) mock.frames();
  assert(!p.onGround && p.vy>0);
  press('x');mock.frames(3);
  assert(p.vy<0 && p.y+p.h<GROUND_BASE,'A tap just before landing buffers the next ground jump');
  press('x');killPlayer();mock.frames(48);
  assert(State.player!==p && State.player.alive);
  press('x');mock.frames(20);press('x');
  assert(State.player.vy<-3,'Respawn restores both jumps');
  Crew.open();
  console.log('PASS Double jumps for every friend, keyboard and touch, held keys, landing buffer and respawn');
})();
