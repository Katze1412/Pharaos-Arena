import createCore,{OcgDuelMode as M,OcgProcessResult as R,OcgLocation as L,OcgPosition as P} from "ocgcore-wasm";
import defaults from "./decks.json";
import {setup,img} from "./setup.js";
const S={};
import wasm from "../node_modules/ocgcore-wasm/lib/ocgcore.sync.wasm";
const $=id=>document.getElementById(id),el=(c,t="")=>{const e=document.createElement("div");e.className=c;e.textContent=t;return e};
const C={};
const data=c=>{const x=C[c];return{code:c,alias:x.al,setcodes:x.sc,type:x.ty,level:x.lv,attribute:x.at,race:BigInt(x.r),attack:x.a,defense:x.d,lscale:x.ls,rscale:x.rs,link_marker:x.lm}};
let core,d,idle=null,place=null,battle=null,last=null,note="",held=false,timer;
function card(q,hide,l){const c=el("card");if(hide||!q.code){c.classList.add("back");return c}const x=C[q.code];c.classList.add(x.ty&2?"s":x.ty&4?"t":x.ty&0x4000000?"li":x.ty&0x800000?"xy":x.ty&0x2000?"sy":x.ty&0x40?"fu":x.ty&0x80?"ri":x.ty&0x10?"no":"ef");if(x.ty&0x1000000)c.classList.add("pe");if(l===4&&q.position&12)c.classList.add("def");
const set=(l===4||l===8)&&q.position&10;if(set)c.classList.add("set");
const mats=q.overlay_cards||[],cnt=Object.keys(q.counters||{}).reduce((a,b)=>a+Number(b),0);
if(set)c.append(el("tag","Gesetzt"));if(mats.length){c.append(el("badge","X"+mats.length));c.dataset.matc=mats.join(",");c.dataset.mats=mats.map(m=>C[m]?.n??"Karte").join(", ")}if(cnt){c.append(el("badge cnt","●"+cnt));c.dataset.cnt=cnt}c.append(el("",x.n));if(x.ty&1){const b=document.createElement("b");b.textContent=(v=>x.ty&0x4000000?v(q.attack??x.a)+" L":v(q.attack??x.a)+"/"+v(q.defense??x.d))(n=>n<0?"?":n);c.append(b)}c.dataset.code=q.code;img(c,q.code);return c}
const zones={};
function build(){const rows=[["o:Deck","o8.4","o8.3","o8.2","o8.1","o8.0","o:Extra"],["o:GY","o4.4","o4.3","o4.2","o4.1","o4.0","o8.5"],["o:Verb","","o4.6","","o4.5","","m:Verb"],["m8.5","m4.0","m4.1","m4.2","m4.3","m4.4","m:GY"],["m:Extra","m8.0","m8.1","m8.2","m8.3","m8.4","m:Deck"]];
for(const r of rows){const row=el("row");for(const id of r){const z=el(id?"zone":"gap",id.includes(":")?id.slice(2):"");if(id){z.dataset.id=id;zones[id]=z}row.append(z)}$("field").append(row)}}
const loc=(p,l)=>core.duelQueryLocation(d,{flags:0x30303,controller:p,location:l});
const Z=(p,l,s)=>l===4&&s>4?zones["o4."+(p?(s===5?5:6):(s===5?6:5))]:zones[(p?"o":"m")+l+"."+s];
const PILES=[[16,"GY"],[64,"Extra"],[32,"Verb."]];
function oppHand(){$("opp").replaceChildren(...loc(1-act,2).map(q=>{const z=el("zone");z.append(card(q,!ctl));return z}))}
function render(){drawField();pop()}
function drawField(){const f=core.duelQueryField(d);
for(const id in zones)if(id.includes("."))zones[id].replaceChildren();
for(const p of [0,1]){const k=p?"o":"m";for(const l of [4,8])loc(p,l).forEach((q,i)=>{if(q?.code)Z(p,l,i)?.append(card(q,p&&!ctl&&q.position&10,l))});
const pl=f.players[p];stack(zones[k+":Deck"],"Deck",pl.deck_size);{const z=zones[k+":GY"],top=loc(p,16).filter(q=>q?.code).at(-1);z.textContent="GY "+pl.grave_size;if(top){const c=card(top,false,16);c.append(el("tag gy","GY "+pl.grave_size));z.replaceChildren(c)}}{const z=zones[k+":Verb"],top=loc(p,32).filter(q=>q?.code).at(-1);z.textContent="Verb. "+pl.banish_size;if(top){const down=!!(top.position&10),c=card(top,down,32);c.append(el("tag gy","Verb. "+pl.banish_size+(down?" verdeckt":"")));z.replaceChildren(c)}}stack(zones[k+":Extra"],"Extra",pl.extra_size);{const up=loc(p,64).filter(q=>q?.code&&q.position&5);if(up.length){const c=card(up.at(-1),false,64);c.append(el("tag gy","Extra "+pl.extra_size+" · "+up.length+" offen"));zones[k+":Extra"].replaceChildren(c)}};$(k+"lp").textContent=Math.max(0,pl.lp|0)}
$("hand").replaceChildren(...loc(act,2).map((q,i)=>{const z=el("zone");const c=card(q);c.dataset.i=i;z.append(c);return z}));
oppHand()}
const reply=r=>{HIST.push(r);core.duelSetResponse(d,r)};
const send=r=>{reply(r);run()};
const btn=(t,f)=>{const e=document.createElement("button");e.textContent=t;e.onclick=ev=>{ev.stopPropagation();if(held){held=false;return}f()};return e};
let hint=0;
const HINTS={500:"als Tribut",501:"zum Abwerfen",502:"zum Zerstören",503:"zum Verbannen",504:"für den Friedhof",505:"zum Zurückgeben auf die Hand",506:"für deine Hand",507:"zum Zurücklegen ins Deck",508:"zum Beschwören",509:"zum Spezialbeschwören",510:"zum Setzen",511:"als Fusionsmaterial",512:"als Synchromaterial",513:"als Xyz-Material",533:"als Linkmaterial",549:"als Angriffsziel",551:"als Ziel"};
const SRC={1:"Deck",2:"Hand",4:"Feld",8:"Feld",16:"GY",32:"Verb.",64:"Extra"};
function detail(code,effect){const x=C[code],b=$("detail");if(!x)return;const y=x.ty;const pic=el("pic");img(pic,code);b.replaceChildren(el("dn",x.n),pic);if(y&1)b.append(el("ds",(y&0x4000000?"Link "+x.a:(y&0x800000?"Rang ":"Stufe ")+x.lv+"   ATK "+(x.a<0?"?":x.a)+"   DEF "+(x.d<0?"?":x.d))));if(effect)b.append(el("de","Effekt: "+effect));b.append(el("dt",x.x));b.hidden=false;b.scrollTop=0}
function tiles(title,codes){const b=$("detail"),w=el("tiles");for(const c of codes){const t=el("card thumb tile",C[c]?.n??"Karte");t.dataset.code=c;img(t,c);w.append(t)}b.replaceChildren(el("dn",title),codes.length?w:el("dt","Nichts Sichtbares"));b.hidden=false;b.scrollTop=0}
const T=(b,code,l)=>{if(!C[code])return b;b.addEventListener("click",()=>detail(code));if(SRC[l])b.append(el("src",SRC[l]));const p=el("card thumb");p.dataset.code=code;p.textContent=C[code].n;img(p,code);b.prepend(p);b.classList.add("cardbtn");return b};
const ask=(t,list)=>{$("info").textContent=t;const cards=list.filter(n=>n.classList?.contains("cardbtn"));$("menu").classList.toggle("cards",!!cards.length);if(cards.length){const src=new Set(cards.map(n=>n.querySelector(".src")?.textContent)),from=src.size===1?{Deck:"aus dem Deck",GY:"aus dem Friedhof",Extra:"aus dem Extra Deck","Verb.":"aus der Verbannung",Hand:"aus der Hand",Feld:"auf dem Feld"}[[...src][0]]||"":"";list=[el("q",HINTS[hint]?(act?"Gegner: ":"")+"Wähle Karte(n) "+from+" "+HINTS[hint]+".":t),...list]}$("menu").replaceChildren(...list)};
const clear=()=>{$("menu").replaceChildren();document.querySelectorAll(".pick,.sel").forEach(n=>{n.classList.remove("pick","sel");n.onclick=null})};
const HIST=[];let cp=null,mk=null,root=true,quiet=false;
const answer=r=>{if(idle||battle||(last&&last.type===16&&r.index!==null))cp={n:HIST.length,log:LOG.length,turn,lastBy};clear();idle=battle=place=null;hint=0;$("undo").hidden=true;send(r)};
function undo(){if(!cp)return;const c=cp;cp=null;clear();idle=battle=place=null;$("undo").hidden=true;const keep=HIST.slice(0,c.n);HIST.length=0;core.destroyDuel(d);d=mk();core.startDuel(d);
for(const r of keep){for(let n=0;n<3000&&core.duelProcess(d)===R.CONTINUE;n++)core.duelGetMessage(d);core.duelGetMessage(d);reply(r)}
LOG.length=c.log;turn=c.turn;lastBy=c.lastBy;note="";quiet=true;run();quiet=false}
const name=c=>C[c.code]?.n??"Karte";
const str=(v,code)=>{const n=BigInt(v),c=Number(n>>20n);return C[c]?.s[Number(n&0xfffffn)]||(C[code]?.n??"Effekt")};
const at=c=>c.location===2&&c.controller===act?document.querySelector('#hand .card[data-i="'+c.sequence+'"]'):c.location===4||c.location===8?Z(c.controller,c.location,c.sequence)?.querySelector(".card"):null;
const label=c=>name(c)+(c.location===16?" (Friedhof)":c.location===1?" (Deck)":c.location===64?" (Extra)":c.location===32?" (Verbannt)":"")+(c.controller?" (Gegner)":"");
function choose(title,cards,ok_,done,cancel,m_max){const sel=new Set(),list=[];const ok=btn("Bestätigen",()=>done([...sel]));ok.classList.add("okbtn");ok.disabled=!ok_([]);
cards.forEach((c,i)=>{const t=at(c),e=t||T(btn(label(c),()=>{}),c.code,c.location);e.classList.add("pick");e.onclick=ev=>{ev.stopPropagation();if(held){held=false;return}if(m_max===1&&!sel.has(i)){sel.clear();document.querySelectorAll(".pick.sel").forEach(n=>n.classList.remove("sel"))}sel.has(i)?sel.delete(i):sel.add(i);e.classList.toggle("sel");ok.disabled=!ok_([...sel])};if(!t)list.push(e)});
if(cancel)list.push(btn("Abbrechen",cancel));ask(title,[...list,ok])}
function actions(){const m=idle||battle;if(!m)return[];const out=[];const add=(arr,t,r)=>(arr||[]).forEach((c,i)=>out.push({c,t,r:r(i)}));
if(idle){for(const [k,a,t] of [["summons",0,"Beschwören"],["special_summons",1,"Spezialbeschwören"],["pos_changes",2,"Position ändern"],["monster_sets",3,"Verdeckt setzen"],["spell_sets",4,"Setzen"],["activates",5,"Aktivieren"]])add(m[k],t,i=>({type:1,action:a,index:i}))}
else{add(m.attacks,"Angreifen",i=>({type:0,action:1,index:i}));add(m.chains,"Aktivieren",i=>({type:0,action:0,index:i}))}return out}
function menu(l,seq,p){const a=actions().filter(x=>x.c.location===l&&x.c.sequence===seq&&x.c.controller===p);$("menu").replaceChildren(...a.map(x=>btn(x.t,()=>answer(x.r))));if(!a.length)$("menu").textContent="Mit dieser Karte geht gerade nichts"}
function mark(){for(const x of actions()){const e=at(x.c);if(e&&x.c.controller===act)e.classList.add("pick")}
for(const [l,n] of PILES)zones[(act?"o:":"m:")+(l===64?"Extra":l===32?"Verb":"GY")].classList.toggle("pick",actions().some(x=>x.c.location===l))}
function pile(p,ls){const out=[];for(const [l,n] of PILES)if(ls.includes(l))loc(p,l).forEach((q,i)=>{if(!q?.code||(p!==act&&l===64&&!(q.position&5)))return;if(l===32&&p!==act&&q.position&10){out.push(btn("Verdeckte Karte (Verbannung)",()=>{}));return}out.push(T(btn(C[q.code].n+" ("+n+")",()=>{const a=p!==act?[]:actions().filter(x=>x.c.controller===p&&x.c.location===l&&x.c.sequence===i);ask(C[q.code].n,[...a.map(x=>btn(x.t,()=>answer(x.r))),btn("Kartentext",()=>show(q.code))])}),q.code,l))});ask(out.length?"Karten ansehen":"Leer",[...out,btn("Schließen",()=>$("menu").replaceChildren())])}
function show(code,ds={}){const x=C[code],k=el("info");k.textContent=x.n+"\n"+(x.ty&1?"ATK "+x.a+(x.lm?"":" / DEF "+x.d+" / Stufe "+x.lv):"")+(ds.mats?"\n\nXyz-Material: "+ds.mats:"")+(ds.cnt?"\n\nZählmarken: "+ds.cnt:"")+"\n\n"+x.x;const pic=el("pic");img(pic,code);k.prepend(pic);$("zoom").firstChild.replaceChildren(k);$("zoom").style.display="flex"}
let turn=0;
function phase(p){const i=p===1?0:p===2?1:p===4?2:p<256?3:p===256?4:5;$("phases").replaceChildren(el("who",turn?"Gegner":"Du"),...["DP","SP","M1","BP","M2","EP"].map((n,j)=>el(j===i?"on":"",n)))}
let ctl=false,act=0,wait=false;
const LOG=[],chain=[];
const who=p=>p?"Gegner":"Du",LN={1:"Deck",2:"Hand",4:"Monsterzone",8:"Z/F-Zone",16:"Friedhof",32:"Verbannung",64:"Extra Deck",128:"Xyz-Material"};
const nm=(code,p,pos,l)=>p===1&&!ctl&&(l===1||l===2||(pos&10&&l!==16))?"verdeckte Karte":C[code]?.n??"Karte";
const cardAt=c=>{if(!c)return"";const q=loc(c.controller,c.location)[c.sequence];return nm(q?.code,c.controller,c.position,c.location)};
const why=r=>{const a=[];if(r&1)a.push(r&32?"durch Kampf zerstört":r&64?"durch Effekt zerstört":"zerstört");if(r&2)a.push("als Tribut");if(r&8)a.push("als Material");if(r&128)a.push("als Kosten");if(r&16384)a.push("abgeworfen");return a.length?" ("+a.join(", ")+")":""};
function logm(m){const t=m.type;if([31,61,63,71,72,73,90,100,102].includes(t)||(t===50&&m.reason&(1|2|8|64|128|16384)))cp=null;
let s="";
if(t===40)s="--- Zug: "+who(m.player)+" ---";
else if(t===41){const p=m.phase,n=p===1?"Draw Phase":p===2?"Standby Phase":p===4?"Main Phase 1":p<256?"Battle Phase":p===256?"Main Phase 2":"End Phase";s="· "+n;if(LOG.at(-1)===s)return}
else if(t===50){const a=m.from,b=m.to,hid=b.controller===1&&!ctl&&(b.location===1||b.location===2||(b.location&12&&b.position&10));s=who(b.controller)+": "+(hid?"verdeckte Karte":C[m.card]?.n??"Karte")+", "+(LN[a.location]||"neu")+" → "+(LN[b.location]||"weg")+(b.location===16||b.location===32?why(m.reason):"")}
else if(t===2){if(m.hint_type===3)hint=Number(m.hint);return}if(t===70){chain[m.chain_size]=C[m.code]?.n??"Karte";s=who(m.controller)+" aktiviert "+chain[m.chain_size]+" (Kette "+m.chain_size+")"}
else if(t===75||t===76)s=(chain[m.chain_size]||"Effekt")+" wird annulliert";
else if(t===83)s="Ziel: "+m.cards.map(cardAt).join(", ");
else if(t===110)s="Angriff: "+cardAt(m.card)+" → "+(m.target?.location?cardAt(m.target):"direkt");
else if(t===91||t===92||t===100)s=who(m.player)+": "+(t===92?"+":"-")+m.amount+" LP"+(t===100?" (Kosten)":"");
else if(t===90)s=who(m.player)+" zieht "+m.drawn.length;
if(s){LOG.push(s);if(LOG.length>200)LOG.shift()}}
function openLog(){const b=$("log");b.replaceChildren(btn("Schließen",()=>b.style.display="none"),btn("Neues Duell",()=>location.reload()),...[...LOG].reverse().map(s=>el("",s)));b.style.display="block";b.scrollTop=0}
let chainMode=localStorage.getItem("chain")||"Auto",lastBy=null,seenCards=new Set();
const anim=(e,k,ms)=>e&&e.animate?e.animate(k,{duration:ms}):null;
function temp(e,k,ms){document.body.append(e);const a=e.animate?e.animate(k,{duration:ms,fill:"forwards"}):null;if(a)a.onfinish=()=>e.remove();else e.remove()}
let qAt=0;const flights={};const draws={};
function banner(text,cls="",code,ms=850){const now=Date.now();qAt=Math.min(Math.max(now,qAt),now+2400);const wait=qAt-now;qAt+=ms*.6;setTimeout(()=>{const e=el("fx act "+cls);if(code){const pic=el("pic");img(pic,code);e.append(pic)}e.append(el("",text));const mid="translate(-50%,-50%) ";temp(e,[{opacity:0,transform:mid+"scale(.5)"},{opacity:1,transform:mid+"scale(1)",offset:.2},{opacity:1,transform:mid+"scale(1)",offset:.8},{opacity:0,transform:mid+"scale(1.1)"}],ms)},wait)}
function extra(m){const t=m.type;
if(t===40)banner(m.player?"Zug des Gegners":"Dein Zug","turn");
else if(t===41){const n={2:"Standby Phase",8:"Battle Phase",256:"Main Phase 2",512:"End Phase"}[m.phase];if(n)banner(n,"phase",0,600)}
else if(t===62){const y=C[m.code]?.ty||0,k=y&0x4000000?["Link","li"]:y&0x800000?["Xyz","xy"]:y&0x2000?["Synchro","sy"]:y&0x40?["Fusions","fu"]:y&0x80?["Ritual","ri"]:["Spezial",""];banner(k[0]+"beschwörung: "+(C[m.code]?.n??""),k[1],m.code,1000)}
else if(t===75||t===76)banner("Annulliert!","neg");
else if(t===5)banner(m.player===0?"Sieg!":"Niederlage","turn",0,2000);
else if(t===83)for(const c of m.cards){const e=Z(c.controller,c.location,c.sequence)?.firstChild;if(e){e.classList.add("target");setTimeout(()=>e.classList.remove("target"),1500)}}
else if(t===90)draws[m.player]=(draws[m.player]||0)+m.drawn.length;
else if(t===53||t===64){if(t===64||(m.prev_position&10&&m.position&5))setTimeout(()=>anim(Z(m.controller,m.location,m.sequence)?.firstChild,[{transform:"rotateY(90deg)"},{transform:"rotateY(0)"}],450),30)}
else if(t===50){const a=m.from,b=m.to;
if(b.location===2&&[1,16,32].includes(a.location))banner("Auf die Hand: "+(C[m.card]?.n??""),"add",m.card,1000);
if((b.location===4||b.location===8)&&a.location!==4&&a.location!==8){const k=(b.controller?"o":"m");const s=a.location===2?$(b.controller===act?"hand":"opp"):zones[k+":"+(a.location===16?"GY":a.location===64?"Extra":a.location===32?"Verb":"Deck")];const z=Z(b.controller,b.location,b.sequence);if(s&&z)flights[z.dataset.id]=s.getBoundingClientRect()}}}
function effects(m){if(quiet)return;extra(m);const t=m.type;
if(t===41)lastBy=null;else if(t===70||t===60||t===62||t===64||t===54)lastBy=m.controller;else if(t===110)lastBy=m.card.controller;
if(t===70){const e=el("fx act"),pic=el("pic");img(pic,m.code);e.append(pic,el("",C[m.code]?.n??"Karte"));const mid="translate(-50%,-50%) ";temp(e,[{opacity:0,transform:mid+"scale(.5)"},{opacity:1,transform:mid+"scale(1)",offset:.25},{opacity:1,transform:mid+"scale(1)",offset:.8},{opacity:0,transform:mid+"scale(1.1)"}],900)}
else if(t===91||t===92||t===100){const l=$(m.player?"olp":"mlp"),r=l.getBoundingClientRect(),e=el("fx dmg"+(t===92?" heal":""),(t===92?"+":"-")+m.amount);e.style.left=r.left+r.width/2+"px";e.style.top=r.top+"px";temp(e,[{opacity:1,transform:"translate(-50%,0)"},{opacity:0,transform:"translate(-50%,-60px)"}],1100);anim(l,[{transform:"scale(1.6)"},{transform:"scale(1)"}],600)}
else if(t===110){const a=Z(m.card.controller,m.card.location,m.card.sequence)?.firstChild,to=m.target?.location?Z(m.target.controller,m.target.location,m.target.sequence):$(m.card.controller?"mlp":"olp");if(!a||!to)return;const r=a.getBoundingClientRect(),s=to.getBoundingClientRect();anim(a,[{transform:"none",zIndex:5},{transform:"translate("+(s.left-r.left)+"px,"+(s.top-r.top)+"px) scale(1.15)",zIndex:5},{transform:"none",zIndex:5}],600)}
else if(t===50&&(m.from.location===4||m.from.location===8)&&(m.to.location===16||m.to.location===32)){const a=Z(m.from.controller,m.from.location,m.from.sequence)?.firstChild;if(!a)return;const r=a.getBoundingClientRect(),c=a.cloneNode(true);c.classList.remove("pick","sel");c.classList.add("ghost");delete c.dataset.code;Object.assign(c.style,{left:r.left+"px",top:r.top+"px",width:r.width+"px",height:r.height+"px"});temp(c,[{opacity:1,filter:"brightness(2)"},{opacity:0,transform:"scale(.3) rotate(15deg)"}],700)}}
const hidden=[{},{}];
function deal(){for(const p of [0,1]){const cards=[...$(p===act?"hand":"opp").querySelectorAll(".card")],n=draws[p];delete draws[p];
if(n&&!quiet){const from=zones[(p?"o":"m")+":Deck"].getBoundingClientRect();cards.slice(-n).forEach((card_,i)=>{const r=card_.getBoundingClientRect(),wait=i*180;hidden[p][cards.length-Math.min(n,cards.length)+i]=Date.now()+wait+380;
if(card_.animate)setTimeout(()=>{const c=el("card back ghost");Object.assign(c.style,{left:from.left+"px",top:from.top+"px",width:from.width+"px",height:from.height+"px"});temp(c,[{transform:"none"},{transform:"translate("+(r.left+r.width/2-from.left-from.width/2)+"px,"+(r.top+r.height/2-from.top-from.height/2)+"px)"}],380)},wait)})}
for(const k in hidden[p]){const left=hidden[p][k]-Date.now();if(left<=0||quiet)delete hidden[p][k];else anim(cards[k],[{opacity:0},{opacity:0}],left)}}}
function pop(){deal();const now=new Set();for(const id in zones){if(!id.includes("."))continue;const c=zones[id].firstChild;if(!c)continue;const k=id+":"+(c.dataset.code||"x")+c.classList.contains("set");now.add(k);const s=flights[id];delete flights[id];if(quiet)continue;if(s){const r=c.getBoundingClientRect();anim(c,[{translate:(s.left+s.width/2-r.left-r.width/2)+"px "+(s.top-r.top)+"px",scale:"1.3",zIndex:5},{translate:"0 0",scale:"1",zIndex:5}],450)}else if(!seenCards.has(k))anim(c,[{opacity:0,scale:"1.8",filter:"brightness(2.5)"},{opacity:1,scale:"1",filter:"brightness(1)"}],420)}seenCards=now}
function stack(z,name,n){z.textContent=name+" 0";if(!n)return;const c=el("card back");c.append(el("tag",name+" "+n));z.replaceChildren(c)}
function handle(m){logm(m);effects(m);const me=m.player===0||ctl,t=m.type;if(me&&(t>=10&&t<=26||t>=140&&t<=143))act=m.player;
if(t===5){render();idle=battle=null;ask(m.player===0?"Du gewinnst!":"Du verlierst",[btn("Neues Duell",()=>location.reload())]);return 1}
if(t===1){if(last){$("info").textContent="Ungültig, bitte neu wählen";return handle(last)}return}
if(t===40){turn=m.player;return}if(t===41){phase(m.phase);if(turn&&!ctl)wait=true;return}if(t===70){note=name(m)+" aktiviert";return}
if(t<10||t>26&&t!==142&&t!==143&&t!==140&&t!==141)return;
last=m;const say=x=>{render();document.body.classList.toggle("foe",act===1);$("info").textContent=(act?"DU SPIELST DEN GEGNER. ":"")+(note?note+". ":"")+x;note=""};
if(t===11){if(!me){reply(m.summons.length?{type:1,action:0,index:0}:{type:1,action:7});return}idle=m;say("Du bist dran");$("bp").textContent="Battle";$("bp").disabled=!m.to_bp;mark();return 1}
if(t===10){battle=m;say("Battle Phase");$("bp").textContent="Main 2";$("bp").disabled=!m.to_m2;mark();return 1}
if(t===18||t===24){const free=[];for(const side of [0,1])for(const [l,off,len] of [[4,0,7],[8,8,6]])for(let s=0;s<len;s++)if(!(m.field_mask>>>(side*16+off+s)&1))free.push({player:side?1-m.player:m.player,location:l,sequence:s});
const type=t===18?10:9;if(!me){reply({type,places:free.slice(0,m.count||1)});return}say("Zone antippen");const got=[];for(const x of free){const z=Z(x.player,x.location,x.sequence);if(!z)continue;z.classList.add("pick");z.onclick=ev=>{ev.stopPropagation();z.classList.add("sel");got.push(x);if(got.length>=(m.count||1))answer({type,places:got})}}return 1}
if(t>=140&&t<=143){const bits=(v,names)=>{const a=[];for(let i=0;i<names.length;i++){const b=1n<<BigInt(i);if(BigInt(v)&b)a.push([b,names[i]])}return a};
let opts,title;
if(t===143){title="Zahl ansagen";opts=m.options.map((o,i)=>[String(o),{type:19,value:i}])}
else if(t===141){title="Attribut ansagen";opts=bits(m.available,["ERDE","WASSER","FEUER","WIND","LICHT","FINSTERNIS","GÖTTLICH"]).map(([b,n])=>[n,{type:17,attributes:[Number(b)]}])}
else if(t===140){title="Typ ansagen";opts=bits(m.available,["Krieger","Hexer","Fee","Unterweltler","Zombie","Maschine","Aqua","Pyro","Fels","Geflügeltes Ungeheuer","Pflanze","Insekt","Donner","Drache","Ungeheuer","Ungeheuer-Krieger","Dinosaurier","Fisch","Seeschlange","Reptil","Psi","Göttliches Ungeheuer","Schöpfergott","Wyrm","Cyberse","Illusion"]).map(([b,n])=>[n,{type:16,races:[b]}])}
else{title="Karte ansagen";opts=Object.entries(C).filter(([c,x])=>[window.D.deck,window.D.opp].some(k=>k.main.includes(+c)||k.extra.includes(+c))).map(([c,x])=>[x.n,{type:18,card:+c}]).sort((a,b)=>a[0].localeCompare(b[0]))}
if(!me){reply(opts[0][1]);return}say(title);ask($("info").textContent,opts.map(([n,r])=>{const b=btn(n,()=>answer(r));return r.card?T(b,r.card):b}));return 1}
if(t===22){const got=m.cards.map(()=>0),total=m.cards.reduce((a,c)=>a+c.count,0);
if(!me||m.cards.length===1||total===m.count){let n=m.count;reply({type:13,counters:m.cards.map(c=>{const k=Math.min(n,c.count);n-=k;return k})});return}
say("Zählmarken");const pick=()=>{clear();const sum=got.reduce((a,b)=>a+b,0),list=[];
m.cards.forEach((c,i)=>{const x=at(c),txt=label(c)+": "+got[i]+"/"+c.count,tap=()=>{if(got[i]<c.count&&sum<m.count){got[i]++;pick()}};
list.push(btn(txt,tap));if(x){x.classList.add("pick");x.onclick=ev=>{ev.stopPropagation();if(held){held=false;return}tap()}}});
const ok=btn("Bestätigen",()=>answer({type:13,counters:got}));ok.disabled=sum!==m.count;
ask((act?"DU SPIELST DEN GEGNER. ":"")+"Zählmarken entfernen: "+sum+" von "+m.count,[...list,btn("Zurücksetzen",()=>{got.fill(0);pick()}),ok])};pick();return 1}
if(!me){const r=t===16?{type:8,index:m.forced?0:null}:t===12?{type:2,yes:false}:t===13?{type:3,yes:false}:t===14?{type:4,index:0}:t===19?{type:11,position:m.positions&-m.positions}:t===15||t===20?{type:t===15?5:12,indicies:Array.from({length:m.min},(_,i)=>i)}:t===26?{type:7,index:m.can_finish?null:0}:null;if(r){reply(r);return}}
if(t===16){const skip=!m.forced&&(chainMode==="Aus"||(chainMode==="Auto"&&!m.spe_count&&(lastBy===null||lastBy===m.player)));if(!m.selects.length||skip){reply({type:8,index:null});return}const opts=m.selects.map((c,i)=>({c,i}));const no=btn("Nein",()=>answer({type:8,index:null}));
const choose_=()=>{clear();hint=0;const list=[],seen=new Map();let sel_=null;const ok=btn("Bestätigen",()=>sel_&&answer({type:8,index:sel_.i}));ok.classList.add("okbtn");ok.disabled=true;
for(const o of opts){const fx_=str(o.c.description,o.c.code),b=btn(label(o.c),()=>{sel_=o;ok.disabled=false;list.forEach(n=>n.classList.remove("sel"));b.classList.add("sel");detail(o.c.code,fx_)});list.push(T(b,o.c.code,o.c.location));const e=at(o.c);if(e){if(!seen.has(e))seen.set(e,[]);seen.get(e).push(o)}}
for(const [e,os] of seen){e.classList.add("pick");e.onclick=ev=>{ev.stopPropagation();if(held){held=false;return}if(os.length===1)answer({type:8,index:os[0].i});else list[opts.indexOf(os[0])].click()}}
ask((act?"DU SPIELST DEN GEGNER. ":"")+"Wähle den Effekt, den du aktivieren möchtest.",[...list,ok,...(m.forced?[]:[no])]);const q=$("menu").querySelector(".q");if(q)q.textContent="Wähle den Effekt, den du aktivieren möchtest."};
say("Reagieren?");if(m.forced)choose_();else ask($("info").textContent,[btn("Ja",choose_),no]);return 1}
if(t===12||t===13){const type=t===12?2:3;say((m.code?name(m)+": Effekt nutzen?":str(m.description)));ask($("info").textContent,[btn("Ja",()=>answer({type,yes:true})),btn("Nein",()=>answer({type,yes:false}))]);return 1}
if(t===14){say("Effekt wählen");ask("Effekt wählen",m.options.map((o,i)=>btn(str(o),()=>answer({type:4,index:i}))));return 1}
if(t===19){const ps=[[1,"Angriff"],[2,"Angriff verdeckt"],[4,"Verteidigung"],[8,"Verteidigung verdeckt"]].filter(x=>m.positions&x[0]);if(ps.length===1){reply({type:11,position:ps[0][0]});return}say(name(m)+": Position");ask($("info").textContent,ps.map(([v,n])=>btn(n,()=>answer({type:11,position:v}))));return 1}
if(t===15||t===20){const type=t===15?5:12,tri=t===20;say((tri?"Tribute: ":"Karten wählen: ")+m.min+(m.max>m.min?" bis "+m.max:""));choose($("info").textContent,m.selects,s=>{const n=s.reduce((a,i)=>a+(tri?m.selects[i].release_param||1:1),0);return n>=m.min&&s.length<=m.max},s=>answer({type,indicies:s}),m.can_cancel&&(()=>answer({type,indicies:null})),tri?0:m.max);return 1}
if(t===23){say("Passende Karten wählen");choose("Passende Karten (Wert "+m.amount+")",m.selects,s=>s.length>0,s=>answer({type:14,indicies:s}));return 1}
if(t===26){say("Material wählen");const all=[...m.select_cards,...m.unselect_cards];const list=[];all.forEach((c,i)=>{const chosen=i>=m.select_cards.length,x=at(c),e=x||T(btn((chosen?"✓ ":"")+label(c),()=>{}),c.code,c.location);e.classList.add("pick");if(chosen)e.classList.add("sel");e.onclick=ev=>{ev.stopPropagation();answer({type:7,index:i})};if(!x)list.push(e)});
if(m.can_finish||m.can_cancel)list.push(btn(m.can_finish?"Fertig":"Abbrechen",()=>answer({type:7,index:null})));ask("Material nacheinander antippen",list);return 1}
say("Diese Abfrage kann die App noch nicht (Typ "+t+")");return 1}
function run(){for(let n=0;n<2000;n++){const st=core.duelProcess(d);for(const m of core.duelGetMessage(d))if(handle(m)){$("undo").hidden=!(cp&&m.type!==10&&m.type!==11);return}if(st===R.END)break;if(wait){wait=false;render();act=0;$("info").textContent="Gegner ist am Zug";setTimeout(run,800);return}}render()}
document.addEventListener("click",e=>{if(held){held=false;return}if($("zoom").style.display==="flex"){$("zoom").style.display="none";return}
if(e.target.closest("#detail .tile")){detail(+e.target.closest(".tile").dataset.code);return}if(e.target.closest("#detail")){$("detail").hidden=true;return}if(e.target.id==="undo"){undo();return}if(e.target.id==="chain"){chainMode={Auto:"An",An:"Aus",Aus:"Auto"}[chainMode];localStorage.setItem("chain",chainMode);e.target.textContent="Kette: "+chainMode;return}if(e.target.id==="logbtn"){openLog();return}if(e.target.closest("#log"))return;if(e.target.id==="ctl"){ctl=!ctl;e.target.textContent="Gegner: "+(ctl?"ich":"auto");oppHand();return}if(!idle&&!battle)return;const h=e.target.closest("#hand .card");if(h){menu(2,+h.dataset.i,act);return}
const z=e.target.closest("[data-id]");if(z){const id=z.dataset.id;if(id.endsWith(":GY")){pile(id[0]==="o"?1:0,[16]);return}if(id.endsWith(":Verb")){pile(id[0]==="o"?1:0,[32]);return}if(id.endsWith(":Extra")){pile(id[0]==="o"?1:0,[64]);return}
if(z.querySelector(".card")&&id.includes(".")){const [l,s]=id.slice(1).split(".").map(Number);if(l===4&&id[0]==="o"&&s>4)menu(4,act?s:s===6?5:6,act);else if((id[0]==="o"?1:0)===act)menu(l,s,act)}return}
if(e.target.id==="bp"){if(battle?.to_m2)answer({type:0,action:2});else if(idle?.to_bp)answer({type:1,action:6})}
if(e.target.id==="end"){if(battle?.to_ep)answer({type:0,action:3});else if(idle?.to_ep)answer({type:1,action:7})}});
document.addEventListener("pointerdown",e=>{held=false;const c=e.target.closest(".card[data-code]");if(!c||c.closest("#zoom"))return;timer=setTimeout(()=>{held=true;show(+c.dataset.code,c.dataset)},450)});
for(const t of ["pointerup","pointercancel"])document.addEventListener(t,()=>clearTimeout(timer));
{const m=$("menu");let dy=0,s=null,timer_,block=0;const stop=()=>{clearTimeout(timer_);if(s?.on){block=Date.now()+400;m.style.opacity=""}s=null};
m.addEventListener("touchstart",ev=>{stop();if(ev.target.closest(".card"))return;const y=ev.touches[0].clientY;s={y,dy,top:m.getBoundingClientRect().top,on:false};timer_=setTimeout(()=>{if(s){s.on=true;m.style.opacity=".75";navigator.vibrate?.(20)}},300)},{passive:true});
m.addEventListener("touchmove",ev=>{if(!s)return;const d_=ev.touches[0].clientY-s.y;if(!s.on){if(Math.abs(d_)>10)stop();return}ev.preventDefault();dy=s.dy+Math.max(4-s.top,Math.min(d_,innerHeight-s.top-60));m.style.transform="translateY("+dy+"px)"},{passive:false});
m.addEventListener("touchend",ev=>{if(s?.on)ev.preventDefault();stop()});m.addEventListener("touchcancel",stop);
m.addEventListener("click",ev=>{if(Date.now()<block){ev.stopPropagation();ev.preventDefault()}},true)}
new MutationObserver(()=>{if(!$("menu").querySelector("button")){$("detail").hidden=true;$("menu").classList.remove("cards")}}).observe($("menu"),{childList:true});
{const peek=$("peek"),m=$("menu");const off=()=>{if(document.body.classList.contains("peek")){document.body.classList.remove("peek");$("detail").hidden=true;peek.textContent="Feld ansehen"}};
new MutationObserver(()=>{off();peek.hidden=!m.querySelector("button")}).observe(m,{childList:true});
window.addEventListener("click",ev=>{const t=ev.target;if(t===peek){ev.stopPropagation();if(document.body.classList.contains("peek"))off();else{document.body.classList.add("peek");$("detail").hidden=true;peek.textContent="Zurück zur Auswahl"}return}
if(!document.body.classList.contains("peek")||$("zoom").style.display==="flex")return;ev.stopPropagation();if(held){held=false;return}
const ti=t.closest(".tile");if(ti){detail(+ti.dataset.code);return}if(t.closest("#detail")){$("detail").hidden=true;return}
const z=t.closest("[data-id]"),id=z?.dataset.id||"",pl=/:(GY|Verb|Extra)$/.exec(id);
if(pl){const p=id[0]==="o"?1:0,l={GY:16,Verb:32,Extra:64}[pl[1]],names=loc(p,l).filter(q=>q?.code&&!(l===64&&p!==act&&!(q.position&5))&&!(l===32&&p!==act&&q.position&10)).map(q=>q.code);tiles(pl[1]==="Verb"?"Verbannung":pl[1]==="GY"?"Friedhof":"Extra Deck",names);return}
const c=t.closest(".card[data-code]");if(!c)return;detail(+c.dataset.code);const now=[c.querySelector("b")?.textContent&&"Aktuell: "+c.querySelector("b").textContent,c.dataset.mats&&"Material: "+c.dataset.mats,c.dataset.cnt&&"Zählmarken: "+c.dataset.cnt].filter(Boolean).join("\n");if(now)$("detail").querySelector(".pic").after(el("de",now));if(c.dataset.matc){const w=el("tiles");for(const k of c.dataset.matc.split(",")){const t_=el("card thumb tile",C[k]?.n??"Karte");t_.dataset.code=k;img(t_,+k);w.append(t_)}$("detail").append(el("ds","Xyz-Material:"),w)}},true)}
document.addEventListener("contextmenu",e=>e.preventDefault());
(async()=>{try{build();core=await createCore({sync:true,wasmBinary:Uint8Array.from(atob(wasm),c=>c.charCodeAt(0))});
$("chain").textContent="Kette: "+chainMode;await setup({defaults,C,S,btn,el});const D=window.D;
const team={startingLP:8000,startingDrawCount:5,drawCountPerTurn:1},r=()=>BigInt(Math.floor(Math.random()*1e15)+1);
const seed=[r(),r(),r(),r()],order=[0,1].map(p=>[...(p?D.opp:D.deck).main].sort(()=>Math.random()-.5));
mk=()=>{const d=core.createDuel({flags:M.MODE_MR5,seed,team1:team,team2:team,cardReader:c=>C[c]?data(c):null,scriptReader:n=>S[n]??"",errorHandler:(t,m)=>console.log(m)});
for(const n of ["constant.lua", "archetype_setcode_constants.lua", "card_counter_constants.lua", "utility.lua"])core.loadScript(d,n,S[n]);
for(const p of [0,1]){const dk=p?D.opp:D.deck;for(const code of order[p])core.duelNewCard(d,{team:p,duelist:0,code,controller:p,location:L.DECK,sequence:0,position:8});
for(const code of dk.extra)core.duelNewCard(d,{team:p,duelist:0,code,controller:p,location:64,sequence:0,position:8})}
return d};d=mk();core.startDuel(d);run()}catch(e){$("info").textContent="Fehler: "+e.message}})();
