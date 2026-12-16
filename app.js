(function(){
"use strict";
const MS=60000, MON=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const GR=[{k:"D",n:"Depression",lo:0},{k:"DD",n:"Deep depression",lo:28},{k:"CS",n:"Cyclonic storm",lo:34},{k:"SCS",n:"Severe cyclonic storm",lo:48},{k:"VSCS",n:"Very severe cyclonic storm",lo:64},{k:"ESCS",n:"Extremely severe cyclonic storm",lo:90},{k:"SuCS",n:"Super cyclonic storm",lo:120}];
const gcol=i=>i<0?"var(--gx)":`var(--g${i})`;
const gidx=w=>{if(w==null)return -1;let g=0;for(let i=0;i<GR.length;i++)if(w>=GR[i].lo)g=i;return g};
const SEAS=[{k:"pre",n:"Pre-monsoon",sub:"Mar-May",m:[2,3,4],c:"var(--s1)"},{k:"mon",n:"Monsoon",sub:"Jun-Sep",m:[5,6,7,8],c:"var(--s4)"},{k:"post",n:"Post-monsoon",sub:"Oct-Nov",m:[9,10],c:"var(--s3)"},{k:"win",n:"Winter",sub:"Dec-Feb",m:[11,0,1],c:"var(--s2)"}];
const seasOf=m=>SEAS.find(s=>s.m.includes(m));
const fmtD=m=>{const d=new Date(m*MS);return d.getUTCDate()+" "+MON[d.getUTCMonth()]+" "+d.getUTCFullYear()};
const fmtDT=m=>{const d=new Date(m*MS);return d.getUTCDate()+" "+MON[d.getUTCMonth()]+" "+d.getUTCFullYear()+" "+String(d.getUTCHours()).padStart(2,"0")+"00Z"};

/* ---- data ---- */
const land=JSON.parse(document.getElementById("land").textContent);
const raw=JSON.parse(document.getElementById("trk").textContent);
const hav=(a,b,c,d)=>{const p=Math.PI/180,h=Math.sin((c-a)*p/2)**2+Math.cos(a*p)*Math.cos(c*p)*Math.sin((d-b)*p/2)**2;return 12742*Math.asin(Math.sqrt(h))};
const S=raw.map(([id,name,basin,year,pts])=>{
  const P=pts.map(p=>({t:p[0],lat:p[1],lon:p[2],w:p[3],p:p[4]}));
  let pk=null,mp=null,dist=0,ace=0;
  for(let i=0;i<P.length;i++){
    if(P[i].w!=null&&(pk==null||P[i].w>pk))pk=P[i].w;
    if(P[i].p!=null&&(mp==null||P[i].p<mp))mp=P[i].p;
    if(i){dist+=hav(P[i-1].lat,P[i-1].lon,P[i].lat,P[i].lon);
      if(P[i].w>=34){const dh=Math.min((P[i].t-P[i-1].t)/60,6);ace+=1e-4*P[i].w*P[i].w*dh/6}}
  }
  const t0=P[0].t,t1=P[P.length-1].t,m=new Date(t0*MS).getUTCMonth();
  return {id,name:name||"",basin,year,P,pk,mp,dist,ace,t0,t1,m,season:seasOf(m).k,g:gidx(pk),
    label:name||("Unnamed "+(basin==="AS"||basin==="ARB"?"AS":"BoB")+" system"),
    line:P.map(p=>[p.lon,p.lat])};
});
const Y0=d3.min(S,d=>d.year),Y1=d3.max(S,d=>d.year);

/* ---- state ---- */
const REDUCE=matchMedia("(prefers-reduced-motion: reduce)").matches;
const st={y0:Y0,y1:Y1,customYears:new Set(),yearMode:"simultaneous",basins:new Set(["BOB","AS"]),seasons:new Set(SEAS.map(s=>s.k)),minint:-1,colorby:"peak",layer:"tracks",q:"",sel:null,hover:null,hl:null,box:null,replay:null};
const bkey=b=>b==="ARB"||b==="AS"?"AS":"BOB";
S.forEach(s=>s.bk=bkey(s.basin));
function pass(s,skip){
  if(skip!=="year"){
    if(st.customYears.size){if(!st.customYears.has(s.year))return false}
    else if(s.year<st.y0||s.year>st.y1)return false;
  }
  if(!st.basins.has(s.bk))return false;
  if(skip!=="month"&&!st.seasons.has(s.season))return false;
  if(st.minint>=0&&s.g<st.minint)return false;
  if(st.q){const q=st.q.toLowerCase();if(!(s.name.toLowerCase().includes(q)||String(s.year)===q.trim()))return false}
  if(st.box){const b=st.box;if(!s.P.some(p=>p.lon>=b[0]&&p.lon<=b[2]&&p.lat>=b[1]&&p.lat<=b[3]))return false}
  return true;
}
let F=[],ANIM=true;
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));

