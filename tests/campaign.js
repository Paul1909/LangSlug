(() => {
 const tap = key=>{mock.key(key);mock.frames();mock.key(key,false);mock.frames()};
 const click=(x,y)=>{canvas.dispatchEvent({type:'pointerdown',clientX:x*canvas.width/W,clientY:y*canvas.height/H});mock.frames(2)}
 const expectMusic = name => {
  const playing=mock.tracks.filter(a=>!a.paused && !a.src.includes('/voices/'));
  const paths=Array.from(playing,a=>a.src.split(/[?#]/)[0]);
  assert.deepEqual(paths,name ? ['assets/audio/'+name+'.wav'] : [],'Soundtrack in '+State.mode);
  return playing[0];
 };
 mock.frames(4);
 // Exercise direct links with CREW_URL='?select=1', '?crew=1', '?music=1'
 // or '?stop=roxy&hero=4'. Return to title before the menu checks.
 const stops=['bus','ole','gonzo','roxy','lambada','gotthard','klaus'];
 const stop=stops.indexOf(location.searchParams.get('stop'));
 const streetIndex=Number(location.searchParams.get('street'));
 const between=location.searchParams.has('street') && Number.isInteger(streetIndex) && streetIndex>=0 && streetIndex<6;
 const page=between ? streetIndex*2+1 : Math.max(0,stop)*2;
 const checkPage=n=>{
   const status=Street.status();
   assert.equal(status.stop,n===9 ? 4.5 : Math.floor(n/2));
   if (n===9) {
     assert(status.active && status.total===4 && status.remaining===4);
     assert(status.carMaxHp>0 && status.carHp===status.carMaxHp);
     assert.equal(State.entities.filter(e=>e.arena===4.5 && e.kind==='police').length,4);
     assert.equal(State.entities.filter(e=>e.arena===4.5 && e.kind==='policeCar').length,1);
   }
   assert.equal(State.level.route.power,clamp(Math.ceil(n/2)-2,0,3));
   if (State.mode==='TOUR') assert.equal(State.camX,n*W);
 };
 if (!location.search) {
   assert.equal(State.mode,'TITLE');
   tap('b');
 }
 if(!location.search || location.searchParams.get('tour')==='1'){
   if (location.searchParams.get('voices')==='1') {
     assert.equal(State.mode,'CREW');
     assert.equal(Tunes.bank(),'announcer');
     tap('escape');
   }
   assert.equal(State.mode,'TOUR');
   checkPage(page);
   tap('s');assert.equal(State.mode,'CREW');
   tap('escape');assert.equal(State.mode,'TOUR');checkPage(page);
   click(175,208);assert.equal(State.mode,'CREW');
   assert.equal(Tunes.bank(),'announcer');
   click(230,14);assert.equal(Tunes.bank(),'clean');
   click(289,14);assert.equal(Tunes.bank(),'synth');
   click(175,14);assert.equal(Tunes.bank(),'original');
   click(100,14);assert.equal(Tunes.bank(),'announcer');
   click(28,14);assert.equal(State.mode,'TOUR');checkPage(page);
   tap('arrowleft');
   checkPage((page+12)%13);
   tap('arrowright');
   checkPage(page);
   const scenes=new Set();
   for(let i=0;i<7;i++){
     tap(String(i+1));
     window.RUSTED_CANNON.step(80);
     assert.equal(State.mode,'TOUR');
     checkPage(i*2);
     const x=State.player.x, hp=State.player.hp;
     const actors=State.entities.filter(e=>e.arena===i).map(e=>[e.x,e.y,e.delay,e.hp]);
     const art=new Set();
     mock.onDraw=(img,sx,sy,w,h)=>{
       if(!/^assets\/(clubs|locales)(?:-wreck)?\.png/.test(img.src))return;
       assert.equal(img.src.includes('-wreck.png'),Smash.previewing(),'The tour draws the selected backdrop');
       assert(sx>=0 && sy>=0 && w>0 && h>0 && sx+w<=img.width && sy+h<=img.height);
       if(w>img.width/3) art.add(img.src+' '+Math.floor(sx*2/img.width)+' '+Math.floor(sy*2/img.height));
     };
     mock.frames(4);
     mock.onDraw=null;
     assert.equal(art.size,1,'One backdrop per stop');
     scenes.add([...art][0]);
     assert.equal(State.player.x,x);
     assert.equal(State.player.hp,hp);
     assert.deepEqual(State.entities.filter(e=>e.arena===i).map(e=>[e.x,e.y,e.delay,e.hp]),actors);
   }
   assert.equal(scenes.size,7,'Seven distinct venue backdrops');
   // Inspect the Viadukt between Lambada and Gotthard. The tour can
   // animate the lights without advancing the fight or taking damage.
   tap('5'); tap('arrowright'); checkPage(9);
   const roadblock=()=>State.entities.filter(e=>e.arena===4.5).map(e=>[e.x,e.y,e.hp]);
   const before=roadblock(), hp=State.player.hp;
   window.RUSTED_CANNON.step(140);
   mock.frames();
   checkPage(9);
   assert.deepEqual(roadblock(),before);
   assert.equal(State.player.hp,hp);
   assert.equal(State.bullets.length,0);
   tap('7');
   click(19,208);checkPage(11);
   window.RUSTED_CANNON.step(80);
   click(48,208);checkPage(12);
   window.RUSTED_CANNON.step(80);
   mock.frames();
   assert(Venues.outside() && Venues.viewX()>11*W,'Pan up to the Klaus facade');
   assert(!mock.texts.some(t=>t.includes('KLAUS  P1')),'No boss on the pavement');
   window.RUSTED_CANNON.step(96);
   mock.frames();
   assert(!Venues.outside() && Claus.active(),'Tour crosses the final threshold');
   tap('1'); tap('arrowright');
   checkPage(1);
   window.RUSTED_CANNON.step(25);
   assert(Venues.viewX()>0 && Venues.viewX()<W,'Manual tour pans through the seam');
   tap('1'); tap(' ');
   const pages=new Set([0]);
   for(let i=0;i<250 && pages.size<13;i++) {
     window.RUSTED_CANNON.step(20);
     pages.add(State.camX/W);
     checkPage(State.camX/W);
   }
   assert.deepEqual([...pages],Array.from({length:13},(_,i)=>i),'Automatic tour visits all 13 scenes');
   click(301,14);checkPage(6);
   if(between) {
     tap(String(streetIndex+1));tap('arrowright');tap('enter');
     assert.equal(State.mode,'PLAY');checkPage(page);
     assert.equal(Street.status().active,page===9);
     tap('escape');tap('r');click(35,209);
   } else if(location.search && stop===-1) tap('escape');
   else {
     if(location.search) tap('enter');
     else click(313,208);
     assert.equal(State.mode,'PLAY');
     assert.equal(Street.status().stop,3);
     assert.equal(Street.status().remaining,5);
     assert.equal(State.level.route.power,1);
     tap('escape');tap('r');click(35,209);
   }
   console.log('PASS Frozen route preview',location.search || 'via B','and back to title');
 } else if (location.searchParams.get('stop')==='train'){
   assert.equal(State.mode,'PLAY');
   assert(Train.active() && Night.practice());
   assert.equal(State.player.hero,mock.heroes[Number(location.searchParams.get('hero'))-1] || 'lucky');
   tap('escape');tap('r');click(35,209);
 } else if(stop>=0 || between){
   const requested=Number(location.searchParams.get('hero'));
   assert.equal(State.mode,'PLAY');
   assert.equal(State.player.hero,mock.heroes[requested-1] || 'lucky');
   checkPage(page);
   assert.equal(!!State.boss,page===12);
   assert.equal(Bus.hidden(),page===0);
   tap('escape');tap('r');
   assert.equal(State.mode,'SELECT');
   click(35,209);
   console.log('PASS Direct level link',location.search,'and back to title');
 }
 if(location.searchParams.has('music')) {
   assert.equal(State.mode,'JUKEBOX');
   assert(!mock.tracks.some(a=>!a.paused),'Opening the picker must not autoplay');
   tap('escape');
 } else if(location.searchParams.has('crew')) {
   assert.equal(State.mode,'CREW');
   tap('escape');
 }
 if(['select','crew','music'].some(key=>location.searchParams.has(key))) {
   assert.equal(State.mode,'SELECT');
   assert.equal(Crew.current().id,'lucky');
   click(35,209);
   console.log('PASS Direct link',location.search,'and back to title');
 }
 assert.equal(State.mode,'TITLE');
 click(169,147);assert.equal(State.mode,'OPTIONS');tap('escape');tap('arrowup');
 tap('enter');assert.equal(State.mode,'SELECT');
 if(stop>=0 || between || location.searchParams.has('stop') || location.searchParams.has('tour')) tap('1');
 tap('arrowleft');assert.equal(Crew.current().id,'bibi');
 tap('arrowright');assert.equal(Crew.current().id,'lucky');
 click(331,127);assert.equal(Crew.current().id,'bibi');assert.equal(State.mode,'SELECT');
 click(300,209);assert.equal(State.mode,'BRIEF'); tap('escape'); assert.equal(State.mode,'SELECT');
 const checkScenery=()=>{
  const {props}=State.level.smash;
  assert.equal(State.missionStats.sceneryDestroyed,props.filter(p=>!p.hp).length,
    'Every destroyed prop must be credited to the player');
  assert.equal(Smash.progress(Smash.doorway),0,'Entering the club leaves its facade intact');
  for (let scene=0;scene<13;scene++) {
   const objects=props.filter(p=>p.page===scene);
   assert.equal(objects.length,2);
   // The final hit may have just landed, so a collapse can still be in motion.
   assert.equal(Smash.progress(scene)>0,objects.every(p=>!p.hp),
     'Only breaking both props should bring down scene '+scene);
  }
 };
 for (const [i,hero] of mock.heroes.entries()) {
  assert.equal(State.mode,'SELECT')
  tap(String(i+1)); assert.equal(Crew.current().id,hero); tap('enter'); assert.equal(State.mode,'BRIEF');
  const instructions=document.getElementById('selection-status').textContent;
  assert(instructions.includes('Grab all 5 bottles of booze.') && instructions.includes('Survive Saturday night.'));
  assert(instructions.includes('COUNTER') && instructions.includes('Melee +20%'));
  assert(mock.texts.includes(missionHints(Crew.current())[0][1]),'Show the selected hero’s tip');
  assert(document.getElementById('help').textContent.includes('Press Enter or Z to start'));
  tap('enter');assert.equal(State.mode,'PLAY');assert.equal(State.player.hero,hero);
  const street=expectMusic('kreis4');
  const sounds=mock.soundCount
  tap('c'); assert(State.player.grenadeCd>5);
  mock.frames(36)
  tap('escape');assert.equal(State.mode,'PAUSE');const before=State.player.grenadeCd; mock.frames(4); assert.equal(State.player.grenadeCd,before)
  tap('escape');assert.equal(State.mode,'PLAY');assert(mock.soundCount>sounds)
  assert.equal(expectMusic('kreis4'),street);
  const steps=mock.playStreet(true);
  checkScenery();
  assert.equal(Smash.progress(12),0,'House of Klaus starts intact');
  const n=mock.playKlaus(expectMusic);
  checkScenery();
  console.log(hero,State.mode,'hp',State.player.hp,'frames',steps+n,'score',State.score,'kills',State.kills);
  mock.frames(35);assert(!Music.mixState().paused); assert.equal(State.mission,0);
  expectMusic('kreis4');
  tap('enter');assert.equal(State.mode,'SELECT');
 }
 tap('enter');tap('enter');tap('escape');tap('r');assert.equal(State.mode,'SELECT')
 tap('2');tap('enter');tap('enter');assert.equal(State.player.hero,'uli');
 spawnBoss(0);mock.frames(37);
 const hp=State.boss.hp;
 assert(State.boss.protected);
 damageBoss(10);assert.equal(State.boss.hp,hp);
 const fight=expectMusic('nachtzug');
 fight.currentTime=7;
 tap('escape'); assert.equal(State.mode,'PAUSE'); expectMusic();
 tap('o'); assert.equal(State.mode,'OPTIONS'); expectMusic();
 tap('t'); assert.equal(State.mode,'JUKEBOX'); expectMusic();
 tap('6'); expectMusic('neonsturm');
 tap('escape'); assert.equal(State.mode,'OPTIONS'); expectMusic();
 tap('escape'); assert.equal(State.mode,'PAUSE'); expectMusic();
 tap('escape'); assert.equal(State.mode,'PLAY');
 assert.equal(expectMusic('nachtzug'),fight); assert.equal(fight.currentTime,7);
 killPlayer();mock.frames(12);assert.equal(expectMusic('nachtzug'),fight);
 mock.frames(44);assert.equal(State.lives,2);assert.equal(State.player.hero,'uli');assert(Claus.active())
 assert.equal(expectMusic('nachtzug'),fight); assert.equal(fight.currentTime,7);
 assert.equal(State.player.x,State.checkpointX);assert.equal(State.camX,State.level.length-W)
 killPlayer();mock.frames(55);killPlayer();mock.frames(70);assert.equal(State.mode,'GAMEOVER');
 expectMusic('kreis4');
 tap('enter');assert.equal(State.mode,'PLAY');assert.equal(State.continues,1);assert(!State.boss);assert.equal(State.missionStats.drinks,0)
 assert.equal(State.level.route.power,0);
 expectMusic('kreis4');
 tap('m');assert(AudioFX.isMuted());tap('m');assert(!AudioFX.isMuted())
 const hudClick=id=>{
   assert.equal(runControls.hidden,false);
   document.getElementById(id).dispatchEvent({type:'click'});
   mock.frames(2);
 };
 Venues.start(6,false); mock.frames(3);
 expectMusic('nachtzug');
 State.score=1250; State.lives=1; State.player.grenadeCd=3;
 mock.key('d'); virtualPress('z',3);
 hudClick('restart-run');
 mock.key('d',false); virtualRelease(3);
 assert.equal(State.mode,'PLAY'); assert.equal(State.player.hero,'uli');
 assert(Bus.hidden()); assert.equal(State.boss,null); assert.equal(State.camX,0);
 assert.equal(State.level.route.power,0); assert.equal(State.player.grenadeCd,0);
 assert.equal(State.lives,3); assert.equal(State.score,0); assert.equal(State.continues,2);
 expectMusic('kreis4');
 hudClick('pause-run'); assert.equal(State.mode,'PAUSE');
 hudClick('restart-run'); assert.equal(State.mode,'PLAY'); assert(Bus.hidden());
 mock.key('z');
 hudClick('exit-run');
 window.dispatchEvent({type:'keydown',key:'z',repeat:true,preventDefault(){}});
 mock.frames(2); mock.key('z',false);
 assert.equal(State.mode,'SELECT'); assert(runControls.hidden); assert.equal(State.player,null);
 assert.equal(Crew.current().id,'uli');
 tap('4');tap('enter');tap('enter');assert.equal(State.player.hero,'bibi');
 hudClick('pause-run'); hudClick('exit-run'); assert.equal(State.mode,'SELECT');
 assert(runControls.hidden);
 console.log('PASS Restart at Bus 31 and exit to selection during play and pause, including held inputs');
 assert.equal(mock.missing.length,0);assert.equal(mock.errors.length,0);
 console.log('PASS',mock.heroes.length,'complete games, continue, audio scheduling, menus, pointer and respawn. Draws:',mock.drawCount)
})();
