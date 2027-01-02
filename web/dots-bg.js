/* 点线粒子背景：同尺寸小点漂浮，靠近连线 */
(function(){
  'use strict';
  var canvas=document.createElement('canvas');
  canvas.id='dots-bg';canvas.setAttribute('aria-hidden','true');
  var wrap=document.querySelector('.wrap');
  if(wrap&&wrap.parentNode)wrap.parentNode.insertBefore(canvas,wrap);
  else document.body.appendChild(canvas);
  var ctx=canvas.getContext('2d');
  if(!ctx){canvas.remove();return;}
  var N=80,R=1.6,LINK=70,GLOW_R=5.5,MAX_DPR=1.25;
  var W=0,H=0,DPR=1,pts=[];
  var sprites={};
  var LINE_BUCKETS=4;
  var bucketPaths=[];for(var b0=0;b0<LINE_BUCKETS;b0++)bucketPaths.push([]);
  function rnd(a,b){return a+Math.random()*(b-a);}
  function getSprite(rgb){
    if(sprites[rgb])return sprites[rgb];
    var size=GLOW_R*2;
    var c=document.createElement('canvas');
    c.width=Math.ceil(size*DPR);c.height=Math.ceil(size*DPR);
    var g=c.getContext('2d');
    var cx=c.width/2;
    var grd=g.createRadialGradient(cx,cx,0,cx,cx,cx);
    grd.addColorStop(0,'rgba('+rgb+',.85)');
    grd.addColorStop(.3,'rgba('+rgb+',.38)');
    grd.addColorStop(.65,'rgba('+rgb+',.10)');
    grd.addColorStop(1,'rgba('+rgb+',0)');
    g.fillStyle=grd;g.fillRect(0,0,c.width,c.height);
    sprites[rgb]=c;
    return c;
  }
  function applySize(){
    var nW=window.innerWidth||360,nH=window.innerHeight||640;
    if(nW<1||nH<1)return;
    if(pts.length&&W>0&&H>0){
      var sx=nW/W,sy=nH/H,i;
      for(i=0;i<pts.length;i++){pts[i].x*=sx;pts[i].y*=sy;}
    }
    W=nW;H=nH;
    DPR=Math.min(MAX_DPR,window.devicePixelRatio||1);
    canvas.width=Math.round(W*DPR);canvas.height=Math.round(H*DPR);
    canvas.style.width=W+'px';canvas.style.height=H+'px';
    ctx.setTransform(DPR,0,0,DPR,0,0);
  }
  function init(){
    W=0;H=0;pts=[];sprites={};
    applySize();
    for(var i=0;i<N;i++)pts.push({x:rnd(0,W),y:rnd(0,H),vx:rnd(-16,16),vy:rnd(-16,16)});
  }
  function draw(){
    var light=document.documentElement.getAttribute('data-theme')==='light';
    ctx.clearRect(0,0,W,H);
    var rgb=light?'110,85,50':'255,255,255';
    var sp=getSprite(rgb);
    var i,j,p,q,dx,dy,d2,t,bi,arr;
    for(i=0;i<N;i++){
      p=pts[i];
      ctx.drawImage(sp,p.x-GLOW_R,p.y-GLOW_R,GLOW_R*2,GLOW_R*2);
    }
    ctx.fillStyle='rgba('+rgb+',.85)';
    for(i=0;i<N;i++){p=pts[i];ctx.beginPath();ctx.arc(p.x,p.y,R,0,6.2832);ctx.fill();}
    for(bi=0;bi<LINE_BUCKETS;bi++)bucketPaths[bi].length=0;
    for(i=0;i<N;i++){
      p=pts[i];
      for(j=i+1;j<N;j++){
        q=pts[j];dx=p.x-q.x;dy=p.y-q.y;d2=dx*dx+dy*dy;
        if(LINK*LINK<d2)continue;
        t=1-Math.sqrt(d2)/LINK;
        bi=Math.min(LINE_BUCKETS-1,Math.floor(t*LINE_BUCKETS));
        arr=bucketPaths[bi];arr.push(p.x,p.y,q.x,q.y);
      }
    }
    ctx.lineWidth=1;
    var maxA=light?.14:.18;
    for(bi=0;bi<LINE_BUCKETS;bi++){
      arr=bucketPaths[bi];if(!arr.length)continue;
      ctx.strokeStyle='rgba('+rgb+','+(((bi+0.5)/LINE_BUCKETS)*maxA).toFixed(3)+')';
      ctx.beginPath();
      for(var k=0;k<arr.length;k+=4){ctx.moveTo(arr[k],arr[k+1]);ctx.lineTo(arr[k+2],arr[k+3]);}
      ctx.stroke();
    }
  }
  var reduce=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  init();draw();
  window.__dotsStats=function(){return {w:W,h:H,n:pts.length,link:LINK,dpr:DPR,first:pts[0]?[pts[0].x,pts[0].y]:null};};
  if(reduce){window.addEventListener('resize',function(){applySize();draw();},{passive:true});return;}
  var last=0,lastDraw=0;
  function frame(now){
    requestAnimationFrame(frame);
    if(document.hidden)return;
    if(!last)last=now;
    var dt=(now-last)/1000;last=now;
    if(0.05<dt)dt=0.05;
    var i,p;
    for(i=0;i<N;i++){
      p=pts[i];
      p.x+=p.vx*dt;p.y+=p.vy*dt;
      if(p.x<R){p.x=R;p.vx=-p.vx;}
      else if(W-R<p.x){p.x=W-R;p.vx=-p.vx;}
      if(p.y<R){p.y=R;p.vy=-p.vy;}
      else if(H-R<p.y){p.y=H-R;p.vy=-p.vy;}
    }
    if(now-lastDraw<33)return;
    lastDraw=now;
    draw();
  }
  requestAnimationFrame(frame);
  window.addEventListener('resize',applySize,{passive:true});
})();