/* ---- controls ---- */
function mkChips(el,items,set,onchange){
  el.innerHTML="";
  items.forEach(it=>{const b=document.createElement("button");b.className="chip";b.type="button";b.textContent=it.label;b.title=it.title||"";
    b.setAttribute("aria-pressed",set.has(it.k));
    b.onclick=()=>{set.has(it.k)?set.delete(it.k):set.add(it.k);if(!set.size)items.forEach(i=>set.add(i.k));mkChips(el,items,set,onchange);onchange()};el.appendChild(b)});
}
function seg(id,items,val,cb){
  const el=$(id);el.innerHTML="";
  items.forEach(it=>{const b=document.createElement("button");b.type="button";b.textContent=it.label;b.title=it.title||"";b.dataset.v=it.v;
    b.setAttribute("aria-pressed",String(it.v===val));
    b.onclick=()=>{[...el.children].forEach(c=>c.setAttribute("aria-pressed",String(c===b)));cb(it.v)};el.appendChild(b)});
}
const DECADES=[{v:"all",label:"All"},{v:"1980",label:"80s",a:1982,b:1989},{v:"1990",label:"90s",a:1990,b:1999},{v:"2000",label:"00s",a:2000,b:2009},{v:"2010",label:"10s",a:2010,b:2019},{v:"2020",label:"20s",a:2020,b:2025}];
function syncYears(){
  $("y0").value=st.y0;$("y1").value=st.y1;
  const span=Y1-Y0;$("yfill").style.left=((st.y0-Y0)/span*100)+"%";$("yfill").style.right=((Y1-st.y1)/span*100)+"%";
  const m=st.customYears.size?null:DECADES.find(d=>d.a?d.a===st.y0&&d.b===st.y1:(st.y0===Y0&&st.y1===Y1));
  [...$("decade").children].forEach(c=>c.setAttribute("aria-pressed",String(!!m&&c.dataset.v===m.v)));
}
function renderYearSelection(){
  const host=$("selectedYears"),years=[...st.customYears].sort((a,b)=>a-b);
  host.innerHTML="";
  if(!years.length)host.innerHTML='<span class="small">No individual years selected — using the year range below.</span>';
  years.forEach(y=>{
    const token=document.createElement("span");token.className="year-token";
    const label=document.createElement("span");label.textContent=y;token.appendChild(label);
    const remove=document.createElement("button");remove.type="button";remove.textContent="×";remove.setAttribute("aria-label","Remove "+y);
    remove.onclick=()=>{st.customYears.delete(y);renderYearSelection();syncYears();update()};
    token.appendChild(remove);host.appendChild(token);
  });
  $("yearCompare").classList.toggle("active",years.length>0);
  $("yearStatus").textContent=years.length
    ? `${years.length} season${years.length===1?"":"s"} selected · ${F.length} cyclone systems shown · ${st.yearMode==="simultaneous"?"all selected seasons animate together":"seasons animate one after another"}`
    : "Select one or more years to activate custom comparison.";
  $("yearPick").querySelectorAll("option").forEach(o=>{if(o.value)o.disabled=st.customYears.has(+o.value)});
}
function buildControls(){
  const pick=$("yearPick");
  pick.innerHTML='<option value="">Choose year…</option>'+d3.range(Y0,Y1+1).map(y=>`<option value="${y}">${y}</option>`).join("");
  $("addYear").onclick=()=>{
    const y=+$("yearPick").value;if(!y||st.customYears.has(y))return;
    st.customYears.add(y);$("yearPick").value="";renderYearSelection();syncYears();update();
  };
  $("clearYears").onclick=()=>{st.customYears.clear();renderYearSelection();syncYears();update()};
  seg("yearMode",[{v:"simultaneous",label:"Together"},{v:"sequential",label:"One year at a time"}],st.yearMode,v=>{st.yearMode=v;renderYearSelection();update(false)});
  [["y0",Y0],["y1",Y1]].forEach(([id,v])=>{const e=$(id);e.min=Y0;e.max=Y1;e.value=v});
  $("y0").oninput=()=>{st.customYears.clear();renderYearSelection();st.y0=+$("y0").value;if(st.y0>st.y1)st.y1=st.y0;syncYears();update(false)};
  $("y1").oninput=()=>{st.customYears.clear();renderYearSelection();st.y1=+$("y1").value;if(st.y1<st.y0)st.y0=st.y1;syncYears();update(false)};
  seg("decade",DECADES,"all",v=>{st.customYears.clear();renderYearSelection();const d=DECADES.find(x=>x.v===v);st.y0=d.a||Y0;st.y1=d.b||Y1;syncYears();update()});
  mkChips($("basin"),[{k:"BOB",label:"Bay of Bengal"},{k:"AS",label:"Arabian Sea"}],st.basins,()=>update());
  const si=SEAS.map(s=>({k:s.k,label:s.n,title:s.sub}));
  window._seasChips=()=>mkChips($("season"),si,st.seasons,()=>update());_seasChips();
  seg("minint",[{v:-1,label:"All"},{v:1,label:"DD"},{v:2,label:"CS"},{v:3,label:"SCS"},{v:4,label:"VSCS"},{v:5,label:"ESCS"}],-1,v=>{st.minint=v;update()});
  seg("colorby",[{v:"peak",label:"Strength"},{v:"season",label:"Season"},{v:"decade",label:"Decade"}],"peak",v=>{st.colorby=v;update()});
  seg("layer",[{v:"tracks",label:"Tracks"},{v:"genesis",label:"+ Origin"},{v:"density",label:"Density"}],"tracks",v=>{st.layer=v;update()});
  $("q").oninput=e=>{st.q=e.target.value.trim();update(false)};
  syncYears();renderYearSelection();
}

