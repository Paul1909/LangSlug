// World positions are measured at the boots. Doors use the same screen-space
// crop as Venues.scene, while the cast and their shadows live in world space.
const Entrances = (() => {
  // Aperture, threshold, leaf crops in locales.png, and landing marks.
  const plans = {
    2: {x:259, top:107, sill:149, width:44, tint:'#d140ff',
      right:[1242,249,88,128], lands:[166,318,223], heights:[17,28,12]},
    3: {tint:'#ffb8ea', lands:[126,88,237,195,268], heights:[22,27,17,24,29]},
    4: {x:177, top:103, sill:163, width:54, tint:'#ff3bba',
      left:[300,742,29,179], lands:[106,264,147], heights:[27,18,33]},
    5: {x:190, top:112, sill:153, width:42, tint:'#ff9e31',
      left:[1107,768,42,123], right:[1149,768,42,123], lands:[116,291,228], heights:[18,30,22]}
  };
  const first=.31, stagger=.68, stride=.43, previewLoop=4.8;
  const unit = n => clamp(n,0,1);
  function ease(n) {
    n=unit(n);
    return n*n*(3-2*n);
  }

  function spawn(stop,variant,f,add) {
    const plan=plans[stop], playing=stop===3;
    const base=stop*Street.block;
    const x=base+(playing ? 90+variant*55 : plan.x);
    const sill=playing ? (variant===2 ? 154 : 160) : plan.sill;
    // Two beats of spacing for each Roxy entrance. In the fight club the
    // next challenger waits behind the door until the previous knockout.
    const wait=playing ? 1.6+variant*.8 : stop===5 && State.mode!=='TOUR' ? first : first+variant*stagger;
    const entry={born:State.runTime, time:0, wait, x, sill, target:base+plan.lands[variant],
      lift:plan.heights[variant], duration:.39+plan.heights[variant]*.004};
    add({type:playing ? 'performer' : 'entrant', kind:f.kind, arena:stop, variant,
      x:x-f.w/2, y:sill-f.h-(playing ? 0 : 9), entering:true, entry, playing, delay:wait});
  }

  function sideDoor(en,porch) {
    const x=en.x+en.w/2;
    en.type='entrant';
    en.entering=true;
    en.entry={born:State.runTime,time:0,wait:.06,porch,x,sill:porch.sill,
      target:x+porch.offset,lift:14,duration:.36};
    en.y=porch.sill-en.h-9;
  }

  // A direct tour link shows the third member in the doorway. On a moving
  // tour the camera arrives just as the first member lands and the next exits.
  const previewStart=first+2*stagger+.26;
  function pan(duration) {
    const atRest=first+stagger+.18;
    for (const en of State.entities) {
      if (en.entering) en.entry.born=State.runTime+duration+previewStart-atRest;
    }
  }
  const clock = entry => State.mode==='TOUR'
    ? (State.runTime-entry.born+previewStart)%previewLoop : entry.time;
  function pose(en) {
    const e=en.entry, stage=en.arena===3;
    const t=clock(e)-e.wait;
    const walk=stage ? 1 : unit(t/stride);
    const jump=unit((t-(stage ? 0 : stride))/e.duration);
    const arc=4*jump*(1-jump);
    const x=e.x+(e.target-e.x)*jump;
    const ground=e.sill-9*(1-walk)+(GROUND_BASE-e.sill)*jump;
    const y=ground-arc*e.lift;
    return {x,y,ground,walk,jump,arc};
  }

  function update(en,p,dt) {
    if (!en.entering) return false;
    const e=en.entry, before=e.time;
    if (en.arena===5 && !before) {
      if (State.entities.some(r=>r.arena===5 && r.alive && r.variant<en.variant)) return true;
      if (en.variant>0) {
        AudioFX.ui();
        caption(en.variant===1?'Round two! Watch out!':'Final round!','GOTTHARD',1.2);
      }
    }
    // Walking opponents wait inside their shops until the doorway is
    // visible. A player pausing at the prior venue never triggers them.
    if (e.porch && !before && e.x>p.x+234) return true;
    e.time+=dt;
    en.delay=Math.max(0,e.wait-e.time);
    if (en.delay) return true;
    if (en.playing) {
      en.playing=false;
      en.type='entrant';
      burst(e.x,e.sill,4,plans[3].tint);
    }
    // Commit to a landing at takeoff. Never track the player in mid-air.
    const launch=e.wait+(en.arena===3 ? 0 : stride);
    const px=p.x+p.w/2;
    if (before<launch && e.time>=launch && Math.abs(e.target-px)<30) {
      e.target=px+(e.target<px ? -38 : 38);
    }
    const {x,y,jump}=pose(en);
    en.x=x-en.w/2;
    en.y=y-en.h;
    if (jump===1) {
      en.type='enemy';
      en.entering=false;
      en.onGround=true;
      en.facing=px<x ? -1 : 1;
      en.vx=en.vy=0;
      en.walkPhase=0;
      en.entry=null;
      AudioFX.land();
      burst(x,GROUND_BASE-1,3,(e.porch || plans[en.arena]).tint);
    }
    return true;
  }

  function draw(en) {
    if (!en.entering) return false;
    if (!en.alive) return true;
    if (en.playing) { Cast.draw(en); return true; }
    const e=en.entry, age=clock(e);
    if (age<e.wait) return true;
    const {x,y,ground,walk,jump,arc}=pose(en);
    const stage=en.arena===3;
    const plan=e.porch || plans[en.arena];
    const scale=stage ? 1 : .54+.28*walk+.18*jump;
    const crouch=stage ? 0 : Math.max(0,1-Math.abs((walk-.92)/.18)-jump*5);
    const dir=Math.sign(e.target-e.x)||-1;
    ctx.save();
    if (State.mode==='TOUR') ctx.globalAlpha*=ease((previewLoop-age)/.4);
    if (walk<1) {
      // The sill and jambs occlude the moving sprite until it clears the door.
      ctx.beginPath();
      ctx.rect(e.x-plan.width/2+3,plan.top,plan.width-6,e.sill-plan.top);
      ctx.clip();
      ctx.globalAlpha*=ease(walk*2.2);
    }
    ctx.fillStyle='#08041499';
    ctx.beginPath();
    ctx.ellipse(x,ground-scale,(en.w*.58-arc*3)*scale,2*scale,0,0,Math.PI*2);
    ctx.fill();
    ctx.translate(Math.round(x),Math.round(y));
    ctx.scale(scale,scale*(1-.13*crouch));
    ctx.rotate(dir*arc*.13);
    // Use the tucked and sprint poses in flight, without activating a hit.
    Cast.draw({...en, x:-en.w/2, y:-en.h, facing:jump===1 ? -1 : dir,
      slam:en.kind==='bouncer' && arc>.3 ? 1 : 0,
      vx:jump===1 ? 0 : dir, walkPhase:walk*4+jump});
    ctx.restore();
    return true;
  }

  function background(stop,x,img) {
    const d=plans[stop];
    if (!d || stop===3) return;
    const actor=State.entities.find(en=>en.arena===stop && en.entering && en.alive);
    if (!actor) return;
    const time=clock(actor.entry);
    const close=first+stagger*(stop===5 && State.mode!=='TOUR' ? 0 : d.lands.length-1)+stride;
    const open=ease((time-.06)/.34)*ease((close+.34-time)/.34);
    if (!open) return;
    const w=d.width, h=d.sill-d.top;
    ctx.save();
    ctx.translate(x+d.x-w/2,d.top);
    // Light from the opening follows the stair treads onto the wet street.
    const mid=w/2;
    const light=ctx.createRadialGradient(mid,h,0,mid,h,38);
    light.addColorStop(0,d.tint+'85');
    light.addColorStop(.6,d.tint+'30');
    light.addColorStop(1,d.tint+'00');
    ctx.globalAlpha=open;
    ctx.globalCompositeOperation='lighter';
    ctx.fillStyle=light;
    ctx.fillRect(mid-38,h,76,38);
    ctx.fillStyle=d.tint+'6e';
    for (let k=0;k<8;k++) {
      const px=mid-15+(k*13)%25, py=170-d.top+3*k;
      ctx.fillRect(px,py,4+k%5,1);
    }
    ctx.globalAlpha=1;
    ctx.globalCompositeOperation='source-over';

    if (stop===4) {
      // Lambada has a narrow, already ajar leaf and a fixed sidelight.
      // Extend the shelves behind the leaf without moving the bar stools.
      ctx.save();
      ctx.translate(15,0);
      ctx.scale(-1,1);
      ctx.drawImage(img,330,742,29,179,0,0,15,h);
      ctx.restore();
    } else {
      ctx.fillStyle='#0d071c';
      ctx.fillRect(0,0,w,h);
      if (stop===5) ctx.drawImage(img,1111,773,72,60,3,3,w-6,22);
      else {
        ctx.drawImage(img,968,259,104,106,3,2,w-6,31);
        ctx.fillStyle='#280745c9';
        ctx.fillRect(3,2,w-6,31);
        ctx.fillStyle='#ff7dfb';
        ctx.fillRect(6,3,w-12,1);
        // Two moving club lights sweep over the back wall.
        for (const side of [-1,1]) {
          const end=mid+side*13*Math.sin(time*5);
          ctx.fillStyle=side<0 ? '#a258ff6b' : '#ff37dd6b';
          ctx.beginPath();
          ctx.moveTo(mid+side*13,4);
          ctx.lineTo(end-5,32); ctx.lineTo(end+5,32); ctx.fill();
        }
      }
    }
    const glow=ctx.createLinearGradient(0,0,0,h);
    glow.addColorStop(0,d.tint+'44');
    glow.addColorStop(.6,'#10062248');
    glow.addColorStop(1,d.tint+'6c');
    ctx.fillStyle=glow;
    ctx.globalAlpha=open;
    ctx.fillRect(0,0,w,h);
    ctx.globalAlpha=1;
    // Compress the original door panels toward their hinges, retaining the
    // handles and light on each moving edge even at small pixel scales.
    const hinge=stop===4 ? 15 : stop===5 ? w/2 : w;
    const span=Math.max(2,Math.round(hinge*Math.cos(open*1.47)));
    for (const side of [-1,1]) {
      const tile=side<0 ? d.left : d.right;
      if (!tile) continue;
      ctx.drawImage(img,...tile,side<0 ? 0 : w-span,0,span,h);
      ctx.fillStyle=d.tint;
      ctx.globalAlpha=.8*open;
      ctx.fillRect(side<0 ? span : w-span-1,1,1,h-1);
      ctx.globalAlpha=1;
    }
    ctx.restore();
  }
  return {spawn,update,draw,background,pan,sideDoor};
})();
