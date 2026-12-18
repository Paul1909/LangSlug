// The street, club and stage all share the same foot anchor and facing convention.
const Cast = (() => {
  const load = name => {
    const art = new Image();
    art.src = 'assets/' + name + '.webp';
    return art;
  };
  const idle = load('patrons-a'), action = load('patrons-b'), acts = load('artists');
  const doors=load('doors'), thugs=load('thugs');
  const melee=load('melee'), duo=load('duo'), mcs=load('gotthard');
  // Tight source bounds measured from the silhouette, without the atlas gutters.
  // Fit the body at the boots, independently of the actor's collision rectangle.
  const standing = 36, guardHeight = 38;
  const pose = (art,x,y,w,h,width,height=standing,pivot=.5,hip=0,dir=1,clip=null) =>
    ({art,x,y,w,h,width,height,pivot,hip,dir,clip});
  const bruisers = [
    [pose(thugs,57,6,279,558,20,standing,.48,.66), pose(thugs,9,604,363,415,27,31,.42)],
    [pose(thugs,437,21,261,542,20,standing,.50,.65), pose(thugs,378,618,377,398,29,31,.43)],
    [pose(thugs,817,5,286,562,20,standing,.50,.67), pose(thugs,761,610,385,409,28,31,.45)],
    [pose(thugs,1217,4,267,558,20,standing,.49,.66), pose(thugs,1158,611,371,405,29,31,.41)]
  ];

  // Interleaved limbs need a mask in sheet coordinates, before any scaling.
  const seams = [
    [[0,0],[0,752]],
    [[422,0],[422,270],[391,340],[391,400],[405,494],[405,518],[374,540],[374,752]],
    [[795,0],[795,359],[716,585],[716,752]],
    [[1180,0],[1180,259],[1210,345],[1210,456],[1190,544],[1158,630],[1158,752]],
    [[1536,0],[1536,752]]
  ];
  const lane = i => seams[i].concat(seams[i+1].slice().reverse());
  const boot = [[398,560],[398,817],[354,876],[354,1024]];
  const regulars = {
    pusher: [[
      pose(idle,7,75,354,726,20,standing,.49,.68),
      pose(action,10,190,396,532,26,31,.47,0,1,lane(0))
    ]],
    police: [[
      pose(idle,1166,6,367,795,20,standing,.50,.65),
      pose(action,1163,62,364,660,22,37,.52,0,1,lane(3))
    ]],
    bouncer: [
      [pose(idle,747,8,410,793,21,guardHeight,.50,.62),
       pose(action,726,231,470,491,27,29,.50,0,1,lane(2))],
      [pose(doors,21,6,336,555,22,guardHeight,.51,.66),
       pose(doors,9,621,371,396,28,32,.48,0,1,boot.concat([[0,1024],[0,560]]))],
      [pose(doors,433,7,304,554,22,guardHeight,.47,.65),
       pose(doors,376,592,407,425,30,32,.46,0,1,boot.concat([[800,1024],[800,560]]))]
    ],
    pickpocket: [
      [pose(idle,363,20,376,781,20,standing,.52,.66),
       pose(action,396,78,378,644,23,33,.53,0,1,lane(1))],
      [pose(doors,823,23,273,537,20,standing,.50,.65),
       pose(doors,802,626,325,391,26,32,.52)],
      [pose(doors,1199,6,282,555,20,standing,.51,.66),
       pose(doors,1168,598,360,423,27,32,.50)]
    ],
    thug: bruisers
  };
  // Roxy keeps its instruments. Gotthard has a separate windup and
  // contact pose for each attack, anchored to the supporting foot.
  const band = {
    rocker: [
      pose(acts,26,13,355,493,23,standing,.50,.70,-1),
      pose(acts,406,21,347,483,23,standing,.47,.69),
      pose(acts,786,12,348,492,23,standing,.50,.72),
      pose(acts,1187,18,319,488,22,standing,.47,.75),
      pose(acts,17,521,337,492,23,standing,.52,.69)
    ]
  };
  const rappers=[
    [pose(mcs,78,0,259,398,23,36,.5,.65,-1),
     pose(mcs,466,24,284,371,25,34,.49),
     pose(mcs,844,24,397,371,35,33,.43)],
    [pose(mcs,60,413,288,392,23,36,.50,.65),
     pose(mcs,436,480,311,324,27,28,.47),
     pose(mcs,790,510,452,293,39,25,.41)],
    [pose(mcs,62,830,288,416,23,36,.54,.64),
     pose(mcs,449,831,258,417,22,36,.48),
     pose(mcs,818,830,425,319,36,27,.40)]
  ];
  // Guard, straight punch, front kick. Each pivot keeps the supporting
  // foot under the character and the fist/toe at the gameplay reach.
  const fighters={
    lucky:[pose(duo,360,326,230,303,28,40,.50,.67),
           pose(duo,626,330,295,299,37,39,.42),
           pose(duo,990,326,249,302,32,40,.30)],
    uli:[pose(duo,330,942,242,305,26,35,.50,.65),
         pose(duo,610,942,293,305,36,35,.41),
         pose(duo,986,937,244,310,29,35,.28)],
    marco:[pose(melee,35,730,270,350,26,36,.50,.65),
           pose(melee,342,733,377,344,37,35,.42),
           pose(melee,752,730,310,354,31,36,.30)],
    bibi:[pose(melee,40,1086,260,354,25,34,.52,.65),
          pose(melee,335,1092,380,348,37,33,.43),
          pose(melee,741,1086,311,354,31,34,.32)]
  };
  const rats = [
    [pose(idle,75,822,635,202,22,7,.37),pose(action,88,766,597,216,20,7,.37)],
    [pose(idle,805,816,660,204,22,7,.37),pose(action,804,770,649,216,21,7,.37)]
  ];

  // Rasterize each pose once on the same pixel grid, at any viewport size.
  // This keeps outline weight and fine fabric detail consistent across sheets.
  const density=3;
  function raster(frame) {
    const {art,x,y,w,h,width,height,clip}=frame;
    const tile=document.createElement('canvas');
    tile.width=width*density+2;
    tile.height=height*density+2;
    const g=tile.getContext('2d');
    g.save();
    g.imageSmoothingEnabled=true;
    g.imageSmoothingQuality='high';
    g.translate(1,1);
    g.scale(width*density/w,height*density/h);
    if (clip) {
      g.beginPath();
      for (const [u,v] of clip) g.lineTo(u-x,v-y);
      g.closePath();
      g.clip();
    }
    g.drawImage(art,x,y,w,h,0,0,w,h);
    g.restore();

    // Suppress the faint sheet matte without reading back pixels. This also
    // works for a local file opened without a web server.
    g.globalCompositeOperation='destination-in';
    g.drawImage(tile,0,0);
    g.globalCompositeOperation='source-over';
    g.drawImage(tile,0,0);
    const ink=document.createElement('canvas');
    ink.width=tile.width;
    ink.height=tile.height;
    const pen=ink.getContext('2d');
    for (const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1]]) pen.drawImage(tile,dx,dy);
    pen.globalCompositeOperation='source-in';
    pen.fillStyle='#140d22';
    pen.fillRect(0,0,ink.width,ink.height);
    pen.globalCompositeOperation='source-over';
    pen.drawImage(tile,0,0);
    return ink;
  }

  function sprite(frame,stride,lean) {
    const {pivot,hip,dir}=frame;
    const art=frame.tile || (frame.tile=raster(frame));
    const w=art.width,h=art.height;
    const split=Math.round(1+(w-2)*pivot);
    ctx.save();
    ctx.imageSmoothingEnabled=false;
    ctx.scale(dir/density,1/density);
    ctx.translate(-split,1-h);
    if (!hip || !(stride || lean)) {
      ctx.drawImage(art,0,0);
    } else {
      // Two planted legs and a small shoulder lean. Walking never swaps
      // in the much lower sprint pose, which only appears during a move.
      const joint=Math.round(h*hip), overlap=Math.round(h*.03);
      for (const side of [-1,1]) {
        const left=side<0 ? 0 : split, width=side<0 ? split : w-split;
        ctx.save();
        ctx.translate(split,joint-Math.max(0,side*stride)*h*.035);
        ctx.rotate(side*stride*.19);
        ctx.drawImage(art,left,joint-overlap,width,h-joint+overlap,
          left-split,-overlap,width,h-joint+overlap);
        ctx.restore();
      }
      ctx.translate(split,joint);
      ctx.rotate(lean*dir);
      ctx.drawImage(art,0,0,w,joint+overlap,-split,-joint,w,joint+overlap);
    }
    ctx.restore();
  }

  function drawFighter(id,index,x,foot,dir,crouch=false,stride=0) {
    const f=fighters[id]?.[index];
    if (!f || !f.art.complete || !f.art.naturalWidth) return false;
    ctx.save();
    ctx.translate(x,foot);
    ctx.scale(dir,1);
    if (crouch) {
      // Fold the legs under the torso, keeping the normal attack reach.
      const tile=f.tile || (f.tile=raster(f));
      const w=tile.width,h=tile.height,top=Math.round(h*.58);
      const left=-Math.round(1+(w-2)*f.pivot);
      ctx.imageSmoothingEnabled=false;
      ctx.scale(1/density,1/density);
      ctx.drawImage(tile,0,0,w,top,left,-top-16,w,top);
      ctx.drawImage(tile,0,top,w,h-top,left,-16,w,17);
    } else {
      sprite(f,stride,.045*stride);
    }
    ctx.restore();
    return true;
  }

  function box(x,y,w,h,color) {
    ctx.fillStyle = color;
    ctx.fillRect(x,y,w,h);
  }

  function note(x,y,color) {
    box(x-1,y-5,5,2,'#170f2b');
    box(x-1,y-4,3,6,'#170f2b');
    box(x-3,y-1,4,4,'#170f2b');
    box(x,y-4,1,5,color);
    box(x,y-4,3,1,color);
    box(x-2,y,3,2,color);
  }

  function warning(y) {
    box(-2,y,5,10,'#280e21');
    box(-1,y+1,3,5,'#ff8246');
    box(0,y+1,1,4,'#fff9c5');
    box(-1,y+7,3,2,'#ffdf7e');
  }

  function strike(y,r,heavy) {
    ctx.save();
    ctx.translate(0,y);
    ctx.beginPath();
    ctx.moveTo(8,-8);
    ctx.lineTo(r-3,-4);
    ctx.lineTo(r+1,-1);
    ctx.lineTo(r-3,5);
    ctx.lineTo(r-2,-1);
    ctx.lineTo(r-5,-3);
    ctx.closePath();
    ctx.fillStyle = heavy ? '#ffb440' : '#a0eeff';
    ctx.fill();
    box(r-3,-2,7,1,'#fff6c8');
    box(r,-5,1,7,'#fff6c8');
    ctx.restore();
  }

  function draw(en) {
    const guard = en.kind === 'bodyguard';
    const kind = guard ? 'bouncer' : en.kind;
    const rocker = kind === 'rocker', rapper = kind === 'rapper';
    if (kind === 'rat') {
      const i = en.variant || 0;
      const frame = rats[i][(Math.floor(en.walkPhase||0)+i)%2];
      if (!frame.art.complete || !frame.art.naturalWidth) return false;
      if (!en.alive) return true;
      ctx.save();
      ctx.translate(Math.round(en.x+en.w/2),Math.round(en.y+en.h));
      ctx.scale(-en.facing,1);
      box(-7,-1,15,1,'#080414ad');
      sprite(frame,0,0);
      ctx.restore();
      return true;
    }
    const thug=kind==='thug', officer=kind==='police';
    const i = en.variant || 0;
    const warningT = en.windup || en.knifeWindup || en.reachT;
    const striking = en.alive && (en.punch || en.knifeSlash);
    const flying = guard && (en.flight>0 || en.carried);
    const heavy = kind === 'bouncer';
    const active = en.alive && !flying && (
      heavy ? en.slam>0 || striking>0 :
      officer ? warningT>0 || en.ticketT>0 :
      thug ? striking>0 :
      kind === 'pusher' ? striking>0 || en.vaulting || en.leaving :
      kind === 'pickpocket' && (en.escapeT>0 || en.leaving ||
        en.action==='dash' || en.action==='leap' || en.action==='escape')
    );
    const winding=warningT>0 || en.action==='dash' || en.action==='leap';
    const frame=rapper ? rappers[i]?.[striking ? 2 : winding ? 1 : 0] :
      band[kind]?.[i] || regulars[kind]?.[i]?.[active ? 1 : 0];
    if (!frame || !frame.art.complete || !frame.art.naturalWidth) return false;

    const x = Math.round(en.x+en.w/2), foot = Math.round(en.y+en.h);
    const beat = en.playing ? (Music.streetBeat?.() ?? State.runTime*108/60) : 0;
    const sway = Math.sin(2*Math.PI*beat+i*.6);
    const walking = en.alive && !flying && !!en.vx;
    const step = walking ? Math.sin((en.walkPhase||0)*1.6) : 0;
    const hurt = en.alive && en.hurtT>.06;
    const lean = hurt ? -.20 : striking ? .26 : warningT ? -.13 :
      en.playing ? sway*.14 : walking ? .06 + .05*step : 0;
    ctx.save();
    ctx.translate(x,foot);
    ctx.scale(en.facing || -1,1);
    if (!en.alive) ctx.globalAlpha = Math.min(1,en.deadT*4);
    if (!flying && !(en.entering && !en.playing)) {
      ctx.fillStyle = '#080414ac';
      ctx.beginPath();
      const ground = en.playing ? 0 : GROUND_BASE-foot;
      ctx.ellipse(0,ground,heavy ? 11 : 10,2,0,0,Math.PI*2);
      ctx.fill();
    }
    if (!en.alive) {
      const fall = Math.max(0,Math.min(1,(.65-en.deadT)/.37));
      const drop = Math.max(0,GROUND_BASE-foot);
      ctx.translate(-4*fall,(drop-5)*fall-12*Math.sin(fall*Math.PI));
      ctx.rotate(-fall*Math.PI/2);
    } else if (!flying) {
      if (!guard && warningT>0) warning(-frame.height-14);
      else if (en.stolen) {
        box(-6,-46,12,8,'#501b26');
        box(-5,-45,10,6,'#e89230');
        box(-5,-45,10,1,'#fff2a6');
        box(1,-43,4,3,'#ffdc66');
      }
      if (rocker && en.playing) {
        const phase = (beat+.21*i)%1;
        note(Math.round(9+sway*3),-34-Math.round(phase*14),
          i%2 ? '#ffb0d6' : '#ffeb87');
      }
      // The planted boot pivots about the hip, roughly 30% of a body
      // width away. Compensate in both directions as the stride reverses.
      const bootShift = frame.hip ? Math.sin(step*.19)*frame.width*.30 : 0;
      const lift = en.playing ? Math.max(0,sway)*2 : bootShift;
      ctx.translate(hurt ? -2 : striking && !rapper ? 4 : 0,-lift);
    }
    if (hurt) ctx.filter='brightness(2.25)';
    sprite(frame,step,lean);
    if (en.alive && striking) {
      if (rapper) strike([-24,-8,-14][i],[18,22,20][i],i!==0);
      else if (rocker) strike(i===1 || i===3 ? -23 : -14,[18,30,19,32,22][i],false);
      else if (thug) strike(-21,18,true);
      else if (heavy) strike(-25,25,true);
      else strike(-16,17,false);
    }
    ctx.restore();
    return true;
  }
  return {draw,drawFighter};
})();