/* ---- map ---- */
const svg=d3.select("#map");
let W=800,H=600,proj,path;
const gW=svg.append("g");
const gSea=gW.append("g"),gLand=gW.append("g"),gDen=gW.append("g"),gTr=gW.append("g"),gHit=gW.append("g"),gBox=gW.append("g"),gSel=gW.append("g"),gRep=gW.append("g"),gLab=gW.append("g");
const gDrag=svg.append("rect").attr("class","dragbox").attr("display","none");
let zk=1;
const zoom=d3.zoom().scaleExtent([1,16]).on("zoom",e=>{gW.attr("transform",e.transform);zk=e.transform.k;scaleMarks()});
svg.call(zoom);
function setup(){
  const r=$("map").getBoundingClientRect();W=Math.max(300,r.width);H=Math.max(300,r.height);
  svg.attr("viewBox",`0 0 ${W} ${H}`);
  proj=d3.geoMercator().fitExtent([[6,6],[W-6,H-6]],{type:"MultiPoint",coordinates:[[46,0],[104,34]]});
  path=d3.geoPath(proj);
  zoom.translateExtent([[0,0],[W,H]]).extent([[0,0],[W,H]]);
  gSea.selectAll("*").remove();gLand.selectAll("*").remove();
  gSea.append("path").attr("class","grat").attr("d",path(d3.geoGraticule().step([10,10]).extent([[40,-10],[110,40]])()));
  for(let lon=50;lon<=100;lon+=10){const p=proj([lon,0.4]);gSea.append("text").attr("class","glab").attr("x",p[0]+3).attr("y",H-8).text(lon+"°E")}
  for(let lat=10;lat<=30;lat+=10){const p=proj([46.5,lat]);gSea.append("text").attr("class","glab").attr("x",8).attr("y",p[1]-3).text(lat+"°N")}
  gLand.append("path").attr("class","land").attr("d",path({type:"MultiPolygon",coordinates:land}));
  draw();
}
function scaleMarks(){
  gSel.selectAll("circle.pt").attr("r",3.6/zk);
  gSel.selectAll("circle.ring,circle.hlpt").attr("r",function(){return(this.classList.contains("hlpt")?8:5)/zk});
  gRep.selectAll("circle.head").attr("r",5.5/zk);gRep.selectAll("circle.halo").attr("r",5.5/zk);
  gDen.selectAll("circle.gen").attr("r",3.2/zk).attr("stroke-width",1/zk);
  gLab.selectAll("text").attr("font-size",11.5/zk).attr("stroke-width",3.5/zk);
}
const DEC=["var(--d0)","var(--d1)","var(--d2)","var(--d3)","var(--d4)"];
const YEAR_COLORS=["#176b68","#b45d45","#5d7896","#a17a37","#7b638e","#56856b","#ad6c82","#4e8794","#8a684d","#527b7a"];
function yearColor(year){
  const years=[...st.customYears].sort((a,b)=>a-b),i=Math.max(0,years.indexOf(year));
  if(i<YEAR_COLORS.length)return YEAR_COLORS[i];
  return `hsl(${(year*47)%360} 38% 43%)`;
}
function colorOf(s){
  if(st.customYears.size)return yearColor(s.year);
  if(st.colorby==="peak")return gcol(s.g);
  if(st.colorby==="season")return SEAS.find(x=>x.k===s.season).c;
  return DEC[Math.max(0,Math.min(4,Math.floor(s.year/10)-198))];
}
function colorLegend(){
  const L=$("legend");let h="",rows=[];
  if(st.layer==="density"){h='<div class="t">Track density</div><div class="row">Brighter = more track positions</div>'}
  else if(st.customYears.size){h='<div class="t">Selected year</div>'+[...st.customYears].sort((a,b)=>a-b).map(y=>`<div class="row"><i style="background:${yearColor(y)}"></i>${y}</div>`).join("")}
  else if(st.colorby==="peak"){h='<div class="t">Peak wind (IMD grade)</div>'+GR.map((g,i)=>`<div class="row" data-i="${i}"><i style="background:${gcol(i)}"></i>${g.k} <span style="color:var(--ink3)">${g.lo?g.lo+"+ kt":"<28 kt"}</span></div>`).join("")+`<div class="row" data-i="-1"><i style="background:var(--gx)"></i>No intensity in source</div>`}
  else if(st.colorby==="season"){h='<div class="t">Season of formation</div>'+SEAS.map(s=>`<div class="row" data-i="${s.k}"><i style="background:${s.c}"></i>${s.n} <span style="color:var(--ink3)">${s.sub}</span></div>`).join("")}
  else{h='<div class="t">Decade</div>'+["1980s","1990s","2000s","2010s","2020s"].map((d,i)=>`<div class="row" data-i="${i}"><i style="background:${DEC[i]}"></i>${d}</div>`).join("")}
  L.innerHTML=h;
  L.querySelectorAll(".row[data-i]").forEach(r=>{const v=r.dataset.i;
    r.onpointerenter=()=>setHL(s=>st.colorby==="peak"?s.g===+v:st.colorby==="season"?s.season===v:Math.max(0,Math.min(4,Math.floor(s.year/10)-198))===+v);
    r.onpointerleave=()=>setHL(null)});
}
const trkW=d=>1+Math.min(1.6,Math.max(0,d.g*.3));
function trkO(d){
  if(st.replay)return customReplay?.34:.06;
  if(st.hover)return d===st.hover?1:.16;
  if(st.hl)return st.hl(d)?1:.06;
  if(st.sel)return d===st.sel?0:.2;
  return .6+.05*Math.max(0,d.g);
}
function trkSW(d){if(d===st.hover)return 3.6;if(st.hl&&st.hl(d))return trkW(d)+1.2;return trkW(d)}
function setHL(fn){st.hl=fn;hl()}
function hl(){gTr.selectAll("path").attr("stroke-width",trkSW).attr("opacity",trkO)}
function draw(){
  const rep=!!st.replay;
  const line=d3.line().x(d=>proj(d)[0]).y(d=>proj(d)[1]);
  const sorted=F.slice().sort((a,b)=>a.g-b.g);
  gDen.selectAll("*").remove();
  if(st.layer==="density"){
    const pts=[];F.forEach(s=>s.P.forEach(p=>pts.push(proj([p.lon,p.lat]))));
    const dens=d3.contourDensity().x(d=>d[0]).y(d=>d[1]).size([W,H]).bandwidth(11).thresholds(11)(pts);
    gDen.selectAll("path").data(dens).join("path").attr("d",d3.geoPath()).attr("fill","var(--accent)").attr("stroke","none")
      .attr("fill-opacity",0).transition().duration(REDUCE?0:700).delay((d,i)=>i*35).attr("fill-opacity",(d,i)=>.05+.5*(i/dens.length));
  }
  const showTr=st.layer!=="density";
  gTr.style("display",showTr?null:"none");gHit.style("display",showTr&&!rep?null:"none");
  gTr.selectAll("path").data(sorted,d=>d.id).join(
    en=>en.append("path").classed("fadein",true).style("animation-delay",d=>REDUCE?"0ms":Math.round((d.year-Y0)/(Y1-Y0)*1300)+"ms")
  ).classed("trk",true).attr("d",d=>line(d.line)).attr("stroke",colorOf).attr("stroke-width",trkSW).attr("opacity",trkO);
  gHit.selectAll("path").data(sorted,d=>d.id).join("path").attr("class","hit").attr("d",d=>line(d.line))
    .on("pointerenter",(e,d)=>{st.hover=d;showTip(e,d);hl()}).on("pointermove",(e,d)=>showTip(e,d))
    .on("pointerleave",()=>{st.hover=null;$("tip").hidden=true;hl()}).on("click",(e,d)=>{e.stopPropagation();select(d)});
  if(st.layer==="genesis"&&!rep){
    gDen.selectAll("circle.gen").data(F).join("circle").attr("class","gen pt").attr("cx",d=>proj([d.P[0].lon,d.P[0].lat])[0]).attr("cy",d=>proj([d.P[0].lon,d.P[0].lat])[1])
      .attr("r",3.2/zk).attr("fill","var(--panel)").attr("stroke",colorOf).attr("stroke-width",1/zk).attr("pointer-events","none");
  }
  gBox.selectAll("rect").data(st.box?[st.box]:[]).join("rect").attr("class","areabox")
    .attr("x",d=>proj([d[0],d[3]])[0]).attr("y",d=>proj([d[0],d[3]])[1]).attr("width",d=>proj([d[2],d[3]])[0]-proj([d[0],d[3]])[0]).attr("height",d=>proj([d[0],d[1]])[1]-proj([d[0],d[3]])[1]);
  drawSel();colorLegend();
}
function showTip(e,d){
  const t=$("tip"),r=$("map").getBoundingClientRect();
  t.hidden=false;
  t.innerHTML=`<b>${esc(d.label)}</b> <span class="muted">${d.year}</span><br><span class="v">${fmtD(d.t0)} to ${fmtD(d.t1)}</span><br>${d.pk!=null?`Peak <b>${d.pk} kt</b> (${GR[d.g].k})`:"Intensity not in source"}`;
  let x=e.clientX-r.left+16,y=e.clientY-r.top+16;if(x>r.width-260)x-=280;if(y>r.height-100)y-=100;
  t.style.left=x+"px";t.style.top=y+"px";
}
function drawSel(){
  gSel.selectAll("*").remove();gLab.selectAll("*").remove();
  const s=st.sel;if(!s||st.replay)return;
  const P=s.P,X=p=>proj([p.lon,p.lat]);
  gSel.append("path").attr("class","trk").attr("d",d3.line().x(d=>X(d)[0]).y(d=>X(d)[1])(P)).attr("stroke","var(--panel)").attr("stroke-width",7).attr("opacity",.85);
  for(let i=1;i<P.length;i++){
    gSel.append("line").attr("class","trk seg-in").style("animation-delay",REDUCE?"0ms":(i*28)+"ms").attr("x1",X(P[i-1])[0]).attr("y1",X(P[i-1])[1])
      .attr("x2",X(P[i])[0]).attr("y2",X(P[i])[1]).attr("stroke",gcol(gidx(P[i].w))).attr("stroke-width",3.8);
  }
  gSel.selectAll("circle.pt").data(P).join("circle").attr("class","pt").style("animation-delay",(d,i)=>REDUCE?"0ms":(i*28)+"ms").attr("cx",d=>X(d)[0]).attr("cy",d=>X(d)[1])
    .attr("r",3.6/zk).attr("fill",d=>gcol(gidx(d.w))).attr("stroke","var(--panel)").attr("stroke-width",1.3).attr("vector-effect","non-scaling-stroke")
    .on("pointerenter",(e,d)=>{const t=$("tip"),r=$("map").getBoundingClientRect();t.hidden=false;t.innerHTML=`<b>${esc(s.label)}</b><br><span class="v">${fmtDT(d.t)}<br>${d.lat.toFixed(1)}°N ${d.lon.toFixed(1)}°E<br>${d.w!=null?d.w+" kt":"no wind"}${d.p!=null?" · "+d.p+" hPa":""}</span>`;let x=e.clientX-r.left+16,y=e.clientY-r.top+16;if(x>r.width-260)x-=280;t.style.left=x+"px";t.style.top=y+"px"})
    .on("pointerleave",()=>$("tip").hidden=true);
  let pk=0;P.forEach((p,i)=>{if((p.w||0)>(P[pk].w||0))pk=i});
  if(P[pk].w!=null)gSel.append("circle").attr("class","ring").attr("cx",X(P[pk])[0]).attr("cy",X(P[pk])[1]).attr("r",5/zk).attr("stroke",gcol(s.g));
  const a=X(P[0]);
  gLab.append("text").attr("x",a[0]+7/zk).attr("y",a[1]-7/zk).attr("font-size",11.5/zk).attr("fill","var(--ink)").attr("stroke","var(--panel)").attr("stroke-width",3.5/zk).attr("paint-order","stroke").attr("font-weight",700).text(s.label+" "+s.year);
}
function mapCursor(p){
  gSel.selectAll("circle.hlpt").remove();
  if(!p)return;const q=proj([p.lon,p.lat]);
  gSel.append("circle").attr("class","hlpt").attr("cx",q[0]).attr("cy",q[1]).attr("r",8/zk).attr("fill","none").attr("stroke","var(--ink)").attr("stroke-width",2).attr("vector-effect","non-scaling-stroke").attr("pointer-events","none");
}
function fitTo(s){
  if(!s){svg.transition().duration(REDUCE?0:700).call(zoom.transform,d3.zoomIdentity);return}
  const pts=s.P.map(p=>proj([p.lon,p.lat])),x0=d3.min(pts,p=>p[0]),x1=d3.max(pts,p=>p[0]),y0=d3.min(pts,p=>p[1]),y1=d3.max(pts,p=>p[1]);
  const dx=Math.max(40,x1-x0),dy=Math.max(40,y1-y0),k=Math.max(1,Math.min(7,.62*Math.min(W/dx,H/dy)));
  const t=d3.zoomIdentity.translate(W/2,H/2).scale(k).translate(-(x0+x1)/2,-(y0+y1)/2);
  svg.transition().duration(REDUCE?0:900).ease(d3.easeCubicInOut).call(zoom.transform,t);
}
function select(s,noFit){
  if(st.replay)stopReplay(true);
  const prev=st.sel;st.sel=s;st.hover=null;draw();renderDetail();
  if(!noFit&&(s||prev))fitTo(s);
  if(s&&window.innerWidth<=1100)$("detail").scrollIntoView({behavior:"smooth",block:"nearest"});
}
function stepSel(d){
  const L=F.slice().sort((a,b)=>a.t0-b.t0);if(!L.length)return;
  const i=L.indexOf(st.sel);select(L[i<0?(d>0?0:L.length-1):(i+d+L.length)%L.length]);
}
let areaOn=false,drag=null,supClick=false;
function setArea(on){
  areaOn=on;$("areaBtn").setAttribute("aria-pressed",String(on));$("map").classList.toggle("selecting",on);
  if(on)svg.on(".zoom",null);else svg.call(zoom);
}
svg.on("pointerdown",e=>{if(!areaOn)return;const [x,y]=d3.pointer(e,svg.node());drag={x,y,x1:x,y1:y};gDrag.attr("display",null).attr("x",x).attr("y",y).attr("width",0).attr("height",0);try{svg.node().setPointerCapture(e.pointerId)}catch(_){}});
svg.on("pointermove",e=>{
  const [x,y]=d3.pointer(e,svg.node());
  if(drag){drag.x1=x;drag.y1=y;gDrag.attr("x",Math.min(drag.x,x)).attr("y",Math.min(drag.y,y)).attr("width",Math.abs(x-drag.x)).attr("height",Math.abs(y-drag.y))}
  if(proj){const w=d3.zoomTransform(svg.node()).invert([x,y]),g=proj.invert(w),c=$("coord");if(g){c.textContent=g[1].toFixed(1)+"°N  "+g[0].toFixed(1)+"°E";c.classList.add("on")}}
});
svg.on("pointerleave",()=>$("coord").classList.remove("on"));
svg.on("pointerup",e=>{
  if(!drag)return;const d=drag;drag=null;gDrag.attr("display","none");supClick=true;setTimeout(()=>supClick=false,0);
  if(Math.abs(d.x1-d.x)<8&&Math.abs(d.y1-d.y)<8)return;
  const t=d3.zoomTransform(svg.node()),a=proj.invert(t.invert([d.x,d.y])),b=proj.invert(t.invert([d.x1,d.y1]));
  st.box=[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[0],b[0]),Math.max(a[1],b[1])];
  setArea(false);update();
});
svg.on("click",()=>{if(areaOn||supClick)return;if(st.sel)select(null)});
$("areaBtn").onclick=()=>setArea(!areaOn);
$("areaChip").onclick=()=>{st.box=null;update()};
$("zin").onclick=()=>svg.transition().duration(220).call(zoom.scaleBy,1.7);
$("zout").onclick=()=>svg.transition().duration(220).call(zoom.scaleBy,1/1.7);
$("zreset").onclick=()=>svg.transition().duration(450).call(zoom.transform,d3.zoomIdentity);

