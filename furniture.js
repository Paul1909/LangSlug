// Small breakables for the Langstrasse street. Each design is painted once at
// its native pixel size, with two lamp phases, a cracked state and a wreck.
const Furniture = (() => {
  const sizes = {
    post:[24,34], ticket:[24,42], crates:[31,30], vending:[28,44],
    washer:[30,32], amp:[29,38], jukebox:[29,41], speaker:[24,37],
    flowers:[38,34], barrier:[38,28], scooter:[38,30], kebab:[25,39],
    pinball:[32,41], bin:[25,30], cocktail:[25,37], boombox:[32,28]
  };
  const ink='#0a0920', coal='#201933', slate='#384165', steel='#7f8eae',
        ice='#b1dcf0', white='#fff9da', gold='#ffbb18', lemon='#fff078',
        rust='#ae3d21', orange='#ff6829', red='#e42744', wine='#781b49',
        mint='#3dfdab', pine='#156074', teal='#29bc9b', blue='#2465d3',
        sky='#38defa', violet='#6b3bc2', pink='#ff429d', lilac='#fcaae4';
  const frames = new Map();
  const glyphs = {
    P:[6,5,6,4,4], O:[7,5,5,5,7], S:[7,4,7,1,7], T:[7,2,2,2,2],
    '1':[2,6,2,2,7], '3':[7,1,7,1,7], '0':[7,5,5,5,7]
  };

  function paint(kind, stage, on) {
    const [w,h]=sizes[kind];
    const canvas=document.createElement('canvas');
    canvas.width=w; canvas.height=h;
    const g=canvas.getContext('2d');
    const box=(x,y,a,b,c)=>{
      g.fillStyle=c;
      g.fillRect(x,y,a,b);
    };
    const line=(x,y,u,v,c)=>{
      const n=Math.max(1,Math.abs(u-x),Math.abs(v-y));
      for(let i=0;i<=n;i++)
        box(Math.round(x+(u-x)*i/n),Math.round(y+(v-y)*i/n),1,1,c);
    };
    const path=(c,x,y,...pts)=>{
      for(let i=0;i<pts.length;i+=2){
        line(x,y,pts[i],pts[i+1],c);
        x=pts[i]; y=pts[i+1];
      }
    };
    const disc=(x,y,r,c)=>{
      for(let j=-r;j<=r;j++){
        const a=Math.floor(Math.sqrt((r+.3)**2-j*j));
        box(x-a,y+j,a*2+1,1,c);
      }
    };
    const text=(x,y,word,c)=>{
      for(const ch of word){
        glyphs[ch].forEach((bits,j)=>{
          for(let i=0;i<3;i++) if(bits&(4>>i)) box(x+i,y+j,1,1,c);
        });
        x+=4;
      }
    };
    // Stepped corners, edge light and a shaded extrusion on the right.
    const casework=(x,y,a,b,body,rim=ice,shade=slate)=>{
      box(x,y+1,a,b-2,ink); box(x+1,y,a-2,b,ink);
      box(x+1,y+1,a-2,b-2,shade); box(x+1,y+1,a-5,b-4,body);
      box(x+2,y+1,a-5,1,rim);
      if(b>6){
        box(x+1,y+2,1,b-6,rim);
        box(x+a-4,y+2,1,b-4,ink+'99'); box(x+a-2,y+2,1,b-5,rim+'66');
      }
    };
    const wheel=(x,y,r)=>{
      disc(x,y,r,ink); disc(x,y,r-2,steel); disc(x,y,r-3,slate);
      box(x-1,y-1,2,2,ice); box(x-2,y-r+1,4,1,slate);
    };
    const envelope=(x,y)=>{
      box(x,y,10,7,ink); box(x+1,y+1,8,5,white);
      path(steel,x+1,y+1,x+4,y+4,x+8,y+1); box(x+7,y+1,2,2,red);
    };
    const woofer=(x,y,r,rim)=>{
      disc(x,y,r,ink); disc(x,y,r-1,rim); disc(x,y,r-2,coal);
      disc(x,y,r-3,slate); disc(x,y,r-4,ink);
      disc(x,y,Math.max(1,r-6),steel); box(x-1,y-1,2,1,white);
      box(x-2,y-r+1,4,1,ice);
    };
    const bloom=(x,y,c)=>{
      disc(x,y,3,ink); box(x-1,y-2,3,5,c); box(x-2,y-1,5,3,c);
      box(x-1,y-1,2,2,lemon); box(x,y,1,1,rust);
    };
    // A low, irregular debris footprint. Keep a recognizable piece of each
    // object above it so the trail through a cleared block is still readable.
    if(stage===2){
      const scraps={
        post:gold,ticket:blue,crates:teal,vending:red,washer:ice,
        amp:gold,jukebox:pink,speaker:sky,flowers:pine,barrier:red,
        scooter:red,kebab:orange,pinball:violet,bin:teal,cocktail:pink,boombox:steel
      };
      const accent=scraps[kind];
      box(1,h-3,w-2,3,ink);
      for(let j=0;j<w-4;j+=3){
        const dy=(j*7+w)%5+3, y=h-dy;
        box(j,y,5,dy-1,ink); box(j+1,y+1,3,dy-2,slate);
        box(j+1,y+1,2,1,j%2?accent:steel);
      }
      const base=h-2;
      switch(kind){
        case 'post':
          casework(5,base-8,17,9,'#ce6f13',gold,rust);
          box(7,base-5,9,2,coal); envelope(1,base-6); envelope(13,base-5);
          break;
        case 'ticket': case 'vending': case 'pinball':
          casework(2,base-8,w-9,8,coal,accent);
          path(steel,6,base-7,10,base-4,12,base-6,15,base-5);
          box(w-8,base-6,5,6,accent); box(w-7,base-5,3,2,ink);
          if(kind==='vending') box(3,base-3,7,2,red);
          if(kind==='pinball') disc(w-11,base-2,2,ice);
          break;
        case 'washer': case 'amp': case 'speaker': case 'boombox':
          casework(2,base-6,w-4,7,slate,accent);
          woofer(9,base-4,5,kind==='washer'?ice:steel);
          path(ink,7,base-9,10,base-5,7,base-4,11,base-1);
          break;
        case 'jukebox': case 'cocktail':
          path(pink,3,base-3,6,base-8,11,base-4,16,base-6,22,base-1);
          path(lilac,4,base-3,6,base-7,10,base-4);
          if(kind==='jukebox'){
            disc(19,base-4,5,ink); disc(19,base-4,2,rust); box(19,base-4,1,1,lemon);
          }
          break;
        case 'flowers': case 'scooter':
          wheel(9,base-4,5); wheel(30,base-3,4);
          if(kind==='flowers'){
            bloom(16,base-3,pink); bloom(21,base-5,orange); bloom(26,base-2,lilac);
          } else {
            casework(13,base-6,15,7,red,orange,wine);
            box(17,base-7,7,2,ink);
          }
          break;
        case 'barrier':
          for(let j=0;j<6;j++) box(3+j*5,base-3-(j<3?j:5-j),5,4,j%2?red:ice);
          box(16,base-6,2,5,ink);
          break;
        case 'crates': case 'bin':
          casework(2,base-6,w-5,7,pine,teal);
          for(let j=6;j<w-8;j+=4) box(j,base-4,2,3,coal);
          if(kind==='crates'){
            box(11,base-8,7,3,teal); box(18,base-7,4,1,teal); box(13,base-8,2,3,lemon);
          }
          break;
        case 'kebab':
          line(4,base-8,19,base-1,ice);
          for(let i=0;i<3;i++){
            box(7+i*3,base-7+i,4,5,rust);
            box(7+i*3,base-7+i,4,1,gold);
          }
          break;
      }
      return canvas;
    }

    switch(kind){
      case 'post': {
        // Yellow Swiss letter box with an inset collection card.
        casework(8,20,8,13,steel);
        casework(4,30,16,4,steel);
        casework(1,1,22,23,gold,lemon,rust);
        box(0,1,24,4,ink); box(1,1,21,3,'#f48a16'); box(2,1,18,2,lemon);
        box(3,5,15,4,'#af5410'); box(4,6,13,2,ink); box(4,9,13,1,lemon);
        text(3,11,'POST',ink);
        box(4,17,5,5,red); box(6,18,1,3,white); box(5,19,3,1,white);
        box(10,17,7,4,white); box(11,18,5,1,steel); box(11,20,3,1,steel);
        break;
      }
      case 'ticket': {
        casework(3,2,20,40,blue,sky,'#1b2866');
        casework(0,0,24,10,ice,white,slate);
        box(3,2,15,6,'#163889'); text(7,2,'31',white);
        box(0,10,22,20,ink); box(1,10,17,19,steel); box(2,11,15,17,ice);
        box(3,12,11,10,ink); box(4,13,9,8,on?sky:'#299bd2');
        box(5,14,6,1,white); box(5,17,3,3,blue); box(9,17,3,3,teal);
        box(15,13,2,5,slate); box(15,19,2,2,on?mint:pine);
        box(3,24,10,2,ink); box(15,24,2,2,red);
        box(6,31,12,5,slate); box(7,32,10,3,ink); box(8,34,6,2,white);
        box(5,37,3,1,sky);
        break;
      }
      case 'crates': {
        for(const [x,y,body,rim,shade] of [[0,18,teal,mint,pine],[4,6,red,orange,wine]]){
          for(let i=0;i<5;i++){
            const u=x+2+i*5;
            box(u,y-4,4,6,ink); box(u+1,y-6,2,4,ink);
            box(u+1,y-2,2,3,i%2?pine:rust); box(u+1,y-5,2,1,lemon);
            box(u+1,y-3,1,3,i%2?mint:gold);
          }
          casework(x,y,27,12,body,rim,shade);
          for(let j=3;j<22;j+=4) box(x+j,y+3,2,5,shade);
          box(x+2,y+8,19,1,rim); box(x+9,y+2,7,4,ink);
          box(x+10,y+3,5,1,slate);
        }
        break;
      }
      case 'vending': {
        casework(0,0,28,44,red,'#ff9073',wine);
        box(3,2,19,7,white); text(7,3,'POP',red);
        box(2,10,20,21,ink); box(3,11,18,19,'#273965');
        for(let j=0;j<3;j++){
          const y=11+j*6;
          for(let i=0;i<4;i++){
            const x=4+i*4;
            box(x,y,3,5,[red,gold,teal,blue,violet][(i+j)%5]);
            box(x,y,3,1,ice); box(x,y+1,1,2,white);
          }
          box(3,y+5,18,1,on?ice:steel);
        }
        box(3,10,18,1,on?white:ice); box(4,32,12,6,wine); box(5,33,10,4,ink);
        box(17,32,4,7,ink); box(18,33,2,2,on?mint:teal);
        box(18,36,2,1,gold); box(24,4,1,34,red);
        break;
      }
      case 'washer': {
        casework(0,0,30,32,'#8fbed2',white);
        box(2,2,23,5,ice); box(3,3,7,3,slate); box(4,3,5,1,steel);
        disc(14,4,2,slate); box(14,3,1,2,white);
        box(18,3,6,3,ink); box(19,4,3,1,on?mint:pine);
        box(1,7,24,1,slate); disc(13,18,10,slate); disc(13,18,9,white);
        disc(13,18,8,steel); disc(13,18,7,ink); disc(13,18,6,'#19458d');
        path(sky,8,19,11,21,15,18,18,19);
        disc(11,22,2,ice); disc(15,21,2,sky); disc(16,20,1,white);
        path(ice,8,17,10,14,12,13); box(21,16,2,5,slate); box(22,16,1,4,white);
        break;
      }
      case 'amp': case 'speaker': {
        const amp=kind==='amp', r=amp?8:9;
        casework(0,amp?8:0,w,amp?30:h,coal,steel,slate);
        if(amp){
          casework(1,0,27,10,coal,steel);
          box(3,4,20,4,gold);
          for(let x=5;x<21;x+=3) box(x,5,2,2,ink);
          box(21,5,1,2,on?white:red);
          for(let i=0;i<10;i++) box(3,11+i*2,20,1,slate);
          woofer(12,23,r,steel);
          box(5,32,15,1,gold);
        } else {
          woofer(10,8,6,on?pink:violet); woofer(10,24,r,on?sky:blue);
          box(20,3,1,30,on?pink:violet);
        }
        for(const x of [1,w-4]) for(const y of [1,h-3]) box(x,y,3,2,ice);
        break;
      }
      case 'jukebox': {
        // Rounded neon arch, fan of song cards and a diamond grille.
        const tube=(x,y,r,c)=>{
          disc(x,y,r,c); box(x-r,y,2*r+1,36-y,c);
        };
        tube(14,14,14,ink); tube(14,14,13,rust); tube(14,14,12,on?lemon:gold);
        tube(14,14,10,red); tube(14,14,9,lilac); tube(14,14,8,coal);
        disc(14,14,6,slate); disc(14,14,5,ink); disc(14,14,2,pink);
        box(14,14,1,1,white); path(white,9,11,11,9,14,8);
        box(3,15,23,7,ink); box(4,16,21,3,ice);
        for(let x=5;x<25;x+=3){ box(x,16,1,3,slate); box(x,20,2,1,on?pink:red); }
        for(let i=0;i<13;i++) for(let j=0;j<13;j++)
          if(!((i+j)%5)||!((i+13-j)%5)) box(8+i,23+j,1,1,'#be6d2b');
        box(2,35,25,6,ink); box(3,36,23,2,rust); box(5,36,19,1,gold);
        break;
      }
      case 'flowers': {
        box(5,5,2,16,ink); box(30,5,2,16,ink);
        box(0,3,38,5,ink); box(2,0,34,5,ink);
        for(let j=0;j<6;j++){
          const x=1+j*6;
          box(x+1,1,4,5,j%2?white:pink);
          box(x,3,6,3,j%2?white:red); box(x+1,6,4,2,j%2?ice:wine);
        }
        for(let j=0;j<5;j++){
          const x=4+j*7,y=12+(j%2)*2;
          box(x,y,2,10,pine); line(x,y+6,x-3,y+3,teal); line(x,y+6,x+4,y+2,mint);
          bloom(x,y,[lilac,orange,pink,lemon,violet][j]);
        }
        for(let j=0;j<4;j++) bloom(8+j*7,18-j%2,j%2?lilac:red);
        casework(1,19,36,10,'#b45434',gold,'#5c2753');
        for(let x=5;x<34;x+=6) box(x,21,1,5,rust);
        box(4,24,27,1,'#e78c43'); wheel(8,29,4); wheel(29,29,4);
        break;
      }
      case 'barrier': {
        for (const x of [6,31]){
          box(x-2,5,5,22,ink); box(x-1,6,2,20,steel);
          box(x-5,24,11,4,ink); box(x-4,25,8,1,steel);
          disc(x,3,3,ink); disc(x,3,2,on?orange:rust);
          box(x-1,2,2,2,on?lemon:gold);
        }
        for(const y of [7,16]){
          box(0,y,38,8,ink); box(1,y+1,36,6,ice);
          for(let j=0;j<6;j++) for(let x=0;x<36;x++){
            if((x+j)%12<6) box(x+1,y+1+j,1,1,j===5?wine:red);
          }
          box(1,y+1,36,1,'#ffffff6b');
          for(const x of [5,31]) box(x,y+3,2,2,slate);
        }
        break;
      }
      case 'scooter': {
        wheel(8,24,5); wheel(30,24,5);
        box(10,20,16,5,ink); box(9,21,16,2,red);
        path(ink,20,4,27,4,33,20,25,22,24,13,22,7,20,7,20,4);
        for(let j=0;j<14;j++) box(23+Math.round(j*.33),6+j,4,1,j<9?red:wine);
        line(26,6,30,18,orange); line(24,20,27,15,red); line(27,16,29,22,slate);
        path(ink,25,6,23,1,21,1); box(20,0,4,3,ink); box(21,1,2,1,ice);
        disc(27,6,4,ink); disc(27,6,3,red); box(28,4,2,5,lemon); box(29,5,1,3,white);
        box(26,18,10,4,ink); box(28,17,6,3,ink); box(27,19,8,2,red);
        box(29,18,4,1,orange); box(3,12,16,6,ink); box(5,13,12,2,slate);
        casework(1,15,18,8,red,'#ffa582',wine);
        box(6,18,6,2,wine); box(1,17,2,2,lemon);
        box(0,24,13,2,ink); box(0,24,11,1,steel);
        break;
      }
      case 'kebab': {
        casework(2,0,22,38,slate,ice);
        box(4,4,15,28,ink); box(5,5,13,26,rust);
        for(let y=6;y<31;y+=3) box(5,y,13,1,on?gold:orange);
        box(10,2,2,30,ink); box(11,2,1,30,ice);
        for(let j=0;j<21;j++){
          const half=7-Math.floor(j*.21), x=11-half;
          box(x-1,6+j,2*half+3,1,ink);
          box(x,6+j,2*half+1,1,[rust,'#db682b','#8f3520','#bc4930'][j%4]);
          box(x+1+j%2,6+j,half,1,[orange,'#ffb240','#ec7637'][j%3]);
          if(j%3===1) box(x+2,6+j,3,1,lemon);
        }
        box(5,4,13,2,ink); box(6,5,10,1,ice);
        box(4,29,14,1,white); casework(0,30,25,9,steel,ice);
        for(let x=4;x<=16;x+=6){disc(x,34,2,ink); box(x,33,1,2,red);}
        break;
      }
      case 'pinball': {
        box(4,23,4,18,ink); box(25,23,4,18,ink);
        box(5,31,1,9,ice); box(26,31,1,9,steel);
        casework(3,0,26,21,violet,pink);
        box(6,3,17,12,ink); text(9,5,'100',on?lemon:orange);
        for(let i=0;i<6;i++) box(7+i*3,12,1,1,i%2?sky:pink);
        for(let j=0;j<10;j++){
          const pad=3-Math.floor(j/3);
          box(pad,16+j,32-2*pad,1,ink); box(pad+2,16+j,27-2*pad,1,violet);
          box(pad+2,16+j,1,1,sky); box(28-pad,16+j,1,1,pink);
        }
        for(const [x,y,c] of [[9,19,red],[22,20,teal],[16,21,gold]]){
          disc(x,y,2,ink); disc(x,y,1,c); box(x,y-1,1,1,white);
        }
        line(5,23,12,25,white); line(25,23,19,25,white);
        casework(0,26,32,8,blue,sky,violet);
        box(11,28,8,4,ink); box(13,29,4,1,red); disc(24,29,2,gold);
        break;
      }
      case 'bin': {
        casework(2,5,21,24,pine,mint,'#173858');
        casework(0,2,25,7,teal,mint,pine); box(6,0,11,3,ink); box(7,1,9,1,teal);
        for(let x=4;x<=16;x+=4) box(x,10,1,13,teal);
        box(6,12,10,9,ink); box(7,13,8,7,pine);
        path(mint,8,16,10,14,12,14,13,15,13,13);
        path(mint,13,16,12,18,9,18,8,17,8,19);
        for(const x of [6,19]) disc(x,27,2,ink);
        break;
      }
      case 'cocktail': {
        // A glowing martini and green olive on a black pavement sign.
        casework(1,4,23,32,coal,violet);
        box(3,7,17,24,ink); box(21,8,1,21,pink);
        for(let j=0;j<10;j++) box(1+j,8+j,22-j*2,1,ink);
        const tube=on?lilac:pink;
        path(tube,2,8,21,8,12,18,11,18,2,8); box(11,18,2,8,tube);
        for(let j=0;j<5;j++) box(7+j,12+j,10-j*2,1,on?pink:violet);
        path(tube,6,28,11,25,12,25,17,28,6,28);
        line(12,14,22,0,ink); line(13,14,23,0,sky);
        disc(16,10,3,ink); disc(16,10,2,mint); box(16,10,1,1,red);
        box(0,33,25,4,ink); box(2,33,21,1,pink);
        break;
      }
      case 'boombox': {
        line(6,10,26,0,ink); line(6,11,26,1,ice);
        box(6,4,19,4,ink); box(7,5,17,1,steel);
        box(6,7,3,4,ink); box(22,7,3,4,ink);
        casework(0,9,32,19,steel,ice);
        box(2,11,25,4,ink);
        for(let i=0;i<10;i++) box(4+i*2,12,1,1+((i+Number(on))%2),i<6?mint:orange);
        box(24,12,2,2,pink);
        for(const x of [7,22]) woofer(x,20,5,on?lemon:gold);
        box(13,17,4,7,ink); box(14,19,2,2,ice);
        break;
      }
    }
    if(stage===1){
      // Branching, back-lit fracture clipped to the actual sprite silhouette.
      g.globalCompositeOperation='source-atop';
      box(0,0,w,h,'#27102c55');
      const x=kind==='scooter'?11:Math.floor(w*.45);
      const y=kind==='scooter'?19:kind==='speaker'?24:Math.floor(h*.52);
      for(const offset of [1,0]){
        const a=x+offset, c=offset?'#f8bf83':ink;
        path(c,a+5,y-10,a+3,y-5,a+4,y-4,a,y,a-4,y+2,a-3,y+4,a-8,y+9);
        path(c,a,y,a+4,y+1,a+6,y+4,a+10,y+5);
        path(c,a,y,a-5,y-5,a-7,y-5);
      }
      disc(x,y,3,ink); box(x-1,y-1,2,2,slate);
    }
    return canvas;
  }

  function draw(p) {
    const {kind,w,h}=p;
    const stage=p.hp<=0?2:p.hp<=p.max*.5?1:0;
    const blink=Math.floor(State.runTime*4+p.x)%4;
    const on=stage===0?blink<2:stage===1 && blink===0;
    const key=kind+stage+Number(on);
    if(!frames.has(key)) frames.set(key,paint(kind,stage,on));
    const x=Math.round(p.x), y=Math.round(p.y);
    ctx.save();
    ctx.fillStyle='#08041ab0';
    ctx.fillRect(x-1,y+h-2,w+2,3);
    ctx.fillRect(x+3,y+h+1,w-6,1);
    const hit=stage<2 && p.flash>0;
    if(hit && p.flash>.035) ctx.filter='brightness(1.8)';
    ctx.drawImage(frames.get(key),x+(hit?(p.flash>.05?1:-1):0),y,w,h);
    ctx.restore();
  }
  return {draw,sizes};
})();
