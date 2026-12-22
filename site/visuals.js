(() => {
  const field=document.getElementById("field");
  const torus=document.getElementById("torus");
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  const fx=field.getContext("2d");
  const tx=torus.getContext("2d");
  if(!fx||!tx)return;
  const stars=Array.from({length:110},()=>({x:Math.random(),y:Math.random(),v:.15+Math.random()*.7,a:.08+Math.random()*.23}));
  const points=[];
  for(let u=0;u<Math.PI*2;u+=.14)for(let v=0;v<Math.PI*2;v+=.17){
    const r=1.75+.64*Math.cos(v);
    points.push([r*Math.cos(u),r*Math.sin(u),.64*Math.sin(v),Math.cos(u)*Math.cos(v),Math.sin(u)*Math.cos(v),Math.sin(v)]);
  }
  let fw=0,fh=0,tw=0,th=0,last=0,frame=0,px=0,py=0,playing=false;
  function resize(){
    const ratio=Math.min(devicePixelRatio||1,2);
    fw=field.clientWidth;fh=field.clientHeight;tw=torus.clientWidth;th=torus.clientHeight;
    for(const [canvas,w,h,ctx] of [[field,fw,fh,fx],[torus,tw,th,tx]]){
      canvas.width=Math.max(1,Math.round(w*ratio));canvas.height=Math.max(1,Math.round(h*ratio));ctx.setTransform(ratio,0,0,ratio,0,0);
    }
    draw(performance.now());
  }
  function draw(time){
    const t=reduced.matches?0:time*.001;
    fx.clearRect(0,0,fw,fh);
    fx.strokeStyle="rgba(255,255,255,.025)";
    const size=62;
    fx.beginPath();
    for(let x=0;x<fw;x+=size){fx.moveTo(x,0);fx.lineTo(x,fh)}
    for(let y=0;y<fh;y+=size){fx.moveTo(0,y);fx.lineTo(fw,y)}
    fx.stroke();
    for(const s of stars){
      const y=(s.y*fh+t*s.v*9)%Math.max(1,fh);
      fx.fillStyle="rgba(255,255,255,"+(s.a*(.8+.2*Math.sin(t+s.x*20)))+")";
      fx.fillRect(s.x*fw,y,1.15,1.15);
    }
    tx.clearRect(0,0,tw,th);
    if(!tw||!th)return;
    const a=.65+t*.28+py*.1,b=t*.32+px*.13;
    const ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b);
    const cx=tw*.53,cy=th*.5,scale=Math.min(tw,th)*.225;
    const projected=[];
    for(const [x,y,z,nx,ny,nz] of points){
      const Y=y*ca-z*sa,Z=y*sa+z*ca;
      const X=x*cb+Z*sb,depth=-x*sb+Z*cb;
      const normalY=ny*ca-nz*sa,normalZ=ny*sa+nz*ca;
      const normalX=nx*cb+normalZ*sb,light=Math.max(0,normalX*.35-normalY*.5+(-nx*sb+normalZ*cb)*.75);
      const p=6/(6-depth);
      projected.push([cx+X*scale*p,cy+Y*scale*p,depth,light,p]);
    }
    projected.sort((a,b)=>a[2]-b[2]);
    for(const [x,y,z,light,p] of projected){
      const opacity=.12+light*.77;
      tx.fillStyle="rgba(255,255,255,"+opacity+")";
      const r=.48+p*.39;
      tx.fillRect(x,y,r,r*(1+light*.5));
    }
    const line=(Math.sin(t*.8)*.5+.5)*th;
    const gradient=tx.createLinearGradient(0,0,tw,0);
    gradient.addColorStop(0,"transparent");gradient.addColorStop(.5,"rgba(255,255,255,.24)");gradient.addColorStop(1,"transparent");
    tx.strokeStyle=gradient;tx.beginPath();tx.moveTo(0,line);tx.lineTo(tw,line);tx.stroke();
  }
  function loop(now){
    if(!playing)return;
    if(now-last>40){draw(now);last=now}
    frame=requestAnimationFrame(loop);
  }
  function sync(){
    const next=!reduced.matches&&!document.hidden;
    if(next===playing)return;
    playing=next;
    if(playing)frame=requestAnimationFrame(loop);
    else{cancelAnimationFrame(frame);draw(performance.now())}
  }
  const grid=document.getElementById("challenge-grid");
  grid.addEventListener("pointermove",e=>{
    if(reduced.matches)return;
    const card=e.target.closest(".challenge");
    if(!card)return;
    const box=card.getBoundingClientRect();
    card.style.setProperty("--mx",e.clientX-box.left+"px");
    card.style.setProperty("--my",e.clientY-box.top+"px");
  });
  document.addEventListener("pointermove",e=>{px=e.clientX/Math.max(1,fw)-.5;py=e.clientY/Math.max(1,fh)-.5},{passive:true});
  window.addEventListener("resize",resize,{passive:true});
  document.addEventListener("visibilitychange",sync);
  reduced.addEventListener("change",sync);
  resize();
  sync();
})();