/* ---- detail panel ---- */
function renderDetail(){
  const el=$("detail"),s=st.sel;
  el.classList.remove("enter");void el.offsetWidth;el.classList.add("enter");
  if(!s){
    el.innerHTML=`<h2>Selected system</h2><p class="muted" style="margin:0">Click any track on the map or in the list to see its path, strength over time and key figures. Hover the chart to trace the storm on the map.</p>`;
    return;
  }
  const dur=(s.t1-s.t0)/1440,g=s.g;
  el.innerHTML=`<h2>Selected system <span class="nav"><button id="prv" aria-label="Previous system" title="Previous (←)">‹</button><button id="nxt" aria-label="Next system" title="Next (→)">›</button></span></h2>
  <div><p class="sel-name">${esc(s.label)} <span class="muted" style="font:600 14px var(--font-ui)">${s.year}</span></p>
  <p style="margin:7px 0 0"><span class="badge" style="background:${gcol(g)}${g===2?";color:#2a1f00":""}">${g>=0?GR[g].k+" at peak":"No intensity in source"}</span> <span class="small">${s.bk==="AS"?"Arabian Sea":"Bay of Bengal"} · ${fmtD(s.t0)} to ${fmtD(s.t1)}</span></p></div>
  <div class="facts">
    <div><span>Peak wind</span><b>${s.pk!=null?s.pk+" kt":"n/a"}</b></div>
    <div><span>Min pressure</span><b>${s.mp!=null?s.mp+" hPa":"n/a"}</b></div>
    <div><span>Lifetime</span><b>${dur.toFixed(1)} days</b></div>
    <div><span>Distance travelled</span><b>${Math.round(s.dist).toLocaleString()} km</b></div>
    <div><span>First position</span><b>${s.P[0].lat.toFixed(1)}°N ${s.P[0].lon.toFixed(1)}°E</b></div>
    <div><span>Accumulated energy</span><b>${s.ace?s.ace.toFixed(2):"0"} <small class="muted">10⁴ kt²</small></b></div>
  </div>
  <div><svg id="cLife" width="100%" height="176" style="touch-action:none"></svg><div class="small">Solid: wind (kt). Dashed: pressure (hPa). Move over the chart to trace the storm on the map.</div></div>
  <div style="display:flex;gap:8px;margin-top:10px"><button class="btn" id="replaySel"><svg viewBox="0 0 12 12"><path d="M2 1l9 5-9 5z"/></svg>Replay</button><button class="btn ghost" id="clr">Clear</button></div>`;
  lifeChart(s);
  $("clr").onclick=()=>select(null);$("replaySel").onclick=()=>startReplay(s);
  $("prv").onclick=()=>stepSel(-1);$("nxt").onclick=()=>stepSel(1);
}
function lifeChart(s){
  const sv=d3.select("#cLife"),w=$("cLife").getBoundingClientRect().width||340,h=176,m={l:34,r:38,t:12,b:22};
  sv.attr("viewBox",`0 0 ${w} ${h}`);sv.selectAll("*").remove();
  const P=s.P,x=d3.scaleLinear().domain([s.t0,s.t1]).range([m.l,w-m.r]);
  const wmax=Math.max(40,d3.max(P,d=>d.w)||0),y=d3.scaleLinear().domain([0,Math.ceil(wmax/20)*20]).range([h-m.b,m.t]);
  GR.forEach((g,i)=>{const lo=g.lo,hi=GR[i+1]?GR[i+1].lo:y.domain()[1];if(lo>=y.domain()[1])return;
    sv.append("rect").attr("x",m.l).attr("width",w-m.l-m.r).attr("y",y(Math.min(hi,y.domain()[1]))).attr("height",y(lo)-y(Math.min(hi,y.domain()[1]))).attr("fill",gcol(i)).attr("opacity",.11)});
  const ax=sv.append("g").attr("class","ax");
  y.ticks(4).forEach(v=>{ax.append("line").attr("x1",m.l).attr("x2",w-m.r).attr("y1",y(v)).attr("y2",y(v));ax.append("text").attr("x",m.l-5).attr("y",y(v)+3).attr("text-anchor","end").text(v)});
  const nd=Math.ceil((s.t1-s.t0)/1440);
  d3.range(0,nd+1,Math.max(1,Math.ceil(nd/5))).forEach(d=>{const t=s.t0+d*1440;if(t>s.t1)return;ax.append("text").attr("x",x(t)).attr("y",h-6).attr("text-anchor","middle").text(fmtD(t).slice(0,-5))});
  ax.append("text").attr("x",m.l-5).attr("y",m.t-3).attr("text-anchor","end").text("kt");
  const wl=P.filter(d=>d.w!=null),pl=P.filter(d=>d.p!=null);
  let yp=null;
  if(pl.length>1){yp=d3.scaleLinear().domain([d3.min(pl,d=>d.p)-4,d3.max(pl,d=>d.p)+4]).range([h-m.b,m.t]);
    sv.append("path").attr("d",d3.line().x(d=>x(d.t)).y(d=>yp(d.p))(pl)).attr("fill","none").attr("stroke","var(--ink3)").attr("stroke-width",1.5).attr("stroke-dasharray","4 3").attr("opacity",0).transition().delay(300).duration(REDUCE?0:600).attr("opacity",1);
    ax.append("text").attr("x",w-m.r+4).attr("y",m.t+4).text(Math.round(yp.domain()[1]));
    ax.append("text").attr("x",w-m.r+4).attr("y",h-m.b).text(Math.round(yp.domain()[0]));
    ax.append("text").attr("x",w-m.r+4).attr("y",m.t+15).text("hPa");}
  if(wl.length>1){const p=sv.append("path").attr("d",d3.line().x(d=>x(d.t)).y(d=>y(d.w))(wl)).attr("fill","none").attr("stroke","var(--ink)").attr("stroke-width",2.2).attr("stroke-linejoin","round");
    if(!REDUCE){const L=p.node().getTotalLength();p.attr("stroke-dasharray",L).attr("stroke-dashoffset",L).transition().duration(1000).ease(d3.easeCubicOut).attr("stroke-dashoffset",0).on("end",()=>p.attr("stroke-dasharray",null))}}
  sv.selectAll("circle.d").data(wl).join("circle").attr("class","d").attr("cx",d=>x(d.t)).attr("cy",d=>y(d.w)).attr("r",3).attr("fill",d=>gcol(gidx(d.w))).attr("stroke","var(--panel)").attr("stroke-width",1.2)
    .attr("opacity",0).transition().delay((d,i)=>REDUCE?0:i*(900/Math.max(1,wl.length))).duration(200).attr("opacity",1);
  if(!wl.length)sv.append("text").attr("x",w/2).attr("y",h/2).attr("text-anchor","middle").attr("fill","var(--ink3)").attr("font-size",12).text("No wind values in the source for this system");
  // interactive cursor
  const cur=sv.append("g").attr("pointer-events","none").attr("opacity",0);
  const cl=cur.append("line").attr("y1",m.t).attr("y2",h-m.b).attr("stroke","var(--ink)").attr("stroke-width",1).attr("stroke-dasharray","2 3");
  const cd=cur.append("circle").attr("r",5).attr("fill","none").attr("stroke","var(--ink)").attr("stroke-width",2);
  const ct=cur.append("text").attr("font-size",11).attr("font-weight",700).attr("fill","var(--ink)").attr("stroke","var(--panel)").attr("stroke-width",3).attr("paint-order","stroke");
  sv.append("rect").attr("x",m.l).attr("y",0).attr("width",w-m.l-m.r).attr("height",h).attr("fill","transparent").style("cursor","crosshair")
    .on("pointermove",e=>{
      const [mx]=d3.pointer(e),t=x.invert(mx);let best=P[0];P.forEach(p=>{if(Math.abs(p.t-t)<Math.abs(best.t-t))best=p});
      cur.attr("opacity",1);cl.attr("x1",x(best.t)).attr("x2",x(best.t));cd.attr("cx",x(best.t)).attr("cy",best.w!=null?y(best.w):h-m.b);
      const left=x(best.t)>w*.6;ct.attr("x",x(best.t)+(left?-8:8)).attr("text-anchor",left?"end":"start").attr("y",m.t+10).text((best.w!=null?best.w+" kt":"no wind")+" · "+fmtDT(best.t).slice(0,-6)+" "+fmtDT(best.t).slice(-5));
      mapCursor(best);
    }).on("pointerleave",()=>{cur.attr("opacity",0);mapCursor(null)});
}

