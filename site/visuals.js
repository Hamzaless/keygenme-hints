(() => {
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  const field=document.getElementById("field");
  const fx=field.getContext("2d");
  const liquid=document.getElementById("liquid");
  const gl=liquid.getContext("webgl",{alpha:false,antialias:false,preserveDrawingBuffer:false});
  let shader=null,uniforms=null,fw=0,fh=0,px=0,py=0,last=0,frame=0,playing=false,arts=[];
  const dust=Array.from({length:180},()=>[Math.random(),Math.random(),Math.random(),Math.random()]);
  const streaks=Array.from({length:32},()=>[Math.random(),Math.random(),Math.random(),Math.random()]);
  const palettes=[[191,133,255],[83,220,255],[255,109,191]];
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
 v+=vec3(.14,.91,1.)*1.35*exp(-sq((r.x-.64)*5.))*smoothstep(-.55,.22,r.y);
 v+=vec3(1.,.26,.68)*1.53*exp(-sq((r.z+.50)*6.))*smoothstep(-.75,.65,r.x);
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
 vec3 col=vec3(.025,.007,.055)+vec3(.18,.045,.34)*halo;
 float ribbon=exp(-abs(uv.y+.18*sin(uv.x*4.+time*.42))*10.);
 col+=vec3(.06,.013,.12)*ribbon;
 if(hit){
   vec3 n=normal(p),r=reflect(rd,n);
   vec3 light=environment(r);
   float fresnel=pow(1.-max(0.,dot(n,-rd)),3.);
   float spec=pow(max(0.,dot(reflect(normalize(vec3(-.4,-.6,-1.)),n),-rd)),30.);
   col=vec3(.025,.008,.045)+light*.87+vec3(.51,.32,.93)*fresnel*.65+vec3(.9,.86,1.)*spec*.85;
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
  function drawArt(art,t){
    const {ctx,w,h,shape}=art;if(!w||!h)return;
    ctx.clearRect(0,0,w,h);const cx=w/2,cy=h/2;
    const color=palettes[shape]||palettes[0];
    const other=palettes[(shape+1)%3];
    ctx.save();
    ctx.globalCompositeOperation="lighter";
    ctx.lineWidth=.6;
    for(let i=0;i<4;i++){
      const r=23+i*17;
      ctx.strokeStyle=rgba(color,.10+i*.035);ctx.beginPath();ctx.ellipse(cx,cy,r*1.65,r*.65,-.28,0,Math.PI*2);ctx.stroke();
    }
    const light=ctx.createRadialGradient(cx,cy,0,cx,cy,h*.6);light.addColorStop(0,rgba(color,.25));light.addColorStop(.4,rgba(other,.075));light.addColorStop(1,rgba(color,0));ctx.fillStyle=light;ctx.fillRect(0,0,w,h);
    if(shape===0){mesh(ctx,outer,t,shape,w,h);mesh(ctx,inner,-t*.75,shape,w,h,.25)}
    if(shape===1){mesh(ctx,outer,t*.7,shape,w,h);mesh(ctx,inner,-t,shape,w,h,.4);mesh(ctx,cube(.28),t*1.8,shape,w,h,.3)}
    if(shape===2){mesh(ctx,core,t*.58,shape,w,h);mesh(ctx,inner,-t,shape,w,h,.2)}
    for(let lane=0;lane<3;lane++){
      const radius=h*(.34+lane*.08);
      const orbit=t*(.85+lane*.18)+shape*.6+lane*2.1;
      const lean=lane*.95+t*.13;
      ctx.lineWidth=1.2;
      for(let j=0;j<42;j++){
        const a=orbit-j*.035,b=orbit-(j+1)*.035;
        const from=projection([Math.cos(a),Math.sin(a),0],.2+lane*.65,0,lean,radius,cx,cy);
        const to=projection([Math.cos(b),Math.sin(b),0],.2+lane*.65,0,lean,radius,cx,cy);
        if(!Number.isFinite(from[0])||!Number.isFinite(to[0]))continue;
        ctx.strokeStyle=rgba(lane===2?other:color,(1-j/42)*.14);
        if(Math.abs(from[0]-to[0])>w||Math.abs(from[1]-to[1])>h)continue;
        ctx.beginPath();ctx.moveTo(from[0],from[1]);ctx.lineTo(to[0],to[1]);ctx.stroke();
      }
      ctx.strokeStyle=rgba(color,.18);ctx.beginPath();ctx.ellipse(cx,cy,radius*1.1,radius*.42,lean,0,Math.PI*2);ctx.stroke();
      const x=cx+Math.cos(orbit)*radius*1.13,y=cy+Math.sin(orbit)*radius*.56;
      const star=ctx.createRadialGradient(x,y,0,x,y,10);star.addColorStop(0,"#fff");star.addColorStop(.23,rgba(lane===2?other:color,.9));star.addColorStop(1,rgba(color,0));ctx.fillStyle=star;ctx.fillRect(x-10,y-10,20,20);
    }
    const count=shape===2?41:24;
    for(let i=0;i<count;i++){
      const a=i*2.399+t*(.45+i%3*.14),r=h*(.27+(i%7)*.043),x=cx+Math.cos(a)*r*1.22,y=cy+Math.sin(a)*r*.8;
      const opacity=.14+.65*Math.pow(.5+.5*Math.sin(t*2+i),5);
      ctx.fillStyle=rgba(i%4===0?other:color,opacity);ctx.fillRect(x,y,1.1+i%3*.4,1.1+i%3*.4);
    }
    const y=(t*26+shape*h*.28)%h;
    const gradient=ctx.createLinearGradient(0,0,w,0);gradient.addColorStop(0,"transparent");gradient.addColorStop(.5,rgba(color,.65));gradient.addColorStop(1,"transparent");
    ctx.strokeStyle=gradient;ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();ctx.restore();
  }
  function draw(now){
    const t=reduced.matches?0:now*.001;
    if(fx&&fw&&fh){
      fx.clearRect(0,0,fw,fh);
      const light=fx.createRadialGradient(fw*(.5+px*.28),fh*(.35+py*.2),0,fw*.5,fh*.35,fw*.7);
      light.addColorStop(0,"#211235");light.addColorStop(.5,"#100b1c");light.addColorStop(1,"#08050e");fx.fillStyle=light;fx.fillRect(0,0,fw,fh);
      fx.strokeStyle="#c39aff15";fx.lineWidth=1;fx.beginPath();
      const gap=54,offset=(t*9)%gap;
      for(let x=-gap+offset;x<fw;x+=gap){fx.moveTo(x,0);fx.lineTo(x,fh)}
      for(let y=-gap+offset;y<fh;y+=gap){fx.moveTo(0,y);fx.lineTo(fw,y)}
      fx.stroke();
      for(const [x,y,v,a] of dust){
        const dy=(y*fh+t*(5+v*22))%fh,dx=(x*fw+t*(3+v*8))%fw,col=palettes[Math.floor(a*3)%3];
        fx.fillStyle=rgba(col,.18+a*.48);fx.fillRect(dx,dy,1+a*1.6,1+a*1.6);
        if(a>.82){fx.strokeStyle=rgba(col,.15);fx.beginPath();fx.moveTo(dx-5,dy-8);fx.lineTo(dx,dy);fx.stroke()}
      }
      for(const [x,y,v,a] of streaks){
        const dx=(x*fw+t*(14+v*22))%fw,dy=(y*fh+t*(12+v*32))%fh,col=palettes[Math.floor(a*3)%3];
        const len=8+v*25;
        const tail=fx.createLinearGradient(dx-len,dy-len*.55,dx,dy);
        tail.addColorStop(0,rgba(col,0));tail.addColorStop(1,rgba(col,.4+a*.27));fx.strokeStyle=tail;fx.lineWidth=.8;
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
