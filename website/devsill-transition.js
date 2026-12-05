(()=>{
"use strict";
const KEY="txvish-cinema-continuity",reduce=matchMedia("(prefers-reduced-motion: reduce)");
const {sin,cos,exp,hypot,PI}=Math,clamp=x=>Math.max(0,Math.min(1,x)),smooth=x=>{x=clamp(x);return x*x*(3-2*x)},phase=(x,a,b)=>smooth((x-a)/(b-a)),mix=(a,b,t)=>a+(b-a)*t;
const config={
devsill:["#0b0f15","#8ce9cd","DEVSILL / LOCAL WORKBENCH"],
scan:["#0c1b14","#caff9d","LOCAL INSPECTION"],
"file-integrity":["#101e2b","#87d6f5","FILE INTEGRITY / SHA-256"],
"network-anomaly":["#101c13","#c9f58a","NETWORK / SYNTHETIC BASELINE"],
"windows-security":["#101b2c","#9ec4ff","SYSTEM / SAMPLE TELEMETRY"],
"pc-forensics":["#241b14","#f2c68b","FORENSICS / SNAPSHOT REVIEW"],
"local-honeypot":["#241b12","#f5bd68","LOCAL HTTP / SAMPLE LOG"],
"lan-defender":["#1b172e","#b9a7ff","DEFENSIVE LAB / SIMULATED EVENT"],
"lan-party":["#251821","#ffadc9","LOCAL CHAT / SAMPLE ROOM"],
notes:["#181b20","#ffbd96","ENGINEERING NOTES"],
about:["#15171b","#ffad79","DEVELOPER PROFILE"]};
function kindFor(path){return path==="/devsill/"?"devsill":path==="/invisiscan/"?"scan":path==="/about/"?"about":path.startsWith("/writing/")?"notes":path.startsWith("/projects/")?path.split("/")[2]:null}
function canvas(parent,cls){const el=document.createElement("canvas");el.className=cls;el.setAttribute("aria-hidden","true");parent.append(el);return el}
function fit(el){const w=Math.max(1,innerWidth),h=Math.max(1,innerHeight),d=Math.min(devicePixelRatio||1,1.5,Math.sqrt(2400000/(w*h)));el.width=Math.round(w*d);el.height=Math.round(h*d);const c=el.getContext("2d");if(!c)throw Error("canvas unsupported");c.setTransform(d,0,0,d,0,0);return {c,w,h}}
function draw(c,W,H,id,p,q,title="",time=0){
 if(id==="devsill"&&q>0){
 c.clearRect(0,0,W,H);const slide=smooth(q)*W/2;
 for(const sign of [-1,1]){c.save();c.beginPath();const edge=sign<0?W/2-slide:W/2+slide;c.rect(sign<0?0:edge,0,Math.max(0,W/2-slide),H);c.clip();c.translate(sign*slide,0);draw(c,W,H,id,1,0,title,1.6);c.restore()}return;
 }
 const [bg,A,label]=config[id],ink="#f4f2ed",S=Math.min(W/1000,H/620),w=W/S,h=H/S,X=w/2,Y=h/2,Q=smooth(q),D=mix(1,.19,Q);
 c.clearRect(0,0,W,H);c.save();c.scale(S,S);
 function fill(color,alpha=1){c.globalAlpha=alpha;c.fillStyle=color;c.fillRect(0,0,w,h);c.globalAlpha=1}
 function line(x,y,u,v,col=A,sz=1,a=1){c.globalAlpha=a;c.strokeStyle=col;c.lineWidth=sz;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();c.globalAlpha=1}
 function path(points,col=A,sz=2,a=1){if(points.length<2)return;c.globalAlpha=a;c.lineWidth=sz;c.strokeStyle=col;c.lineCap="round";c.lineJoin="round";c.beginPath();c.moveTo(...points[0]);for(let i=1;i<points.length;i++)c.lineTo(...points[i]);c.stroke();c.globalAlpha=1}
 function text(s,x,y,sz=16,col=ink,align="left",a=1,font="ui-monospace, monospace"){c.globalAlpha=a;c.font="600 "+sz+"px "+font;c.textAlign=align;c.textBaseline="middle";c.fillStyle=col;c.fillText(s,x,y);c.globalAlpha=1}
 function rect(x,y,b,d,col,stroke=null,r=8,a=1){if(b<=0||d<=0)return;c.globalAlpha=a;c.beginPath();if(c.roundRect)c.roundRect(x,y,b,d,r);else c.rect(x,y,b,d);if(col){c.fillStyle=col;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=1.3;c.stroke()}c.globalAlpha=1}
 function circle(x,y,r,col=null,stroke=null,sz=1,a=1){if(r<=0)return;c.globalAlpha=a;c.beginPath();c.arc(x,y,r,0,PI*2);if(col){c.fillStyle=col;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=sz;c.stroke()}c.globalAlpha=1}
 function badge(s,x,y,b,a=1){rect(x,y,b,32,bg,A,5,a);text(s,x+b/2,y+16,13,A,"center",a)}
 function clip(x,y,r){c.beginPath();c.arc(x,y,Math.max(1,r),0,PI*2);c.clip()}
 if(id!=="scan"){fill(bg,mix(1,.04,Q));if(id!=="notes"&&id!=="about"){for(let x=0;x<w;x+=58)line(x,0,x,h,A,1,mix(.09,.035,Q));for(let y=0;y<h;y+=58)line(0,y,w,y,A,1,mix(.09,.035,Q))}if(q<1)text(label,30,34,13,A,"left",1-Q)}
 switch(id){
 case "scan":{
 const tx=X+55,ty=Y+23,full=hypot(w,h)*.68;
 function editor(inv=false){
 const b=inv?"#dceede":"#0c1b14",panel=inv?"#f0f9ef":"#12251b",fg=inv?"#23412c":"#b7d4bd",ac=inv?"#194d2a":"#caff9d";
 fill(b);rect(X-350,Y-195,700,390,panel,inv?"#749881":"#567b5c",14);
 line(X-350,Y-144,X+350,Y-144,fg,1,.4);for(let i=0;i<3;i++)circle(X-323+i*18,Y-170,4,fg);
 text("config.example",X-250,Y-170,15,fg);text("LOCAL SCAN",X+320,Y-170,13,ac,"right");
 const rows=["mode = \"development\"","endpoint = \"/api\"","password = \"[REDACTED]\"","scan = \"local\""];
 for(let i=0;i<4;i++){const y=Y-77+i*50;text("0"+(i+1),X-313,y,18,fg,"left",.55);if(i===2){text("password =",X-256,y,23,fg);rect(tx-102,y-19,204,38,inv?"#bdd8b6":"#294b2d",null,5);text("[REDACTED]",tx,y,25,ac,"center")}else text(rows[i],X-256,y,23,fg)}
 text("Illustrative code / no real credentials",X-313,Y+162,13,fg)
 }
 function lens(x,y,r,z,inv,focusX=tx,focusY=ty){
 c.save();clip(x,y,r);c.translate(x,y);c.rotate(inv*PI);c.scale(z,z);c.translate(-focusX,-focusY);editor(inv>.52);c.restore();
 const g=c.createRadialGradient(x-r*.35,y-r*.38,0,x,y,r);g.addColorStop(0,"#ffffff30");g.addColorStop(.45,"#ffffff03");g.addColorStop(.86,"#a6ebc313");g.addColorStop(1,"#17392745");
 c.save();clip(x,y,r);c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);c.strokeStyle="#ffffffb0";c.lineWidth=Math.max(1,r*.019);c.beginPath();c.arc(x,y,r*.9,3.8,5.03);c.stroke();c.restore();
 circle(x,y,r,null,"#9eb9a6",Math.max(3,r*.052));circle(x,y,r*.969,null,"#e1eee5",Math.max(1,r*.012));
 c.save();c.translate(x,y);c.rotate(.78);const m=c.createLinearGradient(0,-r*.10,0,r*.10);m.addColorStop(0,"#d8e4dd");m.addColorStop(.4,"#81968a");m.addColorStop(.7,"#3d5146");m.addColorStop(1,"#adbbb1");rect(r*.9,-r*.105,r*.97,r*.21,m,"#9cb0a2",r*.07);c.restore()
 }
 if(q===0){editor();const v=phase(p,0,.48),z=phase(p,.35,1),lx=mix(X-230,tx,v),ly=mix(Y+105,ty,v);lens(lx,ly,mix(93,full,z),mix(1.65,Math.max(5,full/70),z),phase(p,.64,.93),lx,ly)}
 else{const pull=phase(q,0,.78),exit=phase(q,.64,1);lens(mix(tx,w+220,exit),mix(ty,Y+70,pull),mix(full,75,pull),mix(Math.max(5,full/70),1.65,pull),1-phase(q,.13,.65))}
 break}
 case "network-anomaly":{
 const g=phase(p,.02,.83),x0=mix(X-425,0,phase(p,.24,.95)),x1=mix(X+425,w,phase(p,.24,.95)),t=time*.55;
 for(let k=0;k<3;k++){const pts=[],y0=Y-108+k*106+h*.12*Q;
 for(let i=0;i<=Math.max(2,Math.floor(160*g));i++){const u=i/160,z=u*14-t-k*.65,peak=95*exp(-(((u-.68+.09*sin(t*.45))/.028)**2));pts.push([mix(x0,x1,u),y0+sin(z*2.8)*11+cos(z*4.6)*6+sin(z*.81)*18-(k===1?peak:peak*.22)])}
 c.globalAlpha=mix(.15,.045,Q);c.fillStyle=A;c.beginPath();c.moveTo(pts[0][0],y0+75);for(const a of pts)c.lineTo(...a);c.lineTo(pts.at(-1)[0],y0+75);c.closePath();c.fill();c.globalAlpha=1;path(pts,A,k===1?3:1.6,mix(k===1?.95:.55,k===1?.26:.15,Q));if(q<.8)circle(...pts.at(-1),4,A,null,1,1-Q)}
 const xx=mix(x0,x1,g);line(xx,55,xx,h-35,A,1.5,1-Q);if(p>.68&&q<.95)badge("DEVIATION / EXAMPLE",w*.68-110,Y-140,220,1-Q);break}
 case "file-integrity":{
 const split=phase(p,.02,.32),hash=phase(p,.25,.69),check=phase(p,.65,.94);
 for(let k=0;k<2;k++){const x=X+(k?1:-1)*(235*split+w*.37*Q),y=mix(Y-135,70,Q);rect(x-145,y,290,220,"#102333",A,10,D);text(k?"CURRENT":"BASELINE",x,y+28,14,A,"center",D);for(let i=0;i<5;i++)line(x-105,y+58+i*23,x+95+20*sin(i),y+58+i*23,A,1.4,D*.4);const val=k?"e29b4a71c02f":"a73f9c02b41d",n=Math.floor(hash*val.length);text(val.slice(0,n)+"0123456789ab".slice(n),x,y+192,20,A,"center",D);line(x-143,y+35+166*hash,x+143,y+35+166*hash,A,2,D*(1-check))}
 if(check){const y=mix(Y+150,h-52,Q);line(0,y,w,y,A,1,D);circle(X,y,28*check,bg,A,2,D);text("≠",X,y,32,A,"center",D);badge("HASH CHANGED",X-100,y+42,200,D*(1-Q))}break}
 case "windows-security":{
 const boot=phase(p,.02,.4),meter=phase(p,.28,.9),stats=[["CPU",.62],["RAM",.43],["DISK",.77]];
 for(let k=0;k<3;k++){const x=mix(X+(k-1)*270,w*(.12+.38*k),Q),y=mix(mix(k%2?h+170:-170,Y-35,boot),h*.82,Q),r=mix(88,58,Q);rect(x-r-28,y-r-40,r*2+56,r*2+80,"#13233a",A,12,D);text(stats[k][0],x,y-r-17,15,A,"center",D);circle(x,y,r,null,A,10,D*.15);c.globalAlpha=D;c.beginPath();c.arc(x,y,r,-PI/2,-PI/2+PI*2*stats[k][1]*meter);c.strokeStyle=A;c.lineWidth=9;c.stroke();c.globalAlpha=1;text(Math.round(stats[k][1]*meter*100)+"%",x,y,33,ink,"center",D,"system-ui,sans-serif")}
 for(let j=0;j<4;j++)line(22,70+j*33,22+(w-44)*phase(p,.6,1),70+j*33,A,1,D*.15);break}
 case "pc-forensics":{
 const reveal=phase(p,.04,.8),rail=mix(X-310,48,Q);line(rail,65,rail,mix(65,h-65,reveal),A,3,D);
 const events=[["SYSTEM SNAPSHOT","Baseline recorded"],["PROCESS CHANGE","New state observed"],["TIMELINE REVIEW","Compare snapshots"],["REPORT","Review differences"]];
 for(let i=0;i<4;i++){const v=phase(p,.08+i*.16,.32+i*.16);if(!v)continue;const y=mix(Y-175+i*105,95+i*(h-160)/4,Q),x=mix(mix(w+180,rail+60,v),w-280,Q);circle(rail,y,8*v,A,null,1,D);line(rail,y,x,y,A,1.5,D*.6);rect(x,y-31,mix(570,245,Q),62,"#241c15",A,6,D);text("0"+(i+1),x+14,y,17,A,"left",D);text(events[i][0],x+55,y-10,15,ink,"left",D);text(events[i][1],x+55,y+12,12,A,"left",D)}break}
 case "local-honeypot":{
 const travel=phase(p,.02,.46),log=phase(p,.43,.9),cx=mix(X,w*.83,Q),cy=mix(Y,Y+60,Q),entry=mix(40,X-350,phase(p,0,.2));
 for(let i=0;i<5;i++)line(0,cy-85+i*42,w,cy-85+i*42,A,1,D*.25);rect(entry,cy-34,132,68,"#302419",A,8,D);text("GET /example",entry+66,cy,12,A,"center",D);
 rect(cx-77,cy-100,154,200,"#291e13",A,12,D);for(let i=0;i<4;i++){rect(cx-53,cy-69+i*36,106,25,"#4b3421",null,4,D);circle(cx-40,cy-57+i*36,4,A,null,1,D)}if(travel<1)circle(mix(entry+132,cx-77,travel),cy,8,A);if(travel>.9)text("404 / SAMPLE",cx,cy+122,14,A,"center",D);
 ["GET /example","status: 404","source: localhost","metadata saved"].forEach((s,i)=>text(s.slice(0,Math.floor(clamp(log*4-i)*s.length)),mix(cx+105,30,Q),cy-77+i*42,15,A,"left",D));break}
 case "lan-defender":{
 const active=phase(p,.12,.63),review=phase(p,.56,.95),cx=mix(X,w*.83,Q),cy=mix(Y,Y+50,Q),r=mix(122,155,Q);
 for(let i=0;i<8;i++){const ang=i*PI/4,x=cx+cos(ang)*r*2,y=cy+sin(ang)*r*1.35;line(x,y,cx,cy,A,1,D*.35);circle(x,y,6,A,null,1,D*.6);const v=clamp((p-.04-i*.03)/.46);if(v>0&&v<1&&q===0)circle(mix(x,cx,v),mix(y,cy,v),5,A)}
 c.globalAlpha=D;c.beginPath();c.moveTo(cx,cy-r);c.lineTo(cx+r*.82,cy-r*.65);c.lineTo(cx+r*.72,cy+r*.17);c.quadraticCurveTo(cx+r*.55,cy+r*.72,cx,cy+r);c.quadraticCurveTo(cx-r*.55,cy+r*.72,cx-r*.72,cy+r*.17);c.lineTo(cx-r*.82,cy-r*.65);c.closePath();c.fillStyle="#382f56";c.fill();c.strokeStyle=A;c.lineWidth=3+active*2;c.stroke();c.globalAlpha=1;if(active>.8)path([[cx-36,cy],[cx-8,cy+27],[cx+43,cy-35]],A,6,D);if(review)badge("DEFENSIVE REVIEW",mix(X-122,45,Q),mix(cy+r+38,h-58,Q),244,D*review);break}
 case "lan-party":{
 const messages=[["alex","ready for a game?"],["sam","let's play tic-tac-toe"],["alex","your turn!"]];
 for(let i=0;i<3;i++){const v=phase(p,.03+i*.16,.32+i*.16);if(!v)continue;const left=i%2===0,x=mix(mix(left?-360:w+360,left?X-365:X+25,v),left?28:w-320,Q),y=mix(Y-180+i*102,h*.69+i*61,Q);rect(x,y,mix(340,285,Q),72,left?"#402638":"#603548",A,12,D);text(messages[i][0],x+15,y+16,12,A,"left",D);text(messages[i][1],x+15,y+45,18,ink,"left",D)}
 const v=phase(p,.5,.96),x=mix(X+220,w*.85,Q),y=mix(Y+74,Y-80,Q),s=mix(114,160,Q);if(v){for(let i=1;i<3;i++){line(x-s/2+i*s/3,y-s/2,x-s/2+i*s/3,y-s/2+s*v,A,2,D);line(x-s/2,y-s/2+i*s/3,x-s/2+s*v,y-s/2+i*s/3,A,2,D)}text("X",x-s/3,y-s/3,27,A,"center",D);if(v>.4)text("O",x,y,27,ink,"center",D);if(v>.8)text("X",x+s/3,y-s/3,27,A,"center",D)}break}
 case "notes":{
 const paper=phase(p,.01,.22),writing=clamp((p-.18)/.55),pw=Math.min(w-30,760),ph=Math.min(h-40,520),x=X-pw/2,y=mix(h+20,Y-ph/2,paper),turn=phase(q,0,1);
 c.save();c.translate(x,y);c.scale(Math.max(.001,1-turn),1);c.translate(-x,-y);rect(x,y,pw,ph,"#20242a","#5e626b",10);
 for(let j=1;j<11;j++)line(x+24,y+45+j*36,x+pw-24,y+45+j*36,"#777e8b",1,.18);line(x+50,y+15,x+50,y+ph-15,"#d68d71",1,.45);text("ENGINEERING NOTES",x+72,y+35,13,A);
 const rows=[];let row="";for(const word of (title||"Engineering notes").split(/\s+/)){if(row&&row.length+word.length+1>36){rows.push(row);row=word}else row+=(row?" ":"")+word}if(row)rows.push(row);
 let n=Math.floor(rows.join("").length*writing),px=x+72,py=y+102;for(let i=0;i<rows.length;i++){const s=rows[i].slice(0,Math.max(0,n));text(s,x+72,y+102+i*43,28,ink,"left",1,"Georgia,serif");if(s){c.font="600 28px Georgia,serif";px=x+72+c.measureText(s).width;py=y+102+i*43}n-=rows[i].length}
 if(writing<1){c.save();c.translate(px+3,py+13);c.rotate(-.72);rect(0,-4,88,8,"#f2a87d",null,3);path([[-12,0],[0,-4],[0,4]],"#f2a87d",2);c.restore()}line(x+72,y+245,x+72+(pw-140)*phase(p,.74,.95),y+245,A,2);c.restore();break}

 case "devsill":{
 const boot=phase(p,0,.24),type=phase(p,.19,.48),select=phase(p,.45,.62),format=phase(p,.60,.91);
 const expand=phase(p,.73,1),panelW=mix(Math.min(w-50,840),w,expand),panelH=mix(Math.min(h-65,490),h,expand),px=X-panelW/2,py=Y-panelH/2+mix(32,0,boot),rail=54,side=Math.min(210,panelW*.24),ex=px+rail+side;
 // Build a workspace, type a real command, then format a sample document.
 rect(px,py,panelW,panelH,"#0e151f","#455a69",12,boot);
 rect(px,py,panelW,36,"#1d2936",null,8,boot);
 for(let i=0;i<3;i++)circle(px+18+i*15,py+18,4,["#e38c81","#d9b77d","#89c7a5"][i],null,1,boot);
 text("devsill / workspace",X,py+18,13,"#b7c8d2","center",boot);
 rect(px,py+36,rail,panelH-36,"#131f2b",null,0,boot);
 rect(px+rail,py+36,side,panelH-36,"#172633",null,0,boot);
 for(let i=0;i<4;i++)rect(px+17,py+60+i*45,20,20,null,i===0?A:"#718796",4,boot);
 text("DEVSILL: TOOLKIT",px+rail+12,py+59,11,A,"left",boot);
 const tools=["Text & data","Git history","HTTP client","Workspace","Extensions"];
 for(let i=0;i<tools.length;i++){if(i===0)rect(px+rail+7,py+75,side-14,31,"#28473f",null,4,boot);text(tools[i],px+rail+15,py+90+i*36,13,i===0?A:"#9aafbb","left",boot)}
 rect(ex,py+36,panelW-rail-side,33,"#1b2835",null,0,boot);line(ex,py+37,ex+155,py+37,A,2,boot);
 text("sample.json",ex+15,py+53,13,ink,"left",boot);
 const code=format>.3?["{","  \"tool\": \"Devsill\",","  \"offline\": true","}"]:['{"tool":"Devsill",','"offline":true}'];
 for(let i=0;i<code.length;i++){text(String(i+1),ex+15,py+110+i*32,12,"#6b8396","left",boot);const n=format>.3?Math.floor(phase(format,.3+i*.09,.7+i*.09)*code[i].length):code[i].length;text(code[i].slice(0,n),ex+42,py+110+i*32,18,A,"left",boot)}
 const outY=py+panelH-85;line(ex,outY,px+panelW,outY,"#30434f",1,boot);text("OUTPUT",ex+15,outY+20,11,"#a1b2bf","left",boot);
 if(format>.65)text("✓ JSON formatted locally",ex+15,outY+48,15,A,"left",phase(format,.65,.95));
 if(p<.83){
 const pw=Math.min(panelW-45,650),ph=125,xx=X-pw/2,yy=py+mix(-120,51,boot)-phase(p,.70,.83)*170;
 rect(xx,yy,pw,ph,"#263846","#58776e",8,1);rect(xx+12,yy+12,pw-24,37,"#101e28",A,4);
 const query="format json";text("› "+query.slice(0,Math.floor(type*query.length))+(type<1?"▏":""),xx+26,yy+30,18,ink);
 rect(xx+12,yy+58,pw-24,33,select>.3?"#427568":"#344c5b",null,4);
 text("Devsill: Open text and data workbench",xx+24,yy+75,15,ink);
 text("Format JSON  /  Enter",xx+25,yy+106,12,A);
 }
 if(q>0){
 // Reveal the live site through expanding editor panes, rather than fading.
 c.globalCompositeOperation="destination-out";c.globalAlpha=1;c.fillStyle="#000";
 const opening=phase(q,0,1)*w;c.fillRect(X-opening/2,0,opening,h);
 c.globalCompositeOperation="source-over";
 }
 break}
 case "about":{
 const lines=["> loading developer profile","software / robotics / music","open source / independent projects","txvish22"],b=phase(p,.01,.24);rect(mix(X-370,28,Q),mix(h+20,Y-164,b),mix(740,w-56,Q),mix(328,h-80,Q),"#181b20",A,8,D);
 for(let i=0;i<4;i++){const n=Math.floor(clamp((p-.16-i*.17)/.23)*lines[i].length);text(lines[i].slice(0,n),mix(X-340,58,Q),mix(Y-100+i*60,70+i*35,Q),i===3?38:18,A,"left",D)}break}
 }
 c.restore()
}
let cleanup=null;
function outgoing(curtain,link,id,done){
 if(reduce.matches||!config[id]){done();return}
 const path=new URL(link.href).pathname;if(kindFor(path)!==id){done();return}
 const title=id==="notes"?link.querySelector("h3")?.textContent.trim()||"Engineering notes":"";
 curtain.className="curtain cinema-stage";curtain.hidden=false;
 const el=canvas(curtain,""),f=fit(el),r=link.getBoundingClientRect(),x=Math.max(0,Math.min(f.w,r.left+r.width/2)),y=Math.max(0,Math.min(f.h,r.top+r.height/2));
 const anim=curtain.animate([{clipPath:"circle(0px at "+x+"px "+y+"px)"},{clipPath:"circle("+hypot(f.w,f.h)+"px at "+x+"px "+y+"px)"}],{duration:280,easing:"cubic-bezier(.2,.7,.2,1)",fill:"forwards"});
 let start=null,raf=0,finished=false,timer=0;const duration=id==="scan"?1550:id==="notes"?1800:id==="devsill"?1950:1450;
 function finish(){if(finished)return;finished=true;clearTimeout(timer);cancelAnimationFrame(raf);try{sessionStorage.removeItem("txvish-project-transition");sessionStorage.setItem(KEY,JSON.stringify({id,path,title,at:Date.now()}))}catch{}done()}
 cleanup=()=>{finished=true;clearTimeout(timer);cancelAnimationFrame(raf);anim.cancel()};
 function step(now){if(finished)return;if(start===null)start=now;const p=clamp((now-start)/duration);try{draw(f.c,f.w,f.h,id,p,0,title,1.6*p)}catch{finish();return}if(p===1)finish();else raf=requestAnimationFrame(step)}
 draw(f.c,f.w,f.h,id,0,0,title,0);raf=requestAnimationFrame(step);timer=setTimeout(finish,duration+600)
}
function arrival(){
 const root=document.documentElement,clear=()=>root.classList.remove("cinema-pending");
 let m;try{m=JSON.parse(sessionStorage.getItem(KEY)||"null");if(!m||m.path!==location.pathname||kindFor(m.path)!==m.id||!config[m.id]||Date.now()-m.at>20000||Date.now()<m.at){clear();return}sessionStorage.removeItem(KEY)}catch{clear();return}
 if(reduce.matches){clear();return}
 const id=m.id;root.dataset.cinema=id;const el=canvas(document.body,"cinema-canvas"+((id==="scan"||id==="devsill")?" cinema-lens":""));let f=fit(el),start=null,raf=0,finished=false,last=0,clock=1.6,previous=0;
 const blocks=(id==="scan"||id==="devsill")?[]:Array.from(document.querySelectorAll(id==="notes"?"header, main article > *, footer":"header, .hero > *, .stats, main .section, footer")).filter(x=>x.getBoundingClientRect().top<innerHeight+150);
 const duration=id==="devsill"?920:1300;
 for(let i=0;i<blocks.length;i++){blocks[i].classList.add("cinema-content");blocks[i].style.setProperty("--entry-delay",Math.min(260,70*i)+"ms")}
 draw(f.c,f.w,f.h,id,1,0,m.title,1.6);root.classList.add("cinema-active");clear();
 function finalize(){if(finished)return;finished=true;root.classList.remove("cinema-active");for(const e of blocks){e.classList.remove("cinema-content");e.style.removeProperty("--entry-delay")}if(id==="scan"||id==="notes"||id==="devsill")el.remove();else draw(f.c,f.w,f.h,id,1,1,m.title,clock)}
 function stop(){if(raf)cancelAnimationFrame(raf);raf=0;finalize();el.remove();clear()}
 function step(now){raf=0;if(reduce.matches){stop();return}if(document.hidden){finalize();return}if(start===null)start=now;const q=clamp((now-start)/duration);
 if(!finished){clock=1.6+(now-start)/1000;try{draw(f.c,f.w,f.h,id,1,q,m.title,clock)}catch{stop();return}if(q===1)finalize()}
 if(!finished){raf=requestAnimationFrame(step);return}
 if(id==="network-anomaly"){if(!previous)previous=now;const dt=Math.min(100,now-previous);previous=now;if(!document.querySelector(".atmosphere.motion-paused"))clock+=dt/1000;if(now-last>40){draw(f.c,f.w,f.h,id,1,1,m.title,clock);last=now}raf=requestAnimationFrame(step)}
 }
 function resume(){if(!raf&&!reduce.matches&&!document.hidden&&id==="network-anomaly"&&el.isConnected){previous=0;raf=requestAnimationFrame(step)}}
 addEventListener("resize",()=>{if(!el.isConnected)return;f=fit(el);draw(f.c,f.w,f.h,id,1,finished?1:0,m.title,clock)},{passive:true});
 document.addEventListener("visibilitychange",()=>{if(document.hidden){cancelAnimationFrame(raf);raf=0;finalize()}else resume()});
 reduce.addEventListener?.("change",()=>{if(reduce.matches)stop()});
 addEventListener("pagehide",()=>{cancelAnimationFrame(raf);raf=0;finalize()});addEventListener("pageshow",e=>{if(e.persisted)resume()});
 raf=requestAnimationFrame(step);setTimeout(()=>{if(!finished){finalize();if(id==="network-anomaly")resume()}},duration+450)
}
window.ContinuityCinema={draw,outgoing,kindFor,cancel(){cleanup?.();cleanup=null}};
function init(){try{arrival()}catch{document.documentElement.classList.remove("cinema-pending","cinema-active");document.querySelectorAll(".cinema-canvas").forEach(x=>x.remove())}}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init()
})();