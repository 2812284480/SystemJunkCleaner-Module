/* WebGL 程序化背景层（混合渲染优化）
   只绘制背景色块与极光，卡片玻璃效果交给 CSS，避免边缘折射伪影 */
(function(){
  'use strict';
  var canvas=document.createElement('canvas');
  canvas.id='gl-bg';
  document.body.insertBefore(canvas,document.body.firstChild);
  var opts={alpha:false,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:true,powerPreference:'high-performance'};
  var gl=null;
  try{gl=canvas.getContext('webgl',opts)||canvas.getContext('experimental-webgl',opts);}catch(e){}
  if(!gl){canvas.remove();return;}
  window.__glGlassActive=true;
  document.documentElement.classList.add('gl-on');

  var VS='attribute vec2 a;varying vec2 v;void main(){v=a*0.5+0.5;gl_Position=vec4(a,0.0,1.0);}';
  var FS=[
    'precision mediump float;',
    'varying vec2 v;',
    'uniform float uTime;uniform float uTheme;',
    'vec3 bg(vec2 p){',
    '  float t=uTime;vec3 c=mix(vec3(0.031,0.031,0.039),vec3(0.969,0.961,0.941),uTheme);',
    '  vec2 b1=vec2(0.16+0.07*sin(t*0.23),0.10+0.06*cos(t*0.19));',
    '  vec2 b2=vec2(0.84+0.06*cos(t*0.21),0.88+0.07*sin(t*0.25));',
    '  float d1=smoothstep(0.66,0.0,length((p-b1)*vec2(1.0,1.7)));',
    '  float d2=smoothstep(0.66,0.0,length((p-b2)*vec2(1.0,1.7)));',
    '  c=mix(c,mix(vec3(0.47,0.59,1.0),vec3(0.96,0.60,0.22),uTheme),d1*mix(0.55,0.30,uTheme));',
    '  c=mix(c,mix(vec3(0.24,0.78,0.94),vec3(0.95,0.45,0.40),uTheme),d2*mix(0.45,0.24,uTheme));',
    '  float au=0.5+0.5*sin(p.x*7.0+p.y*4.0+t*0.45);',
    '  c+=mix(vec3(0.09,0.11,0.18),vec3(0.96,0.72,0.38),uTheme)*au*mix(0.45,0.12,uTheme);',
    '  return c;',
    '}',
    'void main(){gl_FragColor=vec4(bg(v),1.0);}'
  ].join('\n');

  function sh(type,src){var s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);return s;}
  var vs=sh(gl.VERTEX_SHADER,VS),fs=sh(gl.FRAGMENT_SHADER,FS);
  var prog=gl.createProgram();gl.attachShader(prog,vs);gl.attachShader(prog,fs);gl.linkProgram(prog);
  if(!gl.getProgramParameter(prog,gl.LINK_STATUS)){canvas.remove();document.documentElement.classList.remove('gl-on');window.__glGlassActive=false;return;}
  gl.useProgram(prog);
  var buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
  var loc=gl.getAttribLocation(prog,'a');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
  var uTime=gl.getUniformLocation(prog,'uTime'),uTheme=gl.getUniformLocation(prog,'uTheme');

  function resize(){
    var W=window.innerWidth||360,H=window.innerHeight||640;
    var s=Math.max(0.45,Math.min(0.7,340/Math.max(W,1)));
    canvas.width=Math.max(2,Math.round(W*s));
    canvas.height=Math.max(2,Math.round(H*s));
    gl.viewport(0,0,canvas.width,canvas.height);
  }
  var last=0,raf=0;
  function frame(now){
    raf=requestAnimationFrame(frame);
    if(document.hidden)return;
    if(now-last<33)return;
    last=now;
    gl.uniform1f(uTime,now/1000);
    gl.uniform1f(uTheme,document.documentElement.getAttribute('data-theme')==='light'?1:0);
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  }
  resize();
  window.addEventListener('resize',resize,{passive:true});
  raf=requestAnimationFrame(frame);
})();
