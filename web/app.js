var curMode=null;
var __cfgCache=null;

/* 主题 */
function setThemeBtn(t){
  var b=document.getElementById("thBtn");if(!b)return;
  b.classList.toggle("dark",t!=="light");
  b.setAttribute("aria-label",t==="light"?"切换到深色模式":"切换到浅色模式");
}
function toggleTheme(){
  var html=document.documentElement;
  if(html.getAttribute("data-theme")==="light"){
    html.removeAttribute("data-theme");localStorage.setItem("sc_theme","dark");setThemeBtn("dark");
  }else{
    html.setAttribute("data-theme","light");localStorage.setItem("sc_theme","light");setThemeBtn("light");
  }
}
(function(){
  if(localStorage.getItem("sc_theme")==="light"){document.documentElement.setAttribute("data-theme","light");setThemeBtn("light");}
  else setThemeBtn("dark");
})();

/* 通用 */
function tt(m){
  var t=document.getElementById("toast");if(!t)return;
  t.textContent=m;t.classList.add("show");
  clearTimeout(t._h);t._h=setTimeout(function(){t.classList.remove("show")},2200);
}
function esc(s){return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
function fs(k){k=Number(k)||0;if(k>=1048576)return(k/1048576).toFixed(1)+"G";if(k>=1024)return(k/1024).toFixed(1)+"M";return k+"K";}
function fmtKB(k){return fs(k);}
function ft(ts){if(!ts||ts=="0")return"从未";var d=new Date(Number(ts)*1000);return d.toLocaleString("zh-CN",{month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit"});}
function tk(url){if(!window.WT)return url;return url+(url.indexOf("?")>=0?"&":"?")+"token="+encodeURIComponent(window.WT);}

/* 标签页 */
document.querySelectorAll(".tab").forEach(function(t){
  t.addEventListener("click",function(){
    document.querySelectorAll(".tab").forEach(function(x){x.classList.remove("active")});
    document.querySelectorAll(".page").forEach(function(x){x.classList.remove("on")});
    t.classList.add("active");if(window.__tabInd)window.__tabInd();
    document.getElementById("p-"+t.dataset.p).classList.add("on");if(t.dataset.p==="config"&&typeof updateNow==="function")updateNow();
  });
});

/* 状态总览 */
function setState(locked){
  var e=document.getElementById("stateText");
  if(e)e.textContent=locked?"清理中":"空闲";
}
async function ov(){
  try{
    var d=await(await fetch("/cgi-bin/status.cgi")).json();
    document.getElementById("lastClean").textContent=ft(d.last_clean);
    document.getElementById("totalFreed").textContent=fs(d.total_freed);
    var _oc=document.getElementById("ovClean");if(_oc)_oc.textContent=(d.total_clean||0);
    var _of=document.getElementById("ovFreed");if(_of)_of.textContent=fs(d.total_freed);
    setState(d.locked);
    var nc=document.getElementById("nextClean");
    if(nc)nc.textContent="下次清理："+(d.next_clean?ft(d.next_clean):"--");window.__nextClean=Number(d.next_clean)||0;
    if(d.storage_total){
      var pct=Math.min(100,Math.max(0,Math.round(d.storage_free/d.storage_total*100)));
      document.getElementById("stPct").textContent=pct+"%";
      var ring=document.getElementById("stRing");if(ring)ring.style.strokeDashoffset=(2*Math.PI*50*(1-pct/100)).toFixed(1);
      document.getElementById("stUsed").textContent=fs(d.storage_total-d.storage_free);
      document.getElementById("stFree").textContent=fs(d.storage_free);
      document.getElementById("stTotal").textContent=fs(d.storage_total);
      var _ovf=document.getElementById("ovFree");if(_ovf)_ovf.textContent=fs(d.storage_free);
    }
    var mv=document.getElementById("msVer");
    if(mv){
      mv.textContent=d.version||"-";
      var md=document.getElementById("msDaemon");
      md.innerHTML=d.daemon?"运行中":'<span class="tag tag-err">已停止</span>';
      var mw=document.getElementById("msWeb");
      mw.innerHTML=d.web?"正常":'<span class="tag tag-err">未运行</span>';
      document.getElementById("msLast").textContent=ft(d.last_clean);
      document.getElementById("msNext").textContent=d.next_clean?ft(d.next_clean):"--";
    }
  }catch(e){}
}

/* 清理 */
function selectMode(m){
  curMode=m;
  document.querySelectorAll(".mode-btn").forEach(function(b){b.classList.remove("active")});
  document.querySelector(".mode-btn."+(m===1?"test":"clean")).classList.add("active");
  var hint=document.getElementById("modeHint"),go=document.getElementById("goBtn");
  hint.textContent=m===1?"试运行：只扫描，不删除文件":"清理：删除扫描到的缓存文件";
  document.getElementById("goText").textContent=m===1?"开始试运行":"开始清理";
  go.style.display="flex";
  document.getElementById("res").style.display="none";var _rc=document.getElementById("resCard");if(_rc)_rc.hidden=true;
}
async function run(){
  if(curMode===null){tt("请先选择清理模式");return;}
  var dry=(curMode===1);
  var go=document.getElementById("goBtn"),gt=document.getElementById("goText");
  go.disabled=true;gt.textContent=dry?"正在扫描…":"正在清理…";var cat=document.getElementById("caText");if(cat)cat.textContent=gt.textContent;
  var ca=document.getElementById("cleanAnim");ca.hidden=false;
  document.getElementById("res").style.display="none";var _rc=document.getElementById("resCard");if(_rc)_rc.hidden=true;
  setState(true);
  var t0=Date.now();
  try{
    var resp=await fetch(tk("/cgi-bin/clean.cgi?dry="+(dry?"1":"0")));
    var txt=await resp.text();
    var d=null;try{d=JSON.parse(txt);}catch(e){}
    if(!resp.ok)throw new Error("HTTP "+resp.status);
    if(!d)throw new Error("响应无法解析");
    if(d.ok===false){tt(d.summary||"清理失败");}
    else{
      var res=document.getElementById("res");
      var h='<div class="res-title">'+(dry?"可清理明细":"清理明细")+'</div>';
      if(!dry)h+='<div class="res-big"><b>'+fs(d.freed_kb)+'</b><div class="hint-inline">耗时 '+((Date.now()-t0)/1000).toFixed(2)+' 秒</div></div>';
      res.innerHTML=h;
      res.style.display="block";var _rc=document.getElementById("resCard");if(_rc)_rc.hidden=false;
      var items=[];
      if(d.items&&d.items.length){
        d.items.forEach(function(i){if(i.type==="skip"||i.type==="none")return;items.push({path:i.path,fk:Number(i.freed_kb)||0});});
      }
      if(dry){var est=document.createElement("div");est.className="res-big";est.innerHTML='<span class="hint-inline">预计可释放 </span><b>'+fs(d.freed_kb)+'</b>';res.appendChild(est);}
      if(!items.length){
        var ne=document.createElement("div");ne.className="res-empty";
        ne.textContent=dry?"没有可清理的内容":"已清理干净，没有可清理的内容";
        res.appendChild(ne);
      }
      items.slice(0,25).forEach(function(it){
        var row=document.createElement("div");row.className="res-item";
        row.innerHTML='<span class="p">'+esc(it.path)+'</span><span>'+(it.fk>0?"+"+fs(it.fk):"0")+'</span>';
        res.appendChild(row);
      });
      if(items.length>25){var more=document.createElement("div");more.className="res-more";more.textContent="还有 "+(items.length-25)+" 项";res.appendChild(more);}
    }
    ov();loadLog();
  }catch(e){
    tt("失败："+((e&&e.message)||"网络错误"));
  }finally{
    go.disabled=false;ca.hidden=true;setState(false);
    gt.textContent=dry?"开始试运行":"开始清理";
  }
}


/* 白名单 */
var WL_ITEMS=[
  {path:"/cache",label:"系统根缓存",group:"系统缓存"},
  {path:"/data/cache",label:"系统数据缓存",group:"系统缓存"},
  {path:"/data/system/package_cache",label:"包管理器缓存",group:"系统缓存"},
  {path:"/data/system/app_icons",label:"应用图标缓存",group:"系统缓存"},
  {path:"/data/system/sync",label:"同步缓存",group:"系统缓存"},
  {path:"/data/log",label:"系统日志 (保留7天)",group:"日志与报告"},
  {path:"/data/anr",label:"ANR 报告 (保留7天)",group:"日志与报告"},
  {path:"/data/tombstones",label:"崩溃记录 (保留7天)",group:"日志与报告"},
  {path:"/data/system/dropbox",label:"系统报告 (保留7天)",group:"日志与报告"},
  {path:"/sdcard/DCIM/.thumbnails",label:"相册缩略图",group:"应用与媒体"},
  {path:"/sdcard/Pictures/.thumbnails",label:"图片缩略图",group:"应用与媒体"},
  {path:"/sdcard/Android/data/*/cache",label:"所有应用缓存",group:"应用与媒体"},
  {path:"/sdcard/Android/data/*/files/Cache",label:"应用 files/Cache",group:"应用与媒体"},
  {path:"/sdcard/.FileManagerRecycler",label:"文件管理器回收站",group:"回收站"},
  {path:"/sdcard/.MediaTrash",label:"媒体回收站",group:"回收站"}
];
function wlValidatePath(p){
  p=(p||"").trim();
  if(!p)return "不能为空";
  if(p.charAt(0)!=="/")return "路径须以 / 开头";
  if(!/^\/[A-Za-z0-9._/*-]+$/.test(p))return "含非法字符";
  var parts=p.replace(/\/+$/,"").split("/").filter(Boolean);
  if(parts.length<=1&&["data","sdcard","storage","system","mnt","vendor","apex"].indexOf(parts[0])!==-1)return "太宽泛（一级目录），保护它会使清理失效";
  if(p==="/")return "路径太宽泛";
  return "";
}
function wlRenderItem(it,prot,isCustom){
  var div=document.createElement("div");
  div.className="wl-item"+(prot?" on":"")+(isCustom?" custom":"");
  div.dataset.path=it.path;
  var del=isCustom?'<button class="wl-del" title="移除" onclick="wlRemove(this)"><svg class="ic" aria-hidden="true"><use href="#i-close"/></svg></button>':"";
  div.innerHTML='<span class="wl-text"><span class="wl-label">'+esc(it.label||it.path)+'</span><code>'+esc(it.path)+'</code></span>'+del+'<label class="wl-switch" onclick="event.stopPropagation()"><input type="checkbox" '+(prot?"checked":"")+' onchange="wlChange(this)" data-path="'+esc(it.path)+'"><span class="wl-slider"></span></label>';
  div.addEventListener("click",function(e){
    if(e.target.closest("button,label,input"))return;
    var cb=div.querySelector("input");
    cb.checked=!cb.checked;wlChange(cb);
  });
  return div;
}
function wlRenderGroup(list,g,items,exSet,isCustom){
  var gd=document.createElement("div");gd.className="wl-group";gd.dataset.g=(isCustom?"custom":g);
  gd.innerHTML='<button class="wl-g-head" onclick="wlToggleGroup(this)"><svg class="ic wl-g-arrow" aria-hidden="true"><use href="#i-chevron"/></svg>'+esc(g)+'<span class="wl-g-count">'+items.length+' 项</span></button>';
  var body=document.createElement("div");body.className="wl-group-body";
  items.forEach(function(it){body.appendChild(wlRenderItem(it,isCustom?true:(exSet[it.path]===1),isCustom));});
  gd.appendChild(body);list.appendChild(gd);
}
function wlUpdateSummary(){
  var total=document.querySelectorAll("#wlList .wl-item").length,on=document.querySelectorAll("#wlList .wl-item input:checked").length;
  var el=document.getElementById("wlSummary");if(el)el.textContent="已保护 "+on+" / 共 "+total;
}
async function loadWhitelist(){
  var list=document.getElementById("wlList");list.innerHTML="";
  var excluded=[];
  try{var r=await getCfg();(r.lines||[]).forEach(function(line){if(line.indexOf("EXCLUDE_DIR=")===0){var p=line.substring(12).trim();if(p)excluded.push(p);}});}catch(e){}
  var exSet={};excluded.forEach(function(p){exSet[p]=1;});
  var presetSet={};WL_ITEMS.forEach(function(it){presetSet[it.path]=1;});
  var groups={};
  WL_ITEMS.forEach(function(it){(groups[it.group]=groups[it.group]||[]).push(it);});
  Object.keys(groups).forEach(function(g){wlRenderGroup(list,g,groups[g],exSet,false);});
  var customs=[];excluded.forEach(function(p){if(!presetSet[p])customs.push({path:p,label:p});});
  if(customs.length)wlRenderGroup(list,"自定义",customs,exSet,true);
  var s=document.getElementById("wlSearch");if(s)s.value="";
  wlUpdateSummary();
}
function wlToggleGroup(h){h.closest(".wl-group").classList.toggle("collapsed");}
function wlFilter(){
  var q=((document.getElementById("wlSearch").value||"").toLowerCase());
  document.querySelectorAll("#wlList .wl-item").forEach(function(it){
    var lbl=it.querySelector(".wl-label");
    var txt=((it.dataset.path||"")+" "+(lbl?lbl.textContent:"")).toLowerCase();
    it.style.display=(!q||txt.indexOf(q)!==-1)?"":"none";
  });
  document.querySelectorAll("#wlList .wl-group").forEach(function(g){
    var vis=0;g.querySelectorAll(".wl-item").forEach(function(it){if(it.style.display!=="none")vis++;});
    g.style.display=(q&&vis===0)?"none":"";
  });
}
function wlAdd(){
  var inp=document.getElementById("wlAdd"),p=(inp.value||"").trim();if(!p)return;
  var m=document.getElementById("wlMsg"),err=wlValidatePath(p);
  if(err){if(m){m.textContent=err;m.style.color="var(--err)";}inp.focus();return;}
  var list=document.getElementById("wlList");
  if(list.querySelector('.wl-item[data-path="'+p+'"]')){if(m){m.textContent="该路径已在白名单中";m.style.color="var(--warn)";}return;}
  var cg=list.querySelector(".wl-group[data-g='custom']");
  if(!cg){
    cg=document.createElement("div");cg.className="wl-group";cg.dataset.g="custom";
    cg.innerHTML='<button class="wl-g-head" onclick="wlToggleGroup(this)"><svg class="ic wl-g-arrow" aria-hidden="true"><use href="#i-chevron"/></svg>自定义<span class="wl-g-count">0 项</span></button>';
    var b=document.createElement("div");b.className="wl-group-body";cg.appendChild(b);list.appendChild(cg);
  }
  cg.querySelector(".wl-group-body").appendChild(wlRenderItem({path:p,label:p},true,true));
  cg.querySelector(".wl-g-count").textContent=cg.querySelectorAll(".wl-item").length+" 项";
  inp.value="";
  if(m){m.textContent="已添加，点击保存生效";m.style.color="var(--warn)";}
  wlUpdateSummary();
}
function wlRemove(btn){
  var it=btn.closest(".wl-item");if(!it)return;
  var g=it.closest(".wl-group");
  it.parentNode.removeChild(it);
  if(g){var n=g.querySelectorAll(".wl-item").length,c=g.querySelector(".wl-g-count");if(c)c.textContent=n+" 项";if(n===0)g.style.display="none";}
  var m=document.getElementById("wlMsg");if(m){m.textContent="已移除，点击保存生效";m.style.color="var(--warn)";}
  wlUpdateSummary();
}
function wlChange(cb){
  var it=cb.closest(".wl-item");if(it)it.classList.toggle("on",cb.checked);
  wlUpdateSummary();
  var m=document.getElementById("wlMsg");if(m){m.textContent="已修改，点击保存生效";m.style.color="var(--warn)";}
}
function wlAll(on){
  document.querySelectorAll("#wlList .wl-item:not(.custom) input").forEach(function(cb){cb.checked=!!on;});
  document.querySelectorAll("#wlList .wl-item:not(.custom)").forEach(function(el){var c=el.querySelector("input");if(c)el.classList.toggle("on",c.checked);});
  wlUpdateSummary();
  var m=document.getElementById("wlMsg");if(m){m.textContent="已修改，点击保存生效";m.style.color="var(--warn)";}
}
async function saveWhitelist(){
  var prot=[];
  document.querySelectorAll("#wlList input:checked").forEach(function(cb){prot.push(cb.dataset.path);});
  var keepLines=[],keepAdd=[];
  try{
    var r=await getCfg(true);
    (r.lines||[]).forEach(function(line){
      if(line.indexOf("ADD_DIR=")===0)keepAdd.push(line);
      else if(line.indexOf("EXCLUDE_DIR=")!==0)keepLines.push(line);
    });
  }catch(e){}
  var lines=keepLines.slice();
  keepAdd.forEach(function(l){lines.push(l);});
  prot.forEach(function(p){lines.push("EXCLUDE_DIR="+p);});
  var m=document.getElementById("wlMsg");
  try{
    var d=await(await fetch(tk("/cgi-bin/config.cgi?mode=write"),{method:"POST",body:lines.join("\n")})).json();
    if(d.ok){__cfgCache=null;m.textContent="白名单已保存";m.style.color="var(--ok)";tt("白名单已保存");}
    else{m.textContent="保存失败";m.style.color="var(--err)";}
  }catch(e){tt("保存失败");}
}

/* 定时钟表 */
var clockH=null,clockM=null,clockDrag=null,clockTouched=false;
var __hRot=0,__mRot=0;
function initClock(){
  var face=document.getElementById("clockFace");if(!face)return;
  var ns="";
  ns+='<circle class="clock-cd-bg" cx="120" cy="120" r="112"/>';
  ns+='<circle class="clock-cd" id="clockCd" cx="120" cy="120" r="112"/>';
  for(var i=0;i<24;i++){
    var a=i*15-90;
    var x=(120+Math.cos(a*Math.PI/180)*88).toFixed(1),y=(120+Math.sin(a*Math.PI/180)*88).toFixed(1);
    var x2=(120+Math.cos(a*Math.PI/180)*72).toFixed(1),y2=(120+Math.sin(a*Math.PI/180)*72).toFixed(1);
    ns+='<circle class="clock-tick" id="tk'+i+'" cx="'+x+'" cy="'+y+'" r="'+(i%3===0?4:2.5)+'"/>';
    ns+='<text class="clock-num" x="'+x2+'" y="'+y2+'">'+i+'</text>';
  }
  ns+='<line class="clock-h" id="clockH" x1="120" y1="120" x2="120" y2="72"/>';
  ns+='<line class="clock-m" id="clockM" x1="120" y1="120" x2="120" y2="40"/>';
  ns+='<line class="clock-s" id="clockS" x1="120" y1="120" x2="120" y2="24"/>';
  ns+='<circle class="clock-dot" cx="120" cy="120" r="5"/>';
  face.innerHTML+=ns;
  var sec=document.getElementById("clockS");
  if(sec){var d0=new Date();sec.style.animationDelay=(-(d0.getSeconds()+d0.getMilliseconds()/1000))+"s";}
  if(clockH==null)setClockTime(new Date().getHours(),new Date().getMinutes());
  var box=document.getElementById("clockBox");
  box.addEventListener("pointerdown",function(e){clockDrag="?";});
  box.addEventListener("pointermove",onClockMove);
  box.addEventListener("pointerup",function(){if(clockDrag){clockDrag=null;swingHands();}});
  box.addEventListener("pointerleave",function(){clockDrag=null;});
  updateNow();
  setInterval(updateNow,1000);
}
function updateNow(){var _pc=document.getElementById("p-config");if(_pc&&!_pc.classList.contains("on"))return;
  var el=document.getElementById("clockNow");if(!el)return;
  var d=new Date();
  var p=function(n){return(n<10?"0":"")+n;};
  el.textContent="现在 "+p(d.getHours())+":"+p(d.getMinutes())+":"+p(d.getSeconds());
  var ring=document.getElementById("clockCd");
  if(ring){
    var nc=Number(window.__nextClean)||0;
    var remain=nc?nc-Math.floor(d.getTime()/1000):0;
    var frac=remain>0?(1-Math.min(remain,86400)/86400):0;
    ring.style.strokeDashoffset=(703.72*(1-frac)).toFixed(1);
  }
}
function swingHands(){
  var he=document.getElementById("clockH"),me=document.getElementById("clockM");
  if(!he||!me)return;
  he.style.transition="none";me.style.transition="none";
  var t0=performance.now();
  (function step(now){
    var t=(now-t0)/1000;
    var w=6*Math.exp(-6*t)*Math.cos(22*t);
    he.style.transform="rotate("+(__hRot+w)+"deg)";
    me.style.transform="rotate("+(__mRot+w*2)+"deg)";
    if(t<0.8)requestAnimationFrame(step);
    else{he.style.transition="";me.style.transition="";he.style.transform="rotate("+__hRot+"deg)";me.style.transform="rotate("+__mRot+"deg)";}
  })(t0);
}
function setClockTime(h,m){
  if(h==null||m==null)return;
  clockH=((Math.round(h)%24)+24)%24;clockM=((Math.round(m)%60)+60)%60;
  var el=document.getElementById("clockTime");
  if(el)el.textContent=(clockH<10?"0":"")+clockH+":"+(clockM<10?"0":"")+clockM;
  var hr=(clockH+clockM/60)*15,mr=clockM*6;
  while(hr-__hRot>180)hr-=360;while(hr-__hRot<-180)hr+=360;
  while(mr-__mRot>180)mr-=360;while(mr-__mRot<-180)mr+=360;
  __hRot=hr;__mRot=mr;
  var he=document.getElementById("clockH");
  if(he){he.style.transformOrigin="120px 120px";he.style.transform="rotate("+hr+"deg)";}
  var me=document.getElementById("clockM");
  if(me){me.style.transformOrigin="120px 120px";me.style.transform="rotate("+mr+"deg)";}
  for(var i=0;i<24;i++){var t=document.getElementById("tk"+i);if(t)t.setAttribute("class",i===clockH?"clock-tick active":"clock-tick");}
}
function onClockMove(e){
  if(!clockDrag)return;
  var box=document.getElementById("clockBox"),rect=box.getBoundingClientRect();
  var cx=rect.left+rect.width/2,cy=rect.top+rect.height/2;
  var dx=e.clientX-cx,dy=e.clientY-cy;
  var r=Math.sqrt(dx*dx+dy*dy),scale=rect.width/240;
  var a=Math.atan2(dy,dx)*180/Math.PI+90;if(a<0)a+=360;
  if(clockDrag==="?")clockDrag=(r/scale<64)?"h":"m";
  clockTouched=true;
  if(clockDrag==="h"){
    var th=Math.round(a/15)%24,dh=th-clockH;
    if(dh>12)dh-=24;else if(dh<-12)dh+=24;
    if(dh)setClockTime((clockH+dh+24)%24,clockM);
  }else{
    var tm=Math.round(a/6)%60,dm=tm-clockM;
    if(dm>30)dm-=60;else if(dm<-30)dm+=60;
    if(dm)setClockTime(clockH,(clockM+dm+60)%60);
  }
}
function getClockTime(){return clockH!=null?(clockH<10?"0":"")+clockH+":"+(clockM<10?"0":"")+clockM:"";}
async function loadSchedule(){
  try{
    var r=await getCfg();
    var t="",h="";
    (r.lines||[]).forEach(function(l){
      if(l.indexOf("CLEAN_TIME=")===0)t=l.substring(11).trim();
      if(l.indexOf("CLEAN_HOURS=")===0)h=l.substring(12).trim();
    });
    if(t){var sp=t.split(":");setClockTime(parseInt(sp[0])||0,parseInt(sp[1])||0);clockTouched=true;}
    var sel=document.getElementById("ctHours");if(h)sel.value=h;
  }catch(e){}
}
async function saveSchedule(){
  var t=getClockTime(),h=document.getElementById("ctHours").value;
  if(!((t&&clockTouched)||h)){tt("请先拖动钟表或选择间隔");return;}
  try{
    var r=await getCfg(true);
    var keep=(r.lines||[]).filter(function(l){return l.indexOf("CLEAN_TIME=")!==0&&l.indexOf("CLEAN_HOURS=")!==0;});
    if(t&&clockTouched)keep.push("CLEAN_TIME="+t);
    if(h)keep.push("CLEAN_HOURS="+h);
    var d=await(await fetch(tk("/cgi-bin/config.cgi?mode=write"),{method:"POST",body:keep.join("\n")})).json();
    var m=document.getElementById("cfgMsg");
    if(d.ok){__cfgCache=null;m.textContent="定时设置已保存";m.style.color="var(--ok)";tt("定时设置已保存");}
    else{m.textContent="保存失败";m.style.color="var(--err)";}
  }catch(e){tt("保存失败");}
}
async function clearSchedule(){
  clockTouched=false;
  try{
    var r=await getCfg(true);
    var keep=(r.lines||[]).filter(function(l){return l.indexOf("CLEAN_TIME=")!==0;});
    var d=await(await fetch(tk("/cgi-bin/config.cgi?mode=write"),{method:"POST",body:keep.join("\n")})).json();
    var m=document.getElementById("cfgMsg");
    if(d.ok){__cfgCache=null;m.textContent="已清除每日定时，按间隔清理";m.style.color="var(--ok)";tt("已清除每日定时");}
    else{m.textContent="清除失败";m.style.color="var(--err)";}
    loadSchedule();
  }catch(e){tt("清除失败");}
}

/* 配置 */
var __cfgPending=null;
function getCfg(f){
  if(!f&&__cfgCache)return Promise.resolve(__cfgCache);
  if(!f&&__cfgPending)return __cfgPending;
  var p=fetch("/cgi-bin/config.cgi?mode=read").then(function(r){return r.json();}).then(function(d){__cfgCache=d;__cfgPending=null;return d;},function(e){__cfgPending=null;throw e;});
  if(!f)__cfgPending=p;
  return p;
}
async function loadCfg(){
  try{
    var d=await getCfg();
    document.getElementById("cfg").value=(d.lines||[]).join("\n");
    window.WT="";
    (d.lines||[]).forEach(function(l){if(l.indexOf("WEB_TOKEN=")===0)window.WT=l.substring(10).trim();});
  }catch(e){}
}
async function saveCfg(){
  var c=document.getElementById("cfg").value;
  var m=document.getElementById("cfgMsg");
  try{
    var d=await(await fetch(tk("/cgi-bin/config.cgi?mode=write"),{method:"POST",body:c})).json();
    m.textContent=d.ok?"配置已保存":"保存失败";
    m.style.color=d.ok?"var(--ok)":"var(--err)";
    if(d.ok){__cfgCache=null;tt("配置已保存");}
  }catch(e){tt("保存失败");}
}
async function backupCfg(){
  try{
    var r=await fetch("/cgi-bin/config.cgi?mode=backup");var t=await r.text();
    var blob=new Blob([t],{type:"text/plain;charset=utf-8"});var a=document.createElement("a");
    a.href=URL.createObjectURL(blob);a.download="sjc_config_"+new Date().toISOString().slice(0,10)+".conf";
    document.body.appendChild(a);a.click();a.remove();tt("配置已备份");
  }catch(e){tt("备份失败");}
}
function restoreCfg(inp){
  var f=inp.files&&inp.files[0];if(!f)return;
  var rd=new FileReader();
  rd.onload=function(){
    fetch(tk("/cgi-bin/config.cgi?mode=restore"),{method:"POST",body:rd.result})
      .then(function(r){return r.json();})
      .then(function(d){if(d.ok){tt("配置已恢复");loadCfg();}else tt("恢复失败"+(d.error?"："+d.error:""));})
      .catch(function(){tt("恢复失败");});
  };
  rd.readAsText(f);
  inp.value="";
}

/* 日志 */
function relTime(ts){
  if(!ts)return"";
  var d=(Date.now()-ts)/1000;
  if(d<60)return"刚刚";
  if(d<3600)return Math.floor(d/60)+"分钟前";
  if(d<86400)return Math.floor(d/3600)+"小时前";
  return Math.floor(d/86400)+"天前";
}
function logSummary(c){
  var lines=(c||"").split("\n");
  for(var i=lines.length-1;i>=0;i--){
    var m=lines[i].match(/DONE\|mode=([a-z]+)\|items=([0-9]+)\|freed_kb=([0-9]+)\|time=([0-9]+)s/);
    if(m)return '<div class="log-summary">最近一次清理：<b>'+(m[1]==="test"?"试运行":"清理")+'</b> · '+m[2]+' 项 · 释放 '+fmtKB(m[3])+' · '+m[4]+' 秒</div>';
  }
  return "";
}
function hl(c){
  if(!c)return '<div class="log-empty">暂无日志</div>';
  var out=c.split("\n").map(function(raw){
    var rel="",timeStr="",l=raw;
    var m=l.match(/^\[([0-9-]+ [0-9:]+)\]/);
    if(m){
      var ts=new Date(m[1].replace(/-/g,"/")).getTime();
      rel='<span class="log-rel">'+relTime(ts)+'</span>';
      timeStr='<span class="log-time">'+m[1]+'</span>';
      l=l.substring(m[0].length).replace(/^\s+/,"");
    }
    var cls="",body=esc(l);
    if(l.indexOf("ERR|")===0){cls="log-err";body="错误 "+esc(l.substring(4));}
    else if(l.indexOf("WARN|")===0){cls="log-warn";body="警告 "+esc(l.substring(5));}
    else if(l.indexOf("DONE|")===0){
      cls="log-done";
      var mm=l.match(/^DONE\|mode=([a-z]+)\|items=([0-9]+)\|freed_kb=([0-9]+)\|time=([0-9]+)s/);
      body=mm?"完成 · "+(mm[1]==="test"?"试运行":"清理")+" · "+mm[2]+" 项 · 释放 "+fmtKB(mm[3])+" · "+mm[4]+" 秒":esc(l);
    }
    else if(l.indexOf("CLEAN|")===0){
      cls="log-clean";
      var mm=l.match(/^CLEAN\|([0-9]+)\|([^|]*)\|([0-9]+)\|([0-9]+)/);
      if(mm){var fk=Number(mm[3])-Number(mm[4]);body="清理 "+esc(mm[2])+" · 释放 "+fmtKB(Math.max(0,fk))+" ("+fmtKB(mm[3])+" 到 "+fmtKB(mm[4])+")";}
    }
    else if(l.indexOf("SCAN|")===0){
      cls="log-phase";
      var mm=l.match(/^SCAN\|([0-9]+)\|([^|]*)\|([0-9]+)/);
      if(mm)body="扫描 "+esc(mm[2])+" · "+fmtKB(mm[3]);
    }
    else if(l.indexOf("PHASE|")===0){
      cls="log-phase";
      var mm=l.match(/^PHASE\|([^|]*)\|([0-9]+)s/);
      if(mm)body="阶段 "+esc(mm[1])+" · "+mm[2]+" 秒";
    }
    else if(l.indexOf("DEEP|")===0){
      cls="log-phase";
      var mm=l.match(/^DEEP\|([^|]*)\|?(.*)/);
      if(mm)body="深扫 "+esc(mm[1])+(mm[2]?" · "+esc(mm[2]):"");
    }
    else if(l.indexOf("CONFIG|")===0){cls="log-ctx";body="配置 "+esc(l.substring(7));}
    else if(l.indexOf("SCANINFO|")===0){cls="log-ctx";body="信息 "+esc(l.substring(9));}
    else if(l.indexOf("STORAGE|")===0){cls="log-ctx";var mm=l.match(/free_kb=([0-9]+)/);if(mm)body="可用 "+fmtKB(mm[1]);}
    else if(l.indexOf("CTX|")===0){cls="log-ctx";body=esc(l.substring(4));}
    else if(l.indexOf("START|")===0){cls="log-done";body="开始 "+esc(l.substring(6));}
    else if(l.indexOf("SKIP|")===0){cls="log-skip";}
    return '<div class="log-line '+cls+'">'+timeStr+rel+body+'</div>';
  });
  return logSummary(c)+'<div class="log-lines">'+out.join("")+'</div>';
}
async function loadLog(){
  var n=document.getElementById("ln").value;
  var lt=document.getElementById("ltype");var t=lt?lt.value:"";
  var lq=document.getElementById("lq");var q=lq?lq.value.trim():"";
  var url="/cgi-bin/log.cgi?mode="+((t||q)?"filter":"lines")+"&n="+n+(t?"&type="+t:"")+(q?"&q="+encodeURIComponent(q):"");
  var pd=fetch(url).then(function(r){return r.json();}).catch(function(){return null;});
  var ps=fetch("/cgi-bin/log.cgi?mode=stats").then(function(r){return r.json();}).catch(function(){return null;});
  var d=await pd;
  var lv=document.getElementById("logView");
  var lh=d?hl(d.content||""):'<div class="log-empty">加载失败</div>';
  if(lv._h!==lh){lv._h=lh;lv.innerHTML=lh;}
  var d2=await ps;
  if(d2){
    document.getElementById("logN").textContent=d2.total_clean||0;
    document.getElementById("logF").textContent=fs(d2.total_freed);
    document.getElementById("logS").textContent=fs(d2.size);
    var w=d2.warns||0,er=d2.errors||0;
    document.getElementById("logW").textContent=w;
    document.getElementById("logE").textContent=er;
    document.getElementById("logWwrap").hidden=!w;
    document.getElementById("logEwrap").hidden=!er;
  }
}
async function copyLog(){
  try{
    var d=await(await fetch("/cgi-bin/log.cgi?mode=lines&n=500")).json();
    var t=d.content||"";
    if(navigator.clipboard){navigator.clipboard.writeText(t).then(function(){tt("已复制日志");},function(){fbCopy(t);});}
    else fbCopy(t);
  }catch(e){tt("复制失败");}
}
function fbCopy(t){
  var ta=document.createElement("textarea");ta.value=t;ta.style.position="fixed";ta.style.opacity="0";document.body.appendChild(ta);ta.select();
  try{document.execCommand("copy");tt("已复制日志");}catch(e){tt("复制失败");}
  ta.remove();
}
async function exportDiag(){
  try{
    var r=await fetch("/cgi-bin/diag.cgi");
    var t=await r.text();
    var blob=new Blob([t],{type:"text/plain;charset=utf-8"});
    var a=document.createElement("a");
    a.href=URL.createObjectURL(blob);
    a.download="sjc_diag_"+new Date().toISOString().slice(0,10)+".txt";
    document.body.appendChild(a);a.click();a.remove();
    tt("诊断已导出");
  }catch(e){tt("导出失败");}
}
async function clearLog(){
  if(!confirm("确定清空日志？"))return;
  try{var d=await(await fetch(tk("/cgi-bin/log.cgi?mode=clear"))).json();tt(d.msg||"已清空");loadLog();}catch(e){}
}

/* 工具箱：腾讯游戏 ano_tmp 清理 */
var TAPP_NAMES={
  "com.tencent.tmgp.sgame":"王者荣耀",
  "com.tencent.tmgp.pubgmhd":"和平精英",
  "com.tencent.tmgp.dfm":"三角洲行动",
  "com.tencent.tmgp.codev":"无畏契约：源能行动",
  "com.rekoo.pubgm":"PUBG MOBILE",
  "com.tencent.tmgp.cod":"使命召唤手游",
  "com.tencent.tmgp.cf":"穿越火线：枪战王者",
  "com.tencent.tmgp.dnf":"地下城与勇士：起源",
  "com.tencent.KiHan":"火影忍者",
  "com.tencent.jkchess":"金铲铲之战",
  "com.tencent.lolm":"英雄联盟手游",
  "com.tencent.tmgp.speedmobile":"QQ飞车"
};
function tappName(p){return TAPP_NAMES[p]||p;}
function openTool(){
  var el=document.getElementById("p-tool");if(!el)return;
  el.classList.add("on");el.setAttribute("aria-hidden","false");
  document.documentElement.classList.add("tool-open");
  loadTapps();
}
function toggleTappInfo(){
  var h=document.getElementById("tappHint");if(!h)return;
  h.hidden=!h.hidden;
}
function toggleTappTab(){
  var tab=document.getElementById("tappTab"),body=document.getElementById("tappBody");
  if(!tab||!body)return;
  var open=!tab.classList.contains("open");
  tab.classList.toggle("open",open);
  tab.setAttribute("aria-expanded",open?"true":"false");
  clearTimeout(body._t);
  if(open){
    body.style.height=body.scrollHeight+"px";
    body._t=setTimeout(function(){if(tab.classList.contains("open"))body.style.height="auto";},340);
  }else{
    body.style.height=body.scrollHeight+"px";
    void body.offsetHeight;
    body.style.height="0px";
    body._t=setTimeout(function(){if(!tab.classList.contains("open"))body.style.height="0px";},340);
  }
}
function closeTool(){
  var el=document.getElementById("p-tool");if(!el)return;
  el.classList.remove("on");el.setAttribute("aria-hidden","true");
  document.documentElement.classList.remove("tool-open");
}
function tappRowHtml(a){
  var sz=Number(a.size_kb)||0;
  return '<div class="tapp-item" data-pkg="'+esc(a.pkg)+'">'+
    '<span class="tapp-main"><span class="tapp-name">'+esc(tappName(a.pkg))+'</span><code class="tapp-pkg">'+esc(a.pkg)+'</code></span>'+
    '<span class="tapp-size">'+fs(sz)+'</span>'+
  '</div>';
}
async function loadTapps(keepOld){
  var list=document.getElementById("tappList");if(!list)return;
  if(!keepOld)list.innerHTML='<div class="sk sk-row"></div><div class="sk sk-row"></div>';
  var msg=document.getElementById("tappMsg");if(msg)msg.textContent="";
  try{
    var d=await(await fetch("/cgi-bin/tencent.cgi?mode=list")).json();
    if(!d.ok)throw new Error(d.error||"读取失败");
    var apps=(d.apps||[]).sort(function(a,b){return (Number(b.size_kb)||0)-(Number(a.size_kb)||0);});
    var total=0;apps.forEach(function(a){total+=Number(a.size_kb)||0;});
    var sum=document.getElementById("tappSummary");
    if(sum)sum.textContent=apps.length?"可清理 "+apps.length+" 个应用，共 "+fs(total):"可清理 0 个应用";
    var all=document.getElementById("tallBtn");if(all)all.disabled=!apps.length;
    var html=apps.length?apps.map(tappRowHtml).join(""):'<div class="log-empty">没有找到含 ano_tmp 的应用</div>';
    if(list._html!==html){
      list._html=html;
      list.innerHTML=html;
      list.querySelectorAll(".tapp-item").forEach(function(it){
        it.addEventListener("click",function(){cleanTapp(it.dataset.pkg,it);});
      });
    }
  }catch(e){
    var eh='<div class="log-empty">加载失败：'+esc((e&&e.message)||"网络错误")+'</div>';
    list._html=eh;list.innerHTML=eh;
  }
}
async function cleanTapp(pkg,rowEl){
  if(rowEl&&rowEl.classList.contains("busy"))return;
  if(rowEl)rowEl.classList.add("busy");
  try{
    var d=await(await fetch(tk("/cgi-bin/tencent.cgi?mode=clean&pkg="+encodeURIComponent(pkg)))).json();
    if(!d.ok){tt("清理失败："+(d.error||"未知错误"));if(rowEl)rowEl.classList.remove("busy");return;}
    tt("已清理 "+tappName(pkg)+"，释放 "+fs(d.freed_kb));
  }catch(e){tt("清理失败");if(rowEl)rowEl.classList.remove("busy");return;}
  loadTapps(true);
}
async function cleanAllTapps(){
  var items=document.querySelectorAll("#tappList .tapp-item");
  if(!items.length){tt("没有可清理的应用");return;}
  var names=[];items.forEach(function(it){names.push(tappName(it.dataset.pkg));});
  if(!confirm("确定清理以下 "+items.length+" 个应用的 ano_tmp？\n"+names.join("、")))return;
  var all=document.getElementById("tallBtn");if(all)all.disabled=true;
  var okn=0,fail=0,freed=0;
  for(var i=0;i<items.length;i++){
    var pkg=items[i].dataset.pkg;
    items[i].classList.add("busy");
    try{
      var d=await(await fetch(tk("/cgi-bin/tencent.cgi?mode=clean&pkg="+encodeURIComponent(pkg)))).json();
      if(d.ok){okn++;freed+=Number(d.freed_kb)||0;}else fail++;
    }catch(e){fail++;}
  }
  tt("清理完成："+okn+" 个成功"+(fail?"，"+fail+" 个失败":"")+"，释放 "+fs(freed));
  loadTapps(true);
}

/* 刷新按钮：图标旋转 + 缓停 */
function spinBegin(btn){
  if(!btn)return null;
  var ic=btn.querySelector(".ic");if(!ic)return null;
  btn.disabled=true;
  if(ic._sp)ic._sp.cancel();
  ic._sp=ic.animate([{transform:"rotate(0deg)"},{transform:"rotate(360deg)"}],{duration:900,iterations:Infinity,easing:"linear"});
  return ic;
}
function spinEnd(btn){
  if(!btn)return;
  btn.disabled=false;
  var ic=btn.querySelector(".ic");if(!ic||!ic._sp)return;
  var m=new DOMMatrixReadOnly(getComputedStyle(ic).transform);
  var a=Math.atan2(m.b,m.a)*180/Math.PI;if(a<0)a+=360;
  ic._sp.cancel();ic._sp=null;
  var end=Math.ceil((a+120)/360)*360;
  ic.style.transform="rotate("+a+"deg)";
  var dur=Math.max(260,(end-a)*0.9);
  var fin=ic.animate([{transform:"rotate("+a+"deg)"},{transform:"rotate("+end+"deg)"}],{duration:dur,easing:"cubic-bezier(.2,.7,.3,1)"});
  fin.onfinish=function(){ic.style.transform="";};
}
async function spinRun(btn,fn){
  if(btn&&btn.disabled)return;
  spinBegin(btn);
  var t0=performance.now();
  try{await fn();}
  finally{
    var wait=Math.max(0,420-(performance.now()-t0));
    if(wait)await new Promise(function(r){setTimeout(r,wait);});
    spinEnd(btn);
  }
}
function refreshCfg(btn){return spinRun(btn,loadCfg);}
function refreshLog(btn){return spinRun(btn,loadLog);}
function refreshTapps(btn){return spinRun(btn,function(){return loadTapps(true);});}

/* 初始化 */
ov();loadCfg();loadLog();loadWhitelist();loadSchedule();initClock();
setInterval(function(){if(!document.hidden)ov();},10000);
document.addEventListener("visibilitychange",function(){if(!document.hidden)ov();});

/* 液态玻璃指针高光 + 点击涟漪 */
(function(){
  var lastEl=null;
  function clear(el){if(el)el.classList.remove("lit");}
  function lightEl(el,e){
    var r=el.getBoundingClientRect();
    var g=el._glow;
    if(!g){g=document.createElement("div");g.className="lg-glow";el.appendChild(g);el._glow=g;}
    g.style.transform="translate3d("+(e.clientX-r.left)+"px,"+(e.clientY-r.top)+"px,0)";
    if(el!==lastEl){clear(lastEl);lastEl=el;el.classList.add("lit");}
  }
  function addRipple(el,e){
    var r=el.getBoundingClientRect();
    var sz=Math.max(r.width,r.height);
    var rip=document.createElement("span");
    rip.className="ripple";
    rip.style.width=sz+"px";rip.style.height=sz+"px";
    rip.style.left=(e.clientX-r.left-sz/2)+"px";
    rip.style.top=(e.clientY-r.top-sz/2)+"px";
    el.appendChild(rip);
    setTimeout(function(){rip.remove();},650);
  }
  var pmEv=null,pmRaf=0;
  document.addEventListener("pointermove",function(e){
    if(e.pointerType==="touch")return;
    pmEv=e;
    if(pmRaf)return;
    pmRaf=requestAnimationFrame(function(){
      pmRaf=0;var ev=pmEv;if(!ev)return;
      var t=ev.target;var el=t&&t.closest?t.closest(".lg-glass"):null;
      if(!el||el.classList.contains("tabs")){if(lastEl){clear(lastEl);lastEl=null;}return;}
      lightEl(el,ev);
    });
  },{passive:true});
  document.addEventListener("pointerdown",function(e){
    var t=e.target;var el=t&&t.closest?t.closest(".lg-glass"):null;
    if(!el)return;
    if(el.classList.contains("tabs"))return;
    lightEl(el,e);
    if(!el.classList.contains("tabs"))addRipple(el,e);
  },{passive:true});
  ["pointerup","pointercancel","touchend"].forEach(function(ev){
    document.addEventListener(ev,function(){
      document.querySelectorAll(".lg-glass.lit").forEach(function(x){x.classList.remove("lit");});
      lastEl=null;
    },{passive:true});
  });
})();

/* 性能调试面板：长按顶部标题栏切换 */
(function(){
  var panel=document.createElement("div");
  panel.id="dbgPanel";panel.className="dbg-panel";panel.hidden=true;
  document.body.appendChild(panel);
  var raf=0,frames=0,last=0,startT=0,fps=0,long=0,maxFrame=0;
  function loop(now){
    if(!last)last=now;
    var dt=now-last;last=now;
    if(dt>0){frames++;if(dt>50)long++;if(dt>maxFrame)maxFrame=dt;}
    if(now-startT>=1000){fps=Math.round(frames*1000/(now-startT));frames=0;startT=now;maxFrame=0;}
    var s=window.__lgStats?window.__lgStats():{};
    panel.innerHTML="<b>FPS</b> "+fps+" · 长帧 "+long+" · 最大 "+(maxFrame?maxFrame.toFixed(0):0)+"ms<br><b>玻璃</b> "+s.glass+" · 贴图 "+s.maps+" · 构建 "+s.builds+" 次 / 最近 "+(s.lastMs||0).toFixed(1)+"ms<br><b>主题</b> "+(document.documentElement.getAttribute("data-theme")||"dark")+" · 长按标题栏隐藏";
    raf=requestAnimationFrame(loop);
  }
  function start(){if(raf)return;frames=0;long=0;maxFrame=0;last=0;startT=performance.now();raf=requestAnimationFrame(loop);}
  function stop(){if(raf)cancelAnimationFrame(raf);raf=0;}
  var t=0,head=document.querySelector(".head");
  function toggle(){panel.hidden=!panel.hidden;if(panel.hidden)stop();else start();}
  if(head){
    head.addEventListener("pointerdown",function(){clearTimeout(t);t=setTimeout(toggle,600);});
    ["pointerup","pointerleave","pointercancel"].forEach(function(ev){head.addEventListener(ev,function(){clearTimeout(t);});});
  }
})();

/* 标签栏液态滑块 */
(function(){
  function upd(){
    var nav=document.querySelector(".tabs"),ind=document.getElementById("tabInd"),a=document.querySelector(".tab.active");
    if(!nav||!ind||!a)return;
    ind.style.width=a.offsetWidth+"px";
    ind.style.transform="translateX("+a.offsetLeft+"px)";
  }
  window.__tabInd=upd;
  window.addEventListener("resize",upd,{passive:true});
  window.addEventListener("load",upd);
  setTimeout(upd,450);
  setTimeout(upd,120);
  upd();
})();

/* 日志行点击展开 */
(function(){
  var lv=document.getElementById("logView");
  if(lv)lv.addEventListener("click",function(e){
    var ln=e.target.closest?e.target.closest(".log-line"):null;
    if(ln)ln.classList.toggle("open");
  });
})();

