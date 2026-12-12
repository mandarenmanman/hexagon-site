'use strict';
// Anatomical coordinates: lateral (subject right), superior, anterior, in mm.
const $=id=>document.getElementById(id), canvas=$('scene'), ctx=canvas.getContext('2d');
const add=(a,b)=>a.map((n,i)=>n+b[i]), sub=(a,b)=>a.map((n,i)=>n-b[i]);
const mul=(a,s)=>a.map(n=>n*s), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
const dot=(a,b)=>a.reduce((s,n,i)=>s+n*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>mul(a,1/(Math.hypot(...a)||1)), rad=d=>d*Math.PI/180;
const X=[1,0,0],Y=[0,1,0],Z=[0,0,1],zero=[0,0,0];
function spin(v,axis,degrees){
 const a=unit(axis),t=rad(degrees);
 return add(add(mul(v,Math.cos(t)),mul(cross(a,v),Math.sin(t))),mul(a,dot(a,v)*(1-Math.cos(t))));
}
const frames=[],joints=[],structures=[];
function frame(id,parent,offset,axes=[],rest=[]){
 const f={id,parent,offset,axes,rest,angles:axes.map(()=>0),origin:zero,basis:[X,Y,Z]};
 frames.push(f);return f;
}
function coord(name,axis,lo,hi){return {name,axis,lo,hi}}
function joint(f,name,group,info){Object.assign(f,{name,group,info});joints.push(f);return f}
const root=frame("Thorax",null,zero);
const sc=joint(frame('sc',root,zero,[coord("Elevation / depression",Z,-8,25),coord("Protraction / retraction",[0,-1,0],-12,20),coord("Clavicle axial rotation",X,-10,18)]),"Sternoclavicular joint","Shoulder girdle","The sternum meets the clavicle here. Raising the clavicle or moving it forward carries the outer end and the entire upper limb along with it.");
const ac=joint(frame('ac',sc,[143,17,-13],[coord("Upward / downward rotation",Z,-10,35),coord("Internal / external rotation",Y,-15,15),coord("Anterior / posterior tilt",X,-12,12)]),"Acromioclavicular joint","Shoulder girdle","The clavicle meets the scapula here. The scapula glides over the rib cage. In the model, the sternoclavicular and acromioclavicular joints together determine its position and orientation.");
const gh=joint(frame('gh',ac,[9,-17,1],[coord("Flexion / extension",[-1,0,0],-30,110),coord("Abduction / adduction",Z,-8,95),coord("Internal / external rotation",Y,-50,50)]),"Glenohumeral joint","Upper arm","The head of the humerus moves relative to the scapula. Adjust the two shoulder girdle joints separately or use “Raise arm” to move them together.");
const elbow=joint(frame('elbow',gh,[0,-318,0],[coord("Elbow flexion",[-1,0,0],0,125)]),"Elbow","Forearm","Motion occurs mainly at the humeroulnar joint, with the humeroradial joint following. Bending the elbow carries the ulna, radius and hand together.");
const ru=joint(frame('ru',elbow,[15,-4,0],[coord("Pronation (0° supinated)",unit([-22,-230,0]),0,150)]),"Proximal and distal radioulnar joints","Forearm","The rotation axis runs approximately from the radial head to the distal head of the ulna. Both joints share one coordinate. The palm follows the radius, with the ulna as the reference.");
const wrist=joint(frame('wrist',ru,[-8,-231,0],[coord("Palmar flexion / extension",[-1,0,0],-55,60),coord("Radial / ulnar deviation",Z,-25,18)]),"Wrist complex","Wrist and palm","The model combines radiocarpal and midcarpal motion into two rotational coordinates. The radioulnar joints turn the palm.");
function structure(layer,name,points,radii,description=''){
 structures.push({layer,name,points,radii,description});
}
const P=(f,x,y,z)=>[f,[x,y,z]];
function bone(name,f,a,b,r){
 structure('bone',name,[[f,a],[f,b]],[r], "The model simplifies the shape of the shaft and bone ends.");
}
function muscle(name,a,b,r){structure('muscle',name,[a,b],[r],"Each spindle-shaped muscle belly changes length and direction as its attachment points move.")}
function tendon(name,points,r){structure('tendon',name,points,[r],"Gold paths show approximate tendon routes and attachment regions.")}
function blob(name,f,p,width,height,depth){
 structures.push({layer:'bone',name,points:[[f,p]],radii:[width,height,depth],description:"Bone contours are approximate."});
}
bone("Manubrium (reference)",root,[-9,0,2],[-9,-66,4],11);
bone("Clavicle",sc,[0,0,0],[143,17,-13],8);
const scap= [[6,0,-4],[-86,-12,-27],[-51,-121,-32]];
structures.push({layer:'bone',name:"Scapula",points:scap.map(p=>[ac,p]),radii:[7],plate:true,description:"The spine, acromion and triangular plate outline the scapula."});
bone("Scapular spine",ac,[-78,-25,-32],[6,0,-4],5);
blob("Humeral head",gh,[0,-4,0],18,20,17);
bone("Humerus",gh,[0,-12,0],[0,-312,0],13);
blob("Humeral condyle",gh,[0,-313,1],24,10,12);
bone("Ulna",elbow,[-8,0,-3],[-7,-234,0],9);
bone("Radius",ru,[0,0,0],[6,-229,1],9);
const carpalNames=["Scaphoid","Lunate","Triquetrum","Pisiform","Trapezium","Trapezoid","Capitate","Hamate"];
[[17,-5,1],[0,-5,1],[-16,-6,0],[-18,-7,9],[24,-18,5],[11,-17,1],[-2,-19,2],[-17,-18,1]].forEach((p,i)=>blob(carpalNames[i],wrist,p,7,7,i===3?4:6));
const fingers=[],fingerNames=["Index finger","Middle finger","Ring finger","Little finger"];
for(let i=0;i<4;i++){
 const x=[21,6,-9,-24][i],len=[68,73,66,55][i],ls=[[40,23,17],[43,26,18],[40,25,17],[32,19,15]][i];
 const start=[x*.60,-21,1],end=[x,-21-len,2];
 bone(fingerNames[i]+" metacarpal",wrist,start,end,5.5);
 const m=joint(frame('m'+i,wrist,end,[coord("Flexion / extension",[-1,0,0],-12,80),coord("Radial / ulnar deviation",Z,-13,13)]),fingerNames[i]+" MCP joint",fingerNames[i],"The metacarpal meets the proximal phalanx. Try bending and side-to-side motion separately. In the hand, each motion affects the range of the other.");
 const p=joint(frame('p'+i,m,[0,-ls[0],0],[coord("Flexion",[-1,0,0],0,95)]),fingerNames[i]+" PIP joint",fingerNames[i],"This joint between the proximal and middle phalanges mainly flexes and extends.");
 const d=joint(frame('d'+i,p,[0,-ls[1],0],[coord("Flexion",[-1,0,0],0,70)]),fingerNames[i]+" DIP joint",fingerNames[i],"The middle and distal phalanges meet here. The deep flexor tendon crosses this joint to attach to the distal phalanx.");
 [m,p,d].forEach((f,k)=>bone(fingerNames[i]+[" proximal"," middle"," distal"][k]+" phalanx",f,[0,0,0],[0,-ls[k],0],[4.7,3.8,3.1][k]));
 fingers.push({m,p,d,ls,x});
}
const thumb=joint(frame('cmc',wrist,[25,-18,5],[coord("Palmar abduction",[-1,0,0],0,45),coord("Flexion across the palm",[0,0,-1],0,65)],[[Z,39]]),"Thumb CMC joint","Thumb","The trapezium meets the first metacarpal. Two coordinates control the model. Flexion across the palm includes an approximate axial rotation of the first metacarpal to illustrate opposition.");
const tm=joint(frame('tm',thumb,[0,-46,0],[coord("Flexion",[-1,0,0],0,48)]),"Thumb MCP joint","Thumb","The first metacarpal meets the proximal phalanx. The joint mainly flexes and extends. The model combines smaller sideways motions.");
const ti=joint(frame('ti',tm,[0,-30,0],[coord("Flexion",[-1,0,0],0,65)]),"Thumb IP joint","Thumb","The flexor pollicis longus tendon crosses this joint between the proximal and distal phalanges.");
[[thumb,46,"First metacarpal"],[tm,30,"Thumb proximal phalanx"],[ti,23,"Thumb distal phalanx"]].forEach(([f,l,n])=>bone(n,f,[0,0,0],[0,-l,0],5));
muscle("Anterior deltoid",P(sc,117,15,6),P(gh,12,-127,6),17);
muscle("Middle deltoid",P(ac,10,5,-4),P(gh,14,-125,0),19);
muscle("Infraspinatus",P(ac,-56,-50,-36),P(gh,12,-9,-15),15);
muscle("Supraspinatus",P(ac,-55,-8,-27),P(gh,15,-3,-4),9);
muscle("Upper trapezius (part)",P(root,-8,65,-41),P(sc,112,13,-13),13);
muscle("Lower serratus anterior (part)",P(root,56,-157,4),P(ac,-51,-115,-29),12);
muscle("Biceps brachii",P(gh,-2,-38,18),P(gh,1,-248,20),20);
tendon("Proximal long head biceps tendon",[P(ac,7,-10,0),P(gh,3,-13,16),P(gh,-2,-38,18)],3);
tendon("Distal biceps tendon",[P(gh,1,-248,20),P(elbow,5,-3,17),P(ru,-4,-33,7)],4);
muscle("Triceps brachii",P(gh,-1,-40,-17),P(gh,-3,-261,-16),19);
tendon("Triceps tendon",[P(gh,-3,-261,-16),P(elbow,-6,2,-13)],5);
muscle("Brachialis",P(gh,-8,-140,9),P(elbow,-6,-17,7),12);
muscle("Pronator teres",P(gh,-16,-310,7),P(ru,7,-115,6),9);
muscle("Flexor carpi radialis",P(elbow,-10,-10,7),P(ru,12,-146,13),8);
tendon("Flexor carpi radialis tendon",[P(ru,12,-146,13),P(wrist,16,-1,9),P(wrist,13,-24,6)],2.8);
muscle("Extensor carpi radialis longus",P(gh,13,-287,-5),P(ru,14,-140,-11),8);
tendon("Extensor carpi radialis longus tendon",[P(ru,14,-140,-11),P(wrist,16,-1,-8),P(wrist,13,-24,-5)],2.6);
const shallow=P(elbow,2,-153,19), deep=P(elbow,0,-177,11),ext=P(elbow,8,-150,-17);
muscle("Flexor digitorum superficialis",P(elbow,-7,-14,11),shallow,15);
muscle("Flexor digitorum profundus",P(elbow,-10,-27,7),deep,12);
muscle("Extensor digitorum",P(elbow,13,-10,-8),ext,14);
for(const [i,{m,p,d,ls,x}] of fingers.entries()){
 const name=fingerNames[i];
 tendon(name+" deep flexor tendon",[deep,P(wrist,x*.27,0,7),P(m,0,0,7),P(p,0,0,5),P(d,0,0,4),P(d,0,-6,3)],1.6);
 for(const s of [-1,1])tendon(name+" superficial flexor tendon"+(s>0?" · radial slip":" · ulnar slip"),[shallow,P(wrist,x*.37,-2,11),P(m,0,0,9),P(m,s*2,-ls[0]*.72,5),P(p,s*3,-8,3)],1.3);
 tendon(name+" extensor tendon (combined path)",[ext,P(wrist,x*.35,0,-8),P(m,0,0,-6),P(p,0,0,-4),P(d,0,-3,-3)],1.8);
}
muscle("Opponens pollicis",P(wrist,18,-13,11),P(thumb,3,-33,6),8);
muscle("First dorsal interosseous",P(thumb,-2,-15,-3),P(fingers[0].m,4,-6,-2),8);
muscle("Flexor pollicis longus",P(ru,4,-67,11),P(ru,8,-172,12),8);
tendon("Flexor pollicis longus tendon",[P(ru,8,-172,12),P(wrist,14,-4,10),P(tm,0,0,6),P(ti,0,0,4),P(ti,0,-7,3)],2);
function orient(f,v){return [0,1,2].map(i=>dot(v,f.basis.map(b=>b[i])))}
function point(f,v){return add(f.origin,orient(f,v))}
function update(){
 for(const f of frames){
  f.origin=f.parent?point(f.parent,f.offset):f.offset;
  let basis=f.parent?f.parent.basis.slice():[X,Y,Z];
  const steps=[...f.rest,...f.axes.map((a,i)=>[a.axis,f.angles[i]])];
  if(f===thumb)steps.push([Y,-f.angles[1]*.45]);
  f.worldAxes=[];
  steps.forEach(([local,degrees],i)=>{
   const axis=[0,1,2].map(j=>dot(local,basis.map(b=>b[j])));
   if(i>=f.rest.length && i<f.rest.length+f.axes.length)f.worldAxes.push(unit(axis));
   basis=basis.map(b=>spin(b,axis,degrees));
  });
  f.basis=basis;
 }
}
const palette={bone:[221,202,157],muscle:[177,82,68],tendon:[208,163,65]};
let current=elbow,axisIndex=0,selected='',yaw=-.28,pitch=.10,zoom=1,closeUp=false;
let markers=[],pending=false,playStart=null,playFrame=0,motion=null;
// Frame the workspace once from rest and a laterally extended arm in chest coordinates.
// Joint playback then changes only the anatomy, never the camera centre or magnification.
function framingPoints(){
 const samples=[];
 for(const angle of [0,95]){
  gh.angles[1]=angle;update();
  for(const s of structures.filter(s=>s.layer==='bone')){
   samples.push(...s.points.map(([f,v])=>point(f,v)));
  }
 }
 gh.angles[1]=0;update();return samples;
}
const referenceEnvelope=framingPoints();
function redraw(){if(!pending){pending=true;requestAnimationFrame(draw)}}
function draw(){
 pending=false;update();
 const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(2,devicePixelRatio||1);
 if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)}
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
 const co=Math.cos(yaw),si=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
 // From the front of the subject, anatomical right is on the viewer's left.
 function camera([x,y,z]){const a=z*co+x*si;return [-x*co+z*si,-y*cp+a*sp,a*cp+y*sp]}
 const projected=referenceEnvelope.map(camera);
 const xx=projected.map(p=>p[0]),yy=projected.map(p=>p[1]);
 const bounds=[Math.min(...xx),Math.max(...xx),Math.min(...yy),Math.max(...yy)];
 const focusSpan=current.group==="Forearm"?240:current.group==="Upper arm"||current.group==="Shoulder girdle"?240:current.group==="Wrist and palm"?135:95;
 const focus=closeUp?camera(current.origin):[(bounds[0]+bounds[1])/2,(bounds[2]+bounds[3])/2];
 const scale=zoom*(closeUp?Math.min(w,h)*.78/focusSpan:Math.min((w-75)/(bounds[1]-bounds[0]+85),(h-112)/(bounds[3]-bounds[2]+45)));
 function screen(p){const [x,y,z]=camera(p);return [(x-focus[0])*scale+w/2,(y-focus[1])*scale+h/2+10,z]}
 const faces=[];
 function polygon(vertices,base,name){
  const a=vertices[0],b=vertices[1],c=vertices[2],n=unit(cross(sub(b,a),sub(c,a)));
  const intensity=.81+.19*Math.abs(dot(n,[-.42,.63,.65]));
  const rgb=selected===name?[30,146,133]:base;
  faces.push({p:vertices.map(screen),fill:'rgb('+rgb.map(n=>Math.round(n*intensity)).join(',')+')'});
 }
 function tube(a,b,profile,base,name,sideScale=1){
  const delta=sub(b,a),axis=unit(delta);
  if(Math.hypot(...delta)<.01)return;
  const u=unit(cross(axis,Math.abs(axis[0])<.8?X:Y)),v=cross(axis,u);
  let prev;
  for(const [fraction,r] of profile){
   const center=mix(a,b,fraction);
   const ring=Array.from({length:8},(_,i)=>add(center,add(mul(u,r*Math.cos(i*Math.PI/4)),mul(v,r*sideScale*Math.sin(i*Math.PI/4)))));
   if(prev)for(let i=0;i<8;i++){const j=(i+1)%8;polygon([prev[i],prev[j],ring[j],ring[i]],base,name)}
   prev=ring;
  }
 }
 for(const s of structures){
  if(!$(s.layer).checked)continue;
  const pts=s.points.map(([f,v])=>point(f,v)),base=palette[s.layer],r=s.radii[0];
  if(s.plate){const back=pts.map(p=>add(p,orient(ac,[0,0,-6])));polygon(pts,base,s.name);polygon(back,base,s.name);
   pts.forEach((p,i)=>polygon([p,pts[(i+1)%3],back[(i+1)%3],back[i]],base,s.name));continue}
  if(pts.length===1){
   const f=s.points[0][0],c=pts[0],ry=s.radii[1];
   tube(add(c,orient(f,[0,-ry,0])),add(c,orient(f,[0,ry,0])),[[0,.2],[.16,.74*r],[.48,r],[.84,.74*r],[1,.2]],base,s.name,s.radii[2]/r);continue
  }
  for(let i=1;i<pts.length;i++){
   const profile=s.layer==='bone'?[[0,.25*r],[.06,1.32*r],[.18,.87*r],[.52,.70*r],[.84,.87*r],[.94,1.22*r],[1,.25*r]]:
    s.layer==='muscle'?[[0,.2*r],[.14,.64*r],[.38,r],[.62,.94*r],[.82,.62*r],[1,.16*r]]:[[0,r],[1,r]];
   tube(pts[i-1],pts[i],profile,base,s.name);
  }
 }
 for(const f of faces)f.depth=f.p.reduce((s,p)=>s+p[2],0)/f.p.length;
 faces.sort((a,b)=>a.depth-b.depth);
 for(const f of faces){
  ctx.beginPath();f.p.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle=f.fill;ctx.fill();ctx.lineWidth=.55;ctx.strokeStyle=f.fill;ctx.stroke();
 }
 markers=joints.map(f=>({f,p:screen(f.origin)}));
 if(!closeUp){
  const [x,y]=screen(root.origin);
  ctx.strokeStyle='#254739';ctx.lineWidth=1.5;ctx.beginPath();
  ctx.moveTo(x-10,y);ctx.lineTo(x+10,y);ctx.moveTo(x,y-10);ctx.lineTo(x,y+10);ctx.stroke();
  ctx.fillStyle='#294938';ctx.font='12px "Microsoft YaHei",sans-serif';
  ctx.fillText("Sternum",Math.min(w-55,x+12),y+15);
 }
 for(const {f,p:[x,y]} of markers){
  if(f!==current && !closeUp && f.parent && (f.group=== "Thumb"||fingerNames.includes(f.group)) && scale<1.4)continue;
  ctx.beginPath();ctx.arc(x,y,f===current?6:3,0,Math.PI*2);ctx.fillStyle=f===current?'#087564':'#fffaf0';ctx.strokeStyle='#396d61';ctx.fill();ctx.stroke();
 }
 const center=screen(current.origin),length=closeUp?focusSpan*.36:42;
 const lineAxis=current.worldAxes[axisIndex],a=screen(add(current.origin,mul(lineAxis,-length))),b=screen(add(current.origin,mul(lineAxis,length)));
 ctx.setLineDash([4,3]);ctx.lineWidth=2;ctx.strokeStyle='#13796c';ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.stroke();ctx.setLineDash([]);
 const label=current.name+' · '+current.axes[axisIndex].name;
 ctx.font='13px "Microsoft YaHei",sans-serif';
 const tw=Math.min(w-20,ctx.measureText(label).width),lx=Math.max(4,Math.min(w-tw-16,center[0]+12)),ly=Math.max(57,Math.min(h-36,center[1]-12));
 ctx.fillStyle='rgba(251,251,243,.95)';ctx.fillRect(lx,ly-16,tw+12,23);ctx.fillStyle='#195b4d';ctx.fillText(label,lx+6,ly,tw);
}
function stop(){
 if(playFrame)cancelAnimationFrame(playFrame);
 playFrame=0;playStart=null;motion=null;$('play').textContent="Animate axis";
}
function controls(){
 $('title').textContent=current.name+' · '+current.axes.length+" DOF";
 $('info').textContent=current.info;$('joint').value=current.id;
 const box=$('controls');box.replaceChildren();
 current.axes.forEach((a,i)=>{
  const div=document.createElement('div');div.className='axis';
  const label=document.createElement('label'),out=document.createElement('output'),slider=document.createElement('input');
  slider.type='range';slider.min=a.lo;slider.max=a.hi;slider.step=1;slider.value=current.angles[i];slider.id='axis'+i;
  label.htmlFor=slider.id;label.append(a.name,out);out.value=slider.value+'°';div.append(label,slider);box.append(div);
  slider.onfocus=()=>{axisIndex=i;redraw()};
  slider.oninput=()=>{stop();axisIndex=i;current.angles[i]=+slider.value;out.value=slider.value+'°';redraw()};
 });
}
function values(){
 current.axes.forEach((a,i)=>{const el=$('axis'+i);el.value=Math.round(current.angles[i]);el.parentNode.querySelector('output').value=el.value+'°'});
}
function choose(f){stop();current=f;axisIndex=0;controls();redraw()}
for(const f of joints){
 let group=[...$('joint').children].find(g=>g.label===f.group);
 if(!group){group=document.createElement('optgroup');group.label=f.group;$('joint').append(group)}
 group.append(new Option(f.name,f.id));
}
$('joint').onchange=()=>choose(joints.find(f=>f.id===$('joint').value));
for(const layer of Object.keys(palette))$(layer).onchange=()=>{if(selected&&!$(structures.find(s=>s.name===selected).layer).checked){$('tissue').value='';$('tissue').onchange()}redraw()};
$('tissue').add(new Option("Select a structure to highlight",''));
for(const [layer,label] of Object.entries({bone:"Bones",muscle:"Muscles",tendon:"Tendons"})){
 const g=document.createElement('optgroup');g.label=label;
 structures.filter(s=>s.layer===layer).forEach(s=>g.append(new Option(s.name,s.name)));
 $('tissue').append(g);
}
$('tissue').onchange=()=>{selected=$('tissue').value;const s=structures.find(s=>s.name===selected);
 if(s)$(s.layer).checked=true;
 $('readout').textContent=s?s.description:'';redraw()};
