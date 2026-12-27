const DB=new Promise((res,rej)=>{const r=indexedDB.open("duell",1);r.onupgradeneeded=()=>{r.result.createObjectStore("kv");r.result.createObjectStore("img")};r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
const op=async(s,mode,f)=>{const db=await DB;return new Promise((res,rej)=>{const t=db.transaction(s,mode),q=f(t.objectStore(s));t.oncomplete=()=>res(q.result);t.onerror=t.onabort=()=>rej(t.error)})};
const get=(s,k)=>op(s,"readonly",o=>o.get(k)),put=(s,k,v)=>op(s,"readwrite",o=>o.put(v,k));
const urls={};
export function img(e,code){const set=u=>{e.style.backgroundImage="url("+u+")";e.classList.add("art")};if(urls[code])return set(urls[code]);get("img",code).then(b=>{if(b)set(urls[code]=URL.createObjectURL(b))}).catch(()=>{})}
async function loadData(say){const r=await fetch("data.bin",{cache:"no-cache"});if(!r.ok)throw Error("Datenpaket fehlt ("+r.status+")");
const rd=r.body.getReader(),parts=[];let n=0;for(;;){const{done,value}=await rd.read();if(done)break;parts.push(value);n+=value.length;say("Kartendaten: "+(n/1e6).toFixed(1)+" MB")}
let blob=new Blob(parts);const head=new Uint8Array(await blob.slice(0,2).arrayBuffer());if(head[0]===31&&head[1]===139)blob=await new Response(blob.stream().pipeThrough(new DecompressionStream("gzip"))).blob();
const d=JSON.parse(await blob.text());await put("kv","data",d);return d}
let stop=false;
async function loadImages(codes,say){const have=new Set(await op("img","readonly",o=>o.getAllKeys()));const todo=codes.filter(c=>!have.has(c));let done=0,fail=0,row=0;stop=false;
for(const c of todo){if(stop)break;const wait=new Promise(r=>setTimeout(r,80));
try{const r=await fetch("https://images.ygoprodeck.com/images/cards_small/"+c+".jpg");if(r.ok)await put("img",c,await r.blob());else fail++;row=0}catch(e){fail++;if(++row>20){say("Bilder lassen sich nicht laden (Verbindung oder Browser-Sperre): "+e.message);return}}
await wait;say("Bilder: "+(++done)+" / "+todo.length+(fail?", "+fail+" fehlen":""))}
say((stop?"Angehalten. ":"Fertig. ")+done+" geprüft, "+fail+" ohne Bild")}
export async function setup({defaults,C,S,btn,el}){const b=document.getElementById("setup");b.style.display="flex";
const status=el("row2"),say=t=>status.textContent=t,show=(...n)=>b.replaceChildren(...n,status);
let data=await get("kv","data");
while(!data){await new Promise(res=>show(el("h","Alles herunterladen?"),el("row2","Kartendaten ca. 11 MB, danach Bilder (mehrere hundert MB). WLAN empfohlen."),btn("Herunterladen",res)));
try{data=await loadData(say);navigator.storage?.persist?.()}catch(e){say("Fehler: "+e.message)}}
Object.assign(C,data.C);Object.assign(S,data.S);
let decks=await get("kv","decks");if(!decks){decks=defaults;await put("kv","decks",decks)}
await new Promise(start=>{function draw(){
const sel=(label,key)=>{const s=document.createElement("select");for(const n in decks){const o=document.createElement("option");o.textContent=n;s.append(o)}const v=localStorage.getItem(key);if(decks[v])s.value=v;s.onchange=()=>localStorage.setItem(key,s.value);const w=el("row2",label);w.append(s);return[w,s]};
const me=sel("Du spielst","deckMe"),op2=sel("Gegner spielt","deckOpp");
const file=document.createElement("input");file.type="file";file.accept=".ydk";file.hidden=true;
file.onchange=async()=>{const f=file.files[0];if(!f)return;const d={main:[],extra:[]};let sec;const miss=[];
for(let l of (await f.text()).split("\n")){l=l.trim();if(l[0]==="#"||l[0]==="!")sec=l.slice(1);else if(/^\d+$/.test(l)&&d[sec]){C[+l]?d[sec].push(+l):miss.push(l)}}
if(!d.main.length){say("Keine Karten erkannt");return}const n=prompt("Name des Decks",f.name.replace(/\.ydk$/i,""));if(!n||(decks[n]&&!confirm(n+" überschreiben?")))return;
decks[n]=d;await put("kv","decks",decks);localStorage.setItem("deckMe",n);draw();say(miss.length?"Nicht gefunden: "+miss.join(", "):"Deck gespeichert: "+d.main.length+" + "+d.extra.length)};
const save=async()=>{await put("kv","decks",decks);draw()};
show(el("h","Neues Duell"),me[0],op2[0],btn("Duell starten",()=>{stop=true;b.style.display="none";start();window.D={deck:decks[me[1].value],opp:decks[op2[1].value]}}),
file,btn("Deck importieren (.ydk)",()=>file.click()),
btn("„Du“-Deck umbenennen",()=>{const o=me[1].value,n=prompt("Neuer Name",o);if(n&&n!==o&&!decks[n]){decks[n]=decks[o];delete decks[o];localStorage.setItem("deckMe",n);save()}}),
btn("„Du“-Deck löschen",()=>{const o=me[1].value;if(Object.keys(decks).length>1&&confirm(o+" löschen?")){delete decks[o];save()}}),
btn("Bilder laden / fortsetzen",()=>loadImages(Object.keys(C).map(Number),say).catch(e=>say("Fehler: "+e.message))),
btn("Bilder anhalten",()=>stop=true),
btn("Karten aktualisieren",async()=>{try{data=await loadData(say);Object.assign(C,data.C);Object.assign(S,data.S);say("Aktualisiert")}catch(e){say("Fehler: "+e.message)}}))}
draw()})}
