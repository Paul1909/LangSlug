// Scenery sits behind the combat lane. One shot can clip a prop and still
// reach its original target. The level owns every wreck, including on retry.
const Smash = (() => {
  // Per scene: two objects (kind, centre, durability), neon colour, and
  // three impact points on the original background, in logical pixels.
  const places = [
    [['post',128,2],     ['ticket',310,3],   '#85daff', [[130,111],[260,104],[340,75]]],
    [['kebab',41,3],     ['crates',256,2],   '#ffa63c', [[158,117],[200,74],[263,120]]],
    [['jukebox',63,3],   ['crates',266,2],   '#65ff93', [[180,74],[272,104],[325,139]]],
    [['washer',153,3],   ['vending',326,4],  '#6affee', [[137,132],[191,70],[255,95]]],
    [['scooter',94,4],   ['bin',344,2],      '#ff6450', [[263,91],[191,64],[99,121]]],
    [['pinball',42,4],   ['amp',273,3],      '#ff6073', [[166,75],[171,118],[302,81]]],
    [['amp',82,4],       ['speaker',310,3],  '#fb53fc', [[206,59],[109,96],[278,107]]],
    [['speaker',50,3],   ['bin',292,2],      '#d69bff', [[115,90],[186,90],[307,120]]],
    [['cocktail',93,3],  ['jukebox',305,4],  '#ff6bc4', [[208,82],[135,109],[281,115]]],
    [['barrier',24,3],   ['ticket',368,4],   '#6dc9ff', [[188,58],[299,88],[82,119]]],
    [['boombox',107,3],  ['scooter',313,4],  '#ffb641', [[189,81],[255,104],[123,66]]],
    [['flowers',133,2],  ['post',302,3],     '#ff6e99', [[170,101],[217,76],[266,127]]],
    [['cocktail',96,3],  ['speaker',272,4],  '#ffdc85', [[192,64],[290,85],[94,85]]]
  ];
  const walking = new Set([0,1,2,3,5,7,11]);
  // The entrance shares the lounge's coordinates but has no breakable
  // objects of its own. Its wreck is only used in the tour comparison.
  const doorway = places.length;
  const entrance = [null,null,'#ffa55d',[[242,111],[173,82],[303,75]]];
  const hits=[.04,.23,.46];
  const design=page=>page===doorway ? entrance : places[page];
  const origin = page => Math.min(page,doorway-1)*W;
  const palette = {
    post:'#ffd32b',ticket:'#76d6ff',crates:'#66ffac',vending:'#ff6558',
    washer:'#99fff8',amp:'#ffcb74',jukebox:'#fd75e9',speaker:'#ab87ff',
    flowers:'#ff5580',barrier:'#ff7137',scooter:'#00e8c1',kebab:'#ff9f2a',
    pinball:'#fe7cc8',bin:'#c5dbfe',cocktail:'#fd57ae',boombox:'#ffe255'
  };
  function create() {
    const props=[];
    places.forEach(([left,right],page)=>{
      for(const [kind,cx,max] of [left,right]) {
        const [w,h]=Furniture.sizes[kind];
        props.push({kind,page,x:origin(page)+cx-Math.floor(w/2),y:GROUND_BASE-h,w,h,
          hp:max,max,flash:0,meter:0});
      }
    });
    return {props, pending:new Set(), timers:Array(places.length+1).fill(null), fragments:[],
      preview: State.mode==='TOUR' && new URLSearchParams(location.search).get('ruins')==='1'};
  }
  const current=()=>State.level.smash;
  const previewing=()=>State.mode==='TOUR' && current().preview;
  function togglePreview() {
    if (State.mode==='TOUR') current().preview=!current().preview;
  }
  const progress=page=>previewing() ? 1 : (current().timers[page] || 0);
  const inRoom=(page,inside)=>inside ? page===12 : page!==12;
  const onScreen=(p,cam)=>p.x+p.w>cam && p.x<cam+W;
  const hittable=p=>!State.level.train && p.hp>0 && inRoom(p.page,Claus.active()) && onScreen(p,State.camX);

  // Big coloured fragments bounce on the kerb. Each object throws a few
  // unique pieces too, such as letters, vinyl, petals or soap bubbles.
  function scatter(x,y,color,n,kind,inside) {
    const pieces=current().fragments;
    const theme=kind==='post'?'mail':kind==='ticket'?'stub':kind==='washer'?'foam':
      kind==='flowers'?'petal':['amp','boombox','speaker','jukebox'].includes(kind)?'disc':'chip';
    for (let i=0;i<n;i++) {
      const type=i%2 ? 'chip' : theme;
      const float=type==='foam'||type==='petal';
      const life=rand(.65,1.22);
      pieces.push({x:x+rand(-6,6),y:y+rand(-4,4),type,inside,
        vx:rand(-67,67),vy:rand(-118,-43),ay:float ? 90 : 310,
        size:Math.floor(rand(2,5)),angle:rand(0,6),spin:rand(-9,9),
        color:i%4===1?'#faebc9':i%4===3?'#625678':color,t:life});
    }
  }

  function damage(p,amount) {
    if (!(amount>0) || !p.hp) return;
    p.hp=Math.max(0,p.hp-amount);
    p.flash=.10;
    p.meter=.74;
    const x=p.x+p.w/2, y=p.y+p.h*.48, tint=palette[p.kind];
    if (p.hp>0) {
      burst(x,y,4,tint);
      AudioFX.dent();
      return;
    }
    State.missionStats.sceneryDestroyed++;
    addScore(50*p.max,x-9,p.y-6);
    AudioFX.smash(p.kind);
    // Only the player breaking the last object can earn a collapse.
    const {props,pending}=current();
    if (!props.some(other=>other.page===p.page && other.hp>0)) pending.add(p.page);
    scatter(x,y,tint,14,p.kind,p.page===12);
    burst(x,y,6,tint);
    State.shake=Math.max(State.shake,1.6);
  }

  // Remember hits on the projectile itself, including a returning slipper,
  // a dachshund crossing the lane twice, and the shards from the same bottle.
  function strike(shot,box,amount=shot.damage) {
    // Save scenery hits for a fresh press, a crouching attack or a special.
    // Each projectile remembers how it was fired, even after Z is released.
    if(shot.smash===false) return;
    for(const p of current().props) {
      if (!hittable(p) || shot.hitProps?.has(p) || !aabb(p,box)) continue;
      if (!shot.hitProps) shot.hitProps=new Set();
      shot.hitProps.add(p);
      damage(p,amount);
    }
  }
  function blast(x,y,r,amount) {
    for(const p of current().props) {
      if (!hittable(p)) continue;
      const dx=x-clamp(x,p.x,p.x+p.w), dy=y-clamp(y,p.y,p.y+p.h);
      if (dx*dx+dy*dy<=r*r) damage(p,amount);
    }
  }

  function ready(page) {
    // Keep the refill, doorways and boss attack cues visible until their
    // encounter is over, even if the player broke both objects early.
    if (page===2) return State.level.route.refilled;
    if (page===12) return Claus.active() && !State.boss.alive;
    return walking.has(page) || page < State.level.route.next*2;
  }
  function advance(page,dt) {
    const {timers}=current();
    const last=timers[page], t=timers[page]=Math.min(1,last+dt);
    const shown=inRoom(page,Claus.active());
    const [, ,tint,points]=design(page);
    if (shown) {
      for(let i=0;i<3;i++) {
        const at=hits[i];
        if (last>=at || t<at) continue;
        const x=origin(page)+points[i][0], y=points[i][1];
        if (x<State.camX-25 || x>State.camX+W+25) continue;
        const big=!walking.has(page) && page!==doorway;
        if (!i) AudioFX.collapse(big);
        else if (i===1) AudioFX.glass();
        State.shake=Math.max(State.shake,i ? 2 : big ? 5 : 3);
        scatter(x,y,tint,15,page===3?'washer':page===11?'flowers':null,page===12);
      }
    }
  }
  function update(dt) {
    const {timers,props,fragments,pending}=current();
    for (const page of pending) {
      if (!ready(page)) continue;
      timers[page]=0;
      pending.delete(page);
    }
    for(const p of props) {
      if(p.flash>0) p.flash-=dt;
      if(p.meter>0) p.meter-=dt;
    }
    for(let i=0;i<timers.length;i++) if (timers[i]!==null && timers[i]<1) advance(i,dt);
    for(let i=fragments.length-1;i>=0;i--) {
      const f=fragments[i];
      f.t-=dt;
      if (f.t<=0 || f.inside!==Claus.active()) { fragments.splice(i,1); continue; }
      f.angle+=f.spin*dt;
      f.x+=f.vx*dt;
      f.vy+=f.ay*dt;
      f.y+=f.vy*dt;
      if(f.y>GROUND_BASE-1) {
        f.y=GROUND_BASE-1;
        f.vy*=-.34;
        f.vx*=.57;
        f.spin*=.5;
      }
    }
  }

  const rect=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h);};
  function fragment(f) {
    ctx.save();
    ctx.translate(Math.round(f.x),Math.round(f.y));
    ctx.globalAlpha*=Math.min(1,f.t*4);
    ctx.rotate(f.angle);
    if(f.type==='mail') {
      rect(-4,-3,9,7,'#3f234a');rect(-3,-2,7,5,'#fff7d7');
      for(let i=-2;i<=2;i++) rect(i,1-Math.abs(i),1,1,'#eb6161');
    } else if(f.type==='stub') {
      rect(-2,-3,4,7,'#c9faff'); rect(-2,-2,4,2,'#3474c2');rect(-1,1,2,1,'#557195');
    } else if(f.type==='disc') {
      rect(-3,-2,7,5,'#100e27');rect(-2,-3,5,7,'#100e27');
      rect(-1,-1,3,3,f.color); rect(-2,-2,2,1,'#ffd5fb');
    } else if(f.type==='foam') {
      rect(-2,-2,5,5,'#43eeff60');rect(-1,-2,2,1,'#ffffff');rect(1,2,1,1,'#85fff4');
    } else if(f.type==='petal') {
      rect(-2,-1,4,2,f.color);rect(0,-2,2,2,'#ffaea2');
    } else {
      rect(-1,-1,f.size,f.size-1,f.color);
      rect(-1,-2,f.size-1,1,'#ffffffac');
    }
    ctx.restore();
  }
  // The backdrop breaks outward from the very same points that shed
  // debris. The tail of the animation catches the far corners and kerb.
  function reveal(g,page,t) {
    const points=design(page)[3];
    if(t>.55) rectMask(g,clamp((t-.55)/.39,0,1));
    for (let i=0;i<points.length;i++) {
      const age=t-hits[i];
      if (age<=0) continue;
      const [x,y]=points[i], radius=14+age*208;
      const hole=g.createRadialGradient(x,y,0,x,y,radius);
      hole.addColorStop(0,'#fff');
      hole.addColorStop(.64,'#fff');
      hole.addColorStop(1,'#ffffff00');
      g.fillStyle=hole;
      g.fillRect(x-radius,y-radius,2*radius,2*radius);
    }
  }
  function rectMask(g,alpha) {
    g.globalAlpha=alpha;
    g.fillStyle='#fff';
    g.fillRect(-W,0,W*3,H);
    g.globalAlpha=1;
  }
  function fallout(page,t) {
    const [, ,tint,points]=design(page);
    for(let i=0;i<3;i++) {
      const x=origin(page)+points[i][0], y=points[i][1];
      const age=t-hits[i];
      if(age<0) continue;
      if(age<.26) {
        // Brief local light through the shattering masonry, behind actors.
        const r=14+age*135;
        const glow=ctx.createRadialGradient(x,y,0,x,y,r);
        glow.addColorStop(0,'#fff7d2');glow.addColorStop(.35,tint+'b8');glow.addColorStop(1,tint+'00');
        ctx.globalAlpha=1-age/.26;
        rect(x-r,y-r,r*2,r*2,glow);
        ctx.globalAlpha=1;
      }
      // Faulty neon sputters occasionally even when retracing your steps.
      const pulse=(State.runTime*.61+i*.29+page*.13)%1;
      if (pulse<.11) {
        for(let j=0;j<4;j++) {
          const dx=Math.round((j-1.5)*pulse*62), dy=Math.round((10+j*3)*pulse*7);
          rect(x+dx,y+dy,1,2,j===1?'#fff9ca':tint);
        }
      }
    }
  }
  function draw(cam,inside) {
    const {props,timers,fragments}=current();
    const ruined=previewing();
    ctx.save();
    for(let i=0;i<timers.length;i++) {
      if(!inRoom(i,inside) || origin(i)+W<cam || origin(i)>cam+W) continue;
      if(ruined || timers[i]!==null) fallout(i,progress(i));
    }
    for(const p of props) {
      if(!inRoom(p.page,inside) || !onScreen(p,cam)) continue;
      Furniture.draw(ruined ? {...p,hp:0} : p);
      if(p.hp && !ruined) {
        const x=p.x+Math.floor(p.w/2), y=p.y-5;
        if (p.meter>0) {
          rect(x-10,y,20,4,'#170e26');rect(x-9,y+1,18,2,'#562239');
          rect(x-9,y+1,Math.ceil(18*p.hp/p.max),2,'#ffcc58');
        } else if ((State.runTime+p.x*.019)%2.4<.18) {
          rect(p.x+2,y+6,7,1,'#fff9ce');rect(p.x+5,y+3,1,7,'#fff9ce');
        }
      }
    }
    for(const f of fragments) fragment(f);
    ctx.restore();
  }
  return {create,update,draw,progress,strike,blast,previewing,togglePreview,doorway,reveal};
})();
