window.WarehouseEngine=class{
constructor(c,api){
this.c=c;this.a=api;this.m=c.map.map(r=>r.split(""));this.h=c.h;this.w=c.w;
this.moves=0;this.mistakes=0;this.history=[];this.start=Date.now();this.finished=false;this._keyHandler=null;this.draw();this.bindKeyboard();this.bindTouch()
}
pos(ch){for(let y=0;y<this.h;y++)for(let x=0;x<this.w;x++)if(this.m[y][x]===ch)return[x,y];return[-1,-1]}
draw(){
const e=document.querySelector("#gameArea");if(!e)return;
e.innerHTML=`<div class="grid" id="wg" style="grid-template-columns:repeat(${this.w},1fr)"></div>
<div class="controls" aria-label="Warehouse movement controls">
<button type="button" class="up" data-move="0,-1" aria-label="Move up">▲</button>
<button type="button" class="left" data-move="-1,0" aria-label="Move left">◀</button>
<button type="button" class="down" data-move="0,1" aria-label="Move down">▼</button>
<button type="button" class="right" data-move="1,0" aria-label="Move right">▶</button>
</div>
<div class="warehouse-tools">
<button type="button" class="secondary" data-undo aria-label="Undo last move">↶ UNDO</button>
<span class="tool-note">Undo restores the board; movement already made remains part of the official attempt.</span>
</div>;`;
let g=document.querySelector("#wg");
for(let y=0;y<this.h;y++)for(let x=0;x<this.w;x++){
let c=this.m[y][x],d=document.createElement("div");
d.className="cell "+(c==="#"?"wall ":"")+(c==="T"?"target ":"")+(c==="C"?"crate ":"")+(c==="P"?"player ":"");
if(c==="P")d.innerHTML='<span class="dot"></span>';g.appendChild(d)
}
const stat=document.querySelector("#moveStat");if(stat)stat.textContent="MOVES "+this.moves;
document.querySelectorAll("[data-move]").forEach(b=>b.onclick=()=>{let q=b.dataset.move.split(",").map(Number);this.move(q[0],q[1])});
const undo=document.querySelector("[data-undo]"); if(undo) undo.onclick=()=>this.undo();
}
bindKeyboard(){
if(this._keyHandler)window.removeEventListener("keydown",this._keyHandler);
this._keyHandler=(e)=>{
if(this.finished)return;
const k=e.key.toLowerCase();
const map={arrowup:[0,-1],w:[0,-1],arrowleft:[-1,0],a:[-1,0],arrowdown:[0,1],s:[0,1],arrowright:[1,0],d:[1,0]};
if(k==="z"){e.preventDefault();this.undo();return;} if(map[k]){e.preventDefault();this.move(map[k][0],map[k][1])}
};
window.addEventListener("keydown",this._keyHandler,{passive:false})
}
bindTouch(){
let sx=0,sy=0;
const area=document.querySelector("#gameArea");if(!area)return;
area.addEventListener("touchstart",e=>{const t=e.changedTouches[0];sx=t.clientX;sy=t.clientY},{passive:true});
area.addEventListener("touchend",e=>{
const t=e.changedTouches[0],dx=t.clientX-sx,dy=t.clientY-sy;
if(Math.max(Math.abs(dx),Math.abs(dy))<24)return;
if(Math.abs(dx)>Math.abs(dy))this.move(dx>0?1:-1,0);else this.move(0,dy>0?1:-1)
},{passive:true})
}
move(dx,dy){
if(this.finished)return;
const p=this.pos("P");if(p[0]<0)return;
let[pX,pY]=p,nx=pX+dx,ny=pY+dy,n=this.m[ny]?.[nx];
const before=this.m.map(row=>row.slice());
if(n==="#"||n===undefined){this.mistakes++;return;}
if(n==="C"){
let bx=nx+dx,by=ny+dy,dest=this.m[by]?.[bx];
if(dest==="."||dest==="T"){this.m[by][bx]="C";this.m[ny][nx]="P";this.m[pY][pX]="."}else{this.mistakes++;return}
}else{this.m[ny][nx]="P";this.m[pY][pX]="."}
this.moves++;this.history.push(before);this.draw();this.checkComplete()
}
undo(){
 if(this.finished||!this.history.length)return;
 this.m=this.history.pop();
 this.draw();
}
checkComplete(){
let ok=true;
for(let y=0;y<this.h;y++)for(let x=0;x<this.w;x++)if(this.c.map[y][x]==="T"&&this.m[y][x]!=="C")ok=false;
if(ok&&!this.finished){this.finished=true;this.a.complete({moves:this.moves,par:this.c.par,time:(Date.now()-this.start)/1000,mistakes:this.mistakes})}
}
};