/* ---- side charts & stats ---- */
function animateNum(el,to,dec){
  const from=+el.dataset.v||0;el.dataset.v=to;cancelAnimationFrame(el._r);
  if(REDUCE){el.textContent=to.toFixed(dec);return}
  const t0=performance.now(),dur=700;
  const f=now=>{const k=Math.min(1,(now-t0)/dur),e=1-Math.pow(1-k,3);el.textContent=(from+(to-from)*e).toFixed(dec);if(k<1)el._r=requestAnimationFrame(f)};
  el._r=requestAnimationFrame(f);
}
function kpis(){
  const n=F.length,cs=F.filter(s=>s.g>=2).length,sv=F.filter(s=>s.g>=4).length,yrs=st.customYears.size||st.y1-st.y0+1;
  const K=$("kpis");
  if(!K.children.length)K.innerHTML=["Systems","Cyclonic storms+","Very severe+","Per year"].map(l=>`<div class="kpi"><b data-v="0">0</b><span>${l}</span></div>`).join("");
  [[n,0],[cs,0],[sv,0],[n/yrs,1]].forEach(([v,d],i)=>animateNum(K.children[i].firstChild,v,d));
}
function yearChart(){
  const sv=d3.select("#cYear"),w=$("cYear").getBoundingClientRect().width||340,h=150,m={l:24,r:4,t:16,b:18};
  sv.attr("viewBox",`0 0 ${w} ${h}`);sv.selectAll("*").remove();
  const pool=S.filter(s=>pass(s,"year"));
  const years=d3.range(Y0,Y1+1),by=new Map(years.map(y=>[y,[]]));pool.forEach(s=>by.get(s.year).push(s));
  const x=d3.scaleBand().domain(years).range([m.l,w-m.r]).paddingInner(.15);
  const mx=d3.max(years,y=>by.get(y).length)||1,y=d3.scaleLinear().domain([0,mx]).nice().range([h-m.b,m.t]);
  const ax=sv.append("g").attr("class","ax");
  y.ticks(3).forEach(v=>{ax.append("line").attr("x1",m.l).attr("x2",w-m.r).attr("y1",y(v)).attr("y2",y(v));ax.append("text").attr("x",m.l-4).attr("y",y(v)+3).attr("text-anchor","end").text(v)});
  [1985,1995,2005,2015,2025].forEach(v=>ax.append("text").attr("x",x(v)+x.bandwidth()/2).attr("y",h-5).attr("text-anchor",v>2020?"end":"middle").text(v));
  const readout=sv.append("text").attr("x",w-m.r).attr("y",9).attr("text-anchor","end").attr("font-size",11).attr("font-weight",700).attr("fill","var(--ink)");
  years.forEach(yr=>{
    const arr=by.get(yr).slice().sort((a,b)=>a.g-b.g);let acc=0;const inr=st.customYears.size?st.customYears.has(yr):(yr>=st.y0&&yr<=st.y1);
    const gg=sv.append("g").attr("class","bh").attr("opacity",inr?1:.22);
    arr.forEach(s=>{const y0=y(acc),y1=y(acc+1);acc++;gg.append("rect").attr("class",ANIM&&!REDUCE?"grow":"").style("--dl",(yr-Y0)*12+"ms").attr("x",x(yr)).attr("width",x.bandwidth()).attr("y",y1+.5).attr("height",Math.max(.5,y0-y1-1)).attr("rx",1).attr("fill",gcol(s.g))});
    sv.append("rect").attr("x",x(yr)-1).attr("width",x.bandwidth()+2).attr("y",m.t).attr("height",h-m.t-m.b).attr("fill","transparent").style("cursor","pointer")
      .on("click",()=>{st.customYears.clear();renderYearSelection();st.y0=st.y1=yr;syncYears();update()})
      .on("pointerenter",()=>{readout.text(yr+" · "+arr.length+" systems");setHL(s=>s.year===yr);sv.selectAll("g.bh").attr("opacity",function(){return this===gg.node()?1:.35})})
      .on("pointerleave",()=>{readout.text("");setHL(null);sv.selectAll("g.bh").each(function(_,i){d3.select(this).attr("opacity",(years[i]>=st.y0&&years[i]<=st.y1)?1:.22)})});
  });
}
function monthChart(){
  const sv=d3.select("#cMonth"),w=$("cMonth").getBoundingClientRect().width||340,h=130,m={l:24,r:4,t:6,b:18};
  sv.attr("viewBox",`0 0 ${w} ${h}`);sv.selectAll("*").remove();
  const pool=S.filter(s=>pass(s,"month"));
  const cnt=d3.range(12).map(i=>({bob:pool.filter(s=>s.m===i&&s.bk==="BOB").length,as:pool.filter(s=>s.m===i&&s.bk==="AS").length}));
  const x=d3.scaleBand().domain(d3.range(12)).range([m.l,w-m.r]).paddingInner(.22);
  const mx=d3.max(cnt,d=>d.bob+d.as)||1,y=d3.scaleLinear().domain([0,mx]).nice().range([h-m.b,m.t]);
  const ax=sv.append("g").attr("class","ax");
  y.ticks(3).forEach(v=>{ax.append("line").attr("x1",m.l).attr("x2",w-m.r).attr("y1",y(v)).attr("y2",y(v));ax.append("text").attr("x",m.l-4).attr("y",y(v)+3).attr("text-anchor","end").text(v)});
  const cls=ANIM&&!REDUCE?"grow":"";
  cnt.forEach((c,i)=>{const on=st.seasons.has(seasOf(i).k);
    const gg=sv.append("g").attr("class","bh").attr("opacity",on?1:.25);
    gg.append("rect").attr("class",cls).style("--dl",i*40+"ms").attr("x",x(i)).attr("width",x.bandwidth()).attr("y",y(c.bob)).attr("height",y(0)-y(c.bob)).attr("rx",2).attr("fill","var(--g1)");
    gg.append("rect").attr("class",cls).style("--dl",i*40+"ms").attr("x",x(i)).attr("width",x.bandwidth()).attr("y",y(c.bob+c.as)).attr("height",Math.max(0,y(c.bob)-y(c.bob+c.as)-(c.as&&c.bob?1:0))).attr("rx",2).attr("fill","var(--g3)");
    ax.append("text").attr("x",x(i)+x.bandwidth()/2).attr("y",h-5).attr("text-anchor","middle").text(MON[i][0]);
    sv.append("rect").attr("x",x(i)-1).attr("width",x.bandwidth()+2).attr("y",m.t).attr("height",h-m.t-m.b).attr("fill","transparent").style("cursor","pointer")
      .on("click",()=>{const k=seasOf(i).k;const only=st.seasons.size===1&&st.seasons.has(k);st.seasons=new Set(only?SEAS.map(s=>s.k):[k]);_seasChips();update()})
      .on("pointerenter",()=>{setHL(s=>s.m===i&&st.basins.has(s.bk))}).on("pointerleave",()=>setHL(null)).append("title").text(MON[i]+": "+(c.bob+c.as)+" systems");
  });
  sv.append("rect").attr("x",m.l+8).attr("y",m.t).attr("width",8).attr("height",8).attr("rx",2).attr("fill","var(--g1)");sv.append("text").attr("x",m.l+20).attr("y",m.t+8).attr("fill","var(--ink2)").attr("font-size",10).text("Bay of Bengal");
  sv.append("rect").attr("x",m.l+8).attr("y",m.t+13).attr("width",8).attr("height",8).attr("rx",2).attr("fill","var(--g3)");sv.append("text").attr("x",m.l+20).attr("y",m.t+21).attr("fill","var(--ink2)").attr("font-size",10).text("Arabian Sea");
}
function topList(){
  const t=F.filter(s=>s.pk!=null).sort((a,b)=>b.pk-a.pk||(a.mp||9999)-(b.mp||9999)).slice(0,8);
  const ol=$("top");ol.innerHTML="";
  if(!t.length){ol.innerHTML='<li class="small">No systems match the filters.</li>';return}
  t.forEach((s,i)=>{const li=document.createElement("li"),b=document.createElement("button");li.style.animationDelay=(i*45)+"ms";
    b.innerHTML=`<span class="n"><span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${gcol(s.g)};margin-right:8px"></span>${esc(s.label)} ${s.year}</span><span class="v">${s.pk} kt${s.mp?" · "+s.mp+" hPa":""}</span>`;
    b.onclick=()=>select(s);b.onpointerenter=()=>setHL(x=>x===s);b.onpointerleave=()=>setHL(null);b.onfocus=b.onpointerenter;b.onblur=b.onpointerleave;
    li.appendChild(b);ol.appendChild(li)});
}

