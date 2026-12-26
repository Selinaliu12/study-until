// 虛擬時鐘＋假 DOM，載入真正的 main.js
let mono=0, wall=Date.parse('2026-12-26T20:00:00+08:00'), id=1; const T=new Map(), R=globalThis.setImmediate;
Date.now=()=>wall; performance.now=()=>mono;
globalThis.setTimeout=(f,ms=0)=>{T.set(id,{f,at:mono+ms});return id++};globalThis.setInterval=(f,ms)=>{T.set(id,{f,at:mono+ms,ev:ms});return id++};
globalThis.clearTimeout=globalThis.clearInterval=i=>T.delete(i);
globalThis.scrollTo=()=>{};globalThis.requestAnimationFrame=()=>0;globalThis.cancelAnimationFrame=()=>{};
export const flush=async()=>{for(let i=0;i<5;i++)await new Promise(r=>R(r))};
export async function go(ms){const end=mono+ms;for(;;){let n=null;for(const[i,t]of T)if(t.at<=end&&(!n||t.at<n[1].at))n=[i,t];if(!n)break;wall+=n[1].at-mono;mono=n[1].at;if(n[1].ev)n[1].at+=n[1].ev;else T.delete(n[0]);n[1].f();await flush();}wall+=end-mono;mono=end;await flush();}
export const freeze=ms=>{wall+=ms;};           // 頁面凍結：時鐘走、定時器不走
export const jump=freeze;
const els={};const mk=()=>({style:{},dataset:{},classList:{s:new Set(),add(x){this.s.add(x)},remove(x){this.s.delete(x)}},hidden:false,textContent:'',innerHTML:'',setAttribute(){},focus(){},append(){},showModal(){},close(){},replaceChildren(...n){this.textContent=n.map(x=>x.textContent).join('|')},querySelector:()=>mk(),querySelectorAll:()=>[]});
export const $=s=>els[s]??=mk();
const stops=[mk(),mk(),mk(),mk()];const L={};
globalThis.document={body:{dataset:{}},hidden:false,querySelector:$,querySelectorAll:s=>s.startsWith('.stops')?stops:[],createElement:mk,addEventListener:(k,f)=>L[k]=f};
globalThis.matchMedia=()=>({matches:true});globalThis.location={search:'',hostname:'x.test'};
const m=new Map();Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}});
export const store=m,locks=[];export let lockDelay={p:null};
Object.defineProperty(globalThis,'navigator',{configurable:true,value:{wakeLock:{request:async()=>{if(lockDelay.p)await lockDelay.p;const l={released:false,release(){this.released=true}};locks.push(l);return l}}}});
export const net={yb:()=>[],wiki:()=>[],iss:()=>({latitude:-25,longitude:-58}),fail:false};
globalThis.fetch=async(u,o)=>{if(net.fail)throw Error('off');if(net.hang)await new Promise((_,no)=>o.signal.addEventListener('abort',no));const b=u.includes('youbike')?net.yb():u.includes('wikipedia')?{curtimestamp:new Date(wall+(net.skew??0)).toISOString(),query:{recentchanges:net.wiki()}}:net.iss();return{ok:true,json:async()=>b}};
export const vis=async h=>{document.hidden=h;L.visibilitychange();await flush()};
export const scr=()=>document.body.dataset.screen;export const clock=()=>new Date(wall).toLocaleTimeString('zh-TW',{hour12:false});
export const st=(sno,r)=>({sno,sna:'YouBike2.0_站'+sno,sarea:'文山區',act:'1',available_rent_bikes:r,available_return_bikes:5});
export const iso=ms=>new Date(wall+ms).toISOString();
export async function openPick(){store.set('until-seen','1');await import('../../js/main.js');await flush();$('#begin').onclick();await flush();}
export async function start(l){await openPick();stops[l].onclick();await flush();$('#go').onclick();await flush();}
export const rep=(...x)=>console.log(process.argv[2],clock(),scr(),'|',$('#ticket .t-why').textContent,$('#ticket .t-spent').textContent,...x);
