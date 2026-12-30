// Moving background of each project panel. Every painter gets the 2D context,
// the panel size, the time in seconds, the pointer (or null) and its own state.
import { CONSTELLATIONS } from "../data/constellationShapes.js";

export const paint={
sudoku(x,w,h,t){const s=64;x.font='800 38px Barlow';x.textAlign='center';x.textBaseline='middle';x.lineWidth=1;for(let i=0;i*s<w+s;i++)for(let j=0;j*s<h+s;j++){x.globalAlpha=.25;x.strokeRect(i*s,j*s,s,s);const q=Math.sin(i*12.9+j*78.2)*43758,f=q-Math.floor(q);if(f>.5){x.globalAlpha=.16+.5*Math.max(0,Math.sin(t*.9+f*40))**6;x.fillText(1+Math.floor((f*97+Math.floor(t*.143+f*6))%9),i*s+s/2,j*s+s/2+2)}}},
ops(x,w,h,t){for(let j=0;j*34<h;j++){const v=.2+.7*Math.abs(Math.sin(j*1.7+t*.35+Math.sin(j)));x.globalAlpha=.13;x.fillRect(0,j*34+4,w*v,24);x.globalAlpha=j%7===3?(Math.sin(t*4)>0?.9:.2):.35;x.fillRect(w*v,j*34+4,8,24)}},
scrumer(x,w,h,t){const c=Math.max(1,Math.round(w/130)),cw=w/c;for(let i=0;i<c;i++)for(let k=0;k<7;k++){const y=((k*120+t*(14+i%3*9)+i*47)%(h+130))-120;x.globalAlpha=.16+.1*((i+k)%3);x.fillRect(i*cw+8,y,cw-16,96)}},
focus(x,w,h,t){const cx=w-Math.min(230,w/2),cy=h*.42;x.lineCap='butt';for(let k=0;k<5;k++){const r=60+k*52;x.lineWidth=30;x.globalAlpha=.1;x.beginPath();x.arc(cx,cy,r,0,7);x.stroke();x.globalAlpha=.55-k*.07;x.beginPath();x.arc(cx,cy,r,-1.57,-1.57+6.283*((t*.05*(1+k*.4)+k*.21)%1));x.stroke()}},
regex(x,w,h,t){x.font='500 22px ui-monospace,Menlo,monospace';x.textBaseline='top';const s='2026-12-29 a5ca7ea user@mail.dev 10.0.0.42 #4b2a86 /blog/hello-world 404 200 ';const cw=x.measureText('0').width||13;for(let j=0;j*38<h;j++){const o=Math.floor(j*17+t*(1.2+j%3));for(let i=0;i*cw<w;i++){const a=s[(i+o)%s.length],n=/\d/.test(a);if(n){x.globalAlpha=.22;x.fillRect(i*cw,j*38+4,cw,28)}x.globalAlpha=n?.95:.3;x.fillText(a,i*cw,j*38+7)}}},
particle(x,w,h,t,m,S){S.a??=Array.from({length:70},()=>({x:Math.random(),y:Math.random(),a:Math.random()*6.3,v:.2+Math.random()*.5}));for(const p of S.a){p.x=(p.x+Math.cos(p.a)*p.v/Math.max(w,300)+1)%1;p.y=(p.y+Math.sin(p.a)*p.v/h+1)%1}const Q=S.a.map(p=>[p.x*w,p.y*h]);if(m)Q.push(m);for(let i=0;i<Q.length;i++)for(let j=i+1;j<Q.length;j++){const d=Math.hypot(Q[i][0]-Q[j][0],Q[i][1]-Q[j][1]),l=j===70?190:115;if(d<l){x.globalAlpha=.7*(1-d/l);x.lineWidth=1.3;x.beginPath();x.moveTo(...Q[i]);x.lineTo(...Q[j]);x.stroke()}}x.globalAlpha=.9;for(const q of Q){x.beginPath();x.arc(q[0],q[1],2.600,0,7);x.fill()}},
// The sky turns slowly, and the constellation next to the pointer lights up.
sky(x,w,h,t,m){const s=190,cols=Math.ceil(w/s)+2,shift=t*7,first=Math.floor(shift/s);
for(let i=0;i<Math.ceil(w*h/5200);i++){const q=Math.sin(i*78.2)*43758,r=q-Math.floor(q),k=Math.sin(i*12.9)*24634,u=k-Math.floor(k);x.globalAlpha=.2+.3*(.5+.5*Math.sin(t*1.4+i));x.beginPath();x.arc(((r*(w+40)-shift*.6)%(w+40)+w+40)%(w+40)-20,u*h,.8+u*1.5,0,7);x.fill()}
for(let i=0;i<cols;i++)for(let j=0;j*s<h+s;j++){const n=i+first,cx=n*s-shift+s*(j%2?.5:0),cy=j*s+s*.45,lit=m&&Math.hypot(m[0]-cx,m[1]-cy)<s*.55,shape=CONSTELLATIONS[(((n*3+j*7)%10)+10)%10],size=s*.0043;
x.globalAlpha=lit?1:.5;x.lineWidth=lit?3:1.5;x.beginPath();for(const line of shape)line.forEach(([a,b],k)=>x[k?'lineTo':'moveTo'](cx+a*size,cy+b*size));x.stroke();
x.globalAlpha=lit?1:.75;for(const line of shape)for(const[a,b]of line){x.beginPath();x.arc(cx+a*size,cy+b*size,lit?4.4:2.8,0,7);x.fill()}}}};
