(() => {
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  const field=document.getElementById("field");
  const fx=field.getContext("2d");
  const liquid=document.getElementById("liquid");
  const gl=liquid.getContext("webgl",{alpha:false,antialias:false,preserveDrawingBuffer:false});
  let shader=null,uniforms=null,fw=0,fh=0,px=0,py=0,last=0,frame=0,playing=false,arts=[];
  const dust=Array.from({length:180},()=>[Math.random(),Math.random(),Math.random(),Math.random()]);
  const streaks=Array.from({length:32},()=>[Math.random(),Math.random(),Math.random(),Math.random()]);
  const palettes=[[189,139,255],[166,158,244],[212,176,255]];
  const rgba=(p,a)=>"rgba("+p.join(",")+","+Math.max(0,Math.min(1,a))+")";
  const vs="attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
  const fs=`precision highp float;
uniform vec2 res;
uniform float time;
uniform vec2 mouse;
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float surface(vec3 p){
 p.xy=rot(.35+time*.13+mouse.x*.24)*p.xy;
 p.xz=rot(.28+time*.21+mouse.y*.21)*p.xz;
 float a=atan(p.y,p.x),r=length(p.xy);
 float wave=.15*sin(3.*a+time*1.2)+.07*sin(6.*a-time*.9);
 float z=p.z+.22*cos(3.*a-time*.75);
 vec2 q=vec2(r-1.05-wave,z);
 float tube=.36+.085*sin(a*5.+time)+.075*cos(a*2.-time*1.4);
 return length(q)-tube+.025*sin(p.x*14.+p.z*7.)*cos(p.y*12.+time);
}
vec3 normal(vec3 p){vec2 e=vec2(.002,0.);return normalize(vec3(surface(p+e.xyy)-surface(p-e.xyy),surface(p+e.yxy)-surface(p-e.yxy),surface(p+e.yyx)-surface(p-e.yyx)));}
float sq(float v){return v*v;}
vec3 environment(vec3 r){
 vec3 v=vec3(.08,.022,.19)+vec3(.16,.055,.28)*max(0.,r.y);
 v+=vec3(.72,.37,1.)*1.62*exp(-sq((r.y+.12+sin(r.x*3.)*.10)*8.));
 v+=vec3(.39,.32,.92)*1.35*exp(-sq((r.x-.64)*5.))*smoothstep(-.55,.22,r.y);
 v+=vec3(.79,.45,1.)*1.53*exp(-sq((r.z+.50)*6.))*smoothstep(-.75,.65,r.x);
 v+=vec3(.82,.71,1.)*.62*pow(.5+.5*sin(13.*r.x+7.*r.y),18.);
 return v;
}
void main(){
 vec2 uv=(gl_FragCoord.xy-res*.5)/res.y;
 uv.x-=res.x/res.y*.06;
 vec3 ro=vec3(0.,0.,4.4),rd=normalize(vec3(uv, -1.62));
 float travel=0.,d;vec3 p;bool hit=false;
 for(int i=0;i<64;i++){p=ro+rd*travel;d=surface(p);if(d<.002){hit=true;break;}travel+=max(.006,d*.64);if(travel>7.)break;}
 float halo=exp(-length(uv)*2.0);
 vec3 col=vec3(.025,.007,.055)+vec3(.17,.055,.28)*halo;
 float ribbon=exp(-abs(uv.y+.18*sin(uv.x*4.+time*.42))*10.);
 col+=vec3(.06,.013,.12)*ribbon;
 if(hit){
   vec3 n=normal(p),r=reflect(rd,n);
   vec3 light=environment(r);
   float fresnel=pow(1.-max(0.,dot(n,-rd)),3.);
   float spec=pow(max(0.,dot(reflect(normalize(vec3(-.4,-.6,-1.)),n),-rd)),30.);
   col=vec3(.025,.008,.045)+light*.87+vec3(.55,.37,.96)*fresnel*.65+vec3(.9,.86,1.)*spec*.85;
   col*=.88+.12*sin(p.x*9.+p.y*5.+time*.7);
   col=pow(max(col,vec3(0.)),vec3(.85));
 }
 float scan=.015*sin(gl_FragCoord.y*1.8+time*2.);
 float vignette=1.-.36*smoothstep(.55,1.5,length(uv));
 gl_FragColor=vec4(clamp(col*vignette+scan,0.,1.),1.);
}`;
  function initGL(){
    if(!gl)return;
    try{
      function compile(type,source){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error();return s}
      shader=gl.createProgram();gl.attachShader(shader,compile(gl.VERTEX_SHADER,vs));gl.attachShader(shader,compile(gl.FRAGMENT_SHADER,fs));gl.linkProgram(shader);
      if(!gl.getProgramParameter(shader,gl.LINK_STATUS))throw new Error();
      gl.useProgram(shader);
      const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
      const loc=gl.getAttribLocation(shader,"p");gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
      uniforms=["res","time","mouse"].map(n=>gl.getUniformLocation(shader,n));liquid.classList.add("ready");
    }catch{shader=null;liquid.classList.remove("ready")}
  }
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
    const p=[],e=[],rings=12,slices=27;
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
    arts=[...document.querySelectorAll(".challenge-art canvas")].map(canvas=>({canvas,ctx:canvas.getContext("2d"),shape:Number(canvas.dataset.shape)})).filter(a=>a.ctx);
    resize();
  }
  function resize(){
    if(fx){const size=dimensions(field,fx,Math.min(devicePixelRatio,1.4));fw=size.w;fh=size.h}
    if(gl&&shader){const ratio=Math.min(1,720/Math.max(1,liquid.clientWidth));dimensions(liquid,null,ratio);gl.viewport(0,0,liquid.width,liquid.height)}
    for(const art of arts){const size=dimensions(art.canvas,art.ctx,Math.min(devicePixelRatio,1.6));art.w=size.w;art.h=size.h}
    if(reduced.matches)draw(0);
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
    ctx.lineWidth=.64;
    for(const [i,j] of model.e){
      const a=p[i],b=p[j],alpha=.13+Math.max(0,Math.min(.72,((a[2]+b[2])/2+1)*.34));
      ctx.strokeStyle=rgba(palette,alpha);ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.stroke();
    }
    for(const v of p){if(v[2]<-.5)continue;ctx.fillStyle=rgba(palette,.28+Math.max(0,v[2])*.6);ctx.fillRect(v[0]-.7,v[1]-.7,1.5,1.5)}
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
  function vmScene(ctx,w,h,t,color){
    const cx=w/2,cy=h*.51,scale=Math.min(w,h)*.25;
    const project=(v)=>projection(v,.60+Math.sin(t*.16)*.10,.48+Math.sin(t*.20)*.25,-.08,scale,cx,cy);
    for(let n=-3;n<=3;n++){
      segment(ctx,project([-3,1,n]),project([3,1,n]),color,.12,.6);
      segment(ctx,project([n,1,-3]),project([n,1,3]),color,.12,.6);
    }
    const nodes=[[-1.25,0,0],[0,0,0],[1.25,0,0],[0,0,-1.25],[0,0,1.25]];
    const box=cube(.32);
    const coreColor=[230,216,255];
    for(let k=0;k<nodes.length;k++){
      const [x,y,z]=nodes[k],bob=Math.sin(t*.63+k*.8)*.12;
      const center=[x,y+bob,z],p=box.p.map(v=>project([v[0]+center[0],v[1]+center[1],v[2]+center[2]]));
      const current=k===0?coreColor:color;
      for(const [a,b] of box.e){segment(ctx,p[a],p[b],current,.58,1.05);segment(ctx,p[a],p[b],current,.11,3)}
      const top=project([x,-.35+bob,z]);glow(ctx,top[0],top[1],9,color,.35+.2*Math.sin(t*.7+k));
      if(k>0){
        const origin=project([0,.12,0]),dest=project([x,.12,z]);
        segment(ctx,origin,dest,color,.34,1.2);
        const f=(t*.13+k*.18)%1;
        const sx=origin[0]+(dest[0]-origin[0])*f,sy=origin[1]+(dest[1]-origin[1])*f;
        glow(ctx,sx,sy,6,color,.76);
      }
    }
    for(let n=0;n<5;n++){
      const y=cy+(n-2)*h*.13,x=w*.16+(n%2)*8;
      ctx.fillStyle=rgba(color,.18+.16*Math.sin(t*.4+n));ctx.fillRect(x,y,3,3);segment(ctx,[x+4,y+1.5],[x+16,y+1.5],color,.12,.7);
      const x2=w-x;ctx.fillStyle=rgba(color,.22);ctx.fillRect(x2,y,2,2);segment(ctx,[x2-12,y+1],[x2-2,y+1],color,.12,.7);
    }
    const scan=cy+(Math.sin(t*.45)*.35)*h;
    const beam=ctx.createLinearGradient(w*.12,0,w*.88,0);beam.addColorStop(0,rgba(color,0));beam.addColorStop(.5,rgba(color,.34));beam.addColorStop(1,rgba(color,0));
    ctx.strokeStyle=beam;ctx.lineWidth=.8;ctx.beginPath();ctx.moveTo(w*.12,scan);ctx.lineTo(w*.88,scan);ctx.stroke();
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
  function draw(now){
    const t=reduced.matches?0:now*.00032;
    if(fx&&fw&&fh){
      fx.clearRect(0,0,fw,fh);
      const light=fx.createRadialGradient(fw*(.5+px*.28),fh*(.35+py*.2),0,fw*.5,fh*.35,fw*.7);
      light.addColorStop(0,"#221633");light.addColorStop(.5,"#110d1c");light.addColorStop(1,"#08050e");fx.fillStyle=light;fx.fillRect(0,0,fw,fh);
      fx.strokeStyle="#c39aff15";fx.lineWidth=1;fx.beginPath();
      const gap=54,offset=(t*9)%gap;
      for(let x=-gap+offset;x<fw;x+=gap){fx.moveTo(x,0);fx.lineTo(x,fh)}
      for(let y=-gap+offset;y<fh;y+=gap){fx.moveTo(0,y);fx.lineTo(fw,y)}
      fx.stroke();
      for(const [x,y,v,a] of dust){
        const dy=(y*fh+t*(5+v*22))%fh,dx=(x*fw+t*(3+v*8))%fw,col=palettes[Math.floor(a*3)%3];
        fx.fillStyle=rgba(col,.12+a*.31);fx.fillRect(dx,dy,1+a*1.6,1+a*1.6);
        if(a>.82){fx.strokeStyle=rgba(col,.15);fx.beginPath();fx.moveTo(dx-5,dy-8);fx.lineTo(dx,dy);fx.stroke()}
      }
      for(const [x,y,v,a] of streaks){
        const dx=(x*fw+t*(14+v*22))%fw,dy=(y*fh+t*(12+v*32))%fh,col=palettes[Math.floor(a*3)%3];
        const len=8+v*25;
        const tail=fx.createLinearGradient(dx-len,dy-len*.55,dx,dy);
        tail.addColorStop(0,rgba(col,0));tail.addColorStop(1,rgba(col,.19+a*.18));fx.strokeStyle=tail;fx.lineWidth=.8;
        fx.beginPath();fx.moveTo(dx-len,dy-len*.55);fx.lineTo(dx,dy);fx.stroke();
      }
    }
    if(gl&&shader){gl.uniform2f(uniforms[0],liquid.width,liquid.height);gl.uniform1f(uniforms[1],t);gl.uniform2f(uniforms[2],px,py);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}
    for(const art of arts)drawArt(art,t);
  }
  function loop(now){if(!playing)return;if(now-last>32){draw(now);last=now}frame=requestAnimationFrame(loop)}
  function sync(){
    const next=!reduced.matches&&!document.hidden;
    if(next===playing)return;
    playing=next;
    if(playing)frame=requestAnimationFrame(loop);else{cancelAnimationFrame(frame);draw(performance.now())}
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
  liquid.addEventListener("webglcontextlost",e=>{e.preventDefault();shader=null;liquid.classList.remove("ready")});
  liquid.addEventListener("webglcontextrestored",()=>{initGL();resize()});
  initGL();refreshArts();draw(0);sync();
})();
