'use strict';
const RCOscillator=(()=>{
function timing(r,c){const tau=r*c,half=tau*Math.LN2,first=tau*Math.log(3);return {tau,half,first,period:2*half,frequency:1/(2*half)};}
function sample(r,c,t,powered=true){const a=timing(r,c);if(!powered)return {vc:0,out:0,i:0,charge:false,startup:false,next:0};t=Math.max(0,t);let vc,out,next,startup=t<a.first;
if(startup){vc=5*(-Math.expm1(-t/a.tau));out=5;next=a.first;}
else{const elapsed=t-a.first,k=Math.floor(elapsed/a.half+1e-12),dt=Math.max(0,elapsed-k*a.half);const charge=k%2===1;out=charge?5:0;vc=charge?5-(10/3)*Math.exp(-dt/a.tau):(10/3)*Math.exp(-dt/a.tau);next=a.first+(k+1)*a.half;}
return {vc,out,i:(out-vc)/r,charge:out===5,startup,next};}
return {timing,sample};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=RCOscillator;
if(typeof document!=='undefined')(()=>{
const $=id=>document.getElementById(id),dark=matchMedia('(prefers-color-scheme:dark)'),reduced=matchMedia('(prefers-reduced-motion:reduce)');
let r=47000,c=1e-5,time=0,powered=true,playing=!reduced.matches,last=0,speed=1,colors,lastStatus='';
function palette(){const style=getComputedStyle(document.documentElement);colors=Object.fromEntries(['text','muted','line','cap','out'].map(k=>[k,style.getPropertyValue('--'+k).trim()]));}
function line(ctx,pts,color,width=1,dash=[]){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.setLineDash(dash);ctx.beginPath();pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke();ctx.setLineDash([]);}
function text(ctx,str,x,y,align='left'){ctx.fillStyle=colors.muted;ctx.textAlign=align;ctx.fillText(str,x,y);}
function scope(){const el=$('scope'),w=el.clientWidth,h=el.clientHeight,dpr=devicePixelRatio||1;if(el.width!==Math.round(w*dpr)||el.height!==Math.round(h*dpr)){el.width=Math.round(w*dpr);el.height=Math.round(h*dpr);}const ctx=el.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);ctx.font='13px system-ui,"Microsoft YaHei",sans-serif';
const a=RCOscillator.timing(r,c),span=a.first+2*a.period,start=Math.max(0,time-span*.85),left=44,right=w-12,top=30,bottom=h-45,X=t=>left+(t-start)/span*(right-left),Y=v=>bottom-v/5*(bottom-top);
text(ctx,"Voltage / V",left,16);for(const v of [0,5/3,10/3,5]){line(ctx,[[left,Y(v)],[right,Y(v)]],colors.line,1,v===0||v===5?[]:[4,4]);text(ctx,v.toFixed(v%1?2:0),left-7,Y(v)+4,'right');}
const times=[];for(let n=0;n<=1200;n++)times.push(start+n/1200*span);
for(let n=Math.max(0,Math.floor((start-a.first)/a.half));n<Math.ceil((start+span-a.first)/a.half)+1;n++){const at=a.first+n*a.half;if(at>start&&at<start+span){times.push(at-a.half*1e-9,at);}}
times.sort((a,b)=>a-b);const caps=[],outs=[];for(const t of times){const sample=RCOscillator.sample(r,c,t,powered);caps.push([X(t),Y(sample.vc)]);outs.push([X(t),Y(sample.out)]);}line(ctx,outs,colors.out,1.7);line(ctx,caps,colors.cap,2.6);
const current=RCOscillator.sample(r,c,time,powered);line(ctx,[[X(time),top],[X(time),bottom]],colors.muted,1,[3,4]);ctx.beginPath();ctx.fillStyle=colors.cap;ctx.arc(X(time),Y(current.vc),4,0,Math.PI*2);ctx.fill();
for(let n=0;n<=3;n++)text(ctx,(start+n/3*span).toFixed(2),left+n/3*(right-left),h-24,n===0?'left':n===3?'right':'center');text(ctx,"Circuit time / s",w/2,h-4,'center');}
function draw(){const m=RCOscillator.sample(r,c,time,powered);const percent=m.vc/5*100;$('fill').style.width=percent+'%';$('marker').style.left=Math.max(9,Math.min(91,percent))+'%';$('marker').textContent=m.vc.toFixed(2)+' V';$('outValue').textContent=m.out.toFixed(2)+' V';$('supplyValue').textContent=powered?'5.00 V':"Power off";$('controllerState').textContent=!powered?"Stopped":m.charge?"High → charging":"Low → discharging";$('current').textContent="Resistor current I = (Vout − Vc) / R = "+(m.i*1e6).toFixed(1)+" µA. Positive means charging, negative means discharging.";$('clock').textContent="Circuit time "+time.toFixed(2)+' s';
const status=!powered?"Power is off. The capacitor and output have reset to 0 V.":m.startup?"Startup begins at 0 V and heads for 3.33 V. The first high pulse lasts longer than later ones.":m.charge?"Charging at 5 V. Vc rises until the output switches low at 3.33 V.":"Discharging at 0 V. Vc falls until the output switches high at 1.67 V.";if(status!==lastStatus){$('status').textContent=status;lastStatus=status;}scope();}
function update(){const a=RCOscillator.timing(r,c);$('rValue').textContent=(r/1000).toFixed(0)+' kΩ';$('period').textContent=a.period.toFixed(3)+' s';$('freq').textContent=a.frequency.toFixed(3)+' Hz';$('power').textContent=powered?"Power off & reset":"Power on";$('power').setAttribute('aria-pressed',String(powered));$('play').textContent=playing?"Pause":"Play";$('play').setAttribute('aria-pressed',String(playing));$('play').disabled=!powered;$('step').disabled=!powered;draw();}
for(const id of ['r','c'])$(id).addEventListener('input',()=>{r=Number($('r').value)*1000;c=Number($('c').value);time=0;last=0;update();});$('speed').onchange=()=>{speed=Number($('speed').value);last=0;};
$('power').onclick=()=>{powered=!powered;time=0;last=0;playing=powered&&!reduced.matches;update();};$('play').onclick=()=>{playing=!playing;last=0;update();};$('step').onclick=()=>{playing=false;last=0;time=RCOscillator.sample(r,c,time,true).next;update();};$('reset').onclick=()=>{powered=true;time=0;last=0;playing=!reduced.matches;update();};
dark.addEventListener('change',()=>{palette();draw();});reduced.addEventListener('change',e=>{if(e.matches){playing=false;update();}});document.addEventListener('visibilitychange',()=>{last=0;});new ResizeObserver(draw).observe($('scope'));
function frame(stamp){if(playing&&powered&&!document.hidden){if(last)time+=Math.min(.1,(stamp-last)/1000)*speed;last=stamp;draw();}else last=0;requestAnimationFrame(frame);}
palette();update();requestAnimationFrame(frame);
})();
