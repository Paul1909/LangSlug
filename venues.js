// Seven venues and six stretches of street. Use a single world coordinate
// system for the artwork, door thresholds, actors and encounter triggers.
const Venues = (() => {
  const ids=['bus','ole','gonzo','roxy','lambada','gotthard','klaus'];
  const names=['BUS 31','OLÉ OLÉ OLÉ','GONZO','ROXY BAR','LAMBADA BAR','GOTTHARD','HOUSE OF KLAUS'];
  const tasks=['Beat 2 thugs','Heal & recharge','Beat 3 bouncers','Beat 5 rockers',
    '3 pickpockets','Beat 3 rappers','Klaus & guards'];
  const colors=['#75e6ff','#6affb6','#ffc452','#ff6f8c','#ff83dd','#ffb06b','#ffd57c'];
  // The street pictures are WebP (about a fifth of the PNG size). The four intact sheets
  // load first; the ruins only start once those have arrived, so on a slow connection
  // the street appears as soon as possible.
  const later=[];
  function atlas(name) {
    const intact=new Image(), wreck=new Image();
    intact.fetchPriority='high';
    intact.src='assets/'+name+'.webp';
    later.push(()=>{ wreck.src='assets/'+name+'-wreck.webp'; });
    return {intact,wreck};
  }
  const clubs=atlas('clubs'), bars=atlas('locales');
  const west=atlas('links-a'), east=atlas('links-b');
  Promise.all([clubs,bars,west,east].map(s=>new Promise(done=>{
    if (s.intact.complete) return done();
    s.intact.addEventListener('load',done,{once:true});
    s.intact.addEventListener('error',done,{once:true});
  }))).then(()=>later.forEach(start=>start()));
  const streets=['DÖNER','LAUNDROMAT','ROXY TICKETS','BACKSTAGE','VIADUKT','FLOWER SHOP'];
  const ready=img=>img.complete && img.naturalWidth>0;
  const progress=(sheet,page)=>ready(sheet.wreck) ? Smash.progress(page) : 0;

  // Keep the original 1536 × 1024 atlas coordinates even for a replacement
  // sheet with a different pixel density. Both versions share the same curb.
  function strip(g,img,sx,sy,h,x,y,w,height) {
    const kx=img.naturalWidth/1536, ky=img.naturalHeight/1024;
    g.drawImage(img,sx*kx,sy*ky,764*kx,h*ky,x,y,w,height);
  }
  // One reusable buffer per layer. Draw only the patches caught by
  // each impact so two outlines of a falling sign never linger onscreen.
  function surface(w,h) {
    const c=document.createElement('canvas');
    c.width=w; c.height=h;
    return c.getContext('2d');
  }
  let mask, damage, blend;
  function fragments(page,t,extra,paint) {
    if (!mask) {
      mask=surface(W+2*overlap,H-top);
      damage=surface(2*mask.canvas.width,2*mask.canvas.height);
      damage.imageSmoothingEnabled=false;
    }
    const w=mask.canvas.width, h=H-top;
    mask.clearRect(0,0,w,h);
    mask.save();
    mask.translate(extra,-top);
    Smash.reveal(mask,page,t);
    mask.restore();
    damage.clearRect(0,0,w*2,h*2);
    damage.save();
    damage.scale(2,2);
    paint(damage);
    damage.globalCompositeOperation='destination-in';
    damage.drawImage(mask.canvas,0,0);
    damage.restore();
    return damage.canvas;
  }
  function backdrop(sheet,page,x,paint) {
    const t=progress(sheet,page);
    if (t<1) paint(ctx,sheet.intact);
    if (t===1) paint(ctx,sheet.wreck);
    else if (t>0) {
      const layer=fragments(page,t,0,g=>{
        g.translate(-x,-top);
        paint(g,sheet.wreck);
        g.translate(x,top);
      });
      ctx.drawImage(layer,0,0,W*2,(H-top)*2,x,top,W,H-top);
    }
  }
  const ink='#0e0b1d', white='#fff3da';
  const rect=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h);};
  function text(str,x,y,size,color,align='left',max=W) {
    ctx.font='bold '+size+'px monospace';
    ctx.textAlign=align;
    ctx.textBaseline='middle';
    ctx.fillStyle=color;
    ctx.fillText(str,x,y,max);
  }
  const pixels=(str,x,y,color=white)=>drawPixelText(str,x,y,{color,shadow:false});

  // Source tile, first row of pavement inside that tile. The two-pixel
  // inset avoids bleeding between quadrants at fractional display scales.
  const tiles=[
    [clubs,770,514,422], [bars,2,2,446], [bars,770,2,436], [clubs,2,2,420],
    [bars,2,514,422], [bars,770,514,422], [clubs,2,514,428]
  ];
  const top=27, curb=168;
  function scene(i,x) {
    const [sheet,sx,sy,h]=tiles[i];
    backdrop(sheet,i===6 ? Smash.doorway : 2*i,x,(g,img)=>{
      if (i===3) {
        // Stage lip at 160, dance floor at 168.
        strip(g,img,sx,sy,368,x,top,W,133);
        strip(g,img,sx,sy+368,52,x,160,W,8);
      } else strip(g,img,sx,sy,h,x,top,W,curb-top);
      strip(g,img,sx,sy+h,508-h,x,curb,W,H-curb);
      // Cover the moving lights and opening doors along with the old facade.
      if (img===sheet.intact) lightsAndDoors(i,x,img);
    });
  }
  function lightsAndDoors(i,x,img) {
    Entrances.background(i,x,img);
    const t=State.runTime, phase=Music.streetBeat();
    if (i===1 && !State.level.route.refilled) {
      // A small swinging health cross marks the step you walk over.
      const y=119+Math.round(Math.sin(t*4)*2);
      const xx=x+192;
      rect(xx-11,y-6,22,16,'#10131aec');
      rect(xx-8,y,9,3,'#73ffb3'); rect(xx-5,y-3,3,9,'#73ffb3');
      for (let k=0;k<4;k++) rect(xx+3+(k%2)*2,y-3+k*2,4,3,'#ffe65d');
      rect(xx-3,y+10,6,2,'#73ffb3'); rect(xx-1,y+12,2,2,'#73ffb3');
    }
    if (i===3) {
      ctx.save();
      ctx.globalCompositeOperation='lighter';
      for (const [n,xx] of [81,110,160,251,306].entries()) {
        const color=n%2?'#32caff':'#fa38d5';
        const tx=x+xx+Math.sin((phase+n)*Math.PI/4)*46;
        const g=ctx.createLinearGradient(0,65,0,165);
        g.addColorStop(0,color+'68'); g.addColorStop(1,color+'06');
        ctx.fillStyle=g; ctx.beginPath(); ctx.moveTo(x+xx,80);
        ctx.lineTo(tx-26,162); ctx.lineTo(tx+26,162);
        ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }
    if (i===4) {
      // The equalizer is part of the actual black Lambada sign.
      const lights=['#91ff16','#ffd03e','#ff433b','#ff649f','#db33a9','#305aff','#42caff'];
      rect(x+148,85,118,12,'#0b0811');
      for(let k=0;k<7;k++) {
        const n=1+Math.round((Math.sin(Math.floor(phase*4)*2+k*1.76)+1)*2);
        for(let j=0;j<n;j++) rect(x+149+16.7*k,95-j*2.14,14,1.5,lights[k]);
      }
    }
    if (i===6) {
      // The two patterned panels part as you reach the red-lit entrance.
      const gap=Math.round(26*clamp((doorX()-158)/66,0,1));
      if(gap>0) {
        const xx=x+244;
        ctx.save();
        ctx.beginPath();ctx.rect(xx-gap,106,2*gap,56);ctx.clip();
        ctx.drawImage(img,833,175,90,198,xx-26,106,52,56);
        rect(xx-gap,106,2*gap,56,'#f9193840');
        rect(xx-gap,106,1,56,'#ff6569');rect(xx+gap-1,106,1,56,'#ff6569');
        ctx.restore();
      }
    }
  }

  function drawKlaus() {
    if (!ready(clubs.intact)) return;
    backdrop(clubs,12,0,(g,img)=>{
      strip(g,img,770,2,332,0,top,W,129);
      strip(g,img,770,334,94,0,156,W,12);
      strip(g,img,770,428,82,0,curb,W,H-curb);
    });
  }

  // Let each connecting scene spill out over the darker margins of both
  // adjacent buildings. A cached alpha mask keeps window frames crisp and
  // gives the reflected light on the pavement more room to blend.
  const links=[
    [west,2,2,436], [west,770,2,436], [west,2,514,401],
    [west,770,514,401], [east,2,2,437], [east,770,2,437]
  ];
  const overlap=22, cached=[[],[]];
  function crossingArt(i,ruined) {
    const cache=cached[ruined];
    if (cache[i]) return cache[i];
    const [sheet,sx,sy,h]=links[i];
    const img=ruined ? sheet.wreck : sheet.intact;
    const surface=document.createElement('canvas');
    const w=Street.block-W+2*overlap;
    surface.width=w*2; surface.height=(H-top)*2;
    const g=surface.getContext('2d');
    g.imageSmoothingEnabled=false;
    g.scale(2,2);
    strip(g,img,sx,sy,h,0,0,w,curb-top);
    strip(g,img,sx,sy+h,508-h,0,curb-top,w,H-curb);
    g.globalCompositeOperation='destination-in';
    function fade(y,height,inset) {
      const mask=g.createLinearGradient(0,0,w,0);
      const a=inset/w, b=(overlap-1)/w;
      for(const [x,opacity] of [[a,0],[b,1],[1-b,1],[1-a,0]]) {
        mask.addColorStop(x,'rgba(0,0,0,'+opacity+')');
      }
      // destination-in would clear everything outside this strip
      // without a clip, including the other half of the crossing.
      g.save();
      g.beginPath();
      g.rect(0,y,w,height);
      g.clip();
      g.fillStyle=mask;
      g.fillRect(0,y,w,height);
      g.restore();
    }
    fade(0,curb-top,9);
    fade(curb-top,H-curb,0);
    return cache[i]=surface;
  }
  // Both crossings have identical feathered edges. Cut the masked area
  // out of the original before adding the replacement at matching alpha.
  function crossing(i) {
    const amount=progress(links[i][0],2*i+1);
    if (amount===0 || amount===1) return crossingArt(i,amount);
    const before=crossingArt(i,0), after=crossingArt(i,1);
    const pieces=fragments(2*i+1,amount,overlap,g=>g.drawImage(after,0,0,after.width/2,after.height/2));
    if (!blend) blend=surface(before.width,before.height);
    blend.globalCompositeOperation='copy';
    blend.drawImage(before,0,0);
    blend.globalCompositeOperation='destination-out';
    blend.drawImage(mask.canvas,0,0,before.width,before.height);
    blend.globalCompositeOperation='lighter';
    blend.drawImage(pieces,0,0);
    return blend.canvas;
  }
  function reflections(origin) {
    // Tiny waves travel uninterrupted across boundaries. All the light
    // pools are relative to the street, so nothing slides with the camera.
    const time=State.runTime;
    for(let n=Math.floor(origin/21);n<=(origin+W)/21+1;n++) {
      const x=n*21-origin, y=180+(n*17)%39;
      const hue=colors[Math.floor(n*21/Street.block)%7];
      ctx.globalAlpha=.14+.12*Math.sin(time*3+n*6.7);
      rect(x,y,4+n%7,.7,hue);
      rect(x+5,y+2,2,.55,white);
    }
    ctx.globalAlpha=1;
  }
  function drawStreet(cam) {
    if (!ready(bars.intact) || !ready(clubs.intact) || !ready(west.intact) || !ready(east.intact))
      return drawLangstrasseBackdrop(cam,State.level.length-W);
    ctx.save();
    rect(-5,0,W+10,H+5,ink);
    for(let i=0;i<tiles.length;i++) {
      const x=Street.block*i-cam;
      if(x+W>-4 && x<W+4) scene(i,x);
    }
    for(let i=0;i<links.length;i++) {
      const x=Street.block*i+W-overlap-cam, w=Street.block-W+2*overlap;
      if(x+w>-4 && x<W+4) ctx.drawImage(crossing(i),x,top,w,H-top);
    }
    reflections(cam);
    // Add some contrast immediately behind the player and opponents.
    const shadow=ctx.createLinearGradient(0,95,0,188);
    shadow.addColorStop(0,'#08041100'); shadow.addColorStop(.73,'#07031941');
    shadow.addColorStop(1,'#07031900');
    rect(0,95,W,93,shadow);
    ctx.restore();
    return true;
  }
  function chevron(x,y,d,c) {
    for(let j=-4;j<=4;j++) rect(x-d*Math.abs(j),y+j,3,1,c);
  }
  function line(x,y,step,i) {
    rect(x,y,6*step,1,'#575369'); rect(x,y,i*step,1,colors[Math.floor(i)]);
    for(let n=0;n<7;n++) {
      const r=i===n?3:2;
      rect(x+n*step-r,y-r,2*r+1,2*r+1,n<=i?colors[Math.floor(i)]:'#786d84');
      if(i===n) rect(x+n*step-1,y-1,3,3,ink);
    }
    if(!Number.isInteger(i)) {
      rect(x+i*step-2,y-2,5,5,white);
      rect(x+i*step-1,y-1,3,3,ink);
    }
  }
  function hud() {
    if (!State.level?.route) return;
    if (Claus.active()) {
      // Cross the threshold just as Klaus comes onstage.
      if(State.boss.t<.28) rect(0,top,W,H-top,'rgba(21,2,12,'+(1-State.boss.t/.28)+')');
      return;
    }
    // A little red spill before crossing the threshold softens the cut
    // into the dark club, while leaving a stationary walker visible.
    const shade=clamp((doorX()-209)/27,0,1);
    if (shade) rect(0,top,W,H-top,'rgba(21,2,12,'+.78*shade*shade+')');
    const {stop:i,active,total,remaining,refilled,cleared,carHp,carMaxHp}=Street.status();
    const color=i===Roadblock.stop ? '#7ddeff' : colors[i];
    ctx.save();
    // Match the first line of the bus stop sign. Keep the centre of the
    // image free so neon signage and attacks never sit behind a prompt.
    rect(0,27,76,13,'#0e0b1df0');
    line(8,33,10,i);
    const count=active? (total-remaining)+'/'+total : '';
    if (active && i===Roadblock.stop) {
      const ratio=carHp/carMaxHp;
      const tint=ratio>.5?'#66daff':ratio>.25?'#ffb756':'#ff5d70';
      rect(76,27,W-76,13,'#0e0b1df0');
      pixels('VIADUKT',81,30,'#8edbff');
      pixels('POLICE',154,30,remaining?white:'#71ffb1');
      pixels(count,201,30,remaining?'#ffcc65':'#71ffb1');
      pixels('CAR',244,30,carHp?white:'#71ffb1');
      if (carHp) {
        for(let j=0;j<12;j++) {
          const x=274+j*7;
          rect(x,30,6,7,'#3f3655');
          rect(x,30,Math.ceil(6*clamp(ratio*12-j,0,1)),7,tint);
        }
        text(Math.ceil(ratio*100)+'%',381,34,8,tint,'right');
      } else pixels('WRECKED!',274,30,'#71ffb1');
      ctx.restore();
      return;
    }
    const msg=active ? ['','','BOUNCERS','ROCKERS','PICKPOCKETS','RAPPERS'][i] :
      cleared ? 'NEXT' : i===1 ? (refilled?'READY':'RECHARGE') : i===0?'BUS 31':'NEXT';
    const w=active ? 84 : 62;
    rect(W-w,27,w,14,'#0e0b1df0');
    text(msg,W-w+6,34,8,color);
    if(active) pixels(count,W-24,30);
    else chevron(W-10+Math.round(Math.sin(State.runTime*5)),34,1,color);
    ctx.restore();
  }

  // The tour can pan through the same backdrops as a run. Only the
  // viewpoint moves. Combat, hit boxes and the roster stay frozen.
  let page=0, pan=null, autoplay=false, nextAt=0, clubAt=0;
  const outside=()=>State.mode==='TOUR' && page===12 && !!pan;
  function doorX() {
    if (!outside()) return State.player.x-6*Street.block;
    const time=clamp((State.runTime-pan.start)/pan.duration,0,1);
    return 42+194*clamp((time-.44)/.56,0,1);
  }
  function start(i,tour=false,street=false,ride=false) {
    hardResetCampaign();
    startMission(0,tour);
    Night.setPractice(!!(tour || i || street));
    page=i*2+Number(street);
    pan=null;
    autoplay=tour && ride && page!==12;
    clubAt=0;
    nextAt=State.runTime+1.7;
    if(tour || i || street) Bus.skip();
    if(i || street) Street.preview(i,street);
    else if(tour) updateSpawns();
    State.player.onGround=true;
    if(!tour && i===6) Music.play(0);
  }
  const index=()=>Math.floor(page/2);
  const title=()=>page%2 ? streets[index()] : names[index()];
  const task=()=>page===Roadblock.stop*2 ? '4 cops + car' :
    page%2 ? 'To '+names[index()+1] : tasks[index()];
  const description=()=>title()+'. '+task()+'. '+(Smash.previewing()?'After':'Before');
  function viewX() {
    if(!pan || State.mode!=='TOUR') return State.camX;
    const t=clamp((State.runTime-pan.start)/pan.duration,0,1);
    return pan.x+(State.camX-pan.x)*t*t*(3-2*t);
  }
  function walker(p,x) {
    if (!pan || State.mode!=='TOUR') return p;
    return {...p,x:x+(outside()?doorX():42),vx:pan.dir,facing:pan.dir,animT:State.runTime};
  }
  function choose(target,ride=false) {
    target=(target+13)%13;
    const x=viewX(), diff=target-page;
    const slide=Math.abs(diff)===1 && !Claus.active();
    const ruined=Smash.previewing();
    start(Math.floor(target/2),true,!!(target%2),ride);
    // Panning rebuilds the mission, but keep the selected comparison view.
    if (Smash.previewing()!==ruined) Smash.togglePreview();
    if (slide) {
      const duration=(ride?2.9:1.1)+(target===12?1.15:0);
      pan={x,dir:Math.sign(diff),start:State.runTime,duration};
      Entrances.pan(duration);
      nextAt+=duration;
    }
    if (!ride) AudioFX.ui();
  }
  function play() { start(index(),false,!!(page%2)); }
  function voices() {
    autoplay=false;
    pan=null;
    clubAt=0;
    Crew.review(true);
  }
  function back() {
    pan=null;
    autoplay=false;
    hardResetCampaign();
    State.mode='TITLE';
    Music.play(0);
  }
  function toggleRide() {
    if (page===12 && !autoplay) return choose(0,true);
    autoplay=!autoplay;
    nextAt=State.runTime+.35;
  }
  function toggleView() {
    Smash.togglePreview();
    AudioFX.ui();
  }
  function input() {
    if (pan && State.runTime-pan.start>=pan.duration) {
      if(outside()) clubAt=State.runTime;
      pan=null;
    }
    if (tapped('escape')) return back();
    if (tapped('s')) return voices();
    if (tapped('v')) return toggleView();
    if (tapped('arrowleft') || tapped('a')) return choose(page-1);
    if (tapped('arrowright') || tapped('d')) return choose(page+1);
    for(let i=0;i<7;i++) if(tapped(String(i+1))) return choose(i*2);
    if (tapped('enter') || shootTap()) return play();
    if (jumpTap()) return toggleRide();
    if (autoplay && !pan && State.runTime>=nextAt) choose(page+1,true);
  }
  function pointer(x,y) {
    if(y<28 && x>=222) return choose(2*clamp(Math.round((x-235)/22),0,6));
    if(y<28 && x>=151) return toggleView();
    if(y<28 && x<40) return back();
    if(y>=191 && x>=263) return play();
    if(y>=191 && x<64) return choose(page+(x<33?-1:1));
    if(y>=191 && x>=205) return toggleRide();
    if(y>=191 && x>=149) return voices();
    choose(page+(x<W/2?-1:1));
  }
  function drawTour() {
    const i=index(), accent=page===Roadblock.stop*2?'#7ddeff':colors[i];
    ctx.save();
    const fade=outside() ? (doorX()-208)/28 : clubAt ? 1-(State.runTime-clubAt)/.36 : 0;
    if (fade>0) rect(0,top,W,H-top,'rgba(21,2,12,'+clamp(fade,0,1)+')');
    rect(0,0,W,27,ink); rect(0,26,W,1,accent);
    rect(7,6,25,15,'#29233d');
    pixels('ESC',11,10);
    text(title(),41,14,14,white,'left',106);
    const ruined=Smash.previewing(), tint=ruined?'#ffaf66':accent;
    rect(153,5,65,17,ruined?'#45243a':'#29233d');
    rect(155,7,13,13,tint);
    pixels('V',159,10,ink);
    text(ruined?'AFTER':'BEFORE',193,14,10,tint,'center',46);
    line(235,13,22,page/2);
    const y=192;
    rect(0,y,W,H-y,'#0b081af5'); rect(0,y,W,1,accent);
    rect(7,y+6,23,20,'#29233d'); rect(36,y+6,23,20,'#29233d');
    chevron(19,y+16,-1,white); chevron(48,y+16,1,white);
    text(task(),64,y+16,9,accent,'left',81);
    rect(150,y+6,54,20,'#29233d');
    rect(153,y+10,12,12,accent);
    pixels('S',157,y+13,ink);
    text('VOICES',184,y+16,9,white,'center',34);
    rect(209,y+6,50,20,'#29233d');
    text(autoplay?'STOP':'AUTO',238,y+16,9,white,'center');
    if(autoplay) rect(215,y+13,6,6,accent);
    else for(let j=-3;j<=3;j++) rect(215,y+16+j,5-Math.abs(j),1,accent);
    rect(266,y+6,111,20,accent);
    text('PLAY FROM HERE',318,y+16,10,ink,'center');
    chevron(367,y+16,1,ink);
    ctx.restore();
  }
  return {ids,start,play,voices,drawStreet,drawKlaus,hud,description,input,pointer,drawTour,viewX,walker,outside};
})();
