(() => {
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  const field=document.getElementById("field");
  const fx=field.getContext("2d");
  const liquid=document.getElementById("liquid");
  let fw=0,fh=0,px=0,py=0,last=0,lastField=-Infinity,frame=0,playing=false,arts=[],observer=null;
  const dust=Array.from({length:65},()=>[Math.random(),Math.random(),Math.random(),Math.random()]);
  const streaks=Array.from({length:9},()=>[Math.random(),Math.random(),Math.random(),Math.random()]);
  const palettes=[[189,139,255],[166,158,244],[212,176,255]];
  const rgba=(p,a)=>"rgba("+p.join(",")+","+Math.max(0,Math.min(1,a))+")";
  const visible=new WeakSet();
  const supportsObserver=typeof IntersectionObserver==="function";
  if(supportsObserver)observer=new IntersectionObserver(entries=>{
    for(const entry of entries){
      if(entry.isIntersecting)visible.add(entry.target);
      else visible.delete(entry.target);
    }
  },{rootMargin:"110px"});
  liquid.hidden=true;
  function dimensions(canvas,ctx,ratio=1){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    const width=Math.max(1,Math.round(w*ratio)),height=Math.max(1,Math.round(h*ratio));
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
    if(ctx)ctx.setTransform(ratio,0,0,ratio,0,0);
    return {w,h};
  }
  function cube(size){
    const p=[];
    for(let i=0;i<8;i++)p.push([(i&1?1:-1)*size,(i&2?1:-1)*size,(i&4?1:-1)*size]);
    const e=[];
    for(let i=0;i<8;i++)for(let j=0;j<3;j++)if((i&(1<<j))===0)e.push([i,i|(1<<j)]);
    return {p,e};
  }
  function sphere(){
    const p=[],e=[],rings=9,slices=20;
    for(let y=0;y<=rings;y++)for(let x=0;x<slices;x++){
      const theta=y*Math.PI/rings,phi=x*Math.PI*2/slices;
      const r=1+.10*Math.cos(6*phi)*Math.sin(theta*5);
      p.push([r*Math.sin(theta)*Math.cos(phi),r*Math.cos(theta),r*Math.sin(theta)*Math.sin(phi)]);
      e.push([y*slices+x,y*slices+(x+1)%slices]);
      if(y<rings)e.push([y*slices+x,(y+1)*slices+x]);
    }
    return {p,e};
  }
  const outer=cube(.92),inner=cube(.52),core=sphere();
  function refreshArts(){
    if(observer)observer.disconnect();
    arts=[...document.querySelectorAll(".challenge-art canvas")].map(canvas=>({canvas,ctx:canvas.getContext("2d"),shape:Number(canvas.dataset.shape)})).filter(a=>a.ctx);
    for(const art of arts)if(observer)observer.observe(art.canvas);
    resize();
  }
  function resize(){
    if(fx){const size=dimensions(field,fx,.55);fw=size.w;fh=size.h}
    for(const art of arts){
      const size=dimensions(art.canvas,art.ctx,Math.min(devicePixelRatio||1,1));
      art.w=size.w;art.h=size.h;
      drawArt(art,reduced.matches?0:performance.now()*.00032);
    }
    lastField=-Infinity;
    draw(performance.now(),true);
  }
  function projection(point,ax,ay,az,scale,cx,cy){
    let [x,y,z]=point;
    let c=Math.cos(ax),s=Math.sin(ax);[y,z]=[y*c-z*s,y*s+z*c];
    c=Math.cos(ay);s=Math.sin(ay);[x,z]=[x*c+z*s,-x*s+z*c];
    c=Math.cos(az);s=Math.sin(az);[x,y]=[x*c-y*s,x*s+y*c];
    const f=4/(4-z);
    return [cx+x*f*scale,cy+y*f*scale,z];
  }
  function mesh(ctx,model,t,shape,w,h,extra=0){
    const scale=Math.min(w,h)*(.30+extra*.04),cx=w*.5,cy=h*.50;
    const palette=palettes[shape]||palettes[0];
    const p=model.p.map(v=>projection(v,.45+t*.29+extra,t*.48+shape*.34+extra,.18+t*.15,scale,cx,cy));
    ctx.lineWidth=.7;
    const groups=[[],[],[],[]];
    for(const [i,j] of model.e){
      const a=p[i],b=p[j],z=(a[2]+b[2])*.5;
      const index=Math.max(0,Math.min(3,Math.floor((z+1.3)*1.6)));
      groups[index].push(a,b);
    }
    for(let i=0;i<groups.length;i++){
      const lines=groups[i];
      ctx.strokeStyle=rgba(palette,.15+i*.17);
      ctx.beginPath();
      for(let j=0;j<lines.length;j+=2){ctx.moveTo(lines[j][0],lines[j][1]);ctx.lineTo(lines[j+1][0],lines[j+1][1]);}
      ctx.stroke();
    }
    ctx.fillStyle=rgba(palette,.72);
    for(const v of p)if(v[2]>.15)ctx.fillRect(v[0]-.5,v[1]-.5,1,1);

  }
  function segment(ctx,a,b,color,alpha,width=1){
    ctx.strokeStyle=rgba(color,alpha);ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.stroke();
  }
  function glow(ctx,x,y,r,color,alpha=.8){
    const light=ctx.createRadialGradient(x,y,0,x,y,r);
    light.addColorStop(0,rgba([245,235,255],alpha));light.addColorStop(.22,rgba(color,alpha*.8));light.addColorStop(1,rgba(color,0));
    ctx.fillStyle=light;ctx.fillRect(x-r,y-r,r*2,r*2);
  }
  function ellipse(ctx,x,y,rx,ry,angle,color,alpha,start=0,end=Math.PI*2,width=.8){
    ctx.strokeStyle=rgba(color,alpha);ctx.lineWidth=width;ctx.beginPath();ctx.ellipse(x,y,rx,ry,angle,start,end);ctx.stroke();
  }
  function backdrop(ctx,w,h,color,breath){
    const x=w*.5,y=h*.5,r=Math.max(w,h)*.52;
    const glow=ctx.createRadialGradient(x,y,0,x,y,r);
    glow.addColorStop(0,rgba(color,.11+breath*.045));glow.addColorStop(.48,rgba(color,.035));glow.addColorStop(1,rgba(color,0));
    ctx.fillStyle=glow;ctx.fillRect(0,0,w,h);
  }
  function helix(ctx,w,h,t,color){
    const cx=w/2,cy=h/2,scale=Math.min(w,h)*.33;
    const tracks=[[],[]],phase=t*.7;
    for(let j=0;j<=88;j++){
      const y=-1.18+j/88*2.36,a=y*4.8+phase;
      for(let k=0;k<2;k++){
        const angle=a+k*Math.PI;
        const p=[.66*Math.cos(angle),y,.66*Math.sin(angle)];
        tracks[k].push(projection(p,.08,.38,Math.sin(t*.18)*.15-.20,scale,cx,cy));
      }
    }
    for(let j=0;j<88;j++){
      for(let k=0;k<2;k++){
        const a=tracks[k][j],b=tracks[k][j+1],strength=.22+(a[2]+.7)/1.4*.5;
        segment(ctx,a,b,color,strength,1.4);
        segment(ctx,a,b,color,strength*.17,4.8);
      }
      if(j%5===0)segment(ctx,tracks[0][j],tracks[1][j],color,.19,1);
    }
    for(let k=0;k<2;k++){
      for(let n=0;n<5;n++){
        const marker=(Math.floor(t*6)+n*19+k*11)%88;
        const p=tracks[k][marker];
        glow(ctx,p[0],p[1],7,color,.64);
      }
    }
    for(let n=0;n<3;n++){
      const offset=(t*.13+n/3)%1,y=cy+(offset-.5)*h*.9;
      const width=w*(.12+.12*Math.sin(offset*Math.PI));
      ellipse(ctx,cx,y,width,h*.075,0,color,.14*Math.sin(offset*Math.PI));
    }
    for(let i=0;i<25;i++){
      const a=i*2.399+t*.30,r=h*(.35+(i%7)*.033);
      const x=cx+Math.cos(a)*r*1.34,y=cy+Math.sin(a)*r*.77;
      ctx.fillStyle=rgba(color,.12+.34*Math.pow(.5+.5*Math.sin(t*.4+i),2));ctx.fillRect(x,y,1.2,1.2);
    }
  }
  const vmCube=cube(1);
  const cubeFaces=[
    [0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]
  ];
  function vmBox(ctx,x,y,size,angle,color){
    const ax=.47+Math.sin(angle*.35)*.11,ay=angle,az=.10;
    const ca=Math.cos(ax),sa=Math.sin(ax),cb=Math.cos(ay),sb=Math.sin(ay),cc=Math.cos(az),sc=Math.sin(az);
    const points=vmCube.p.map(([x0,y0,z0])=>{
      const y1=y0*ca-z0*sa,z1=y0*sa+z0*ca;
      const x2=x0*cb+z1*sb,z2=-x0*sb+z1*cb;
      return [x+(x2*cc-y1*sc)*size,y+(x2*sc+y1*cc)*size,z2];
    });
    const ordered=cubeFaces.map(face=>({face,depth:face.reduce((sum,i)=>sum+points[i][2],0)/4})).sort((a,b)=>a.depth-b.depth);
    for(const {face,depth} of ordered){
      const p=face.map(i=>points[i]);
      ctx.beginPath();ctx.moveTo(p[0][0],p[0][1]);for(let i=1;i<p.length;i++)ctx.lineTo(p[i][0],p[i][1]);ctx.closePath();
      ctx.fillStyle=rgba(color,.035+Math.max(0,depth)*.10);ctx.fill();
      ctx.strokeStyle=rgba(color,.22+Math.max(0,depth)*.55);ctx.lineWidth=1.15;ctx.stroke();
    }
    for(const p of points)if(p[2]>.55){ctx.fillStyle=rgba([238,222,255],.85);ctx.fillRect(p[0]-1,p[1]-1,2,2)}
  }
  function vmScene(ctx,w,h,t,color){
    const cx=w/2,cy=h*.49,unit=Math.min(w,h),spread=Math.min(w*.26,h*.57);
    const nodes=[
      [cx-spread,cy+Math.sin(t*1.9)*h*.045,unit*.105,-.65-t*1.3],
      [cx,cy+Math.sin(t*2.1+1.2)*h*.058,unit*.145,.8+t*1.65],
      [cx+spread,cy+Math.sin(t*1.7+2.2)*h*.045,unit*.105,2.2-t*1.15]
    ];
    ctx.save();ctx.globalCompositeOperation="source-over";
    for(let line=0;line<7;line++){
      const scale=line/6,base=cy+h*.22+scale*h*.2;
      segment(ctx,[cx-spread*1.65,base],[cx+spread*1.65,base],color,.075*(1-scale)+.025,.7);
    }
    for(let i=-3;i<=3;i++)segment(ctx,[cx+i*spread*.25,cy+h*.21],[cx+i*spread*.55,cy+h*.47],color,.065,.7);
    for(let i=0;i<2;i++){
      const a=nodes[i],b=nodes[i+1],y1=a[1]+h*.18,y2=b[1]+h*.18,mid=(a[0]+b[0])/2;
      const path=[[a[0],y1],[mid,y1],[mid,y2],[b[0],y2]];
      for(let n=0;n<path.length-1;n++)segment(ctx,path[n],path[n+1],color,.27,1.1);
      for(let j=0;j<2;j++){
        const f=(t*.30+j*.5+i*.26)%1,part=Math.min(2,Math.floor(f*3)),v=f*3-part;
        const p=path[part],q=path[part+1],sx=p[0]+(q[0]-p[0])*v,sy=p[1]+(q[1]-p[1])*v;
        glow(ctx,sx,sy,5,color,.72);
      }
    }
    for(let i=0;i<nodes.length;i++){
      const [x,y,size,angle]=nodes[i],accent=i===1?[222,202,255]:color;
      ellipse(ctx,x,cy+h*.28,size*1.26,size*.30,0,color,.25);
      glow(ctx,x,cy+h*.28,size*1.3,color,.24);
      vmBox(ctx,x,y,size,angle,accent);
      ellipse(ctx,x,y,size*1.58,size*.37,-.5,color,.14,.25+t*.48+i,2.4+t*.48+i,.9);
    }
    ctx.restore();
  }
  function shieldScene(ctx,w,h,t,color){
    const cx=w/2,cy=h*.5,r=h*.37;
    mesh(ctx,core,t*.30+Math.sin(t*.22)*.17,2,w,h);
    mesh(ctx,inner,-t*.28,2,w,h,.12);
    for(let row=0;row<3;row++){
      const radius=r*(1+row*.18),rotation=t*(row%2===0?.20:-.13)+row*.8;
      const ratio=.58+row*.10,tilt=.11+row*.63+Math.sin(t*.22+row)*.11;
      ellipse(ctx,cx,cy,radius,radius*ratio,tilt,color,.12);
      for(let k=0;k<7;k++){
        const a=rotation+k*Math.PI*2/7;
        ellipse(ctx,cx,cy,radius,radius*ratio,tilt,color,.34,a,a+.42,1.1);
      }
      const a=rotation*1.3;const x=radius*Math.cos(a),y=radius*ratio*Math.sin(a);
      glow(ctx,cx+x*Math.cos(tilt)-y*Math.sin(tilt),cy+x*Math.sin(tilt)+y*Math.cos(tilt),8,color,.62);
    }
    for(let k=0;k<24;k++){
      const a=k*Math.PI/12+t*.048,ra=r*1.52;
      const x=cx+Math.cos(a)*ra,y=cy+Math.sin(a)*ra*.86;
      const x2=cx+Math.cos(a)*(ra+5),y2=cy+Math.sin(a)*(ra+5)*.86;
      segment(ctx,[x,y],[x2,y2],color,k%6===0?.5:.19,k%6===0?1.3:.7);
    }
    const sweep=t*.35;
    for(let i=0;i<6;i++)ellipse(ctx,cx,cy,r*1.09+i*.6,r*.76+i*.6,-.23,color,.11*(1-i/6),sweep-i*.055,sweep+.55,1);
    const pulse=(t*.13)%1;ellipse(ctx,cx,cy,r*(1+pulse*.6),r*(.73+pulse*.45),-.23,color,.22*(1-pulse),0,Math.PI*2,1.3);
  }
  function drawArt(art,t){
    const {ctx,w,h,shape}=art;if(!w||!h)return;
    ctx.clearRect(0,0,w,h);
    const color=palettes[shape]||palettes[0];
    ctx.save();ctx.globalCompositeOperation="lighter";
    backdrop(ctx,w,h,color,.5+.5*Math.sin(t*.27+shape));
    if(shape===0)helix(ctx,w,h,t,color);
    else if(shape===1)vmScene(ctx,w,h,t,color);
    else shieldScene(ctx,w,h,t,color);
    ctx.restore();
  }
  function draw(now,force=false){
    const t=reduced.matches?0:now*.00032;
    if(fx&&fw&&fh&&(force||now-lastField>=145)){
      lastField=now;
      fx.clearRect(0,0,fw,fh);
      for(const [x,y,v,a] of dust){
        const dy=(y*fh+t*(5+v*22))%fh,dx=(x*fw+t*(3+v*8))%fw,col=palettes[Math.floor(a*3)%3];
        fx.fillStyle=rgba(col,.13+a*.30);fx.fillRect(dx,dy,1+a*1.3,1+a*1.3);
      }
      for(const [x,y,v,a] of streaks){
        const dx=(x*fw+t*(14+v*22))%fw,dy=(y*fh+t*(12+v*32))%fh,col=palettes[Math.floor(a*3)%3];
        const len=8+v*15;segment(fx,[dx-len,dy-len*.55],[dx,dy],col,.15+a*.13,.8);
      }
    }
    for(const art of arts)if(force||!supportsObserver||visible.has(art.canvas))drawArt(art,t);
  }
  function loop(now){if(!playing)return;if(now-last>=40){draw(now);last=now}frame=requestAnimationFrame(loop)}
  function sync(){
    const next=!reduced.matches&&!document.hidden;
    if(next===playing)return;
    playing=next;
    if(playing)frame=requestAnimationFrame(loop);else{cancelAnimationFrame(frame);if(reduced.matches)draw(performance.now(),true)}
  }
  document.getElementById("challenge-grid").addEventListener("pointermove",e=>{
    if(reduced.matches)return;
    const card=e.target.closest(".challenge");if(!card)return;
    const rect=card.getBoundingClientRect();card.style.setProperty("--mx",e.clientX-rect.left+"px");card.style.setProperty("--my",e.clientY-rect.top+"px");
  });
  document.addEventListener("pointermove",e=>{px=e.clientX/Math.max(1,innerWidth)-.5;py=e.clientY/Math.max(1,innerHeight)-.5},{passive:true});
  document.addEventListener("challenges-rendered",refreshArts);
  window.addEventListener("resize",resize,{passive:true});
  document.addEventListener("visibilitychange",sync);
  reduced.addEventListener("change",sync);
  refreshArts();sync();
})();