/* ---- replay ---- */
let raf=null,rt=0,rt0=0,rt1=0,rlast=0,rsel=null;
let customReplay=false,customElapsed=0,customDuration=0,customYearsOrder=[],customReplayList=[];
const setPlay=t=>$("playTxt").textContent=t;
function replayRange(){
  if(rsel)return [rsel.t0-1440,rsel.t1+1440];
  if(!F.length)return [0,1];return [d3.min(F,s=>s.t0),d3.max(F,s=>s.t1)+2880];
}
function prepareCustomReplay(){
  customYearsOrder=[...st.customYears].sort((a,b)=>a-b);
  customReplayList=F.filter(s=>st.customYears.has(s.year));
  customElapsed=0;
  const speed=+$("speed").value;
  const factor=speed<=10?1.65:speed<=40?1.25:speed<=150?1:.72;
  customDuration=(st.yearMode==="simultaneous"?13:8.5*customYearsOrder.length)*factor;
  customReplay=true;rsel=null;st.replay=true;st.hl=null;st.sel=null;
  draw();renderDetail();setPlay("Pause");$("scrub").value=0;
}
function startCustomReplay(){
  if(!st.customYears.size||!F.length)return;
  prepareCustomReplay();rlast=performance.now();cancelAnimationFrame(raf);raf=requestAnimationFrame(tick);
}
function startReplay(sel){
  if(!sel&&st.customYears.size){startCustomReplay();return}
  customReplay=false;
  rsel=sel||null;[rt0,rt1]=replayRange();rt=rt0;st.replay=true;st.hl=null;if(!rsel)$("speed").value=(rt1-rt0)/1440<800?"40":"150";
  if(rsel){st.sel=null;fitTo(sel)}
  setPlay("Pause");draw();renderDetail();rlast=performance.now();cancelAnimationFrame(raf);raf=requestAnimationFrame(tick);
}
function stopReplay(full){
  cancelAnimationFrame(raf);raf=null;setPlay("Replay period");
  if(full){st.replay=null;rsel=null;customReplay=false;customElapsed=0;gRep.selectAll("*").remove();$("clock").innerHTML="&nbsp;";$("scrub").value=0;draw()}
}
function tick(now){
  const dt=(now-rlast)/1000;rlast=now;
  if(customReplay){
    customElapsed=Math.min(customDuration,customElapsed+dt);
    renderCustomRep(customElapsed/customDuration);
    if(customElapsed>=customDuration){setPlay("Replay period");raf=null;return}
    raf=requestAnimationFrame(tick);return;
  }
  const sp=rsel?1.5:+$("speed").value;
  rt+=dt*sp*1440;if(rt>=rt1){rt=rt1;renderRep();setPlay("Replay period");raf=null;return}
  renderRep();raf=requestAnimationFrame(tick);
}
function renderCustomRep(progress){
  const years=customYearsOrder,n=years.length;
  if(!n)return;
  let activeYear=null,local=progress,list=customReplayList;
  if(st.yearMode==="sequential"){
    const slot=Math.min(n-1,Math.floor(progress*n));
    activeYear=years[slot];
    local=progress>=1?1:(progress*n-slot);
    list=customReplayList.filter(s=>s.year===activeYear);
  }
  const ln=d3.line().x(d=>proj([d.lon,d.lat])[0]).y(d=>proj([d.lon,d.lat])[1]);
  const segs=[];
  list.forEach(s=>{
    const target=s.t0+(s.t1-s.t0)*local;
    const P=s.P.filter(p=>p.t<=target);
    if(!P.length)return;
    const last=P[P.length-1],next=s.P[P.length];
    let head=last;
    if(next&&next.t>last.t){
      const f=Math.max(0,Math.min(1,(target-last.t)/(next.t-last.t)));
      head={lon:last.lon+f*(next.lon-last.lon),lat:last.lat+f*(next.lat-last.lat),w:last.w,t:target};
    }
    segs.push({s,pts:P.concat(head!==last?[head]:[]),head,done:local>=1});
  });
  const live=segs.filter(d=>!d.done);
  $("clock").textContent=st.yearMode==="simultaneous"
    ? `All years together · ${years.join(", ")} · ${live.length} moving`
    : `${activeYear} · Year ${years.indexOf(activeYear)+1} of ${n} · ${live.length} moving`;
  $("scrub").value=Math.round(progress*1000);
  gRep.selectAll("path.rp").data(segs,d=>d.s.id).join("path").attr("class","rp trk")
    .attr("d",d=>ln(d.pts)).attr("stroke",d=>yearColor(d.s.year)).attr("stroke-width",2.8).attr("opacity",.98);
  gRep.selectAll("circle.halo").data(live,d=>d.s.id).join("circle").attr("class","halo")
    .attr("cx",d=>proj([d.head.lon,d.head.lat])[0]).attr("cy",d=>proj([d.head.lon,d.head.lat])[1])
    .attr("r",5.5/zk).attr("stroke",d=>yearColor(d.s.year));
  gRep.selectAll("circle.head").data(live,d=>d.s.id).join("circle").attr("class","head")
    .attr("cx",d=>proj([d.head.lon,d.head.lat])[0]).attr("cy",d=>proj([d.head.lon,d.head.lat])[1])
    .attr("r",5.5/zk).attr("fill",d=>yearColor(d.s.year)).attr("stroke","var(--panel)")
    .attr("stroke-width",1.6).attr("vector-effect","non-scaling-stroke");
  gRep.selectAll("text.rn").data(live.filter(d=>d.s.name),d=>d.s.id).join("text").attr("class","rn")
    .attr("x",d=>proj([d.head.lon,d.head.lat])[0]+9/zk).attr("y",d=>proj([d.head.lon,d.head.lat])[1]-7/zk)
    .attr("font-size",11.5/zk).attr("fill","var(--ink)").attr("stroke","var(--panel)")
    .attr("stroke-width",3.5/zk).attr("paint-order","stroke").attr("font-weight",700).text(d=>d.s.name);
}
function renderRep(){
  const list=rsel?[rsel]:F,tail=rsel?1e9:10*1440;
  const act=list.filter(s=>s.t0<=rt&&rt-s.t1<tail);
  const ln=d3.line().x(d=>proj([d.lon,d.lat])[0]).y(d=>proj([d.lon,d.lat])[1]);
  const segs=[];
  act.forEach(s=>{
    const P=s.P.filter(p=>p.t<=rt);if(P.length<1)return;
    const last=P[P.length-1];let head=last;const nxt=s.P[P.length];
    if(nxt&&nxt.t>last.t){const f=(rt-last.t)/(nxt.t-last.t);head={lon:last.lon+f*(nxt.lon-last.lon),lat:last.lat+f*(nxt.lat-last.lat),w:last.w,t:rt}}
    const pts=P.concat(head!==last?[head]:[]);
    const fade=rt>s.t1?Math.max(.12,1-(rt-s.t1)/tail):1;
    segs.push({s,pts,head,fade,done:rt>s.t1});
  });
  const live=segs.filter(d=>!d.done);
  $("clock").textContent=fmtD(rt)+" · "+live.length+" active";$("scrub").value=Math.round(1000*(rt-rt0)/(rt1-rt0));
  gRep.selectAll("path.rp").data(segs,d=>d.s.id).join("path").attr("class","rp trk").attr("d",d=>ln(d.pts)).attr("stroke",d=>gcol(d.s.g)).attr("stroke-width",2.6).attr("opacity",d=>d.fade);
  gRep.selectAll("circle.halo").data(live,d=>d.s.id).join("circle").attr("class","halo").attr("cx",d=>proj([d.head.lon,d.head.lat])[0]).attr("cy",d=>proj([d.head.lon,d.head.lat])[1]).attr("r",5.5/zk).attr("stroke",d=>gcol(gidx(d.head.w)));
  gRep.selectAll("circle.head").data(live,d=>d.s.id).join("circle").attr("class","head").attr("cx",d=>proj([d.head.lon,d.head.lat])[0]).attr("cy",d=>proj([d.head.lon,d.head.lat])[1])
    .attr("r",5.5/zk).attr("fill",d=>gcol(gidx(d.head.w))).attr("stroke","var(--panel)").attr("stroke-width",1.6).attr("vector-effect","non-scaling-stroke");
  gRep.selectAll("text.rn").data(live.filter(d=>d.s.name),d=>d.s.id).join("text").attr("class","rn").attr("x",d=>proj([d.head.lon,d.head.lat])[0]+9/zk).attr("y",d=>proj([d.head.lon,d.head.lat])[1]-7/zk)
    .attr("font-size",11.5/zk).attr("fill","var(--ink)").attr("stroke","var(--panel)").attr("stroke-width",3.5/zk).attr("paint-order","stroke").attr("font-weight",700).text(d=>d.s.name);
}
$("play").onclick=()=>{
  if(raf){stopReplay(false);return}
  if(st.replay&&customReplay){rlast=performance.now();setPlay("Pause");raf=requestAnimationFrame(tick);return}
  if(st.replay&&rt<rt1){rlast=performance.now();setPlay("Pause");raf=requestAnimationFrame(tick);return}
  startReplay(null);
};
$("scrub").oninput=e=>{
  if(st.customYears.size){
    if(!customReplay)prepareCustomReplay();
    customElapsed=customDuration*(+e.target.value/1000);
    cancelAnimationFrame(raf);raf=null;setPlay("Replay period");
    renderCustomRep(customElapsed/customDuration);return;
  }
  if(!st.replay){rsel=null;[rt0,rt1]=replayRange();st.replay=true;st.sel=null;draw();renderDetail()}
  rt=rt0+(rt1-rt0)*(+e.target.value/1000);cancelAnimationFrame(raf);raf=null;setPlay("Replay period");renderRep();
};

