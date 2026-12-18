// Ticket inspectors. Positions and attack tells follow the actual roof edges.
// The three attacks lock on at the whistle, before the player has to react.
const Inspectors = (() => {
  const styles = [
    {move:'rush', hp:17, pace:95, range:97, warn:.47, force:73, color:'#ffbc49', call:'JUMP!'},
    {move:'grab', hp:14, pace:104, range:128, warn:.43, force:82, color:'#ff6c98', call:'MOVE!'},
    {move:'scan', hp:15, pace:74, range:146, warn:.61, force:59, color:'#5af0ff', call:'DUCK!'}
  ];
  const center = a => a.x+a.w/2;
  const safe = (deck,x) => clamp(x,deck.left+10,deck.right-10);

  function spawn(x,dir,variant=0) {
    const style=styles[variant];
    const hp=Math.round(style.hp*difficultyConfig().enemyHp);
    const e={
      type:'enemy', kind:'inspector', variant, move:style.move,
      x, y:GROUND_BASE-34,w:18,h:34,facing:dir, vx:0,vy:0,
      alive:true,onGround:true,hp,maxHp:hp,score:400,
      deck:Train.deckAt(x+9),walkPhase:0,animT:0,hurtT:0,windup:0,
      action:'pursue',elapsed:0, duration:0
    };
    if(e.deck) e.x=safe(e.deck,center(e))-e.w/2;
    State.entities.push(e);
    return e;
  }

  function phase(e,action,duration) {
    e.action=action;
    e.elapsed=0;
    e.duration=duration;
    e.windup=action==='windup' ? duration : 0;
    e.onGround=action!=='leap' && action!=='cross';
    e.vx=0;
  }

  // Every pass or scanner sweep gets a single contact check. A genuine jump
  // or duck gets a counter window. Simply being out of range is safe too.
  function contact(e,p,high=false) {
    if(e.attempted || p.invuln>0 || !p.alive) return;
    e.attempted=true;
    const height=GROUND_BASE-(high ? 25 : 13);
    if(p.y<=height && p.y+p.h>=height) {
      if(Train.shove(e.facing,styles[e.variant].force)) {
        burst(center(p),height,9,styles[e.variant].color);
      }
    } else if(!p.onGround || p.crouch) Night.dodge(e,p);
  }

  function chase(e,p,dt,style,cfg) {
    const dx=center(p)-center(e), d=Math.abs(dx);
    const dir=e.facing=Math.sign(dx)||e.facing;
    const here=e.deck, there=Train.deckAt(center(p));
    // If the player makes it over a coupling, follow with a separate vault.
    const across=there && (there.left>=here.right || there.right<=here.left);
    if(across && Math.abs(safe(here,center(p))-center(e))<3) {
      e.from=center(e);e.end=safe(there,dir>0 ? there.left+18 : there.right-18);
      e.landing=there;
      phase(e,'cross',.42);
      return;
    }
    // Stagger windups so the correct response is always readable.
    const busy=State.entities.some(a=>a!==e && a.alive && a.kind==='inspector' &&
      ['windup','dash','leap','sweep'].includes(a.action));
    if(!across && !busy && d<=style.range && p.alive && !e.shove) {
      e.end=safe(here,center(p)+dir*(e.move==='rush'?29:0));
      e.attempted=false;
      phase(e,'windup',style.warn*cfg.fireDelay);
      AudioFX.ui();
      return;
    }
    // Keep the next inspector a step behind their partner.
    const blocked=State.entities.some(a=>a!==e && a.kind==='inspector' && a.alive && a.onGround &&
      (center(a)-center(e))*dir>0 && (center(a)-center(e))*dir<24);
    const walking=across || (!blocked && d>(busy?52:20));
    e.vx=walking ? style.pace*dir*cfg.enemySpeed : 0;
    e.walkPhase+=Math.abs(e.vx)*dt*.18;
    e.x=safe(here,center(e)+e.vx*dt)-e.w/2;
  }

  function update(e,p,dt) {
    if(!e.alive || !p?.alive) return;
    const cfg=difficultyConfig(), style=styles[e.variant];
    if(!e.deck) e.deck=Train.deckAt(center(e))||Train.deckAt(center(p));
    if(!e.deck) return;
    if(e.onGround) e.x=safe(e.deck,center(e))-e.w/2;
    if(e.shove) {
      e.y=GROUND_BASE-e.h;
      phase(e,'recover',.32);
      return;
    }
    if(e.action==='pursue') return chase(e,p,dt,style,cfg);
    e.elapsed+=dt;
    const t=Math.min(1,e.elapsed/e.duration);
    if(e.action==='windup') {
      e.windup=e.duration-e.elapsed;
      if(t<1)return;
      e.from=center(e);
      if(e.move==='rush') {
        phase(e,'dash',Math.max(.14,Math.abs(e.end-e.from)/(312*cfg.enemySpeed)));
        AudioFX.slash();
      } else if (e.move==='grab') {
        phase(e,'leap',.40);
        AudioFX.jump();
      } else {
        phase(e,'sweep',.16);
        AudioFX.dent();
      }
      return;
    }
    if(e.action==='recover') {
      if(t===1) phase(e,'pursue',0);
      return;
    }
    if(e.action==='sweep') {
      const dx=(center(p)-center(e))*e.facing;
      if(dx>=-4 && dx<=style.range) contact(e,p,true);
    } else {
      e.x=e.from+(e.end-e.from)*t-e.w/2;
      if(e.action==='dash') {
        if(Math.abs(center(p)-center(e)-e.facing*5)<=17) contact(e,p);
      } else {
        e.y=GROUND_BASE-e.h-4*t*(1-t)*(e.action==='cross'?34:45);
        if(t===1) {
          if(e.action==='cross') {
            e.deck=e.landing;
            phase(e,'pursue',0);
            return;
          }
          if(Math.abs(center(p)-e.end)<24) contact(e,p);
          AudioFX.land();
          burst(e.end,GROUND_BASE-1,7,style.color);
        }
      }
    }
    if(t===1) phase(e,'recover',.61*cfg.fireDelay);
  }

  // Use the same face, body proportions and boot anchor as the street cast.
  // Tailor two uniforms on the sprite grid once, before posing the limbs.
  const idle=new Image(), ticket=new Image();
  idle.src='assets/patrons-a.webp';
  ticket.src='assets/patrons-b.webp';
  const costumes=new Map();
  const navy='#16203e', ink='#100f29', red='#ec2948', white='#f5f8ff';
  function suit(variant,raised) {
    const key=variant*2+Number(raised);
    if(costumes.has(key)) return costumes.get(key);
    const img=raised?ticket:idle;
    if(!img.complete || !img.naturalWidth) return null;
    const [sx,sy,sw,sh,w,h]=raised?[1163,62,364,660,66,111]:[1166,6,367,795,60,108];
    const c=document.createElement('canvas');
    c.width=w+2;c.height=h+2;
    const g=c.getContext('2d');
    const rect=(x,y,w,h,col)=>{g.fillStyle=col;g.fillRect(x,y,w,h);};
    const shape=(col,...xy)=>{
      g.fillStyle=col;g.beginPath();
      for(let i=0;i<xy.length;i+=2)g.lineTo(xy[i],xy[i+1]);
      g.closePath();g.fill();
    };
    const badge=(x,y,size)=>{
      g.save();g.translate(x,y);
      rect(-size,-size,2*size,2*size,red);
      rect(-size*.70,-size*.19,size*1.4,size*.38,white);
      rect(-size*.19,-size*.70,size*.38,size*1.4,white);
      g.restore();
    };
    const accent=styles[variant].color;
    const blue=['#233762','#29325d','#134263'][variant];
    g.save();
    g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
    g.translate(1,1);g.scale(w/sw,h/sh);g.translate(-sx,-sy);
    if(raised) {
      g.beginPath();
      for(const pt of [[1180,62],[1180,259],[1210,345],[1210,456],[1190,544],[1158,630],[1158,722],[1536,722],[1536,62]]) g.lineTo(...pt);
      g.closePath();g.clip();
    }
    g.drawImage(img,sx,sy,sw,sh,sx,sy,sw,sh);
    // Navy suit with a red tie, brass piping, epaulettes and white collar.
    g.globalCompositeOperation='source-atop';
    if(raised) {
      shape(blue,1308,237,1346,229,1415,255,1474,284,1459,340,1322,306,1330,266);
      shape(navy,1295,308,1442,343,1410,443,1270,393);
      shape(blue,1292,366,1415,403,1414,436,1280,391);
      shape(white,1350,226,1392,240,1423,241,1390,296);
      shape(red,1384,250,1409,252,1400,270,1404,305,1390,320,1379,300,1391,268);
      shape(accent,1412,290,1454,302,1452,310,1411,299);
      badge(1298,254,16);badge(1401,107,14);
      shape(red,1327,142,1372,121,1420,110,1425,122,1375,132,1324,157);
      // A red and cream travel pass raised above the cap.
      shape('#fff4da',1255,73,1299,64,1296,151,1266,155,1260,122,1248,113);
      shape(red,1253,71,1301,62,1299,82,1250,91);
      for(let x=1270;x<1294;x+=7)rect(x,128,4,15,ink);
      rect(1265,95,23,6,ink);
      shape(ink,1419,364,1474,329,1482,368,1453,408,1395,418);
    } else {
      shape(blue,1212,224,1282,192,1366,213,1416,197,1467,226,1483,285,1379,275,1348,263,1274,278,1254,242);
      shape(navy,1270,278,1320,267,1348,271,1342,314,1318,321,1305,336,1325,368,1273,403);
      shape(blue,1270,404,1306,355,1395,343,1440,375,1477,416);
      shape(white,1291,184,1358,200,1388,185,1370,245);
      shape(red,1342,202,1379,202,1373,219,1391,274,1373,297,1357,276,1357,219);
      rect(1392,238,59,13,accent);rect(1402,251,42,6,white);
      shape(red,1256,93,1316,49,1364,43,1369,54,1324,61,1260,107);
      badge(1330,34,18);badge(1219,264,21);
    }
    g.restore();
    // Ticket scanner with illuminated screen and a printed receipt.
    const x=raised?47:39,y=raised?53:41;
    rect(x+2,y-4,8,6,white);
    rect(x+3,y-3,5,1,navy);
    rect(x,y,12,15,ink);rect(x+1,y+1,10,12,'#394c6e');
    rect(x+2,y+2,8,7,'#15213d');
    rect(x+3,y+3,6,4,accent);rect(x+3,y+3,6,1,white);
    rect(x+3,y+10,2,2,red);rect(x+7,y+10,2,2,'#90efd8');
    costumes.set(key,c);
    return c;
  }

  function tell(e,x,style) {
    const dir=e.facing, neon=style.color;
    const mark=e.move==='scan'?x+dir*style.range:e.end;
    const y=GROUND_BASE-(e.move==='scan'?25:2);
    if(e.action==='windup'){
      ctx.fillStyle=ink;
      ctx.fillRect(x-19,e.y-20,38,13);
      ctx.fillStyle=neon;
      ctx.fillRect(x-18,e.y-10,36*e.windup/e.duration,2);
      ctx.font='bold 8px monospace';
      ctx.textBaseline='alphabetic';ctx.textAlign='center';
      ctx.fillText(style.call,x,e.y-12);
    }
    if(e.move==='grab' && (e.windup>0 || e.action==='leap')) {
      ctx.fillStyle=neon;
      for (const side of [-1,1]) {
        ctx.fillRect(mark+side*23,y-3,2,5);
        ctx.fillRect(mark+side*16-6,y,12,2);
      }
      ctx.fillRect(mark-4,y,9,2);ctx.fillRect(mark,y-4,1,6);
    } else if(e.move==='scan' && e.action==='sweep') {
      ctx.fillStyle='#57e7ff77';ctx.fillRect(x,y-3,mark-x,7);
      ctx.fillStyle=white;ctx.fillRect(x,y,mark-x,1);
      for(let n=1;n<6;n++) {
        const at=x+dir*(n-1+e.elapsed/e.duration)*style.range/5;
        ctx.fillRect(at,y-4,1,9);
      }
    } else if(e.windup>0) {
      ctx.fillStyle=neon;
      for(let i=10;i<Math.abs(mark-x);i+=8)ctx.fillRect(x+dir*i,y,dir*4,1);
      ctx.fillRect(mark-1,y-2,2,5);
    }
  }

  function draw(e) {
    if(!e.alive && !(e.deadT>0))return true;
    const x=Math.round(center(e)),foot=Math.round(e.y+e.h);
    const style=styles[e.variant];
    const raised=e.alive && e.action!=='pursue' && e.action!=='recover';
    const tile=suit(e.variant,raised);
    if(!tile) return false;
    const walking=e.alive && e.vx!==0 && !raised;
    const step=walking ? Math.sin(e.walkPhase) : 0;
    ctx.save();
    ctx.fillStyle='#0f081f88';
    ctx.beginPath();ctx.ellipse(x,GROUND_BASE,10,2,0,0,Math.PI*2);ctx.fill();
    if(raised) tell(e,x,style);
    ctx.translate(x,foot);
    ctx.scale(e.facing,1);
    if(!e.alive) {
      const progress=clamp(1-e.deadT/.46,0,1);
      ctx.globalAlpha=clamp(e.deadT*4,0,1);
      ctx.translate(-5*progress,(GROUND_BASE-foot-5)*progress-12*Math.sin(progress*Math.PI));
      ctx.rotate(-progress*Math.PI/2);
    } else {
      if(e.action==='dash') {
        ctx.fillStyle=style.color;
        for(let i=0;i<3;i++)ctx.fillRect(-28+4*i,-22+6*i,14,1);
      }
      const lean=e.hurtT>.065 ? -.13 : e.action==='windup' ? -.12 :
        e.action==='dash' ? .32 : e.action==='leap' ? .20 : .045*step;
      ctx.rotate(lean);
      if(e.hurtT>.075)ctx.filter='brightness(1.85)';
    }
    ctx.imageSmoothingEnabled=false;
    ctx.scale(1/3,1/3);
    const w=tile.width,h=tile.height;
    if(!walking) ctx.drawImage(tile,-w/2,1-h);
    else {
      // Head, tie and scanner stay anchored while each boot swings.
      const top=70;
      ctx.translate(0,-Math.abs(step)*1.2);
      ctx.drawImage(tile,0,0,w,top+2,-w/2,1-h,w,top+2);
      for(let side=0;side<2;side++) {
        ctx.save();
        ctx.translate(0,top+1-h);ctx.rotate((2*side-1)*step*.24);
        ctx.drawImage(tile,side*w/2,top,w/2,h-top,(side-1)*w/2,0,w/2,h-top);
        ctx.restore();
      }
    }
    ctx.restore();
    return true;
  }
  return {spawn,update,draw};
})();
