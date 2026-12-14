// Foreground rails and carriages share anchors with the landing tests.
const Carriages=(()=>{
  const ink='#0e1029',snow='#fff7e8',gold='#ffcf54',cyan='#6af5ea',red='#e4082d';
  const box=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h);};
  const txt=(v,x,y,n,c,a='left',max=300)=>{
    ctx.textBaseline='alphabetic';ctx.textAlign=a;ctx.fillStyle=c;
    ctx.font='bold '+n+'px monospace';ctx.fillText(v,x,y,max);
  };
  function poly(c,...coords) {
    ctx.fillStyle=c;ctx.beginPath();ctx.moveTo(coords[0],coords[1]);
    for(let i=2;i<coords.length;i+=2)ctx.lineTo(coords[i],coords[i+1]);
    ctx.closePath();ctx.fill();
  }
  function glow(x,y,r,c) {
    const g=ctx.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,c+'c0');g.addColorStop(1,c+'00');
    box(x-r,y-r,2*r,2*r,g);
  }
  function sbb(x,y) {
    box(x,y,26,12,red);
    const white='#fff';
    box(x+3,y+5,20,2,white);box(x+12,y+1,2,10,white);
    for(let k=0;k<5;k++) {
      for(const dx of [2+k,22-k]) {
        box(x+dx,y+5-k,2,1,white);box(x+dx,y+6+k,2,1,white);
      }
    }
    txt('SBB CFF FFS',x+29,y+9.3,10,'#121425','left',65);
  }
  function platform(left,right,exit) {
    const w=right-left;
    ctx.save();ctx.translate(left,GROUND_BASE);
    box(0,0,w,50,'#0a0e25');
    box(0,1,w,7,'#7987a2');box(0,3,w,2,'#515974');
    box(0,6,w,1,'#d8cdad');box(0,9,w,3,'#3e4969');
    for(let x=0;x<w-2;x+=12)box(x,3,2,3,'#20263d');
    for(let i=0;i<3;i++)for(let x=0;x<w-1;x+=36) {
      box(x,13+i*13,Math.min(w-x-1,35),12,i%2?'#2c344f':'#313a58');
      box(x+2,14+i*13,Math.min(w-x-3,32),1,'#414861');
    }
    box(0,0,w,2,gold);
    for(let x=2;x<w-3;x+=6)box(x,0,3,1,snow);
    for(let x=4;x<w-14;x+=65){
      box(x,18,24,6,ink);box(x+2,20,20,2,'#4e94cc');
      glow(x+12,21,13,'#5da5ff');
    }
    const pole=exit?91:10;
    box(pole,-62,5,62,'#141935');box(pole+1,-61,1,61,'#949db1');
    box(pole-2,-6,9,6,'#373c54'); box(pole-7,-60,20,21,ink);
    box(pole-6,-59,18,19,'#22448d');
    txt(exit?'2':'4',pole+3,-45,14,'#fff','center');
    box(pole-7,-61,20,2,'#effbff');glow(pole+3,-60,15,'#a2f8ff');
    if(exit) {
      box(102,-58,66,16,ink);box(103,-57,64,14,'#113c7b');
      txt('Usgang  →',109,-47,9,snow);
    }
    ctx.restore();
  }
  function glass(x,i,s) {
    const amber=i%3===0;
    box(x,23,24,21,'#080f24');box(x+1,24,22,19,'#394563');
    box(x+2,25,20,17,amber?'#ddb07e':'#89a5c5');
    box(x+2,25,20,2,amber?'#ffedbb':'#daf8ff');
    box(x+2,27,20,3,amber?'#ce8b65':'#5c7297');
    box(x+16,27,1,15,'#394263');box(x+2,37,20,5,'#465372');
    for(let j=0;j<2;j++) {
      const xx=x+4+j*10;
      if((i+j)%3!==2) {
        const yy=30+Math.round(Math.sin(s.t*2+i*4+j)*.55);
        box(xx,yy,5,6,'#303049');box(xx-1,yy+1,7,3,'#303049');
        box(xx-2,yy+6,8,6,'#24273c');box(xx+3,yy+2,2,3,'#aa786f');
      }
      box(xx,37,6,5,'#2c334f');box(xx,36,5,1,'#4c5271');
    }
    poly('#dddfff3f',x+10,25,x+16,25,x+7,42,x+2,42,x+2,39);
    box(x,43,24,1,'#596990');
  }
  function carriage(d,i,s) {
    ctx.save();ctx.translate(d.left,GROUND_BASE);
    const w=d.right-d.left;
    box(0,2,w,48,'#161d33');box(2,0,w-4,5,'#d9e9ee');
    box(1,3,w-2,2,'#7593b6');box(1,5,w-2,2,'#24395d');
    box(1,7,w-2,12,'#c4d6e8');box(1,7,w-2,1,'#94aabd');
    box(1,11,w-2,6,'#f2efe5');box(1,19,w-2,2,'#657c9b');
    box(1,21,w-2,25,'#131b35');box(2,46,w-4,2,'#d6e2ef');
    // Roof seams, ribbed vents, handles and sun glints.
    for(let x=14;x<w-14;x+=19){
      box(x,1,1,5,'#25395c');box(x+1,1,1,5,'#e7f8ff');
      box(x+6,4,9,1,'#47607c');
    }
    for(const x of [9,w-64]){
      box(x,9,54,7,'#a2b2c6');box(x,9,54,1,'#edf6fb');
      for(let j=1;j<53;j+=3)box(x+j,11,1,4,'#697e96');
    }
    for(let k=0;k<10;k++) glass(35+k*25,k+i,s);
    for(const x of [3,w-33]) {
      box(x,7,29,42,'#720c31');box(x+1,8,27,40,'#ee1833');box(x+1,9,27,1,'#ff7a6b');
      for(let j=0;j<2;j++) {
        box(x+3+13*j,19,10,22,ink);box(x+4+13*j,20,8,20,'#344469');
        box(x+4+13*j,21,8,5,'#657d9a');box(x+4+13*j,20,8,2,'#ffdda8');
        box(x+4+13*j,36,8,1,'#af8f71');
      }
      box(x+14,13,1,35,'#711334');
      box(x+10,11,9,4,ink);box(x+11,12,7,2,s.coach?'#ff8c46':cyan);
    }
    box(69,7,102,13,'#fff8ef');sbb(72,7.4);
    box(176,7,74,12,'#223453');box(177,8,72,10,'#0d1731');
    txt('Schlieren',213,16,8.8,'#ffdf8b','center');
    txt('2',32,18,12,'#111b34');
    for(const x of [0,w-10]) {
      const locked=i===s.coach && (s.phase==='fight'||s.phase==='approach');
      const lamp=locked?'#ff3c61':gold;
      box(x,0,10,3,lamp);box(x+3,1,3,2,'#654044');
      box(x+1,6,3,2,locked?'#ff8998':'#fff5a8');glow(x+3,6,8,lamp);
    }
    for(let j=0;j<3;j++) {
      const x=((s.rolling*1.35+j*129+i*27)%410)-50;
      if(x>35&&x<255)poly('#e9fcff1d',x,22,x+13,22,x+4,44,x-10,44);
    }
    ctx.restore();
  }
  function draw(s,cam,decks) {
    ctx.save();
    ctx.translate(-cam,0);
    const ground=GROUND_BASE;
    // The dark track bed stays visible through each coupling.
    box(cam,ground+1,W,48,ink);
    for(let y=ground+13;y<H;y+=21){
      for(let x=Math.floor((cam+s.rolling)/12)*12-s.rolling;x<cam+W;x+=12) {
        box(Math.floor(x),y-5,6,14,'#3a364c');box(Math.floor(x),y-5,1,14,'#52475b');
      }
      box(cam,y,W,4,'#293456');box(cam,y,W,1,'#a29997');
    }
    if(cam<135)platform(-1-Math.min(160,s.distance),decks[0].right-Math.min(160,s.distance),false);
    if(s.distance>Train.total-222)platform(decks[4].left+(Train.total-s.distance),decks[4].right+(Train.total-s.distance),true);
    for(let i=1;i<4;i++) {
      const d=decks[i];
      if(d.left>cam+W || d.right<cam) continue;
      if(i!==3) {
        box(d.right,ground+36,40,6,ink);box(d.right,ground+36,40,1,'#64667a');
        box(d.right+15,ground+33,8,12,'#292944');
        box(d.right+15,ground+33,8,2,'#e1a454');
      }
      carriage(d,i,s);
    }
    const open=s.phase==='cross'||s.phase==='platform';
    if(open){
      const x=decks[s.coach].right+18,y=ground-17+Math.floor(Math.sin(s.t*6)*2);
      glow(x,y,18,'#ffad22');
      for(let i=0;i<2;i++) {
        const a=x-10+i*9;
        poly(ink,a-2,y-9,a+6,y-9,a+14,y,a+6,y+9,a-2,y+9,a+5,y);
        poly(gold,a+1,y-7,a+5,y-7,a+11,y,a+5,y+7,a+1,y+7,a+7,y);
      }
    }
    ctx.restore();
    if(s.speed>20){
      for(let i=0;i<13;i++){
        const x=W-((s.rolling*1.7+i*111)%420);
        box(Math.floor(x),64+i*11,Math.floor(3+s.speed*.10),.7,'#dfedff5a');
      }
    }
  }
  function foreground(s) {
    if(!s.signal)return;
    const g=s.signal,x=g.x;
    if(x>W+14)return;
    ctx.save();ctx.translate(Math.round(x),0);
    box(-2,39,4,100,ink);box(-1,41,1,92,'#7792bc');
    box(-10,127,20,27,ink);box(-8,129,16,23,'#414062');
    for(let i=0;i<3;i++){
      poly('#ffd748',-8,132+i*7,-8,136+i*7,8,133+i*7,8,129+i*7);
    }
    box(-4,113,8,12,ink);box(-2,116,4,5,'#ff353c');glow(0,119,11,'#ff424d');
    ctx.restore();
  }
  function hud(s,decks,count,waves) {
    ctx.save();
    box(0,27,W,14,'#080e23f7');
    box(0,27,40,13,red);txt('SBB',20,37,10,'#fff','center');
    txt('Zürich HB',45,37,8.5,snow);
    const pos=Math.floor(150*s.progress);
    box(98,33,150,2,'#505c78');box(98,33,pos,2,cyan);
    for (const x of [98,170,247])box(x-1,32,4,4,x<=99+pos?cyan:snow);
    box(96+pos,31,6,6,red);box(98+pos,32,2,4,snow);box(97+pos,33,4,2,snow);
    txt('Schlieren',255,37,8.5,snow);
    const d=decks[s.coach],dist=d.right-State.player.x;
    const after=s.phase==='cross',wait=s.phase==='approach',start=s.phase==='platform';
    const urgent=s.signal && !s.signal.hit;
    const line=urgent?'DUCK!':s.finished?'HOME!':start?'NO TICKET':wait?'SCHLIEREN':after?'GO!':'COACH  '+s.coach+'/3';
    const accent=urgent?'#ff6580':after||s.finished?cyan:gold;
    box(307,27,77,13,'#1b2943');
    txt(line,346,37,9,accent,'center',74);
    if(urgent || start || wait || after || s.finished) {
      const hint=urgent?'↓  HOLD TO DUCK':start?'→ + X   BOARD THE TRAIN':wait?'NEXT STOP  ·  SCHLIEREN':
        s.finished?'HOME AT LAST!':s.coach===3?'→ + X   JUMP TO PLATFORM':
        dist>88?'→   RUN TO THE EDGE':'→ + X   JUMP THE GAP!';
      const x=urgent?W/2:(!s.coach||s.coach===3)?267:W/2;
      const width=urgent?96:wait?187:154, top=start?45:urgent?57:64;
      box(x-width/2,top,width,18,ink);box(x-width/2,top,width,1.5,accent);
      txt(hint,x,top+13,10,accent,'center',width-8);
    } else {
      const wave=waves[s.coach],beaten=s.sent-count;
      box(W-97,41,97,14,ink);
      txt('INSPECTORS',W-92,51,8.5,snow);
      txt(beaten+'/'+wave.length,W-6,51,9,cyan,'right');
      if(s.distance>2000 && s.distance<2920) {
        box(151,41,85,13,ink);txt('Altstetten',193,50,8,snow,'center');
      }
    }
    if(s.fade>0) {
      ctx.globalAlpha=s.fade/.46;
      box(0,0,W,H,'#080c23');
    }
    ctx.restore();
  }
  return {draw,foreground,hud};
})();
