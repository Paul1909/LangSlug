// Faces and combat poses use separate sheets.
// Each frame is [left, top, width, height, anchorX] in source pixels.
const Crew = (() => {
  const duo = new Image(), group = new Image(), portraits = new Image();
  const crouchingLucky = new Image();
  // Nora, the fifth friend. Her sheets were drawn with Grok.
  const noraSheet = new Image(), noraFace = new Image(), luckyFace = new Image(), uliFace = new Image();
  noraSheet.src = 'assets/nora.webp';
  noraFace.src = 'assets/nora-portrait.webp';
  const outfit = n => { const img = new Image(); img.src = 'assets/nora-'+n+'.webp'; return img; };
  luckyFace.src = 'assets/lucky-portrait.png';
  uliFace.src = 'assets/uli-portrait.png';
  portraits.src = 'assets/portraits.png';
  duo.src = 'assets/duo.png';
  crouchingLucky.src = 'assets/lucky.png';
  group.src = 'assets/friends.png';
  const friends = [
    {id:'lucky', name:'LUCKY', color:'#ffcc55', height:42, sheet:duo,
     faceSheet:luckyFace, face:[0,0,1254,1254], attack:'Piano Note', special:'Synth Wave',
     // Ready, two strides, laughing, synth, crouched.
     frames:[[80,0,200,326,96],[341,0,259,326,125],[699,4,199,321,83],
             [978,0,242,326,121],[48,329,254,301,128],[1106,582,315,430,154]]},
    {id:'uli', name:'ULI', color:'#54f2db', height:35, sheet:duo,
     faceSheet:uliFace, face:[0,0,1254,1254], attack:'Bottle Throw', special:'Bomb Barrage',
     frames:[[85,631,176,296,81],[341,632,250,295,119],[643,636,248,289,121],
             [944,633,302,291,124],[56,942,238,306,117]]},
    {id:'marco', name:'GRANDE DRAGO', short:'DRAGO', color:'#d1a2ff', height:36,
     face:[8,632,611,612], attack:'Mind Blast', special:'Hadouken',
     frames:[[606,31,166,262,78],[585,326,191,244,85],[592,593,180,241,81],[546,869,237,242,86]]},
    {id:'bibi', name:'BIBINI', color:'#ff90bc', height:34,
     face:[638,636,608,608], attack:'Slipper Toss', special:'Dachshund Attack',
     frames:[[1149,29,198,264,99],[1147,319,212,251,109],[1142,586,210,251,109],[1125,860,257,251,103]]},
    {id:'nora', name:'NORA', color:'#ff9455', height:36, sheet:noraSheet, crouch:noraSheet,
     faceSheet:noraFace, face:[209,170,600,600], attack:'Cowbell Swing', special:'Deadly Cow',
     // Ready, two strides, cowbell swing, calling Berta, crouched.
     frames:[[16,18,190,354,105],[222,17,228,355,117],[466,18,226,354,115],
             [708,23,312,349,99],[1036,16,252,356,121],[1304,88,250,284,144]],
     // Her outfits are whole sprite sheets: Alpaufzug, Après-Ski, Street Parade.
     looks:[null,
       {sheet:outfit(1),frames:[[16,20,190,361,108],[222,16,223,365,120],[461,16,222,365,118],[699,27,307,354,103],[1022,20,239,361,112],[1277,92,248,289,151]]},
       {sheet:outfit(2),frames:[[16,21,194,361,107],[226,20,229,362,119],[471,20,227,362,117],[714,20,309,362,96],[1039,16,247,366,116],[1302,85,251,297,147]]},
       {sheet:outfit(3),frames:[[16,17,189,366,107],[221,19,230,364,118],[467,16,228,367,117],[711,27,305,356,92],[1032,19,225,364,100],[1273,89,248,294,145]]}]}
  ];
  const current = () => friends[State.heroIndex];
  // Five friends: three tiles on top, two centred below.
  const tiles=friends.map((_,i)=>i<3 ? {x:198+61*i,y:32,w:54,h:58} : {x:229+61*(i-3),y:98,w:54,h:58});
  // Up/down jumps to the nearest tile in the other row.
  function vertical(dir) {
    const from=tiles[State.heroIndex], cx=from.x+from.w/2;
    const row=tiles.map((r,i)=>[r,i]).filter(([r])=>dir>0 ? r.y>from.y : r.y<from.y);
    if (!row.length) return;
    row.sort((a,b)=>Math.abs(a[0].x+a[0].w/2-cx)-Math.abs(b[0].x+b[0].w/2-cx) || a[1]-b[1]);
    select(row[0][1]);
  }
  const rose='#ff9fc8', cream='#fff4e1', pale='#dacde4', ink='#120f20';
  const box=(x,y,w,h,c)=>{ ctx.fillStyle=c; ctx.fillRect(x,y,w,h); };
  function text(str,x,y,size,color=cream,align='left',max=W) {
    ctx.fillStyle=color; ctx.textAlign=align; ctx.textBaseline='alphabetic';
    ctx.font='bold '+size+'px monospace'; ctx.fillText(str,x,y,max);
  }
  const pixels=(str,x,y,color,scale=1,align='center')=>
    drawPixelText(str,x,y,{color,scale,align});
  function open() {
    hardResetCampaign();
    State.mode='SELECT';
    AudioFX.ui(); Music.play(0);
  }
  let detail=false, preview=null, selectedAt=-1;
  let reviewingTour=false;
  const versions=[
    {id:'announcer', key:'r', label:'Announcer', left:65, right:140},
    {id:'original', key:'o', label:'Original', left:140, right:209},
    {id:'clean', key:'n', label:'Clean', left:209, right:263},
    {id:'synth', key:'b', label:'Synth', left:263, right:317}
  ];
  function review(fromTour=false) {
    reviewingTour=fromTour;
    Tunes.choose();
    detail=false;
    preview=null;
    State.mode='CREW';
    Music.pause();
  }
  function select(i) {
    if (State.mode==='CREW') {
      preview=null;
      Tunes.stopPreview();
    }
    const next=(i+friends.length)%friends.length;
    if (next!==State.heroIndex) selectedAt=State.runTime;
    State.heroIndex=next;
    AudioFX.ui();
  }
  function input() {
    const reviewing=State.mode==='CREW';
    if(!reviewing && Wardrobe.input(current())) return;
    if (tapped('escape') || tapped('v')) {
      if (reviewing) {
        Tunes.stopPreview();
        if (reviewingTour) {
          State.mode='TOUR';
          State.player.hero=current().id;
        } else open();
      }
      else if (tapped('v')) review();
      else { State.mode='TITLE'; AudioFX.ui(); }
      return;
    }
    if (tapped('arrowleft') || tapped('a')) select(State.heroIndex-1);
    if (tapped('arrowright') || tapped('d')) select(State.heroIndex+1);
    if (!reviewing && (tapped('arrowup') || tapped('w'))) vertical(-1);
    if (!reviewing && (tapped('arrowdown') || tapped('s'))) vertical(1);
    for (let i=0;i<friends.length;i++) if (tapped(String(i+1))) select(i);
    if (reviewing) {
      if (jumpTap()) { detail=!detail; AudioFX.ui(); }
      const version=versions.find(v=>tapped(v.key));
      if (version) Tunes.choose(version.id);
      const event=grenadeTap() ? 'special' : shootTap() ? 'attack' : version && preview?.event;
      if (event) {
        preview={event, time:State.runTime};
        Tunes.preview(current().id,event);
      }
      if (tapped('enter')) {
        Tunes.stopPreview();
        if (reviewingTour) Venues.play();
        else startBrief(0);
      }
    } else if (tapped('enter') || shootTap()) startBrief(0);
  }
  function pointer(x,y) {
    if(State.mode==='SELECT' && Wardrobe.pointer(x,y,current())) return;
    if (State.mode==='CREW') {
      if (y<32) {
        const version=versions.find(v=>x>=v.left && x<v.right);
        if (version) just[version.key]=true;
        else if (x<versions[0].left) just.escape=true;
        else just.x=true;
      } else if (y<158) {
        if (detail) {
          if (x<30 || x>W-30) select(State.heroIndex+(x<30?-1:1));
          else just.x=true;
        } else {
          const i=Math.floor(x*friends.length/W);
          if (i===State.heroIndex) just.x=true;
          else if (i>=0 && i<friends.length) select(i);
        }
      } else if (y<199) {
        if (x<W/2) just.z=true;
        else just.c=true;
      } else if (x>246) menuConfirmPulse();
      else select(State.heroIndex+(x<105?-1:1));
      return;
    }
    const index=tiles.findIndex(r=>x>=r.x-2 && x<r.x+r.w+2 && y>=r.y-2 && y<r.y+r.h+2);
    if (index>=0) select(index);
    else if (y>=194) {
      if (x<82) just.escape=true;
      else if (x<192-(y-194)*.3) just.v=true;
      else menuConfirmPulse();
    }
  }

  function sprite(hero,frame,x,feet,height,facing,portrait=false,crouch=false) {
    const look=hero.looks && typeof Wardrobe!=='undefined' ? hero.looks[Wardrobe.look(hero.id)] : null;
    const frames=look ? look.frames : hero.frames;
    if (crouch && frames[5]) {
      frame=5;
      height*=.72;
      crouch=false;
    }
    const [sx,sy,sw,sh,anchor]=frames[frame];
    const ratio=height/(frame===5 ? sh : frames[0][3]);
    const sheet=look ? look.sheet : frame===5 ? hero.crouch || crouchingLucky : hero.sheet || group;
    const xScale=ratio;
    const width=sw*xScale, h=sh*ratio;
    const left=portrait? -width/2 : -anchor*xScale;
    ctx.save();
    ctx.translate(x,feet); ctx.scale(facing,1);
    if (sheet.complete && sheet.naturalWidth) {
      if (crouch) {
        // Keep the head and hands full size and fold the legs under the torso.
        const top=Math.round(sh*.56), topH=top*ratio*.9;
        ctx.drawImage(sheet,sx,sy,sw,top,left,-topH-6,width,topH);
        ctx.drawImage(sheet,sx,sy+top,sw,sh-top,left,-6,width,6);
      } else ctx.drawImage(sheet,sx,sy,sw,sh,left,-h,width,h);
    } else {
      box(-5,-18,10,18,hero.color);
      box(-4,-26,9,8,cream);
    }
    ctx.restore();
  }
  function drawPlayer(p) {
    const hero=current();
    const moving=Math.abs(p.vx)>.05 && !p.crouch;
    const stride=Math.floor(p.animT*11)%4;
    let frame=moving?[1,0,2,0][stride]:0;
    if (!p.onGround) frame=p.vy<0?1:2;
    if (p.specialT>0) frame=hero.frames[4] ? 4 : 3;
    else if (p.attackT>(moving && hero.id==='lucky' ? .33 : .082)) frame=3;
    const x=Math.round(p.x+p.w/2), foot=Math.round(p.y+p.h);
    const bob=moving && stride%2===0 && p.onGround ? 1 : 0;
    ctx.save();
    if (!p.alive) {
      const t=clamp(1-p.deadTimer/.5,0,1);
      ctx.translate(x,foot-7*t); ctx.rotate(-p.facing*t*1.45);
      ctx.globalAlpha=clamp(p.deadTimer*3,0,1);
      sprite(hero,0,0,0,hero.height,p.facing);
      Wardrobe.draw(p,hero,0,0,hero.height,p.facing,{frame:0});
    } else {
      if (p.invuln>0 && Math.floor(p.invuln*14)%2===0) ctx.globalAlpha=.53;
      const recoil=p.anim==='hurt'?3:0;
      const close=Moves.closePose(p);
      if (!close || !Cast.drawFighter(hero.id,close.frame,x-recoil*close.dir,foot,
            close.dir,p.crouch,moving && p.onGround ? Math.sin(p.animT*16) : 0)) {
        sprite(hero,frame,x-recoil*p.facing,foot-bob,hero.height,p.facing,false,p.crouch);
      }
      const dir=close?.dir || p.facing;
      Wardrobe.draw(p,hero,x-recoil*dir,foot-(close?0:bob),hero.height,dir,{frame,close});
    }
    ctx.restore();
  }
  function backdrop() {
    if (!drawLangstrasseBackdrop(1,2)) drawSoftBg(0);
    box(0,0,W,H,'rgba(10,6,24,.69)');
  }
  // Draw the portrait over the street and reuse the same crop for its selector.
  function face(f,x,y,size) {
    const sheet=f.faceSheet || portraits;
    if (sheet.complete && sheet.naturalWidth) {
      ctx.drawImage(sheet,...f.face,x,y,size,size);
    } else {
      sprite(f,0,x+size/2,y+size*.97,size*.90,1,true);
    }
  }

  function polygon(color,...corners) {
    ctx.fillStyle=color;
    ctx.beginPath();
    ctx.moveTo(corners[0],corners[1]);
    for (let i=2;i<corners.length;i+=2) ctx.lineTo(corners[i],corners[i+1]);
    ctx.closePath();
    ctx.fill();
  }

  function drawFeatured(hero) {
    const color=hero.color;
    const slide=Math.max(0,1-(State.runTime-selectedAt)/.16);
    const halo=ctx.createRadialGradient(90,89,14,90,89,132);
    halo.addColorStop(0,color+'c0');
    halo.addColorStop(.6,color+'65');
    halo.addColorStop(1,color+'00');
    box(0,0,198,194,halo);
    // Long bands of reflected neon run behind the player.
    polygon(color+'33',0,65,195,4,195,23,0,84);
    polygon(color+'99',0,88,195,27,195,29,0,90);
    polygon(color+'44',0,132,195,71,195,77,0,138);
    for (let i=0;i<24;i++) {
      const x=(i*71+Math.floor(State.runTime*12))%194;
      const y=(i*37+177-Math.floor(State.runTime*8)%177)%177;
      box(x,y,i%3?1:3,1,color+'bd');
    }
    // Keep Lucky’s headphones above the angled nameplate.
    const size=hero.id==='lucky'?130:157;
    face(hero,90-size/2-Math.round(slide*slide*24),1,size);

    // High-contrast nameplate, below the chin, with a stepped arcade shadow.
    polygon('#0c081afc',0,157,181,149,180,194,0,194);
    polygon(color,0,155,172,148,145,152,0,158);
    polygon(color,12,192,168,184,155,188,34,194);
    ctx.save();
    // Fit long names inside the angled banner and keep the pixel lettering tall.
    const nameWidth=pixelTextWidth(hero.name,4);
    const fit=Math.min(1,146/nameWidth);
    const heightScale=Math.max(.75,fit);
    ctx.translate(88,156+14*(1-heightScale));
    ctx.transform(1,-.045,-.20,1,0,0);
    ctx.scale(fit,heightScale);
    const style={align:'center',scale:4,shadow:false};
    drawPixelText(hero.name,3,6,{...style,color:'#02010b'});
    drawPixelText(hero.name,1,3,{...style,color});
    drawPixelText(hero.name,0,0,{...style,color:cream});
    ctx.restore();
    // Angled seam between the selected portrait and the roster.
    polygon('#100b20',194,0,W,0,W,194,170,194);
    polygon(color,191,0,194,0,170,194,167,194);
    polygon(color+'96',185,0,186,0,177,72);
    polygon(color+'96',172,117,164,194,162,194);
  }

  function drawTile(f,i) {
    const {x,y,w,h}=tiles[i];
    const selected=i===State.heroIndex;
    const color=f.color;
    const rim=selected?color:'#5e506e';
    box(x-1,y-1,w+2,h+2,rim);
    const shade=ctx.createLinearGradient(x,y,x+w,y+h);
    shade.addColorStop(0,'#1b142c');
    shade.addColorStop(.6,color+(selected?'ab':'59'));
    shade.addColorStop(1,'#291937');
    box(x,y,w,h,shade);
    polygon(color+'29',x,y+39,x+w,y+7,x+w,y+18,x,y+50);
    ctx.save();
    ctx.beginPath(); ctx.rect(x,y,w,h); ctx.clip();
    if (f.id==='lucky') face(f,x+5,y+2,44);
    else face(f,x-2,y-3,58);
    if (!selected) box(x,y,w,h,'#12092333');
    ctx.restore();
    // The number is also the keyboard shortcut. The active choice has a
    // filled name strip and four cursor corners, independent of its hue.
    polygon(selected?color:'#100b20',x,y,x+16,y,x+13,y+13,x,y+13);
    drawPixelText(i+1,x+7,y+3,{align:'center',color:selected?ink:cream,shadow:false});
    box(x,y+h-12,w,12,selected?color:'#0b0819ed');
    drawPixelText(f.short||f.name,x+w/2,y+h-9,{align:'center',color:selected?ink:cream,shadow:false});
    if (selected) {
      const edge=Math.sin(State.titlePulse*5)>.55?cream:color;
      for (const sx of [-1,1]) for (const sy of [-1,1]) {
        const cx=sx<0?x-3:x+w+3, cy=sy<0?y-3:y+h+3;
        box(cx,cy,-sx*11,-sy*2,edge);
        box(cx,cy,-sx*2,-sy*9,edge);
      }
    }
  }

  function drawSelect() {
    ctx.save();
    if (!drawLangstrasseBackdrop(1,2)) drawSoftBg(0);
    box(0,0,W,H,'#130a2580');
    const hero=current();
    drawFeatured(hero);
    pixels('PICK A HERO',285,9,cream,2);
    for (const x of [197,366]) polygon(rose,x,22,x+4,10,x+8,10,x+4,22);
    friends.forEach(drawTile);
    for (const [y,label,value] of [[164,'ATTACK',hero.attack],[179,'SPECIAL',hero.special]]) {
      pixels(label,198,y,hero.color,1,'left');
      text(value,371,y+8,11,cream,'right',126);
    }

    box(0,194,W,30,'#090617');
    box(0,194,196,1,'#574267');
    for (const [x,key,label] of [[10,'ESC','Back'],[89,'V','Voices']]) {
      box(x,201,24,16,'#392c49');
      pixels(key,x+12,206,cream);
      text(label,x+30,213,11,pale);
    }
    polygon(hero.color,192,194,W,194,W,H,183,H);
    box(197,201,38,16,ink);
    pixels('ENTER',216,206,hero.color);
    drawPixelText("SELECT",302,202,{align:'center',scale:2,color:ink,shadow:false});
    polygon(ink,367,203,374,209,367,215);
    Wardrobe.select(hero,sprite);
    ctx.restore();
  }

  // Compare everyone at the same scale or inspect one friend's three poses.
  function drawReview() {
    ctx.save();
    backdrop();
    const hero=current(), t=State.runTime;
    const age=preview ? t-preview.time : Infinity;
    const length=preview ? Tunes.duration(hero.id,preview.event) : 0;
    const playing=age<length;
    const special=playing && preview.event==='special';
    const action=special && hero.frames[4] ? 4 : 3;
    const swatch=hero.color;
    box(0,0,W,30,'#100c20e8');
    text('ESC Back',8,19,9,pale);
    for (const v of versions) {
      const active=Tunes.bank()===v.id, x=v.left, width=v.right-x-4;
      box(x,6,width,18,active?swatch:'#3b274a');
      box(x+3,9,12,12,active?ink:'#20172d');
      pixels(v.key.toUpperCase(),x+9,11,swatch);
      text(v.label,x+18+(width-21)/2,18,9,active?ink:cream,'center',width-21);
    }
    box(317,6,59,18,'#3b274a');
    text(detail?'X  All':'X  Poses',346,18,9,cream,'center');

    const floor=136;
    const light=ctx.createLinearGradient(0,32,0,floor);
    light.addColorStop(0,'#251d3c28');
    light.addColorStop(1,'#5743746b');
    box(0,30,W,106,light);
    box(0,floor,W,88,'#100c20ed');
    box(0,floor,W,1,'#866584');
    const pose=(f,frame,x,height,selected,label)=>{
      if (selected) {
        const halo=ctx.createRadialGradient(x,100,0,x,100,56);
        halo.addColorStop(0,f.color+'58');
        halo.addColorStop(1,f.color+'00');
        box(x-56,45,112,91,halo);
      }
      ctx.fillStyle='#08061a';
      ctx.beginPath(); ctx.ellipse(x,floor,27,3,0,0,Math.PI*2); ctx.fill();
      sprite(f,frame,x,floor,height,1,true);
      const col=selected?f.color:pale;
      box(x-31,floor,62,selected?2:1,selected?col:'#866584');
      pixels(label,x,144,col);
    };
    if (detail) {
      text('‹',12,97,24,swatch,'center');
      text('›',W-12,97,24,swatch,'center');
      const h=hero.height*2.37;
      pose(hero,0,75,h,false,'READY');
      const step=Math.floor(t*10)%8;
      pose(hero,[1,1,1,0,2,2,2,0][step],189,h,false,'SPRINT');
      pose(hero,action,304,h,true,special?'SPECIAL':'ATTACK');
    } else {
      friends.forEach((f,i)=>{
        const chosen=f===hero, x=(i+.5)*W/friends.length;
        const frame=chosen && playing ? action : 0;
        const h=f.height*2.18;
        pose(f,frame,x,h,chosen,f.name);
      });
    }

    for (const [event,x,key,move] of [['attack',12,'Z',hero.attack],['special',195,'C',hero.special]]) {
      const line=Tunes.line(hero.id,event);
      const active=playing && preview.event===event;
      box(x,159,177,37,active?swatch:'#2a203c');
      box(x+7,167,20,20,active?ink:swatch);
      text(key,x+17,181,12,active?swatch:ink,'center');
      text(move,x+34,173,9,active?ink:pale,'left',138);
      text(line?'«'+line+'»':'♪  Synth-Bass',x+34,189,11,active?ink:swatch,'left',138);
      if (active) box(x,194,Math.round(177*age/length),2,cream);
    }
    text('←    '+hero.name+'    →',101,214,10,swatch,'center');
    box(248,201,124,19,swatch);
    const inGame=versions.find(v=>v.id===Tunes.gameBank()).label;
    text(AudioFX.isMuted() ? 'M  Unmute' : !AudioFX.getLevel() ? 'SFX off' : 'In game',242,214,9,pale,'right');
    text('ENTER  '+inGame+'  ▶',310,214,10,ink,'center');
    ctx.restore();
  }

  function hud() {
    const p=State.player, hero=current(), stats=State.missionStats;
    if (!p || !stats) return;
    ctx.save();
    box(0,0,W,27,'rgba(10,7,22,.91)'); box(0,26,W,1,'#6b486d');
    box(0,0,3,26,hero.color);
    pixels(hero.name,7,4,hero.color,1,'left');
    text('×'+State.lives,91,11,9,cream,'right');
    const hpStep=85/p.maxHp;
    for(let i=0;i<p.maxHp;i++) box(7+i*hpStep,15,hpStep-1.5,6,i<p.hp?'#ff5d82':'#533246');
    const charge=clamp(1-p.grenadeCd/6,0,1);
    text('C '+hero.special,98,11,8,charge>=1?hero.color:pale,'left',78);
    box(98,14,78,8,'#46374e'); box(98,14,78*charge,8,hero.color);
    if (charge<1) box(129,14,16,8,ink);
    text(charge>=1?'READY':Math.ceil(p.grenadeCd)+'s',137,21,7,charge>=1?ink:cream,'center');
    text('BOTTLES',200,11,8,pale,'center');
    for(let i=0;i<5;i++){
      const x=182+i*8, col=i<stats.drinks?'#ffda61':'#66596b';
      box(x+1,13,2,3,col); box(x,16,4,6,col);
    }
    const route=State.level?.route;
    if (route) {
      const pulse=route.upgradeT>0 && Math.cos(route.upgradeT*12)>0;
      const level=Drops.level();
      text('Z +'+level,236,11,8,level>3?'#ffda61':level?hero.color:pale,'center');
      for (let i=0;i<5;i++) {
        const lit=i<level;
        box(221+i*6,16,5,5,lit ? (pulse ? cream : i>2?'#ffda61':hero.color) : '#534560');
        if (lit) box(221+i*6,16,5,1,cream);
      }
    }
    text('SCORE',295,10,7,pale,'right');
    pixels(String(State.score).padStart(7,'0'),295,14,cream,1,'right');
    if (State.bannerTimer>0) {
      const line=State.hudBanner;
      const width=Math.min(W-12,Math.max(100,line.length*9+20));
      box((W-width)/2,50,width,22,'#130f21e8');
      text(line,W/2,65,13,hero.color,'center',width-8);
    }
    if (State.caption) {
      const {speaker,line}=State.caption;
      const message=speaker+'   '+line;
      const width=Math.min(372,message.length*5.6+22);
      box((W-width)/2,199,width,19,'rgba(9,6,20,.90)');
      box((W-width)/2,199,2,19,hero.color);
      text(message,W/2,212,9,cream,'center',width-10);
    }
    ctx.restore();
  }
  function panel() {
    ctx.save();
    const hero=current(), stats=State.missionStats;
    const pause=State.mode==='PAUSE', won=State.mode==='CLEAR', cont=State.continues>0;
    if (pause) box(0,0,W,H,'#090612aa');
    else backdrop();
    box(36,24,312,176,hero.color); box(37,25,310,174,'#120f20');
    pixels(pause?'PAUSE':won?'KLAUS DEFEATED!':'GAME OVER',W/2,38,hero.color,2);
    text(pause?(State.level.train?'Zürich HB  →  Schlieren':'Zürich  /  Langstrasse'):won?'You survived Saturday night!':
      cont?'Continue?  ×'+State.continues:'The night is over.',W/2,68,10,cream,'center');
    sprite(hero,0,90,145,hero.height*1.64,1,true);
    pixels(hero.name,90,150,hero.color);
    const data=[['Score',State.score],['Bottles',stats.drinks+'/5'],['Kebabs',stats.kebabs],
      ['Props smashed',stats.sceneryDestroyed+'/'+State.level.smash.props.length],
      won?['Rank',State.missionResult.rank]:['Special',hero.special]];
    data.forEach(([name,val],i)=>{
      const y=86+i*15;
      text(name,145,y,10,pale);text(val,322,y,10,cream,'right');
    });
    const command=pause?'ESC  Resume    O  Options    M  '+(AudioFX.isMuted()?'Unmute':'Mute'):
      won?'ENTER  Retry    ESC  Main menu':cont?'ENTER  Continue    ESC  Main menu':'ENTER  Main menu';
    if (pause) text('R   End run and pick another hero',W/2,168,8.5,hero.color,'center');
    text(command,W/2,186,9,cream,'center');
    ctx.restore();
  }
  return {current, open, review, input, pointer, drawPlayer, drawSelect, drawReview, hud, panel};
})();
