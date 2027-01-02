/* 液态玻璃：SVG feDisplacementMap 背景折射 + 果冻按压
   折射引擎基于 shuding/liquid-glass (MIT) / xiaofangstudio/liquid-glass-web (MIT) */
(function(){
  'use strict';
  var SVGNS='http://www.w3.org/2000/svg', XLINK='http://www.w3.org/1999/xlink';
  var uid=0;
  var smoothStep=function(a,b,t){t=Math.max(0,Math.min(1,(t-a)/(b-a)));return t*t*(3-2*t);};
  var roundedRectSDF=function(x,y,w,h,r){
    var qx=Math.abs(x)-w+r,qy=Math.abs(y)-h+r;
    return Math.min(Math.max(qx,qy),0)+Math.hypot(Math.max(qx,0),Math.max(qy,0))-r;
  };
  var SEL='.card,.stat,.tabs,.mode-btn,.btn,.input,.select';
  var MAX_MAP=220;
  var mapCache={};
  var buildCount=0,lastBuildMs=0;

  function idle(fn){if(window.requestIdleCallback)requestIdleCallback(fn,{timeout:300});else setTimeout(fn,0);}

  function makeGlass(el){
    var fid='lg-'+(++uid);
    var svg=document.createElementNS(SVGNS,'svg');
    svg.setAttribute('width','0');svg.setAttribute('height','0');
    svg.style.cssText='position:fixed;top:0;left:0;pointer-events:none;';
    var filter=document.createElementNS(SVGNS,'filter');
    filter.setAttribute('id',fid+'_filter');
    filter.setAttribute('filterUnits','userSpaceOnUse');
    filter.setAttribute('x','0');filter.setAttribute('y','0');
    filter.setAttribute('colorInterpolationFilters','sRGB');
    var feImage=document.createElementNS(SVGNS,'feImage');
    feImage.setAttribute('preserveAspectRatio','none');
    feImage.setAttribute('result',fid+'_map');
    function mkDisp(mul,result){
      var d=document.createElementNS(SVGNS,'feDisplacementMap');
      d.setAttribute('in','SourceGraphic');
      d.setAttribute('in2',fid+'_map');
      d.setAttribute('xChannelSelector','R');
      d.setAttribute('yChannelSelector','G');
      d.setAttribute('scale','0');
      d.setAttribute('result',result);
      return d;
    }
    function mkMask(inp,vals,result){
      var m=document.createElementNS(SVGNS,'feColorMatrix');
      m.setAttribute('in',inp);
      m.setAttribute('type','matrix');
      m.setAttribute('values',vals);
      m.setAttribute('result',result);
      return m;
    }
    function mkBlend(a,b,result){
      var bl=document.createElementNS(SVGNS,'feBlend');
      bl.setAttribute('mode','screen');
      bl.setAttribute('in',a);bl.setAttribute('in2',b);
      if(result)bl.setAttribute('result',result);
      return bl;
    }
    var dR=mkDisp(0.94,'dR'), dG=mkDisp(1,'dG'), dB=mkDisp(1.06,'dB');
    filter.appendChild(feImage);
    filter.appendChild(dR);
    filter.appendChild(mkMask('dR','1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0','cR'));
    filter.appendChild(dG);
    filter.appendChild(mkMask('dG','0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0','cG'));
    filter.appendChild(dB);
    filter.appendChild(mkMask('dB','0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0','cB'));
    filter.appendChild(mkBlend('cR','cG','rg'));
    filter.appendChild(mkBlend('rg','cB',null));
    var disps=[[dR,0.94],[dG,1],[dB,1.06]];
    svg.appendChild(filter);document.body.appendChild(svg);

    var timer=0, lastW=0, lastH=0, baseScale=1, strength=1;
    function applyScale(){for(var i=0;i<disps.length;i++)disps[i][0].setAttribute('scale',String(baseScale*strength*disps[i][1]));}
    function build(w,h){
      var W=w,H=h;
      if(W===undefined){W=el.offsetWidth;H=el.offsetHeight;}
      if(!W||!H)return;
      if(W===lastW&&H===lastH){applyScale();return;}
      lastW=W;lastH=H;
      var k=Math.min(1,MAX_MAP/Math.max(W,H));
      var mw=Math.max(2,Math.round(W*k/16)*16),mh=Math.max(2,Math.round(H*k/16)*16);
      filter.setAttribute('width',W);filter.setAttribute('height',H);
      feImage.setAttribute('width',W);feImage.setAttribute('height',H);
      var key=mw+'x'+mh;
      var c=mapCache[key];
      if(!c){
        var _t0=performance.now();
        var cv=document.createElement('canvas');cv.width=mw;cv.height=mh;
        var ctx=cv.getContext('2d');
        var data=new Uint8ClampedArray(mw*mh*4);
        var raw=[],maxScale=0,i,x,y,d,px,py,dx,dy,ix,iy,s,disp;
        for(i=0;i<data.length;i+=4){
          x=(i/4)%mw;y=Math.floor(i/4/mw);
          ix=x/mw-0.5;iy=y/mh-0.5;
          d=roundedRectSDF(ix,iy,0.3,0.2,0.6);
          disp=smoothStep(0.8,0,d-0.15);
          s=smoothStep(0,1,disp);
          px=(ix*s+0.5)*mw;py=(iy*s+0.5)*mh;
          dx=px-x;dy=py-y;
          if(Math.abs(dx)>maxScale)maxScale=Math.abs(dx);
          if(Math.abs(dy)>maxScale)maxScale=Math.abs(dy);
          raw.push(dx,dy);
        }
        if(maxScale<0.0001)maxScale=1;
        maxScale*=0.5;
        var idx=0;
        for(i=0;i<data.length;i+=4){
          data[i]=(raw[idx++]/maxScale+0.5)*255;
          data[i+1]=(raw[idx++]/maxScale+0.5)*255;
          data[i+2]=0;data[i+3]=255;
        }
        ctx.putImageData(new ImageData(data,mw,mh),0,0);
        c=mapCache[key]={url:cv.toDataURL(),scale:maxScale/k};
        lastBuildMs=performance.now()-_t0;buildCount++;
      }
      feImage.setAttributeNS(XLINK,'href',c.url);
      baseScale=c.scale;
      applyScale();
      var bf="url(#"+fid+"_filter) blur(1px) contrast(1.12) brightness(1.06) saturate(1.35)";
      el.style.backdropFilter=bf;
      el.style.webkitBackdropFilter=bf;
    }
    function schedule(w,h){
      if(timer)return;
      timer=setTimeout(function(){timer=0;idle(function(){build(w,h);});},140);
    }
    build(el._w,el._h);
    if(window.ResizeObserver)new ResizeObserver(function(ents){
      var e=ents[0],r=e.borderBoxSize&&e.borderBoxSize[0];
      var w=r?r.inlineSize:0,h=r?r.blockSize:0;
      if(w>0&&h>0&&(!lastW||!lastH)){build(w,h);return;}
      schedule(w,h);
    }).observe(el);
    el._lg={setStrength:function(s){strength=s;applyScale();}};
    return {el:el};
  }

  function springEase(t){return 1-Math.exp(-5*t)*Math.cos(9*t);}
  function bindJelly(el){
    var pressing=false;
    function down(e){
      if(el.disabled)return;
      pressing=true;
      var r=el.getBoundingClientRect();
      var px=r.width?((e.clientX-r.left)/r.width*100):50;
      var py=r.height?((e.clientY-r.top)/r.height*100):50;
      el.style.transformOrigin=(100-px).toFixed(1)+'% '+(100-py).toFixed(1)+'%';
      el.classList.add('pressing');
      el.style.transform='scale(1.06,.88)';
      if(el._lg)el._lg.setStrength(1.6);
    }
    function up(){
      if(!pressing)return;
      pressing=false;
      el.classList.remove('pressing');
      if(el._lg)el._lg.setStrength(1);
      var t0=performance.now();
      (function step(now){
        var t=Math.min(1,(now-t0)/500);
        var k=1-springEase(t);
        if(t<1){
          el.style.transform='scale('+(1+0.06*k).toFixed(4)+','+(1-0.12*k).toFixed(4)+')';
          requestAnimationFrame(step);
        }else{
          el.style.transform='';
          el.style.transformOrigin='';
        }
      })(t0);
    }
    el.addEventListener('pointerdown',down,{passive:true});
    el.addEventListener('pointerup',up,{passive:true});
    el.addEventListener('pointercancel',up,{passive:true});
    el.addEventListener('pointerleave',up,{passive:true});
  }

  var glassList=[];
  var useGL=!!window.__glGlassActive;
  var queue=[];
  function drain(){
    if(!queue.length)return;
    var t0=performance.now();
    while(queue.length&&performance.now()-t0<12)glassList.push(makeGlass(queue.shift()));
    if(queue.length)setTimeout(drain,0);
  }
  function init(){
    var els=document.querySelectorAll(SEL);
    for(var i=0;i<els.length;i++){
      if(els[i].classList.contains('lg-ready'))continue;
      els[i].classList.add('lg-ready');
      els[i].classList.add('lg-glass');
      queue.push(els[i]);
    }
    var jels=document.querySelectorAll('.btn,.tab,.mode-btn,.wl-item');
    for(var j=0;j<jels.length;j++){
      if(jels[j].classList.contains('lg-jelly'))continue;
      jels[j].classList.add('lg-jelly');
      bindJelly(jels[j]);
    }
    for(var k=0;k<queue.length;k++){queue[k]._w=queue[k].offsetWidth;queue[k]._h=queue[k].offsetHeight;}
    if(drainScheduled)drain();else scheduleDrain();
  }
  var drainScheduled=false;
  function scheduleDrain(){
    if(drainScheduled)return;
    drainScheduled=true;
    var go=function(){setTimeout(drain,0);};
    if(document.readyState==='complete')go();
    else window.addEventListener('load',go);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);
  else init();
  window.__lgInit=init;
  window.__lgStats=function(){return {glass:document.querySelectorAll(".lg-glass").length,maps:Object.keys(mapCache).length,builds:buildCount,lastMs:lastBuildMs};};
})();