/* ---- update ---- */
function update(anim){
  ANIM=anim!==false;
  if(st.replay)stopReplay(true);
  F=S.filter(s=>pass(s));
  const lost=st.sel&&!F.includes(st.sel);if(lost)st.sel=null;
  $("y0v").textContent=st.customYears.size?"Custom":st.y0;$("y1v").textContent=st.customYears.size?`${st.customYears.size} selected`:st.y1;$("areaChip").hidden=!st.box;
  if($("yearStatus"))$("yearStatus").textContent=st.customYears.size
    ? `${st.customYears.size} season${st.customYears.size===1?"":"s"} selected · ${F.length} cyclone systems shown · ${st.yearMode==="simultaneous"?"all selected seasons animate together":"seasons animate one after another"}`
    : "Select one or more years to activate custom comparison.";
  draw();renderDetail();kpis();yearChart();monthChart();topList();
  if(lost)fitTo(null);
}
$("theme").onclick=()=>{
  const r=document.documentElement,cur=r.dataset.theme||(matchMedia("(prefers-color-scheme: light)").matches?"light":"dark");
  r.dataset.theme=cur==="dark"?"light":"dark";try{localStorage.setItem("cte-theme",r.dataset.theme)}catch(_){}
};
try{const t=localStorage.getItem("cte-theme");if(t==="dark"||t==="light")document.documentElement.dataset.theme=t}catch(_){}
document.addEventListener("keydown",e=>{
  const tg=(e.target.tagName||"").toLowerCase();if(tg==="input"&&e.target.type==="search"){if(e.key==="Escape")e.target.blur();return}
  if(e.metaKey||e.ctrlKey||e.altKey)return;
  if(e.key==="Escape"){if(areaOn)setArea(false);else if(st.replay)stopReplay(true);else if(st.sel)select(null)}
  else if(e.key===" "&&tg!=="button"&&tg!=="select"){e.preventDefault();$("play").click()}
  else if(e.key==="ArrowRight"&&tg!=="input"){stepSel(1)}
  else if(e.key==="ArrowLeft"&&tg!=="input"){stepSel(-1)}
  else if(e.key==="a"||e.key==="A"){setArea(!areaOn)}
  else if(e.key==="t"||e.key==="T"){$("theme").click()}
});
let rz;new ResizeObserver(()=>{clearTimeout(rz);rz=setTimeout(()=>{setup();ANIM=false;yearChart();monthChart();if(st.sel)lifeChart(st.sel)},140)}).observe($("map"));
buildControls();
setup();update();
})();