$('play').onclick=()=>{
 if(playFrame){stop();return}
 const f=current,i=axisIndex,{lo,hi}=f.axes[i],start=f.angles[i];$('play').textContent="Pause";
 function step(t){
  if(playStart===null)playStart=t;
  const stage=(t-playStart)/1500,k=Math.floor(stage)%3,rate=(1-Math.cos((stage%1)*Math.PI))/2,seq=[start,hi,lo,start];
  f.angles[i]=seq[k]+(seq[k+1]-seq[k])*rate;values();redraw();playFrame=requestAnimationFrame(step);
 }playFrame=requestAnimationFrame(step);
};
$('zero').onclick=()=>{stop();current.angles.fill(0);values();redraw()};
function pose(label,f,targets){
 const btn=document.createElement('button');btn.textContent=label;$('poses').append(btn);
 btn.onclick=()=>{
  choose(f);zoom=1;closeUp=false;
  const source=frames.map(g=>[...g.angles]);
  const begin=performance.now(),duration=matchMedia('(prefers-reduced-motion: reduce)').matches?1:1000;
  function step(t){const u=Math.min(1,Math.max(0,(t-begin)/duration)),k=(1-Math.cos(u*Math.PI))/2;
   frames.forEach((g,n)=>g.angles.forEach((v,i)=>{const end=targets[g.id]?.[i]||0;g.angles[i]=source[n][i]*(1-k)+end*k}));
   values();redraw();if(u<1)playFrame=requestAnimationFrame(step);else stop();
  }playFrame=requestAnimationFrame(step);
 };
}
pose("Anatomical position",gh,{});
pose("Shrug",sc,{sc:[18,0,0],ac:[-8,0,0]});
pose("Raise arm",gh,{sc:[16,0,10],ac:[23,0,5],gh:[0,85,-8],elbow:[12]});
pose("Bend & pronate",ru,{elbow:[90],ru:[128]});
const grip={elbow:[50],ru:[50],wrist:[-12,0],cmc:[35,48],tm:[30],ti:[28]};
fingers.forEach(({m,p,d})=>{grip[m.id]=[55,0];grip[p.id]=[70];grip[d.id]=[44]});
pose("Grip",fingers[0].m,grip);
$('whole').onclick=()=>{closeUp=false;zoom=1;redraw()};$('near').onclick=()=>{closeUp=true;zoom=1;redraw()};
$('rotate').onclick=()=>{yaw+=Math.PI/4;redraw()};
function magnify(k){zoom=Math.max(.5,Math.min(4,zoom*k));redraw()}
$('plus').onclick=()=>magnify(1.25);$('minus').onclick=()=>magnify(.8);
let drag=null;
canvas.onpointerdown=e=>{if(e.button!==0)return;drag=[e.clientX,e.clientY,yaw,pitch];canvas.setPointerCapture(e.pointerId)};
canvas.onpointermove=e=>{if(!drag)return;yaw=drag[2]+(e.clientX-drag[0])*.009;pitch=Math.max(-1.5,Math.min(1.5,drag[3]+(e.clientY-drag[1])*.009));redraw()};
canvas.onpointerup=e=>{
 if(drag&&Math.hypot(e.clientX-drag[0],e.clientY-drag[1])<5){
  const r=canvas.getBoundingClientRect(),dist=m=>Math.hypot(m.p[0]+r.left-e.clientX,m.p[1]+r.top-e.clientY);
  const hit=[...markers].sort((a,b)=>dist(a)-dist(b))[0];if(hit&&dist(hit)<13)choose(hit.f)
 }drag=null;
};
canvas.onlostpointercapture=()=>drag=null;
canvas.onwheel=e=>{e.preventDefault();magnify(Math.exp(-e.deltaY*.001))};
canvas.onkeydown=e=>{switch(e.key){case 'ArrowLeft':yaw-=.15;break;case 'ArrowRight':yaw+=.15;break;case 'ArrowUp':pitch=Math.min(1.5,pitch+.15);break;case 'ArrowDown':pitch=Math.max(-1.5,pitch-.15);break;case '+':case '=':magnify(1.15);break;case '-':magnify(.87);break;default:return}e.preventDefault();redraw()};
new ResizeObserver(redraw).observe(canvas);
gh.angles[1]=15;elbow.angles[0]=18;controls();redraw();
