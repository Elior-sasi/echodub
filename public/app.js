"use strict";
// studio names saved by hand before two names of one studio were joined
const STUDIO_SAME={"Perfect Voices":"Elrom Studios","Elrom Perfect Voices":"Elrom Studios","Elrom-Ulpaneto":"Elrom Studios"};
const KIND={director:"בימוי דיבוב",producer:"הפקת דיבוב",music:"מוזיקה ושירה",other:"תפקידים נוספים",cast:"מדבבים",guest:"מדבבים אורחים"};
const CREW=["director","producer","music","other"], VOICE=["cast","guest"], CREW_TOP=["director","producer","other"]; // songs come after the voices on a title page
let LIFE=new Map(), D=null, P=null, people=new Map(), byBase=new Map(), studios=new Map();
const $=s=>document.querySelector(s);
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const tkey=s=>String(s||"").replace(/[׳']/g,"'").replace(/[^\p{L}\p{N}]/gu,"").toLowerCase();
const yrsH=p=>p.ongoing&&p.y1?'<bdi dir="rtl">'+p.y1+"-הווה</bdi>":ltr(yrs(p));/* "2019-הווה" reads right to left */
const yrs=p=>p.y1?(p.ongoing?p.y1+"-הווה":(p.y2&&p.y2!==p.y1?p.y1+"-"+p.y2:String(p.y1))):"";
const ltr=s=>'<bdi dir="ltr">'+esc(s)+"</bdi>";
const pl=id=>"/p/"+encodeURIComponent(P[id].slug), nl=n=>"/n/"+encodeURIComponent(NSL.get(n)||nameSlug(n));
let SLUG=new Map(),NSL=new Map(),NBY=new Map();
const ST_RENAME=[{old:"אולמן מדיה",now:"VSI Tel Aviv",since:2012,from:"2024-05-26"}]/* Ullman Media became VSI Tel Aviv on 26.5.2024 (Elior 28.12) */,ST_NOW=Object.fromEntries(ST_RENAME.map(r=>[r.old,r.now])),ST_WAS=Object.fromEntries(ST_RENAME.map(r=>[r.now,r.old]));
function go(h){if(h.startsWith("#"))h=h.slice(1);history.pushState(null,"",h);route()}
/* a filter on the same page (year chips): stay where the reader is, no fade, focus stays on the chosen chip */
let KEEP=null,LOADED=false;
/* live files from GitHub: the browser may reuse a copy up to 5 minutes old (GitHub itself caches 5 minutes); the admin page always asks for the newest */
const MINE=(()=>{try{return !!localStorage.getItem("ed-admin")}catch(e){return false}})();/* the site's owner, on a device signed in to the admin page: sees his changes right away on the site too (Elior 24.12) */
const FRESH=()=>MINE||onAdmin()?Date.now():Math.floor(Date.now()/300000);
/* data that arrives later (photos, logos, character pictures) redraws the page where the reader is */
/* a background file (character pictures, logos, photos) arriving redraws the page: the openings player keeps the opening chosen and a video that is playing (Elior 31.12: switching to פתיח 2 jumped back to פתיח 1). The old box is put back in the same task, so a <video> in it goes on playing */
function reRoute(){const r=document.querySelector(".yrs");KEEP={y:scrollY,sl:r?r.scrollLeft:0};const ob=document.getElementById("op-box"),oc=document.getElementById("op-cap"),bs=[...document.querySelectorAll(".op-b")],sel=bs.findIndex(b=>b.getAttribute("aria-pressed")==="true"),at=location.pathname,keep=ob&&(sel>0||ob.classList.contains("started"));route();if(!keep||location.pathname!==at)return;const nb=document.getElementById("op-box"),nc=document.getElementById("op-cap");if(!nb)return;nb.replaceWith(ob);if(oc&&nc)nc.replaceWith(oc);document.querySelectorAll(".op-b").forEach((b,i)=>b.setAttribute("aria-pressed",i===sel))}
function yrPick(name,allG,yf){/* year filter: few years = one row; many = decades first, then that decade's years (Elior 28.12) */const yb=g=>`<button type="button" class="chip" aria-pressed="${yf===g}" onclick="goKeep('${nl(name)}?y=${encodeURIComponent(g)}')">${esc(g)}</button>`,all=`<button type="button" class="chip" aria-pressed="${!yf}" onclick="goKeep('${nl(name)}')">הכול</button>`;if(allG.length<=8)return`<div role="group" aria-label="סינון לפי שנה" class="chips jump yrs">${all}${allG.map(yb).join("")}</div>`;const dOf=g=>/^\d{4}$/.test(g)?Math.floor(+g/10)*10:null,D=new Map(),other=[];for(const g of allG){const d=dOf(g);if(d==null)other.push(g);else{if(!D.has(d))D.set(d,[]);D.get(d).push(g)}}const open=yf?dOf(yf):null;return`<div class="yrpk"><div role="group" aria-label="סינון לפי עשור" class="chips jump yrs">${all}${[...D].map(([d,L])=>{const lo=Math.min(...L.map(Number)),hi=Math.max(...L.map(Number));return`<button type="button" class="chip dec" aria-expanded="${open===d}" aria-controls="yr-${d}" data-d="${d}">${ltr(lo===hi?String(lo):`${d}-${String(Math.min(d+9,hi)).slice(2)}`)}</button>`}).join("")}${other.map(yb).join("")}</div>${[...D].map(([d,L])=>`<div role="group" id="yr-${d}" aria-label="שנים ${d}-${d+9}" class="chips yrs2"${open===d?"":" hidden"}>${L.map(yb).join("")}</div>`).join("")}</div>`}
document.addEventListener("click",e=>{const b=e.target.closest(".yrpk .dec");if(!b)return;const pk=b.closest(".yrpk"),on=b.getAttribute("aria-expanded")!=="true";pk.querySelectorAll(".dec").forEach(x=>x.setAttribute("aria-expanded",x===b&&on));pk.querySelectorAll(".yrs2").forEach(x=>x.hidden=!(on&&x.id==="yr-"+b.dataset.d))});
function goKeep(h){const r=document.querySelector(".yrs");KEEP={y:scrollY,sl:r?r.scrollLeft:0,f:1};history.replaceState(null,"",h);route()}
document.addEventListener("click",e=>{const b=e.target.closest("button[data-svc]");if(!b)return;const g=b.parentElement,v=b.dataset.svc,sh=document.getElementById("cn-shelf");for(const x of g.children)x.setAttribute("aria-pressed",x===b);if(sh){for(const a of sh.children)a.hidden=v?a.dataset.svc!==v:a.classList.contains("inrot");sh.scrollLeft=0}const nr=document.querySelector(".nr");if(nr)nr.hidden=!!v});
document.addEventListener("click",e=>{const b=e.target.closest("[data-jump]");if(!b)return;const t=document.getElementById(b.dataset.jump);if(!t)return;
 const h=t.matches("h2")?t:t.querySelector("h2")||t;h.setAttribute("tabindex","-1");h.scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"start"});h.focus({preventScroll:true})});
document.addEventListener("click",e=>{const a=e.target.closest("a[href]");if(!a||e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||a.target||a.hasAttribute("download"))return;
 const raw=a.getAttribute("href");if(raw.startsWith("#"))return;
 const u=new URL(a.href,location.href);if(u.origin!==location.origin||u.pathname.startsWith("/api/")||/\.[a-z0-9]+$/i.test(u.pathname))return;
 e.preventDefault();/* another dub version: the page stays where the reader is, the buttons under the finger (Elior 24.12) */const vs=a.closest(".vsw");if(vs)KEEP={y:scrollY,sl:0,vt:vs.getBoundingClientRect().top,vl:vs.scrollLeft,tap:e.detail>0};if(u.pathname+u.search!==location.pathname+location.search)history.pushState(null,"",u.pathname+u.search);route()});
window.addEventListener("popstate",()=>{if(LOADED)route()});
function srcTag(i){const s=D.src[i];if(!s)return"";const ok=/^https:\/\//.test(s.u);
 return ok?'<a class="src" href="'+esc(s.u)+'" target="_blank" rel="noopener" aria-label="מקור: '+esc(s.l)+' (נפתח בחלון חדש)" title="'+esc(s.n)+'">'+esc(s.l)+"</a>":'<span class="src">'+esc(s.l)+"</span>"}
const AVC=["#FF8A3D","#7AB4FF","#C4B5FD","#5EEAD4","#F9A8D4","#FCD34D"];
function ini(n){const w=String(n).replace(/[^\p{L}\s'-]/gu,"").trim().split(/\s+/);return (w[0]?w[0][0]:"")+(w.length>1?'"'+w[w.length-1][0]:"")}
/* the icon follows what the person mostly does: microphone for voices, clapper for crew (songs count for neither) */
const VO_M=new Map();function mostlyVoice(n){const L=people.get(n)||[],m=VO_M.get(n);if(m&&m[0]===L.length)return m[1];const v=new Set(),c=new Set();for(const x of L)if(VOICE.includes(x.k))v.add(x.p);else if(x.k!=="music")c.add(x.p);const r=v.size>0&&v.size>=c.size;VO_M.set(n,[L.length,r]);return r}
/* pills under the photo. Transcription always shows; the other studio jobs only when they are the person's main work, or when there would be no pill at all */
const JOBS=[["ייעוץ לשוני",/ייעוץ לשוני|הגהה לשונית/],["מיקס",/מיקס/],["הקלטה",/הקלטה(?! תמונה)|מקליט|טכנאי\/ת סאונד|^סאונד$/],["גרפיקה",/גרפיקה/],["עריכה",/עריכ/]];
function withJobs(tags,voice,crew){const n=L=>new Set(L.map(x=>x.p)).size,oth=crew.filter(x=>x.k==="other"),tr=oth.some(x=>/תמלול/.test(x.r||""));
 const J=JOBS.map(([t,re])=>[t,n(oth.filter(x=>re.test(x.r||"")))]).filter(x=>x[1]).sort((a,b)=>b[1]-a[1]);
 const T=[...tags];if(tr)T.splice(T.includes("תרגום")?T.indexOf("תרגום")+1:T.length,0,"תמלול");
 if(!J.length)return T;if(!T.length)return J.slice(0,2).map(x=>x[0]);
 const top=Math.max(n(voice),...["director","producer","music"].map(k=>n(crew.filter(x=>x.k===k))),n(oth.filter(x=>/תרגום/.test(x.r||""))),n(oth.filter(x=>/תמלול/.test(x.r||""))));
 return J[0][1]>top?[J[0][0],...T]:T}
function av(n,big){const ph=PH[n];if(ph&&big)return '<button type="button" class="zoom" data-zoom="'+esc(ph)+'" data-alt="תמונה של '+esc(n)+'" aria-label="הגדלת התמונה של '+esc(n)+'"><img class="av" src="'+esc(ph)+'" alt="תמונה של '+esc(n)+'" style="width:72px;height:72px" decoding="async"></button>';if(ph)return '<img class="av" src="'+esc(ph)+'" alt="'+(big?"תמונה של "+esc(n):"")+'"'+(big?' style="width:72px;height:72px"':' aria-hidden="true"')+' loading="lazy" decoding="async">';const vo=mostlyVoice(n),z=big?40:24;return '<span class="av av-i '+(vo?"av-v":"av-c")+'" aria-hidden="true"'+(big?' style="width:72px;height:72px"':'')+'><svg width="'+z+'" height="'+z+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+(vo?'<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>':'<path d="M4 9h16v11H4zM4 9l2-5h14l-2 5M9 4l-2 5M14 4l-2 5"/>')+'</svg></span>'}
const PST_PH='<span class="pst pst-ph"><svg viewBox="0 0 48 32" aria-hidden="true"><g stroke-linecap="round" stroke-width="3"><path stroke="#FF8A3D" d="M6 12v8"/><path stroke="#D8935E" d="M13 6v20"/><path stroke="#B39A9A" d="M20 2v28"/><path stroke="#9AA3C8" d="M27 8v16"/><path stroke="#7FA6EE" d="M34 4v24"/><path stroke="#6FA8FF" d="M41 11v10"/></g></svg></span>';
/* a title with no poster shows the site's own placeholder on its page (Elior 30.12 "למה סדרה בלי פוסטר לא מוצגת עם הפוסטר הכללי?") */
function pst(p,sm){if(!(p.poster&&/^https:\/\//.test(p.poster)))return sm?'<span class="pss" aria-hidden="true"></span>':'<span class="zoom zoom-ph" role="img" aria-label="אין עדיין פוסטר ל'+esc(p.title)+'">'+PST_PH+'</span>';const im='<img class="'+(sm?"pss":"pst")+'" src="'+esc(p.poster)+'"'+(sm||HI(p.poster,600)===p.poster?'':' data-hi="'+esc(HI(p.poster,600))+'"')+' alt="'+(sm?"":"פוסטר של "+esc(p.title))+'"'+(sm?' loading="lazy"':'')+' decoding="async" referrerpolicy="no-referrer" onerror="this.closest(\'.zoom\')?this.closest(\'.zoom\').remove():this.remove()">';return sm?im:'<button type="button" class="zoom" style="--pbg:url(\''+esc(p.poster).replace(/'/g,"%27")+'\')" data-zoom="'+esc(HI(p.poster,1000))+'" data-alt="פוסטר של '+esc(p.title)+'" aria-label="הגדלת הפוסטר של '+esc(p.title)+'">'+im+'</button>'}
/* a Hebrew title too long for one line breaks after its ":" or " - ", not in the middle of a phrase ("גרייסי ופדרו:" / "חיות המחמד בפעולה", Elior 24.12) */
function titleH(t){const L=String(t||"").split(/(?<=\S:)\s+|(?<=\s-)\s+/);if(L.length<2||!L.every(x=>/[\u05D0-\u05EA]/.test(x))||!/^[^A-Za-z]*[\u05D0-\u05EA]/.test(t))return esc(t);return L.map(x=>`<span class="tp">${esc(x)}</span>`).join(" ")}
function prodLink(p){return '<a href="'+pl(p.id)+'">'+titleH(p.title)+"</a>"}
// "היום בדיבוב": one title or one voice a day, the same for everyone that day
function today(){
 // people of the site born on this day (living ones), the best known first
 const d=new Date(),md=String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"),yr=d.getFullYear();
 const L=[...LIFE.entries()].filter(([n,v])=>v[0]&&v[0].length===10&&v[0].slice(5)===md&&!v[1]&&people.has(MERGE[n]||n)).map(([n,v])=>[MERGE[n]||n,yr-+v[0].slice(0,4)])
  .sort((a,b)=>people.get(b[0]).length-people.get(a[0]).length).slice(0,5);
 if(!L.length)return"";
 return `<section class="card today" aria-labelledby="td"><div style="min-width:0;flex:1"><p class="today-k">יום הולדת היום · ${d.getDate()}.${d.getMonth()+1}</p><h2 id="td" class="sr">ימי הולדת היום</h2>
 <ul class="td-l bd">${L.map(([n,a])=>`<li>${av(n,0)}<span><a href="${nl(n)}">${esc(n)}</a><span class="muted"> · יום הולדת ${ltr(a)}</span></span></li>`).join("")}</ul></div></section>`}
function trailerBlock(p0){const T0=trOf(p0);if(!T0)return"";const p={...p0,trailer:T0};const raw=String(p.trailer.id||p.trailer);let dec=raw;try{dec=decodeURIComponent(raw)}catch(e){}const TL=p.trailer.dub||/טריילר מדובב/.test(dec)?"טריילר מדובב":"טריילר";if(/^https:\/\/\S+\.mp4$/i.test(raw))return `<section class="sec" aria-labelledby="tr-h"><h2 id="tr-h">${TL}</h2><div class="trailer vp" id="tr-box">${opMedia({src:raw,th:p.trailer.th||"",video:1},TL+": "+p.title).replace('id="op-fr"','id="tr-fr"')}</div></section>`;/* our own file on R2 (Elior 27.12) */const vm=raw.match(/^(?:vimeo:|https?:\/\/(?:www\.)?vimeo\.com\/)(\d{5,12})/);
 /* a dubbed trailer uploaded to the site's own Vimeo (Elior 25.12) */
 if(vm)return `<section class="sec" aria-labelledby="tr-h"><h2 id="tr-h">טריילר</h2><div class="trailer" id="tr-box"><iframe src="https://player.vimeo.com/video/${vm[1]}?dnt=1&title=0&byline=0&portrait=0" title="טריילר: ${esc(p.title)}" loading="lazy" allow="fullscreen; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div></section>`;
 const id=raw.replace(/[^\w-]/g,"").slice(0,11);if(id.length!==11)return"";
 return `<section class="sec" aria-labelledby="tr-h"><h2 id="tr-h">טריילר</h2><div class="trailer" id="tr-box"><iframe src="https://www.youtube-nocookie.com/embed/${id}?rel=0&hl=he&cc_load_policy=0&enablejsapi=1" title="טריילר: ${esc(p.title)}${p.trailer.ch?" - מהערוץ של "+esc(p.trailer.ch):""}" loading="lazy" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div></section>`}
/* openings: YouTube (official channels), Vimeo or a Drive file; one = a big player, several = the first big + rows that swap into it */
let OPS={},TRS={};/* R2 dubbed trailers ride in openings.json with tr:1 (Elior 28.12) */
function trOf(p){const r=TRS[p.title+"|"+(p.y1||"")];return r?{id:r.mp4,th:r.poster||"",dub:1}:p.trailer}
const opSrc=o=>{const m=String(o.mp4||"");if(/^https:\/\//.test(m))return {src:m,th:o.poster||"",video:1};/* our own file (Elior 27.12: no player controls on the picture) */const y=ytId(o.yt||"");if(y)return {src:`https://www.youtube-nocookie.com/embed/${y}?rel=0&hl=he&enablejsapi=1${o.s?"&start="+(+o.s|0):""}${o.e?"&end="+(+o.e|0):""}`,th:`https://i.ytimg.com/vi/${y}/mqdefault.jpg`};const f=String(o.fb||"");if(/^https:\/\/(www\.)?facebook\.com\//.test(f))return {src:`https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(f)}&show_text=false&width=560`,th:"",tall:!!o.tall}/* most reels are TV openings at 4:3 (Elior 24.12: a 9:16 box left a big black screen) - only ones marked tall are vertical */;const v=(/(\d{6,12})/.exec(String(o.vimeo||""))||[])[1];if(v)return {src:`https://player.vimeo.com/video/${v}?dnt=1&title=0&byline=0&portrait=0`,th:`https://vumbnail.com/${v}.jpg`};const d=String(o.drive||"").replace(/[^\w-]/g,"");return d?{src:`https://drive.google.com/file/d/${d}/preview`,th:`https://drive.google.com/thumbnail?id=${d}&sz=w320`}:null};
/* our player (design 4, Elior 27.12): a dark round button with an orange ring over the picture; while it plays nothing is drawn on it. A tap on the picture or the button plays / pauses; the button stays in the tab order (hidden while playing, shown on keyboard focus) */
const VPI=(()=>{const s=d=>`<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;return {play:s('<path d="M8 5.5v13l11-6.5z"/>'),pause:s('<path d="M8 5v14M16 5v14"/>'),vol:s('<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>'),mute:s('<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9l5 6M22 9l-5 6"/>'),full:s('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),again:s('<path d="M4 12a8 8 0 1 0 2.5-5.8"/><path d="M4 4v5h5"/>'),unfull:s('<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>')}})();
/* the opening player's controls (Elior 27.12, option ב): before the first play only the round button; while playing nothing on the picture - a tap shows the bar for 3 s; paused = the bar stays. Keyboard focus inside keeps it shown */
/* our video files on R2 play through /api/op (a 15-minute signed link, only from this site); the plain r2.dev address is never on the page (Elior 31.12) */
const R2PUB="https://pub-e74a67901205478f876316bd3eef42ea.r2.dev/",vsrc=u=>{u=String(u||"");return u.startsWith(R2PUB)?"/api/op?k="+encodeURIComponent(u.slice(R2PUB.length)):u};
/* no "save video", no dragging it out, no picture-in-picture (Elior 31.12) */
document.addEventListener("contextmenu",e=>{if(e.target.closest&&e.target.closest("video,.vp"))e.preventDefault()});document.addEventListener("dragstart",e=>{if(e.target.closest&&e.target.closest("video"))e.preventDefault()});
function opMedia(o,t){return o.video?`<video id="op-fr" controlslist="nodownload noremoteplayback noplaybackrate" disablepictureinpicture disableremoteplayback draggable="false" src="${esc(vsrc(o.src))}"${o.th?` poster="${esc(o.th)}"`:""} playsinline preload="metadata" title="${esc(t)}"></video><button type="button" class="vp-b" aria-label="נגן: ${esc(t)}"><svg viewBox="0 0 24 24" width="32" height="32" aria-hidden="true"><defs><linearGradient id="vpg" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#FF8A3D"/><stop offset="1" stop-color="#6FA8FF"/></linearGradient></defs><path d="M8 5.5v13l11-6.5z" fill="none" stroke="url(#vpg)" stroke-width="2.2" stroke-linejoin="round"/></svg></button><div class="vp-ld" aria-hidden="true"></div><p class="vp-er" role="alert" hidden>הסרטון לא זמין כרגע. אפשר לנסות לרענן את הדף.</p><div class="vp-c"><input type="range" class="vp-r" dir="ltr" min="0" max="1000" step="1" value="0" aria-label="מיקום בפתיח" aria-valuetext="0:00"><div class="vp-row"><button type="button" class="vp-pp" aria-label="עצור">${VPI.pause}</button><span class="vp-t" dir="ltr">0:00 / 0:00</span><span class="vp-sp"></span><button type="button" class="vp-m" aria-label="השתק">${VPI.vol}</button><input type="range" class="vp-v" dir="ltr" min="0" max="100" step="5" value="100" aria-label="עוצמת קול" hidden><button type="button" class="vp-f" aria-label="מסך מלא">${VPI.full}</button></div></div>`:`<iframe id="op-fr" src="${esc(vsrc(o.src))}" title="${esc(t)}" loading="lazy" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`}
function opBlock(p){const L=[].concat(OPS[p.title+"|"+(p.y1||"")]||[]).map(o=>({...o,...opSrc(o)})).filter(o=>o.src);if(!L.length)return"";const one=L.length===1,lb=o=>o.t||(one?"פתיח הסדרה":"פתיח");if(one&&!L[0].by){/* no performer on the video: the title's own credit for singing the opening song (Elior 27.12) */const S=[...new Set(p.cr.filter(c=>c[1]==="music"&&/פתיח/.test(c[2]||"")&&!/מילים|לחן|עיבוד|תרגום|הפקה|ניהול/.test(c[2]||"")).map(c=>c[0]))];if(S.length)L[0].by=S.join(", ")}
 return `<section class="sec" id="k-op" aria-labelledby="k-op-h"><h2 id="k-op-h">${one?"פתיח":"פתיחים"}</h2><div class="trailer${L[0].tall?" tall":""}${L[0].video?" vp":""}" id="op-box">${opMedia(L[0],lb(L[0])+": "+p.title)}</div><p class="op-cap" id="op-cap"><b>${esc(lb(L[0]))}</b>${L[0].by?`<span class="muted">ביצוע: ${esc(L[0].by)}</span>`:""}</p>${one?"":`<ul class="op-l" aria-label="בחירת פתיח">${L.map((o,i)=>`<li><button type="button" class="op-b" aria-label="${esc(lb(o))}${o.by?", ביצוע: "+esc(o.by):""}" data-src="${esc(vsrc(o.src))}" data-th="${esc(o.video?o.th||"":"")}" data-v="${o.video?1:""}" data-t="${esc(lb(o))}" data-by="${esc(o.by||"")}" data-tall="${o.tall?1:""}" aria-pressed="${i===0}"><img src="${esc(o.th||p.poster||"")}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()"><span><b>${esc(lb(o).replace(/^פתיח\s*-\s*/,""))}</b></span></button></li>`).join("")}</ul>`}</section>`}
document.addEventListener("click",e=>{const b=e.target.closest(".op-b");if(!b)return;try{b.closest("li").scrollIntoView({block:"nearest",inline:"nearest",behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"})}catch(_){}const f=document.getElementById("op-fr"),c=document.getElementById("op-cap");if(!f)return;const bx=document.getElementById("op-box");if(bx){bx.innerHTML=opMedia({video:!!b.dataset.v,src:b.dataset.src,th:b.dataset.th},b.dataset.t);bx.classList.toggle("vp",!!b.dataset.v);bx.classList.remove("playing","started","ctl","buf","err");clearTimeout(bx._vpT);clearTimeout(bx._vpW);bx._vpE=0;/* a new opening starts fresh: its round button back (Elior 31.12) */bx.classList.toggle("tall",!!b.dataset.tall)}c.innerHTML=`<b>${esc(b.dataset.t)}</b>${b.dataset.by?`<span class="muted">ביצוע: ${esc(b.dataset.by)}</span>`:""}`;document.querySelectorAll(".op-b").forEach(x=>x.setAttribute("aria-pressed",x===b));(bx||f).scrollIntoView({block:"nearest"})});
const vpFmt=x=>{x=Math.max(0,Math.floor(x||0));return Math.floor(x/60)+":"+String(x%60).padStart(2,"0")};
const vpShow=(bx,ms)=>{bx.classList.add("ctl");clearTimeout(bx._vpT);const v=bx.querySelector("video");if(ms&&v&&!v.paused)bx._vpT=setTimeout(()=>{if(!bx.contains(document.activeElement)||!document.activeElement.matches(":focus-visible"))bx.classList.remove("ctl")},ms)};
document.addEventListener("click",e=>{const bx=e.target.closest(".vp");if(!bx)return;const v=bx.querySelector("video");if(!v)return;
 if(e.target.closest(".vp-b,.vp-pp")){if(v.paused)v.play().catch(()=>{});else v.pause();return}
 if(e.target.closest(".vp-m")){v.muted=!v.muted;vpShow(bx,3000);return}
 if(e.target.closest(".vp-f")){const f=bx.requestFullscreen?()=>bx.requestFullscreen():v.webkitEnterFullscreen?()=>v.webkitEnterFullscreen():null;if(document.fullscreenElement)document.exitFullscreen();else f&&f();return}
 if(e.target.tagName==="VIDEO"){if(!bx.classList.contains("started")){v.play().catch(()=>{});return}if(v.paused)return;if(bx.classList.contains("ctl")){clearTimeout(bx._vpT);bx.classList.remove("ctl")}else vpShow(bx,3000)}});
document.addEventListener("input",e=>{const r=e.target;if(r.classList&&r.classList.contains("vp-v")){const bx=r.closest(".vp"),v=bx&&bx.querySelector("video");if(!v)return;v.volume=r.value/100;v.muted=+r.value===0;vpShow(bx,3000);return}if(!r.classList||!r.classList.contains("vp-r"))return;const bx=r.closest(".vp"),v=bx&&bx.querySelector("video");if(!v||!v.duration)return;v.currentTime=r.value/1000*v.duration;r.style.setProperty("--p",(r.value/10)+"%");vpShow(bx,3000)});
document.addEventListener("focusin",e=>{const bx=e.target.closest&&e.target.closest(".vp");if(bx&&bx.classList.contains("started"))vpShow(bx,0)});
document.addEventListener("focusout",e=>{const bx=e.target.closest&&e.target.closest(".vp");if(bx)setTimeout(()=>{if(!bx.contains(document.activeElement))vpShow(bx,1500)},0)});
for(const ev of ["play","pause","ended","timeupdate","loadedmetadata","volumechange"])document.addEventListener(ev,e=>{const v=e.target;if(!v||v.tagName!=="VIDEO")return;const bx=v.closest(".vp");if(!bx)return;const q=c=>bx.querySelector(c);
 if(ev==="play"){bx.classList.add("started","playing");vpShow(bx,1500)}
 if(ev==="pause"||ev==="ended"){bx.classList.remove("playing");if(bx.classList.contains("started"))vpShow(bx,0)}
 if(ev==="ended"){/* at the end: the round button comes back as "play again" (Elior 27.12) */bx.classList.remove("started","ctl");const b=q(".vp-b");if(b){b._svg=b._svg||b.innerHTML;b.innerHTML='<svg viewBox="0 0 24 24" width="32" height="32" aria-hidden="true"><defs><linearGradient id="vpg" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#FF8A3D"/><stop offset="1" stop-color="#6FA8FF"/></linearGradient></defs><g fill="none" stroke="url(#vpg)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></g></svg>';b.classList.add("again")}}
 if(ev==="play"){const b=q(".vp-b");if(b&&b._svg){b.innerHTML=b._svg;b._svg=null;b.classList.remove("again")}}
 if(ev==="play"||ev==="pause"||ev==="ended"){const on=ev==="play",pp=q(".vp-pp"),b=q(".vp-b");if(pp){pp.innerHTML=on?VPI.pause:VPI.play;pp.setAttribute("aria-label",on?"עצור":"נגן")}if(b)b.setAttribute("aria-label",(on?"עצור: ":ev==="ended"?"נגן שוב: ":"נגן: ")+(v.title||""))}
 if(ev==="loadedmetadata"){const vs=q(".vp-v");if(vs){const o=v.volume;try{v.volume=.5}catch(_){}/* iPhone / iPad: the volume is only the device's buttons (the property doesn't change) - no slider there */if(v.volume===.5){vs.hidden=false;v.volume=o}}}
 if(ev==="volumechange"){const m=q(".vp-m");if(m){m.innerHTML=v.muted?VPI.mute:VPI.vol;m.setAttribute("aria-label",v.muted?"בטל השתקה":"השתק")}const vs=q(".vp-v");if(vs&&document.activeElement!==vs){const x=v.muted?0:Math.round(v.volume*100);vs.value=x;vs.style.setProperty("--p",x+"%")}}
 if(ev==="timeupdate"||ev==="loadedmetadata"){const r=q(".vp-r"),t=q(".vp-t"),d=v.duration||0;if(r&&d&&document.activeElement!==r){r.value=Math.round(v.currentTime/d*1000);r.style.setProperty("--p",(v.currentTime/d*100)+"%");r.setAttribute("aria-valuetext",vpFmt(v.currentTime)+" מתוך "+vpFmt(d))}if(t)t.textContent=vpFmt(v.currentTime)+" / "+vpFmt(d)}},true);
/* player fixes (Elior 31.12): a link from /api/op lasts 15 minutes - when the video fails, ask for a fresh one and go on from the same point
   (twice at most, then a message); a spinner while it waits for data; keys inside the player; the full-screen button shows "exit" */
document.addEventListener("error",e=>{const v=e.target;if(!v||v.tagName!=="VIDEO")return;const bx=v.closest(".vp");if(!bx)return;
 const base=(v.getAttribute("src")||"").replace(/[&?]r=\d+$/,""),was=bx.classList.contains("playing"),t=v.currentTime||bx._vpAt||0;bx.classList.remove("buf");
 if(base.startsWith("/api/op")&&(bx._vpE||0)<2){bx._vpE=(bx._vpE||0)+1;/* the wheel while the link is renewed (Elior 31.12 "למה אין עיגול טעינה?") */clearTimeout(bx._vpW);bx.classList.add("buf");v._vpRan=0;v.addEventListener("loadedmetadata",()=>{if(t)try{v.currentTime=t}catch(_){}if(was)v.play().catch(()=>{})},{once:true});v.src=base+"&r="+Date.now();v.load();return}
 bx.classList.remove("playing","started","ctl");bx.classList.add("err");const m=bx.querySelector(".vp-er");if(m)m.hidden=false},true);
/* the first play: the wheel at once, until the picture moves (Elior 31.12); a stall later on: only after 0.4 s, so a short one doesn't flash it */
for(const ev of ["play","waiting","playing","pause","seeked","canplay","timeupdate"])document.addEventListener(ev,e=>{const v=e.target;if(!v||v.tagName!=="VIDEO")return;const bx=v.closest(".vp");if(!bx)return;
 if(ev==="timeupdate"){if(v.currentTime)bx._vpAt=v.currentTime;return}
 if(ev==="play"){if(v.readyState<3){clearTimeout(bx._vpW);if(v._vpRan)bx._vpW=setTimeout(()=>bx.classList.add("buf"),250);else bx.classList.add("buf")}return}
 if(ev==="canplay"&&!v._vpRan&&!v.paused)return;/* the first play: keep the wheel until "playing" */
 clearTimeout(bx._vpW);if(ev==="waiting"){if(v._vpRan)bx._vpW=setTimeout(()=>bx.classList.add("buf"),400);else bx.classList.add("buf");return}bx.classList.remove("buf");if(ev==="playing"){bx._vpE=0;v._vpRan=1}},true);
document.addEventListener("keydown",e=>{const bx=e.target.closest&&e.target.closest(".vp");if(!bx||e.ctrlKey||e.metaKey||e.altKey)return;const v=bx.querySelector("video");if(!v)return;const k=e.code;
 if(k==="Space"||k==="KeyK"){if(e.target.tagName==="BUTTON"&&k==="Space")return;e.preventDefault();if(v.paused)v.play().catch(()=>{});else v.pause();return}
 if((k==="ArrowLeft"||k==="ArrowRight")&&!e.target.classList.contains("vp-v")){if(!v.duration)return;e.preventDefault();v.currentTime=Math.min(v.duration,Math.max(0,v.currentTime+(k==="ArrowRight"?5:-5)));vpShow(bx,3000);return}
 if(k==="KeyM"){e.preventDefault();v.muted=!v.muted;vpShow(bx,3000);return}
 if(k==="KeyF"){const f=bx.querySelector(".vp-f");if(f){e.preventDefault();f.click()}}});
const vpFs=()=>{const fs=document.fullscreenElement||document.webkitFullscreenElement;document.querySelectorAll(".vp").forEach(bx=>{const b=bx.querySelector(".vp-f");if(!b)return;const on=fs===bx;b.innerHTML=on?VPI.unfull:VPI.full;b.setAttribute("aria-label",on?"יציאה ממסך מלא":"מסך מלא")})};
document.addEventListener("fullscreenchange",vpFs);document.addEventListener("webkitfullscreenchange",vpFs);
// the poster's colours behind the title's header
function ytId(u){u=String(u||"").trim();const m=/(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/)([\w-]{11})/.exec(u)||/^([\w-]{11})$/.exec(u);return m?m[1]:""}
function heroBg(p){return p.poster?`<div class="hero-bg" aria-hidden="true" style="background-image:url('${esc(p.poster).replace(/'/g,"%27")}')"></div>`:""}
// the parts a voice is best known for: their biggest productions, one poster each
/* the characters a voice is known for: each character is scored by how often they played it as a lead (top of the
   title's cast list, which follows the wiki's order of importance), so Phineas (lead in 10 titles) beats Daisy Duck
   (a side role in 25); one card per character first, the biggest title for it; crowd roles never count */

/* "דמויות בולטות" scrolls sideways: a bouncing arrow at the end shows there is more (Elior 29.12), gone once scrolled to the end */
function kfHint(){for(const w of document.querySelectorAll(".kfw")){const ul=w.querySelector(".kf,.svc"),b=w.querySelector(".kf-more");if(!ul||!b)continue;
 const upd=()=>{const left=ul.scrollWidth-ul.clientWidth-Math.abs(ul.scrollLeft);b.hidden=left<8;w.classList.toggle("has-more",left>=8)};upd();
 ul.addEventListener("scroll",()=>{upd();if(Math.abs(ul.scrollLeft)>20)b.classList.add("seen")},{passive:true});addEventListener("resize",upd,{passive:true});
 b.addEventListener("click",()=>{const li=ul.querySelector("li,.chip"),step=(li?li.getBoundingClientRect().width+12:200)*(getComputedStyle(ul).direction==="rtl"?-1:1);ul.scrollBy({left:step,behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"})})}}
function knownFor(name,voice){const out=[],seen=new Set(),bad=/^\s*קריינ|^\s*קריין|^\s*המספר|^\s*דמויות|דמויות שונות|דמויות נוספות|קולות רקע|קולות נוספים|ניצב/;
 const pos=x=>{const L=x.p.cr.filter(c=>c[1]==="cast"),i=L.findIndex(c=>c[0]===name);return i<0?99:i};
 const ch=x=>(x.r||"").split("/")[0].replace(/\s*\([^)]*\)/g,"").trim();
 const ok=voice.filter(x=>(x.p.poster||chImg(x.p,x.r))&&x.r&&!bad.test(x.r)&&ch(x)),sc=new Map();
 for(const x of ok){const i=pos(x),w=(x.k==="cast"?1:.3)*(i<=1?5:i<=4?.8:.2);sc.set(ch(x),(sc.get(ch(x))||0)+w)}
 const idn=x=>fr1(x.p)+"|"+tkey(ch(x).split(/[\s\-]+/)[0]),isc=new Map(),rep=new Map(),gim=new Map();
 for(const x of ok){const k=idn(x);isc.set(k,(isc.get(k)||0)+sc.get(ch(x)));const r=rep.get(k),own=y=>chImg(y.p,y.r)?1:0,base=(y,z)=>y.p.title!==z.p.title&&z.p.title.startsWith(y.p.title)?1:0;if(own(x))gim.has(k)||gim.set(k,chImg(x.p,x.r));if(!r||base(x,r)||(!base(r,x)&&(own(x)-own(r)||(own(x)===own(r)&&(x.p.cr.length-r.p.cr.length||pos(r)-pos(x))>0))))rep.set(k,x)}
 const w1=p=>p.title.split(/[\s:\-]+/)[0],sup=y=>ok.filter(z=>tkey(ch(z))===tkey(ch(y))&&w1(z.p)===w1(y.p)).length;const order=[...rep].sort((a,b)=>isc.get(b[0])-isc.get(a[0])||sup(b[1])-sup(a[1])||pos(a[1])-pos(b[1])||byNew(a[1].p,b[1].p)).map(e=>e[1]);
 for(const x of order){if(out.length>=10)break;const im=x=>chImg(x.p,x.r)||chImgKey(chKeyOf(x.r),name,x.p,x.r)||gim.get(idn(x));if(seen.has(x.p.id))continue;{const j=out.findIndex(o=>tkey(ch(o))===tkey(ch(x)));if(j>=0){const o=out[j],gn=sup;if((!im(o)&&im(x))||(!!im(o)===!!im(x)&&gn(x)>gn(o))){seen.add(x.p.id);out[j]=x}continue}}if(out.some(o=>fr1(o.p)===fr1(x.p)&&im(o)&&im(o)===im(x)))continue;seen.add(x.p.id);out.push(x)}
 {/* chosen by hand (Elior 28.12: the admin page, or the voice actor's own private link): that list, in that order */const pick=KF[name];if(pick&&pick.length){const L2=[];for(const c of pick){const x=voice.find(v=>v.p.okey===c.t&&(!c.r||(v.r||"").includes(c.r)));if(x&&!L2.some(y=>y.p===x.p&&y.r===(c.r||x.r)))L2.push(c.r?{...x,r:c.r}:x)}if(L2.length){out.length=0;out.push(...L2);out.picked=1}}}
 if(out.length<(out.picked?1:3))return"";return `<section class="sec" aria-labelledby="kf"><h2 id="kf">דמויות בולטות</h2><div class="kfw"><ul class="kf">${out.map(x=>`<li data-kr="${esc(x.r.split("/")[0].trim())}" data-kp="${P.indexOf(x.p)}"><a href="${pl(x.p.id)}"><img src="${esc(chImg(x.p,x.r)||chImgKey(chKeyOf(x.r),name,x.p,x.r)||gim.get(idn(x))||x.p.poster)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.visibility='hidden'"><span class="kf-r">${esc(x.r.split("/")[0].trim()).replace(/ - /g,"\u00a0- ")}</span><span class="kf-t">${esc(x.p.title).replace(/ - /g,"\u00a0- ")}</span></a></li>`).join("")}</ul><button type="button" class="kf-more" hidden aria-label="לדמויות הבאות" title="לדמויות הבאות"><svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div></section>`}
function isOut(p){const t=new Date().toISOString().slice(0,10),pr=p.now_premiere||p.premiere;return pr?pr>t:(p.y1||0)>+t.slice(0,4)}
/* admin: visits from Vercel Web Analytics - a summary, and the full report under "עוד נתונים" */
function viewsCard(pw){const box=$("#vw"),st=$("#vw-st"),got={};let site="echodub",span=1;
 const num=n=>n.toLocaleString("he-IL"),WD=["א","ב","ג","ד","ה","ו","ש"],WDL=["ראשון","שני","שלישי","רביעי","חמישי","שישי","שבת"];
 const PG={echodub:{"/":"עמוד הבית","/new":"חדש בדיבוב","/browse":"עיון וסינון","/voices":"מדבבים","/directors":"צוות","/about":"אודות","/search":"חיפוש","/accessibility":"הצהרת נגישות","/privacy":"מדיניות פרטיות","/terms":"תנאי שימוש","/fix":"דיווח על קרדיט","/me":"הדף האישי","/admin":"ניהול","/studios":"אולפנים"},assaf:{"/":"עמוד הבית","/shows":"הצגות","/dubbing":"דיבובים","/video":"וידאו","/about":"אודות"}};
 const page=u=>{let x=u;try{x=decodeURIComponent(u)}catch(e){}x=x.replace(/(.)\/$/,"$1");if(PG[site][x])return PG[site][x];const g=x.split("/").slice(1);if(site==="echodub"&&g[0]==="p"){const p=SLUG.get(g[1]);if(p)return p.title+(p.y1?" ("+p.y1+")":"")}if(site==="echodub"&&g[0]==="n")return NBY.get(g.slice(1).join("/"))||g.slice(1).join("/").replace(/-/g," ");return x};
 const ref=h=>!h?"כניסה ישירה":/(^|\.)google\./.test(h)?"גוגל":/facebook\.com$|^fb\./.test(h)?"פייסבוק":/instagram\.com$/.test(h)?"אינסטגרם":/whatsapp/.test(h)?"וואטסאפ":/echodub\.org$/.test(h)?(site==="echodub"?"":"אקודאב"):/^(t\.co|x\.com|twitter\.com)$/.test(h)?"X (טוויטר)":/wikipedia\.org$/.test(h)?"ויקיפדיה":/baidu\.com$/.test(h)?"באידו (חיפוש סיני)":/bing\.com$/.test(h)?"בינג":/tiktok\.com$/.test(h)?"טיקטוק":/youtube\.com$/.test(h)?"יוטיוב":/chatgpt\.com$|openai\.com$/.test(h)?"ChatGPT":h;
 const REFI={"וואטסאפ":["W","#25D366","#fff"],"אינסטגרם":["I","linear-gradient(45deg,#f9a03f,#d62976,#4f5bd5)","#fff"],"כניסה ישירה":["↵","#3A3D46","#fff"],"גוגל":["G","#fff","#1a73e8"],"פייסבוק":["f","#1877F2","#fff"],"ויקיפדיה":["W","#fff","#111"],"X (טוויטר)":["X","#000","#fff"],"טיקטוק":["♪","#000","#fff"],"יוטיוב":["▶","#FF0033","#fff"],"אקודאב":["א","#FF8A3D","#111"],_:["🌐","#2A2C33","#fff"]};
 const merge=(L,f)=>{const m=new Map();for(const [k,v] of L){if(k==="Others")continue;const t=f(k);if(t)m.set(t,(m.get(t)||0)+v)}return [...m].sort((a,b)=>b[1]-a[1])};
 const list=(t,L)=>{if(!L.length)return "";const mx=L[0][1]||1;return `<div><h3 class="vw-h">${t}</h3><ol class="vw-l">${L.map(([n,v])=>`<li><span><bdi>${esc(n)}</bdi></span><b>${num(v)}<span class="sr"> צפיות</span></b><i aria-hidden="true" style="width:${Math.max(2,v/mx*100)}%"></i></li>`).join("")}</ol></div>`};
 const sum=(D,n,k)=>D.slice(-n).reduce((a,d)=>a+d[k],0);
 const draw=()=>{const v=got[site];if(!v)return;const D=v.days,S=span===1?1:span;
  /* simple view (Elior 29.12 "אפשר פשוט יותר? ומאיפה אנשים הגיעו?"): one big number, the week, where people came from, the top pages; period chips at the bottom */
  const first=D.findIndex(d=>d[1]>0),tot=sum(D,30,1),pd=v.pages[S]||v.pages[7]||[],rd=v.refs[S]||v.refs[7]||[];
  const word={1:"היום",7:"ב-7 הימים האחרונים",30:"ב-30 הימים האחרונים"}[S],wk=D.slice(-7),mx=Math.max(1,...wk.map(d=>d[1]));
  const R=merge(rd,ref),rs=R.reduce((a,x)=>a+x[1],0)||1,P3=merge(pd,page).slice(0,5);
  const dm=d=>+d.slice(8)+"."+ +d.slice(5,7);
  box.innerHTML=tot?`<div class="vw-big"><b>${num(sum(D,S,1))}</b><span>צפיות ${word} · ${num(sum(D,S,2))} אנשים</span>${first>0?`<span class="muted">מאז שהספירה התחילה (${ltr(dm(D[first][0]))}): ${num(tot)} צפיות · ${num(sum(D,30,2))} אנשים</span>`:""}</div>
  <ul class="vw-wk" aria-label="צפיות בשבוע האחרון">${wk.map((d,i)=>{const w=new Date(d[0]+"T12:00:00Z").getUTCDay(),last=i===wk.length-1;return `<li${last?' class="t"':""}><span class="sr">${last?"היום":"יום "+WDL[w]} ${dm(d[0])}: ${num(d[1])} צפיות</span><i aria-hidden="true" style="height:${Math.max(3,Math.round(d[1]/mx*80))}px"></i><span aria-hidden="true">${last?"היום":WD[w]}</span></li>`}).join("")}</ul>
  ${R.length?`<h3 class="vw-h">מאיפה הגיעו ${S===1?"היום":S===7?"השבוע":"החודש"} <span class="muted" style="font-weight:400;font-size:.85em">(אנשים)</span></h3><ul class="vw-r">${R.slice(0,7).map(([n,c])=>{const k=REFI[n]||REFI._;return `<li><span class="vw-ic" style="background:${k[1]};color:${k[2]}" aria-hidden="true">${k[0]}</span><span><bdi>${esc(n)}</bdi></span><b>${num(c)}<span class="sr"> אנשים</span></b><span class="vw-p">${c/rs<.01?"&lt;1":Math.round(c/rs*100)}%</span></li>`}).join("")}</ul>`:""}
  ${P3.length?`<h3 class="vw-h">הדפים הכי נצפים ${S===1?"היום":S===7?"השבוע":"החודש"}</h3><ul class="vw-r">${P3.map(([n,c])=>`<li><span><bdi>${esc(n)}</bdi></span><b>${num(c)}<span class="sr"> צפיות</span></b></li>`).join("")}</ul>`:""}
  <div role="group" aria-label="תקופה" class="chips" id="vw-span">${[[1,"היום"],[7,"השבוע"],[30,"החודש"]].map(([n,t])=>`<button type="button" class="chip" data-n="${n}" aria-pressed="${n===S}">${t}</button>`).join("")}</div>`:'<p class="muted" style="margin:0">עוד לא נספרו צפיות.</p>';
  box.querySelectorAll("#vw-span button").forEach(b=>b.addEventListener("click",()=>{span=+b.dataset.n;draw();box.querySelector(`#vw-span [data-n="${span}"]`).focus()}))};
 const load=async()=>{const s=site;if(got[s]){st.textContent="";return draw()}box.innerHTML="";st.textContent="טוען צפיות...";
  try{const r=await fetch("/api/admin",{method:"POST",headers:{"Content-Type":"application/json","x-admin-password":encodeURIComponent(pw)},body:JSON.stringify({action:"views",site:s})}),j=await r.json().catch(()=>({}));
   if(!r.ok){if(s===site)st.textContent=j.error==="no vercel token"?"כדי לראות כאן צפיות צריך לשמור ב-Vercel מפתח בשם VERCEL_TOKEN.":j.vercel===401||j.vercel===403?"המפתח של Vercel לא תקין או שפג תוקפו.":"לא הצלחנו לקבל את הצפיות מ-Vercel"+(j.error?" ("+j.error+")":"")+".";return}
   got[s]=j;if(s===site){st.textContent="";draw()}}catch(e){if(s===site)st.textContent="לא הצלחנו להגיע לשרת. רעננו את הדף ונסו שוב."}};
 document.querySelectorAll("#vw-site button").forEach(b=>b.addEventListener("click",()=>{site=b.dataset.s;document.querySelectorAll("#vw-site button").forEach(x=>x.setAttribute("aria-pressed",String(x===b)));load()}));load()}
function soonTx(p){/* "בכורה: 25.12" (Elior 26.12: "בקרוב -" was redundant beside a date); the year only when it is not this year, no date when none is known */const pr=p.now_premiere||p.premiere||"";if(!/^\d{4}-\d\d-\d\d/.test(pr))return "בקרוב";const y=pr.slice(0,4);return "בכורה: "+ltr(+pr.slice(8,10)+"."+ +pr.slice(5,7)+(y===String(new Date().getFullYear())?"":"."+y))}
function soon(){return P.filter(p=>isOut(p)).sort((a,b)=>(a.premiere||"9999").localeCompare(b.premiere||"9999"))}
/* the newest of the streaming arrivals (yes, FREE TV) in the last month: [service, date] */
function vodNew(p){const t=new Date().toISOString().slice(0,10),from=new Date(Date.now()-30*864e5).toISOString().slice(0,10);return (p.vod||[]).filter(v=>v[1]>=from&&v[1]<=t).sort((a,b)=>b[1].localeCompare(a[1]))[0]||null}
function avNew(p){const from=new Date(Date.now()-30*864e5).toISOString().slice(0,10);return !p.now&&vodNew(p)&&!((p.premiere||"")>=from)?vodNew(p):null}
/* where a now-shelf title came out: cinema, the streaming service that just added it, or its platform */
function svcOf(p){if(p.now)return"קולנוע";const v=avNew(p);if(v)return v[0];return p.platform?p.platform.split(", ")[0].replace(/^נטפליקס$/,"Netflix").replace(/^דיסני\+?$/,"Disney+"):""}
/* "בקולנוע מ-28.11", "ב-Disney+ מ-14.12"; when the place isn't known, "בכורה ב-28.11" */
function nowLbl(p,yv,pr){const d=ltr(pr.slice(8,10)+"."+pr.slice(5,7)),pf=p.platform?p.platform.split(", ")[0].replace(/^נטפליקס$/,"Netflix").replace(/^דיסני\+?$/,"Disney+"):"";
 return p.now||pf==="קולנוע"?"בקולנוע מ-"+d:yv?(/^[A-Za-z0-9]/.test(yv[0])?`ב-<bdi dir="ltr">${esc(yv[0])}</bdi>`:`ב<bdi dir="auto">${esc(yv[0])}</bdi>`)+` מ-${d}`:pf?`ב${/^[A-Za-z0-9]/.test(pf)?"-":""}<bdi dir="auto">${esc(pf)}</bdi> מ-${d}`:"בכורה ב-"+d}
/* channel premieres from HOT's guide (a new show or season on a kids channel): the last 30 days and the next week, newest first */
function prems(){const from=new Date(Date.now()-30*864e5).toISOString().slice(0,10),to=new Date(Date.now()+7*864e5).toISOString().slice(0,10),L=[];for(const p of P){const v=(p.prem||[]).filter(x=>x[1]>=from&&x[1]<=to).sort((a,b)=>b[1].localeCompare(a[1]))[0];if(v)L.push([p,v])}return L.sort((a,b)=>b[1][1].localeCompare(a[1][1]))}
function premLbl(v){const t=new Date().toISOString().slice(0,10),d=ltr(v[1].slice(8,10)+"."+v[1].slice(5,7)),ch=/^[A-Za-z0-9]/.test(v[0])?`ב-<bdi dir="ltr">${esc(v[0])}</bdi>`:`ב<bdi dir="auto">${esc(v[0])}</bdi>`;return (v[2]>1?`עונה ${v[2]} `:"")+ch+" מ-"+d}
function cinema(){const t=new Date().toISOString().slice(0,10),from=new Date(Date.now()-30*864e5).toISOString().slice(0,10);/* in cinemas now, and anything whose Hebrew dub came out in the last month anywhere (Disney+, Netflix, kids channels) */return P.filter(p=>(p.now&&!isOut(p))||(!p.now&&(((p.premiere||"")>=from&&(p.premiere||"")<=t)||vodNew(p)))).sort((a,b)=>((avNew(b)?avNew(b)[1]:b.now_premiere||b.premiere)||"").localeCompare((avNew(a)?avNew(a)[1]:a.now_premiere||a.premiere)||""))}
// the year it was dubbed into Hebrew, when known (a 2020 show dubbed in 2022 counts as 2022)
/* two spellings of one person's roles on a title → one: each "/" part once, a part that another one contains ("טאדאשי" in "טאדאשי האמאדא") dropped */
function mergeRoles(a,b){const T=[];for(const x of (a+" / "+b).split(/\s*\/\s*/).map(x=>x.trim()).filter(Boolean)){const w=x.replace(/[\s'"׳״-]/g,"");if(T.some(y=>y.replace(/[\s'"׳״-]/g,"").includes(w)))continue;for(let i=T.length-1;i>=0;i--)if(w.includes(T[i].replace(/[\s'"׳״-]/g,"")))T.splice(i,1);T.push(x)}return T.join(" / ")}
function dy(p){const y=+(p.premiere||"").slice(0,4);return y&&y>=(p.y1||0)?y:p.y1}
/* the year of this person's own dub version: a later version of a show (NDG took over Dragon Ball Super) is dated by the show's last year, and a line without a version follows the person's line that has one */
/* a credit that says its own year ("תמלול (2026)" on שרק from 2001) belongs to that year, when every job on it is dated and it is later than the title (Elior 25.12) */
function roleY(x){const r=x.r||"";if(!/\(/.test(r)||!/\d{4}/.test(r))return 0;const re=/\s*\((?:מ-)?((?:19|20)\d\d)(?:-(?:19|20)\d\d)?\)\s*/,T=r.split(/\s+\/\s+/),d=T.filter(t=>re.test(t)),nm=new Set(d.map(t=>t.replace(re," ").trim()));if(!d.length||!T.every(t=>re.test(t)||nm.has(t.trim())))return 0;const y=Math.min(...d.map(t=>+t.match(re)[1]));return x.p.y1&&y>x.p.y1?y:0}
function xdy(x,L){return sinceFix(x,xdy0(x,L))}
function sinceFix(x,v){/* _since {name: year}: the year a dubber started - no credit of theirs is shown before it (a long series counts from its first season otherwise) */const s=+(((OV&&OV._since)||{})[x.n]||0);return s&&v&&v<s?s:v}
function xdy0(x,L){/* a credit whose year differs from the title's (overrides _cryear, e.g. one season dubbed later) */const cy=((OV&&OV._cryear)||{})[x.p.okey];if(cy){const v=cy[x.n+"|"+x.k]||cy[x.n];if(v==="?")return null;/* "?" = the year this credit was dubbed is unknown (not the title's) */if(v)return +v}{const v=seasY(x);if(v)return v}{const v=roleY(x);if(v)return v}const pY=q=>q.part!=null?((q.p.parts||[])[q.part]||{}).y:0;if(pY(x))return pY(x);const late=q=>q.part!=null&&q.part>0&&(q.p.parts||[]).length>1&&q.p.y2;if(late(x))return x.p.y2;if(x.part==null&&L){const o=L.find(q=>q.p===x.p&&late(q));if(o)return x.p.y2}return dy(x.p)}
var CRY={};/* per-credit dub years read from Ishim's person pages (cryears.json: {okey: {name: year}}) */
function cdy(x){return sinceFix(x,cdy0(x))}
/* a voice marked for some seasons only: the year of their first season (Elior 31.12, Shiraz: "I'm in season 2 but my page shows season 1's year") */
/* a voice's seasons in a title, for one character when marked so ("name|character"), else for all their characters ("name"); null = all seasons */
function csOf(p,n,ch){const C=p.cs||{};return (ch&&C[n+"|"+ch])||C[n]||null}
function seasY(x){const L=x.sS||(x.p.cs&&x.p.cs[x.n]);if(!L||!(x.p.seasons||[]).length)return 0;const Y=x.p.seasons.filter(s=>L.includes(s.n)&&s.y).map(s=>s.y);return Y.length?Math.min(...Y):0}
function cdy0(x){/* the year a credit was DUBBED, never the original's: a per-credit year (_cryear), the title's dub year (dubY), else its Hebrew premiere; none = unknown */const cy=((OV&&OV._cryear)||{})[x.p.okey];if(cy){const v=cy[x.n+"|"+x.k]||cy[x.n];if(v==="?")return null;/* "?" = the year this credit was dubbed is unknown (not the title's) */if(v)return +v}{const v=seasY(x);if(v)return v}{const v=roleY(x);if(v)return v}{const v=(CRY[x.p.okey]||{})[x.n];if(v)return +v}if(x.p.dubY)return +x.p.dubY;const y=+(x.p.premiere||"").slice(0,4);return y&&y>=(x.p.y1||0)?y:0}
function byDub(a,b){return (dy(b)||0)-(dy(a)||0)||(b.premiere||"").localeCompare(a.premiere||"")}
// credits added or taken off by hand in the admin page
const crSame=(c,x)=>c[0]===x[0]&&c[1]===x[1]&&(c[2]||"")===(x[2]||"")&&(x.length<4||c[3]===x[3]);
/* a credit added by hand goes with its own kind: after the last one of that kind that has a role, so it isn't left at the very end */
function crSlot(cr,row){if(row[1]==="other"&&row[2]){/* next to the people with the same job ("תרגום" under "תרגום") */let l=-1;cr.forEach((c,i)=>{if(c[1]==="other"&&c[2]===row[2]&&(c[3]??null)===(row[3]??null))l=i});if(l>=0)return l+1}let at=-1,any=-1;cr.forEach((c,i)=>{if(c[1]===row[1]&&(c[3]??null)===(row[3]??null)){any=i;if(c[2]||!row[2])at=i}});const i=row[2]?(at>=0?at:any>=0?cr.findIndex(c=>c[1]===row[1]&&(c[3]??null)===(row[3]??null))-1:-2):any;return i===-2?cr.length:i+1}
function applyCr(p,o){const keep=new Set();if(o.del){/* a line taken off and added back with another role (a season added) keeps its place */if(o.add)p.cr.forEach((c,i)=>{if(o.del.some(x=>crSame(c,x))){const r=o.add.find(x=>(MERGE[x[0]]||x[0])===c[0]&&x[1]===c[1]&&!keep.has(x));if(r){keep.add(r);p.cr[i]=r.length>3?[c[0],c[1],r[2]||"",r[3]]:c.length>3?[c[0],c[1],r[2]||"",c[3]]:[c[0],c[1],r[2]||""]/* a corrected role stays in its studio's part */}}});p.cr=p.cr.filter(c=>!o.del.some(x=>crSame(c,x)))}if(o.add)for(const x of o.add){if(keep.has(x))continue;/* already put in place of the line it corrects */const n=MERGE[x[0]]||x[0];if(p.cr.some(c=>crSame(c,x.length>3?[n,x[1],x[2],x[3]]:[n,x[1],x[2]])))continue;
  // the same person already listed without a role keeps their place in the list and gets the role
  const bare=x[2]&&p.cr.find(c=>c[0]===n&&c[1]===x[1]&&!c[2]&&(x.length<4||(c[3]??null)===(x[3]??null)));if(bare){bare[2]=x[2];continue}
  const row=x.length>3?[n,x[1],x[2]||"",x[3]]:[n,x[1],x[2]||""];p.cr.splice(crSlot(p.cr,row),0,row)}
 /* "top": [[name, kind, role]] - this person leads the others with the same job */if(o.top)for(const x of o.top){const i=p.cr.findIndex(c=>c[0]===(MERGE[x[0]]||x[0])&&c[1]===x[1]&&(c[2]||"")===(x[2]||"")),j=p.cr.findIndex(c=>c[1]===x[1]&&(c[2]||"")===(x[2]||""));if(i>j&&j>=0)p.cr.splice(j,0,p.cr.splice(i,1)[0])}
 // a role added by hand for someone already listed without one ("עדי ארד" -> "עדי ארד · סבתא"): one line, with the role
 p.cr=p.cr.filter(c=>c[2]||!p.cr.some(x=>x!==c&&x[0]===c[0]&&x[1]===c[1]&&x[2]&&(x[3]??null)===(c[3]??null)))}
// "1950-08-24" -> "24.8.1950"; a year alone stays a year
const fmtDate=v=>{const m=/^(\d{4})-(\d\d)-(\d\d)$/.exec(v||"");return m?`${+m[3]}.${+m[2]}.${m[1]}`:(v||"")};
const lifeOf=n=>LIFE.get(n)||[...LIFE.entries()].find(([k])=>MERGE[k]===n)?.[1]||null;
// a living person's age when today is their birthday, else 0
const bdayAge=n=>{const L=lifeOf(n);if(!L||!L[0]||L[0].length!==10||L[1])return 0;const d=new Date();
 return L[0].slice(5)===String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")?d.getFullYear()-+L[0].slice(0,4):0};
// confetti that falls once over the card (not shown at all with reduced motion)
const confetti=()=>{const c=["#FF8A3D","#3B82F6","#F6D365","#5ED6A5","#E8A9D0"],rnd=k=>{const v=Math.sin(k)*43758.5453;return v-Math.floor(v)};let h="";for(let i=0;i<70;i++){const x=rnd(i*12.9898)*100,y=rnd(i*78.233)*96+2,dl=(i%9)*.08,r=(i*53)%360,dur=1.1+(i%5)*.2,round=i%3===0;
 h+=`<i style="left:${x.toFixed(1)}%;top:${y.toFixed(1)}%;background:${c[i%5]};animation-delay:${dl}s;animation-duration:${dur}s;--r:${r}deg${round?";width:8px;height:8px;border-radius:50%":""}"></i>`}
 return `<span class="confetti" aria-hidden="true">${h}</span>`};
function byNew(a,b){return (b.y1||0)-(a.y1||0)||(b.premiere||"").localeCompare(a.premiere||"")}
function guessStudio(p){
 // the studio a dubbing director worked at around the same time; only a suggestion for the admin form, never shown on the site.
 // Only the director's credits within two years count, and none of the nearest ones (a year either way) may be at another studio,
 // so a director who moved studios (רועי גבע: NDG until about 2020, DubiDub after) gets no guess for the years in between
 const dirs=p.cr.filter(c=>c[1]==="director").map(c=>c[0]);let best=null;if(!p.y1)return null;
 for(const d of dirs){const cnt=new Map(),near=new Set();let of=0;
  for(const x of people.get(d)||[]){const st=x.part!=null&&x.p.parts?(x.p.parts[x.part]||{}).studio:x.p.studio;if(x.k!=="director"||!st||st.includes(", ")||x.p===p||!x.p.y1)continue;
   const dy=Math.abs(x.p.y1-p.y1);if(dy>2)continue;of++;cnt.set(st,(cnt.get(st)||0)+1);if(dy<=1)near.add(st)}
  if(near.size!==1)continue;const studio=[...near][0],n=cnt.get(studio);
  if(n>=2&&n/of>=.75&&(!best||n>best.n))best={dir:d,studio,n,of}}
 return best}

/* short links without Hebrew (Elior 29.12: an Instagram story cut a /n/קובי-ליקורמן link after "קובי").
   /a/<id>: id = FNV-1a of "n:"+name or "t:"+title key, base36 - the same for a page as long as its name stays */
const sid=s=>{let h=0x811c9dc5;for(const ch of s){h^=ch.codePointAt(0);h=Math.imul(h,0x01000193)>>>0}return h.toString(36)};
const shortOf=(k,v)=>"https://www.echodub.org/a/"+sid(k+":"+v);
let SHORT=null;function shortFind(id){if(!SHORT){SHORT=new Map();for(const n of people.keys())SHORT.set(sid("n:"+n),["n",n]);for(const o of Object.keys(MERGE||{}))if(!SHORT.has(sid("n:"+o)))SHORT.set(sid("n:"+o),["n",MERGE[o]]);for(const p of P)if(p.cr.length&&p.okey&&!SHORT.has(sid("t:"+p.okey)))SHORT.set(sid("t:"+p.okey),["t",p])}return SHORT.get(id)}
function shortHere(){const path=decodeURIComponent(location.pathname),seg=path.split("/").filter(Boolean);
 if(seg[0]==="n"){const n=NBY.get(seg.slice(1).join("/"))||($("#view h1")?.textContent||"").trim();if(people.has(n))return shortOf("n",n)}
 if(seg[0]==="p"){const p=SLUG.get(seg[1]);if(p&&p.okey)return shortOf("t",p.okey)}
 return location.href}
function shareBtn(text){return `<button type="button" class="btn share" data-share="${esc(text)}"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3M7 8l5-5 5 5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>שיתוף</button><span class="sr" role="status" data-share-st></span>`}
document.addEventListener("click",async e=>{const b=e.target.closest("[data-share]");if(!b)return;const st=b.nextElementSibling,url=shortHere(),text=b.dataset.share;
 if(navigator.share){try{await navigator.share({title:document.title,text,url});return}catch(err){if(err&&err.name==="AbortError")return}}/* QA 29.12: a share sheet that fails falls back to copying, with a visible "copied" */
 try{await navigator.clipboard.writeText(url);st.textContent="הקישור הועתק";b.lastChild.textContent="הקישור הועתק";setTimeout(()=>{b.lastChild.textContent="שיתוף";st.textContent=""},2500)}catch(err){prompt("העתיקו את הקישור:",url)}});
// suggestions while typing in the search box (an accessible combobox)
function suggest(){const inp=$("#q"),box=$("#sug");if(!inp||!box||!P)return;let act=-1,items=[],timer=0;
 const close=()=>{box.hidden=true;box.innerHTML="";inp.setAttribute("aria-expanded","false");inp.removeAttribute("aria-activedescendant");act=-1;items=[]};
 const mark=i=>{act=i;box.querySelectorAll("[role=option]").forEach((o,j)=>o.setAttribute("aria-selected",j===i?"true":"false"));if(i>=0){inp.setAttribute("aria-activedescendant","sug-"+i);box.querySelector("#sug-"+i).scrollIntoView({block:"nearest"})}else inp.removeAttribute("aria-activedescendant")};
 const open=()=>{const qs=inp.value.trim(),q=tkey(qs);if(q.length<2){close();$("#sug-st").textContent="";return}
  const T=P.filter(p=>(p.cr.length||p.now)&&(tkey(p.title).includes(q)||tkey(p.orig).includes(q)||(p.aka||[]).some(x=>tkey(x).includes(q)))).sort((a,b)=>(tkey(b.title).startsWith(q)-tkey(a.title).startsWith(q))||byNew(a,b)).slice(0,5).map(p=>({u:pl(p.id),t:p.title,s:[p.kind!=="אחר"?p.kind:"",p.y1||""].filter(Boolean).join(" · "),img:p.poster,k:"כותר"}));
  const N=[...people.keys()].filter(n=>tkey(n).includes(q)||akaOf(n).some(a=>tkey(a).includes(q))).sort((a,b)=>tkey(b).startsWith(q)-tkey(a).startsWith(q)).slice(0,3).map(n=>({u:nl(n),t:n,s:nP(new Set(people.get(n).map(x=>x.p)).size),k:"אדם"}));
  const H=chanIndex().filter(([c])=>tkey(c).includes(q)).slice(0,2).map(([c,n])=>({u:tvl(c),t:c,s:n+" כותרים",k:"ערוץ"}));
  const S=[...studios.keys()].filter(st=>tkey(st).includes(q)||tkey(STEN[st]||"").includes(q)||tkey(ST_WAS[st]||"").includes(q)).sort((a,b)=>studios.get(b).length-studios.get(a).length).slice(0,2).map(st=>({u:"/s/"+encodeURIComponent(st),t:st,s:studios.get(st).length+" כותרים",k:"אולפן"}));
  const C=[];for(const p of P){if(C.length>=2)break;for(const c of p.cr)if(c[2]&&VOICE.includes(c[1])&&tkey(c[2]).startsWith(q)){C.push({u:pl(p.id),t:c[2],s:c[0]+" · "+p.title,k:"דמות",ci:chImg(p,c[2])||chImgKey(chKeyOf(c[2]),c[0],p,c[2])});break}}
  items=[...H.filter(x=>tkey(x.t).startsWith(q)),...S.filter(x=>tkey(x.t).startsWith(q)),...T,...N,...H.filter(x=>!tkey(x.t).startsWith(q)),...S.filter(x=>!tkey(x.t).startsWith(q)),...C,{u:"/search?q="+encodeURIComponent(qs),t:"כל התוצאות עבור "+qs,s:"",k:"חיפוש"}];
  box.innerHTML=items.map((x,i)=>`<li role="option" id="sug-${i}" aria-selected="false" data-u="${esc(x.u)}">${x.k==="כותר"?(x.img?`<img class="sg-i sg-p" src="${esc(x.img)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'sg-i sg-p sg-ph'}))">`:`<span class="sg-i sg-p sg-ph" aria-hidden="true"></span>`):x.k==="אדם"?`<span class="sg-i" aria-hidden="true">${av(x.t)}</span>`:(x.k==="אולפן"||x.k==="ערוץ")?(LOGO[x.t]?`<span class="sg-i sg-lg${/[?&]d=1/.test(LOGO[x.t])?" dk":""}" aria-hidden="true"><img src="${esc(LOGO[x.t])}" alt=""></span>`:(x.k==="ערוץ"?`<span class="sg-i sg-ic" aria-hidden="true"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8"/></svg></span>`:`<span class="sg-i sg-ic" aria-hidden="true"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg></span>`)):x.k==="דמות"?(x.ci?`<img class="sg-i sg-c" src="${esc(x.ci)}" alt="" loading="lazy" referrerpolicy="no-referrer">`:`<span class="sg-i sg-c sg-ph" aria-hidden="true"></span>`):`<span class="sg-i sg-q" aria-hidden="true">⌕</span>`}<span class="vh">${x.k}: </span><span class="sg-l"><span class="sg-t"><bdi dir="auto">${esc(x.t)}</bdi></span>${x.s?`<span class="sg-s"><bdi dir="auto">${esc(x.s)}</bdi></span>`:""}</span></li>`).join("");
  box.hidden=false;inp.setAttribute("aria-expanded","true");act=-1;$("#sug-st").textContent=(items.length-1)?((items.length-1)===1?"הצעה אחת":(items.length-1)+" הצעות")+". חיצים למעלה ולמטה לבחירה.":"אין הצעות"};
 inp.addEventListener("input",()=>{clearTimeout(timer);timer=setTimeout(open,120)});
 inp.addEventListener("keydown",e=>{if(box.hidden){if(e.key==="ArrowDown"&&inp.value.trim()){open();e.preventDefault()}return}
  if(e.key==="ArrowDown"){mark((act+1)%items.length);e.preventDefault()}else if(e.key==="ArrowUp"){mark(act<=0?items.length-1:act-1);e.preventDefault()}
  else if(e.key==="Escape"){close();e.preventDefault()}else if(e.key==="Enter"&&act>=0){e.preventDefault();const u=items[act].u;close();inp.blur();go(u)}});
 box.addEventListener("mousedown",e=>e.preventDefault());
 box.addEventListener("click",e=>{const o=e.target.closest("[role=option]");if(!o)return;const u=o.dataset.u;close();inp.blur();go(u)});
 inp.addEventListener("blur",()=>setTimeout(close,150));
 document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!box.hidden)close()})}
function crN(n){return n===1?"קרדיט אחד":n.toLocaleString("he-IL")+" קרדיטים"}
function fixDir(root){const he=/[\u0590-\u05FF]/,la=/[A-Za-z]/;
 root.querySelectorAll("a,dd,.t,.s,.tag,.rl,.chip,h1,h2,p,span,bdi").forEach(el=>{if(el.children.length)return;const t=el.textContent;if(la.test(t)&&!he.test(t))el.dir="auto"});
 root.querySelectorAll("option").forEach(o=>{if(/[A-Za-z]/.test(o.textContent)&&!/[\u0590-\u05FF]/.test(o.textContent))o.textContent="\u200E"+o.textContent+"\u200E"})}
function prodSub(p){return [p.kind!=="אחר"?p.kind+(p.work==="live"?" לייב אקשן":""):"",yrs(p)?yrsH(p):"",p.platform?`<bdi dir="rtl">${p.platform.split(/,\s*/).map(x=>`<bdi dir="auto">${esc(x)}</bdi>`).join(", ")}</bdi>`:""].filter(Boolean).join(" · ")}

// admin changes (photos, posters, edits) are read straight from the repository, so they show without waiting for a new deploy
const RAW="https://raw.githubusercontent.com/Elior-sasi/echodub/main/public/";
let PH={},OV={},MERGE={},LOGO={},CHA={},CHM={},KF={},WIKI={};
/* a person's nickname ("בבויה"): overrides _aka {name:[nicknames]}, shown under the name and found by search */
const akaOf=n=>((OV&&OV._aka)||{})[n]||[];
/* a bigger copy of the same poster from its own source (TMDB size, wiki scaling); other hosts unchanged */
const HI=(u,w)=>!u?u:/image\.tmdb\.org\/t\/p\/w\d+\//.test(u)?u.replace(/\/t\/p\/w\d+\//,"/t/p/"+(w>=780?"w780":"w500")+"/"):/scale-to-width-down\/\d+/.test(u)?u.replace(/scale-to-width-down\/\d+/,"scale-to-width-down/"+w):u;
const STHE={"Videofilm International": "וידאופילם אינטרנשיונל", "DubiDub Studios": "דאבי דאב", "Dub Studios": "אולפני דאב תל אביב", "Elrom Studios": "אולפני אלרום", "Tomitoot Productions": "תומיתות הפקות", "Ullman Media": "אולמן מדיה", "Raz Films Ltd.": "סרטי רז", "Ulpaneto Ltd.": "אולפני אולפנטו", "Kobi Eshel Productions": "קובי אשל הפקות", "Kolinor Studios": "אולפני קולינור", "Israeli Educational Television": "הטלוויזיה החינוכית", "Jaffa Sound Arts": "יפו לאמנויות הקול", "Tzolelet Studios": "אולפני צוללת"},STEN=Object.fromEntries(Object.entries(STHE).map(([a,b])=>[b,a]));
const PLHE={"Luli TV":"לולי","Luli":"לולי","חינוכית 23":"חינוכית"};
/* the Educational channel is "כאן חינוכית" from 2019 on (it joined Kan in 2018) */
const plYear=(c,y)=>c==="חינוכית"&&y>=2019?"כאן חינוכית":c;
const heLogos=()=>{for(const M of [STHE,PLHE])for(const k in M)if(LOGO[k]&&!LOGO[M[k]])LOGO[M[k]]=LOGO[k];genLogos()};
/* a channel or studio with no logo of its own gets the generic TV set / microphone */
function genLogos(){if(!Object.keys(LOGO).length||typeof P==="undefined"||!P||!P.length)return;for(const [c] of chanIndex())if(!LOGO[c])LOGO[c]=RAW+"logos/gen-tv.png?v=1&d=1";for(const st of studios.keys())if(!LOGO[st])LOGO[st]=RAW+"logos/gen-studio.png?v=1&d=1"}

let readyRes;const READY=new Promise(r=>readyRes=r);const onAdmin=()=>location.pathname.startsWith("/admin");
async function init(){
 if(location.hash.startsWith("#/"))history.replaceState(null,"",location.hash.slice(1)); // old links with # keep working
 if(onAdmin())admin(new URLSearchParams(location.search)); // the admin page doesn't wait for the whole database
 fetch(RAW+"wiki.json?t="+FRESH()).then(r=>r.ok?r.json():{}).then(j=>{WIKI={};for(const k in j||{})if(j[k])WIKI[k]=j[k];if(Object.keys(WIKI).length&&LOADED&&!onAdmin()&&/^\/n\//.test(location.pathname))reRoute()}).catch(()=>{});
 Promise.all(["charauto.json","charimgs.json","facts.json","episodes.json","openings.json","pfacts.json"].map(f=>fetch(RAW+f+"?t="+FRESH()).then(r=>r.ok?r.json():{}).catch(()=>({})))).then(([a,m,fx,ep,op,pf])=>{PFACTS=pf||{};CHA=a||{};FACTS=fx||{};EPS=ep||{};OPS=op||{};for(const k in OPS){const L=[].concat(OPS[k]||[]),T=L.filter(e=>e&&e.tr);if(T.length)TRS[k]=T[0];OPS[k]=L.filter(e=>e&&!e.tr&&!e.dup)/* dup = the same opening is on R2 (Elior 28.12) */}CHM={};for(const k in m||{})CHM[tkey(k)]=RAW+String(m[k]).replace(/^\//,"");if((Object.keys(CHA).length||Object.keys(CHM).length)&&!onAdmin()&&LOADED)reRoute()});
 fetch(RAW+"logos.json?t="+FRESH()).then(r=>r.ok?r.json():{}).then(j=>{LOGO={};for(const k in j||{})LOGO[k]=RAW+String(j[k]).replace(/^\//,"");heLogos();if(Object.keys(LOGO).length&&!onAdmin()&&LOADED)reRoute()}).catch(()=>{});
 fetch(RAW+"cryears.json?t="+FRESH()).then(r=>r.ok?r.json():{}).then(j=>{CRY=j||{};if(Object.keys(CRY).length&&!onAdmin()&&LOADED&&/^\/n\//.test(location.pathname))reRoute()}).catch(()=>{});
 fetch(RAW+"kf.json?t="+FRESH()).then(r=>r.ok?r.json():{}).then(j=>{KF=j||{};if(Object.keys(KF).length&&!onAdmin()&&LOADED&&/^\/n\//.test(location.pathname))reRoute()}).catch(()=>{});
 fetch(RAW+"photos.json?t="+FRESH()).then(r=>r.ok?r.json():{}).then(j=>{PH=j||{};phMerge();for(const k in PH)if(!/^(https?:|data:)/.test(PH[k]))PH[k]=RAW+PH[k].replace(/^\//,"");if(Object.keys(PH).length&&!onAdmin()&&LOADED)reRoute()}).catch(()=>{});
 try{const ovP=fetch(RAW+"overrides.json?t="+FRESH()).then(r=>r.ok?r.json():{}).catch(()=>({}));D=await fetch(RAW+"data.json").then(r=>{if(!r.ok)throw 0;return r.json()}).catch(()=>fetch("/data.json").then(r=>r.json()))/* from GitHub first, so visits don't use up the site host's monthly transfer (Elior 26.12); the site's own copy if GitHub fails */;if(D.v===2){const N=D.names,K=D.kinds;for(const p of D.prods){p.cr=p.cr.map(c=>{const r=(c[2]||"").replace(/\(פרקים (\d+)\)/g,"(פרק $1)").replace(/\/\s*\//g,"/").replace(/\s+\/(?=\S)/g," / ");return c.length>3?[N[c[0]],K[c[1]],r,c[3]]:[N[c[0]],K[c[1]],r]});{const seen=new Set();p.cr=p.cr.filter(c=>{if(JUNK_N.has(c[0]))return false;const k=c[0]+"|"+c[1]+"|"+c[2];if(seen.has(k))return false;seen.add(k);return true})}const s=p.poster;if(s)p.poster=s[0]==="t"?"https://image.tmdb.org/t/p/w342"+s.slice(1):s[0]==="w"?"https://static.wikia.nocookie.net/"+s.slice(1):s;if(/movieland\.co\.il\/cache\//.test(p.poster||"")&&!/\.(jpe?g|png|webp)$/i.test(p.poster))p.poster=""/* movieland's grey "no picture" box */;for(const k of["title","base","variant","orig","plot","len","type","kind","studio","platform"])if(p[k]==null)p[k]="";p.platform=vodOne(p.platform);for(const k of["genres","channels"])if(!p[k])p[k]=[];}D.prods.forEach((p,i)=>{p.id=i})/* links go by position: an id saved in the data can be off after a title was merged away */;D.src=[]}SLUG=buildSlugs(D.prods);LIFE=new Map();if(D.life)for(const [i,v] of Object.entries(D.life))LIFE.set(D.names[+i],v);OV=await ovP;MERGE=OV._people||{};phMerge();for(const [n,v] of Object.entries(OV._life||{}))LIFE.set(n,v);/* birth / death dates fixed by hand (Elior) */for(const p of D.prods)for(const c of p.cr)if(MERGE[c[0]])c[0]=MERGE[c[0]];/* two spellings of one name, now the same person: one credit */for(const p of D.prods){const seen=new Set();p.cr=p.cr.filter(c=>{const k=c[0]+"|"+c[1]+"|"+c[2]+"|"+(c[3]??"");if(seen.has(k))return false;seen.add(k);return true})}{/* a job that isn't directing / producing, filed under them by a source ("תרגום", "מיקס"...): shown under תפקידים נוספים (Elior 24.12) */const RECL=/^(תרגום|מיקס|טכנאי|עריכת|נוסח עברי|ליהוק)/;for(const p of D.prods)for(const c of p.cr)if((c[1]==="director"||c[1]==="producer")&&RECL.test(c[2]||""))c[1]="other"}for(const p of D.prods)p.okey=p.title+"|"+(p.y1||"");{const have=new Set(D.prods.map(p=>p.okey));for(const k of Object.keys(OV)){if(k[0]==="_"||have.has(k))continue;const [t,y]=k.split("|"),c=D.prods.filter(p=>p.title===t||(p.aka||[]).includes(t)),m=c.length===1?c:c.filter(p=>String(p.premiere||"").slice(0,4)===y);if(m.length===1&&!OV[m[0].okey])OV[m[0].okey]=OV[k]}}/* an edit saved before the title's year changed (a dub year found later) still finds its title */for(const p of D.prods){const o=OV[p.okey];if(!o)continue;if("platform" in o){p.platform=o.platform||"";p.channels=o.platform?o.platform.split(/\s*,\s*/):[]}if("studio" in o)p.studio=(o.studio||"").split(/\s*,\s*/).map(x=>STUDIO_SAME[x]||x).filter((x,i,l)=>x&&l.indexOf(x)===i).join(", ");if(o.kind)p.kind=o.kind;for(const k of["type","len","eps","work"])if(o[k])p[k]=String(o[k]);if(o.orig)p.orig=o.orig;if(o.dist)p.dist=o.dist;if(o.distEn)p.distEn=o.distEn;if("y1" in o)p.y1=o.y1;if(o.dubY)p.dubY=+o.dubY;if("y2" in o)p.y2=o.y2;if(o.eps)p.eps=String(o.eps);if(Array.isArray(o.seasons))p.seasons=o.seasons;if(o.cs&&typeof o.cs==="object")p.cs=o.cs;if("ongoing" in o)p.ongoing=!!o.ongoing;if(Array.isArray(o.genres))p.genres=o.genres;if(o.tposter)p.poster="https://image.tmdb.org/t/p/w342"+o.tposter;if(o.poster)p.poster=/^https:\/\//.test(o.poster)?o.poster:RAW+o.poster.replace(/^\//,"");if(o.noposter&&!o.poster)p.poster="";if(o.nocin)p.nocin=1;/* went straight to a streaming service, no cinema run (Elior 28.12: the Disney+ "יומנו של חנון" films) */if(o.trailer)p.trailer={id:o.trailer,ch:"",th:o.trailerTh||""};applyCr(p,o);if(Object.keys(o).some(k=>k!=="add"&&k!=="del"))p.edited=true}{const RECL2=/^(תרגום|מיקס|טכנאי|עריכת|נוסח עברי|ליהוק)/;for(const p of D.prods)for(const c of p.cr)if((c[1]==="director"||c[1]==="producer")&&RECL2.test(c[2]||""))c[1]="other"}/* also credits added in the admin page */for(const p of D.prods){/* Vimeo is where a clip was posted, not a broadcaster (Elior 25.12) */if(/vimeo/i.test(p.platform||"")){p.platform=p.platform.split(/\s*,\s*/).filter(x=>!/^vimeo$/i.test(x)).join(", ");if(Array.isArray(p.channels))p.channels=p.channels.filter(x=>!/^vimeo$/i.test(x))}}}catch(e){$("#view").innerHTML='<p role="alert">לא הצלחנו לטעון את המאגר. נסו לרענן את הדף.</p>';return}
 P=D.prods;{/* titles removed by hand (overrides _tdrop "title|y1") are gone at once, before the nightly update drops them */const TD=new Set(OV._tdrop||[]);if(TD.size){P=D.prods=P.filter(p=>!TD.has(p.title+"|"+(p.y1||"")));P.forEach((p,i)=>{p.id=i})/* ids are positions: a dropped title moved the ones after it (31.12: /new broke after a delete) */}}{/* two entries of the same title (admin "איחוד כותרים"): credits move to the kept one, the other one's address leads there */const TM=OV._tmerge||{};for(const fk in TM){const f=P.find(p=>p.slug===fk),t=P.find(p=>p.slug===TM[fk]);if(!f||!t||f===t)continue;const seen=new Set(t.cr.map(c=>c[0]+"|"+c[1]+"|"+c[2]));for(const c of f.cr){const k=c[0]+"|"+c[1]+"|"+c[2];if(seen.has(k))continue;/* the same person in the same job already there (Kobi 28.12: "טאדאשי" next to "טאדאשי האמאדא"): one line, every name of the role once, the fuller spelling kept */const o=t.cr.find(x=>x[0]===c[0]&&x[1]===c[1]&&x[3]==null&&c[3]==null);if(o){o[2]=mergeRoles(o[2]||"",c[2]||"");seen.add(k);continue}seen.add(k);t.cr.push(c)}for(const k of["poster","studio","platform","plot","orig"])if(!t[k]&&f[k])t[k]=f[k];if(f.title!==t.title&&!(t.aka||[]).includes(f.title))(t.aka=t.aka||[]).push(f.title)/* found by the merged entry's name too ("6 גיבורים") */;f.cr=[];f.now=false;f.mergedInto=t}}/* two dubs that came mixed in one entry, split into versions by name (overrides title.split = {parts:[{channel,studio,eps,y}], by:{name: part index}}; קסם של הורים, Elior 30.12) */for(const p of P){const sp=((OV[p.okey]||{}).split);if(!sp||!Array.isArray(sp.parts)||sp.parts.length<2||(p.parts&&p.parts.length))continue;p.parts=sp.parts.map(q=>({channel:q.channel||"",studio:q.studio||"",eps:q.eps||"",y:q.y||0}));p.cr=p.cr.map(c=>[c[0],c[1],c[2]||"",+((sp.by||{})[c[0]])||0])}
 /* one dub kept as two versions on one page (overrides _tparts {from slug: {to, note}}, e.g. כרמן סן דיאגו 1995 + the 2005 partial re-dub, Elior 28.12): the credits stay apart, each under its own version button */{const TP=OV._tparts||{};for(const fk in TP){const v=typeof TP[fk]==="string"?{to:TP[fk]}:TP[fk],f=P.find(p=>p.slug===fk),t=P.find(p=>p.slug===v.to);if(!f||!t||f===t||!f.cr.length)continue;const lab=p=>({channel:(p.channels||[]).join(", ")||p.platform||"",studio:p.studio||"",y:p.y1||0});if(!t.parts||!t.parts.length){t.parts=[{...lab(t),eps:t.y1?(t.y2&&t.y2!==t.y1?t.y1+"-"+t.y2:String(t.y1)):"",...(v.note0?{eps:v.note0}:{})}];t.cr=t.cr.map(c=>c[3]==null?[c[0],c[1],c[2]||"",0]:c)}const i=t.parts.length;t.parts.push({...lab(f),eps:(f.y1?String(f.y1):"")+(v.note?" - "+v.note:"")});for(const c of f.cr)t.cr.push([c[0],c[1],c[2]||"",i]);for(const k of["poster","plot","orig"])if(!t[k]&&f[k])t[k]=f[k];if(f.y1&&(!t.y2||f.y1>t.y2))t.y2=f.y1;/* the newer dub's name as the page title, the older one under it as "שודרה בעבר בשם" (overrides _tparts.name, Elior 30.12 option ב) */if(v.name&&v.name!==t.title){(t.was=t.was||[]).push(t.title);(t.aka=t.aka||[]).push(t.title);t.title=v.name}if(f.studio){const S=(t.studio||"").split(", ").filter(Boolean);for(const x of f.studio.split(", "))if(!S.includes(x))S.push(x);t.studio=S.join(", ")}if(f.title!==t.title&&!(t.aka||[]).includes(f.title))(t.aka=t.aka||[]).push(f.title)/* found by the merged entry's name too ("6 גיבורים") */;f.cr=[];f.now=false;f.mergedInto=t}}if(D.updated){const u=D.updated.split("-");$("#upd").textContent="עודכן לאחרונה: "+u[2]+"."+u[1]+"."+u[0]}
 {const hp=(x,y)=>x?[...new Set(x.split(/\s*,\s*/).map(c=>plYear(PLHE[c]||c,y)))].join(", "):x;for(const p of P){p.platform=hp(p.platform,p.y1||0);if(p.channels)p.channels=[...new Set(p.channels.map(c=>plYear(PLHE[c]||c,p.y1||0)))];if(p.parts)for(const q of p.parts)if(q&&q.channel)q.channel=PLHE[q.channel]||q.channel}}
 {const hs=x=>x?x.split(", ").filter(st=>st!=="Zoom Toon").map(st=>STHE[st]||st).join(", "):x;for(const p of P){if(p.studio&&p.studio.includes("Zoom Toon")&&!(p.platform||"").includes("Zoom Toon"))p.platform=(p.platform?p.platform+", ":"")+"Zoom Toon";p.studio=hs(p.studio);if(p.parts){const pls=new Set(String(p.platform||"").split(/\s*,\s*/).concat(p.channels||[],["Zoom Toon"]).map(x=>x.toLowerCase()));for(const q of p.parts)if(q&&q.studio){/* a "part" named after a channel (KIDZ / Zoom Toon) is that channel's version, not a studio */if(!q.channel&&pls.has(q.studio.toLowerCase())){q.channel=PLHE[q.studio]||q.studio;q.studio=""}else q.studio=hs(q.studio)}}}}
 {/* a studio that changed its name (Elior 28.12, design ב): one studio page; a title shows the name the studio had that year; a title from both times shows the new name with the old one beside it */for(const r of ST_RENAME)for(const p of P){if(!p.studio)continue;const S=p.studio.split(", "),y=p.y1||0;const ho=S.includes(r.old),hn=S.includes(r.now);let T=S;if(ho&&hn){T=S.filter(x=>x!==r.old);(p.stWas=p.stWas||{})[r.now]=r.old}else if(ho||hn){/* the name it had on the title's date: the premiere day when known, else the year; a title from the year of the change with no day keeps what its source says */const fy=+r.from.slice(0,4),pd=/^\d{4}-\d\d-\d\d/.test(p.premiere||"")?p.premiere.slice(0,10):"";let nw=pd?pd>=r.from:y>fy?true:y&&y<fy?false:null;if(y&&y<r.since)nw=null;if(nw===true)T=S.map(x=>x===r.old?r.now:x);else if(nw===false)T=S.map(x=>x===r.now?r.old:x)}p.studio=T.join(", ")}}
 {const RF=Object.entries(OV._roles||{}),RX=OV._rolefix||{};if(RF.length||Object.keys(RX).length)for(const p of P)for(const c of p.cr){if(!c[2])continue;let r=c[2];for(const [f,t] of RF)r=r.split(f).join(t);const fx=Object.assign({},RX["*"]||{},RX[p.title.split(/[\s:\-]+/)[0]]||{});c[2]=[...new Set(r.split(/\s*\/\s*/).map(x=>fx[x.trim()]||x.trim()))].join(" / ")}}
 for(const p of P){
  const k=tkey(p.base);if(!byBase.has(k))byBase.set(k,[]);byBase.get(k).push(p);
  if(p.studio)for(const st0 of p.studio.split(", ")){const st=ST_NOW[st0]||st0;if(!studios.has(st))studios.set(st,[]);if(!studios.get(st).includes(p))studios.get(st).push(p)}
  for(const c of p.cr){if(!people.has(c[0]))people.set(c[0],[]);people.get(c[0]).push({p,n:c[0],k:c[1],r:c[2],part:c[3]})}
 }
 for(const n of people.keys()){let s=nameSlug(n),k=s,i=2;while(NBY.has(k))k=s+"-"+i++;NBY.set(k,n);NSL.set(n,k)}
 buildChars();genLogos();
 LOADED=true;readyRes();suggest();if(!onAdmin())route();
}
function setNav(){const h=decodeURI(location.pathname)+location.search;document.querySelectorAll("nav.main a, nav.tabs a").forEach(a=>{const on=a.getAttribute("href")===h||(a.getAttribute("href")!=="/"&&h.startsWith(a.getAttribute("href")));on?a.setAttribute("aria-current","page"):a.removeAttribute("aria-current")})}
function fixStats(root){root.querySelectorAll("dl.stats").forEach(dl=>{const kids=[...dl.children],narrow=kids.filter(k=>!k.classList.contains("wide"));
 if(narrow.length%2)narrow[narrow.length-1].classList.add("wide");kids.filter(k=>k.classList.contains("wide")&&!k.classList.contains("top")).forEach(k=>dl.appendChild(k))})}/* "top" stays first (birth date on a person page) */
/* keeps the version buttons at the same height on the screen, also while the new poster loads; lets go as soon as the reader scrolls */
function holdAt(nv,k){let on=true;const fix=()=>{if(!on||!nv.isConnected)return;const d=nv.getBoundingClientRect().top-k.vt;if(Math.abs(d)>.5)window.scrollBy(0,d)},off=()=>{on=false;["touchstart","wheel","keydown"].forEach(t=>window.removeEventListener(t,off))};
 nv.scrollLeft=k.vl;const c=nv.querySelector("[aria-current]");if(c){c.classList.toggle("nofv",!!k.tap);c.focus({preventScroll:true})}
 fix();requestAnimationFrame(fix);const h=nv.closest(".hero")||nv.parentElement;h.querySelectorAll("img").forEach(i=>i.complete||i.addEventListener("load",fix,{once:true}));["touchstart","wheel","keydown"].forEach(t=>window.addEventListener(t,off,{passive:true}));[120,400,900].forEach(t=>setTimeout(fix,t));setTimeout(off,2500)}
/* page look (Elior 1.1.2027): the hero's picture lights the page top; the title size follows its length */
function heroLook(v){try{v.style.removeProperty("--pbg");const z=v.querySelector(".hero .zoom"),b=z&&z.style.getPropertyValue("--pbg");if(b)v.style.setProperty("--pbg",b);const h=v.querySelector(".hero h1");if(h)h.style.setProperty("--len",Math.min(h.textContent.trim().length,40))}catch(e){}}
function render(html,title){const v=$("#view");document.documentElement.classList.remove("ptint");v.innerHTML=html;heroLook(v);setTimeout(()=>{try{admOrganize()}catch(e){console.error(e)}try{inlineEdit()}catch(e){console.error(e)}try{admView()}catch(e){console.error(e)}try{bioShow()}catch(e){console.error(e)}try{meCard()}catch(e){console.error(e)}try{kfHint()}catch(e){console.error(e)}},0);if(!KEEP){v.classList.remove("fi");void v.offsetWidth;v.classList.add("fi")}fixDir(v);fixStats(v);document.title=(title?title+" - ":"")+"אקודאב";setNav();{/* the canonical link and og:url follow the page shown: iPhone's share sheet sends the canonical address, so after moving inside the site it shared the first page opened (Elior 27.12: The Boys was shared as Wizards of Waverly Place) */const u=location.origin+location.pathname+location.search;let c=document.querySelector('link[rel="canonical"]');if(!c){c=document.createElement("link");c.rel="canonical";document.head.appendChild(c)}c.href=u;const ou=document.querySelector('meta[property="og:url"]');if(ou)ou.content=u;const ot=document.querySelector('meta[property="og:title"]');if(ot)ot.content=document.title}if(KEEP){const k=KEEP;KEEP=null;const nv=k.vt!=null&&v.querySelector(".vsw");if(nv){holdAt(nv,k);return}window.scrollTo(0,k.y);requestAnimationFrame(()=>window.scrollTo(0,k.y));const r=v.querySelector(".yrs");if(r){const on=k.f&&r.querySelector('[aria-pressed="true"]');if(on)on.focus({preventScroll:true});r.scrollLeft=k.sl;requestAnimationFrame(()=>{r.scrollLeft=k.sl;window.scrollTo(0,k.y)})}return}{const r=v.querySelector(".yrs"),on=r&&r.querySelector('[aria-pressed="true"]');if(on&&on!==r.firstElementChild)requestAnimationFrame(()=>{r.scrollLeft+=on.getBoundingClientRect().left-r.getBoundingClientRect().left-(r.clientWidth-on.offsetWidth)/2})}const m=$("#main");m.focus({preventScroll:true});window.scrollTo(0,0)}
function route(){
 if(!LOADED)return; /* before the data is in, keep the prerendered page or skeleton - never a passing "not found" */
 if(!location.pathname.startsWith("/search"))$("#q").value="";
 const path=decodeURIComponent(location.pathname||"/");const prm=new URLSearchParams(location.search);const seg=path.split("/").filter(Boolean);
 try{
 if(!seg.length)return home();
 if(seg[0]==="a"&&seg[1]){const hit=shortFind(seg[1]);if(hit){history.replaceState(null,"",(hit[0]==="n"?nl(hit[1]):pl(hit[1].id))+location.search);return route()}throw 0}
 if(seg[0]==="p"){let p=SLUG.get(seg[1]);if(!p&&/^\d+$/.test(seg[1])&&P[+seg[1]]){p=P[+seg[1]];history.replaceState(null,"","/p/"+encodeURIComponent(p.slug)+location.search)}if(!p)throw 0;if(p.mergedInto){p=p.mergedInto;history.replaceState(null,"","/p/"+encodeURIComponent(p.slug)+location.search)}return prod(p.id)}
 if(seg[0]==="n"){const s=seg.slice(1).join("/");let n=NBY.get(s)||s;if(!people.has(n)){const old=Object.keys(MERGE).find(k=>nameSlug(k)===s||k===s);if(old){n=MERGE[old];history.replaceState(null,"",nl(n)+location.search)}}return person(n,prm)}
 if(seg[0]==="c")return compare(seg.slice(1).join("/"));
 if(seg[0]==="ch")return character(seg.slice(1).join("/"));
 if(seg[0]==="s")return studio(seg.slice(1).join("/"));if(seg[0]==="d")return distPage(seg.slice(1).join("/"));if(seg[0]==="tv")return chanPage(seg.slice(1).join("/"));
 if(seg[0]==="search")return search(prm.get("q")||"");
 if(seg[0]==="browse")return browse(prm);
 if(seg[0]==="new")return newest();
 if(seg[0]==="voices")return voices(prm);if(seg[0]==="directors")return directors();
 if(seg[0]==="about")return about();
 if(seg[0]==="accessibility"||seg[0]==="privacy"||seg[0]==="terms")return legal(seg[0]);
 if(seg[0]==="follow")return follow(prm);
 if(seg[0]==="fix")return fix(prm);
 if(seg[0]==="admin")return admin(prm);
 if(seg[0]==="kf")return kfPage(prm);
 if(seg[0]==="me")return seg[1]==="doc"?meDoc(prm):mePage(prm);
 }catch(e){console.error(e)}
 notFound(seg)
}
/* a broken link: guess what was meant from the words in the address */
/* "הפקה אחת", "שתי הפקות", "5 הפקות" */
const nP=n=>n===1?"הפקה אחת":n===2?"שתי הפקות":n.toLocaleString("he-IL")+" הפקות";
/* when a streaming service started in Israel: its page counts years from then, not from the oldest dub it carries */
const PL_START={"Disney+":2022,"HBO Max":2026,"נטפליקס":2016,"Amazon Prime Video":2016};
function notFound(seg){
 const raw=decodeURIComponent(seg.slice(-1)[0]||"").replace(/-\d{4}(-\d+)?$/,"").replace(/[-_+]+/g," ").trim(),q=tkey(raw);
 const bg=s=>{const o=new Set();for(let i=0;i<s.length-1;i++)o.add(s.slice(i,i+2));return o},Q=bg(q);
 const sim=s=>{const k=tkey(s);if(!k||!q)return 0;if(k===q)return 2;if(k.includes(q)||q.includes(k))return 1.2;const B=bg(k);let n=0;for(const x of Q)if(B.has(x))n++;return 2*n/((Q.size+B.size)||1)};
 const top=(L,f)=>L.map(x=>[x,f(x)]).filter(x=>x[1]>=.62).sort((a,b)=>b[1]-a[1]).slice(0,6).map(x=>x[0]);
 /* a person link suggests people, a title link suggests titles (QA 29.12) */const kind=seg[0];const T=q.length>1&&kind!=="n"?top(P.filter(p=>p.cr.length),p=>Math.max(sim(p.title),sim(p.orig||""))):[],N=q.length>1&&kind!=="p"?top([...people.keys()],sim):[];
 render(`<div class="stack"><h1>הדף לא נמצא</h1><p class="muted">ייתכן שהקישור ישן או שהשם השתנה.</p>
 ${T.length+N.length?`<section class="sec" aria-labelledby="nf-h"><h2 id="nf-h">אולי התכוונתם ל:</h2>
 ${T.length?`<div class="rows">${T.map(p=>`<div class="row"><div class="rowl">${pst(p,1)}<div class="l"><span class="t">${prodLink(p)}</span><span class="s">${prodSub(p)}</span></div></div></div>`).join("")}</div>`:""}
 ${N.length?`<div class="chips">${N.map(n=>`<a class="btn" href="${nl(n)}">${esc(n)}</a>`).join("")}</div>`:""}</section>`:""}
 <div class="chips">${raw?`<a class="btn pri" href="/search?q=${encodeURIComponent(raw)}">חיפוש: <bdi>${esc(raw)}</bdi></a>`:""}<a class="btn" href="/">חזרה לדף הבית</a></div></div>`,"הדף לא נמצא")
}

/* not out yet = in "בקרוב בדיבוב", not here (Elior 26.12) */const notYet=p=>{if(p.now)return false/* already in cinemas (early screenings) before its premiere date: out */;const t=new Date().toISOString().slice(0,10);return p.premiere?String(p.premiere)>t:(p.y1||0)>+t.slice(0,4)};
/* newest first: latest year, then the exact date where one is known (premiere), so a December premiere comes before an earlier one of the same year (Elior 26.12) */
function newerFirst(a,b){return Math.max(b.y2||0,b.y1||0)-Math.max(a.y2||0,a.y1||0)||String(b.now_premiere||b.premiere||"").localeCompare(String(a.now_premiere||a.premiere||""))||(b.y1||0)-(a.y1||0)||a.title.localeCompare(b.title,"he")}
/* numbers strip (Elior 29.12): one box, numbers big, the label under each */function nStrip(L){L=L.filter(Boolean);return L.length?`<dl class="nstrip" style="--n:${L.length}">${L.map(([l,n])=>`<div><dt>${l}</dt><dd>${ltr(Number(n).toLocaleString("he-IL"))}</dd></div>`).join("")}</dl>`:""}
function newList(){return P.filter(p=>p.cr.length&&!notYet(p)&&((p.y1||0)>=2025||(p.y2||0)>=2025||(p.ongoing&&(p.y1||0)>=2023))).sort(newerFirst)}
/* "חדש בדיבוב" inside the home card (Elior 29.12): the newest dubs out now, one at a time, changing by itself; dots / swipe; stops on touch or focus; none with reduced motion */
let ROT_IDS=new Set();function newRot(){const L=cinema().filter(p=>p.cr.length&&(p.now_poster||p.poster)).slice(0,6);ROT_IDS=new Set(L.length>1?L.map(p=>p.id):[]);if(!L.length)return"";return `<div class="nr" role="region" aria-roledescription="קרוסלה" aria-label="חדש בדיבוב">${L.map((p,i)=>{const yv=avNew(p),pr=yv?yv[1]:p.now_premiere||p.premiere,ps=p.now_poster||p.poster;return `<div class="nr-s" role="group" aria-roledescription="שקופית" aria-label="${i+1} מתוך ${L.length}"${i?" hidden":""} data-bg="${esc(ps)}"><img src="${esc(ps)}" alt="" loading="${i?"lazy":"eager"}" referrerpolicy="no-referrer"><div class="nr-t"><span class="nr-tag">חדש בדיבוב</span><b>${esc(p.title)}</b>${pr?`<span class="muted">${nowLbl(p,yv,pr)}</span>`:""}<a class="btn pri" href="${pl(p.id)}">לכל ההפקה<span class="sr"> ${esc(p.title)}</span></a></div></div>`}).join("")}${L.length>1?`<div class="nr-d">${L.map((p,i)=>`<button type="button" aria-label="${esc(p.title)}" aria-current="${!i}"></button>`).join("")}</div>`:""}</div>`}
(function(){let T=0,stop=0;const red=()=>matchMedia("(prefers-reduced-motion: reduce)").matches;
 function go(nr,i){const S=[...nr.querySelectorAll(".nr-s")],D=[...nr.querySelectorAll(".nr-d button")];if(!S.length)return;i=(i+S.length)%S.length;S.forEach((x,j)=>x.hidden=j!==i);D.forEach((x,j)=>x.setAttribute("aria-current",j===i));nr.dataset.i=i;const bg=nr.closest(".nr-sec")?.querySelector(".hm-bg");if(bg)bg.style.backgroundImage=`url("${S[i].dataset.bg}")`}
 function tick(){const nr=document.querySelector(".nr");if(!nr){clearInterval(T);T=0;return}if(stop||document.hidden)return;go(nr,+(nr.dataset.i||0)+1)}
 function arm(){const nr=document.querySelector(".nr");if(!nr||nr.dataset.on)return;nr.dataset.on=1;stop=0;go(nr,0);if(!red()&&!T)T=setInterval(tick,6000);
  nr.addEventListener("focusin",()=>stop=1);nr.addEventListener("click",e=>{const b=e.target.closest(".nr-d button");if(!b)return;stop=1;go(nr,[...b.parentNode.children].indexOf(b))});
  let x0=null;nr.addEventListener("touchstart",e=>{stop=1;x0=e.touches[0].clientX},{passive:true});nr.addEventListener("touchend",e=>{if(x0==null)return;const dx=e.changedTouches[0].clientX-x0;x0=null;if(Math.abs(dx)>40)go(nr,+(nr.dataset.i||0)+(dx<0?-1:1))},{passive:true})}
 new MutationObserver(arm).observe(document.documentElement,{childList:true,subtree:true});})();
/* a civil new year's greeting on the home page (Elior 31.12): 31.12 to 2.1 only, gone for good once closed */
function nyCard(){const d=new Date(),m=d.getMonth(),day=d.getDate();if(!((m===11&&day===31)||(m===0&&day<=2)))return"";
 const y=m===11?d.getFullYear()+1:d.getFullYear(),k="ed-ny"+y;try{if(localStorage.getItem(k))return""}catch(e){}
 return `<section class="card ny" aria-labelledby="ny-h">${confetti()}<div class="ny-y" aria-hidden="true">${y}</div><div class="ny-b"><div class="ny-w" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div><h2 id="ny-h">שנה אזרחית טובה!</h2><p>לכל גולשי אקודאב - שתהיה שנה מלאה בקולות טובים (או נבלים, גם להם מגיע דיבוב טוב).</p></div><button type="button" class="ny-x" aria-label="סגירת הברכה" onclick="try{localStorage.setItem('${k}','1')}catch(e){}this.closest('.ny').remove()"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg></button></section>`}
function home(){
 const withCr=P.filter(p=>p.cr.length).length;const nw=newList().slice(0,8);
 render(`<div class="stack">${nyCard()}
 <section class="card"><h1>כל הקולות שמאחורי הדיבוב העברי</h1>
 <p class="muted">מי דיבב את מי, בכל הסרטים והסדרות המדובבים לעברית.</p>
 <dl class="stats"><div><dt>כותרים</dt><dd>${withCr.toLocaleString("he")}</dd></div><div><dt>אנשים</dt><dd>${people.size.toLocaleString("he")}</dd></div></dl></section>
 ${cinema().length?`<section class="sec nr-sec" aria-labelledby="cn"><div class="hm-bg" aria-hidden="true"></div><h2 id="cn">עכשיו בדיבוב</h2>${newRot()}${(()=>{const c={};for(const p of cinema()){const v=svcOf(p);if(v)c[v]=(c[v]||0)+1}const L=Object.keys(c).sort((a,b)=>(b==="קולנוע")-(a==="קולנוע")||c[b]-c[a]);return L.length<2?"":`<div class="kfw svcw"><div class="chips jump svc" role="group" aria-label="סינון לפי מקום">${["הכול",...L].map((v,i)=>`<button type="button" class="chip" data-svc="${i?esc(v):""}" aria-pressed="${!i}"><bdi dir="auto">${esc(v)}</bdi></button>`).join("")}</div><button type="button" class="kf-more" aria-label="לשירותים הבאים" title="לשירותים הבאים" hidden><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div>`})()}
 <div class="shelf" id="cn-shelf">${cinema().map(p=>{const yv=avNew(p),pr=yv?yv[1]:p.now_premiere||p.premiere,ps=p.now_poster||p.poster;const ir=ROT_IDS.has(p.id);return `<a class="cin${ir?" inrot":""}"${ir?" hidden":""} data-svc="${esc(svcOf(p))}" href="${pl(p.id)}">${ps?`<img src="${esc(ps)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">`:`<span class="cin-ph" aria-hidden="true"></span>`}<span class="cin-t">${esc(p.title)}</span> <span class="cin-s">${pr?nowLbl(p,yv,pr):""}${p.cr.length?"":(p.premiere?" · ":"")+"קרדיטים בקרוב"}</span></a>`}).join("")}</div></section>`:""}
 ${prems().length?`<section class="sec" aria-labelledby="pm"><h2 id="pm">בכורות בערוצים</h2><p class="muted pm-note">סדרות ועונות חדשות בערוצי הילדים, לפי לוח השידורים</p><div class="shelf">${prems().map(([p,v])=>{const ps=p.poster;return `<a class="cin" href="${pl(p.id)}">${ps?`<img src="${esc(ps)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">`:`<span class="cin-ph" aria-hidden="true"></span>`}<span class="cin-t">${esc(p.title)}</span> <span class="cin-s">${premLbl(v)}</span></a>`}).join("")}</div></section>`:""}
 ${soon().length?`<section class="sec" aria-labelledby="sn"><h2 id="sn">בקרוב בדיבוב</h2>
 <div class="shelf">${soon().map(p=>{const pr=p.now_premiere||p.premiere,ps=p.now_poster||p.poster;return `<a class="cin" href="${pl(p.id)}">${ps?`<img src="${esc(ps)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">`:`<span class="cin-ph" aria-hidden="true"></span>`}<span class="cin-t">${esc(p.title)}</span> <span class="cin-s">${pr?"בכורה ב-"+ltr(pr.slice(8,10)+"."+pr.slice(5,7)+(pr.slice(0,4)!==new Date().toISOString().slice(0,4)?"."+pr.slice(2,4):"")):p.y1?"בכורה ב-"+p.y1:""}</span></a>`}).join("")}</div></section>`:""}
 ${today()}
 <section class="sec" aria-labelledby="nh"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><h2 id="nh">חדש בדיבוב</h2><a href="/new">לכל החדשים</a></div>
 <div class="rows pgrid pg2">${nw.map(p=>`<div class="row"><div class="rowl">${pst(p,1)}<div class="l"><span class="t">${prodLink(p)}</span><span class="s">${prodSub(p)}</span><span class="s cnt-m">${crN(p.cr.length)}</span></div></div><span class="tag cnt-d">${crN(p.cr.length)}</span></div>`).join("")}</div></section>
 ${(()=>{const L=chanIndex().filter(([c])=>LOGO[c]).slice(0,12);return L.length?`<section class="sec" aria-labelledby="ch-h"><h2 id="ch-h">לפי ערוץ ושירות</h2><div class="chgrid">${L.map(([c,n])=>`<a class="chtile${/[?&]d=1/.test(LOGO[c])?" dk":""}" href="${tvl(c)}" aria-label="${esc(c)}, ${nP(n)}"><img src="${esc(LOGO[c])}" alt="" loading="lazy"></a>`).join("")}</div></section>`:""})()}
 ${(()=>{const L=[...studios].filter(([st,l])=>LOGO[st]&&l.some(p=>p.cr.length)).map(([st,l])=>[st,l.filter(p=>p.cr.length).length]).sort((a,b)=>b[1]-a[1]);/* the 12 biggest, the rest behind "כל האולפנים" (Elior 29.12) */return L.length?`<section class="sec" aria-labelledby="st-h"><h2 id="st-h">לפי אולפן</h2><div class="chgrid" id="st-grid">${L.map(([st,n],i)=>`<a class="chtile${/[?&]d=1/.test(LOGO[st])?" dk":""}" href="/s/${encodeURIComponent(st)}" aria-label="${esc(STHE[st]||st)}, ${nP(n)}"${i>=12?" hidden":""}><img src="${esc(LOGO[st])}" alt="" loading="lazy"></a>`).join("")}</div>${L.length>12?`<button type="button" class="btn st-all" aria-expanded="false" aria-controls="st-grid" data-n="${L.length}">כל האולפנים (${L.length})</button>`:""}</section>`:""})()}
 <section class="sec"><h2>לפי סוג</h2><div class="chips">${["סרט","סדרה"].map(k=>`<a class="btn" href="/browse?type=${encodeURIComponent(k)}">${k==="סרט"?"סרטים":"סדרות"}</a>`).join("")}<a class="btn" href="/directors">צוות</a></div></section>
 </div>`,"")
}

// one show dubbed by two studios: each studio's episodes with its own crew and voices
function partsBlock(p){if(!p.parts||p.parts.length<2)return"";const sub=f=>({...p,cr:p.cr.filter(f)}),h3=x=>x.replace(/<h2/g,"<h3").replace(/<\/h2>/g,"</h3>");
 const one=(q,title,i)=>`<section class="card stack part" data-part="${i}"${typeof i==="number"&&i>0?" hidden":""} aria-labelledby="part-${i}"><h2 id="part-${i}">${title}</h2>${h3(crewBlock(q,CREW_TOP)+crewBlock(q,VOICE)+crewBlock(q,["music"]))}</section>`;
 const rest=sub(c=>c[3]==null);
 /* part switcher, design א (Elior 23.12): one button per studio / season, the same look as the dub version switcher; one part shown at a time */
 const nbh=t=>esc(t).replace(/\d+-\d+/g,m=>`<span class="nw" dir="ltr">${m}</span>`)/* "1-88" stays whole and in order */,pb=x=>{const top=x.eps||x.channel||x.studio||"",sm=[x.eps?x.channel:"",x.studio&&x.studio!==top?x.studio:""].filter(Boolean).join(" · ");return `<b><bdi dir="auto">${nbh(top)}</bdi></b>${sm?`<small><bdi dir="auto">${esc(sm)}</bdi></small>`:""}`};
 const nav=`<nav class="vsw psw" aria-label="חלקי הדיבוב">${p.parts.map((x,i)=>`<button type="button" data-psw="${i}" aria-pressed="${i===0}">${pb(x)}</button>`).join("")}</nav>`;
 return nav+p.parts.map((x,i)=>one(sub(c=>c[3]===i),`${x.channel?`גרסת ${esc(x.channel)}${x.studio?` <span class="muted" style="font-weight:400;font-size:.95rem">· </span>`:""}`:""}${x.studio?`<a href="/s/${encodeURIComponent(x.studio)}">${esc(x.studio)}</a>`:""}${x.eps?` <span class="muted" style="font-weight:400;font-size:.95rem">· ${esc(x.eps)}</span>`:""}`,i)).join("")+(rest.cr.length?one(rest,"קרדיטים נוספים","x"):"")}
/* groups credited like people (a fan community that translated): shown as text, with no page of their own */
const NOT_PERSON=new Set(["דרגון בול ישראל"]);
/* placeholders and studios that a source listed as if they were people */
// "yes VOD", "HOT VOD Young": a dubbed film is usually on every VOD service, so just "VOD"
const vodOne=v=>v&&/vod/i.test(v)?[...new Set(String(v).split(/\s*,\s*/).map(x=>/vod/i.test(x)?"VOD":x))].join(", "):v;
// where to watch it now: one box. A film still in cinemas (premiere in the last 4 months, or not out yet) shows the cinema;
// otherwise streaming/VOD wins over TV channels, and TV channels over an old cinema run
const PL_CIN=/קולנוע|cinema/i,PL_STR=/vod|נטפליקס|netflix|disney\+|דיסני\+|hbo|max\b|sting|apple tv|prime|אמזון|paramount|free ?tv|youtube|יוטיוב|cellcom|סלקום|partner|פרטנר|walla|וואלה|youkid|a\+ kids|brainpop/i;
/* platforms where a film's premiere is its own (TV channels, Zoom Toon, Netflix, YouKid…): no cinema run is assumed (Elior 25.12: ברבי במפצח האגוזים on Zoom Toon showed "קולנוע") */
const PL_NOCIN=/^(נטפליקס|netflix|zoom ?toon|youkid|youtube|יוטיוב|partner tv|free ?tv|sting\+|ערוץ.*|ניק.*|ניקולודיאון|teennick|הופ!|לולי|דיסני ג'וניור|ג'טיקס|yes.*|hot|כאן.*|חינוכית.*|cartoon network|קרטון נטוורק)$/i;
const platList=p=>{const L=(p.platform||"").split(/\s*,\s*/).filter(x=>x&&!/^vimeo$/i.test(x));/* Vimeo is where a clip was posted, not a broadcaster (Elior 25.12) */if(p.kind==="סרט"&&p.premiere&&!p.nocin&&!L.some(x=>PL_CIN.test(x))&&!(L.length&&L.every(x=>PL_NOCIN.test(x))))L.unshift("קולנוע");/* a Netflix film's premiere date is its Netflix date, not a cinema one (Elior 24.12: "אחיות שכאלה"); Disney+ / VOD films mostly came to cinemas first */return L};
const platBox=p=>{const L=platList(p);if(!L.length)return"";const cin=L.filter(x=>PL_CIN.test(x)),str=L.filter(x=>!PL_CIN.test(x)&&PL_STR.test(x)),tv=L.filter(x=>!PL_CIN.test(x)&&!PL_STR.test(x));
 const pr=p.now_premiere||p.premiere||"",inCin=cin.length&&(isOut(p)||(pr&&(Date.now()-new Date(pr))/864e5<=120));
 /* a series that started on a TV channel in the last year airs there now (Elior 24.12: Winx 2026 is ערוץ הילדים's, not FreeTV's) */const tvNow=tv.length&&p.kind!=="סרט"&&pr&&(Date.now()-new Date(pr))/864e5<=365;
 /* channels that no longer broadcast are not "where it airs now" (Elior 24.12: HOT Buzz is closed) */const TVOFF=/^(HOT Buzz|ג'טיקס|פוקס קידס|ערוץ 2 הניסיוני|ערוץ 10|ערוץ 1|ערוץ 2)$/,tvLive=tv.filter(x=>!TVOFF.test(x));
 /* separate dubs for a streaming service and for a TV channel (נינג'גו: Netflix and Zoom): both are named */const both=str.length&&tvLive.length&&new Set((p.parts||[]).map(x=>x.channel).filter(Boolean)).size>1;const [t,xs]=both?["שידור",[...str,...tvLive]]:inCin||(!str.length&&!tv.length)?["הקרנה",cin]:tvNow||!str.length?["שידור",tvNow&&tvLive.length?tvLive:tv]:["צפייה",str];const v=xs.join(", ");
 /* one channel or service: its logo beside it, like the studio box */
 const one=xs.length===1&&LOGO[xs[0]];
 return`<div${one?' class="wide st1"':v.length>18||xs.some(x=>LOGO[x])?' class="wide"':""}><dt>${t}</dt><dd>${one?`<span class="st-l">${logo(xs[0])}<a href="${tvl(xs[0])}"><bdi dir="auto">${esc(xs[0])}</bdi></a></span>`:xs.some(x=>LOGO[x])?xs.map(x=>`<span class="st-l">${logo(x)}<a href="${tvl(x)}"><bdi dir="auto">${esc(x)}</bdi></a></span>`).join(""):xs.map(x=>`<a href="${tvl(x)}"><bdi dir="auto">${esc(x)}</bdi></a>`).join(", ")}</dd></div>`};/* several channels: each with its logo, one per line like the studios (Elior 23.12) */
const JUNK_N=new Set(["Choir","Cast","Chorus","unknown","Unknown","Various","Unidentified voice","SC Produb","TK Israel","The Kitchen Miami"]);

/* character pages: one page per character that has been voiced in 2+ titles */
const CH=new Map(),CH_BAD=/^\s*דמויות|^\s*קריינ|^\s*המספר\s*$|דמויות שונות|דמויות נוספות|קולות רקע|קולות נוספים|ניצב|תפקידים שונים|\d/,CH_GEN=new Set("שוטר שוטרת אמא אבא ילד ילדה ילדים איש אישה אשה מספר מספרת קריין קריינית מלצר מלצרית שומר חייל חיילת רופא רופאה אחות מורה נהג כתב כתבת פקיד פקידה זקן זקנה תינוק בחור בחורה גבר מנהל מנהלת קהל אורח סבתא סבא מלך מלכה נסיך נסיכה ליצן מוכר מוכרת שופט שופטת עיתונאי עיתונאית שדרן שדרנית כומר תלמיד תלמידה סוהר אסיר".split(" "));
const chName=s=>String(s||"").replace(/\s*\([^)]*\)/g,"").replace(/\s+/g," ").trim();
const fr1=p=>(frKey(p).split(" ")[0]||"");
const FR_STOP=new Set("the a an my of and lego disney disneys marvel dc new super movie film show series adventures adventure story tales tale little big christmas special magic magical world club return returns secret great amazing new all with for from to in on at its it's season part chapter episode friends kids baby".split(" "));
const frToks=p=>{if(p._ft)return p._ft;const o=(p.orig||"").toLowerCase().match(/[a-z0-9]+/g)||[];let t=o.filter(w=>w.length>2&&!FR_STOP.has(w)&&!/^\d+$/.test(w));if(!t.length&&!o.length)t=(p.base||p.title||"").split(/[\s:\-–]+/).map(w=>w.replace(/^ה(?=..)/,"")).filter(w=>w.length>2&&!/^(של|את|עם|על|הסרט|סרט|הסדרה|סדרה|הרפתקאות|חג|המולד|הקסם|קסם)$/.test(w));return p._ft=new Set(t)};
const CHN=new Map();
function buildChars(){const G=new Map();for(const p of P)for(const c of p.cr){if(!VOICE.includes(c[1])||!c[2]||CH_BAD.test(c[2]))continue;
 for(const part of c[2].split("/")){const nm=chName(part);if(nm.length<2||CH_GEN.has(nm)||/^(?:עוד|ועוד)/.test(nm))continue;const k=tkey(nm);if(!k)continue;
  const g=k+"|"+fr1(p);if(!G.has(g))G.set(g,{k,fr:fr1(p),names:new Map(),L:[]});const e=G.get(g);e.names.set(nm,(e.names.get(nm)||0)+1);if(!e.L.some(x=>x.p===p&&x.n===c[0]))e.L.push({p,n:c[0]})}}
 const byK=new Map();for(const e of G.values()){if(!byK.has(e.k))byK.set(e.k,[]);byK.get(e.k).push(e)}
 for(const L of byK.values()){let ch=1;while(ch){ch=0;for(let i=0;i<L.length;i++)for(let j=i+1;j<L.length;j++){const A=L[i],B=L[j];if(A.dead||B.dead)continue;const va=new Set(A.L.map(x=>x.n)),ta=new Set(A.L.flatMap(x=>[...frToks(x.p)]));if(B.L.some(x=>va.has(x.n))||B.L.some(x=>[...frToks(x.p)].some(w=>ta.has(w)))){const big=A.L.length>=B.L.length?A:B,sm=big===A?B:A;for(const x of sm.L)if(!big.L.some(y=>y.p===x.p&&y.n===x.n))big.L.push(x);for(const[n,c]of sm.names)big.names.set(n,(big.names.get(n)||0)+c);sm.dead=1;ch=1}}}}
 {/* a short name and the full name of the same character in one franchise ("לויד" / "לויד גארמאדון", Kobi 28.12) are one character page, under the full name; only pairs listed in overrides _chalias {short: full}, since a first name alone is often someone else (בילי / בילי הקטן) */const CA=OV._chalias||{},top=e=>[...e.names].sort((a,b)=>b[1]-a[1])[0][0],byF=new Map();for(const e of G.values())if(!e.dead){if(!byF.has(e.fr))byF.set(e.fr,[]);byF.get(e.fr).push(e)}
  for(const L of byF.values())for(const A of L){if(A.dead)continue;const an=top(A);const full=CA[an];if(!full)continue;const B=L.filter(x=>x!==A&&!x.dead&&top(x)===full);if(B.length!==1)continue;const b=B[0];for(const x of A.L)if(!b.L.some(y=>y.p===x.p&&y.n===x.n))b.L.push(x);A.dead=1;(b.alias=b.alias||[]).push(A.k)}}
 for(const[g,e]of G){if(e.dead||new Set(e.L.map(x=>x.p)).size<2)continue;e.name=[...e.names].sort((a,b)=>b[1]-a[1])[0][0];
  const t0=e.L.map(x=>x.p).sort((a,b)=>(dy(a)||9999)-(dy(b)||9999))[0];e.from=(t0.base||t0.title)+(dy(t0)?" ("+dy(t0)+")":"");if(!CHN.has(e.k))CHN.set(e.k,[]);CHN.get(e.k).push(e);for(const a of e.alias||[]){if(!CHN.has(a))CHN.set(a,[]);CHN.get(a).push(e)}}
 for(const[k,L]of CHN){L.sort((a,b)=>b.L.length-a.L.length);L.forEach(e=>{e.id=L.length>1?k+"|"+e.fr:k;CH.set(e.id,e)})}}
const chFor=(nm,p)=>{const L=CHN.get(tkey(chName(nm)));if(!L)return null;if(!p)return L[0];const f=fr1(p);return L.find(e=>e.fr===f)||null};
const logo=(st,big)=>LOGO[st]?`<span class="logo${big?" big":""}${/[?&]d=1/.test(LOGO[st])?" dk":""}"><img src="${esc(LOGO[st])}" alt="" loading="lazy"></span>`:"";
/* character pictures: one uploaded by hand (any title) wins over the automatic one for that title */
const chKeyOf=r=>tkey(chName(String(r||"").split("/")[0]));
function chImg(p,r){const k=chKeyOf(r);if(!k)return"";if(CHM[k])return CHM[k];const t=CHA[p.title+"|"+(p.y1||"")];if(!t)return"";if(t[k])return t[k];{/* "אן שרלי הצעירה" / "מרילה קת'ברט" -> the picture saved as "אן" / "מרילה" (Elior 24.12) */const w=tkey(chName(String(r||"").split("/")[0]).trim().split(/\s+/)[0]||"");if(w&&w.length>=2&&t[w])return t[w]}if(k.length<6)return"";const m=Object.keys(t).filter(x=>x.length>=6&&(x.startsWith(k)||k.startsWith(x)));return m.length===1?t[m[0]]:""}
/* a picture of this character from another title - only the same voice, in the same franchise (Aladdin's Jasmine is not Total Drama's) */
const frKey=p=>{const o=(p.orig||"").split(" / ")[0].toLowerCase().match(/[a-z0-9]+/g);if(o&&o.length){const w=o.filter(w=>!/^(the|a|an|my|of|and|lego|disney|disneys|marvel|dc|new|super)$/.test(w));return (w.length?w:o).slice(0,2).join(" ")}return (p.base||p.title||"").split(/[\s:\-]+/).slice(0,2).join(" ")};
function chImgKey(k,who,p0,raw){if(!k)return"";if(CHM[k])return CHM[k];if(!who||!p0)return"";const fk=frKey(p0);for(const p of P){if(!p||frKey(p)!==fk)continue;const t=CHA[p.title+"|"+(p.y1||"")];if(t&&t[k]&&p.cr.some(c=>c[0]===who&&chKeyOf(c[2])===k))return t[k]}const lw=raw?tkey(chName(String(raw).split("/")[0]).split(" ").pop()):"";if(lw.length<3)return"";const f1=fr1(p0);
 for(const p of [p0,...P]){if(!p||fr1(p)!==f1)continue;const t=CHA[p.title+"|"+(p.y1||"")];if(!t)continue;for(const c of p.cr){if(c[0]!==who||!c[2])continue;for(const part of c[2].split("/")){const nm=chName(part),kk=tkey(nm);if(t[kk]&&tkey(nm.split(" ").pop())===lw)return t[kk]}}}
 /* a film of a series names the character shortly ("ארתור") where the series has the full name ("ארתור טימותי ריד"): one picture in the franchise whose name starts with it */
 if(k.length>=4){const hit=new Set();for(const p of P){if(!p||(frKey(p)!==fk&&fr1(p)!==f1))continue;const t=CHA[p.title+"|"+(p.y1||"")];if(!t)continue;for(const x in t)if(x.startsWith(k))hit.add(t[x])}if(hit.size===1)return [...hit][0]}return""}
function chImgAny(nm,L){const k=tkey(nm);if(CHM[k])return CHM[k];for(const x of L){const t=CHA[x.p.title+"|"+(x.p.y1||"")];if(t&&t[k])return t[k]}return""}
const chPic=(u,cls)=>u?`<img class="${cls}" src="${esc(u)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">`:"";
const chl=e=>"/ch/"+encodeURIComponent(e.name)+(CHN.get(e.k).length>1?"/"+encodeURIComponent(e.fr):"");
function roleLinks(r,p){if(!r)return"";return String(r).split(/(\s*\/\s*)/).map(part=>{if(/^\s*\/\s*$/.test(part))return esc(part);const e=chFor(part,p);return e&&!CH_BAD.test(part)?`<a class="chl" href="${chl(e)}">${esc(part)}</a>`:esc(part)}).join("")}
function character(raw){const [n0,f0]=raw.split("/"),L0=CHN.get(tkey(n0));if(!L0)throw 0;let e=f0?L0.find(x=>x.fr===f0):L0.length===1?L0[0]:null;
 if(!e){if(f0)throw 0;const nm0=L0[0].name;return render(`<div class="stack"><nav class="crumb" aria-label="מיקום"><a href="/voices">מדבבים</a></nav><section class="card"><p class="muted" style="margin:0">דמויות</p><h1>${L0.length} דמויות בשם ${esc(nm0)}</h1></section><div class="rows">${L0.map(x=>`<div class="row"><div class="rowl">${chImgAny(x.name,x.L)?chPic(chImgAny(x.name,x.L),"chi"):`<span class="chi ph" aria-hidden="true"></span>`}<div class="l"><a class="t" href="${chl(x)}">${esc(x.name)}</a><span class="s">מתוך <bdi>${esc(x.from)}</bdi> · ${new Set(x.L.map(y=>y.p)).size} כותרים</span></div></div></div>`).join("")}</div></div>`,nm0)}const nm=e.name,ys=x=>dy(x.p)||0;
 const by=new Map();for(const x of e.L){if(!by.has(x.n))by.set(x.n,[]);by.get(x.n).push(x)}
 const vs=[...by].sort((a,b)=>b[1].length-a[1].length);const titles=[...new Set(e.L.map(x=>x.p))];const allY=e.L.map(ys).filter(Boolean);
 const span=L=>{const y=L.map(ys).filter(Boolean);return y.length?ltr(Math.min(...y)===Math.max(...y)?String(Math.min(...y)):Math.min(...y)+"-"+Math.max(...y)):""};
 const topSt=L=>{const m=new Map();L.forEach(x=>(x.p.studio||"").split(", ").filter(Boolean).forEach(s=>m.set(s,(m.get(s)||0)+1)));const t=[...m].sort((a,b)=>b[1]-a[1])[0];return t?`<bdi dir="auto">${esc(t[0])}</bdi>`:""};
 const tl=titles.slice().sort((a,b)=>(dy(a)||9999)-(dy(b)||9999)||byDub(a,b));
 render(`<div class="stack"><nav class="crumb" aria-label="מיקום"><a href="/voices">מדבבים</a></nav>
 <section class="card ch-hero">${chPic(chImgAny(nm,e.L),"chi big")}<div style="flex:1;min-width:0"><p class="muted" style="margin:0">דמות${CHN.get(e.k).length>1?` מתוך <bdi>${esc(e.from)}</bdi>`:""}</p><h1>${esc(nm)}</h1>${shareBtn(nm+" - מי דיבב בעברית")}
 <dl class="stats"><div><dt>${vs.length===1?"קול":"קולות"}</dt><dd>${vs.length}</dd></div><div><dt>כותרים</dt><dd>${titles.length}</dd></div>${allY.length?`<div class="wide"><dt>שנים</dt><dd>${span(e.L)}</dd></div>`:""}</dl></div></section>
 <section class="sec"><h2>מי דיבב את ${esc(nm)}</h2><div class="rows">${vs.map(([n,L])=>{const tc=new Set(L.map(x=>x.p)).size;return `<div class="row"><div class="rowl">${av(n)}<div class="l"><a class="t" href="${nl(n)}">${esc(n)}</a><span class="s">${[tc===1?"כותר אחד":tc+" כותרים",span(L),topSt(L)].filter(Boolean).join(" · ")}</span></div></div></div>`}).join("")}</div></section>
 <section class="sec"><h2>לאורך השנים</h2><div class="rows">${tl.map(p=>`<div class="row"><div class="rowl">${pst(p,1)}<div class="l"><span class="t">${prodLink(p)}</span><span class="s">${[dy(p)?ltr(String(dy(p))):"",e.L.filter(x=>x.p===p).map(x=>esc(x.n)).join(", ")].filter(Boolean).join(" · ")}</span></div></div></div>`).join("")}</div></section></div>`,nm)}
/* crew order inside a section: the head of the job first (מפיק ראשי, then producers, then production management) */
const CREW_RANK=r=>/^מפיק(ה)?( ראשי| ראשית)?$|^מפיק\/ת ראשי\/ת$/.test(r)&&/ראשי/.test(r)?0:!r?1:/^הפקה בפועל/.test(r)?2:/^(ניהול|מנהל|מנהלת) הפקה/.test(r)?3:/^(עוזר|עוזרת) הפקה/.test(r)?4:5;
/* the songs a person performed ('"כוח קסם" / "קסם"') read as a list of songs, not as character names (Elior 24.12) */
function songParts(t){const T=String(t||"").split(/\s+\/\s+/),q=T.filter(x=>/^".*"$/.test(x));return q.length?[T.filter(x=>!/^".*"$/.test(x)),q]:null}
function songsT(t){const s=songParts(t);return s?[...s[0],(s[1].length>1?"שירים: ":"השיר ")+s[1].join(", ")].join(", "):t}
function songsH(t){const s=songParts(t);return s?esc([...s[0],s[1].length>1?"שירים:":"השיר"].join(", "))+" "+s[1].map((x,i)=>`<span class="sg-n">${esc(x)}${i<s[1].length-1?",":""}</span>`).join(" "):esc(t)}
const NOTE='<span class="av av-i av-n" aria-hidden="true"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/></svg></span>';
/* directing, production and the other crew jobs in one card "צוות הדיבוב", the job under each name (Elior 29.12) */
function crewTop(p){const R=[];for(const k of CREW_TOP){const L=p.cr.filter(c=>c[1]===k).map((c,i)=>[c,i]).sort((a,b)=>(k==="producer"?CREW_RANK(a[0][2]||"")-CREW_RANK(b[0][2]||""):0)||a[1]-b[1]).map(x=>x[0]);for(const c of L)R.push([c,k])}if(!R.length)return"";const id="k-"+R[0][1];
 return `<section class="sec" id="${id}"><h2>צוות הדיבוב</h2><div class="rows crewg">${R.map(([c,k])=>{const job=k==="other"?(c[2]||KIND.other):KIND[k]+(c[2]&&k!=="director"?" · "+c[2]:"");return `<div class="row"><div class="rowl">${NOT_PERSON.has(c[0])?`<span class="av av-i av-c" aria-hidden="true"></span>`:av(c[0])}<div class="l">${NOT_PERSON.has(c[0])?`<span class="t">${esc(c[0])}</span>`:`<a class="t" href="${nl(c[0])}">${esc(c[0])}</a>`}<span class="s">${esc(job)}</span></div></div></div>`}).join("")}</div></section>`}
function crewBlock(p,kinds){return kinds.map(k=>{const L=p.cr.filter(c=>c[1]===k).map((c,i)=>[c,i]).sort((a,b)=>(k==="producer"?CREW_RANK(a[0][2]||"")-CREW_RANK(b[0][2]||""):0)||a[1]-b[1]).map(x=>x[0]);if(!L.length)return"";
 if(VOICE.includes(k))return castSec(p,k,L);
 /* crew with photos (Elior 24.12): photo (or the clapper) beside the name and the job */
 return `<section class="sec" id="k-${k}"><h2>${KIND[k]}</h2><div class="rows">${L.map(c=>`<div class="row"><div class="rowl">${NOT_PERSON.has(c[0])?`<span class="av av-i av-c" aria-hidden="true"></span>`:k==="music"&&!PH[c[0]]?NOTE:av(c[0])}<div class="l">${NOT_PERSON.has(c[0])?`<span class="t">${esc(c[0])}</span>`:`<a class="t" href="${nl(c[0])}">${esc(c[0])}</a>`}${c[2]?`<span class="s">${k==="music"?songsH(c[2]):esc(c[2])}</span>`:""}</div></div></div>`).join("")}</div></section>`}).join("")}
/* voices on a title page: one row per voice (voice on the right, main character on the left, the rest folds open),
   or one row per character; a search box and "show all" once the list is long */
const CAST_N=8;
/* the voices in the order set by hand (overrides title.order, Elior 29.12 "איך אני מעלה את גיא זיידמן?"): listed names first in that order, the rest after as they were */
function castOrd(p,L){const o=((OV&&OV[p.okey])||{}).order;if(!Array.isArray(o)||!o.length)return L;const ix=new Map(o.map((n,i)=>[n,i]));return L.map((c,i)=>[c,i]).sort((a,b)=>(ix.has(a[0][0])?ix.get(a[0][0]):1e6+a[1])-(ix.has(b[0][0])?ix.get(b[0][0]):1e6+b[1])).map(x=>x[0])}
function castSec(p,k,L){L=castOrd(p,L);const KL=k==="guest"&&p.kind!=="סדרה"?"קולות נוספים":KIND[k];
 const splitR=r=>String(r||"").split(/\s*\/\s*/).filter(Boolean);
 const big=L.length>=CAST_N,id="k-"+k;
 /* several voices for the very same character (e.g. three for שיאצו): one row, all names, one character picture */
 const GENR=/^(דמויות שונות|קולות רקע|קולות נוספים|קול נוסף|שונים)$/,G=[],gi=new Map();
 /* "דויד (דיבור)" + "דויד (שירה)": one character, each voice keeps its part beside the name */
 const VQ=/\s*\((דיבור|שירה|שירים|(?:פרק|פרקים|עונה|עונות)\s[^)]*)\)\s*$/,VN=new Map();
 /* voices whose first character is the same share one row; their other characters get a row of their own */const F1=new Map();for(const c of L){const R=splitR(String(c[2]||"").replace(VQ,""));if(R[0]&&!GENR.test(R[0])){const k=R[0];F1.has(k)||F1.set(k,new Set());F1.get(k).add(c[0])}}
 /* Elior 24.12: a voice keeps all its characters on one row ("נחשה / צבועה") - no split by a shared first character */const LL=L.slice();for(const c of []){const r0=String(c[2]||"").trim(),R=splitR(r0.replace(VQ,""));if(R.length>1&&!GENR.test(R[0])&&(F1.get(R[0])||new Set()).size>1){LL.push([c[0],c[1],R[0]]);LL.push([c[0],c[1],R.slice(1).join(" / ")])}else LL.push(c)}
 for(const c of LL){const r0=String(c[2]||"").trim(),q=r0.match(VQ),r=q?r0.replace(VQ,""):r0;if(q)VN.set(c[0]+"|"+r,q[1]);if(r&&!GENR.test(r)&&gi.has(r)){const g=G[gi.get(r)][0];if(!g.includes(c[0]))g.push(c[0])}else{if(r&&!GENR.test(r))gi.set(r,G.length);G.push([[c[0]],r])}}
 const avs=N=>{/* several voices: one photo (the first who has one, else the icon) and a small "+N" badge - stacked circles looked messy */const W=N.filter(n=>PH[n]);return N.length<2||!W.length?av(W[0]||N[0])/* nobody has a photo: just the icon, a "+2" on it said nothing (Elior 31.12) */:`<span class="avs1" aria-hidden="true">${av(W[0])}<span class="avn" dir="ltr">+${N.length-1}</span></span>`};
 /* several voices (design ג): each name on its own line with its own small photo */
 const nmLines=(N,r)=>`<span class="nmsC">${N.map(n=>{const q=r!=null&&({"דיבור":"דיבוב"}[VN.get(n+"|"+r)]||VN.get(n+"|"+r));return `<span class="lnC">${av(n)}<span><a class="nm" href="${nl(n)}">${esc(n)}</a>${q?` <span class="muted">(${q})</span>`:""}</span></span>`}).join("")}</span>`;
 const nmLinks=(N,r)=>N.map((n,i)=>{const q=r!=null&&({"דיבור":"דיבוב"}[VN.get(n+"|"+r)]||VN.get(n+"|"+r));return `<span><a class="nm" href="${nl(n)}">${esc(n)}</a>${q?` <span class="muted">(${q})</span>`:""}${i<N.length-1?",":""}</span>`}).join(" ");
 const actorRow=([N,role],i)=>{const R=splitR(role).sort((a,b)=>GENR.test(a)-GENR.test(b)),/* named characters first, "דמויות שונות" last; two fit on the line, an expander only from three */ci=chImg(p,R[0]||"")||chImgKey(chKeyOf(R[0]||""),N[0],p,R[0]),cimg=r=>GENR.test(r)?"":chImg(p,r)||chImgKey(chKeyOf(r),N[0],p,r),/* option 7 (Elior 23.12): every other character gets a line of its own with a big picture, the voice is not repeated; two show, the rest open with "עוד N דמויות" */XP=R.slice(1).filter(r=>cimg(r)),/* characters with no picture stay on the role line ("גורילה / ברווז") - alone on a line they looked lost */R0=[R[0],...R.slice(1).filter(r=>!cimg(r))].filter(r=>r!=null),many=XP.length>0,who=N.join(", ");
  const RC=R.filter(r=>!GENR.test(r)).map(r=>r.replace(/\s*\([^()]*\)\s*$/,"").trim()),pairs=N.flatMap(n=>RC.length?RC.map(r=>csOf(p,n,r)):[csOf(p,n)]),sOf=pairs.length&&pairs.every(L=>L&&L.length)?[...new Set(pairs.flat())].sort((a,b)=>a-b):null/* a voice (or character) with no seasons marked was in all of them: no tag */,
   perCh=N.length===1&&RC.some(r=>(p.cs||{})[N[0]+"|"+r]),sTag=sOf&&!perCh&&(p.seasons||[]).length>1?seasLbl(sOf):"",chS=r=>{if(!perCh)return"";const L=(p.cs||{})[N[0]+"|"+r.replace(/\s*\([^()]*\)\s*$/,"").trim()];return L?` <span class="seas-i">${seasLbl(L)}</span>`:""};
  return `<li class="cr${i>=CAST_N?" xtra":""}"${i>=CAST_N?" hidden":""} data-q="${esc((N.join(" ")+" "+R.join(" ")).toLowerCase())}" data-n="${esc(N.join("|"))}" data-r="${esc(RC.join("|"))}"${sOf?` data-s="${sOf.join(",")}"`:""}>${N.length>1?`<div class="cr-nms">${N.map(n=>`<div class="cr-nm">${nmLinks([n],role)}</div>`).join("")}</div>`/* several voices of one character: a name chip for each, like a single voice (Elior 31.12, option א) */:`<div class="cr-nm">${nmLinks(N,role)}</div>`}<div class="cr-m">${avs(N)}<div class="cr-t">${R.length?`<span class="cr-r">${R0.map(r=>roleLinks(r,p)+chS(r)).join(" / ").replace(/\([^()<>"]{1,22}\)/g,q=>`<span class="nw">${q}</span>`)/* "(פרקים 70-78)" stays on one line */}</span>`:""}${sTag?`<span class="seas-t">${sTag}</span>`:""}</div>${ci?chPic(ci,"chi"):""}</div>${many?`<ul class="cr-all" aria-label="עוד דמויות של ${esc(who)}">${XP.map((r,j)=>{const u=cimg(r);return `<li${j>=2?' class="cr-more" hidden':""}><span>${roleLinks(r,p)}${chS(r)}</span>${u?chPic(u,"chs"):""}</li>`}).join("")}</ul>${XP.length>2?`<button type="button" class="cr-mo" aria-expanded="false">עוד ${XP.length-2} דמויות <span aria-hidden="true">⌄</span></button>`:""}`:""}</li>`};
 /* main characters first: every voice's first role, then the second ones, and so on */
 const chars=[],cix=new Map(),RR=L.map(c=>splitR(String(c[2]||"").replace(VQ,"")));for(let j=0;RR.some(R=>R.length>j);j++)L.forEach((c,i)=>{const r=RR[i][j];if(!r)return;if(!GENR.test(r)&&cix.has(r)){const e=chars[cix.get(r)];if(!e[1].includes(c[0]))e[1].push(c[0])}else{if(!GENR.test(r))cix.set(r,chars.length);chars.push([r,[c[0]]])}});
 const charRow=([r,N],i)=>{const ci=chImg(p,r)||chImgKey(chKeyOf(r),N[0],p,r);return `<li class="cr${i>=CAST_N?" xtra":""}"${i>=CAST_N?" hidden":""} data-q="${esc((r+" "+N.join(" ")).toLowerCase())}"><div class="cr-m by-ch"><span class="cr-p">${ci?chPic(ci,"chi"):`<span class="chi ph" aria-hidden="true"></span>`}</span><div class="cr-t"><span class="cr-cn">${roleLinks(r,p)}</span></div><div class="cr-v">${N.length>1?nmLines(N,r):nmLinks(N,r)+avs(N)}</div></div></li>`};
 const list=(rows,mode,n,word)=>`<ul class="cl" data-mode="${mode}"${mode==="ch"?" hidden":""}>${n>CAST_N+3?rows.join(""):rows.join("").replace(/ class="cr xtra" hidden/g,' class="cr"')}</ul>${n>CAST_N+3?`<button type="button" class="chip cl-all" data-mode="${mode}"${mode==="ch"?" hidden":""}>הצגת כל ${word}</button>`:""}`;
 return `<section class="sec cast" id="${id}"><h2>${KL} <span class="muted" style="font-size:.95rem;font-weight:400">(${new Set(L.map(c=>c[0])).size.toLocaleString("he-IL")})</span></h2>
 ${(p.seasons||[]).length>1&&k==="cast"?`<div class="chips seas" role="group" aria-label="סינון לפי עונה"><button type="button" class="chip" aria-pressed="true" data-s="">כל העונות</button>${[...p.seasons].sort((a,b)=>a.n-b.n).map(x=>`<button type="button" class="chip" aria-pressed="false" data-s="${x.n}">עונה ${x.n}${x.soon?" · בקרוב":x.y?" · "+x.y:""}</button>`).join("")}</div><p class="sr seas-st" role="status"></p>`:""}
 ${big?`<input type="search" class="cl-q" placeholder="חיפוש מדבב או דמות" aria-label="חיפוש מדבב או דמות ב${esc(KL)}" autocomplete="off"><p class="cl-none muted" hidden>לא נמצא</p>`:""}
 ${list(G.map(actorRow),"v",G.length,"המדבבים")}</section>`}/* no "by character" view any more (Elior 23.12): each voice's characters have their own lines and pictures, and the search finds a character */
/* seasons (Elior 31.12, Pokémon Horizons): "עונה 4" / "עונות 1-2" from a sorted list of numbers */
/* "1-3, 5" / "2" / "עונה 4" -> [1,2,3,5] */
/* the logo's sound waves move (Elior 31.12, from the mockup): once when the page opens, and gently while a search is typed / loading; none with reduced motion */
(function logoWave(){const run=()=>{const s=document.querySelector(".brand svg");if(!s||s.dataset.wv)return;const pa=s.querySelector("path"),g=s.querySelector("#lg");if(!pa||!g)return;s.dataset.wv=1;
 g.setAttribute("gradientUnits","userSpaceOnUse");g.setAttribute("x1","0");g.setAttribute("x2","52");g.setAttribute("y1","0");g.setAttribute("y2","0");
 const X=[8,15,22,29,36,42],H=[[20,28],[14,34],[8,40],[14,34],[18,30],[21,27]];pa.remove();X.forEach((x,i)=>{const l=document.createElementNS("http://www.w3.org/2000/svg","line");l.setAttribute("x1",x);l.setAttribute("x2",x);l.setAttribute("y1",H[i][0]);l.setAttribute("y2",H[i][1]);l.setAttribute("stroke","url(#lg)");l.setAttribute("class","wb");l.style.setProperty("--i",i);l.style.transformOrigin=x+"px 24px";s.append(l)});
 const q=document.getElementById("q");if(q){let t;const on=()=>{document.documentElement.classList.add("srch");clearTimeout(t);t=setTimeout(()=>document.documentElement.classList.remove("srch"),1400)};q.addEventListener("input",on)}};
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",run);else run()})();
function seasParse(t){const o=new Set();for(const m of String(t||"").matchAll(/(\d{1,2})\s*[-–]\s*(\d{1,2})|(\d{1,2})/g)){if(m[3]){const n=+m[3];if(n>=1&&n<=99)o.add(n)}else{const a=+m[1],b=+m[2];if(a>=1&&b<=99&&a<=b&&b-a<60)for(let n=a;n<=b;n++)o.add(n)}}return[...o].sort((a,b)=>a-b)}
function seasLbl(L){L=[...new Set(L)].sort((a,b)=>a-b);if(!L.length)return"";const R=[];let a=L[0],b=L[0];for(const n of L.slice(1)){if(n===b+1){b=n;continue}R.push(a===b?a:a+"-"+b);a=b=n}R.push(a===b?a:a+"-"+b);return(L.length>1?"עונות ":"עונה ")+R.join(", ")}
function castUpd(sec){const m=sec.querySelector(".seg [aria-pressed=true]")?.dataset.cm||"v",q=(sec.querySelector(".cl-q")?.value||"").trim().toLowerCase();let hits=0;
 for(const ul of sec.querySelectorAll(".cl")){const on=ul.dataset.mode===m;ul.hidden=!on;const open=ul.dataset.open==="1";
  const se=sec.querySelector(".seas [aria-pressed=true]")?.dataset.s||"";
  for(const li of ul.children){const inS=!se||!li.dataset.s||li.dataset.s.split(",").includes(se),ok=inS&&(q||se?(!q||li.dataset.q.includes(q)):(open||!li.classList.contains("xtra")));li.hidden=!ok;if(on&&ok)hits++}}
 for(const b of sec.querySelectorAll(".cl-all")){const ul=sec.querySelector(`.cl[data-mode="${b.dataset.mode}"]`);b.hidden=b.dataset.mode!==m||!!q||!!sec.querySelector(".seas [aria-pressed=true][data-s]:not([data-s=''])")||ul.dataset.open==="1"}
 const no=sec.querySelector(".cl-none");if(no)no.hidden=hits>0}
document.addEventListener("click",e=>{const sb=e.target.closest(".seas button");if(sb){sb.parentElement.querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",b===sb));const sec=sb.closest(".cast");castUpd(sec);const n=[...sec.querySelectorAll(".cl:not([hidden])>li:not([hidden])")].length;const st=sec.querySelector(".seas-st");if(st)st.textContent=(sb.dataset.s?sb.textContent+": ":"")+n+" שורות";return}const ps=e.target.closest("[data-psw]");if(ps){const nav=ps.parentElement;nav.querySelectorAll("[data-psw]").forEach(b=>b.setAttribute("aria-pressed",b===ps));let el=nav.nextElementSibling;while(el&&el.classList.contains("part")){if(el.dataset.part!=="x")el.hidden=el.dataset.part!==ps.dataset.psw;el=el.nextElementSibling}return}
 const t=e.target.closest(".cast .seg button,.cl-all,.cr-x,.cr-mo");if(!t)return;
 if(t.classList.contains("cr-mo")){const li=t.closest("li"),o=t.getAttribute("aria-expanded")!=="true";t.setAttribute("aria-expanded",o);li.querySelectorAll(".cr-more").forEach(x=>x.hidden=!o);t.firstChild.textContent=o?"פחות ":`עוד ${li.querySelectorAll(".cr-more").length} דמויות `;return}const sec=t.closest(".cast");
 if(t.classList.contains("cr-x")){const li=t.closest("li"),p=li.querySelector(".cr-all"),o=t.getAttribute("aria-expanded")!=="true";t.setAttribute("aria-expanded",o);p.hidden=!o;li.classList.toggle("open",o);return}
 if(t.dataset.cm){for(const b of t.parentElement.children)b.setAttribute("aria-pressed",b===t)}else{sec.querySelector(`.cl[data-mode="${t.dataset.mode}"]`).dataset.open="1"}
 castUpd(sec);if(t.classList.contains("cl-all"))sec.querySelector(`.cl[data-mode="${t.dataset.mode}"] li:nth-child(${CAST_N+1}) a`)?.focus()});
document.addEventListener("input",e=>{if(e.target.classList.contains("cl-q"))castUpd(e.target.closest(".cast"))});
let FACTS={};
let PFACTS={};/* dubbing-career facts on voice-actor pages, read live from pfacts.json */
const factsOf=p=>FACTS[p.title+"|"+(p.y1||"")]||[];
let EPS={}; const epsOf=p=>EPS[p.title+"|"+(p.y1||"")]||[];
/* Hebrew episode names: the first five, the rest behind "show all" */
const EP_N=5;
const epsBlock=p=>{const E=epsOf(p);if(!E.length)return"";const many=E.length>EP_N+1;
 return `<section class="sec" id="k-eps" aria-labelledby="k-eps-h"><h2 id="k-eps-h">שמות הפרקים</h2><div class="card eps"><ol class="eps-l">${E.map(([n,t],i)=>`<li${many&&i>=EP_N?" hidden":""}><span class="eps-n"><bdi>${esc(n)}</bdi></span><span>${t?esc(t):'<span class="muted">בלי שם</span>'}</span></li>`).join("")}</ol>${many?`<button type="button" class="btn eps-all" aria-expanded="false">הצגת כל הפרקים</button>`:""}</div></section>`};
document.addEventListener("click",e=>{const b=e.target.closest(".eps-all");if(!b)return;const open=b.getAttribute("aria-expanded")!=="true";const L=b.closest(".eps").querySelectorAll("li");L.forEach((li,i)=>{if(i>=EP_N)li.hidden=!open});b.setAttribute("aria-expanded",open);b.textContent=open?"הסתרת הפרקים":"הצגת כל הפרקים";if(!open)b.closest("section").scrollIntoView({block:"nearest"})});
const factsBlock=p=>{const F=factsOf(p);return F.length?`<section class="sec" id="k-facts" aria-labelledby="k-facts-h"><h2 id="k-facts-h">מאחורי הדיבוב</h2><ul class="facts">${F.map(f=>`<li>${esc(f)}</li>`).join("")}</ul></section>`:""};
function jumpNav(p,vers,hasCrew){if(partsBlock(p))return"";const has=k=>p.cr.some(c=>c[1]===k),crew=hasCrew?CREW_TOP.find(has):null;
 const J=[trOf(p)?["tr-h","טריילר"]:null,[].concat(OPS[p.title+"|"+(p.y1||"")]||[]).length?["k-op","פתיח"]:null,crew?["k-"+crew,"צוות הדיבוב"]:null,VOICE.find(has)?["k-"+VOICE.find(has),"מדבבים"]:null,hasCrew&&has("music")?["k-music","מוזיקה ושירה"]:null,epsOf(p).length?["k-eps","פרקים"]:null,factsOf(p).length?["k-facts","מאחורי הדיבוב"]:null,vers?["k-vers","גרסאות"]:null].filter(Boolean);
 return J.length<2?"":`<nav class="chips jump" aria-label="קפיצה לחלק בדף">${J.map(([id,t])=>`<button type="button" class="chip" data-jump="${id}">${t}</button>`).join("")}</nav>`}
/* title page takes its colours from the poster (Elior 1.1.2027 - mockup t24/t09; the header stays as is; off in light / high contrast by CSS) */
function posterTint(p){const u=p&&p.poster;if(!(u&&/^https:\/\//.test(u)))return;const at=location.pathname,K="ed-tint:"+u;
 const set=c=>{if(location.pathname!==at||!c)return;const v=document.documentElement,[h,s]=c,S=Math.min(s,45);/* one even colour (Elior 1.1: "צבע אחיד") */v.style.setProperty("--tb",`hsl(${h} ${S}% 12%)`);v.style.setProperty("--tc",`hsl(${h} ${S}% 16%)`);v.style.setProperty("--tl",`hsl(${h} ${S}% 24%)`);v.style.setProperty("--ta",`hsl(${h} 85% 74%)`);v.classList.add("ptint")};
 let c=null;try{c=JSON.parse(localStorage.getItem(K)||"null")}catch(e){}if(c)return set(c);
 loadPic(u).then(i=>{const W=32,H=48,cv=document.createElement("canvas");cv.width=W;cv.height=H;const x=cv.getContext("2d");x.drawImage(i,0,0,W,H);const d=x.getImageData(0,0,W,H).data,B=new Array(24).fill(0),S=new Array(24).fill(0);
  for(let k=0;k<d.length;k+=4){const r=d[k]/255,g=d[k+1]/255,b=d[k+2]/255,mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2,dl=mx-mn;if(!dl||l<.18||l>.85)continue;const sa=dl/(1-Math.abs(2*l-1));let h=mx===r?((g-b)/dl)%6:mx===g?(b-r)/dl+2:(r-g)/dl+4;h=(h*60+360)%360;const bi=Math.floor(h/15)%24,w=sa**4;B[bi]+=w;S[bi]+=sa*w}
  const o=B.map((w,i)=>[w,i]).sort((a,b)=>b[0]-a[0]);if(!o[0][0])return;const i1=o[0][1],i2=(o.find(q=>Math.abs(q[1]-i1)>2&&q[0]>0)||o[0])[1];
  const c=[i1*15+7,Math.round(Math.max(45,S[i1]/B[i1]*100)),i2*15+7];try{localStorage.setItem(K,JSON.stringify(c))}catch(e){}set(c)}).catch(()=>{})}
function prod(id){const p=P[id];if(!p)throw 0;
 const same=(a,b)=>(a.work||"")!==(b.work||"")||(a.kind&&b.kind&&a.kind!=="אחר"&&b.kind!=="אחר"&&a.kind!==b.kind)?false:/* a series and a film of one name are never versions of each other (Elior 29.12: ספר הג'ונגל) */a.orig&&b.orig?tkey(a.orig)===tkey(b.orig):Math.abs((a.y1||0)-(b.y1||0))<=2,grp=(byBase.get(tkey(p.base))||[]).filter(x=>x!==p&&x.cr.length),vers=grp.filter(x=>same(x,p)),alike=grp.filter(x=>!same(x,p));
 const hasCrew=CREW.some(k=>p.cr.some(c=>c[1]===k));
 render(`<div class="stack">
 <nav class="crumb" aria-label="מיקום"><a href="/browse?type=${encodeURIComponent(p.kind)}">${p.kind==="סרט"?"סרטים":p.kind==="סדרה"?"סדרות":"כותרים"}</a>${p.y1?" ‹ "+p.y1:""}</nav>
 <section class="card hero has-bg">${heroBg(p)}${pst(p)}<div style="flex:1;min-width:0"><div class="chips"><span class="chip on">${esc(p.kind==="אחר"?"כותר":p.kind)}</span>${isOut(p)?`<span class="chip soon">${soonTx(p)}</span>`:""}</div>
 <h1>${(t=>t.startsWith("<span")?`<span role="text">${t}</span>`:t)(titleH(p.title))}</h1>${p.orig?`<p class="muted orig" style="margin:0">${p.orig.split(/\s+\/\s+/).map(x=>`<bdi dir="auto" class="on"${/[\u3040-\u30ff\u4e00-\u9fff]/.test(x)?' lang="ja"'+(x.length<=9?' style="white-space:nowrap"':""):""}>${esc(x)}</bdi>`).join("")}</p>`:""}${(p.was||[]).length?`<p class="muted" style="margin:0">שודרה בעבר בשם: ${p.was.map(esc).join(", ")}</p>`:""}${(p.aka||[]).filter(x=>x!==p.title&&!(p.was||[]).includes(x)).length?`<p class="muted" style="margin:0">נקרא גם: ${p.aka.filter(x=>x!==p.title&&!(p.was||[]).includes(x)).map(esc).join(", ")}</p>`:""}<div class="fol-me">${folBtn("t",p.okey,p.title)}</div><div class="fol-row plr fly tfly">${tIcons(p)}</div>
 ${vers.length?(()=>{/* dub version switcher, design א (Elior 23.12): every Hebrew dub of this show, year + where it aired; the current one marked */const L=[p,...vers].sort((a,b)=>(a.y1||0)-(b.y1||0)),sub=v=>v.variant&&!/^(?:דיבוב עברי|דיבוב לעברית|סדרה|סרט|(?:19|20)\d\d)$/.test(v.variant)&&v.variant!==v.kind?v.variant:String(v.platform||(v.channels||[])[0]||v.studio||"").split(", ")[0];return `<nav class="vsw" aria-label="גרסאות דיבוב">${L.map(v=>`<a href="${pl(v.id)}"${v===p?' aria-current="page"':""}><b>${v.y1?ltr(v.y1):"ללא שנה"}</b>${sub(v)?`<small><bdi dir="auto">${esc(sub(v))}</bdi></small>`:""}</a>`).join("")}</nav>`})():""}${(()=>{const v=new Set(),c=new Set();for(const x of p.cr)(VOICE.includes(x[1])?v:c).add(x[0]);for(const x of p.cr)if(VOICE.includes(x[1]))c.delete(x[0]);return nStrip([v.size&&["מדבבים",v.size],c.size&&["צוות",c.size]])})()}<dl class="stats">${yrs(p)?`<div><dt>${p.ongoing||p.y2&&p.y2!==p.y1?"שנים":"שנה"}</dt><dd>${yrsH(p)}</dd></div>`:""}${p.rerelease?`<div><dt>הקרנה מחודשת</dt><dd>${ltr(p.rerelease)}</dd></div>`:""}${platBox(p)}${p.studio?`<div class="${p.studio.length>10||(!p.studio.includes(", ")&&LOGO[p.studio])?"wide":""}${!p.studio.includes(", ")&&LOGO[p.studio]?" st1":""}"><dt>${p.studio.includes(", ")?"אולפנים":"אולפן"}</dt><dd>${p.studio.split(", ").map(x=>`<span class="st-l">${logo(x)}${p.stWas&&p.stWas[x]?`<span class="stn"><a href="/s/${encodeURIComponent(ST_NOW[x]||x)}">${esc(x)}</a><small class="st-was">לשעבר <bdi>${esc(p.stWas[x])}</bdi></small></span>`:`<a href="/s/${encodeURIComponent(ST_NOW[x]||x)}">${esc(x)}</a>`}</span>`).join(" ")}</dd></div>`:""}${p.dist?`<div class="wide st1"><dt>הפצה</dt><dd><span class="st-l">${logo(p.dist)}<a href="${dl(p.dist)}"><bdi dir="auto">${esc(p.dist)}</bdi></a></span></dd></div>`:""}${p.eps?`<div><dt>פרקים</dt><dd>${esc(p.eps)}</dd></div>`:p.kind==="סרט"&&p.len?`<div><dt>אורך</dt><dd>${esc(p.len)}</dd></div>`:""}</dl>
 ${p.plot?`<p style="margin:12px 0 0">${esc(/* a long plot cut off by its source ends with "…" (QA 29.12) */p.plot.length>120&&!/[.!?"״)…]\s*$/.test(p.plot)?p.plot.trim()+"…":p.plot).replace(/[^\s-]+(?:-[^\s-]+)+/g,w=>`<span class="nw">${w}</span>`)/* "יקרת-ערך" is not split at its hyphen */}</p>`:""}</div></section>
 ${jumpNav(p,vers.length,hasCrew)}
 ${trailerBlock(p)}
 ${opBlock(p)}
 ${partsBlock(p)||((hasCrew?crewTop(p):"")+crewBlock(p,VOICE)+(hasCrew?crewBlock(p,["music"]):""))}
 ${epsBlock(p)}
 ${factsBlock(p)}
 ${vers.length?`<section class="sec" id="k-vers"><h2>גרסאות דיבוב נוספות</h2><div class="rows">${vers.map(v=>`<div class="row"><div class="l"><span class="t">${prodLink(v)}</span><span class="s">${[v.variant&&v.variant!==v.kind&&!/^\d{4}/.test(v.variant)?esc(v.variant):"",prodSub(v)].filter(Boolean).join(" · ")}</span></div></div>`).join("")}</div><a class="btn" href="/c/${encodeURIComponent(p.base)}">השוואה בין הגרסאות</a></section>`:""}
 ${alike.length?`<section class="sec"><h2>כותרים נוספים באותו שם</h2><div class="rows">${alike.map(v=>`<div class="row"><div class="l"><span class="t">${prodLink(v)}</span><span class="s">${prodSub(v)}</span></div></div>`).join("")}</div></section>`:""}
 ${!p.cr.length?`<p class="note">עדיין אין קרדיטים לכותר הזה.</p>`:""}
 ${(()=>{try{return localStorage.getItem("ed-admin")}catch(e){return null}})()?`<a class="btn" href="/admin?edit=${p.id}">עריכת פרטי הכותר</a>`:""}
 <section class="card"><h2>חסר קרדיט או שיש טעות?</h2><p class="muted">ספרו לנו מה חסר, ואם אפשר צרפו קישור למקור.</p><a class="btn pri" href="/fix?p=${p.id}">דיווח על קרדיט חסר</a></section>
 </div>`,p.title);posterTint(p)
}

function person(name,prm){const L=people.get(name);if(!L)throw 0;
 const bd=bdayAge(name);const voice=L.filter(x=>VOICE.includes(x.k)), crew=L.filter(x=>CREW.includes(x.k));
 const prodsV=new Set(voice.map(x=>x.p));
 const chars=new Set();voice.forEach(x=>(x.r||"").split("/").map(s=>s.trim()).filter(s=>s&&s!=="דמויות שונות").forEach(s=>chars.add(x.p.id+"|"+s)));
 const today=new Date().toISOString().slice(0,10),out=x=>(x.p.premiere&&x.p.premiere>today)||(xdy(x,L)||0)>+today.slice(0,4);/* a title not out yet doesn't stretch the years */const fy=x=>cdy(x)||xdy(x,L);/* Elior 24.12: the same year the list groups the credit under (Ishim's per-person year, the dub year, else the title's year) */const BY=+String((lifeOf(name)||[])[0]||"").slice(0,4)||0;/* 27.12: a year from before the person could talk is an older dub of the title, not theirs */const first=L.filter(x=>!out(x)&&fy(x)&&(!BY||fy(x)>=BY+7)).sort((a,b)=>fy(a)-fy(b)||(a.p.premiere||"9").localeCompare(b.p.premiere||"9")||a.p.title.localeCompare(b.p.title,"he"))[0];
 const yf=prm.get("y")||"";const gy=x=>cdy(x)||xdy(x,L);/* group by the year the credit was dubbed */
 const byYear=new Set(voice.map(gy)).size<=8;const decade=y=>y?String(y):"ללא שנה";
 const groups=new Map();
 /* characters from different seasons are separate lines, each under its season's year (Elior / Shiraz 31.12, "כמו באישים") */
 const voiceS=voice.flatMap(x=>{if(!x.p.cs||(x.p.seasons||[]).length<2)return[x];const R=String(x.r||"").split(/\s*\/\s*/).filter(Boolean);if(!R.length){const L=csOf(x.p,name);return[L?Object.assign({},x,{sS:L,sK:L.join(",")}):x]}
  const by=new Map();for(const r of R){const L=csOf(x.p,name,r.replace(/\s*\([^()]*\)\s*$/,"").trim());const k=L?L.join(","):"";if(!by.has(k))by.set(k,{L,R:[]});by.get(k).R.push(r)}
  return[...by.values()].map(o=>o.L?Object.assign({},x,{r:o.R.join(" / "),sS:o.L,sK:o.L.join(",")}):Object.assign({},x,{r:o.R.join(" / ")}))});
 for(const x of voiceS.sort((a,b)=>(gy(b)||0)-(gy(a)||0)||byDub(a.p,b.p))){const g=out(x)?"בקרוב":decade(gy(x));if(yf&&g!==yf)continue;if(!groups.has(g))groups.set(g,[]);/* one line per title (Kobi 28.12: נינג'גו three times, one per season/studio): the roles of every line joined */const G=groups.get(g),same=G.find(y=>y.p===x.p&&(y.k==="guest")===(x.k==="guest")&&(y.sK||"")===(x.sK||""));if(same){if(!same.merged)G[G.indexOf(same)]=Object.assign({},same,{merged:1});const m=G.find(y=>y.p===x.p&&(y.k==="guest")===(x.k==="guest")&&(y.sK||"")===(x.sK||""));m.r=mergeRoles(m.r||"",x.r||"");continue}G.push(x.sS?Object.assign({},x,{r:(x.r?x.r+" ":"")+"("+seasLbl(x.sS)+")"})/* only some seasons: "סופיה (עונה 4)" (Elior 31.12) */:x)}
 const allG=[...new Set(voice.sort((a,b)=>(gy(b)||0)-(gy(a)||0)||byDub(a.p,b.p)).map(x=>out(x)?"בקרוב":decade(gy(x))))];
 const co=new Map();for(const x of voice){for(const c of x.p.cr){if(c[0]!==name&&VOICE.includes(c[1]))co.set(c[0],(co.get(c[0])||0)+1)}}
 const top=[...co].sort((a,b)=>b[1]-a[1]).slice(0,8).filter(t=>t[1]>1);
 const dirs=new Map();for(const x of voice){for(const c of x.p.cr){if(c[1]==="director"&&c[0]!==name)dirs.set(c[0],(dirs.get(c[0])||0)+1)}}
 const topD=[...dirs].sort((a,b)=>b[1]-a[1]).slice(0,4).filter(t=>t[1]>1);
 const roleTags=[crew.some(x=>x.k==="director")?"בימוי דיבוב":"",voice.length?"דיבוב":"",crew.some(x=>x.k!=="music"&&/תרגום/.test(x.r||""))?"תרגום":"",crew.some(x=>x.k==="producer")?"הפקת דיבוב":"",crew.some(x=>x.k==="music")?(crew.filter(x=>x.k==="music").every(x=>/שירה|ביצוע|שיר |^"/.test(x.r||"שירה"))?"שירה":"מוזיקה"):""].filter(Boolean);
 render(`<div class="stack">
 <nav class="crumb" aria-label="מיקום">${voice.length?`<a href="/voices">מדבבים</a>`:`<a href="/directors">צוות</a>`}</nav>
 <section class="card hero pbg${bd?" bday":""}">${bd?confetti():""}${(u=>u?`<div class="hero-bg" aria-hidden="true" style="background-image:url('${esc(u).replace(/'/g,"%27")}')"></div>`:"")(PH[name])}${av(name,1)}<div style="flex:1;min-width:0"><div class="chips">${withJobs(roleTags,voice,crew).map(t=>`<span class="chip role">${t}</span>`).join("")}</div><h1>${esc(name)}</h1>${akaOf(name).length?`<p class="orig" style="margin:2px 0 0">${akaOf(name).length>1?"כינויים":"כינוי"}: ${akaOf(name).map(esc).join(", ")}</p>`:""}${bd?`<p class="bd-tag"><span aria-hidden="true">🎂</span> יום הולדת ${ltr(bd)} היום</p>`:""}<div class="fol-me">${folBtn("n",name)}</div><div class="fol-row plr fly">${pIcons(name)}</div>
 <dl class="stats pinfo">${(()=>{const L=lifeOf(name);if(!L||!L[0])return"";const age=(b,e)=>{const B=new Date(b),E=e?new Date(e):new Date();let n=E.getFullYear()-B.getFullYear();if(E.getMonth()<B.getMonth()||(E.getMonth()===B.getMonth()&&E.getDate()<B.getDate()))n--;return n};const full=/^\d{4}-\d\d-\d\d$/.test(L[0]);return `<div class="${first?"":"wide "}top"><dt>תאריך לידה</dt><dd>${ltr(fmtDate(L[0]))}${!L[1]&&full?` <span class="muted">(${age(L[0])})</span>`:""}</dd></div>`+(L[1]?`<div class="wide top"><dt>תאריך פטירה</dt><dd>${ltr(fmtDate(L[1]))}${full&&/^\d{4}-\d\d-\d\d$/.test(L[1])?` <span class="muted">(בגיל ${age(L[0],L[1])})</span>`:""}</dd></div>`:"")})()}${first?`<div class="${lifeOf(name)&&lifeOf(name)[0]?"":"wide"}"><dt>תחילת פעילות</dt><dd>${ltr(fy(first))}</dd></div>`:""}</dl>${nStrip([voice.length&&["דיבוב",prodsV.size],voice.length&&chars.size&&["דמויות",chars.size],crew.length&&["צוות",new Set(crew.map(x=>x.p)).size]])}</dl></div></section>
 ${(PFACTS[name]||[]).length?`<section class="sec" aria-labelledby="pf-h"><h2 id="pf-h">בעולם הדיבוב</h2><ul class="facts">${PFACTS[name].map(f=>`<li>${esc(f)}</li>`).join("")}</ul></section>`:""}
 ${knownFor(name,voice)}
 <div class="two"><div class="stack">
 ${voice.length?`${yrPick(name,allG,yf)}
 ${[...groups].map(([g,xs])=>`<section class="sec"><h2>${esc(g)} <span class="muted" style="font-size:.95rem;font-weight:400">(${xs.length})</span></h2><div class="rows">${xs.map(x=>`<div class="row"><div class="rowl">${pst(x.p,1)}<div class="l"><span class="t">${prodLink(x.p)} ${x.k==="guest"&&!/^\s*(דמויות|קולות|תפקידים)\s+(שונות|נוספות|נוספים|שונים)\s*$/.test(x.r||"")?(x.p.kind==="סדרה"?'<span class="tag">תפקיד אורח</span>':'<span class="tag">קול נוסף</span>'):""}</span>${x.r?`<span class="s">${roleLinks(x.r,x.p)}</span>`:x.k==="guest"?"":'<span class="s">תפקיד לא צוין</span>'}</div></div>${(x.k==="cast"||x.k==="guest")&&x.r?(()=>{const r0=String(x.r).split("/")[0].trim();return chPic(chImg(x.p,r0)||chImgKey(chKeyOf(r0),name,x.p,r0),"rch")})():""}</div>`).join("")}</div></section>`).join("")}`:""}
 ${(()=>{/* one line per title, all of the person's jobs on it together ("בימוי דיבוב, הקלטה"); songs get their own section */
 const block=(h,L,lab)=>{if(!L.length)return"";/* the year this person worked on the title, not the title's own (Elior 25.12) */const Y=new Map();for(const x of L){const y=fy(x)||0;if(y&&(!Y.has(x.p)||y<Y.get(x.p)))Y.set(x.p,y)}const g=new Map();for(const x of L.sort((a,b)=>(Y.get(b.p)||0)-(Y.get(a.p)||0)||byDub(a.p,b.p))){if(!g.has(x.p))g.set(x.p,[]);const l=lab(x);if(l&&!g.get(x.p).includes(l))g.get(x.p).push(l)}
  return `<section class="sec"><h2>${h}</h2><div class="rows">${[...g].map(([p,labs])=>`<div class="row"><div class="l"><span class="t">${prodLink(p)}</span><span class="s">${esc(labs.join(", ").replace(new RegExp("\\s*\\("+Y.get(p)+"\\)","g"),""))}${labs.length&&Y.get(p)?" · ":""}${Y.get(p)||""}</span></div></div>`).join("")}</div></section>`};
 const song=crew.filter(x=>x.k==="music"),work=crew.filter(x=>x.k!=="music");
 return block("בצוות הדיבוב",work,x=>x.k==="other"&&x.r?x.r:KIND[x.k]+(x.r&&x.k!=="director"?" · "+x.r:""))
  +block("מוזיקה ושירה",song,x=>songsT((x.r||"").replace(/\s*\((?:ביצוע|שירה)\)\s*/g," ").trim())||"שירה")})()}
 </div><aside class="stack" aria-label="קשרים">
 ${top.length?`<section class="sec"><h2>עבדו יחד</h2><div class="rows">${top.map(([n,c])=>`<div class="row"><a class="t" href="${nl(n)}">${esc(n)}</a><span class="s muted">${c===1?"הפקה משותפת אחת":c===2?"שתי הפקות משותפות":c+" הפקות משותפות"}</span></div>`).join("")}</div></section>`:""}
 ${topD.length?`<section class="sec"><h2>בבימוי של</h2><div class="rows">${topD.map(([n,c])=>`<div class="row"><a class="t" href="${nl(n)}">${esc(n)}</a><span class="s muted">${nP(c)}</span></div>`).join("")}</div></section>`:""}
 <section class="card"><h2>חסר קרדיט?</h2><p class="muted">מכירים תפקיד שלא מופיע כאן?</p><a class="btn pri" href="/fix?n=${encodeURIComponent(name)}">דיווח על קרדיט חסר</a></section>
 </aside></div></div>`,name)
}

function compare(base){const vs=(byBase.get(tkey(base))||[]).slice().sort((a,b)=>(a.y1||0)-(b.y1||0));if(vs.length<2)throw 0;
 const chars=new Map();vs.forEach((v,i)=>v.cr.filter(c=>VOICE.includes(c[1])).forEach(c=>{const ks=(c[2]||"").split("/").map(s=>s.trim()).filter(s=>s&&s!=="דמויות שונות");for(const k of ks){if(!chars.has(k))chars.set(k,vs.map(()=>[]));chars.get(k)[i].push(c[0])}}));
 const rows=[...chars].sort((a,b)=>b[1].filter(x=>x.length).length-a[1].filter(x=>x.length).length);
 render(`<div class="stack"><nav class="crumb" aria-label="מיקום"><a href="${pl(vs[0].id)}">${esc(base)}</a> ‹ השוואה</nav><h1>השוואת גרסאות: ${esc(base)}</h1>
 <div class="scroll card" style="padding:4px 10px"><table><caption class="sr">דמויות ומדבבים בכל גרסה</caption><thead><tr><th scope="col">דמות</th>${vs.map(v=>`<th scope="col"><a href="${pl(v.id)}">${esc(v.variant||v.title)}</a><br><span class="muted">${yrsH(v)}</span></th>`).join("")}</tr></thead>
 <tbody>${rows.map(([k,cols])=>`<tr><th scope="row">${esc(k)}</th>${cols.map(ns=>`<td>${ns.length?ns.map(n=>`<a href="${nl(n)}">${esc(n)}</a>`).join("<br>"):'<span class="muted">-</span>'}</td>`).join("")}</tr>`).join("")}</tbody></table></div></div>`,"השוואה - "+base)
}

function studio(s){if(!studios.has(s)&&STHE[s])s=STHE[s];if(ST_NOW[s]){s=ST_NOW[s];history.replaceState(null,"","/s/"+encodeURIComponent(s))}const L0=studios.get(s);if(!L0)throw 0;/* newest first */const L=[...L0].sort(newerFirst);
 const ppl=new Map();L.forEach(p=>p.cr.forEach(c=>{if(VOICE.includes(c[1]))ppl.set(c[0],(ppl.get(c[0])||0)+1)}));
 render(`<div class="stack"><section class="card st-hero">${logo(s,1)}<div class="st-tx"><h1><bdi>${esc(s)}</bdi></h1>${STEN[s]?`<p class="orig" lang="en" dir="ltr" style="margin:2px 0 0">${esc(STEN[s])}</p>`:""}${ST_WAS[s]?`<p class="st-was">לשעבר <bdi>${esc(ST_WAS[s])}</bdi></p>`:""}<p class="muted">אולפן דיבוב · ${L.length.toLocaleString("he-IL")} הפקות</p></div></section>
 <section class="sec"><h2>הפקות</h2><div class="rows pgrid">${L.map(p=>`<div class="row"><div class="rowl">${pst(p,1)}<div class="l"><span class="t">${prodLink(p)}</span><span class="s">${prodSub(p)}</span></div></div></div>`).join("")}</div></section>
 <section class="sec"><h2>קולות האולפן</h2><p class="muted" style="margin:-4px 0 8px">${ppl.size.toLocaleString("he-IL")} מדבבים דיבבו באולפן לאורך השנים</p><div class="chips" id="st-ppl">${[...ppl].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],"he")).map(([n],i)=>`<a class="chip"${i>=40?" hidden":""} href="${nl(n)}">${esc(n)}</a>`).join("")}</div>${ppl.size>40?`<button type="button" class="btn st-pall" aria-expanded="false" aria-controls="st-ppl" style="margin-top:10px">כל המדבבים (${ppl.size.toLocaleString("he-IL")})</button>`:""}</section></div>`,s);
 /* every voice of the studio, not only the 40 most frequent (Elior 30.12 "למה אני לא מופיע?") */{const b=document.querySelector(".st-pall");if(b)b.addEventListener("click",()=>{const open=b.getAttribute("aria-expanded")!=="true";document.querySelectorAll("#st-ppl .chip").forEach((c,i)=>{if(i>=40)c.hidden=!open});b.setAttribute("aria-expanded",String(open));b.textContent=open?"פחות מדבבים":`כל המדבבים (${ppl.size.toLocaleString("he-IL")})`})}
}

// a distributor (who brought the title to Israel - not the dubbing studio): its titles, newest first, logo like a studio's
const dl=x=>"/d/"+encodeURIComponent(x);
function distPage(s){const L=P.filter(p=>p&&p.dist===s).sort(newerFirst);if(!L.length)throw 0;const en=(L.find(p=>p.distEn)||{}).distEn;
 render(`<div class="stack"><section class="card st-hero">${logo(s,1)}<div class="st-tx"><h1><bdi>${esc(s)}</bdi></h1>${en?`<p class="orig" lang="en" dir="ltr" style="margin:2px 0 0">${esc(en)}</p>`:""}<p class="muted">חברת הפצה · ${nP(L.length)}</p></div></section>
 <section class="sec"><h2>הפקות</h2><div class="rows pgrid">${L.map(p=>`<div class="row"><div class="rowl">${pst(p,1)}<div class="l"><span class="t">${prodLink(p)}</span><span class="s">${prodSub(p)}</span></div></div></div>`).join("")}</div></section></div>`,s)}
const tvl=x=>"/tv/"+encodeURIComponent(x);
const chanOf=p=>[...new Set([...platList(p),...(p.channels||[]).map(vodOne)].filter(Boolean))];
let CHX=null;const chanIndex=()=>{if(!CHX){const m=new Map();for(const p of P)if(p.cr.length)for(const c of chanOf(p))m.set(c,(m.get(c)||0)+1);CHX=[...m].sort((a,b)=>b[1]-a[1])}return CHX};
function chanPage(raw){const s=decodeURIComponent(raw);const L=P.filter(p=>p.cr.length&&chanOf(p).includes(s)).sort(newerFirst);if(!L.length)throw 0;
 /* a channel's range starts no earlier than its launch (_chsince; KidZ 2017 - older titles aired there later) */const ys=L.map(p=>p.y1).filter(Boolean),cs=+(((OV&&OV._chsince)||{})[s]||0),y0=ys.length?Math.max(cs,Math.min(...ys)):0,cu=+(((OV&&OV._chuntil)||{})[s]||0),y1=(m=>cu&&m>cu?cu:m)(Math.max(0,...L.map(p=>p.y2||p.y1||0))),kinds=new Map();L.forEach(p=>kinds.set(p.kind,(kinds.get(p.kind)||0)+1));
 const decOf=p=>p.y1?Math.floor(p.y1/10)*10:0,dec=[...new Set(L.map(decOf).filter(Boolean))].sort((a,b)=>b-a),what=PL_CIN.test(s)?"הקרנה בקולנוע":PL_STR.test(s)?"שירות צפייה":"ערוץ שידור";
 const KN={"סדרה":"סדרות","סרט":"סרטים"};
 render(`<div class="stack"><section class="card st-hero">${LOGO[s]?logo(s,1):PL_CIN.test(s)?`<span class="tv-ph" aria-hidden="true"><svg viewBox="0 0 24 24" width="52" height="52" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11h16v8a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z"/><path d="M4 11l-.6-3.2a1 1 0 0 1 .8-1.2l13.8-2.5a1 1 0 0 1 1.2.8L19.6 7 4 11z"/><path d="M8.5 6.2l2 3.6M13 5.4l2 3.6"/></svg></span>`:`<span class="tv-ph" aria-hidden="true">${esc(s.replace(/^ערוץ\s+/,"").slice(0,2))}</span>`}<div class="st-tx"><h1><bdi>${esc(s)}</bdi></h1>${STEN[s]?`<p class="orig" lang="en" dir="ltr" style="margin:2px 0 0">${esc(STEN[s])}</p>`:""}<p class="muted">${what} · ${L.length.toLocaleString("he-IL")} כותרים מדובבים${y0?`<br>${(a=>ltr(a===y1?a:a+"-"+y1))(Math.max(y0,PL_START[s]||0))}`:""}</p></div></section>
 <dl class="stats">${[...kinds].sort((a,b)=>b[1]-a[1]).map(([k,n])=>`<div><dt>${KN[k]||"אחר"}</dt><dd>${n}</dd></div>`).join("")}</dl>
 ${dec.length>1?`<nav class="chips jump yrs tv-dec" aria-label="סינון לפי עשור"><button type="button" class="chip on" aria-pressed="true" data-dec="">הכול</button>${dec.map(d=>`<button type="button" class="chip" aria-pressed="false" data-dec="${d}">${(m=>ltr(m===d?String(d):d+"-"+m))(Math.max(...L.filter(p=>decOf(p)===d).map(p=>p.y1)))}</button>`).join("")}</nav>`:""}
 <section class="sec"><h2>כותרים</h2><div class="rows tv-rows pgrid">${L.map(p=>`<div class="row" data-dec="${decOf(p)}"><div class="rowl">${pst(p,1)}<div class="l"><span class="t">${prodLink(p)}</span><span class="s">${prodSub(p)}</span></div></div></div>`).join("")}</div></section></div>`,s)}
document.addEventListener("click",e=>{const b=e.target.closest(".tv-dec [data-dec]");if(!b)return;const d=b.dataset.dec;for(const x of b.parentElement.children)x.setAttribute("aria-pressed",x===b),x.classList.toggle("on",x===b);document.querySelectorAll(".tv-rows .row").forEach(r=>r.hidden=!!d&&r.dataset.dec!==d)});
function directors(){
 const dm=new Map();P.forEach(p=>p.cr.forEach(c=>{if(c[1]==="director")dm.set(c[0],(dm.get(c[0])||0)+1)}));
 const top=[...dm].sort((a,b)=>b[1]-a[1]);
 render(`<div class="stack"><h1>במאים ואולפנים</h1>
 ${studios.size?`<section class="sec"><h2>אולפנים</h2><div class="chips">${[...studios].map(([s,l])=>`<a class="btn" href="/s/${encodeURIComponent(s)}">${esc(s)} (${l.length})</a>`).join("")}</div></section>`:""}
 <section class="sec"><h2>במאי דיבוב <span class="muted" style="font-size:.95rem;font-weight:400">(${top.length})</span></h2><div class="rows">${top.slice(0,150).map(([n,c])=>`<div class="row"><a class="t" href="${nl(n)}">${esc(n)}</a><span class="s muted">${nP(c)}</span></div>`).join("")}</div></section></div>`,"במאים ואולפנים")
}

function newest(){const L=newList();
 render(`<div class="stack"><h1>חדש בדיבוב</h1><p class="muted">הפקות מ-2025 ואילך, וסדרות שעדיין משודרות.</p><div class="rows pgrid">${L.map(p=>`<div class="row"><div class="rowl">${pst(p,1)}<div class="l"><span class="t">${prodLink(p)}</span><span class="s">${prodSub(p)}</span><span class="s cnt-m">${crN(p.cr.length)}</span></div></div><span class="tag cnt-d">${crN(p.cr.length)}</span></div>`).join("")}</div></div>`,"חדש בדיבוב")
}

function browse(prm){
 const type=prm.get("type")||"",dec=prm.get("d")||"",ch=prm.get("ch")||"",only=prm.get("cr")==="1",sort=prm.get("sort")||"new",page=+(prm.get("pg")||1);
 const chOf=p=>p.channels.length?p.channels:String(p.platform||"").split(/\s*,\s*/).filter(Boolean),chC=new Map();for(const p of P)if(p.cr.length)for(const c of new Set(chOf(p)))chC.set(c,(chC.get(c)||0)+1);const chans=[...chC.keys()].sort((a,b)=>chC.get(b)-chC.get(a)||a.localeCompare(b,"he"))/* most used first (Elior 27.12) */;
 let L=P.filter(p=>p.cr.length&&(!type||p.kind===type)&&(!ch||chOf(p).includes(ch))&&(!only||p.cr.length)&&(!dec||(p.y1&&String(Math.floor(p.y1/10)*10)===dec)));
 L.sort(sort==="abc"?(a,b)=>a.title.localeCompare(b.title,"he"):sort==="cr"?(a,b)=>b.cr.length-a.cr.length:byNew);
 const per=60,pages=Math.max(1,Math.ceil(L.length/per)),cur=Math.min(page,pages),shown=L.slice((cur-1)*per,cur*per);
 const opt=(v,l,sel)=>`<option value="${esc(v)}"${v===sel?" selected":""}>${esc(l)}</option>`;
 const decs=[...new Set(P.map(p=>p.y1&&Math.floor(p.y1/10)*10).filter(Boolean))].sort((a,b)=>b-a);
 const TYPES=[["","הכול"],["סרט","סרטים"],["סדרה","סדרות"],["אחר","ללא פרטים"]],SORTS=[["new","מהחדש לישן"],["abc","לפי א-ב"],["cr","הכי הרבה קרדיטים"]];
 const grp=(nm,leg,L2,sel)=>`<fieldset class="fs-g"><legend>${leg}</legend><div class="fs-o">${L2.map(([v,l])=>`<label><input type="radio" name="${nm}" value="${esc(v)}"${v===sel?" checked":""}><span>${esc(l)}</span></label>`).join("")}</div></fieldset>`;
 const act=[dec&&"שנות ה-"+dec,ch,sort!=="new"&&(SORTS.find(x=>x[0]===sort)||[])[1]].filter(Boolean),nAct=[dec,ch].filter(Boolean).length+(sort!=="new"?1:0);
 render(`<div class="stack"><div class="br-top"><h1>עיון וסינון</h1><button type="button" class="btn br-f" id="br-f" aria-haspopup="dialog" aria-controls="br-dlg"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M3 5h18v2H3zm3 6h12v2H6zm4 6h4v2h-4z"/></svg>סינון${nAct?`<b class="br-n" aria-label="${nAct} פעילים">${nAct}</b>`:""}</button></div>
 <nav class="chips br-ch" aria-label="סוג">${TYPES.map(([v,l])=>`<a class="chip" href="${bq(prm,{type:v,pg:1})}"${v===type?' aria-current="true"':""}>${l}</a>`).join("")}</nav>
 <p class="muted" role="status">${L.length.toLocaleString("he")} כותרים${act.length?" · "+act.map(esc).join(" · "):""}${pages>1?` · עמוד ${cur} מתוך ${pages}`:""}${act.length?` · <a href="/browse${type?"?type="+encodeURIComponent(type):""}">ניקוי הסינון</a>`:""}</p>
 <div class="rows pgrid">${shown.map(p=>`<div class="row"><div class="rowl">${pst(p,1)}<div class="l"><span class="t">${prodLink(p)}</span><span class="s">${prodSub(p)}</span><span class="s cnt-m">${crN(p.cr.length)}</span></div></div><span class="tag cnt-d">${crN(p.cr.length)}</span></div>`).join("")||'<p class="muted">אין תוצאות.</p>'}</div>
 ${pages>1?`<nav class="chips" aria-label="עמודים">${cur>1?`<a class="btn" href="${bq(prm,{pg:cur-1})}">הקודם</a>`:""}${cur<pages?`<a class="btn" href="${bq(prm,{pg:cur+1})}">הבא</a>`:""}</nav>`:""}
 </div>
 <dialog id="br-dlg" class="br-dlg" aria-labelledby="br-h"><form id="ff" method="dialog"><div class="br-hd"><h2 id="br-h">סינון</h2><button type="button" class="btn" id="br-x">סגירה</button></div><div class="br-body">
 ${grp("type","סוג",TYPES,type)}${grp("d","עשור",[["","הכול"],...decs.map(d=>[String(d),"שנות ה-"+d])],dec)}${grp("ch","גוף שידור",[["","הכול"],...chans.map(c=>[c,c])],ch)}${grp("sort","מיון",SORTS,sort)}
 </div><div class="br-ft"><button type="button" class="btn" id="br-clr">ניקוי</button><button type="submit" class="btn br-go" id="br-go"></button></div></form></dialog>`,"עיון וסינון");
 const dlg=$("#br-dlg"),f=$("#ff");
 const cnt=()=>{const o=Object.fromEntries(new FormData(f));return P.filter(p=>p.cr.length&&(!o.type||p.kind===o.type)&&(!o.ch||chOf(p).includes(o.ch))&&(!o.d||(p.y1&&String(Math.floor(p.y1/10)*10)===o.d))).length};
 const upd=()=>{$("#br-go").textContent="הצגת "+cnt().toLocaleString("he")+" כותרים"};upd();
 f.addEventListener("change",upd);
 $("#br-f").addEventListener("click",()=>{dlg.showModal();const c=dlg.querySelector("input:checked");c&&c.focus()});
 $("#br-x").addEventListener("click",()=>dlg.close());
 dlg.addEventListener("click",e=>{if(e.target===dlg)dlg.close()});
 $("#br-clr").addEventListener("click",()=>{for(const g of["type","d","ch","sort"]){const i=f.querySelector(`input[name="${g}"]`);if(i)i.checked=true}upd()});
 f.addEventListener("submit",e=>{e.preventDefault();const o={};for(const [k,v] of new FormData(f))if(v&&!(k==="sort"&&v==="new"))o[k]=v;dlg.close();go("/browse?"+new URLSearchParams(o))});
}
function bq(prm,ch){const o=Object.fromEntries(prm);Object.assign(o,ch);return "/browse?"+new URLSearchParams(o)}

function search(qs){
 $("#q").value=qs;const q=tkey(qs);if(!q)return render('<h1>חיפוש</h1><p class="muted">הקלידו כותר, שם של אדם או דמות.</p>',"חיפוש");
 const yr=p=>p.y1||p.y2||0;
 const T=P.filter(p=>(p.cr.length||p.now)&&(tkey(p.title).includes(q)||tkey(p.orig).includes(q)||(p.aka||[]).some(x=>tkey(x).includes(q)))).sort(byNew).slice(0,40);
 const N=[...people.keys()].filter(n=>tkey(n).includes(q)||akaOf(n).some(a=>tkey(a).includes(q))).slice(0,40);
 const H=chanIndex().filter(([c])=>tkey(c).includes(q)),ST=[...studios.keys()].filter(st=>tkey(st).includes(q)||tkey(STEN[st]||"").includes(q));
 const C=[];for(const p of P){for(const c of p.cr){if(c[2]&&VOICE.includes(c[1])&&tkey(c[2]).includes(q)){C.push([p,c])}}}C.sort((a,b)=>byNew(a[0],b[0]));C.length=Math.min(C.length,60);
 render(`<div class="stack"><h1>תוצאות עבור: <bdi>${esc(qs)}</bdi></h1><p class="${T.length||N.length||C.length?"muted":"sr"}" role="status">${(n=>n===0?"לא נמצאו תוצאות":n===1?"נמצאה תוצאה אחת":n===2?"נמצאו שתי תוצאות":`נמצאו ${n} תוצאות`)(T.length+N.length+C.length+H.length+ST.length)}</p>
 ${H.length+ST.length?`<section class="sec"><h2>ערוצים ואולפנים</h2><div class="chips">${H.map(([c,n])=>`<a class="btn" href="${tvl(c)}">${esc(c)} (${n})</a>`).join("")}${ST.map(st=>`<a class="btn" href="/s/${encodeURIComponent(st)}">${esc(st)} (${studios.get(st).length})</a>`).join("")}</div></section>`:""}
 ${T.length?`<section class="sec"><h2>כותרים</h2><div class="rows pgrid">${T.map(p=>`<div class="row"><div class="rowl">${pst(p,1)}<div class="l"><span class="t">${prodLink(p)}</span><span class="s">${prodSub(p)}</span></div></div></div>`).join("")}</div></section>`:""}
 ${N.length?`<section class="sec"><h2>אנשים</h2><div class="chips">${N.map(n=>`<a class="btn" href="${nl(n)}">${esc(n)}</a>`).join("")}</div></section>`:""}
 ${C.length?`<section class="sec"><h2>דמויות</h2><div class="rows">${C.map(([p,c])=>`<div class="row"><div class="l"><span class="t">${roleLinks(c[2],p)}</span><span class="s"><a href="${nl(c[0])}">${esc(c[0])}</a> · ${prodLink(p)}${p.y1?" · "+p.y1:""}</span></div></div>`).join("")}</div></section>`:""}
 ${!T.length&&!N.length&&!C.length?'<section class="card stack nohit"><span class="nh-w" aria-hidden="true"></span><h2>לא מצאנו את זה</h2><p class="muted">אולי כתיב אחר? אפשר גם לנסות רק חלק מהשם.</p><div class="chips nh-c"><a class="btn" href="/voices">מדבבים פופולריים</a><a class="btn" href="/new">חדש בדיבוב</a><a class="btn" href="/fix">דיווח על כותר חסר</a></div></section>':""}</div>`,"חיפוש")
}

/* the Echodub Facebook page for general contact; the section shows once this is set */
const FB_URL="";
function about(){
 const T=P.filter(p=>p.cr.length).length,Pp=people.size,Dd=[...people].filter(([,L])=>L.some(x=>x.k==="director")).length,S=studios.size;
 const fmt=n=>n.toLocaleString("he-IL");
 render(`<div class="stack"><h1>אודות אקודאב</h1>
 <section class="card stack"><p style="margin:0">אקודאב הוא מאגר הקרדיטים של הדיבוב העברי: מי דיבב את מי, באיזה כותר ובאיזה אולפן.</p>
 <p style="margin:0">הרבה קרדיטים לא מתועדים בשום מקום. המאגר מרכז אותם במקום אחד, כדי שלא יאבדו.</p>
 <dl class="stats"><div><dt>כותרים</dt><dd>${fmt(T)}</dd></div><div><dt>אנשים</dt><dd>${fmt(Pp)}</dd></div><div><dt>במאים</dt><dd>${fmt(Dd)}</dd></div><div><dt>אולפנים</dt><dd>${fmt(S)}</dd></div></dl></section>
 <section class="sec" aria-labelledby="ab-what"><h2 id="ab-what">מה יש במאגר?</h2><ul class="facts">
 <li>כותרים מדובבים, עם פוסטר ופרטי הפקה</li><li>מדבבים והדמויות שדיבבו, עם תמונות</li><li>במאים, מפיקים, מתרגמים, מתמללים, מוזיקאים וזמרים</li><li>אולפנים וערוצים, עם לוגואים</li><li>עובדות על הדיבוב העברי</li></ul></section>
 <section class="sec" aria-labelledby="ab-src"><h2 id="ab-src">מאיפה המידע?</h2><p>מקרדיטי הסיום של הכותרים, מאישים, מ-<bdi lang="en" dir="ltr" style="white-space:nowrap">The Dubbing Database</bdi>, מ-<bdi lang="en" dir="ltr">TMDB</bdi> ומפרסומים רשמיים&nbsp;- וגם ממחקר עצמאי ומתרומות מהקהל.</p></section>
 <section class="card stack"><h2 style="margin:0">רואים שמשהו חסר?</h2><p class="muted" style="margin:0">אם אתם רואים שמשהו חסר, אל תהססו לדווח בתיבת הדיווח של האתר.</p><a class="btn pri" href="/fix">לתיבת הדיווח</a></section>
 ${FB_URL?`<section class="card stack"><h2 style="margin:0">פניות</h2><p class="muted" style="margin:0">לכל פנייה אחרת, אפשר לכתוב לנו בדף הפייסבוק של אקודאב.</p><a class="btn" href="${esc(FB_URL)}" target="_blank" rel="noopener">לדף הפייסבוק <span class="sr">(נפתח בחלון חדש)</span></a></section>`:""}
 </div>`,"אודות")}
async function fix(prm){const p=prm.has("p")?P[+prm.get("p")]:null, n=prm.get("n")||"";
 if(prm.get("a")==="1")return fixA11y(prm);
 render(`<div class="stack"><h1>דיווח על קרדיט חסר או שגוי</h1>
 <form id="fx" class="card stack" novalidate>
 <label>כותר<input id="f-title" name="title" required value="${esc(p?p.title:"")}"></label>
 <label>שם האדם<input id="f-name" name="name" required value="${esc(n)}"></label>
 <label>תפקיד או דמות<input id="f-role" name="role"></label><label>באילו עונות? (רק אם לא בכל העונות)<input id="f-seas" name="seasons" inputmode="numeric" placeholder="למשל: 2 או 1-3" autocomplete="off"></label>
 <label>השנה שבה התחלת לדבב (רק אם הדיווח הוא עלייך, לא חובה)<input id="f-since" name="since" type="number" inputmode="numeric" min="1950" max="${new Date().getFullYear()}" step="1"></label>
 <label>קישור למקור (לא חובה)<input dir="ltr" id="f-url" name="url" type="url" inputmode="url" placeholder="https://"></label>
 <label>הערה<textarea id="f-note" name="note"></textarea></label>
 <input name="site" tabindex="-1" autocomplete="off" aria-hidden="true" class="vh">
 <button class="btn pri" type="submit">שליחה</button>
 ${ME.tok&&ME.exp>Date.now()+30000?'<p class="muted" style="margin:0">החשבון שלך בגוגל מחובר, אז הדיווח יישלח עם שם החשבון, כדי שאפשר יהיה לחזור אליך אם צריך.</p>':""}
 <p id="fxs" role="status" class="muted"></p></form></div>`,"דיווח");
 $("#fx").addEventListener("submit",async e=>{e.preventDefault();const form=e.currentTarget,st=$("#fxs");const f=Object.fromEntries(new FormData(form));
  if(!f.title.trim()||!f.name.trim()){st.textContent="צריך למלא כותר ושם.";return}
  st.textContent="שולח...";
  try{const r=await fetch("/api/suggest",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({title:f.title.slice(0,200),name:f.name.slice(0,120),role:(f.role||"").slice(0,200),seasons:(f.seasons||"").slice(0,40),url:/^https:\/\//.test(f.url||"")?f.url.slice(0,500):"",note:(f.note||"").slice(0,1000),since:/^\d{4}$/.test(f.since||"")?+f.since:null,prod:p?p.id:null,site:f.site||"",...(ME.tok&&ME.exp>Date.now()+30000?{idToken:ME.tok}:{})})});
   if(!r.ok)throw new Error(r.status);
   form.reset();st.textContent="תודה! הדיווח נשלח, ונבדוק אותו לפני שנוסיף."}
  catch(err){st.textContent="השליחה נכשלה. נסו שוב מאוחר יותר."}
 })
}
/* choosing the featured characters (Elior 28.12, א+ב): /kf?n=<name>&k=<key> is a voice actor's private link; from the admin page (password) without k */
function kfPage(prm){const name=prm.get("n")||"",k=prm.get("k")||"";let pw="";try{pw=localStorage.getItem("ed-admin")||""}catch(e){}
 const L=people.get(name);if(!L){render(`<div class="stack"><h1>בחירת דמויות בולטות</h1><p>הקישור לא תקין. אפשר לבקש קישור חדש.</p></div>`,"דמויות בולטות");return}
 const voice=L.filter(x=>VOICE.includes(x.k)&&x.r);const opts=[];const seen=new Set();
 for(const x of voice)for(const r0 of String(x.r).split("/")){const r=r0.replace(/\s*\([^)]*\)\s*$/,"").trim();if(!r||/^(?:דמויות|קולות|קריינות)/.test(r))continue;const id=x.p.okey+"#"+r;if(seen.has(id))continue;seen.add(id);opts.push({id,t:x.p.okey,r,p:x.p})}
 opts.sort((a,b)=>(dy(b.p)||0)-(dy(a.p)||0)||a.r.localeCompare(b.r,"he"));
 let sel=(KF[name]||[]).map(c=>opts.find(o=>o.t===c.t&&o.r===c.r)).filter(Boolean);
 const img=o=>chImg(o.p,o.r)||o.p.poster||"";
 const item=(o,i,inSel)=>`<li class="kfp-i"><img src="${esc(img(o))}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.visibility='hidden'"><span class="kfp-t"><b>${esc(o.r)}</b><small>${esc(o.p.title)}${dy(o.p)?" ("+dy(o.p)+")":""}</small></span>${inSel?`<span class="kfp-b"><button type="button" class="btn" data-up="${i}" aria-label="להזיז למעלה את ${esc(o.r)}"${i?"":" disabled"}>↑</button><button type="button" class="btn" data-dn="${i}" aria-label="להזיז למטה את ${esc(o.r)}"${i<sel.length-1?"":" disabled"}>↓</button><button type="button" class="btn" data-rm="${i}" aria-label="להסיר את ${esc(o.r)}">הסרה</button></span>`:`<button type="button" class="btn" data-add="${esc(o.id)}" aria-label="להוסיף את ${esc(o.r)} מ${esc(o.p.title)}"${sel.length>=10?" disabled":""}>הוספה</button>`}</li>`;
 const draw=(msg)=>{const q=($("#kfp-q")&&$("#kfp-q").value||"").trim();const rest=opts.filter(o=>!sel.includes(o)&&(!q||tkey(o.r+" "+o.p.title).includes(tkey(q))));
  $("#kfp-sel").innerHTML=sel.length?sel.map((o,i)=>item(o,i,1)).join(""):`<li class="muted">לא נבחרו דמויות - באתר מוצגת בחירה אוטומטית.</li>`;
  $("#kfp-all").innerHTML=rest.slice(0,200).map(o=>item(o,0,0)).join("")||`<li class="muted">אין עוד דמויות.</li>`;
  $("#kfp-n").textContent=`${sel.length} מתוך 10`;if(msg)$("#kfp-st").textContent=msg};
 render(`<div class="stack kfp"><h1>בחירת דמויות בולטות</h1><p>${esc(name)}: הדמויות שיופיעו בראש הדף שלך, בסדר שתבחר${"ו"}. אפשר לבחור עד 10.</p>
  <section class="card stack" aria-labelledby="kfp-h1"><h2 id="kfp-h1">הדמויות שנבחרו <small id="kfp-n" class="muted"></small></h2><ol id="kfp-sel" class="kfp-l"></ol>
  <div class="kfp-act"><button type="button" class="btn pri" id="kfp-save">שמירה</button><button type="button" class="btn" id="kfp-auto">חזרה לבחירה אוטומטית</button></div><p id="kfp-st" role="status" class="muted"></p></section>
  <section class="card stack" aria-labelledby="kfp-h2"><h2 id="kfp-h2">כל הדמויות</h2><label>חיפוש דמות או כותר<input id="kfp-q" type="search" autocomplete="off"></label><ul id="kfp-all" class="kfp-l"></ul></section>
  <p><a href="${nl(name)}">לדף של ${esc(name)}</a></p></div>`,"דמויות בולטות");
 draw();$("#kfp-q").addEventListener("input",()=>draw());
 $(".kfp").addEventListener("click",async e=>{const b=e.target.closest("button");if(!b)return;
  if(b.dataset.add){const o=opts.find(x=>x.id===b.dataset.add);if(o&&sel.length<10){sel.push(o);draw(`${o.r} נוספה. לא לשכוח לשמור.`)}return}
  if(b.dataset.rm){const o=sel.splice(+b.dataset.rm,1)[0];draw(`${o.r} הוסרה. לא לשכוח לשמור.`);return}
  if(b.dataset.up){const i=+b.dataset.up;[sel[i-1],sel[i]]=[sel[i],sel[i-1]];draw();const f=document.querySelector(`[data-up="${i-1}"]`)||document.querySelector(`[data-dn="${i-1}"]`);f&&f.focus();return}
  if(b.dataset.dn){const i=+b.dataset.dn;[sel[i+1],sel[i]]=[sel[i],sel[i+1]];draw();const f=document.querySelector(`[data-dn="${i+1}"]`)||document.querySelector(`[data-up="${i+1}"]`);f&&f.focus();return}
  if(b.id==="kfp-save"||b.id==="kfp-auto"){const list=b.id==="kfp-auto"?[]:sel.map(o=>({t:o.t,r:o.r}));const st=$("#kfp-st");st.textContent="שומר...";
   try{if(prm.get("me")){await meCall("kf",{list});draw("נשלח לאישור. הבחירה תופיע בדף אחרי שמנהל האתר יאשר.");return}const r=await fetch("/api/admin",{method:"POST",headers:{"Content-Type":"application/json",...(k?{}:{"x-admin-password":encodeURIComponent(pw)})},body:JSON.stringify(k?{action:"kfSelf",name,k,list}:{action:"kfSet",name,list})});if(!r.ok)throw r.status;
    KF[name]=list;if(!list.length)sel=[];draw(list.length?"נשמר. הדמויות יופיעו בדף בתוך דקה.":"נשמר. בדף תופיע שוב הבחירה האוטומטית.")}
   catch(err){st.textContent=err===401?"הקישור לא תקין. אפשר לבקש קישור חדש.":"השמירה לא הצליחה. כדאי לנסות שוב."}}})}

/* ===== admin page tidy-up (Elior 29.12: "דף הניהול כל כך מסרבל") =====
 A: tabs, with what waits for approval first; B: one search box that brings every action for a person or title; C: an edit button on the site's own pages (admin device only) that opens the admin page on that action, filled in */
const ADM_TABS=[["dash","לוח בקרה",[]],["wait","לאישור",["בקשות לדפים אישיים","דיווחים מהאתר","הצעות אולפן","פוסטרים לאישור","דוח איכות"]],["img","תמונות",["הוספת תמונה","הוספת כמה תמונות","תמונה לדמות","לוגו לאולפן","תמונות באתר"]],["ttl","כותרים",["עריכת פרטי כותר","הוספה מרשימה"]],["ppl","אנשים",[]],["mrg","איחודים",["איחוד אנשים","איחוד כותרים","דמויות בולטות","כינויים"]],["vw","צפיות",["צפיות באתר"]]];
/* actions: [id, label, for (p person / t title), tab, input id] */
const ADM_ICO={dash:'<path d="M3 3h8v8H3zM13 3h8v5h-8zM13 10h8v11h-8zM3 13h8v8H3z"/>',wait:'<path d="M7 2h10M7 22h10M8 2c0 6 8 6 8 10s-8 4-8 10M16 2c0 6-8 6-8 10s8 4 8 10"/>',img:'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 17l-5-5-9 8"/>',ttl:'<rect x="3" y="6" width="18" height="14" rx="2"/><path d="M3 10h18M7 6l2-3M13 6l2-3"/>',ppl:'<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v3"/>',mrg:'<path d="M7 4v6a5 5 0 005 5h0a5 5 0 015 5v0M17 4v6M7 20v-4"/>',vw:'<path d="M3 20V10M9 20V4M15 20v-8M21 20v-5"/>'};
const ADM_ACT=[["photo","🖼️ תמונה","p","img","up-name"],["kf","⭐ דמויות בולטות","p","mrg","kfa-n"],["pmerge","🔗 איחוד עם שם אחר","p","mrg","mg-a"],["aka","✏️ כינוי","p","mrg","ak-n"],["report","➕ הוסף קרדיט","pt","wait","rpn-t"],["edit","📝 פרטי הכותר","t","ttl","ed-q"],["tmerge","🔗 איחוד כותרים","t","mrg","tm-a"]];
/* ===== WordPress-like admin (Elior 30.12, design ב): dashboard, a titles table and a people table ===== */
let admWaitN=0;
const admGo=t=>document.getElementById("admt-"+t)?.click();
function admDash(S){const sec=document.createElement("section");sec.className="wpa-dash";
 const noP=P.filter(p=>p.cr.length&&!p.poster).length,noS=P.filter(p=>p.cr.length&&!p.studio).length,ed=P.filter(p=>p.edited).length,ppl=new Set(P.flatMap(p=>p.cr.map(c=>c[0]))),noPh=[...ppl].filter(n=>!PH[n]).length;
 const waits=S.filter(x=>x.dataset.tab==="wait"&&!/^דוח איכות/.test((x.querySelector("h2")?.textContent||"").trim())).map(x=>{const h=(x.querySelector("h2")?.textContent||"").trim(),m=h.match(/\d+/);return [h.replace(/\s*\(?\d+\)?\s*/g," ").trim(),m?+m[0]:0]}).filter(x=>x[1]);
 sec.innerHTML=`<h2>לוח בקרה</h2><div class="wd-g">
 <div class="wd"><h3>במבט מהיר</h3><ul class="wd-l"><li><b>${P.length.toLocaleString("en")}</b> כותרים</li><li><b>${ppl.size.toLocaleString("en")}</b> אנשים</li><li><b id="wd-wait">${admWaitN}</b> ממתינים לאישור</li><li><b>${ed.toLocaleString("en")}</b> כותרים שנערכו ביד</li></ul></div>
 <div class="wd"><h3>ממתין לאישור</h3>${waits.length?`<ul class="wd-l">${waits.map(([h,n])=>`<li><button type="button" class="lnk" data-go="wait">${esc(h)}</button> <span class="wd-n">${n}</span></li>`).join("")}</ul>`:'<p class="muted">אין כרגע שום דבר שממתין.</p>'}</div>
 <div class="wd"><h3>מה חסר</h3><ul class="wd-l"><li><button type="button" class="lnk" data-tf="noposter">כותרים בלי פוסטר</button> <span class="wd-n">${noP}</span></li><li><button type="button" class="lnk" data-tf="nostudio">כותרים בלי אולפן</button> <span class="wd-n">${noS}</span></li><li><button type="button" class="lnk" data-pf="nophoto">אנשים בלי תמונה</button> <span class="wd-n">${noPh}</span></li></ul></div>
 <div class="wd"><h3>קיצורים</h3><div class="wd-a"><button type="button" class="btn" data-go="ttl">כותרים</button><button type="button" class="btn" data-go="ppl">אנשים</button><button type="button" class="btn" data-go="img">הוספת תמונה</button><button type="button" class="btn" data-go="mrg">איחודים</button><a class="btn" href="/">לאתר</a></div></div></div>`;
 sec.addEventListener("click",e=>{const g=e.target.closest("[data-go],[data-tf],[data-pf]");if(!g)return;if(g.dataset.go)return admGo(g.dataset.go);if(g.dataset.tf){admGo("ttl");const b=document.querySelector(`#wt-f [data-f="${g.dataset.tf}"]`);b&&b.click()}if(g.dataset.pf){admGo("ppl");const b=document.querySelector(`#wp-f [data-f="${g.dataset.pf}"]`);b&&b.click()}});
 return sec}
/* a sortable, filterable table with checkboxes and per-row links, like WordPress's lists */
function admTable(o){const sec=document.createElement("section");sec.className="wpa-list";let st={q:"",f:"all",page:0,sel:new Set()};const PER=40;
 sec.innerHTML=`<div class="wl-h"><h2>${o.title}</h2>${o.add||""}</div><div class="wl-f" id="${o.id}-f" role="group" aria-label="סינון">${o.filters.map(([k,l])=>`<button type="button" class="lnk" data-f="${k}" aria-pressed="${k==="all"}">${l} <span class="wl-c"></span></button>`).join("")}</div>
 <div class="wl-t"><label class="sr" for="${o.id}-q">חיפוש ${o.title}</label><input id="${o.id}-q" type="search" placeholder="חיפוש ${o.title}" autocomplete="off">${o.bulk?`<label class="sr" for="${o.id}-b">פעולה על המסומנים</label><select id="${o.id}-b"><option value="">פעולות על המסומנים</option>${o.bulk.map(([k,l])=>`<option value="${k}">${l}</option>`).join("")}</select><button type="button" class="btn" data-apply>החלה</button>`:""}<span class="wl-n muted" role="status"></span></div>
 <div class="wl-wrap"><table class="wl"><thead><tr>${o.bulk?`<th class="wl-ck"><input type="checkbox" data-all aria-label="סימון כל השורות בעמוד"></th>`:""}${o.cols.map(c=>`<th>${c}</th>`).join("")}</tr></thead><tbody></tbody></table></div><div class="wl-p"></div>`;
 const tb=sec.querySelector("tbody"),cnt=sec.querySelector(".wl-n"),pg=sec.querySelector(".wl-p");
 const list=()=>{const q=st.q.trim().toLowerCase();return o.rows().filter(r=>(st.f==="all"||o.test(r,st.f))&&(!q||o.text(r).toLowerCase().includes(q)))};
 const draw=()=>{const L=list(),n=Math.ceil(L.length/PER)||1;st.page=Math.min(st.page,n-1);const part=L.slice(st.page*PER,st.page*PER+PER);
  sec.querySelectorAll(".wl-f [data-f]").forEach(b=>{b.setAttribute("aria-pressed",b.dataset.f===st.f);const all=o.rows();b.querySelector(".wl-c").textContent="("+(b.dataset.f==="all"?all.length:all.filter(r=>o.test(r,b.dataset.f)).length).toLocaleString("en")+")"});
  tb.innerHTML=part.map(r=>`<tr>${o.bulk?`<td class="wl-ck"><input type="checkbox" data-k="${esc(o.key(r))}" aria-label="סימון ${esc(o.name(r))}"${st.sel.has(o.key(r))?" checked":""}></td>`:""}${o.cells(r)}</tr>`).join("")||`<tr><td colspan="${o.cols.length+1}" class="muted">לא נמצא דבר.</td></tr>`;
  cnt.textContent=L.length.toLocaleString("en")+" פריטים"+(st.sel.size?` · ${st.sel.size} מסומנים`:"");
  pg.innerHTML=n>1?`<button type="button" class="btn" data-pg="-1"${st.page?"":" disabled"}>הקודם</button><span>עמוד ${st.page+1} מתוך ${n}</span><button type="button" class="btn" data-pg="1"${st.page<n-1?"":" disabled"}>הבא</button>`:"";
  const all=sec.querySelector("[data-all]");if(all)all.checked=part.length>0&&part.every(r=>st.sel.has(o.key(r)))};
 sec.querySelector(`#${o.id}-q`).addEventListener("input",e=>{st.q=e.target.value;st.page=0;draw()});
 sec.addEventListener("click",async e=>{const f=e.target.closest(".wl-f [data-f]");if(f){st.f=f.dataset.f;st.page=0;draw();return}
  const p=e.target.closest("[data-pg]");if(p){st.page+=+p.dataset.pg;draw();sec.scrollIntoView({block:"start"});return}
  if(e.target.closest("[data-apply]")){const a=sec.querySelector(`#${o.id}-b`).value;if(!a)return;if(!st.sel.size){cnt.textContent="סמנו קודם שורות בטבלה.";return}await o.doBulk(a,[...st.sel],cnt);const m=cnt.textContent;st.sel.clear();draw();cnt.textContent=m;return}
  const r=e.target.closest("[data-row]");if(r&&o.rowAct){await o.rowAct(r.dataset.row,r.dataset.k,cnt);const m=cnt.textContent;draw();if(r.dataset.row==="del")cnt.textContent=m}});
 sec.addEventListener("change",e=>{const c=e.target;if(c.dataset.k){c.checked?st.sel.add(c.dataset.k):st.sel.delete(c.dataset.k);draw()}if(c.dataset.all!=null){tb.querySelectorAll("[data-k]").forEach(x=>{x.checked=c.checked;c.checked?st.sel.add(x.dataset.k):st.sel.delete(x.dataset.k)});draw()}});
 sec.setF=f=>{st.f=f;draw()};draw();return sec}
function admTitles(){const byK=k=>P.find(p=>p.okey===k);
 return admTable({id:"wt",title:"כותרים",add:'<button type="button" class="btn wl-add" data-addt>+ הוספת כותר</button>',
  filters:[["all","הכול"],["series","סדרות"],["films","סרטים"],["noposter","בלי פוסטר"],["nostudio","בלי אולפן"],["nocr","בלי קרדיטים"],["edited","נערכו ביד"]],
  cols:["כותר","שנה","סוג","אולפן","קרדיטים","פוסטר"],
  rows:()=>P.slice().sort((a,b)=>(b.dubY||b.y1||0)-(a.dubY||a.y1||0)||a.title.localeCompare(b.title,"he")),
  test:(p,f)=>f==="series"?p.kind==="סדרה":f==="films"?p.kind==="סרט":f==="noposter"?!p.poster:f==="nostudio"?!p.studio:f==="nocr"?!p.cr.length:f==="edited"?!!p.edited:true,
  text:p=>p.title+" "+(p.orig||"")+" "+(p.aka||[]).join(" ")+" "+(p.studio||""),key:p=>p.okey,name:p=>p.title,
  cells:p=>`<td><div class="wl-tt">${p.poster?`<img src="${esc(p.poster)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">`:'<span class="wl-ph" aria-hidden="true"></span>'}<div><a class="wl-name" href="/admin?edit=${p.id}&tab=ttl">${esc(p.title)}</a><div class="wl-ra"><a href="/admin?edit=${p.id}&tab=ttl">עריכה</a> | <a href="${pl(p.id)}">צפייה באתר</a> | <button type="button" class="lnk wl-del" data-row="del" data-k="${esc(p.okey)}">מחיקה<span class="sr"> ${esc(p.title)}</span></button></div></div></div></td><td data-l="שנה">${p.dubY||p.y1||""}</td><td data-l="סוג">${esc(p.kind||"")}</td><td data-l="אולפן">${esc(p.studio||"")||'<span class="wl-miss">חסר</span>'}</td><td data-l="קרדיטים">${p.cr.length}</td><td data-l="פוסטר">${p.poster?'<span class="wl-ok" aria-label="יש">✓</span>':'<span class="wl-miss">חסר</span>'}</td>`,
  bulk:[["studio","קביעת אולפן"],["del","מחיקה מהאתר"]],
  async doBulk(a,keys,out){const L=keys.map(byK).filter(Boolean);
   if(a==="studio"){const v=prompt(`אולפן ל-${L.length} כותרים:`);if(v==null||!v.trim())return;try{await admCall({action:"editMany",items:L.map(p=>({key:p.okey,fields:{studio:v.trim()}}))});L.forEach(p=>{p.studio=v.trim();p.edited=true});out.textContent=`האולפן נשמר ל-${L.length} כותרים.`}catch(e){out.textContent="השמירה נכשלה ("+e+")."}}
   if(a==="del"){if(!confirm(`למחוק ${L.length} כותרים מהאתר, עם כל הקרדיטים שלהם? אפשר להחזיר אותם מ"כותרים שנמחקו".`))return;let n=0;for(const p of L){try{await admCall({action:"tdrop",key:p.okey});(OV._tdrop=OV._tdrop||[]).push(p.okey);const i=P.indexOf(p);if(i>=0)P.splice(i,1);n++}catch(e){}}out.textContent=`נמחקו ${n} כותרים.`}},
  async rowAct(a,k,out){const p=byK(k);if(!p||a!=="del")return;if(!confirm(`למחוק את "${p.title}" מהאתר, עם כל ${p.cr.length} הקרדיטים שלו?`))return;try{await admCall({action:"tdrop",key:p.okey});(OV._tdrop=OV._tdrop||[]).push(p.okey);P.splice(P.indexOf(p),1);out.textContent=`"${p.title}" נמחק.`}catch(e){out.textContent="המחיקה נכשלה ("+e+")."}}})}
function admPeople(){const cnt=new Map();for(const p of P)for(const n of new Set(p.cr.map(c=>c[0])))cnt.set(n,(cnt.get(n)||0)+1);const R=[...cnt].sort((a,b)=>b[1]-a[1]);
 const go=(a,n)=>{const A=ADM_ACT.find(x=>x[0]===a);if(!A)return;admGo(A[3]);const f=document.getElementById(A[4]);if(!f)return;f.value=n;f.dispatchEvent(new Event("input",{bubbles:true}));f.dispatchEvent(new Event("change",{bubbles:true}));f.scrollIntoView({block:"center"});f.focus({preventScroll:true})};
 return admTable({id:"wp",title:"אנשים",filters:[["all","הכול"],["nophoto","בלי תמונה"],["photo","עם תמונה"],["aka","עם כינוי"]],
  cols:["שם","הפקות","תמונה"],rows:()=>R,
  test:([n],f)=>f==="nophoto"?!PH[n]:f==="photo"?!!PH[n]:f==="aka"?akaOf(n).length>0:true,text:([n])=>n+" "+akaOf(n).join(" "),key:([n])=>n,name:([n])=>n,
  cells:([n,c])=>`<td><div class="wl-tt">${PH[n]?`<img class="wl-av" src="${esc(RAW+PH[n])}" alt="" loading="lazy" onerror="this.remove()">`:'<span class="wl-ph wl-av" aria-hidden="true"></span>'}<div><a class="wl-name" href="${nl(n)}">${esc(n)}</a><div class="wl-ra"><a href="${nl(n)}">צפייה באתר</a> | <button type="button" class="lnk" data-row="photo" data-k="${esc(n)}">תמונה</button> | <button type="button" class="lnk" data-row="pmerge" data-k="${esc(n)}">איחוד</button> | <button type="button" class="lnk" data-row="aka" data-k="${esc(n)}">כינוי</button></div></div></div></td><td data-l="הפקות">${c}</td><td data-l="תמונה">${PH[n]?'<span class="wl-ok" aria-label="יש">✓</span>':'<span class="wl-miss">חסר</span>'}</td>`,
  rowAct:(a,n)=>go(a,n)})}
/* a merged name keeps the photo of either spelling (Elior 30.12: "דקלה הדר" -> "דיקלה הדר" lost its photo) */
function phMerge(){for(const [a,b] of Object.entries(MERGE||{}))if(PH[a]&&!PH[b])PH[b]=PH[a]}
function isAdm(){try{return!!localStorage.getItem("ed-admin")}catch(e){return false}}
function admOrganize(){const v=$("#view");if(!location.pathname.startsWith("/admin")||v.querySelector(".adm-top"))return;const S=[...v.querySelectorAll(":scope > .stack > section, :scope > div > section")];if(S.length<6)return;
 const tabOf=sec=>{const h=(sec.querySelector("h2")?.textContent||"").trim();for(const[id,,L]of ADM_TABS)if(L.some(x=>h.startsWith(x)))return id;return sec.id==="ec"?"ttl":"img"};
 S.forEach(sec=>sec.dataset.tab=tabOf(sec));
 for(const [t,f] of [["dash",admDash],["ttl",admTitles],["ppl",admPeople]]){const sec=f(S);sec.dataset.tab=t;if(t==="ttl")S.unshift(sec);else S.push(sec)}
 const prm=new URLSearchParams(location.search);let cur=prm.get("tab")||(prm.get("edit")?"ttl":prm.get("photo")?"img":"dash");
 const people=[...new Set(P.flatMap(p=>p.cr.map(c=>c[0])))],titles=[...new Set(P.map(p=>p.title))];
 const top=document.createElement("div");top.className="adm-top stack";
 top.innerHTML=`<div class="adm-q"><label for="adm-q">חיפוש מדבב או כותר</label><input id="adm-q" type="search" list="adm-ql" autocomplete="off" placeholder="למשל גדי לוי, או פוקימון"><datalist id="adm-ql">${people.concat(titles).map(n=>`<option value="${esc(n)}">`).join("")}</datalist><div id="adm-qr" role="region" aria-live="polite"></div></div>
 <button type="button" class="wpa-mb" aria-expanded="false" aria-controls="wpa-nav"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg><span>תפריט ניהול</span><b class="wpa-cur"></b></button>`;
 const nav=document.createElement("nav");nav.id="wpa-nav";nav.className="wpa-nav";nav.setAttribute("aria-label","תפריט הניהול");nav.innerHTML=`<div class="adm-tabs" role="tablist" aria-orientation="vertical" aria-label="חלקי דף הניהול">${ADM_TABS.map(([id,l])=>`<button type="button" role="tab" id="admt-${id}" aria-controls="admp" aria-selected="${id===cur}" data-t="${id}"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${ADM_ICO[id]||""}</svg><span>${l}</span><span class="adm-b" hidden></span></button>`).join("")}</div>`;
 const h1=v.querySelector("h1");(h1||v.firstElementChild).after(top);
 const panelBox=document.createElement("div");panelBox.id="admp";panelBox.setAttribute("role","tabpanel");panelBox.className="stack";top.after(panelBox);S.forEach(sec=>panelBox.appendChild(sec));
 /* WordPress-like frame (Elior 30.12, design ב): the menu down the side, the page beside it; on a phone the menu opens from a button */
 const wpa=document.createElement("div");wpa.className="wpa";top.before(wpa);const wm=document.createElement("div");wm.className="wpa-main";const mb=top.querySelector(".wpa-mb");wpa.append(mb,nav,wm);wm.append(top,panelBox);
 const mb_=mb,setNavOpen=o=>{wpa.classList.toggle("nav-open",o);mb.setAttribute("aria-expanded",String(o))};mb.addEventListener("click",()=>{setNavOpen(!wpa.classList.contains("nav-open"));if(wpa.classList.contains("nav-open"))nav.querySelector('[aria-selected="true"]')?.focus()});
 nav.addEventListener("keydown",e=>{if(e.key==="Escape"&&wpa.classList.contains("nav-open")){setNavOpen(false);mb.focus()}});
 const show=t=>{cur=t;S.forEach(sec=>sec.hidden=sec.dataset.tab!==t&&!(sec.id==="ec"&&sec.dataset.open));if(S.find(x=>x.id==="ec"))S.find(x=>x.id==="ec").hidden=t!=="ttl"||S.find(x=>x.id==="ec").dataset.wasHidden==="1";nav.querySelectorAll("[role=tab]").forEach(b=>{b.setAttribute("aria-selected",b.dataset.t===t);b.tabIndex=b.dataset.t===t?0:-1});const cl=top.querySelector(".wpa-cur");if(cl)cl.textContent=(ADM_TABS.find(x=>x[0]===t)||[])[1]||"";wpa.classList.remove("nav-open");mb.setAttribute("aria-expanded","false");panelBox.setAttribute("aria-labelledby","admt-"+t);const u=new URL(location.href);u.searchParams.set("tab",t);history.replaceState(history.state,"",u)};
 const ec=S.find(x=>x.id==="ec");if(ec){ec.dataset.wasHidden=ec.hidden?"1":"0";new MutationObserver(()=>{if(!ec.hidden)ec.dataset.wasHidden="0"}).observe(ec,{attributes:true,attributeFilter:["hidden"]})}
 nav.querySelector(".adm-tabs").addEventListener("click",e=>{const b=e.target.closest("[role=tab]");if(b){show(b.dataset.t);if(matchMedia("(max-width:859px)").matches)panelBox.scrollIntoView({block:"start"})}});
 nav.querySelector(".adm-tabs").addEventListener("keydown",e=>{const L=[...nav.querySelectorAll("[role=tab]")],i=L.indexOf(document.activeElement);if(i<0)return;let j=null;if(e.key==="ArrowLeft"||e.key==="ArrowDown")j=(i+1)%L.length;if(e.key==="ArrowRight"||e.key==="ArrowUp")j=(i-1+L.length)%L.length;if(j!=null){e.preventDefault();L[j].focus();show(L[j].dataset.t)}});
 show(cur);
 /* waiting counts: the first number in each approval section's heading */
 const count=()=>{if(!document.body.contains(top))return clearInterval(T);let n=0;S.filter(x=>x.dataset.tab==="wait"&&!/^דוח איכות/.test((x.querySelector("h2")?.textContent||"").trim())).forEach(x=>{const m=(x.querySelector("h2")?.textContent||"").match(/\d+/);if(m)n+=+m[0]});const b=nav.querySelector("#admt-wait .adm-b");admWaitN=n;const dn=document.getElementById("wd-wait");if(dn)dn.textContent=n;b.hidden=!n;b.textContent=n;b.setAttribute("aria-label",n+" ממתינים")};const T=setInterval(count,1500);count();
 /* B: search → actions */
 const q=top.querySelector("#adm-q"),qr=top.querySelector("#adm-qr");
 const card=val=>{const isP=people.includes(val),isT=titles.includes(val);if(!isP&&!isT){qr.innerHTML=val?'<p class="muted">לא נמצא בדיוק. בחרו מהרשימה.</p>':"";return}
  const A=ADM_ACT.filter(a=>(isP&&a[2].includes("p"))||(isT&&a[2].includes("t")));
  qr.innerHTML=`<div class="adm-card"><b>${esc(val)}</b> <span class="muted">${isP?"מדבב/ת":"כותר"}</span><div class="adm-acts">${A.map(a=>`<button type="button" class="btn" data-a="${a[0]}">${a[1]}</button>`).join("")}${isP?`<a class="btn" href="${nl(val)}">לדף באתר</a>`:""}</div></div>`};
 q.addEventListener("input",()=>card(q.value.trim()));
 qr.addEventListener("click",e=>{const b=e.target.closest("[data-a]");if(b)go(b.dataset.a,q.value.trim())});
 const go=(a,val)=>{const A=ADM_ACT.find(x=>x[0]===a);if(!A)return;show(A[3]);const f=document.getElementById(A[4]);if(!f)return;f.value=val;f.dispatchEvent(new Event("input",{bubbles:true}));f.dispatchEvent(new Event("change",{bubbles:true}));const sec=f.closest("section");if(sec&&sec.hidden)sec.hidden=false;f.scrollIntoView({block:"center",behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});const nx=[...(sec||document).querySelectorAll("input,select,textarea,button")].find(x=>x!==f&&!x.disabled&&x.offsetParent&&(x.compareDocumentPosition(f)&Node.DOCUMENT_POSITION_PRECEDING));(nx||f).focus({preventScroll:true})};
 /* C: arrived from a page's edit button */
 const da=prm.get("do"),dv=prm.get("v");if(da&&dv){q.value=dv;card(dv);setTimeout(()=>go(da,dv),50);const u=new URL(location.href);u.searchParams.delete("do");u.searchParams.delete("v");history.replaceState(history.state,"",u)}}
/* C: the edit button on person / title pages, admin device only */
function editFab(){document.querySelector(".adm-fab")?.remove();document.querySelector("#adm-sh")?.remove();if(!isAdm())return;const path=decodeURIComponent(location.pathname);let kind=null,val="";
 if(path.startsWith("/n/")){kind="p";val=($("#view h1")?.textContent||"").trim()}else if(path.startsWith("/p/")){kind="t";const id=document.querySelector('#view [data-fol="t"]')?.dataset.id;val=id?id.split("|")[0]:($("#view h1")?.textContent||"").trim()}if(!kind||!val)return;
 const A=ADM_ACT.filter(a=>a[2].includes(kind));
 const b=document.createElement("button");b.type="button";b.className="adm-fab";b.innerHTML='<span aria-hidden="true">✏️</span> עריכה';b.setAttribute("aria-haspopup","dialog");
 const d=document.createElement("dialog");d.id="adm-sh";d.className="adm-sh";d.setAttribute("aria-labelledby","adm-sh-h");
 d.innerHTML=`<h2 id="adm-sh-h">עריכה מהירה · ${esc(val)}</h2><p class="muted">רק במכשיר שמחובר לניהול</p><div class="adm-acts">${A.map(a=>`<a class="btn" href="/admin?do=${a[0]}&v=${encodeURIComponent(val)}">${a[1]}</a>`).join("")}</div><button type="button" class="btn" value="x">סגירה</button>`;
 b.addEventListener("click",()=>d.showModal());d.addEventListener("click",e=>{if(e.target===d||e.target.value==="x")d.close()});
 document.body.append(b,d)}


/* ===== editing right on a person / title page, on a device signed in to the admin page (Elior 29.12, replaces the "✏️ עריכה" button) ===== */
const IEP='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>';
async function admCall(body){let pw="";try{pw=localStorage.getItem("ed-admin")||""}catch(e){}const r=await fetch("/api/admin",{method:"POST",headers:{"Content-Type":"application/json","x-admin-password":encodeURIComponent(pw)},body:JSON.stringify(body)});if(!r.ok)throw r.status;return r.json()}
let IE_MSG="";/* a character page: add, replace or remove the character's picture (Elior 29.12 "אין אפשרות לערוך תמונות של דמויות") */
function ieChar(v,hero,raw){const e=chOfRaw(raw);if(!e)return;
 const bar=document.createElement("div");bar.className="ie-bar";bar.innerHTML=IEP+'<span>מצב עריכה - רק במכשיר שמחובר לניהול</span><span id="ie-g" role="status" class="ie-g"></span>';v.prepend(bar);if(IE_MSG&&Date.now()-IE_MSG.t<4000){const g=bar.querySelector("#ie-g"),m=IE_MSG.m;setTimeout(()=>g.textContent=m,60)}
 const has=!!chImgAny(e.name,e.L),b=ieBtn(has?"החלפת תמונה":"הוספת תמונה","ie-w");hero.querySelector("h1").after(b);b.addEventListener("click",()=>ieCharOpen(e))}
const chOfRaw=raw=>{const [n0,f0]=String(raw).split("/").map(x=>{try{return decodeURIComponent(x)}catch(_){return x}}),L0=CHN.get(tkey(n0));if(!L0)return null;return f0?L0.find(x=>x.fr===f0)||null:L0.length===1?L0[0]:null};
/* a 2:3 frame editor for a character picture (Elior 30.12: "לערוך, לא להחליף" - move / zoom the current picture like the profile circle) */
function frameEd(cv,zr,st,o={}){const F={img:null,cx:0,cy:0,w:0,R:o.R||2/3,circle:!!o.circle,ow:o.w||600};
 const fillW=()=>Math.min(F.img.width,F.img.height*F.R),maxW=()=>fillW()/0.7,minW=()=>Math.max(30,fillW()/8);
 const clamp=()=>{F.w=Math.min(maxW(),Math.max(minW(),F.w));const h=F.w/F.R,fit=(v,len,d)=>{const sl=d*.45;return Math.min(len-d/2+sl,Math.max(d/2-sl,v))};F.cx=fit(F.cx,F.img.width,F.w);F.cy=fit(F.cy,F.img.height,h);
  zr.value=Math.round(100*Math.log(maxW()/F.w)/Math.log(maxW()/minW()))};
 const paint=(c,W)=>{const g=c.getContext("2d"),H=W/F.R,k=W/F.w;g.fillStyle="#16171B";g.fillRect(0,0,W,H);if(!F.soft){const t=document.createElement("canvas");t.width=12;t.height=Math.round(12/F.R);const q=t.getContext("2d"),sw=Math.min(F.img.width,F.img.height*F.R);q.drawImage(F.img,(F.img.width-sw)/2,(F.img.height-sw/F.R)/2,sw,sw/F.R,0,0,t.width,t.height);F.soft=t}g.save();g.imageSmoothingEnabled=true;g.imageSmoothingQuality="high";g.drawImage(F.soft,0,0,W,H);g.fillStyle="rgba(0,0,0,.25)";g.fillRect(0,0,W,H);g.restore();g.drawImage(F.img,(-F.cx+F.w/2)*k,(-F.cy+F.w/F.R/2)*k,F.img.width*k,F.img.height*k)};
 const draw=()=>{if(!F.img)return;paint(cv,cv.width);if(F.circle){const g=cv.getContext("2d"),S=cv.width;g.save();g.fillStyle="rgba(0,0,0,.6)";g.beginPath();g.rect(0,0,S,S);g.arc(S/2,S/2,S/2-2,0,Math.PI*2,true);g.fill("evenodd");g.strokeStyle="#FF8A3D";g.lineWidth=3;g.beginPath();g.arc(S/2,S/2,S/2-2,0,Math.PI*2);g.stroke();g.restore()}};
 const whole=()=>{F.cx=F.img.width/2;F.cy=F.img.height/2;F.w=fillW();clamp();draw()};
 const pts=new Map();let pinch=0;
 cv.addEventListener("pointerdown",e=>{cv.setPointerCapture(e.pointerId);pts.set(e.pointerId,[e.clientX,e.clientY]);if(pts.size===2){const[a,b]=[...pts.values()];pinch=Math.hypot(a[0]-b[0],a[1]-b[1])}});
 cv.addEventListener("pointermove",e=>{if(!pts.has(e.pointerId)||!F.img)return;const[px,py]=pts.get(e.pointerId),css=cv.getBoundingClientRect().width;
  if(pts.size===1){F.cx-=(e.clientX-px)*F.w/css;F.cy-=(e.clientY-py)*F.w/css}pts.set(e.pointerId,[e.clientX,e.clientY]);
  if(pts.size===2){const[a,b]=[...pts.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pinch)F.w*=pinch/d;pinch=d}clamp();draw();F.moved=1});
 const up=e=>{pts.delete(e.pointerId);pinch=0};cv.addEventListener("pointerup",up);cv.addEventListener("pointercancel",up);
 cv.addEventListener("wheel",e=>{if(!F.img)return;e.preventDefault();F.w*=e.deltaY>0?1.08:1/1.08;clamp();draw();F.moved=1},{passive:false});
 cv.addEventListener("keydown",e=>{if(!F.img)return;const m=F.w*.05,K={ArrowLeft:[-m,0],ArrowRight:[m,0],ArrowUp:[0,-m],ArrowDown:[0,m],"+":"in","=":"in","-":"out"}[e.key];if(!K)return;e.preventDefault();if(K==="in")F.w/=1.08;else if(K==="out")F.w*=1.08;else{F.cx+=K[0];F.cy+=K[1]}clamp();draw();F.moved=1});
 zr.addEventListener("input",()=>{if(!F.img)return;F.w=maxW()*Math.pow(minW()/maxW(),zr.value/100);clamp();draw();F.moved=1});
 F.set=img=>{F.img=img;F.soft=null;F.moved=0;const css=Math.min(F.circle?260:220,cv.parentElement.clientWidth||220);cv.width=Math.round(css*(window.devicePixelRatio||1));cv.height=Math.round(cv.width/F.R);cv.style.width=css+"px";cv.style.height=Math.round(css/F.R)+"px";whole()};
 F.whole=()=>{whole();F.moved=1};
 F.out=()=>{const c=document.createElement("canvas");c.width=F.ow;c.height=Math.round(F.ow/F.R);paint(c,F.ow);return c.toDataURL("image/jpeg",.88)};
 return F}
/* the current picture as a canvas: straight when the host allows it, else through a public image proxy (pictures from other sites) */
async function loadPic(u){const one=src=>new Promise((ok,no)=>{const i=new Image();i.crossOrigin="anonymous";i.referrerPolicy="no-referrer";i.onload=()=>ok(i);i.onerror=no;i.src=src});
 let im;try{im=await one(u)}catch(e){im=await one("https://images.weserv.nl/?url="+encodeURIComponent(u.replace(/^https?:\/\//,"")))}
 const k=Math.min(1,2000/Math.max(im.naturalWidth,im.naturalHeight)),c=document.createElement("canvas");c.width=Math.round(im.naturalWidth*k);c.height=Math.round(im.naturalHeight*k);c.getContext("2d").drawImage(im,0,0,c.width,c.height);c.toDataURL();return c}
/* the picture dialog of one character: from its page, a title's cast, or a person's "דמויות בולטות" (Elior 29.12 "תוסיף איפה שצריך"); 30.12: the picture is framed here - drag, pinch, zoom */
function ieCharOpen(e){const k=tkey(e.name),has=!!chImgAny(e.name,e.L),own=!!CHM[k],cur=chImgAny(e.name,e.L),lab=has?"עריכת התמונה":"הוספת תמונה";
 ieOpen(lab+" · "+e.name,`<div class="fe" ${cur?"":"hidden"}><canvas class="fe-c" tabindex="0" role="img" aria-label="מסגור התמונה של ${esc(e.name)}. גוררים להזזה, צובטים או גוללים להגדלה, או מזיזים עם החצים ועם פלוס ומינוס במקלדת."></canvas>
  <label>הגדלה<input class="fe-z" type="range" min="0" max="100" step="1"></label><div class="chips"><button class="btn" type="button" data-fe-whole>התמונה כולה במסגרת</button></div></div>
  <label class="btn" for="ie-cf">${has?"בחירת תמונה אחרת":"בחירת תמונה"}</label><input type="file" id="ie-cf" name="f" accept="image/*" class="vh">${own?'<label class="me-chk"><input type="checkbox" name="del"> להסיר את התמונה שהועלתה, בלי להחליף</label>':""}<p class="muted" style="margin:0">התמונה תופיע בכל מקום שהדמות ${esc(e.name)} מופיעה בו, במסגרת שרואים כאן.</p>`,async(f,st)=>{const del=f.del&&f.del.checked,FE=f.__fe;
  if(del){await admCall({action:"charimgDelete",character:e.name});delete CHM[k];return"התמונה הוסרה."}
  if(!FE||!FE.img){st.textContent=cur?"התמונה עדיין נטענת, או שלא הצלחנו לטעון אותה לעריכה. אפשר לבחור תמונה אחרת.":"בחרו תמונה.";return false}
  if(!FE.moved&&!FE.fresh){st.textContent="לא שיניתם את המסגור. גוררים את התמונה או מגדילים אותה, ואז שומרים.";return false}
  const url=FE.out(),r=await admCall({action:"charimg",character:e.name,image:url});CHM[k]=r&&r.img?RAW+String(r.img).replace(/^\//,"")+"?v="+Date.now():url;setTimeout(route,600);return"התמונה של "+e.name+" נשמרה."});
 const dlg=document.querySelector(".fe")?.closest("form");if(!dlg)return;const st=dlg.querySelector("#ie-st"),box=dlg.querySelector(".fe");
 const FE=dlg.__fe=frameEd(box.querySelector(".fe-c"),box.querySelector(".fe-z"),st);box.querySelector("[data-fe-whole]").addEventListener("click",()=>FE.whole());
 if(cur){st.textContent="טוען את התמונה...";loadPic(cur).then(c=>{FE.set(c);st.textContent=""}).catch(()=>{box.hidden=true;st.textContent="את התמונה הזאת אי אפשר לערוך כאן (האתר שלה לא מאפשר). אפשר לבחור תמונה אחרת ולמסגר אותה."})}
 dlg.querySelector("#ie-cf").addEventListener("change",async ev=>{const file=ev.target.files[0];if(!file)return;
  try{const bm=await createImageBitmap(file),z=Math.min(1,2000/Math.max(bm.width,bm.height)),c=document.createElement("canvas");c.width=Math.round(bm.width*z);c.height=Math.round(bm.height*z);const g=c.getContext("2d");g.fillStyle="#fff";g.fillRect(0,0,c.width,c.height);g.drawImage(bm,0,0,c.width,c.height);
   box.hidden=false;FE.set(c);FE.fresh=1;st.textContent="אפשר לגרור ולהגדיל, ואז לשמור."}catch(err){st.textContent="אי אפשר לקרוא את הקובץ. נסו תמונה אחרת."}})}
/* a small picture button beside every character link on a title page, and on each "דמויות בולטות" card of a person page */
const IECP='<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-8 8"/></svg>';
function ieChBtn(e){const b=document.createElement("button");b.type="button";b.className="ie ie-ch";b.innerHTML=IECP;b.setAttribute("aria-label",(chImgAny(e.name,e.L)?"עריכת התמונה של ":"הוספת תמונה ל")+e.name);b.title=b.getAttribute("aria-label");b.addEventListener("click",ev=>{ev.preventDefault();ev.stopPropagation();ieCharOpen(e)});return b}
function ieChars(v,onTitle){const seen=new Set();if(onTitle)for(const a of v.querySelectorAll('a.chl[href^="/ch/"]')){if(a.closest(".hero"))continue;const e=chOfRaw(a.getAttribute("href").slice(4));if(!e)continue;const key=e.k+"|"+e.fr+"|"+(a.closest("li,.row")?[...v.querySelectorAll("li,.row")].indexOf(a.closest("li,.row")):0);if(seen.has(key))continue;seen.add(key);a.after(ieChBtn(e))}
 for(const li of v.querySelectorAll(".kf li[data-kr]")){const p=P[+li.dataset.kp],e=p&&chFor(li.dataset.kr,p);if(e)li.append(ieChBtn(e))}}
function ieBtn(label,cls,aria){const b=document.createElement("button");b.type="button";b.className="ie"+(cls?" "+cls:"");b.innerHTML=IEP+(label?`<span>${esc(label)}</span>`:"");if(aria)b.setAttribute("aria-label",aria);return b}
/* one dialog for every edit: fields in, "שמירה" runs save(form) and redraws the page */
function ieOpen(title,html,save){document.querySelector("#ie-d")?.remove();const d=document.createElement("dialog");d.id="ie-d";d.className="ie-d";d.setAttribute("aria-labelledby","ie-dh");
 d.innerHTML=`<form method="dialog" class="stack"><h2 id="ie-dh">${esc(title)}</h2>${html}<p id="ie-st" role="status" class="muted"></p><div class="me-two"><button type="submit" class="btn pri" value="ok">שמירה</button><button type="button" class="btn" data-x>ביטול</button></div></form>`;
 document.body.appendChild(d);const f=d.querySelector("form"),st=d.querySelector("#ie-st"),opener=document.activeElement;d.addEventListener("close",()=>{d.remove();opener&&opener.focus&&opener.focus()});
 d.querySelector("[data-x]").addEventListener("click",()=>d.close());d.addEventListener("click",e=>{if(e.target===d)d.close()});
 f.addEventListener("submit",async e=>{e.preventDefault();const b=f.querySelector("[type=submit]");b.disabled=true;st.textContent="שומר...";try{const msg=await save(f,st);if(msg===false){b.disabled=false;return}d.close();IE_MSG={m:(msg||"נשמר.")+" באתר זה יופיע לכולם תוך דקה-שתיים.",t:Date.now()};const y0=scrollY;route();scrollTo(0,y0);setTimeout(()=>{const g=document.getElementById("ie-g");if(g&&!g.textContent)g.textContent=IE_MSG.m},300)}catch(c){b.disabled=false;st.textContent=c===401?"הסיסמה לניהול לא תקפה - היכנסו שוב לדף הניהול.":"השמירה נכשלה. נסו שוב."}});
 d.showModal();(d.querySelector("input,select,textarea")||d.querySelector("button")).focus()}
const KOPT=k=>Object.entries(KIND).map(([v,t])=>`<option value="${v}"${v===k?" selected":""}>${t}</option>`).join("");
/* "how visitors see it" (Elior 30.12): a round switch for the admin that hides every edit control on the page, and back */
/* a reported title by its Hebrew name, else by the original / other names (Elior 30.12: "The boys" = הבנים) - the newest with credits */
function rpByName(t){const k=tkey(t||"");if(!k)return null;const L=P.filter(x=>x.title===t);if(L.length)return L.find(x=>x.cr.length)||L[0];
 const m=P.filter(x=>String(x.orig||"").split(/\s*\/\s*/).some(o=>tkey(o)===k)||(x.aka||[]).some(a=>tkey(a)===k));return m.sort((a,b)=>(b.cr.length?1:0)-(a.cr.length?1:0)||(b.y1||0)-(a.y1||0))[0]||null}
/* typing in a studio box offers the site's studios as buttons, in Hebrew or English (Elior 30.12 "למה זה לא נותן לי לבחור מרשימה? כמו עם השמות") */
const STUDIO_HE={"Videofilm International":"וידאופילם","DubiDub Studios":"דובידאב","Elrom Studios":"אלרום","NDG Studios":"אן די ג'י","N.L.S. Studios":"אן אל אס","Tomitoot Productions":"תומיתות","Ullman Media":"אולמן מדיה","SC Produb":"אס סי פרודאב","Raz Films Ltd.":"רז פילמס","Ulpaneto Ltd.":"אולפנטו","Zound Studios":"זאונד","VSI Tel Aviv":"וי אס איי","Kobi Eshel Productions":"קובי אשל","Kolinor Studios":"קולינור","Dub Studios":"דאב סטודיוס","Zinko Studios":"זינקו","Israeli Educational Television":"הטלוויזיה החינוכית","MVision":"אם ויז'ן","Zaza Studios":"זאזא","Triton Studios":"טריטון","Sofa Sound":"סופה סאונד","Tzolelet Studios":"צוללת","PAPA Studios":"פאפא","Cinematyp Ltd.":"סינמטיפ","Jaffa Sound Arts":"יפו סאונד","Dove Tel Aviv Studios":"דאב תל אביב","E-Mix Studios":"אי מיקס","Co-Mic Studios":"קו-מיק","Sweet Sound":"סוויט סאונד"};
let STL=null;function studioNames(){if(STL)return STL;const c=new Map();for(const p of P)for(const x of String(p.studio||"").split(/\s*,\s*/))if(x)c.set(x,(c.get(x)||0)+1);return STL=[...c].sort((a,b)=>b[1]-a[1]).map(e=>e[0])}
function sugBind(inp,list,lab){if(inp.__sug)return;inp.__sug=1;inp.setAttribute("autocomplete","off");inp.removeAttribute("list");const box=document.createElement("div");box.className="chips sugs";box.setAttribute("role","group");box.setAttribute("aria-label",lab);box.hidden=true;
 const host=inp.closest("label")||inp;host.after(box);const st=document.createElement("p");st.className="sr";st.setAttribute("role","status");box.after(st);
 const part=()=>{const v=inp.value,i=v.lastIndexOf(",");return[i<0?"":v.slice(0,i+1)+" ",v.slice(i+1).trim()]};
 const draw=()=>{const[pre,q]=part(),k=tkey(q);if(!k){box.hidden=true;box.innerHTML="";return}const have=new Set(inp.value.split(/\s*,\s*/).map(tkey));
  const L=list().filter(n=>!have.has(tkey(n))&&(tkey(n).includes(k)||tkey(STUDIO_HE[n]||"").includes(k))).slice(0,8);
  box.innerHTML=L.map(n=>`<button type="button" class="chip" data-v="${esc(n)}">${esc(n)}${STUDIO_HE[n]?` <span class="muted">· ${esc(STUDIO_HE[n])}</span>`:""}</button>`).join("");box.hidden=!L.length;st.textContent=L.length?L.length+" אולפנים מתאימים":""};
 inp.addEventListener("input",draw);inp.addEventListener("focus",draw);
 box.addEventListener("click",e=>{const b=e.target.closest("[data-v]");if(!b)return;const[pre]=part();inp.value=(pre+b.dataset.v).replace(/^\s+/,"");box.hidden=true;box.innerHTML="";st.textContent="נבחר "+b.dataset.v;inp.dispatchEvent(new Event("input",{bubbles:true}));inp.dispatchEvent(new Event("change",{bubbles:true}));box.hidden=true;box.innerHTML="";inp.focus()})}
document.addEventListener("focusin",e=>{const t=e.target;if(t.matches&&t.matches('input[name=studio],#ed-st,#lg-s,input[data-nts],input[data-studio]'))sugBind(t,studioNames,"אולפנים מתאימים")});
/* "+ הוספת כותר" in the admin's titles list (Elior 30.12): a title the site doesn't have, with or without a first credit; it appears after the nightly update */
document.addEventListener("click",e=>{if(!e.target.closest("[data-addt]"))return;
 ieOpen("הוספת כותר",`<label>שם הכותר בעברית<input name="title" required autocomplete="off"></label><div class="me-two"><label>שנה<input name="y" inputmode="numeric" required></label><label>סוג<select name="kind">${["סדרה","סרט","תוכנית","אחר"].map(k=>`<option>${k}</option>`).join("")}</select></label></div>
  <label>שם מקורי (אם יש)<input name="orig" dir="auto" autocomplete="off"></label><label>ערוץ או פלטפורמה<input name="platform" autocomplete="off"></label><label>אולפן<input name="studio" autocomplete="off"></label><label>מספר פרקים (לסדרה, אם ידוע)<input name="eps" inputmode="numeric"></label>
  <fieldset class="me-fs"><legend>קרדיט ראשון (לא חובה)</legend><label>שם<input name="cn" list="ie-names" autocomplete="off"></label><datalist id="ie-names">${[...people.keys()].sort().map(n=>`<option value="${esc(n)}">`).join("")}</datalist><label>תפקיד<select name="ck">${KOPT("cast")}</select></label><label>דמות או פירוט<input name="cr" autocomplete="off"></label></fieldset>
  <p class="muted" style="margin:0">הכותר יופיע באתר אחרי העדכון הלילי. אם יש כבר כותר באותו שם ובאותה שנה - הפרטים יתווספו אליו.</p>`,async(f,st)=>{const F=Object.fromEntries(new FormData(f)),t=String(F.title||"").trim(),y=+F.y,now=new Date().getFullYear();
  if(!t){st.textContent="צריך שם לכותר.";f.title.focus();return false}if(!y||y<1930||y>now+2){st.textContent="שנה לא תקינה.";f.y.focus();return false}
  const same=P.find(p=>tkey(p.title)===tkey(t)&&Math.abs((p.y1||0)-y)<=1);if(same&&!confirm(`באתר כבר יש "${same.title}" (${same.y1||"בלי שנה"}). להוסיף בכל זאת כותר נפרד?`))return false;
  await admCall({action:"newTitle",title:t,y,kind:F.kind,orig:F.orig,platform:F.platform,studio:F.studio,eps:F.eps,credit:F.cn?{name:String(F.cn).trim(),kind:F.ck,role:String(F.cr||"").trim()}:{}});return`"${t}" נוסף. הוא יופיע באתר אחרי העדכון הלילי.`})});
function admView(){document.querySelector(".adm-vb")?.remove();if(!isAdm()||!document.querySelector("#view .ie-bar, #view .ie")){document.documentElement.classList.remove("adm-view");return}let on=false;try{on=sessionStorage.getItem("ed-view")==="1"}catch(e){}document.documentElement.classList.toggle("adm-view",on);const b=document.createElement("button");b.type="button";b.className="adm-vb";b.setAttribute("aria-pressed",String(on));b.title=on?"חזרה לעריכה":"איך גולשים רואים";b.innerHTML=on?'<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg><span>חזרה לעריכה</span>':'<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="3" fill="currentColor"/></svg><span>איך גולשים רואים</span>';b.addEventListener("click",()=>{try{sessionStorage.setItem("ed-view",on?"0":"1")}catch(e){}admView();const n=document.querySelector(".adm-vb");n&&n.focus()});document.body.append(b)}
function inlineEdit(){document.querySelector(".adm-fab")?.remove();if(!isAdm())return;const path=decodeURIComponent(location.pathname),seg=path.split("/").filter(Boolean),v=$("#view"),hero=v&&v.querySelector(".hero,.ch-hero");if(!hero)return;
 /* once per drawn page: a second call (a redirect, a late list load) added a second bar and a second set of buttons (Elior 30.12) */
 if(v.querySelector(".ie-bar"))return;
 if(seg[0]==="ch")return ieChar(v,hero,seg.slice(1).join("/"));
 let p=null,name="";if(seg[0]==="p")p=SLUG.get(seg[1]);else if(seg[0]==="n")name=($("#view h1")?.textContent||"").trim();if(!p&&!people.has(name))return;
 const bar=document.createElement("div");bar.className="ie-bar";bar.innerHTML=IEP+'<span>מצב עריכה - רק במכשיר שמחובר לניהול</span><span id="ie-g" role="status" class="ie-g"></span>';v.prepend(bar);if(IE_MSG&&Date.now()-IE_MSG.t<4000){const g=bar.querySelector("#ie-g"),m=IE_MSG.m;setTimeout(()=>g.textContent=m,60)}
 const after=(el,ref)=>{ref.after(el);return el};const fr=hero.querySelector(".fol-row")||hero.querySelector("h1");
 if(p){/* title details */after(ieBtn("פרטי הכותר","ie-w"),fr).addEventListener("click",()=>ieOpen("פרטי הכותר · "+p.title,`<div class="me-two"><label>שנה<input name="y1" inputmode="numeric" value="${p.y1||""}"></label><label>עד שנה<input name="y2" inputmode="numeric" value="${p.y2||""}"></label></div><label>סוג<select name="kind">${["סרט","סדרה","תוכנית","אחר"].map(k=>`<option${k===p.kind?" selected":""}>${k}</option>`).join("")}</select></label><label>ערוץ או פלטפורמה<input name="platform" value="${esc(p.platform||"")}"></label><label>אולפן<input name="studio" value="${esc(p.studio||"")}"></label><label>תקציר<textarea name="plot" rows="4">${esc(p.plot||"")}</textarea></label>`,async f=>{const F0=Object.fromEntries(new FormData(f)),was={y1:String(p.y1||""),y2:String(p.y2||""),kind:p.kind||"",platform:p.platform||"",studio:p.studio||"",plot:p.plot||""},F={};for(const k in F0)if(String(F0[k]).trim()!==was[k])F[k]=String(F0[k]).trim();if(!Object.keys(F).length)return"לא שונה כלום.";await admCall({action:"editMany",items:[{key:p.okey,fields:F}]});
   if("y1" in F)p.y1=+F.y1||null;if("y2" in F)p.y2=+F.y2||null;if("kind" in F)p.kind=F.kind;if("platform" in F){p.platform=F.platform;p.channels=F.platform?F.platform.split(/\s*,\s*/):[]}if("studio" in F)p.studio=F.studio;if("plot" in F)p.plot=F.plot;OV[p.okey]=Object.assign(OV[p.okey]||{},F);return"פרטי הכותר נשמרו."}));
  /* the seasons of a series (Elior 30.12 / 31.12): add one (its year moves the "until" year, its episodes add to the count), set a year, mark one "בקרוב", remove one */
  if(p.kind==="סדרה")after(ieBtn((p.seasons||[]).length?"עונות ("+p.seasons.length+")":"+ הוספת עונה","ie-w"),hero.querySelector(".ie-w")||fr).addEventListener("click",()=>{const S=[...(p.seasons||[])].sort((a,b)=>a.n-b.n),nx=(S.length?S[S.length-1].n:0)+1,now=new Date().getFullYear();
   ieOpen("עונות · "+p.title,`${S.length?`<fieldset class="me-fs"><legend>העונות באתר</legend>${S.map(x=>`<div class="me-two" data-sn="${x.n}"><label>עונה ${x.n} - שנה<input name="y${x.n}" inputmode="numeric" value="${x.y||""}" placeholder="לא ידוע"></label><div><label class="me-chk"><input type="checkbox" name="s${x.n}"${x.soon?" checked":""}> עוד לא יצאה</label><label class="me-chk"><input type="checkbox" name="d${x.n}"> להסיר</label></div></div>`).join("")}</fieldset>`:""}
    <fieldset class="me-fs"><legend>עונה חדשה (לא חובה)</legend><div class="me-two"><label>מספר העונה<input name="n" inputmode="numeric" value="${S.length?nx:""}" placeholder="${S.length?"":"למשל 1"}"></label><label>שנת השידור<input name="y" inputmode="numeric" value="${now}"></label></div><label>פרקים בעונה (אם ידוע)<input name="e" inputmode="numeric"></label><label class="me-chk"><input type="checkbox" name="soon"> עוד לא יצאה בארץ</label></fieldset>
    <label class="me-chk"><input type="checkbox" name="on"${p.ongoing?" checked":""}> הסדרה עדיין משודרת</label>
    <p class="muted" style="margin:0">כשיש שתי עונות או יותר, בעמוד מופיעים כפתורי עונה. מדבב שדיבב רק בחלק מהעונות מסמנים בכפתור "עונות" שליד השורה שלו; מי שבלי סימון נחשב לכל העונות.</p>`,async(f,st)=>{const F0=Object.fromEntries(new FormData(f)),L=[];
    for(const x of S){if(F0["d"+x.n])continue;const y=+F0["y"+x.n]||0;if(F0["y"+x.n]&&(!y||y<1930||y>now+2)){st.textContent="שנה לא תקינה בעונה "+x.n+".";return false}L.push({n:x.n,...(y?{y}:{}),...(F0["s"+x.n]?{soon:true}:{})})}
    const n=+F0.n||0,y=+F0.y||0,e=+F0.e||0;
    if(F0.n){if(!n||n<1||n>99){st.textContent="מספר עונה לא תקין.";return false}if(L.some(x=>x.n===n)){st.textContent="עונה "+n+" כבר קיימת - אפשר לשנות אותה למעלה.";return false}if(F0.y&&(!y||y<1930||y>now+2)){st.textContent="שנה לא תקינה.";return false}if(F0.e&&!e){st.textContent="מספר פרקים לא תקין.";return false}
     if(!L.length&&n>1)for(let k=1;k<n;k++)L.push({n:k})/* the first time: the seasons before it too */;L.push({n,...(y?{y}:{}),...(F0.soon?{soon:true}:{})});L.sort((a,b)=>a.n-b.n)}
    const F={seasons:L};if(F0.n&&y&&!F0.soon){if(y>(p.y2||p.y1||0))F.y2=y;if(p.y1&&y<p.y1)F.y1=y}const on=!!F0.on;if(on!==!!p.ongoing)F.ongoing=on;if(F0.n&&e&&!F0.soon&&/^\d+$/.test(String(p.eps||"0")))F.eps=String((+p.eps||0)+e);
    await admCall({action:"editMany",items:[{key:p.okey,fields:F}]});Object.assign(p,F);if("y2" in F)p.y2=+F.y2;OV[p.okey]=Object.assign(OV[p.okey]||{},F);setTimeout(route,600);return L.length?"נשמר: "+L.length+" עונות.":"העונות הוסרו."})});
  /* per voice: which seasons (only for those not in all of them) */
  if((p.seasons||[]).length>1)for(const li of v.querySelectorAll(".cast li.cr[data-n]")){const N=li.dataset.n.split("|").filter(Boolean);if(!N.length)continue;const b=ieBtn("עונות","ie-w ie-sz");b.setAttribute("aria-label","עונות של "+N.join(", "));li.append(b);
   b.addEventListener("click",ev=>{ev.preventDefault();ev.stopPropagation();const S=[...p.seasons].sort((a,b)=>a.n-b.n),CS=p.cs||{};
    const RC=(li.dataset.r||"").split("|").filter(Boolean),U=N.flatMap(n=>RC.length>1?RC.map(r=>({n,r,k:n+"|"+r,lab:n+" - "+r})):[{n,r:"",k:n,lab:n+(RC[0]?" - "+RC[0]:"")}]);
    ieOpen("עונות · "+N.join(", "),U.map((u,k)=>{const L=csOf(p,u.n,u.r);return `<fieldset class="me-fs"><legend>${esc(u.lab)}</legend><div class="chips">${S.map(x=>`<label class="me-chk"><input type="checkbox" name="c${k}_${x.n}"${!L||L.includes(x.n)?" checked":""}> עונה ${x.n}</label>`).join("")}</div></fieldset>`}).join("")+`<p class="muted" style="margin:0">מי שמסומן בכל העונות לא מקבל תווית בעמוד. דמויות מעונות שונות יופיעו בדף של המדבב בשורות נפרדות, כל אחת בשנה של העונה שלה.</p>`,async(f,st)=>{const F0=Object.fromEntries(new FormData(f)),cs={...(p.cs||{})};
     for(const[k,u]of U.entries()){const on=S.filter(x=>F0[`c${k}_${x.n}`]).map(x=>x.n);if(!on.length){st.textContent="צריך לסמן לפחות עונה אחת ל"+u.lab+".";return false}if(u.k!==u.n)delete cs[u.n];if(on.length===S.length)delete cs[u.k];else cs[u.k]=on}
     await admCall({action:"editMany",items:[{key:p.okey,fields:{cs}}]});p.cs=cs;OV[p.okey]=Object.assign(OV[p.okey]||{},{cs});setTimeout(route,600);return"נשמר."})})}
  /* add a credit, at the top of the voices */const vh=[...v.querySelectorAll("section h2")].find(h=>/^מדבבים/.test(h.textContent.trim()))||[...v.querySelectorAll("section h2")].find(h=>!h.closest(".hero"));
  if(vh)after(ieBtn("+ הוספת קרדיט","ie-w"),vh).addEventListener("click",()=>ieOpen("הוספת קרדיט · "+p.title,`<label>שם<input name="name" list="ie-names" required autocomplete="off"></label><datalist id="ie-names">${[...people.keys()].sort().map(n=>`<option value="${esc(n)}">`).join("")}</datalist><label>תפקיד<select name="kind">${KOPT("cast")}</select></label><label>דמות או פירוט<input name="role"></label>`,async(f,st)=>{const F=Object.fromEntries(new FormData(f)),nm=(F.name||"").trim();if(!nm){st.textContent="צריך שם.";f.name.focus();return false}const n=MERGE[nm]||nm,c=[n,F.kind,(F.role||"").trim()];await admCall({action:"credit",op:"add",key:p.okey,credit:{name:n,kind:c[1],role:c[2]}});
    p.cr.push(c);if(!people.has(n))people.set(n,[]);people.get(n).push({p,n,k:c[1],r:c[2]});return`נוסף: ${n} ב${p.title}.`}));
  /* the order of the voices: a list with ▲ ▼ for each name (Elior 29.12) */
  if(vh){const N0=[...new Set(castOrd(p,p.cr.filter(c=>c[1]==="cast")).map(c=>c[0]))];if(N0.length>1){const ob=ieBtn("סידור הרשימה","ie-w");vh.parentElement.querySelector(".ie-w")?.after(ob);
   ob.addEventListener("click",()=>{ieOpen("סידור המדבבים · "+p.title,`<p class="muted" style="margin:0">החצים מזיזים מקום אחד למעלה או למטה. הסדר יישמר גם אחרי העדכון הלילי.</p><ol class="ie-ord">${N0.map((n,i)=>`<li data-n="${esc(n)}"><span class="ie-on">${esc(n)}</span><button type="button" class="btn" data-up aria-label="${esc(n)} - מקום אחד למעלה">▲</button><button type="button" class="btn" data-dn aria-label="${esc(n)} - מקום אחד למטה">▼</button></li>`).join("")}</ol><p id="ie-os" class="sr" role="status"></p>`,async()=>{const o=[...document.querySelectorAll("#ie-d .ie-ord li")].map(li=>li.dataset.n);await admCall({action:"editMany",items:[{key:p.okey,fields:{order:o}}]});OV[p.okey]=Object.assign(OV[p.okey]||{},{order:o});return"הסדר נשמר."});
    const ol=document.querySelector("#ie-d .ie-ord"),os=document.querySelector("#ie-os");ol.addEventListener("click",ev=>{const b=ev.target.closest("button");if(!b)return;const li=b.closest("li"),up=b.hasAttribute("data-up"),to=up?li.previousElementSibling:li.nextElementSibling;if(!to)return;up?to.before(li):to.after(li);const L2=[...ol.children];os.textContent=`${li.dataset.n} - מקום ${L2.indexOf(li)+1} מתוך ${L2.length}`;(b.isConnected?b:li.querySelector(up?"[data-up]":"[data-dn]")).focus()})})}}
  /* remove the whole title from the site (a fake dub; Elior 29.12) - asks first, can be undone from the admin page */
  {const db=ieBtn("מחיקת הכותר מהאתר","ie-w ie-del");v.append(db);db.addEventListener("click",()=>{ieOpen("מחיקת הכותר · "+p.title,`<p style="margin:0">"${esc(p.title)}"${p.y1?` (${p.y1})`:""} ייעלם מהאתר עם כל ${p.cr.length} הקרדיטים שלו, גם מהדפים של המדבבים.</p><p class="muted" style="margin:0">מתאים לכותר שלא דובב באמת. אפשר להחזיר אותו מדף הניהול.</p><label class="me-chk"><input type="checkbox" name="yes" required> כן, למחוק את הכותר</label>`,async(f,st)=>{if(!f.yes.checked){st.textContent="סמנו את האישור.";return false}await admCall({action:"tdrop",key:p.okey});(OV._tdrop=OV._tdrop||[]).push(p.okey);IE_MSG={m:`"${p.title}" נמחק מהאתר.`,t:Date.now()};setTimeout(()=>{location.href="/admin"},900);return`"${p.title}" נמחק. מעביר לדף הניהול...`});const sb=document.querySelector("#ie-d [type=submit]");if(sb)sb.textContent="מחיקה"})}
  /* each name on the page: edit or remove its credits here */const done=new Set();
  for(const a of v.querySelectorAll('section a[href^="/n/"]')){if(a.closest(".hero"))continue;const n=a.textContent.trim(),L=p.cr.filter(c=>c[0]===n);if(!L.length)continue;const box=a.closest("li,.row")||a.parentElement;if(done.has(box))continue;done.add(box);
   const b=ieBtn("עריכה","ie-s","עריכת הקרדיט של "+n);a.after(b);b.addEventListener("click",()=>ieOpen("עריכת קרדיט · "+n,L.map((c,i)=>`<fieldset class="me-fs ie-c"><legend>${esc(KIND[c[1]]||c[1])}${c[2]?" · "+esc(c[2]):""}</legend><div class="me-two"><label>תפקיד<select name="k${i}">${KOPT(c[1])}</select></label><label>דמות או פירוט<input name="r${i}" value="${esc(c[2]||"")}"></label></div><label class="me-chk"><input type="checkbox" name="x${i}"> למחוק את הקרדיט הזה</label></fieldset>`).join(""),async f=>{const F=Object.fromEntries(new FormData(f));let n2=0;
    for(const [i,c] of L.entries()){const del=!!F["x"+i],k=F["k"+i],r=(F["r"+i]||"").trim();if(!del&&k===c[1]&&r===(c[2]||""))continue;const part=Number.isInteger(c[3])?c[3]:undefined;
     await admCall({action:"credit",op:"remove",key:p.okey,credit:{name:n,kind:c[1],role:c[2]||"",...(part!==undefined?{part}:{})}});if(!del)await admCall({action:"credit",op:"add",key:p.okey,credit:{name:n,kind:k,role:r,...(part!==undefined?{part}:{})}});
     const pl2=people.get(n)||[],x=pl2.find(x=>x.p===p&&x.k===c[1]&&(x.r||"")===(c[2]||""));if(del){p.cr.splice(p.cr.indexOf(c),1);if(x)pl2.splice(pl2.indexOf(x),1)}else{c[1]=k;c[2]=r;if(x){x.k=k;x.r=r}}n2++}
    return n2?`עודכן הקרדיט של ${n}.`:"לא שונה כלום."}))}
 }else{/* person: name and nicknames, photo, birth date and start year */
  const ak=after(ieBtn("שם וכינויים","ie-w"),fr);ak.addEventListener("click",()=>ieOpen("שם וכינויים · "+name,`<label>כינויים ושמות נוספים (מופרדים בפסיק)<input name="nicks" value="${esc(akaOf(name).join(", "))}"></label><p class="muted" style="margin:0">לשינוי השם עצמו או איחוד עם שם אחר: <a href="/admin?do=pmerge&v=${encodeURIComponent(name)}">איחוד ושינוי שם בדף הניהול</a></p>`,async f=>{const L=String(new FormData(f).get("nicks")||"").split(/\s*,\s*/).map(x=>x.trim()).filter(Boolean);const r=await admCall({action:"aka",name,nicks:L});OV._aka=r.map||OV._aka;return"הכינויים נשמרו."}));
  const ph=after(ieBtn(PH[name]?"עריכת התמונה":"הוספת תמונה","ie-w"),ak);ph.addEventListener("click",()=>{const cur=PH[name];
   /* 30.12 (Elior "למה יש רק החלפת תמונה ולא גם עריכה?"): the current photo opens in the circle frame - drag, pinch, zoom - like a new one */
   ieOpen((cur?"עריכת התמונה":"הוספת תמונה")+" · "+name,`<div class="fe" ${cur?"":"hidden"}><canvas class="fe-c fe-o" tabindex="0" role="img" aria-label="מסגור התמונה של ${esc(name)} בעיגול. גוררים להזזה, צובטים או גוללים להגדלה, או מזיזים עם החצים ועם פלוס ומינוס במקלדת."></canvas>
    <label>הגדלה<input class="fe-z" type="range" min="0" max="100" step="1"></label><div class="chips"><button class="btn" type="button" data-fe-whole>התמונה כולה בעיגול</button></div></div>
    <label class="btn" for="ie-f">${cur?"בחירת תמונה אחרת":"בחירת תמונה"}</label><input type="file" id="ie-f" name="f" accept="image/*" class="vh">${cur?'<label class="me-chk"><input type="checkbox" name="del"> להסיר את התמונה הקיימת בלי להחליף</label>':""}`,async(f,st)=>{const del=f.del&&f.del.checked,FE=f.__fe;
    if(del){await admCall({action:"delete",name});delete PH[name];return"התמונה הוסרה."}
    if(!FE||!FE.img){st.textContent=cur?"התמונה עדיין נטענת, או שלא הצלחנו לטעון אותה לעריכה. אפשר לבחור תמונה אחרת.":"בחרו תמונה.";return false}
    if(!FE.moved&&!FE.fresh){st.textContent="לא שיניתם את המסגור. גוררים את התמונה או מגדילים אותה, ואז שומרים.";return false}
    const url=FE.out();await admCall({action:"upload",name,image:url});PH[name]=url;setTimeout(route,600);return"התמונה נשמרה."});
   const dlg=document.querySelector("#ie-d form");if(!dlg)return;const st=dlg.querySelector("#ie-st"),box=dlg.querySelector(".fe");
   const FE=dlg.__fe=frameEd(box.querySelector(".fe-c"),box.querySelector(".fe-z"),st,{R:1,circle:true,w:800});box.querySelector("[data-fe-whole]").addEventListener("click",()=>FE.whole());
   if(cur){st.textContent="טוען את התמונה...";loadPic(cur).then(c=>{FE.set(c);st.textContent=""}).catch(()=>{box.hidden=true;st.textContent="את התמונה הזאת אי אפשר לערוך כאן. אפשר לבחור תמונה אחרת ולמסגר אותה."})}
   dlg.querySelector("#ie-f").addEventListener("change",async ev=>{const file=ev.target.files[0];if(!file)return;
    try{const bm=await createImageBitmap(file),z=Math.min(1,2000/Math.max(bm.width,bm.height)),c=document.createElement("canvas");c.width=Math.round(bm.width*z);c.height=Math.round(bm.height*z);c.getContext("2d").drawImage(bm,0,0,c.width,c.height);
     box.hidden=false;FE.set(c);FE.fresh=1;st.textContent="אפשר לגרור ולהגדיל, ואז לשמור."}catch(err){st.textContent="לא הצלחנו לקרוא את התמונה. נסו קובץ JPG או PNG."}})});
  const dl=hero.querySelector("dl.pinfo")||ph,L0=lifeOf(name)||["",""],sv=+(((OV&&OV._since)||{})[name]||0);
  const PL0=((OV&&OV._plinks)||{})[name]||{};
  after(ieBtn("תאריך לידה, שנת התחלה וקישורים","ie-w"),dl).addEventListener("click",()=>ieOpen("תאריך לידה, שנת התחלה וקישורים · "+name,`<label>תאריך לידה<input type="date" name="birth" value="${/^\d{4}-\d\d-\d\d$/.test(L0[0]||"")?L0[0]:""}"></label><label>השנה שבה התחיל/ה לדבב<input name="since" inputmode="numeric" value="${sv||""}" placeholder="לא לציין"></label><label>אינסטגרם<input name="ig" type="url" dir="ltr" inputmode="url" value="${esc(PL0.ig||"")}" placeholder="https://www.instagram.com/…"></label><label>אתר או סרטון<input name="web" type="url" dir="ltr" inputmode="url" value="${esc(PL0.web||"")}" placeholder="https://…"></label>`,async(f,st)=>{const F=Object.fromEntries(new FormData(f));const y=+F.since||0;if(F.since&&(!y||y<1950||y>new Date().getFullYear())){st.textContent="שנת התחלה לא תקינה.";return false}
    if((F.birth||"")!==(L0[0]||"")){await admCall({action:"life",name,birth:F.birth||""});(OV._life=OV._life||{})[name]=[F.birth||"",L0[1]||""];LIFE.set(name,[F.birth||"",L0[1]||""])}
    const lk={ig:(F.ig||"").trim(),web:(F.web||"").trim()};for(const k of["ig","web"])if(lk[k]&&!/^https:\/\/\S+$/.test(lk[k])){st.textContent="קישור צריך להתחיל ב-https://";f.querySelector(`[name=${k}]`).focus();return false}
    if(lk.ig!==(PL0.ig||"")||lk.web!==(PL0.web||"")){await admCall({action:"plinks",name,links:lk});const P=(OV._plinks=OV._plinks||{});if(lk.ig||lk.web){P[name]={};if(lk.ig)P[name].ig=lk.ig;if(lk.web)P[name].web=lk.web}else delete P[name];setTimeout(route,600)}
    if(y&&y!==sv){await admCall({action:"since",name,year:y});(OV._since=OV._since||{})[name]=y}return"נשמר."}))}
 try{ieChars(v,!!p)}catch(e){console.error(e)}
}
/* ===== a voice actor's own page (Elior 29.12): Google sign-in, link the page (admin approves), performance record, changes for approval ===== */
const GCID="224314559932-mit0l7a5dffaq907b86av6ijgd9t1l2e.apps.googleusercontent.com"; /* the Web client ID from Google Cloud (Muse's task); empty = the Google button says it isn't on yet */
const ME={tok:"",exp:0,st:null};
try{const j=JSON.parse(localStorage.getItem("me-tok")||sessionStorage.getItem("me-tok")||"null");if(j&&j.exp>Date.now()+60000){ME.tok=j.tok;ME.exp=j.exp}}catch(e){}
function meSigned(){return!!ME.tok&&ME.exp>Date.now()+30000}
function meOut(){ME.tok="";ME.exp=0;ME.st=null;try{sessionStorage.removeItem("me-tok");localStorage.removeItem("me-tok")}catch(e){}try{google.accounts.id.disableAutoSelect()}catch(e){}}
async function meCall(action,data={}){if(!meSigned())throw 401;const r=await fetch("/api/me",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,idToken:ME.tok,...data})});if(r.status===401){meOut();throw 401}if(!r.ok)throw r.status;return r.json()}
async function meStatus(force){if(!meSigned())return null;if(ME.st&&!force)return ME.st;try{ME.st=await meCall("status")}catch(e){ME.st=null}return ME.st}
let GIS=null;function gisLoad(){return GIS||(GIS=new Promise((ok,no)=>{const s=document.createElement("script");s.src="https://accounts.google.com/gsi/client";s.async=true;s.onload=ok;s.onerror=no;document.head.appendChild(s)}))}
async function meButton(box,after){if(!GCID){box.innerHTML='<p class="muted">הכניסה עם Google תופעל בקרוב.</p>';return}
 try{await gisLoad()}catch(e){box.innerHTML='<p class="muted">לא הצלחנו לטעון את הכניסה עם Google. נסו שוב מאוחר יותר.</p>';return}
 google.accounts.id.initialize({client_id:GCID,callback:r=>{try{const p=JSON.parse(atob(r.credential.split(".")[1].replace(/-/g,"+").replace(/_/g,"/")));ME.tok=r.credential;ME.exp=p.exp*1000;ME.st=null;localStorage.setItem("me-tok",JSON.stringify({tok:ME.tok,exp:ME.exp}))}catch(e){}after&&after()},...(location.hostname==="www.echodub.org"?{ux_mode:"redirect",login_uri:"https://www.echodub.org/api/gsi"}:{ux_mode:"popup"}),itp_support:true});
 box.innerHTML="";const d=document.createElement("div");box.appendChild(d);google.accounts.id.renderButton(d,{click_listener:()=>{try{localStorage.setItem("me-back",location.pathname)}catch(e){}},theme:"filled_black",size:"large",text:"signin_with",shape:"pill",locale:"he",width:Math.min(320,box.clientWidth||320)})}
/* the card at the end of a person page */
function meCard(){if(!GCID)return;/* hidden until the Google client ID is in */const path=decodeURIComponent(location.pathname);if(!path.startsWith("/n/"))return;const name=($("#view h1")?.textContent||"").trim();if(!name||!people.get(name))return;
 const sec=document.createElement("section");sec.className="card stack me-card";sec.setAttribute("aria-labelledby","mec-h");$("#view").appendChild(sec);
 const draw=async()=>{const st=await meStatus();
  if(st&&st.name===name){sec.remove();/* the owner gets the button up in the header card (QA 29.12: the card at the very end went unseen) */const r=document.querySelector("#view .hero .fol-row");if(r&&!document.querySelector("#view .mgr")){const a=document.createElement("a");a.className="btn mgr";a.href="/me";a.innerHTML='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>ניהול הדף שלי';r.after(a)}return}
  if(st&&st.name){sec.remove();return}
  const pend=st&&st.requests.some(r=>r.kind==="link"&&r.state==="wait");
  sec.innerHTML=`<h2 id="mec-h">זה הדף שלך?</h2><p class="muted">אפשר לחבר אותו לחשבון שלך ולקבל דף ניהול אישי: בחירת דמויות נבחרות, תמונת פרופיל ורשימת הקרדיטים שלך להורדה.</p>${pend?'<p role="status"><b>הבקשה נשלחה וממתינה לאישור של מנהל האתר.</b></p>':meSigned()?`<button type="button" class="btn pri" id="me-link">זה אני - לחבר את העמוד לחשבון שלי</button><p class="muted">הבקשה תעבור אישור של מנהל האתר.</p><p id="me-st" role="status" class="muted"></p>`:'<div id="me-g"></div>'}`;
  if(!meSigned()&&!pend)meButton(sec.querySelector("#me-g"),()=>draw());
  sec.querySelector("#me-link")?.addEventListener("click",async e=>{const st2=sec.querySelector("#me-st");e.currentTarget.disabled=true;st2.textContent="שולח...";try{await meCall("link",{name});ME.st=null;draw()}catch(c){e.currentTarget.disabled=false;st2.textContent=c===401?"צריך להתחבר שוב.":"השליחה נכשלה. נסו שוב."}})};
 draw()}

/* a person's own links from their page (overrides _plinks {name:{ig,web}}, Elior 29.12) */
const PI={ig:'<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1.2" fill="currentColor" stroke="none"/>',vid:'<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 9l5 3-5 3z" fill="currentColor"/>',web:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18"/>',snd:'<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',sh:'<path d="M12 15V3M7 8l5-5 5 5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/>'};
const piSvg=k=>`<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PI[k]}</svg>`;
/* the person's link button says what it opens: a video site = "סרטון" (Elior 29.12: Adi Arad's muse.ai link read "אתר") */
function webKind(u){const h=(()=>{try{return new URL(u).hostname.replace(/^www\./,"")}catch(e){return""}})();return /(^|\.)(youtube\.com|youtu\.be|vimeo\.com|tiktok\.com)$/.test(h)?["vid","סרטון"]:/(^|\.)soundcloud\.com$/.test(h)?["snd","הקלטות"]:["web","אתר"]}
/* share and the person's links as round icons with a caption, in the row of "עקוב" (Elior 29.12, א+ב); a Hebrew Wikipedia article from wiki.json */
/* "קישור לביו" only for the page's own dubber (signed in and linked to this name) and for the admin (Elior 30.12) */
async function bioShow(){const el=document.querySelector("#view .plc.bio");if(!el)return;const n=el.querySelector("[data-biolink]").dataset.biolink;
 if(isAdm()){el.hidden=false;el.classList.add("adm-only");return}
 if(!meSigned())return;const st=await meStatus();if(st&&st.name&&st.name.normalize("NFC")===n.normalize("NFC")&&document.contains(el))el.hidden=false}
/* a title's round icons, like a voice actor's card (Elior 31.12 "זה לא עקבי לכרטיס של המדבבים"): share, trailer */
function tIcons(p){const a=[`<span class="plc"><button type="button" class="btn share rnd" data-share="${esc(p.title+(p.y1?" ("+p.y1+")":"")+" - מי דיבב בעברית")}">${piSvg("sh")}<span class="vh">שיתוף</span></button><span class="sr" role="status" data-share-st></span><span class="plt" aria-hidden="true">שיתוף</span></span>`];
 if(trOf(p))a.push(`<a class="plc" href="#tr-h"><span class="btn rnd" aria-hidden="true"><svg width="22" height="22" viewBox="0 0 24 24"><path fill="currentColor" d="M8 5v14l11-7z"/></svg></span><span class="plt">טריילר</span></a>`);
 return a.join("")}
function pIcons(n){const L=((OV&&OV._plinks)||{})[n]||{},W=WIKI[n],a=[];
 a.push(`<span class="plc"><button type="button" class="btn share rnd" data-share="${esc(n+" - קרדיטים בדיבוב")}">${piSvg("sh")}<span class="vh">שיתוף</span></button><span class="sr" role="status" data-share-st></span><span class="plt" aria-hidden="true">שיתוף</span></span>`);
 const lk=(u,k,t)=>`<a class="plc" href="${esc(u)}" target="_blank" rel="noopener nofollow ugc"><span class="btn rnd" aria-hidden="true">${k==="wk"?'<b class="wk">W</b>':piSvg(k)}</span><span class="plt">${t}</span><span class="vh"> (נפתח בחלון חדש)</span></a>`;
 if(L.ig)a.push(lk(L.ig,"ig","אינסטגרם"));if(L.web){const [k,t]=webKind(L.web);a.push(lk(L.web,k,t))}if(W)a.push(lk("https://he.wikipedia.org/wiki/"+encodeURIComponent(W.replace(/ /g,"_")),"wk","ויקיפדיה"));
 /* "הקישור לביו" (Elior 30.12): the page's short address, for a voice actor's Instagram bio or own site */
 a.push(`<span class="plc bio" hidden><button type="button" class="btn rnd" data-biolink="${esc(n)}"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1"/></svg><span class="vh">העתקת הקישור לביו</span></button><span class="sr" role="status" data-bio-st></span><span class="plt" aria-hidden="true">קישור לביו</span></span>`);
 return a.join("")}
document.addEventListener("click",async e=>{const b=e.target.closest("[data-biolink]");if(!b)return;const u=location.origin+"/a/"+sid("n:"+b.dataset.biolink),st=b.parentElement.querySelector("[data-bio-st]");let ok=false;try{await navigator.clipboard.writeText(u);ok=true}catch(x){}
 const msg=ok?"הקישור הועתק: "+u.replace(/^https?:\/\//,""):"הקישור: "+u.replace(/^https?:\/\//,"");if(st)st.textContent=msg;let t=document.querySelector(".bio-toast");if(!t){t=document.createElement("div");t.className="bio-toast";t.setAttribute("aria-hidden","true");document.body.append(t)}t.innerHTML=`<b>${ok?"הקישור הועתק":"הקישור לביו"}</b><span dir="ltr">${esc(u.replace(/^https?:\/\//,""))}</span><small>אפשר להדביק בביו של אינסטגרם או באתר האישי</small>`;t.classList.add("on");clearTimeout(t._h);t._h=setTimeout(()=>t.classList.remove("on"),5000)});
const ME_ST={wait:["ממתין לאישור","wait"],ok:["אושר","ok"],no:["נדחה","no"]};

/* "פרטים בדף" on /me (Elior 29.12): birth date (required), start year, other names, links - all go to the admin for approval */
const HMON=["ינואר","פברואר","מרץ","אפריל","מאי","יוני","יולי","אוגוסט","ספטמבר","אוקטובר","נובמבר","דצמבר"];
function meDetailsHtml(name,st){const now=new Date().getFullYear(),L=lifeOf(name),b=(L&&/^\d{4}-\d\d-\d\d$/.test(L[0]||""))?L[0].split("-").map(Number):[0,0,0];
 const since=+(((OV&&OV._since)||{})[name]||0),lk=((OV&&OV._plinks)||{})[name]||{},aka=akaOf(name);
 const pend=st.requests.some(r=>r.kind==="details"&&r.state==="wait");
 const o=(a,z,sel,lab)=>{let h=`<option value="">${lab}</option>`;for(let i=a;a<z?i<=z:i>=z;a<z?i++:i--)h+=`<option value="${i}"${i===sel?" selected":""}>${i}</option>`;return h};
 return `<section class="card stack" aria-labelledby="mf-h"><h2 id="mf-h">פרטים בדף</h2>${pend?'<p role="status"><b>שינוי קודם עוד ממתין לאישור.</b> אפשר לשלוח שוב, והשליחה האחרונה היא שתיבדק.</p>':""}
 <form id="mf" class="stack" novalidate>
 <fieldset class="me-fs"><legend>תאריך לידה <span aria-hidden="true" class="req">*</span><span class="vh"> (חובה)</span></legend><p class="muted" style="margin:0" id="mf-bn">מופיע בדף שלכם באתר אחרי אישור, עם הגיל - כמו אצל כל המדבבים. עוזר להבדיל בין אנשים עם אותו שם.</p><div class="me-three">
  <label><span class="vh">יום</span><select id="mf-d" required aria-required="true" aria-describedby="mf-bn">${o(1,31,b[2],"יום")}</select></label>
  <label><span class="vh">חודש</span><select id="mf-m" required aria-required="true"><option value="">חודש</option>${HMON.map((m,i)=>`<option value="${i+1}"${i+1===b[1]?" selected":""}>${m}</option>`).join("")}</select></label>
  <label><span class="vh">שנה</span><select id="mf-y" required aria-required="true">${o(now,1920,b[0],"שנה")}</select></label></div></fieldset>
 <label>השנה שבה התחלתם לדבב<select id="mf-s">${o(now,1950,since,"לא לציין")}</select></label>
 <fieldset class="me-fs"><legend>שמות נוספים</legend><p class="muted" style="margin:0">שם במה, איות אחר או שם קודם. אפשר למצוא אתכם בחיפוש גם בשמות האלה.</p>
  <ul id="mf-ak" class="me-aka">${aka.map(a=>`<li><span>${esc(a)}</span><button type="button" class="btn" data-ak-x aria-label="הסרת ${esc(a)}">✕</button></li>`).join("")}</ul>
  <div class="me-addrow"><label class="vh" for="mf-an">שם נוסף</label><input id="mf-an" maxlength="60" placeholder="שם נוסף"><button type="button" class="btn" id="mf-aa">הוספה</button></div></fieldset>
 <fieldset class="me-fs"><legend>קישורים</legend>
  <label>אינסטגרם<input id="mf-ig" type="url" inputmode="url" dir="ltr" placeholder="https://instagram.com/..." value="${esc(lk.ig||"")}"></label>
  <label>אתר או סוכן<input id="mf-web" type="url" inputmode="url" dir="ltr" placeholder="https://..." value="${esc(lk.web||"")}"></label></fieldset>
 <button class="btn pri" type="submit">שליחה לאישור</button><p id="mf-st" role="status" class="muted"></p></form></section>`}
function meDetailsWire(name,prm){const f=$("#mf");if(!f)return;const st=$("#mf-st"),list=$("#mf-ak"),inp=$("#mf-an");
 const add=()=>{const v=inp.value.trim().replace(/\s+/g," ");if(!v)return;if(list.children.length>=5){st.textContent="אפשר עד 5 שמות נוספים.";return}if([...list.querySelectorAll("span")].some(s=>s.textContent===v)){inp.value="";return}const li=document.createElement("li");li.innerHTML=`<span></span><button type="button" class="btn" data-ak-x>✕</button>`;li.firstChild.textContent=v;li.lastChild.setAttribute("aria-label","הסרת "+v);list.appendChild(li);inp.value="";inp.focus()};
 $("#mf-aa").addEventListener("click",add);inp.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();add()}});
 list.addEventListener("click",e=>{const x=e.target.closest("[data-ak-x]");if(x){x.closest("li").remove();inp.focus()}});
 f.addEventListener("submit",async e=>{e.preventDefault();const d=+$("#mf-d").value,m=+$("#mf-m").value,y=+$("#mf-y").value;
  for(const id of["mf-d","mf-m","mf-y"])$("#"+id).removeAttribute("aria-invalid");
  if(!d||!m||!y){const bad=!d?"mf-d":!m?"mf-m":"mf-y";$("#"+bad).setAttribute("aria-invalid","true");st.textContent="צריך לבחור תאריך לידה מלא - יום, חודש ושנה.";$("#"+bad).focus();return}
  const dt=new Date(Date.UTC(y,m-1,d));if(dt.getUTCDate()!==d){$("#mf-d").setAttribute("aria-invalid","true");st.textContent="התאריך הזה לא קיים. בדקו את היום והחודש.";$("#mf-d").focus();return}
  const links={};for(const k of["ig","web"]){const v=$("#mf-"+k).value.trim();if(v&&!/^https:\/\/\S+$/.test(v)){st.textContent="קישור צריך להתחיל ב-https://";$("#mf-"+k).focus();return}if(v)links[k]=v}
  const s=+$("#mf-s").value||null,aka=[...list.querySelectorAll("span")].map(x=>x.textContent);
  const btn=f.querySelector("[type=submit]");btn.disabled=true;st.textContent="שולח...";
  try{await meCall("details",{birth:dt.toISOString().slice(0,10),since:s,aka,links});ME.st=null;st.textContent="נשלח לאישור. אחרי האישור הפרטים יופיעו בדף.";btn.disabled=false}
  catch(c){btn.disabled=false;st.textContent=c===401?"צריך להתחבר שוב.":"השליחה נכשלה. נסו שוב."}})}
/* "הקרדיטים שלי" on /me: fix a credit's kind / role, or say it isn't theirs */
function meFixHtml(name,st){const L=(people.get(name)||[]).slice().sort((a,b)=>(dy(b.p)||0)-(dy(a.p)||0)||a.p.title.localeCompare(b.p.title,"he"));if(!L.length)return"";
 const wait=new Set(st.requests.filter(r=>r.kind==="fix"&&r.state==="wait").map(r=>r.what));
 /* one row per title, its roles under it (QA 29.12: "עצלן על הזמן" showed twice - dubbing and transcription) */
 const G=[];L.forEach((x,i)=>{const g=G[G.length-1];if(g&&g.p===x.p)g.i.push(i);else G.push({p:x.p,i:[i]})});
 return `<section class="card stack" aria-labelledby="mx-h"><details class="me-fix"><summary><h2 id="mx-h">הקרדיטים שלי <span class="muted">(${G.length})</span></h2></summary><p class="muted">משהו לא נכון? "תיקון" שולח לאישור של מנהל האתר.</p><ul class="me-cr">${G.map(g=>{const t=g.p.title.split("|")[0],y=dy(g.p);return `<li class="${g.i.length>1?"multi":"one"}"><div class="me-crl"><a href="${pl(g.p.id)}">${esc(t)}</a>${y?` <span class="muted">· ${y}</span>`:""}</div>${g.i.map(i=>{const x=L[i];return `<div class="me-crr" data-fx="${i}"><span class="muted">${esc(KIND[x.k]||x.k)}${x.r?" · "+esc(x.r):""}</span>${wait.has("תיקון: "+t)||wait.has("הסרה: "+t)?'<span class="me-pill wait">ממתין</span>':`<button type="button" class="btn" data-fx-o="${i}" aria-expanded="false">תיקון<span class="vh"> - ${esc(t)}, ${esc(KIND[x.k]||x.k)}</span></button>`}</div>`}).join("")}</li>`}).join("")}</ul><p id="mx-st" role="status" class="muted"></p></details></section>`}
function meFixWire(name,prm){const ul=document.querySelector(".me-cr");if(!ul)return;const L=(people.get(name)||[]).slice().sort((a,b)=>(dy(b.p)||0)-(dy(a.p)||0)||a.p.title.localeCompare(b.p.title,"he")),st=$("#mx-st");
 ul.addEventListener("click",async e=>{const ob=e.target.closest("[data-fx-o]");
  if(ob){const i=+ob.dataset.fxO,x=L[i],li=ob.closest(".me-crr");let ed=li.querySelector(".me-fxe");if(ed){ed.remove();ob.setAttribute("aria-expanded","false");return}
   ob.setAttribute("aria-expanded","true");ed=document.createElement("div");ed.className="me-fxe stack";
   ed.innerHTML=`<div class="me-two"><label>תפקיד<select data-fk>${Object.entries(KIND).map(([k,v])=>`<option value="${k}"${k===x.k?" selected":""}>${v}</option>`).join("")}</select></label><label>דמות או פירוט<input data-fr value="${esc(x.r||"")}" maxlength="200"></label></div><label>הערה (לא חובה)<input data-fn maxlength="500"></label><div class="me-two"><button type="button" class="btn pri" data-fx-s="${i}">שליחת תיקון</button><button type="button" class="btn" data-fx-d="${i}">זה לא שלי</button></div>`;
   li.appendChild(ed);ed.querySelector("[data-fr]").focus();return}
  const sb=e.target.closest("[data-fx-s],[data-fx-d]");if(!sb)return;const del=sb.hasAttribute("data-fx-d"),i=+(sb.dataset.fxS??sb.dataset.fxD),x=L[i],ed=sb.closest(".me-fxe");
  const kind=ed.querySelector("[data-fk]").value,role=ed.querySelector("[data-fr]").value.trim(),note=ed.querySelector("[data-fn]").value.trim();
  if(!del&&kind===x.k&&role===(x.r||"")){st.textContent="לא שיניתם כלום. שנו את התפקיד או את הדמות, או בחרו \"זה לא שלי\".";ed.querySelector("[data-fr]").focus();return}
  if(del&&!confirm(`לבקש להסיר את הקרדיט ב${x.p.title.split("|")[0]}?`))return;
  sb.disabled=true;st.textContent="שולח...";
  try{await meCall("fix",{key:x.p.okey,old:[name,x.k,x.r||"",...(Number.isInteger(x.part)?[x.part]:[])],del,kind,role,note});ME.st=null;const li=sb.closest(".me-crr");ed.remove();li.querySelector("[data-fx-o]")?.replaceWith(Object.assign(document.createElement("span"),{className:"me-pill wait",textContent:"ממתין"}));st.textContent=del?"הבקשה להסרה נשלחה לאישור.":"התיקון נשלח לאישור."}
  catch(c){sb.disabled=false;st.textContent=c===401?"צריך להתחבר שוב.":"השליחה נכשלה. נסו שוב."}})}
/* "תמונות לדמויות" on a voice actor's own page (Elior 31.12, after Shirly Lilo asked how to add Lila's picture): their characters, missing pictures first;
   a picture is framed like the admin's (a group picture works - frame the one character) and sent for the admin's approval */
function meChars(name){const out=new Map();for(const x of people.get(name)||[]){if(!VOICE.includes(x.k)||!x.r||CH_BAD.test(x.r))continue;
  for(const part of String(x.r).split("/")){const nm=chName(part);if(nm.length<2||CH_GEN.has(nm)||CH_BAD.test(nm)||/^(?:עוד|ועוד|ביצוע|שירה|מקהלה)/.test(nm)||/["“”]/.test(part))continue;const k=tkey(nm);if(!k)continue;
   const img=chImg(x.p,part)||chImgKey(k,name,x.p,part),o=out.get(k);if(!o)out.set(k,{nm,p:x.p,img});else if(!o.img&&img){o.img=img;o.p=x.p}}}
 return [...out.values()].sort((a,b)=>(!!a.img-!!b.img)||(dy(b.p)||0)-(dy(a.p)||0))}
function meChHtml(name){const C=meChars(name);if(!C.length)return"";const miss=C.filter(c=>!c.img).length;
 return `<section class="card stack" aria-labelledby="mci-h"><h2 id="mci-h">תמונות לדמויות</h2><p class="muted">${miss?`ל-${miss} מהדמויות שלך אין עדיין תמונה. `:""}אפשר להציע תמונה לכל דמות - גם תמונה של כמה דמויות יחד מתאימה, מסמנים בה את הדמות. התמונה תופיע אחרי אישור.</p>
 ${C.length>8?`<label>חיפוש דמות או כותר<input type="search" id="mci-q" autocomplete="off"></label>`:""}<ul class="me-req mci">${C.map((c,i)=>`<li${i>=8?" hidden":""}><span class="mci-r">${c.img?chPic(c.img,"chi"):'<span class="chi ph" aria-hidden="true"></span>'}<span><b>${esc(c.nm)}</b><br><span class="muted">${esc(c.p.title)}${c.img?"":" · אין תמונה"}</span></span></span><button type="button" class="btn" data-mci="${i}">${c.img?"תמונה אחרת":"הוספת תמונה"}<span class="vh"> ל${esc(c.nm)}</span></button></li>`).join("")}</ul>
 ${C.length>8?`<button type="button" class="btn" id="mci-all">הצגת כל ${C.length} הדמויות</button>`:""}<p id="mci-st" role="status" class="muted"></p></section>`}
async function jpgFit(url,max){let q=.82;while(url.length>max&&q>.3){const im=await new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=url});const c=document.createElement("canvas");c.width=Math.round(im.width*(q<.5?.8:1));c.height=Math.round(im.height*(q<.5?.8:1));c.getContext("2d").drawImage(im,0,0,c.width,c.height);url=c.toDataURL("image/jpeg",q);q-=.1}return url}
function meChWire(name){const sec=$("#mci-h")?.closest("section");if(!sec)return;const C=meChars(name);
 $("#mci-all")?.addEventListener("click",e=>{sec.querySelectorAll(".mci li[hidden]").forEach(li=>li.hidden=false);e.target.remove();sec.querySelector(".mci li:nth-child(9) button")?.focus()});
 $("#mci-q")?.addEventListener("input",e=>{const q=tkey(e.target.value),L=[...sec.querySelectorAll(".mci li")];let n=0;L.forEach((li,i)=>{const c=C[i],hit=q?tkey(c.nm+" "+c.p.title).includes(q):i<8;li.hidden=!hit;if(hit)n++});const all=$("#mci-all");if(all)all.hidden=!!q;$("#mci-st").textContent=q?(n?`${n} תוצאות`:"לא נמצא"):""});
 sec.addEventListener("click",e=>{const b=e.target.closest("[data-mci]");if(!b)return;const c=C[+b.dataset.mci];if(!c)return;
  document.querySelector("#mci-d")?.remove();const d=document.createElement("dialog");d.id="mci-d";d.className="ie-d";d.setAttribute("aria-labelledby","mci-dh");
  d.innerHTML=`<form method="dialog" class="stack"><h2 id="mci-dh">תמונה ל${esc(c.nm)}</h2><p class="muted" style="margin:0">${esc(c.p.title)}</p>
   <div class="fe" hidden><canvas class="fe-c" tabindex="0" role="img" aria-label="מסגור התמונה של ${esc(c.nm)}. גוררים להזזה, צובטים או גוללים להגדלה, או מזיזים עם החצים ועם פלוס ומינוס במקלדת."></canvas><label>הגדלה<input class="fe-z" type="range" min="0" max="100" step="1"></label><div class="chips"><button class="btn" type="button" data-fe-whole>התמונה כולה במסגרת</button></div></div>
   <label class="btn" for="mci-f">בחירת תמונה</label><input type="file" id="mci-f" accept="image/*" class="vh"><p class="muted" style="margin:0">תמונה של כמה דמויות? מגדילים וגוררים עד שרק ${esc(c.nm)} במסגרת.</p>
   <p id="mci-dst" role="status" class="muted"></p><div class="me-two"><button type="submit" class="btn pri">שליחה לאישור</button><button type="button" class="btn" data-x>ביטול</button></div></form>`;
  document.body.appendChild(d);const f=d.querySelector("form"),st=d.querySelector("#mci-dst"),box=d.querySelector(".fe");
  d.addEventListener("close",()=>{d.remove();b.focus()});d.querySelector("[data-x]").addEventListener("click",()=>d.close());
  const FE=frameEd(box.querySelector(".fe-c"),box.querySelector(".fe-z"),st,{w:360});box.querySelector("[data-fe-whole]").addEventListener("click",()=>FE.whole());
  d.querySelector("#mci-f").addEventListener("change",async ev=>{const file=ev.target.files[0];if(!file)return;
   try{const bm=await createImageBitmap(file),z=Math.min(1,2000/Math.max(bm.width,bm.height)),cv=document.createElement("canvas");cv.width=Math.round(bm.width*z);cv.height=Math.round(bm.height*z);const g=cv.getContext("2d");g.fillStyle="#fff";g.fillRect(0,0,cv.width,cv.height);g.drawImage(bm,0,0,cv.width,cv.height);
    box.hidden=false;FE.set(cv);st.textContent="גוררים ומגדילים עד שהדמות במסגרת, ואז שולחים."}catch(err){st.textContent="אי אפשר לקרוא את הקובץ. נסו תמונה אחרת."}});
  f.addEventListener("submit",async ev=>{ev.preventDefault();if(!FE.img){st.textContent="בחרו תמונה.";return}const sb=f.querySelector("[type=submit]");sb.disabled=true;st.textContent="שולח...";
   try{const url=await jpgFit(FE.out(),58000);await meCall("charimg",{character:c.nm,title:c.p.title+(dy(c.p)?"|"+dy(c.p):""),image:url});ME.st=null;d.close();$("#mci-st").textContent=`התמונה של ${c.nm} נשלחה לאישור.`}
   catch(x){sb.disabled=false;st.textContent=x===401?"צריך להתחבר שוב.":"השליחה נכשלה. נסו תמונה אחרת."}});
  d.showModal();d.querySelector("label.btn").focus()})}
/* the signed-in voice actor's own menu in the top bar, on every page (Elior 31.12 option א: "שהמדבב ירגיש שהאתר שלו", like Google's account menu):
   their page (edit / public), character pictures, a message to the site, a fault report with a picture of the page */
const MN_I={me:'<path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0"/>',mic:'<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',img:'<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-8 8"/>',msg:'<path d="M4 5h16v11H8l-4 4z"/>',bug:'<path d="M12 8v13M8 8h8a2 2 0 0 1 2 2v4a6 6 0 0 1-12 0v-4a2 2 0 0 1 2-2zM9 4l1.5 2M15 4l-1.5 2M4 13h2M18 13h2"/>',out:'<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10"/>'};
const mnIc=k=>`<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${MN_I[k]}</svg>`;
async function meNav(){const hb=document.querySelector("header .hb");if(!hb)return;let b=$("#me-hb");
 if(!meSigned()){b&&b.remove();$("#me-mn")?.remove();return}
 let name="";try{name=localStorage.getItem("me-name")||""}catch(e){}
 if(!name||!ME.navChecked){ME.navChecked=1;const st=await meStatus();name=st&&st.name||"";try{name?localStorage.setItem("me-name",name):localStorage.removeItem("me-name")}catch(e){}}
 if(!name){b&&b.remove();return}
 if(!b){b=document.createElement("button");b.type="button";b.id="me-hb";b.className="hb-b me-hb";b.setAttribute("aria-expanded","false");b.setAttribute("aria-controls","me-mn");hb.prepend(b);
  b.addEventListener("click",()=>meMenu(b.dataset.n,b))}
 b.dataset.n=name;const ph=PH[name];b.setAttribute("aria-label","התפריט שלי - "+name);
 b.innerHTML=`<span class="me-ring">${ph?`<img src="${esc(ph)}" alt="">`:`<span class="me-ini">${esc(name.trim()[0]||"?")}</span>`}</span>`}
function meMenu(name,b){let m=$("#me-mn");if(m){m.remove();b.setAttribute("aria-expanded","false");return}
 const ph=PH[name],it=(k,t,s,c,href,act)=>`<li>${href?`<a class="mn-it" href="${href}"`:`<button type="button" class="mn-it" data-mn="${act}"`}><span class="mn-ti ${c}">${mnIc(k)}</span><span class="mn-tx"><b>${t}</b>${s?`<small>${s}</small>`:""}</span>${href||act!=="out"?'<span class="mn-ch" aria-hidden="true">›</span>':""}${href?"</a>":"</button>"}</li>`;
 m=document.createElement("div");m.id="me-mn";m.className="me-mn";m.setAttribute("role","region");m.setAttribute("aria-label","התפריט שלי");
 m.innerHTML=`<div class="mn-hd">${ph?`<img src="${esc(ph)}" alt="">`:""}<div><b>${esc(name)}</b><small>מחובר/ת</small></div><span class="mn-wv" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span></div>
 <ul>${it("me","הדף שלי","פרטים, קרדיטים ותמונות","or","/me")}${it("mic","הדף שלי באתר","כמו שכולם רואים","bl",nl(name))}${it("img","תמונות לדמויות","","or","/me?s=mci")}${it("msg","פניות","שאלה, בקשה או רעיון","bl","","msg")}${it("bug","דיווח על תקלה","עם צילום של המסך","or","","bug")}</ul>
 <ul class="mn-out">${it("out","יציאה","","","","out")}</ul>`;
 document.body.appendChild(m);const r=b.getBoundingClientRect();m.style.top=Math.round(r.bottom+8)+"px";b.setAttribute("aria-expanded","true");
 const close=(back)=>{m.remove();b.setAttribute("aria-expanded","false");document.removeEventListener("click",out,true);document.removeEventListener("keydown",esc1);if(back)b.focus()};
 const out=e=>{if(!m.contains(e.target)&&!b.contains(e.target))close()};const esc1=e=>{if(e.key==="Escape")close(1)};
 setTimeout(()=>{document.addEventListener("click",out,true);document.addEventListener("keydown",esc1)});
 m.addEventListener("click",async e=>{const a=e.target.closest("a.mn-it");if(a){close();return}const x=e.target.closest("[data-mn]");if(!x)return;const k=x.dataset.mn;close();
  if(k==="out"){meOut();try{localStorage.removeItem("me-name")}catch(_){}meNav();if(location.pathname.startsWith("/me"))go("/");return}
  meMsgOpen(k,name,b)});
 m.querySelector(".mn-it").focus()}
let H2C=null;const h2cLoad=()=>H2C||(H2C=new Promise((ok,no)=>{const s=document.createElement("script");s.src="https://cdn.jsdelivr.net/npm/html2canvas-pro@1.5.8/dist/html2canvas-pro.min.js";s.onload=ok;s.onerror=()=>{H2C=null;no()};document.head.appendChild(s)}));
/* the page as a picture (Safari can't take a real screenshot): drawn again from the page, the visible part only */
async function pageShot(){await h2cLoad();const c=await html2canvas(document.body,{x:scrollX,y:scrollY,width:innerWidth,height:innerHeight,windowWidth:innerWidth,scale:Math.min(1.5,devicePixelRatio||1),useCORS:true,backgroundColor:getComputedStyle(document.body).backgroundColor,logging:false,ignoreElements:el=>el.id==="me-mn"});
 const k=Math.min(1,560/c.width),o=document.createElement("canvas");o.width=Math.round(c.width*k);o.height=Math.round(c.height*k);o.getContext("2d").drawImage(c,0,0,o.width,o.height);return jpgFit(o.toDataURL("image/jpeg",.7),40000)}
async function fileShot(f){const bm=await createImageBitmap(f),k=Math.min(1,560/bm.width),c=document.createElement("canvas");c.width=Math.round(bm.width*k);c.height=Math.round(bm.height*k);c.getContext("2d").drawImage(bm,0,0,c.width,c.height);return jpgFit(c.toDataURL("image/jpeg",.75),40000)}
async function meMsgOpen(kind,name,back){const bug=kind==="bug",page=location.pathname+location.search;let shot="";
 if(bug)try{shot=await pageShot()}catch(e){shot=""}
 document.querySelector("#mm-d")?.remove();const d=document.createElement("dialog");d.id="mm-d";d.className="ie-d";d.setAttribute("aria-labelledby","mm-h");
 d.innerHTML=`<form method="dialog" class="stack"><h2 id="mm-h">${bug?"דיווח על תקלה":"פנייה לאקודאב"}</h2>
  <label>${bug?"מה קרה?":"ההודעה"}<textarea id="mm-t" rows="5" maxlength="2000" required></textarea></label>
  ${bug?`<fieldset class="me-fs"><legend>צילום</legend><div id="mm-pv">${shot?`<img src="${shot}" alt="צילום של העמוד שיישלח">`:'<p class="muted" style="margin:0">לא הצלחנו לצלם את העמוד. אפשר לצרף צילום מסך מהגלריה.</p>'}</div>
   <label class="me-chk"${shot?"":" hidden"}><input type="checkbox" id="mm-use"> לצרף את הצילום</label>
   <label class="btn" for="mm-f">צילום מסך מהגלריה במקום</label><input type="file" id="mm-f" accept="image/*" class="vh"></fieldset>`:""}
  <p class="muted" style="margin:0">נשלח רק למנהל האתר, מוצפן, יחד עם השם שלך${bug?" והעמוד שבו היית":""}. התשובה תגיע למייל של חשבון הגוגל.</p>
  <p id="mm-st" role="status" class="muted"></p><div class="me-two"><button type="submit" class="btn pri">שליחה</button><button type="button" class="btn" data-x>ביטול</button></div></form>`;
 document.body.appendChild(d);const f=d.querySelector("form"),st=d.querySelector("#mm-st");d.addEventListener("close",()=>{d.remove();back&&back.focus()});d.querySelector("[data-x]").addEventListener("click",()=>d.close());
 d.querySelector("#mm-f")?.addEventListener("change",async e=>{const fl=e.target.files[0];if(!fl)return;try{shot=await fileShot(fl);d.querySelector("#mm-pv").innerHTML=`<img src="${shot}" alt="צילום המסך שיישלח">`;const u=d.querySelector("#mm-use");u.checked=true;u.closest("label").hidden=false}catch(x){st.textContent="אי אפשר לקרוא את הקובץ."}});
 f.addEventListener("submit",async e=>{e.preventDefault();const t=d.querySelector("#mm-t").value.trim();if(!t){st.textContent="כתבו כמה מילים.";d.querySelector("#mm-t").focus();return}
  const sb=f.querySelector("[type=submit]");sb.disabled=true;st.textContent="שולח...";const use=bug&&shot&&d.querySelector("#mm-use").checked;
  try{await meCall("msg",{kind,text:t,page,ua:navigator.userAgent.slice(0,200),...(use?{image:shot}:{})});ME.st=null;st.textContent="נשלח. תודה!";setTimeout(()=>d.close(),1200)}
  catch(x){sb.disabled=false;st.textContent=x===401?"צריך להתחבר שוב.":"השליחה נכשלה. נסו שוב."}});
 d.showModal();d.querySelector("#mm-t").focus()}
async function mePage(prm){render(`<div class="stack"><h1>הדף שלי</h1><p class="muted" role="status">טוען...</p></div>`,"הדף שלי");await READY;
 if(!meSigned()){render(`<div class="stack"><h1>הדף שלי</h1><section class="card stack"><p>כאן מדבבים, במאים, מתרגמים וכל מי שיש לו דף באתר מנהלים את הדף שלהם. צריך להתחבר עם החשבון שקושר לדף.</p>${/[?&]err=1/.test(location.search)?'<p role="alert" class="me-err">ההתחברות לא הושלמה. נסו ללחוץ שוב על הכפתור.</p>':""}<div id="me-g"></div></section></div>`,"הדף שלי");meButton($("#me-g"),()=>mePage(prm));return}
 const st=await meStatus(true);if(!st){render(`<div class="stack"><h1>הדף שלי</h1><p>לא הצלחנו לטעון. נסו שוב.</p></div>`,"הדף שלי");return}
 const out=`<button type="button" class="btn" id="me-out">יציאה</button>`;
 if(!st.name){/* not linked yet (Elior 29.12, design א+ב): steps + find your page right here, for anyone with a page (voice, direction, translation...) */
  const hi=(st.google||"").split(" ")[0],pend=st.requests.find(r=>r.kind==="link"&&r.state==="wait");
  const step=(t,s)=>`<li class="ms-${s}"${s==="now"?' aria-current="step"':""}>${s==="ok"?'<span aria-hidden="true">✓ </span>':""}${t}</li>`;
  render(`<div class="stack"><h1>${hi?"שלום "+esc(hi):"הדף שלי"}</h1><section class="card stack me-new">
   <ol class="me-steps" aria-label="שלבים">${step("התחברת","ok")}${step("בחירת הדף",pend?"ok":"now")}${step("אישור מנהל האתר",pend?"now":"")}</ol>
   ${pend?`<p role="status"><b>הבקשה נשלחה</b>${pend.name?` - לחבר את הדף <a href="${nl(pend.name)}">${esc(pend.name)}</a>`:""}. אחרי אישור של מנהל האתר, הדף ייפתח כאן.</p>`
   :`<label for="me-q">איזה מהדפים באתר הוא שלך?</label><p class="muted" style="margin:0">מדבבים, במאים, מתרגמים, זמרים וכל מי שיש לו דף באתר.</p><input id="me-q" type="search" autocomplete="off" placeholder="השם שלך" aria-describedby="me-qs" value="${esc(st.google||"")}"><div id="me-res" class="me-res"></div><p id="me-qs" class="muted" role="status"></p><p class="muted" style="margin:0">אחרי שתבחרו, מנהל האתר יאשר את הבקשה והדף שלכם ייפתח כאן.</p>`}
   ${out}</section></div>`,"הדף שלי");
  $("#me-out").addEventListener("click",()=>{meOut();go("/")});
  const q=$("#me-q");if(q){const res=$("#me-res"),qs=$("#me-qs"),loose=x=>String(x||"").replace(/[\u0591-\u05C7'"״׳\-–.\s]/g,"").replace(/[אויה]/g,"");
   const draw=()=>{const k=loose(q.value);if(k.length<2){res.innerHTML="";qs.textContent="";return}
    const words=q.value.trim().split(/\s+/).map(loose).filter(Boolean);
    const L=[...people.keys()].filter(n=>!NOT_PERSON.has(n)).map(n=>{const ln=loose(n);const sc=ln===k?3:ln.startsWith(k)?2:words.every(w=>ln.includes(w))?1:0;return[n,sc]}).filter(x=>x[1]).sort((a,b)=>b[1]-a[1]||people.get(b[0]).length-people.get(a[0]).length).slice(0,6);
    res.innerHTML=L.map(([n])=>`<div class="me-hit">${av(n)}<div><a href="${nl(n)}">${esc(n)}</a><br><span class="muted">${people.get(n).length} קרדיטים</span></div><button type="button" class="btn pri" data-me="${esc(n)}">זה אני<span class="vh"> - ${esc(n)}</span></button></div>`).join("");
    qs.textContent=L.length?(L.length===1?"נמצא דף אחד":`נמצאו ${L.length} דפים`):"לא נמצא דף בשם הזה. נסו לכתוב רק שם פרטי או רק שם משפחה."};
   let t;q.addEventListener("input",()=>{clearTimeout(t);t=setTimeout(draw,200)});draw();
   res.addEventListener("click",async e=>{const b=e.target.closest("[data-me]");if(!b)return;b.disabled=true;b.textContent="שולח...";try{await meCall("link",{name:b.dataset.me});ME.st=null;mePage(prm)}catch(c){b.disabled=false;b.textContent="זה אני";qs.textContent=c===401?"צריך להתחבר שוב.":"השליחה נכשלה. נסו שוב."}})}
  return}
 const name=st.name,L=people.get(name)||[],ys=[...new Set(L.map(x=>cdy(x)||dy(x.p)).filter(Boolean))].sort((a,b)=>a-b),y0=ys[0]||new Date().getFullYear(),y1=Math.max(ys[ys.length-1]||y0,new Date().getFullYear());
 const opt=(sel)=>{let h="";for(let y=y0;y<=y1;y++)h+=`<option${y===sel?" selected":""}>${y}</option>`;return h};
 const kf=(KF[name]||[]);
 render(`<div class="stack me"><h1>הדף שלי</h1><section class="card me-hd">${av(name)}<div><b>${esc(name)}</b><div class="muted">מחובר/ת${st.google?" כ"+esc(st.google):""}</div></div>${out}</section>
 <section class="card stack" aria-labelledby="ml-h"><h2 id="ml-h">הקישור לדף שלך</h2><p class="muted">קישור קצר בלי עברית - לא נשבר באינסטגרם, בוואטסאפ ובשאר האפליקציות.</p><div class="me-link"><input id="ml-u" readonly dir="ltr" value="${esc(shortOf("n",name))}" aria-label="הקישור לדף שלך"><button type="button" class="btn pri" id="ml-c">העתקה</button></div><p id="ml-st" role="status" class="muted"></p></section>
 ${meDetailsHtml(name,st)}
 ${meFixHtml(name,st)}
 <section class="card stack" aria-labelledby="mk-h"><h2 id="mk-h">דמויות נבחרות</h2><p class="muted">${kf.length?kf.length+" מתוך 10 נבחרו":"עכשיו מוצגת בחירה אוטומטית"}. שינוי נשלח לאישור של מנהל האתר.</p><a class="btn" href="/kf?n=${encodeURIComponent(name)}&me=1">בחירת דמויות</a></section>
 <section class="card stack" aria-labelledby="mp-h"><h2 id="mp-h">תמונת פרופיל</h2><p class="muted">תמונה שלך, רצוי ריבועית. היא תופיע בדף אחרי אישור.</p><label class="btn" for="mp-f">בחירת תמונה</label><input type="file" id="mp-f" accept="image/*" class="vh"><p id="mp-st" role="status" class="muted"></p></section>
 ${meChHtml(name)}
 <section class="card stack" aria-labelledby="md-h"><h2 id="md-h">רשימת הקרדיטים שלי</h2><div class="me-two"><label>משנה<select id="md-a">${opt(y0)}</select></label><label>עד שנה<select id="md-b">${opt(y1)}</select></label></div>
 <label class="me-chk"><input type="checkbox" id="md-c"> לכלול גם קרדיטי צוות (תמלול, תרגום ועוד)</label><p id="md-n" class="muted" role="status"></p>
 <div class="me-two"><a class="btn pri" id="md-doc" href="#">מסמך להורדה</a><button type="button" class="btn" id="md-csv">קובץ CSV</button></div></section>
 <section class="card stack" aria-labelledby="mc-h"><h2 id="mc-h">קרדיט חסר</h2><form id="mc" class="stack" novalidate><div class="mc-tw"><label for="mc-t">כותר</label><input id="mc-t" required autocomplete="off" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="mc-sg"><ul id="mc-sg" class="mc-sg" role="listbox" aria-label="כותרים באתר" hidden></ul></div>
 <fieldset class="me-fs mc-new" id="mc-new" hidden><legend>הכותר לא נמצא באתר - אפשר להוסיף אותו</legend><div class="me-two"><label>שנה<select id="mc-y">${(()=>{let h="";for(let y=new Date().getFullYear()+1;y>=1950;y--)h+=`<option${y===new Date().getFullYear()?" selected":""}>${y}</option>`;return h})()}</select></label><label>סוג<select id="mc-k"><option>סדרה</option><option>סרט</option><option>תוכנית</option><option>אחר</option></select></label></div><label>ערוץ או פלטפורמה<input id="mc-ch" maxlength="120" placeholder="למשל ערוץ הילדים, נטפליקס"></label><label>אולפן דיבוב (לא חובה)<input id="mc-s" maxlength="120"></label></fieldset><label>דמות או תפקיד<input id="mc-r"></label><label>באילו עונות? (רק אם לא בכל העונות)<input id="mc-se" name="seasons" inputmode="numeric" placeholder="למשל: 2 או 1-3" autocomplete="off"></label><label>קישור למקור (לא חובה)<input id="mc-u" dir="ltr" type="url" inputmode="url" placeholder="https://"></label><label>הערה<textarea id="mc-o"></textarea></label><button class="btn pri" type="submit">שליחה לאישור</button><p id="mc-st" role="status" class="muted"></p></form></section>
 <section class="card stack" aria-labelledby="mr-h"><h2 id="mr-h">הבקשות שלי</h2>${st.requests.length?`<ul class="me-req">${st.requests.map(r=>{const t=r.kind==="link"?"קישור הדף":r.what||r.kind,ti=/^(?:קרדיט|תיקון|הסרה): (.+)$/.exec(r.what||"");const pp=ti&&P.find(x=>x.title===ti[1]);return `<li><span>${pp?`${esc(t.split(": ")[0])}: <a href="${pl(pp.id)}">${esc(ti[1])}</a>`:r.kind==="link"&&r.name?`קישור הדף: <a href="${nl(r.name)}">${esc(r.name)}</a>`:esc(t)}${r.at?`<br><span class="muted">${ltr(new Date(r.at).toLocaleDateString("he-IL"))}</span>`:""}</span><span class="me-pill ${ME_ST[r.state][1]}">${(r.kind==="msg"||r.kind==="bug")&&r.state==="ok"?"טופל":ME_ST[r.state][0]}</span></li>`}).join("")}</ul>`:'<p class="muted">עוד אין בקשות.</p>'}</section></div>`,"הדף שלי");
 $("#me-out").addEventListener("click",()=>{meOut();go("/")});
 meDetailsWire(name,prm);meFixWire(name,prm);
 $("#ml-c").addEventListener("click",async()=>{const u=$("#ml-u").value;try{await navigator.clipboard.writeText(u);$("#ml-st").textContent="הקישור הועתק."}catch(e){$("#ml-u").select();$("#ml-st").textContent="סמנו את הקישור והעתיקו אותו."}});
 const rows=()=>meRows(name,+$("#md-a").value,+$("#md-b").value,$("#md-c").checked);
 const upd=()=>{const R=rows();$("#md-n").textContent=R.length?`${R.length} קרדיטים בטווח`:"אין קרדיטים בטווח הזה";$("#md-doc").href=`/me/doc?a=${$("#md-a").value}&b=${$("#md-b").value}${$("#md-c").checked?"&c=1":""}`};
 ["#md-a","#md-b","#md-c"].forEach(q=>$(q).addEventListener("change",upd));upd();
 $("#md-csv").addEventListener("click",()=>{const R=rows(),q=v=>`"${String(v).replace(/"/g,'""')}"`;const csv="\ufeff"+[["כותר","שנה","סוג","דמות או תפקיד","אולפן דיבוב"],...R.map(r=>[r.t,r.y,r.k,r.r,r.s])].map(a=>a.map(q).join(",")).join("\r\n");const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));a.download=`קרדיטים - ${name} ${$("#md-a").value}-${$("#md-b").value}.csv`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000)});
 $("#mp-f").addEventListener("change",async e=>{const f=e.target.files[0],st2=$("#mp-st");if(!f)return;st2.textContent="מכין...";try{const img=await createImageBitmap(f);const sz=Math.min(img.width,img.height),c=document.createElement("canvas");let side=480,q=.85,url="";for(let i=0;i<6;i++){c.width=c.height=side;c.getContext("2d").drawImage(img,(img.width-sz)/2,(img.height-sz)/2,sz,sz,0,0,side,side);url=c.toDataURL("image/jpeg",q);if(url.length<58000)break;q-=.1;side=Math.round(side*.85)}
  st2.textContent="שולח...";await meCall("photo",{image:url});st2.textContent="התמונה נשלחה לאישור.";ME.st=null}catch(c){st2.textContent=c===401?"צריך להתחבר שוב.":"השליחה נכשלה. נסו תמונה אחרת."}e.target.value=""});
 meChWire(name);if(prm&&prm.get("s")==="mci")setTimeout(()=>{const h=$("#mci-h");if(h){h.scrollIntoView({block:"start"});h.setAttribute("tabindex","-1");h.focus({preventScroll:true})}},60);meNav();
 /* title suggestions while typing, and the new-title fields when nothing matches (QA 29.12) */
 {const inp=$("#mc-t"),sg=$("#mc-sg"),nw=$("#mc-new"),loose=x=>String(x||"").replace(/[\u0591-\u05C7'"״׳\-–:,.!?\s]/g,"").replace(/[אויה]/g,"");let tm;
  const known=v=>P.some(p=>p.cr.length&&p.title===v.trim());
  const upd=()=>{const v=inp.value.trim(),k=loose(v);nw.hidden=true;if(k.length<2){sg.hidden=true;inp.setAttribute("aria-expanded","false");return}
   const L=P.filter(p=>p.cr.length&&loose(p.title).includes(k)).sort((a,b)=>(loose(a.title).startsWith(k)?0:1)-(loose(b.title).startsWith(k)?0:1)||(dy(b)||0)-(dy(a)||0)).slice(0,6);
   sg.innerHTML=L.map((p,i)=>`<li role="option" id="mc-o${i}" data-t="${esc(p.title)}" tabindex="-1">${esc(p.title)} <span class="muted">· ${[dy(p),p.kind!=="אחר"?p.kind:""].filter(Boolean).join(" · ")}</span></li>`).join("");sg.hidden=!L.length||known(v);nw.hidden=known(v)||L.length>0||k.length<3;inp.setAttribute("aria-expanded",String(!sg.hidden))};
  inp.addEventListener("input",()=>{clearTimeout(tm);tm=setTimeout(upd,150)});
  sg.addEventListener("click",e=>{const o=e.target.closest("[data-t]");if(!o)return;inp.value=o.dataset.t;sg.hidden=true;inp.setAttribute("aria-expanded","false");nw.hidden=true;$("#mc-r").focus()});
  inp.addEventListener("keydown",e=>{if(e.key==="Escape"){sg.hidden=true;inp.setAttribute("aria-expanded","false")}if(e.key==="ArrowDown"&&!sg.hidden){e.preventDefault();sg.querySelector("li")?.focus()}});
  sg.addEventListener("keydown",e=>{const o=e.target.closest("li");if(!o)return;if(e.key==="Enter"||e.key===" "){e.preventDefault();o.click()}if(e.key==="ArrowDown"){e.preventDefault();(o.nextElementSibling||o).focus()}if(e.key==="ArrowUp"){e.preventDefault();(o.previousElementSibling||inp).focus()}})}
 $("#mc").addEventListener("submit",async e=>{e.preventDefault();const st2=$("#mc-st"),t=$("#mc-t").value.trim();if(!t){st2.textContent="צריך כותר.";$("#mc-t").focus();return}st2.textContent="שולח...";const isNew=!$("#mc-new").hidden;try{await meCall("credit",{title:t,role:$("#mc-r").value.trim(),seasons:($("#mc-se")||{value:""}).value.trim().slice(0,40),url:$("#mc-u").value.trim(),note:$("#mc-o").value.trim(),...(isNew?{newTitle:true,newY:+$("#mc-y").value,newKind:$("#mc-k").value,newCh:$("#mc-ch").value.trim(),newStudio:$("#mc-s").value.trim()}:{})});e.target.reset();$("#mc-new").hidden=true;st2.textContent="נשלח לאישור. תודה!";ME.st=null}catch(c){st2.textContent=c===401?"צריך להתחבר שוב.":"השליחה נכשלה. נסו שוב."}})}
/* the rows of a performance record: dub credits (and crew if asked) in the years chosen, newest first */
function meRows(name,a,b,crew){const L=(people.get(name)||[]).filter(x=>crew||VOICE.includes(x.k));const R=[];const seen=new Set();
 for(const x of L){const y=cdy(x)||dy(x.p)||0;if(y&&(y<a||y>b))continue;if(!y&&a)continue;const id=x.p.okey+"|"+x.k+"|"+(x.r||"");if(seen.has(id))continue;seen.add(id);
  const st=Array.isArray(x.p.studio)?x.p.studio.join(", "):(x.p.studio||"");R.push({t:x.p.title,y:y||"",k:x.p.kind==="אחר"?"":(x.p.kind||""),r:x.r||(x.k==="guest"?"תפקיד אורח":VOICE.includes(x.k)?"תפקיד לא צוין":({director:"בימוי דיבוב",producer:"הפקת דיבוב",music:"מוזיקה ושירה"}[x.k]||"תפקיד נוסף")),s:st||"-"})}
 return R.sort((p,q)=>(q.y||0)-(p.y||0)||p.t.localeCompare(q.t,"he"))}
async function meDoc(prm){await READY;const st=await meStatus();if(!st||!st.name){go("/me");return}const name=st.name,a=+prm.get("a")||0,b=+prm.get("b")||9999,crew=prm.get("c")==="1",R=meRows(name,a,b,crew);
 const d=new Date(),today=`${d.getDate()}.${d.getMonth()+1}.${d.getFullYear()}`,url=location.origin+decodeURIComponent(nl(name));
 render(`<div class="me-docw"><div class="me-noprint"><button type="button" class="btn pri" id="md-print">שמירה כ-PDF או הדפסה</button><a class="btn" href="/me">חזרה</a><p class="muted">באייפון: שיתוף ← הדפסה ← שמירה לקבצים.</p></div>
 <article class="me-doc" aria-labelledby="mdoc-h"><div class="me-bar"></div><h1 id="mdoc-h">קרדיטים${crew?"":" בדיבוב"} - ${esc(name)}</h1><p class="me-sub">טווח: ${ltr(a+"-"+(b===9999?d.getFullYear():b))} · הופק ב-${ltr(today)} · ${crew?"כל הקרדיטים":"קרדיטי דיבוב בלבד"} · ${R.length} שורות</p>
 ${R.length?`<table><thead><tr><th scope="col">כותר</th><th scope="col">שנה</th><th scope="col">סוג</th><th scope="col">דמות או תפקיד</th><th scope="col">אולפן דיבוב</th></tr></thead><tbody>${R.map(r=>`<tr><td>${esc(r.t)}</td><td>${r.y}</td><td>${esc(r.k)}</td><td>${esc(r.r)}</td><td>${esc(r.s)}</td></tr>`).join("")}</tbody></table>`:'<p>אין קרדיטים בטווח שנבחר.</p>'}
 <footer class="me-foot"><span>הופק מארכיון הדיבוב אקודאב - echodub.org</span><span dir="ltr">${esc(url)}</span></footer></article></div>`,`קרדיטים - ${name}`);
 $("#md-print").addEventListener("click",()=>window.print())}

/* a report's title as people type it: "אוואטר: כשף האוויר האחרון (נטפליקס)", "הדרקון הראשון שלי (2025)" → the site's entry
   (letters א/ו/י/ה and punctuation ignored; a year or a platform in brackets picks between entries of one name, else the newest) */
function rpGuess(t){const loose=x=>String(x||"").replace(/\([^)]*\)/g,"").replace(/[\u0591-\u05C7'"״׳\-–:,.!?\s]/g,"").replace(/[אויה]/g,"");const hint=(String(t).match(/\(([^)]*)\)/)||[])[1]||"",hy=+(hint.match(/(19|20)\d\d/)||[])[0]||0,k=loose(t);if(!k)return null;
 let L=P.filter(x=>x.cr.length&&loose(x.title)===k);if(!L.length){const k1=loose(String(t).split(":")[0]);L=P.filter(x=>x.cr.length&&k1.length>2&&loose(x.title.split(":")[0])===k1)}if(!L.length)return null;
 const sc=x=>(hy&&(x.y1===hy||x.dubY===hy)?4:0)+(hint&&!hy&&String(x.platform||"").includes(hint.trim())?3:0);return L.sort((a,b)=>sc(b)-sc(a)||(b.y1||0)-(a.y1||0))[0]}
function admin(prm){
 let pw="";try{pw=localStorage.getItem("ed-admin")||""}catch(e){}
 const call=async(body)=>{const r=await fetch("/api/admin",{method:"POST",headers:{"Content-Type":"application/json","x-admin-password":encodeURIComponent(pw)},body:JSON.stringify(body)});if(!r.ok)throw r.status;return r.json()};
 const login=()=>{render(`<div class="stack"><h1>ניהול האתר</h1><form id="adm-login" class="card stack" novalidate>
  <label for="adm-pw">סיסמה</label><div style="display:flex;gap:8px"><input id="adm-pw" type="password" autocomplete="current-password" autocapitalize="off" autocorrect="off" spellcheck="false" required style="flex:1"><button type="button" class="btn" id="adm-show" aria-pressed="false" aria-controls="adm-pw">הצגה</button></div>
  <button class="btn pri" type="submit">כניסה</button><p id="adm-ls" role="status" class="muted"></p></form></div>`,"ניהול");
  $("#adm-show").addEventListener("click",e=>{const i=$("#adm-pw"),on=i.type==="password";i.type=on?"text":"password";e.currentTarget.textContent=on?"הסתרה":"הצגה";e.currentTarget.setAttribute("aria-pressed",String(on))});
  $("#adm-login").addEventListener("submit",async e=>{e.preventDefault();const st=$("#adm-ls");pw=$("#adm-pw").value;st.textContent="בודק...";
   try{await call({action:"check"});try{localStorage.setItem("ed-admin",pw)}catch(e){}panel()}
   catch(c){st.textContent=c===401?"הסיסמה שגויה.":c===503?"עוד לא הוגדרה סיסמה לאתר ב-Vercel.":typeof c==="number"?"השרת החזיר שגיאה "+c+". נסו שוב בעוד רגע.":"לא הצלחנו להגיע לשרת ("+(c&&c.message||c)+"). רעננו את הדף ונסו שוב."}})};
 const panel=async()=>{if(!P||!people.size){render('<div class="stack"><h1>ניהול האתר</h1><p class="muted" role="status">טוען את רשימת המדבבים...</p></div>',"ניהול");await READY}const names=[...people.keys()].sort((a,b)=>a.localeCompare(b,"he"));const have=Object.keys(PH).sort((a,b)=>a.localeCompare(b,"he"));
  render(`<div class="stack"><h1>ניהול האתר</h1>
  <section class="card stack" aria-labelledby="vw-h"><h2 id="vw-h">צפיות באתר</h2>
   <div role="group" aria-label="איזה אתר" class="chips" id="vw-site"><button type="button" class="chip" data-s="echodub" aria-pressed="true">אקודאב</button><button type="button" class="chip" data-s="assaf" aria-pressed="false">אסף דגני</button></div>
   <div id="vw" class="stack"></div><p id="vw-st" role="status" class="muted" style="margin:0"></p></section>
  <section class="card stack" aria-labelledby="rp-h"><h2 id="rp-h">דיווחים מהאתר <span id="rp-n" class="muted" style="font-size:.95rem;font-weight:400"></span></h2>
   <p class="muted" style="margin:0">קרדיטים שגולשים שלחו. אפשר לתקן כל שדה לפני ההוספה. "הוספה" מוסיפה את הקרדיט לכותר וסוגרת את הדיווח, ו"דחייה" רק סוגרת.</p>
   <div id="rp-list" class="stack"><p class="muted">טוען...</p></div><p id="rp-st" role="status" class="muted"></p>
   <details><summary class="btn" style="display:inline-flex">דיווח חדש</summary>
    <form id="rp-new" class="stack" style="margin-top:10px" novalidate>
     <label>כותר<input id="rpn-t" list="rp-titles" required autocomplete="off"></label>
     <label>שם<input id="rpn-n" list="rp-names" required autocomplete="off"></label>
     <label>תפקיד או דמות<input id="rpn-r" autocomplete="off"></label>
     <label>קישור למקור (לא חובה)<input id="rpn-u" type="url" dir="ltr" autocomplete="off"></label>
     <label>הערה (לא חובה)<input id="rpn-o" autocomplete="off"></label>
     <div class="chips"><button class="btn pri" type="submit">שמירת הדיווח</button></div>
    </form></details>
   <datalist id="rp-titles"></datalist><datalist id="rp-names"></datalist></section>
  <section class="card stack" aria-labelledby="q-h"><h2 id="q-h">דוח איכות <span id="q-n" class="muted"></span></h2>
  <p class="muted" style="margin:0">בדיקה שבועית שמחפשת דברים שנראים שגויים. כלום לא משתנה עד שתאשרו. "בסדר" מסתיר פריט מהדוחות הבאים.</p>
  <div role="group" aria-label="סוג" class="chips" id="q-tabs"></div><div id="q-list" class="stack"></div><p id="q-st" role="status" class="muted"></p></section>
  <section class="card stack"><h2>הוספת תמונה</h2>
  <form id="up" class="stack" novalidate>
   <label>שם<input id="up-name" list="up-names" autocomplete="off" required placeholder="מספיק להתחיל להקליד" aria-describedby="up-hint"></label><div id="up-sug" class="chips" aria-label="שמות מתאימים"></div><p id="up-hint" class="sr">אחרי שתי אותיות יופיעו שמות מתאימים לבחירה.</p><datalist id="up-names">${names.map(n=>`<option value="${esc(n)}">`).join("")}</datalist>
   <label>תמונה<input id="up-file" type="file" accept="image/*" required></label>
   <div id="crop" class="stack" hidden>
    <canvas id="crop-c" class="crop" tabindex="0" role="img" aria-label="מסגור התמונה. גוררים להזזה, צובטים להגדלה, או מזיזים עם החצים במקלדת."></canvas>
    <label>הגדלה<input id="crop-z" type="range" min="0" max="100" step="1"></label>
    <div class="chips"><button class="btn" type="button" id="crop-auto">סידור אוטומטי</button><button class="btn" type="button" id="crop-reset">הכי גדול</button></div>
    <p id="crop-s" role="status" class="muted"></p>
   </div>
   <button class="btn pri" type="submit">העלאה לאתר</button><p id="ups" role="status" class="muted"></p></form></section>
  <section class="card stack" aria-labelledby="bu-h"><h2 id="bu-h">הוספת כמה תמונות בבת אחת</h2>
   <p class="muted" style="margin:0">בוחרים כמה תמונות מהגלריה. כל תמונה ממוסגרת אוטומטית על הפנים, ונשאר רק לכתוב לכל אחת שם.</p>
   <label>תמונות<input id="bu-files" type="file" accept="image/*" multiple></label>
   <div id="bu-list" class="bu-grid"></div>
   <button class="btn pri" type="button" id="bu-go" hidden>העלאת כל התמונות</button><p id="bu-st" role="status" class="muted"></p></section>
  <section class="card stack"><h2>עריכת פרטי כותר</h2>
  <label>כותר<input id="ed-q" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="התחילו להקליד שם" aria-controls="ed-sug"></label><div id="ed-sug" class="rows" role="list" aria-label="כותרים מתאימים"></div>
  <form id="ed" class="stack" hidden novalidate>
   <p id="ed-t" class="muted"></p>
   <label>גוף שידור (אפשר כמה, עם פסיק ביניהם)<input id="ed-pl"></label>
   <div class="chips" style="gap:12px"><label style="flex:1">שנה<input id="ed-y1" inputmode="numeric" maxlength="4"></label><label style="flex:1">עד שנה (לסדרה)<input id="ed-y2" inputmode="numeric" maxlength="4"></label></div><label>שנת דיבוב (יציאת הגרסה העברית, ממקור בלבד)<input id="ed-dy" inputmode="numeric" maxlength="4"></label>
   <label class="chk"><input type="checkbox" id="ed-on"> עדיין נמשכת (בלי שנת סיום)</label>
   <label>סוג<select id="ed-k"><option>סרט</option><option>סדרה</option><option>תוכנית</option><option>אחר</option></select></label>
   <label>טריילר (קישור יוטיוב, מערוץ רשמי)<input id="ed-tr" inputmode="url" dir="ltr" placeholder="https://youtu.be/..."></label>
   <label>אולפן<input id="ed-st" aria-describedby="ed-sth"></label><p id="ed-sth" class="muted" style="margin:-4px 0 0"></p>
   <label>הפצה (רק כשידוע בוודאות)<input id="ed-di" autocomplete="off"></label><label>הפצה - שם באנגלית<input id="ed-de" autocomplete="off" dir="ltr" lang="en"></label>
   <fieldset class="stack" style="border:1px solid var(--ln2);border-radius:12px;padding:12px"><legend>כרזה</legend>
    <div class="rowl"><img id="ed-pimg" alt="הכרזה הנוכחית" width="90" style="border-radius:8px;display:none"><p id="ed-pnone" class="muted" style="margin:0">אין כרזה.</p></div>
    <label>העלאת כרזה חדשה (תמונה לאורך)<input id="ed-pfile" type="file" accept="image/*"></label>
    <div class="chips"><button class="btn" type="button" id="ed-pdel" hidden>הסרת הכרזה שהועלתה</button></div>
    <p id="ed-pst" role="status" class="muted"></p></fieldset>
   <div class="chips"><button class="btn pri" type="submit">שמירה</button><button class="btn" type="button" id="ed-undo">החזרה למה שבמקורות</button></div>
   <p id="eds" role="status" class="muted"></p></form>
  <section id="ec" class="stack" hidden aria-labelledby="ec-h"><h3 id="ec-h" style="margin:8px 0 0">קרדיטים בכותר</h3>
   <p class="muted" style="margin:0">הוספה והסרה נשמרות מיד, בלי כפתור שמירה.</p>
   <fieldset class="stack" style="border:1px solid var(--ln2);border-radius:12px;padding:12px"><legend>הוספת קרדיט</legend>
    <label>שם<input id="ec-n" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="התחילו להקליד שם"></label><div id="ec-ns" class="chips" aria-label="שמות מתאימים"></div>
    <label>תפקיד<select id="ec-k"><option value="cast">דיבוב</option><option value="guest">דיבוב אורח</option><option value="director">בימוי דיבוב</option><option value="producer">הפקת דיבוב</option><option value="music">מוזיקה ושירה</option><option value="other">תפקיד נוסף (תרגום, מיקס...)</option></select></label>
    <label id="ec-rl">דמות<input id="ec-r" placeholder="למשל: גוקו"></label>
    <label id="ec-pl" hidden>גרסה<select id="ec-p"></select></label>
    <button class="btn pri" type="button" id="ec-add">הוספה</button><p id="ec-st" role="status" class="muted"></p></fieldset>
   <div id="ec-list" class="rows"></div></section></section>
  <section class="card stack" aria-labelledby="ci-h"><h2 id="ci-h">תמונה לדמות</h2>
  <p class="muted">לדמויות שאין להן תמונה אוטומטית (אנימה מגיעה לבד מ-AniList). התמונה תופיע בכל הכותרים שבהם הדמות מופיעה בשם הזה.</p>
  <label>דמות<input id="ci-n" list="ci-l" autocomplete="off" placeholder="התחילו להקליד שם דמות"></label><datalist id="ci-l"></datalist>
  <div id="ci-cur" class="lg-cur" aria-live="polite"></div>
  <label>תמונה<input id="ci-f" type="file" accept="image/*"></label>
  <div class="chips"><button class="btn pri" type="button" id="ci-go">העלאה</button><button class="btn" type="button" id="ci-del" hidden>הסרת התמונה</button></div><p id="ci-st" role="status" class="muted"></p></section>
  <section class="card stack" aria-labelledby="lg-h"><h2 id="lg-h">לוגו לאולפן</h2>
  <p class="muted">עדיף PNG עם רקע שקוף. הלוגו מוצג על רקע לבן, גדול בדף האולפן וקטן ליד שם האולפן בדף הכותר.</p>
  <label>אולפן<input id="lg-s" list="lg-sl" autocomplete="off" placeholder="התחילו להקליד שם אולפן"></label><datalist id="lg-sl"></datalist>
  <div id="lg-cur" class="lg-cur" aria-live="polite"></div>
  <label>קובץ לוגו<input id="lg-f" type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml"></label>
  <div class="chips"><button class="btn pri" type="button" id="lg-go">העלאת לוגו</button><button class="btn" type="button" id="lg-del" hidden>הסרת הלוגו</button></div><p id="lg-st" role="status" class="muted"></p></section>
  <section class="card stack" aria-labelledby="mg-h"><h2 id="mg-h">איחוד אנשים</h2>
  <p class="muted">שני שמות של אותו אדם, למשל אחרי שינוי שם משפחה. כל הקרדיטים יופיעו בדף אחד.</p>
  <label>שם ראשון<input id="mg-a" autocomplete="off"></label><div id="mg-as" class="chips" aria-label="שמות מתאימים"></div>
  <label>שם שני<input id="mg-b" autocomplete="off"></label><div id="mg-bs" class="chips" aria-label="שמות מתאימים"></div>
  <fieldset id="mg-pick" class="stack" hidden style="border:1px solid var(--ln2);border-radius:12px;padding:12px"><legend>איזה שם יוצג באתר?</legend><div id="mg-opts" class="stack"></div></fieldset>
  <div class="chips"><button class="btn pri" type="button" id="mg-go">איחוד</button></div><p id="mg-st" role="status" class="muted"></p>
  <div id="mg-list"></div></section>
  <section class="card stack" aria-labelledby="tm-h"><h2 id="tm-h">איחוד כותרים</h2>
  <p class="muted">אותו כותר שמופיע פעמיים. כל הקרדיטים יעברו לכותר שתבחרו, והכתובת של השני תוביל אליו.</p>
  <label>כותר ראשון<input id="tm-a" list="tm-titles" autocomplete="off"></label>
  <label>כותר שני<input id="tm-b" list="tm-titles" autocomplete="off"></label><datalist id="tm-titles"></datalist>
  <fieldset class="stack" style="border:1px solid var(--ln2);border-radius:12px;padding:12px"><legend>איזה כותר יישאר?</legend>
  <label class="chk"><input type="radio" name="tm-keep" value="a" checked> הראשון</label><label class="chk"><input type="radio" name="tm-keep" value="b"> השני</label></fieldset>
  <div class="chips"><button class="btn pri" type="button" id="tm-go">איחוד</button></div><p id="tm-st" role="status" class="muted"></p>
  <div id="tm-list"></div></section>
  <section class="card stack" aria-labelledby="td-h"><h2 id="td-h">כותרים שנמחקו</h2><p class="muted">כותרים שהוסרו מהאתר מהכפתור "מחיקת הכותר מהאתר" בדף הכותר. "החזרה" מחזירה אותם עם כל הקרדיטים.</p><div id="td-list"></div><p id="td-st" role="status" class="muted"></p></section>
  <section class="card stack" aria-labelledby="kfa-h"><h2 id="kfa-h">דמויות בולטות</h2>
  <p class="muted">בחירת הדמויות שמופיעות בראש הדף של מדבב, או קישור פרטי שהמדבב יכול לבחור בו בעצמו.</p>
  <label>שם<input id="kfa-n" list="rp-names" autocomplete="off"></label>
  <div class="kfp-act"><button type="button" class="btn pri" id="kfa-go">בחירה</button><button type="button" class="btn" id="kfa-link">קישור פרטי למדבב</button></div><p id="kfa-st" role="status" class="muted"></p></section>
  <section class="card stack" aria-labelledby="ak-h"><h2 id="ak-h">כינויים</h2>
  <p class="muted">שם נוסף שאדם מוכר בו. הכינוי מופיע מתחת לשם בדף שלו, ואפשר לחפש לפיו.</p>
  <label>שם<input id="ak-n" list="rp-names" autocomplete="off"></label>
  <label>כינוי<input id="ak-v" autocomplete="off"></label>
  <div class="chips"><button class="btn pri" type="button" id="ak-go">הוספת כינוי</button></div><p id="ak-st" role="status" class="muted"></p>
  <div id="ak-list"></div></section>
  <section class="card stack" aria-labelledby="sg-h"><h2 id="sg-h">הצעות אולפן</h2>
  <p class="muted" style="margin:0">כותר אחד בכל פעם, עם מה שהבמאי ביים סביב אותה שנה ובאיזה אולפן. מה שתאשרו יופיע באתר.</p>
  <div role="group" aria-label="איזה הצעות להציג" class="chips"><button type="button" class="chip" id="sg-t1" aria-pressed="true">לאישור</button><button type="button" class="chip" id="sg-t2" aria-pressed="false">אושרו</button></div>
  <div id="sg" aria-live="polite"></div><p id="sg-st" role="status" class="muted"></p></section>
  <section class="card stack" aria-labelledby="pc-h"><h2 id="pc-h">פוסטרים לאישור</h2>
   <p class="muted" style="margin:0">כותרים בלי פוסטר, עם הכותר הכי קרוב שנמצא ב-TMDB. "מתאים" שם את הפוסטר באתר, "לא מתאים" לא יציע אותו שוב.</p>
   <div id="pc" aria-live="polite"><p class="muted">טוען...</p></div><p id="pc-st" role="status" class="muted"></p></section>
  <section class="card stack" aria-labelledby="bl-h"><h2 id="bl-h">הוספה מרשימה</h2>
   <p class="muted" style="margin:0">שורה לכל קרדיט, בפורמט: כותר | שם מקורי | שנה | ערוץ | אולפן | שם | תפקיד או דמות | קישור. שדה ריק משאירים ריק בין הקווים.</p>
   <label>הרשימה<textarea id="bl-in" rows="6" dir="rtl" style="width:100%;font:inherit;padding:10px;border-radius:12px;border:1px solid var(--ln2);background:var(--bg);color:var(--tx)"></textarea></label>
   <div class="chips"><button class="btn" type="button" id="bl-chk">בדיקה</button></div>
   <div id="bl-res" class="stack"></div>
   <div class="chips"><button class="btn pri" type="button" id="bl-go" hidden>הוספת המסומנים</button></div><p id="bl-st" role="status" class="muted"></p></section>

  <section class="card stack"><h2>תמונות באתר (${have.length})</h2>
  ${have.length?`<div class="rows">${have.map(n=>`<div class="row"><div class="rowl">${av(n)}<div class="l"><a class="t" href="${nl(n)}">${esc(n)}</a></div></div><button class="btn icon-del" data-del="${esc(n)}" aria-label="הסרת התמונה של ${esc(n)}" title="הסרה"><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/></svg></button></div>`).join("")}</div>`:'<p class="muted">עוד אין תמונות.</p>'}
  <p id="dls" role="status" class="muted"></p></section>
  <p class="muted">תמונה חדשה מופיעה באתר תוך דקה-שתיים.</p>
  <button class="btn" id="out">יציאה</button></div>`,"ניהול");
  viewsCard(pw);
  const cr={img:null,cx:0,cy:0,side:0};const cv=$("#crop-c"),cz=$("#crop-z");
  const fullSide=()=>Math.max(cr.img.width,cr.img.height),maxSide=()=>Math.min(cr.img.width,cr.img.height),minSide=()=>Math.max(40,Math.min(cr.img.width,cr.img.height)/10);
  const clamp=()=>{cr.side=Math.min(maxSide(),Math.max(minSide(),cr.side)); // the circle stays inside the photo, so no empty cornersconst fit=(v,len)=>cr.side<=len?Math.min(len-cr.side/2,Math.max(cr.side/2,v)):len/2;cr.cx=fit(cr.cx,cr.img.width);cr.cy=fit(cr.cy,cr.img.height);
   cz.value=Math.round(100*Math.log(maxSide()/cr.side)/Math.log(maxSide()/minSide()))};
  const draw=()=>{if(!cr.img)return;const S=cv.width,g=cv.getContext("2d");g.fillStyle="#0B0B0D";g.fillRect(0,0,S,S);
   const k=S/cr.side;g.drawImage(cr.img,(-cr.cx+cr.side/2)*k,(-cr.cy+cr.side/2)*k,cr.img.width*k,cr.img.height*k);
   g.save();g.fillStyle="rgba(0,0,0,.6)";g.beginPath();g.rect(0,0,S,S);g.arc(S/2,S/2,S/2-2,0,Math.PI*2,true);g.fill("evenodd");
   g.strokeStyle="#FF8A3D";g.lineWidth=3;g.beginPath();g.arc(S/2,S/2,S/2-2,0,Math.PI*2);g.stroke();g.restore()};
  const whole=()=>{cr.cx=cr.img.width/2;cr.cy=cr.img.height/2;cr.side=Math.min(cr.img.width,cr.img.height);clamp();draw()};
  let FD=null;
  const auto=async()=>{const st=$("#crop-s");st.textContent="מחפש פנים בתמונה...";
   try{if(!FD){const v=await import("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs");
     const fs=await v.FilesetResolver.forVisionTasks("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm");
     FD=await v.FaceDetector.createFromOptions(fs,{baseOptions:{modelAssetPath:"https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite"},runningMode:"IMAGE",minDetectionConfidence:.4})}
    const c=document.createElement("canvas");const k=Math.min(1,1024/fullSide());c.width=Math.round(cr.img.width*k);c.height=Math.round(cr.img.height*k);c.getContext("2d").drawImage(cr.img,0,0,c.width,c.height);
    const ds=(FD.detect(c).detections||[]).map(d=>d.boundingBox).sort((a,b)=>b.width*b.height-a.width*a.height);
    if(!ds.length){whole();st.textContent="לא נמצאו פנים. אפשר לסדר ביד: לגרור ולהגדיל.";return}
    const b=ds[0];cr.cx=(b.originX+b.width/2)/k;cr.cy=(b.originY+b.height*.42)/k;cr.side=Math.max(b.width,b.height)/k*2.1;clamp();draw();
    st.textContent="העיגול הוצב על הפנים. אפשר לתקן: לגרור ולהגדיל."}
   catch(err){whole();st.textContent="הסידור האוטומטי לא נטען בדפדפן הזה. אפשר לסדר ביד: לגרור ולהגדיל."}};
  const pts=new Map();let pinch=0;
  cv.addEventListener("pointerdown",e=>{cv.setPointerCapture(e.pointerId);pts.set(e.pointerId,[e.clientX,e.clientY]);if(pts.size===2){const [a,b]=[...pts.values()];pinch=Math.hypot(a[0]-b[0],a[1]-b[1])}});
  cv.addEventListener("pointermove",e=>{if(!pts.has(e.pointerId)||!cr.img)return;const [px,py]=pts.get(e.pointerId);const css=cv.getBoundingClientRect().width;
   if(pts.size===1){cr.cx-=(e.clientX-px)*cr.side/css;cr.cy-=(e.clientY-py)*cr.side/css}
   pts.set(e.pointerId,[e.clientX,e.clientY]);
   if(pts.size===2){const [a,b]=[...pts.values()];const d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pinch)cr.side*=pinch/d;pinch=d}
   clamp();draw()});
  const up=e=>{pts.delete(e.pointerId);pinch=0};cv.addEventListener("pointerup",up);cv.addEventListener("pointercancel",up);
  cv.addEventListener("wheel",e=>{if(!cr.img)return;e.preventDefault();cr.side*=e.deltaY>0?1.08:1/1.08;clamp();draw()},{passive:false});
  cv.addEventListener("keydown",e=>{if(!cr.img)return;const m=cr.side*.05,K={ArrowLeft:[-m,0],ArrowRight:[m,0],ArrowUp:[0,-m],ArrowDown:[0,m]}[e.key];if(K){e.preventDefault();cr.cx+=K[0];cr.cy+=K[1];clamp();draw()}});
  cz.addEventListener("input",()=>{if(!cr.img)return;cr.side=maxSide()*Math.pow(minSide()/maxSide(),cz.value/100);clamp();draw()});
  $("#crop-auto").addEventListener("click",auto);$("#crop-reset").addEventListener("click",()=>{whole();$("#crop-s").textContent=""});
  const output=()=>{const c=document.createElement("canvas");c.width=c.height=600;const g=c.getContext("2d");g.fillStyle="#16171B";g.fillRect(0,0,600,600);const k=600/cr.side;
   g.drawImage(cr.img,(-cr.cx+cr.side/2)*k,(-cr.cy+cr.side/2)*k,cr.img.width*k,cr.img.height*k);return c.toDataURL("image/jpeg",.88)};
  $("#up-file").addEventListener("change",async e=>{const st=$("#ups"),f=e.target.files[0];cr.img=null;$("#crop").hidden=true;if(!f)return;
   try{const bm=await createImageBitmap(f);const k=Math.min(1,2000/Math.max(bm.width,bm.height));const c=document.createElement("canvas");c.width=Math.round(bm.width*k);c.height=Math.round(bm.height*k);c.getContext("2d").drawImage(bm,0,0,c.width,c.height);
    cr.img=c;$("#crop").hidden=false;const css=Math.min(320,cv.parentElement.clientWidth||320);cv.width=cv.height=Math.round(css*(window.devicePixelRatio||1));cv.style.width=cv.style.height=css+"px";
    whole();st.textContent="";auto()}
   catch(err){st.textContent="לא הצלחנו לקרוא את התמונה. נסו קובץ JPG או PNG."}});
  $("#up").addEventListener("submit",async e=>{e.preventDefault();const form=e.currentTarget,st=$("#ups"),n=$("#up-name").value.trim();
   if(!n){st.textContent="צריך לכתוב שם.";$("#up-name").focus();return}
   if(!people.has(n)&&form.dataset.newName!==n){form.dataset.newName=n;st.textContent=`"${n}" עוד לא מופיע באתר. אם זה מדבב חדש, לחצו שוב על "העלאה לאתר" והתמונה תישמר בשם הזה ותופיע כשיתווספו לו קרדיטים.`;return}
   if(!cr.img){st.textContent="צריך לבחור תמונה.";return}
   st.textContent="מעלה...";const data=output();
   try{await call({action:"upload",name:n,image:data});PH[n]=data;await panel();$("#ups").textContent="התמונה של "+n+" נשמרה. אצלך היא תופיע באתר אחרי רענון הדף, ואצל הגולשים תוך כ-10 דקות.";$("#ups").scrollIntoView({block:"center"})}
   catch(c){if(c===401){login();return}st.textContent=c===503?"חסר מפתח GitHub ב-Vercel.":"ההעלאה נכשלה. נסו שוב."}});
  document.querySelectorAll("[data-del]").forEach(bt=>bt.addEventListener("click",async()=>{const n=bt.dataset.del,st=$("#dls");
   if(!confirm("להסיר את התמונה של "+n+"?"))return;st.textContent="מסיר...";
   try{await call({action:"delete",name:n});delete PH[n];panel();$("#dls").textContent="התמונה של "+n+" הוסרה."}
   catch(c){if(c===401){login();return}st.textContent="ההסרה נכשלה. נסו שוב."}}));
  let cur=null;const pick=id=>{cur=P[id];if(!cur)return;$("#ed").hidden=false;$("#ec").hidden=false;ecList();ecParts();$("#ed-t").textContent=cur.title+(cur.edited?" · נערך ידנית":"");
   $("#ed-pl").value=cur.platform||"";$("#ed-di").value=cur.dist||"";$("#ed-de").value=cur.distEn||"";$("#ed-tr").value=cur.trailer?"https://youtu.be/"+(cur.trailer.id||cur.trailer):"";$("#ed-y1").value=cur.y1||"";$("#ed-dy").value=cur.dubY||"";$("#ed-y2").value=cur.ongoing?"":cur.y2||"";$("#ed-on").checked=!!cur.ongoing;$("#ed-y2").disabled=!!cur.ongoing;$("#ed-k").value=["סרט","סדרה","תוכנית","אחר"].includes(cur.kind)?cur.kind:"אחר";$("#ed-st").value=cur.studio||"";$("#eds").textContent="";showPoster();const g=cur.studio?null:guessStudio(cur);$("#ed-sth").textContent=g?`הצעה לפי במאי הדיבוב ${g.dir}: ${g.studio} (${g.n} מתוך ${g.of} ההפקות בבימוי זה, שנתיים לפני ואחרי). בדקו לפני שמירה.`:"";if(g)$("#ed-st").value=g.studio};
  const showPoster=()=>{const im=$("#ed-pimg"),own=!!(OV[cur.okey]&&OV[cur.okey].poster);$("#ed-pst").textContent="";$("#ed-pfile").value="";
   if(cur.poster){im.src=cur.poster;im.style.display="";$("#ed-pnone").hidden=true}else{im.removeAttribute("src");im.style.display="none";$("#ed-pnone").hidden=false}$("#ed-pdel").hidden=!own};
  $("#ed-pfile").addEventListener("change",async e=>{const f=e.target.files[0],st=$("#ed-pst");if(!f||!cur)return;st.textContent="מכין את התמונה...";
   try{const img=await new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=URL.createObjectURL(f)});
    const w=Math.min(600,img.width),h=Math.round(img.height*w/img.width),c=document.createElement("canvas");c.width=w;c.height=h;c.getContext("2d").drawImage(img,0,0,w,h);
    const data=c.toDataURL("image/jpeg",.86);st.textContent="שומר...";const r=await call({action:"poster",key:cur.okey,image:data});
    OV[cur.okey]=Object.assign(OV[cur.okey]||{},{poster:r.poster});cur.poster=data;showPoster();$("#ed-pst").textContent="הכרזה נשמרה. באתר היא תופיע תוך דקה-שתיים."}
   catch(c){if(c===401){login();return}st.textContent="שמירת הכרזה נכשלה. נסו תמונה אחרת."}});
  $("#ed-pdel").addEventListener("click",async()=>{const st=$("#ed-pst");if(!cur)return;st.textContent="מסיר...";
   try{await call({action:"posterDelete",key:cur.okey});if(OV[cur.okey])delete OV[cur.okey].poster;showPoster();$("#ed-pdel").hidden=true;st.textContent="הכרזה שהועלתה הוסרה. אחרי העדכון הבא תוצג שוב הכרזה מהמקורות."}
   catch(c){if(c===401){login();return}st.textContent="ההסרה נכשלה. נסו שוב."}});
  // titles that match what is typed, as a list to tap (title, year, kind, studio - so two titles of one name can be told apart)
  const edSug=()=>{const q=tkey($("#ed-q").value),box=$("#ed-sug");if(cur&&$("#ed-q").value===cur.title){box.innerHTML="";return}if(q.length<2){box.innerHTML="";return}
   const L=P.filter(p=>tkey(p.title).includes(q)).sort((a,b)=>tkey(b.title).startsWith(q)-tkey(a.title).startsWith(q)||b.cr.length-a.cr.length).slice(0,8);
   box.innerHTML=L.length?L.map(p=>`<button type="button" class="row sug-row" role="listitem" data-id="${p.id}"><span class="l"><span class="t">${esc(p.title)}</span><span class="s">${[p.y1,p.kind,p.studio].filter(Boolean).map(esc).join(" · ")}</span></span></button>`).join(""):'<p class="muted">אין כותר כזה במאגר.</p>'};
  $("#ed-q").addEventListener("input",()=>{if(cur&&$("#ed-q").value!==cur.title){$("#ed").hidden=true;cur=null}edSug()});
  $("#ed-sug").addEventListener("click",e=>{const b=e.target.closest("[data-id]");if(!b)return;pick(+b.dataset.id);$("#ed-q").value=cur?cur.title:"";$("#ed-sug").innerHTML="";$("#ed-t").focus&&$("#ed").scrollIntoView({block:"start"})});
  if(prm&&prm.get("edit"))READY.then(()=>{pick(+prm.get("edit"));$("#ed-q").value=cur?cur.title:"";/* came from a title page: its edit form first, not under the reports and photo tools */const sec=$("#ed-q").closest("section");if(sec&&sec.parentElement){const first=sec.parentElement.querySelector(":scope > section");if(first&&first!==sec)sec.parentElement.insertBefore(sec,first)}requestAnimationFrame(()=>{sec&&sec.scrollIntoView({block:"start"});const h=sec&&sec.querySelector("h2");if(h){h.tabIndex=-1;h.focus({preventScroll:true})}})});
  // merging two names of one person
  const allN=()=>[...new Set([...people.keys(),...Object.keys(MERGE)])].sort((a,b)=>a.localeCompare(b,"he"));
  const hookSug=(inp,box,done)=>{const run=()=>{const q=tkey(inp.value),L0=allN();if(q.length<2||L0.includes(inp.value)){box.innerHTML="";done();return}
    const L=L0.filter(n=>tkey(n).includes(q)).sort((a,b)=>tkey(b).startsWith(q)-tkey(a).startsWith(q)).slice(0,6);
    box.innerHTML=L.map(n=>`<button type="button" class="chip" data-n="${esc(n)}">${esc(n)}</button>`).join("")||'<span class="muted">אין שם כזה במאגר.</span>';done()};
   inp.addEventListener("input",run);box.addEventListener("click",e=>{const b=e.target.closest("[data-n]");if(!b)return;inp.value=b.dataset.n;box.innerHTML="";done()})};
  // credits of the picked title: list with a trash button each, and a form to add one
  const KN={cast:"דיבוב",guest:"דיבוב אורח",director:"בימוי דיבוב",producer:"הפקת דיבוב",music:"מוזיקה ושירה",other:"תפקיד נוסף"};
  const ecParts=()=>{const ps=cur&&cur.parts&&cur.parts.length>1?cur.parts:null;$("#ec-pl").hidden=!ps;$("#ec-p").innerHTML=ps?ps.map((x,i)=>`<option value="${i}">${esc([x.channel,x.studio].filter(Boolean).join(" · "))}</option>`).join(""):""};
  const ecList=()=>{const L=cur.cr;$("#ec-list").innerHTML=L.length?L.map((c,i)=>`<div class="row"><div class="l"><span class="t">${esc(c[0])}</span><span class="s">${esc(KN[c[1]]||c[1])}${c[2]?" · "+esc(c[2]):""}</span></div><span class="ec-bt"><button type="button" class="btn icon-ed" data-e="${i}" aria-label="עריכת ${esc(c[0])} (${esc(KN[c[1]]||c[1])}${c[2]?" - "+esc(c[2]):""})"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg></button><button type="button" class="btn icon-del" data-i="${i}" aria-label="הסרת ${esc(c[0])} (${esc(KN[c[1]]||c[1])}${c[2]?" - "+esc(c[2]):""})"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/></svg></button></span></div>`).join(""):'<p class="muted">אין עדיין קרדיטים לכותר הזה.</p>'};
  $("#ec-k").addEventListener("change",()=>{const v=$("#ec-k").value;$("#ec-rl").firstChild.textContent=v==="cast"||v==="guest"?"דמות":"פירוט (לא חובה)";$("#ec-r").placeholder=v==="cast"||v==="guest"?"למשל: גוקו":v==="other"?"למשל: תרגום":""});
  hookSug($("#ec-n"),$("#ec-ns"),()=>{});
  const ecSave=async(op,credit,done)=>{const st=$("#ec-st");st.textContent=op==="add"?"מוסיף...":"מסיר...";
   try{await call({action:"credit",op,key:cur.okey,credit});done();ecList();people.clear();for(const p of P)for(const c of p.cr){if(NOT_PERSON.has(c[0]))continue;if(!people.has(c[0]))people.set(c[0],[]);people.get(c[0]).push({p,n:c[0],k:c[1],r:c[2],part:c[3]})}
    st.textContent=(op==="add"?"נוסף: ":"הוסר: ")+credit.name+". באתר זה יופיע תוך דקה-שתיים."}
   catch(c){if(c===401){login();return}st.textContent=op==="add"?"ההוספה נכשלה. נסו שוב.":"ההסרה נכשלה. נסו שוב."}};
  $("#ec-add").addEventListener("click",()=>{const name=$("#ec-n").value.trim().replace(/\s+/g," "),kind=$("#ec-k").value,role=$("#ec-r").value.trim();
   if(!cur)return;if(!name){$("#ec-st").textContent="צריך לכתוב שם.";$("#ec-n").focus();return}
   const ps=!$("#ec-pl").hidden,part=ps?+$("#ec-p").value:null,credit={name:MERGE[name]||name,kind,role,...(ps?{part}:{})};
   if(cur.cr.some(c=>crSame(c,[credit.name,kind,role,...(ps?[part]:[])]))){$("#ec-st").textContent="הקרדיט הזה כבר קיים.";return}
   ecSave("add",credit,()=>{cur.cr.push(ps?[credit.name,kind,role,part]:[credit.name,kind,role]);applyCr(cur,{});$("#ec-n").value="";$("#ec-r").value="";$("#ec-ns").innerHTML=""})});
  $("#ec-list").addEventListener("click",async e=>{
   /* edit in place (Elior 24.12: no more delete + add again to fix a name or a role) */
   const eb=e.target.closest("[data-e]");if(eb){const c=cur.cr[+eb.dataset.e];if(!c)return;const row=eb.closest(".row");
    row.innerHTML=`<form class="stack ec-edf" style="flex:1"><label>שם<input name="n" value="${esc(c[0])}" autocomplete="off" spellcheck="false"></label><label>תפקיד<select name="k">${["cast","guest","director","producer","music","other"].map(k=>`<option value="${k}"${k===c[1]?" selected":""}>${esc(KN[k]||k)}</option>`).join("")}</select></label><label>${c[1]==="cast"||c[1]==="guest"?"דמות":"פירוט"}<input name="r" value="${esc(c[2]||"")}"></label><div class="chips"><button class="btn pri" type="submit">שמירה</button><button class="btn" type="button" data-cx>ביטול</button></div></form>`;
    const f=row.querySelector("form");f.n.focus();f.querySelector("[data-cx]").onclick=()=>ecList();
    f.onsubmit=async ev=>{ev.preventDefault();const st=$("#ec-st"),name=f.n.value.trim().replace(/\s+/g," "),kind=f.k.value,role=f.r.value.trim();if(!name){f.n.focus();return}
     const hasP=c[3]!=null&&c[3]!=="",old={name:c[0],kind:c[1],role:c[2]||"",...(hasP?{part:+c[3]}:{})},nw={name:MERGE[name]||name,kind,role,...(hasP?{part:+c[3]}:{})};
     if(old.name===nw.name&&old.kind===nw.kind&&old.role===nw.role){ecList();return}
     st.textContent="שומר...";try{await call({action:"credit",op:"remove",key:cur.okey,credit:old});await call({action:"credit",op:"add",key:cur.okey,credit:nw});
      const j=cur.cr.indexOf(c);cur.cr[j]=hasP?[nw.name,kind,role,c[3]]:[nw.name,kind,role];applyCr(cur,{});ecList();st.textContent="נשמר: "+nw.name+". באתר זה יופיע תוך דקה-שתיים."}
     catch(x){if(x===401){login();return}st.textContent="השמירה נכשלה. נסו שוב."}};return}
   const b=e.target.closest("[data-i]");if(!b)return;const c=cur.cr[+b.dataset.i];if(!c||!confirm("להסיר את "+c[0]+" מהכותר?"))return;
   ecSave("remove",{name:c[0],kind:c[1],role:c[2]||"",...(c[3]!=null&&c[3]!==""?{part:+c[3]}:{})},()=>{cur.cr=cur.cr.filter(x=>x!==c)})});
  // reports from the "missing credit" form: approve (adds the credit to the title) or reject; both close the report
  let RP=[];
  /* credits read from a recording by Recut: the OCR lines turned into credit rows to check (kind, name, character) */
  const CR_K={director:/בימוי/,music:/שיר|שירה|מוזיק|מילים|לחן/,other:/תרגום|תרגם|הפקה|ניהול|הקלט|מיקס|עריכ|סאונד|טכנא|אולפן|עיבוד/,cast:/קולות|מדבב|משתתפ|בהשתתפות|שחקני|קול/};
  const crKindOf=t=>{for(const k of["director","music","other","cast"])if(CR_K[k].test(t))return k;return""};
  const crKnown=n=>people.has(MERGE[n]||n);
  const crParse=(lines,p)=>{const rows=[];let ctx="",ctxT="";
   const push=(name,kind,role)=>{name=String(name||"").replace(/^[\s.:,-]+|[\s.:,-]+$/g,"").trim();role=String(role||"").replace(/^[\s.:,-]+|[\s.:,-]+$/g,"").trim();if(name.length<2)return;name=MERGE[name]||name;
    /* already in the title with this kind of credit (any character spelling): not ticked, its role shown */const was=p&&p.cr.find(c=>c[0]===name&&(c[1]===(kind||"cast")||(c[1]==="guest"&&(kind||"cast")==="cast")));rows.push({name,kind:kind||"cast",role,on:crKnown(name)&&!was,have:was?(was[2]?"כבר באתר: "+was[2]:"כבר באתר"):""})};
   for(const l of lines){if(/^(ה?גרסה העברית|גרסה עברית|דיבוב( לעברית)?|הגרסה המדובבת)$/.test(l))continue;
    const m=l.match(/^([^:]{2,30}):\s*(.*)$/);
    if(m&&crKindOf(m[1])){const k=crKindOf(m[1]);if(!m[2]){ctx=k;ctxT=m[1];continue}for(const v of m[2].split(/\s*[,،]\s*|\s+\/\s+/))push(v,k,k==="other"||k==="music"?m[1]:"");continue}
    const d=l.split(/\s+[-–—]\s+|\s*\.{2,}\s*|\s*…\s*/);
    if(d.length===2){const[a,b]=d;crKnown(a)&&!crKnown(b)?push(a,ctx==="cast"||!ctx?"cast":ctx,b):push(b,ctx==="cast"||!ctx?"cast":ctx,a);continue}
    if(!m&&l.split(" ").length<=3&&crKindOf(l)){ctx=crKindOf(l);ctxT=l;continue}
    if(ctx)for(const v of l.split(/\s*[,،]\s*/))push(v,ctx,ctx==="other"||ctx==="music"?ctxT:"");}
   return rows};
  /* several people in one report's name ("הדס מוזס (בימוי), אסנת סדן (מנהלת הפקה), זיו מאיר (תרגום)", Elior 29.12): one row each, the job read from the brackets */
  const rpMulti=nm=>{const L=[...String(nm||"").matchAll(/([^,()]+?)\s*\(([^)]+)\)/g)].map(m=>[m[1].replace(/^\s*ו(?=[^\s])/,"").trim(),m[2].trim()]).filter(x=>x[0]);if(L.length<2)return null;
   return L.map(([name,job])=>/בימוי/.test(job)?{name,kind:"director",role:""}:/הפק/.test(job)?{name,kind:"producer",role:/^הפק(ה|ת דיבוב)$/.test(job)?"":job}:/שיר|מוזיק|לחן/.test(job)?{name,kind:"music",role:job}:/תרגום|תמלול|הקלט|מיקס|עריכ|סאונד/.test(job)?{name,kind:"other",role:job}:{name,kind:"cast",role:job})};
  const CR_OPT=[["cast","דיבוב"],["guest","דיבוב אורח"],["director","בימוי דיבוב"],["producer","הפקת דיבוב"],["music","מוזיקה ושירה"],["other","תפקיד נוסף"]];
  const crCard=(r,i)=>{const p=(r.year&&rpProd(r.title+" ("+r.year+")"))||P.filter(x=>x.title===r.title&&x.cr.length).sort((a,b)=>(b.y1||0)-(a.y1||0))[0]||rpByName(r.title),rows=r.rows=r.rows||crParse(r.lines,p);
   return `<article class="row" style="flex-direction:column;align-items:stretch;gap:8px" aria-labelledby="rp-${i}"><h3 id="rp-${i}" style="margin:0;font-size:1.05rem">${r.multi?r.rows.length+" קרדיטים בדיווח אחד: ":"קרדיטים מהקלטה: "}${esc(r.title)}${r.ep?" · "+esc(r.ep):""}</h3>
    <label>כותר<input data-tt="${i}" list="rp-titles" value="${esc(p?p.title+(p.y1?" ("+p.y1+")":""):r.title)}"></label>
    <p class="muted" style="margin:0">${p?"נמצא באתר: "+esc(p.title)+(p.y1?" · "+p.y1:""):"הכותר לא נמצא באתר בשם הזה"}${r.multi?(r.by?". נשלח ע״י "+esc(r.by):". נשלח בלי חשבון")+(r.note?". הערה: "+esc(r.note):"")+". כל אדם בשורה משלו, עם התפקיד מהסוגריים - כדאי לבדוק לפני ההוספה.":". מסומנים רק אנשים שכבר באתר ושעוד אין להם את הקרדיט הזה. כדאי לבדוק כל שורה - הטקסט נקרא מהמסך ועלול להכיל טעויות."}</p>
    <fieldset style="border:0;padding:0;margin:0"><legend class="vh">קרדיטים לאישור</legend>${rows.map((x,j)=>`<div class="chips" style="gap:6px;align-items:end;border-top:1px solid var(--ln2,#2a2d36);padding-top:8px">
     <label class="chk" style="min-width:44px"><input type="checkbox" data-cron="${i}:${j}" ${x.on?"checked":""} aria-label="להוסיף את ${esc(x.name)}"></label>
     <label style="flex:2;min-width:130px">שם<input data-crn="${i}:${j}" list="rp-names" value="${esc(x.name)}"></label>
     <label style="flex:1;min-width:150px">סוג<select data-crk="${i}:${j}">${CR_OPT.map(([v,t])=>`<option value="${v}"${v===x.kind?" selected":""}>${t}</option>`).join("")}</select></label>
     <label style="flex:2;min-width:130px">דמות או פירוט<input data-crr="${i}:${j}" value="${esc(x.role)}"></label>${x.have?`<span class="muted" style="flex-basis:100%">${esc(x.have)}</span>`:""}</div>`).join("")||'<p class="muted">לא זוהו קרדיטים בשורות.</p>'}</fieldset>
    <details><summary>הטקסט כפי שנקרא מהמסך</summary><p style="white-space:pre-line;margin:6px 0 0">${esc(r.lines.join("\n"))}</p></details>
    <div class="chips"><button type="button" class="btn pri" data-crok="${i}">הוספת המסומנים</button><button type="button" class="btn" data-no="${i}">דחייה</button></div></article>`};
  const rpDraw=()=>{const box=$("#rp-list");if(!RP.length){box.innerHTML='<p class="muted">אין דיווחים פתוחים.</p>';return}
   box.innerHTML=RP.map((r,i)=>{if(!r.lines&&!r.rows){const M=rpMulti(r.name);if(M){r.multi=1;r.lines=[r.name];const p0=rpByName(r.title)||rpGuess(r.title);r.rows=M.map(x=>({...x,on:!(p0&&p0.cr.some(c=>c[0]===(MERGE[x.name]||x.name)&&c[1]===x.kind)),have:p0&&p0.cr.some(c=>c[0]===(MERGE[x.name]||x.name)&&c[1]===x.kind)?"כבר באתר בכותר הזה":""}))}}if(Array.isArray(r.lines))return crCard(r,i);const p=(r.prod!==""&&P[+r.prod]&&P[+r.prod].title===r.title?P[+r.prod]:null)||rpByName(r.title)||rpGuess(r.title);
    return `<article class="row" style="flex-direction:column;align-items:stretch;gap:8px" aria-labelledby="rp-${i}"><h3 id="rp-${i}" style="margin:0;font-size:1.05rem">${esc(r.name)} ב${esc(r.title)}</h3><div class="chips" style="gap:8px"><label style="flex:1">שם<input data-nm="${i}" list="rp-names" value="${esc(r.name)}"></label><label style="flex:1">כותר<input data-tt="${i}" list="rp-titles" value="${esc(p?p.title+(p.y1?" ("+p.y1+")":""):r.title)}"></label></div>
    <p class="muted" style="margin:0">${p?"נמצא באתר: "+esc(p.title)+(p.y1?" · "+p.y1:""):"הכותר לא נמצא באתר בשם הזה"}${r.note?"<br>הערה: "+esc(r.note):""}${r.since?`<br>שנת התחלה לפי הדיווח: <b>${esc(r.since)}</b> <button type="button" class="btn" data-since="${i}">לקבוע ל${esc(r.name)}</button>`:""}${r.by?`<br>נשלח ע״י: <b>${esc(r.by)}</b>${r.byPage?` (<a href="${nl(r.byPage)}">הדף של ${esc(r.byPage)}</a>)`:""}`:"<br><span class=\"muted\">נשלח בלי חשבון</span>"}${r.mail?`<br>מייל לתשובה: <a href="mailto:${esc(r.mail)}" dir="ltr">${esc(r.mail)}</a>`:""}${r.url?`<br><a href="${esc(r.url)}" target="_blank" rel="noopener" dir="ltr">${esc(r.url)}</a>`:""}</p>
    ${true?`<div class="chips" style="gap:8px"><label style="flex:1">תפקיד<select data-k="${i}"><option value="cast">דיבוב</option><option value="guest">דיבוב אורח</option><option value="director">בימוי דיבוב</option><option value="producer">הפקת דיבוב</option><option value="music">מוזיקה ושירה</option><option value="other">תפקיד נוסף</option></select></label>
    <label style="flex:2">דמות או פירוט<input data-r="${i}" value="${esc(r.role)}"></label><label style="flex:1;min-width:110px">עונות (רק אם לא בכולן)<input data-se="${i}" inputmode="numeric" value="${esc(r.seasons||"")}" placeholder="למשל 1-3"></label></div>`:""}
    ${!p&&r.newT?`<fieldset class="me-fs mc-new"><legend>כותר חדש מהדף האישי</legend><div class="me-two"><label>שנה<input data-nty="${i}" inputmode="numeric" value="${esc(r.newT.y||"")}"></label><label>סוג<select data-ntk="${i}">${["סדרה","סרט","תוכנית","אחר"].map(k=>`<option${k===r.newT.kind?" selected":""}>${k}</option>`).join("")}</select></label></div><label>ערוץ או פלטפורמה<input data-ntc="${i}" value="${esc(r.newT.ch||"")}"></label><label>אולפן<input data-nts="${i}" value="${esc(r.newT.studio||"")}"></label><button type="button" class="btn pri" data-nt="${i}">יצירת הכותר עם הקרדיט</button><p class="muted" style="margin:0">הכותר יופיע באתר תוך כמה דקות.</p></fieldset>`:""}
    <div class="chips"><button type="button" class="btn pri" data-ok="${i}">הוספה</button><button type="button" class="btn" data-no="${i}">דחייה</button></div></article>`}).join("")};
  const rpProd=v=>{const m=v.match(/^(.*?)\s*\((\d{4})\)$/);return m?P.find(x=>x.title===m[1]&&String(x.y1)===m[2]):P.find(x=>x.title===v)};
  $("#rp-titles").innerHTML=P.filter(p=>p.cr.length).map(p=>`<option value="${esc(p.title+(p.y1?" ("+p.y1+")":""))}">`).join("");$("#rp-names").innerHTML=names.map(n=>`<option value="${esc(n)}">`).join("");
  /* a title as typed in the form: "name (year)", and "#2" for a second entry with the same name and year */
  const tmLabel=p=>{const m=p.slug.match(/-(\d+)$/),tw=p.y1&&m&&p.slug.endsWith(String(p.y1)+"-"+m[1]);return p.title+(p.y1?" ("+p.y1+")":"")+(tw?" #"+m[1]:"")};
  {const TML=new Map(P.filter(p=>p.cr.length||p.mergedInto).map(p=>[tmLabel(p),p]));
   $("#tm-titles").innerHTML=[...TML.keys()].map(v=>`<option value="${esc(v)}">`).join("");
   const tmFind=v=>TML.get(v.trim())||(v=decodeURIComponent(v.trim().replace(/^.*\/p\//,"")),SLUG.get(v));
   const tmName=sl=>{const p=P.find(x=>x.slug===sl);return p?tmLabel(p):sl};
   const tmList=()=>{const M=OV._tmerge||{},K=Object.keys(M);$("#tm-list").innerHTML=K.length?`<h3>כותרים שאוחדו</h3><ul class="stack" style="padding:0;list-style:none">${K.map(k=>`<li class="chips" style="align-items:center"><span>${esc(tmName(k))} ← ${esc(tmName(M[k]))}</span><button class="btn" type="button" data-untm="${esc(k)}">ביטול</button></li>`).join("")}</ul>`:""};tmList();
   $("#tm-go").addEventListener("click",async()=>{const st=$("#tm-st"),a=tmFind($("#tm-a").value),b=tmFind($("#tm-b").value);if(!a||!b||a===b){st.textContent="בחרו שני כותרים שונים מהרשימה.";return}
    const keepA=($("input[name=tm-keep]:checked")||{}).value!=="b",to=keepA?a:b,from=keepA?b:a;if(!confirm(`להעביר את כל הקרדיטים של "${from.title}" (${from.y1||""}) אל "${to.title}" (${to.y1||""})?`))return;st.textContent="שומר...";
    try{const r=await call({action:"tmerge",from:from.slug,to:to.slug});OV._tmerge=r.map||{};st.textContent="אוחד. באתר זה יופיע תוך כמה דקות.";$("#tm-a").value=$("#tm-b").value="";tmList()}catch(c){if(c===401){login();return}st.textContent="השמירה נכשלה. נסו שוב."}});
   {const tdList=()=>{const L=OV._tdrop||[];$("#td-list").innerHTML=L.length?`<ul class="stack" style="padding:0;list-style:none">${L.map(k=>{const [t,y]=k.split("|");return `<li class="chips" style="align-items:center"><span>${esc(t)}${y?` (${esc(y)})`:""}</span><button class="btn" type="button" data-untd="${esc(k)}">החזרה</button></li>`}).join("")}</ul>`:'<p class="muted" style="margin:0">אין כותרים שנמחקו.</p>'};tdList();
    $("#td-list").addEventListener("click",async e=>{const b=e.target.closest("[data-untd]");if(!b)return;const k=b.dataset.untd;if(!confirm(`להחזיר את "${k.split("|")[0]}" לאתר?`))return;$("#td-st").textContent="שומר...";try{const r=await call({action:"tdrop",key:k,undo:true});OV._tdrop=r.list||[];tdList();$("#td-st").textContent="הוחזר. באתר הוא יופיע אחרי רענון, ובדפי המדבבים אחרי העדכון הלילי."}catch(c){if(c===401){login();return}$("#td-st").textContent="השמירה נכשלה. נסו שוב."}})}
   $("#tm-list").addEventListener("click",async e=>{const b=e.target.closest("[data-untm]");if(!b)return;const st=$("#tm-st");st.textContent="מבטל...";try{const r=await call({action:"untmerge",from:b.dataset.untm});OV._tmerge=r.map||{};st.textContent="האיחוד בוטל. זה יופיע באתר תוך כמה דקות.";tmList()}catch(c){if(c===401){login();return}st.textContent="הביטול נכשל."}});
   $("#kfa-go").addEventListener("click",()=>{const n=$("#kfa-n").value.trim();if(!people.has(n)){$("#kfa-st").textContent="לא נמצא אדם בשם הזה.";return}go("/kf?n="+encodeURIComponent(n))});
   $("#kfa-link").addEventListener("click",async()=>{const n=$("#kfa-n").value.trim(),st=$("#kfa-st");if(!people.has(n)){st.textContent="לא נמצא אדם בשם הזה.";return}st.textContent="יוצר קישור...";try{const r=await call({action:"kfLink",name:n});const u=location.origin+"/kf?n="+encodeURIComponent(n)+"&k="+r.k;try{await navigator.clipboard.writeText(u);st.textContent="הקישור הועתק. אפשר לשלוח אותו ל"+n+"."}catch(e){st.textContent=u}}catch(e){st.textContent="לא הצליח. כדאי לנסות שוב."}});
   const akList=()=>{const M=OV._aka||{},K=Object.keys(M).filter(k=>M[k].length);$("#ak-list").innerHTML=K.length?`<h3>כינויים קיימים</h3><ul class="stack" style="padding:0;list-style:none">${K.flatMap(k=>M[k].map(v=>`<li class="chips" style="align-items:center"><span>${esc(k)}: ${esc(v)}</span><button class="btn" type="button" data-unak="${esc(k)}" data-v="${esc(v)}" aria-label="הסרת הכינוי ${esc(v)} של ${esc(k)}">הסרה</button></li>`)).join("")}</ul>`:""};akList();
   const akSave=async(n,L,msg)=>{const st=$("#ak-st");st.textContent="שומר...";try{const r=await call({action:"aka",name:n,nicks:L});OV._aka=r.map||{};st.textContent=msg;akList()}catch(c){if(c===401){login();return}st.textContent="השמירה נכשלה. נסו שוב."}};
   $("#ak-go").addEventListener("click",()=>{const n=$("#ak-n").value.trim(),v=$("#ak-v").value.trim(),st=$("#ak-st");if(!people.has(n)){st.textContent="בחרו שם מהרשימה.";$("#ak-n").focus();return}if(!v){st.textContent="כתבו כינוי.";$("#ak-v").focus();return}
    const L=[...new Set([...akaOf(n),v])];akSave(n,L,`הכינוי "${v}" נוסף ל${n}. באתר זה יופיע תוך כמה דקות.`);$("#ak-v").value=""});
   $("#ak-list").addEventListener("click",e=>{const b=e.target.closest("[data-unak]");if(!b)return;const n=b.dataset.unak,v=b.dataset.v;akSave(n,akaOf(n).filter(x=>x!==v),`הכינוי "${v}" הוסר.`)})}
  {const QK={source:"מקורות",dup_title:"כותרים כפולים",dup_name:"שמות דומים",role:"כתיב דמויות",year:"שנים חשודות"};let Q=[],qk="";const byKey=k=>P.find(p=>p.slug===k)||SLUG.get(k);
   const qDraw=()=>{const cnt=k=>Q.filter(x=>x.kind===k).length;$("#q-n").textContent=Q.length?`(${Q.length})`:"";if(!Q.some(x=>x.kind===qk))qk=Object.keys(QK).find(k=>cnt(k))||qk;
    $("#q-tabs").innerHTML=Object.keys(QK).filter(k=>cnt(k)).map(k=>`<button type="button" class="chip" data-qk="${k}" aria-pressed="${k===qk}">${QK[k]} (${cnt(k)})</button>`).join("");
    const L=Q.filter(x=>x.kind===qk).slice(0,40);
    $("#q-list").innerHTML=L.length?L.map(x=>`<article class="card stack" style="padding:12px"><p style="margin:0">${esc(x.text)}</p><div class="chips">${x.links.map(l=>{const p=l.p&&byKey(l.p);return l.n?`<a class="btn" href="${nl(l.n)}" target="_blank" rel="noopener">${esc(l.t)}</a>`:p?`<a class="btn" href="${pl(p.id)}" target="_blank" rel="noopener">${esc(l.t)}</a>`:""}).join("")}</div>
     <div class="chips">${x.fix?`<button class="btn pri" type="button" data-qfix="${x.id}" data-to="b">לכתוב "${esc(x.fix.b)}"</button><button class="btn pri" type="button" data-qfix="${x.id}" data-to="a">לכתוב "${esc(x.fix.a)}"</button>`:""}${x.tm?`<button class="btn pri" type="button" data-qtm="${x.id}">לאיחוד כותרים</button>`:""}${x.mg?`<button class="btn pri" type="button" data-qmg="${x.id}">לאיחוד אנשים</button>`:""}<button class="btn" type="button" data-qok="${x.id}">בסדר</button></div></article>`).join("")+(cnt(qk)>40?`<p class="muted">ועוד ${cnt(qk)-40}. מה שתסמנו ייעלם ויפנה מקום לבאים.</p>`:""):'<p class="muted">אין כרגע מה לבדוק.</p>'};
   const done=id=>{Q=Q.filter(x=>x.id!==id);qDraw()};
   const hd=d=>d?ltr(d.split("-").reverse().map(x=>+x).join(".")):"-";const srcDraw=S=>{const L=Object.values(S||{});if(!L.length)return;const el=document.createElement("details");el.className="card";el.style.padding="12px";
    el.innerHTML=`<summary>מצב המקורות</summary><table class="qsrc"><caption class="vh">מתי הגיע מכל מקור כותר חדש</caption><thead><tr><th scope="col">מקור</th><th scope="col">כותרים</th><th scope="col">כותר חדש אחרון</th><th scope="col">עדכון תקין אחרון</th></tr></thead><tbody>${L.sort((a,b)=>(a.last_new||"").localeCompare(b.last_new||"")).map(h=>`<tr><th scope="row">${esc(h.label)}</th><td>${h.titles}</td><td>${hd(h.last_new)}</td><td>${h.failed?"<strong>נכשל</strong><br>":""}${hd(h.last_ok)}</td></tr>`).join("")}</tbody></table>`;$("#q-list").before(el)};
   fetch(RAW+"quality.json?t="+Date.now()).then(r=>r.ok?r.json():{items:[]}).then(j=>{const ok=new Set(OV._qok||[]);Q=(j.items||[]).filter(x=>!ok.has(x.id));qDraw();srcDraw(j.sources)}).catch(e=>{console.error(e);$("#q-list").innerHTML='<p class="muted">עדיין אין דוח.</p>'});
   $("#q-tabs").addEventListener("click",e=>{const b=e.target.closest("[data-qk]");if(b){qk=b.dataset.qk;qDraw()}});
   $("#q-list").addEventListener("click",async e=>{const b=e.target.closest("button");if(!b)return;const st=$("#q-st"),id=b.dataset.qok||b.dataset.qfix||b.dataset.qtm||b.dataset.qmg,x=Q.find(y=>y.id===id);if(!x)return;
    if(b.dataset.qtm){const pa=P.find(p=>p.slug===x.tm[0]),pb=P.find(p=>p.slug===x.tm[1]);if(!pa||!pb){st.textContent="הכותר לא נמצא.";return}$("#tm-a").value=tmLabel(pa);$("#tm-b").value=tmLabel(pb);$("#tm-h").scrollIntoView({block:"start"});$("#tm-a").focus();return}
    if(b.dataset.qmg){$("#mg-a").value=x.mg[0];$("#mg-b").value=x.mg[1];$("#mg-a").dispatchEvent(new Event("input",{bubbles:true}));$("#mg-b").dispatchEvent(new Event("input",{bubbles:true}));$("#mg-h").scrollIntoView({block:"start"});$("#mg-a").focus();return}
    st.textContent="שומר...";try{if(b.dataset.qfix){const to=x.fix[b.dataset.to],from=b.dataset.to==="a"?x.fix.b:x.fix.a;await call({action:"rolefix",f:x.fix.f,from,to});st.textContent=`נשמר: "${from}" ייכתב "${to}". באתר זה יופיע תוך כמה דקות.`}else st.textContent="סומן כבסדר.";await call({action:"qok",id});done(id)}catch(c){if(c===401){login();return}st.textContent="השמירה נכשלה. נסו שוב."}})}
  $("#rp-new").addEventListener("submit",async e=>{e.preventDefault();const t=$("#rpn-t").value.trim(),n=$("#rpn-n").value.trim(),st=$("#rp-st");if(!t||!n){st.textContent="צריך כותר ושם.";(t?$("#rpn-n"):$("#rpn-t")).focus();return}const p=rpProd(t);
   try{st.textContent="שומר...";await call({action:"reportNew",title:p?p.title:t,name:n,role:$("#rpn-r").value.trim(),url:$("#rpn-u").value.trim(),note:$("#rpn-o").value.trim(),prod:p?String(P.indexOf(p)):""});e.target.reset();st.textContent="הדיווח נשמר.";rpLoad()}catch(c){if(c===401){login();return}st.textContent="השמירה נכשלה. נסו שוב."}});
  const rpLoad=async()=>{try{const j=await call({action:"reports"});RP=j.reports||[];$("#rp-n").textContent=RP.length?`(${RP.length} פתוחים)`:"";rpDraw()}catch(c){if(c===401){login();return}$("#rp-list").innerHTML='<p class="muted">לא הצלחנו לטעון את הדיווחים.</p>'}};
  $("#rp-list").addEventListener("click",async e=>{const b=e.target.closest("[data-crok]");if(!b)return;const idx=+b.dataset.crok,r=RP[idx],st=$("#rp-st");
   const p=rpProd($(`[data-tt="${idx}"]`).value.trim());if(!p){st.textContent="הכותר לא נמצא באתר. בחרו כותר מהרשימה.";$(`[data-tt="${idx}"]`).focus();return}
   const items=r.rows.map((x,j)=>({on:$(`[data-cron="${idx}:${j}"]`).checked,name:$(`[data-crn="${idx}:${j}"]`).value.trim(),kind:$(`[data-crk="${idx}:${j}"]`).value,role:$(`[data-crr="${idx}:${j}"]`).value.trim()})).filter(x=>x.on&&x.name).map(x=>({key:p.okey,credit:{name:MERGE[x.name]||x.name,kind:x.kind,role:x.role}}));
   if(!items.length){st.textContent="לא סומן אף קרדיט.";return}
   try{st.textContent="מוסיף...";const res=await call({action:"creditMany",items});for(const it of items){const c=it.credit;if(!p.cr.some(x=>crSame(x,[c.name,c.kind,c.role])))p.cr.push([c.name,c.kind,c.role])}
    await call({action:"reportDone",n:r.n,ok:true});RP.splice(idx,1);rpDraw();$("#rp-n").textContent=RP.length?`(${RP.length} פתוחים)`:"";st.textContent=`נוספו ${res.n||items.length} קרדיטים ל${p.title}. באתר זה יופיע תוך דקה-שתיים.`}
   catch(c){if(c===401){login();return}st.textContent="ההוספה נכשלה. נסו שוב."}});
  $("#rp-list").addEventListener("click",async e=>{{const nb=e.target.closest("[data-nt]");if(nb){const i=+nb.dataset.nt,r=RP[i],st=$("#rp-st"),q=a=>document.querySelector(`[${a}="${i}"]`);const nv=(q("data-nm")?.value||r.name).trim(),name=MERGE[nv]||nv,y=+q("data-nty").value;if(!y){st.textContent="צריך שנה.";q("data-nty").focus();return}
    try{nb.disabled=true;st.textContent="יוצר...";await call({action:"newTitle",title:r.title,y,kind:q("data-ntk").value,platform:q("data-ntc").value.trim(),studio:q("data-nts").value.trim(),credit:{name,kind:q("data-k").value,role:q("data-r").value.trim()}});await call({action:"reportDone",n:r.n,ok:true});RP.splice(i,1);rpDraw();st.textContent=`הכותר ${r.title} נוצר עם הקרדיט של ${name}. באתר זה יופיע תוך כמה דקות.`}catch(c){nb.disabled=false;if(c===401){login();return}st.textContent="היצירה נכשלה. נסו שוב."}return}}
  {const sb=e.target.closest("[data-since]");if(sb){const r=RP[+sb.dataset.since],nm=(document.querySelector(`[data-nm="${sb.dataset.since}"]`)?.value||r.name).trim(),st=$("#rp-st");try{st.textContent="שומר...";await call({action:"since",name:MERGE[nm]||nm,year:+r.since});(OV._since=OV._since||{})[MERGE[nm]||nm]=+r.since;sb.disabled=true;sb.textContent="נקבע";st.textContent=`שנת ההתחלה של ${nm} נקבעה ל-${r.since}. באתר זה יופיע תוך דקה-שתיים.`}catch(c){if(c===401){login();return}st.textContent="השמירה נכשלה. נסו שוב."}return}}const ok=e.target.closest("[data-ok]"),no=e.target.closest("[data-no]");if(!ok&&!no)return;
   const i=+(ok||no).dataset.ok||+(ok||no).dataset.no||0,idx=ok?+ok.dataset.ok:+no.dataset.no,r=RP[idx],st=$("#rp-st");
   try{if(ok){const tv=$(`[data-tt="${idx}"]`).value.trim(),p=rpProd(tv)||((r.prod!==""&&P[+r.prod]&&P[+r.prod].title===r.title?P[+r.prod]:null)||rpByName(r.title));if(!p){st.textContent="הכותר לא נמצא באתר. בחרו כותר מהרשימה.";$(`[data-tt="${idx}"]`).focus();return}
     const nv=$(`[data-nm="${idx}"]`).value.trim()||r.name,kind=$(`[data-k="${idx}"]`).value,role=$(`[data-r="${idx}"]`).value.trim(),name=MERGE[nv]||nv;r.name=name;r.title=p.title;
     st.textContent="מוסיף...";await call({action:"credit",op:"add",key:p.okey,credit:{name,kind,role}});
     if(!p.cr.some(c=>crSame(c,[name,kind,role])))p.cr.push([name,kind,role]);
     /* "באילו עונות?" from the request (Elior / Shiraz 31.12): the seasons are added to the series if missing, and the voice (each character of theirs) marked for them */
     const sv=($(`[data-se="${idx}"]`)||{value:""}).value.trim(),SN=seasParse(sv);if(SN.length&&p.kind==="סדרה"){const S=[...(p.seasons||[])];const mx=Math.max(...SN,...S.map(x=>x.n),0);for(let n=1;n<=mx;n++)if(!S.some(x=>x.n===n))S.push({n});S.sort((a,b)=>a.n-b.n);
      const cs={...(p.cs||{})},R=role.split(/\s*\/\s*/).map(x=>x.trim()).filter(x=>x&&!/^דמויות שונות$/.test(x));if(R.length)R.forEach(r=>{cs[name+"|"+r.replace(/\s*\([^()]*\)\s*$/,"")]=SN});else cs[name]=SN;
      await call({action:"editMany",items:[{key:p.okey,fields:{seasons:S,cs}}]});p.seasons=S;p.cs=cs;OV[p.okey]=Object.assign(OV[p.okey]||{},{seasons:S,cs})}}
    else st.textContent="סוגר...";
    await call({action:"reportDone",n:r.n,ok:!!ok});RP.splice(idx,1);rpDraw();st.textContent=ok?`נוסף: ${r.name} ב${r.title}. באתר זה יופיע תוך דקה-שתיים.`:"הדיווח נדחה ונסגר."}
   catch(c){if(c===401){login();return}st.textContent="הפעולה נכשלה. נסו שוב."}});
  rpLoad();
  /* requests from voice actors' own pages: link an account, featured characters, a profile photo (credits go to the reports above) */
  {const rp=$("#rp-list")?.closest("section");const sec=document.createElement("section");sec.className="card stack";sec.setAttribute("aria-labelledby","mq-h");sec.innerHTML='<h2 id="mq-h">בקשות לדפים אישיים <span id="mq-n"></span></h2><div id="mq-list"><p class="muted">טוען...</p></div><p id="mq-st" role="status" class="muted"></p><details><summary>חשבונות מקושרים</summary><div id="mq-links" class="stack"></div></details>';(rp||$("#view section")).before(sec);
   let MQ=[];const kindTx={link:"קישור חשבון לדף",kf:"דמויות נבחרות",photo:"תמונת פרופיל",details:"פרטים בדף",fix:"תיקון קרדיט",charimg:"תמונה לדמות",msg:"פנייה",bug:"דיווח על תקלה"};
   const draw=()=>{$("#mq-n").textContent=MQ.length?`(${MQ.length})`:"";$("#mq-list").innerHTML=MQ.length?MQ.map((r,i)=>`<article class="row" style="flex-direction:column;align-items:stretch;gap:8px"><h3 style="margin:0;font-size:1.05rem">${esc(kindTx[r.kind]||r.kind)}: ${esc(r.name)}</h3>
    <p class="muted" style="margin:0">${r.google?"חשבון גוגל: "+esc(r.google)+"<br>":""}${r.mail?`מייל: <a href="mailto:${esc(r.mail)}" dir="ltr">${esc(r.mail)}</a>`:""}${r.kind==="link"&&!people.get(r.name)?"<br><b>שימו לב: אין באתר דף בשם הזה.</b>":""}</p>
    ${(r.kind==="msg"||r.kind==="bug")?`<p style="margin:0;white-space:pre-wrap">${esc(r.txt||"")}</p>${r.pg?`<p class="muted" style="margin:0">מהעמוד: <a href="${esc(r.pg)}" dir="ltr">${esc(decodeURIComponent(r.pg))}</a></p>`:""}${r.image?`<img src="${esc(r.image)}" alt="הצילום שנשלח" style="max-width:320px;width:100%;border-radius:10px;border:1px solid var(--ln)">`:""}${r.mail?`<a class="btn" href="mailto:${esc(r.mail)}?subject=${encodeURIComponent("אקודאב - "+(r.kind==="bug"?"התקלה שדיווחת":"הפנייה שלך"))}">תשובה במייל</a>`:""}`:""}
    ${r.kind==="charimg"&&r.image?`<p style="margin:0"><b>${esc(r.ch||"")}</b>${r.t?` <span class="muted">· ${esc(String(r.t).split("|")[0])}</span>`:""}</p><img src="${esc(r.image)}" alt="התמונה שנשלחה ל${esc(r.ch||"")}" style="width:110px;height:165px;border-radius:12px;object-fit:cover">${CHM[tkey(r.ch||"")]?'<p class="muted" style="margin:0">לדמות הזאת כבר יש תמונה - אישור יחליף אותה.</p>':""}`:""}
    ${r.kind==="photo"&&r.image?`<img src="${esc(r.image)}" alt="התמונה שנשלחה" style="width:120px;height:120px;border-radius:50%;object-fit:cover">`:""}
    ${r.kind==="details"&&r.data?`<dl class="mq-dl"><dt>תאריך לידה</dt><dd>${ltr(fmtDate(r.data.birth))}</dd>${r.data.since?`<dt>שנת התחלה</dt><dd>${r.data.since}</dd>`:""}${(r.data.aka||[]).length?`<dt>שמות נוספים</dt><dd>${r.data.aka.map(esc).join(", ")}</dd>`:""}${Object.values(r.data.links||{}).map(u=>`<dt>קישור</dt><dd><a href="${esc(u)}" target="_blank" rel="noopener nofollow" dir="ltr">${esc(u)}</a></dd>`).join("")}</dl>`:""}
    ${r.kind==="fix"&&r.data?`<p style="margin:0"><b>${esc(r.data.key.split("|")[0])}</b> · ${esc(r.data.key.split("|")[1]||"")}<br>היה: ${esc(KIND[r.data.old[1]]||r.data.old[1])}${r.data.old[2]?" · "+esc(r.data.old[2]):""}<br>${r.data.del?"<b>מבקש להסיר - זה לא שלו</b>":"במקום: "+esc(KIND[r.data.kind]||r.data.kind)+(r.data.role?" · "+esc(r.data.role):"")}</p>`:""}
    ${r.kind==="kf"&&r.list?`<ol style="margin:0">${r.list.map(x=>`<li>${esc(x.r)} <span class="muted">· ${esc(x.t.split("|")[0])}</span></li>`).join("")}</ol>`:""}
    <div class="chips">${(r.kind==="msg"||r.kind==="bug")?`<button type="button" class="btn pri" data-mq-ok="${i}">טופל - לסגור</button>`:`<button type="button" class="btn pri" data-mq-ok="${i}">אישור</button><button type="button" class="btn" data-mq-no="${i}">דחייה</button>`}</div></article>`).join(""):'<p class="muted">אין בקשות ממתינות.</p>'};
   const load=async()=>{try{MQ=(await call({action:"meQueue"})).items||[];draw()}catch(c){if(c===401){login();return}$("#mq-list").innerHTML='<p class="muted">לא הצלחנו לטעון את הבקשות.</p>'}};
   /* a page left open misses new requests (29.12: request 27 came after the admin page loaded) - load again when the page comes back into view and every 2 minutes */
   {let lt=Date.now();const again=()=>{if(!document.body.contains(sec)){document.removeEventListener("visibilitychange",vis);clearInterval(iv);return}if(document.visibilityState==="visible"&&Date.now()-lt>15000){lt=Date.now();load()}};const vis=()=>again();document.addEventListener("visibilitychange",vis);const iv=setInterval(()=>{lt=0;again()},120000)}
   sec.addEventListener("click",async e=>{const ok=e.target.closest("[data-mq-ok]"),no=e.target.closest("[data-mq-no]"),un=e.target.closest("[data-unlink]");const st=$("#mq-st");
    if(un){if(!confirm("לבטל את הקישור של החשבון הזה?"))return;try{await call({action:"meUnlink",uid:un.dataset.unlink});un.closest("li").remove();st.textContent="הקישור בוטל."}catch(c){st.textContent="הביטול נכשל."}return}
    if(!ok&&!no)return;const i=+(ok?ok.dataset.mqOk:no.dataset.mqNo),r=MQ[i];(ok||no).disabled=true;st.textContent="שומר...";
    try{if(ok&&r.kind==="photo")await call({action:"upload",name:r.name,image:r.image});
     if(ok&&r.kind==="charimg"){const x=await call({action:"charimg",character:r.ch,image:r.image});CHM[tkey(r.ch)]=x&&x.img?RAW+String(x.img).replace(/^\//,""):r.image}
     if(ok&&r.kind==="kf"){await call({action:"kfSet",name:r.name,list:r.list});KF[r.name]=r.list}
     await call({action:"meDecide",n:r.n,ok:!!ok});MQ.splice(i,1);draw();st.textContent=ok?`אושר: ${kindTx[r.kind]} של ${r.name}. באתר זה יופיע תוך דקה-שתיים.`:"נדחה."}
    catch(c){if(c===401){login();return}(ok||no).disabled=false;st.textContent="הפעולה נכשלה. נסו שוב."}});
   sec.querySelector("details").addEventListener("toggle",async e=>{if(!e.target.open)return;const box=$("#mq-links");box.textContent="טוען...";try{const L=(await call({action:"meLinks"})).links||{};const K=Object.keys(L);box.innerHTML=K.length?`<ul class="me-req">${K.map(u=>`<li><span>${esc(L[u])}</span><button type="button" class="btn" data-unlink="${esc(u)}">ביטול קישור</button></li>`).join("")}</ul>`:'<p class="muted">אין חשבונות מקושרים.</p>'}catch(c){box.textContent="לא הצלחנו לטעון."}});
   load()}
  // poster review queue: one title at a time, our name against TMDB's closest match
  let PC=[],pcI=0;
  const pcDraw=()=>{const box=$("#pc"),x=PC[pcI];if(!x){box.innerHTML=`<p class="muted">${PC.length?"עברת על כל ההצעות.":"אין הצעות כרגע."}</p>`;return}
    box.innerHTML=`<div class="sg-card stack" style="gap:10px"><p class="muted" style="margin:0">${pcI+1} מתוך ${PC.length}</p>
     <div style="display:flex;gap:14px;align-items:flex-start"><img src="https://image.tmdb.org/t/p/w185${esc(x.c.p)}" alt="הפוסטר המוצע" style="width:110px;border-radius:10px;flex:none" referrerpolicy="no-referrer">
     <div class="stack" style="gap:6px;min-width:0"><div><span class="muted">באתר:</span><br><strong>${esc(x.p.title)}</strong>${x.p.y1?` (${x.p.y1})`:""}${x.p.orig?`<br><bdi dir="auto" class="muted">${esc(x.p.orig)}</bdi>`:""}</div>
     <div><span class="muted">ב-TMDB:</span><br><strong><bdi dir="auto">${esc(x.c.n)}</bdi></strong>${x.c.y?` (${esc(x.c.y)})`:""}${x.c.o&&x.c.o!==x.c.n?`<br><bdi dir="auto" class="muted">${esc(x.c.o)}</bdi>`:""}</div></div></div>
     <div class="chips"><button class="btn pri" type="button" data-pc="ok">מתאים</button><button class="btn" type="button" data-pc="no">לא מתאים</button><button class="btn" type="button" data-pc="skip">דילוג</button></div></div>`};
  const pcLoad=async()=>{try{const j=await (await fetch(RAW+"poster-cands.json?t="+FRESH())).json();
    PC=Object.entries(j).map(([k,c])=>({k,c,p:P.find(p=>p.okey===k)})).filter(x=>x.p&&!x.p.poster&&!(OV[x.k]&&(OV[x.k].pcno||OV[x.k].tposter)));pcI=0;pcDraw()}
    catch(e){$("#pc").innerHTML='<p class="muted">אין הצעות כרגע.</p>'}};
  $("#pc").addEventListener("click",async e=>{const b=e.target.closest("[data-pc]");if(!b)return;const x=PC[pcI],st=$("#pc-st"),a=b.dataset.pc;
    if(a==="skip"){pcI++;pcDraw();return}
    st.textContent="שומר...";try{const fields=a==="ok"?{tposter:x.c.p}:{pcno:true};await call({action:"editMany",items:[{key:x.k,fields}]});
      OV[x.k]=Object.assign(OV[x.k]||{},fields);if(a==="ok")x.p.poster="https://image.tmdb.org/t/p/w342"+x.c.p;
      st.textContent=a==="ok"?`הפוסטר של "${x.p.title}" נשמר. באתר הוא יופיע תוך כמה דקות.`:"לא יוצע שוב.";pcI++;pcDraw()}
    catch(c){if(c===401){login();return}st.textContent="השמירה נכשלה. נסו שוב."}});
  pcLoad();
  // a pasted list (Muse's weekly report): each line checked against the site before anything is saved
  let BL=[];const nkey=s=>String(s||"").replace(/[\s\-־'"׳״`]/g,"");
  const lev=(x,y)=>{if(Math.abs(x.length-y.length)>1)return 9;const d=[...Array(y.length+1).keys()];for(let i=1;i<=x.length;i++){let p=d[0];d[0]=i;for(let j=1;j<=y.length;j++){const t=d[j];d[j]=Math.min(d[j]+1,d[j-1]+1,p+(x[i-1]===y[j-1]?0:1));p=t}}return d[y.length]};
  const blKind=r=>/^(בימוי|במאי|במאית)/.test(r)?"director":/^(הפקה|מפיק|מפיקה)/.test(r)?"producer":/(שירה|שיר|מוזיקה|מוסיקה|זמר)/.test(r)?"music":/(תרגום|תמלול|הקלטה|מיקס|עריכ|טכנאי)/.test(r)?"other":"cast";
  const BKN={cast:"מדבב/ת",director:"בימוי",producer:"הפקה",music:"מוזיקה ושירה",other:"צוות"};
  const blCheck=()=>{const names=[...people.keys()];BL=[];
    for(const line of $("#bl-in").value.split("\n")){if(!line.includes("|"))continue;const f=line.split("|").map(x=>x.trim());
      const [t,orig,yr,,,nm,role]=f;if(!t||!nm)continue;const y=parseInt(yr)||0;
      let c=P.filter(p=>tkey(p.title)===tkey(t)||(p.aka||[]).some(x=>tkey(x)===tkey(t)));if(!c.length&&orig)c=P.filter(p=>tkey(p.orig).split(/\W/)[0]&&tkey(p.orig)===tkey(orig));
      if(c.length>1&&y)c.sort((a,b)=>Math.abs((a.y1||0)-y)-Math.abs((b.y1||0)-y));const p=c[0]||null;
      const kind=blKind(role||""),r=kind==="cast"||kind==="other"?(role||""):"";let name=MERGE[nm]||nm,sug="";
      if(!people.has(name)){const k=nkey(name);sug=names.find(n=>nkey(n)===k)||names.find(n=>Math.abs(n.length-name.length)<=1&&lev(n,name)===1)||""}
      const dup=p&&p.cr.some(c=>crSame(c,[name,kind,r])),other=p&&!dup?p.cr.find(c=>c[0]===name&&c[1]===kind&&(c[2]||"")!==r):null;
      BL.push({t,y,p,name,kind,role:r,sug,dup,other,on:!!p&&!dup&&!sug})}
    blDraw()};
  const blDraw=()=>{const box=$("#bl-res");if(!BL.length){box.innerHTML='<p class="muted">לא נמצאו שורות בפורמט.</p>';$("#bl-go").hidden=true;return}
    box.innerHTML=BL.map((x,i)=>`<div class="sg-card stack" style="gap:6px"><label style="display:flex;gap:10px;align-items:flex-start"><input type="checkbox" data-bl="${i}" ${x.on?"checked":""} ${x.p&&!x.dup?"":"disabled"} style="width:24px;height:24px;flex:none">
      <span><strong>${esc(x.name)}</strong> · ${esc(BKN[x.kind])}${x.role?" · "+esc(x.role):""}<br><span class="muted">${x.p?esc(x.p.title)+(x.p.y1?" ("+x.p.y1+")":""):esc(x.t)}</span></span></label>
      ${!x.p?'<p class="muted" style="margin:0">הכותר לא נמצא באתר. אפשר להוסיף אותו רק אחרי שהוא ייכנס מהמקורות.</p>':""}
      ${x.dup?'<p class="muted" style="margin:0">כבר מופיע באתר.</p>':""}
      ${x.other?`<p class="muted" style="margin:0">כבר מופיע עם תפקיד אחר: ${esc(x.other[2]||"בלי תפקיד")}</p>`:""}
      ${x.sug?`<p style="margin:0">השם לא נמצא באתר. אולי <button type="button" class="chip" data-sug="${i}">${esc(x.sug)}</button>? <button type="button" class="chip" data-keep="${i}">להשאיר "${esc(x.name)}"</button></p>`:""}</div>`).join("");
    $("#bl-go").hidden=!BL.some(x=>x.on);$("#bl-st").textContent=`${BL.filter(x=>x.on).length} מסומנים מתוך ${BL.length}.`};
  $("#bl-chk").addEventListener("click",blCheck);
  $("#bl-res").addEventListener("click",e=>{const s=e.target.closest("[data-sug]"),k=e.target.closest("[data-keep]");if(!s&&!k)return;const x=BL[+(s||k).dataset.sug||+(s||k).dataset.keep||0];
    const i=+(s?s.dataset.sug:k.dataset.keep),y=BL[i];if(s)y.name=y.sug;y.sug="";y.dup=y.p&&y.p.cr.some(c=>crSame(c,[y.name,y.kind,y.role]));y.on=!!y.p&&!y.dup;blDraw()});
  $("#bl-res").addEventListener("change",e=>{const c=e.target.closest("[data-bl]");if(!c)return;BL[+c.dataset.bl].on=c.checked;$("#bl-go").hidden=!BL.some(x=>x.on);$("#bl-st").textContent=`${BL.filter(x=>x.on).length} מסומנים מתוך ${BL.length}.`});
  $("#bl-go").addEventListener("click",async()=>{const L=BL.filter(x=>x.on&&x.p&&!x.sug),st=$("#bl-st");if(!L.length)return;st.textContent="מוסיף...";
    try{const r=await call({action:"creditMany",items:L.map(x=>({key:x.p.okey,credit:{name:x.name,kind:x.kind,role:x.role}}))});
      for(const x of L)if(!x.p.cr.some(c=>crSame(c,[x.name,x.kind,x.role])))x.p.cr.push([x.name,x.kind,x.role]);
      st.textContent=`נוספו ${L.length.toLocaleString("he-IL")} קרדיטים. באתר הם יופיעו תוך כמה דקות.`;$("#bl-in").value="";BL=[];$("#bl-res").innerHTML="";$("#bl-go").hidden=true}
    catch(c){if(c===401){login();return}st.textContent="ההוספה נכשלה. נסו שוב."}});
  // several photos at once: each framed on the face automatically, then a name for each and one upload
  const faceLoad=async()=>{if(!FD){const v=await import("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs");
    const fs=await v.FilesetResolver.forVisionTasks("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm");
    FD=await v.FaceDetector.createFromOptions(fs,{baseOptions:{modelAssetPath:"https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite"},runningMode:"IMAGE",minDetectionConfidence:.4})}return FD};
  let BU=[];
  const buCrop=(img,box)=>{let cx=img.width/2,cy=img.height/2,side=Math.min(img.width,img.height);
   if(box){cx=box.cx;cy=box.cy;side=Math.min(Math.min(img.width,img.height),Math.max(40,box.side))}
   cx=Math.min(img.width-side/2,Math.max(side/2,cx));cy=Math.min(img.height-side/2,Math.max(side/2,cy)); // the circle stays inside the photo
   const c=document.createElement("canvas");c.width=c.height=600;const g=c.getContext("2d");g.fillStyle="#16171B";g.fillRect(0,0,600,600);const k=600/side;
   g.drawImage(img,(-cx+side/2)*k,(-cy+side/2)*k,img.width*k,img.height*k);return c.toDataURL("image/jpeg",.88)};
  const buDraw=()=>{$("#bu-go").hidden=!BU.length;$("#bu-list").innerHTML=BU.map((b,i)=>`<div class="bu-item"><img src="${b.data}" alt="תמונה ${i+1}${b.name?" - "+esc(b.name):""}" class="bu-img">
    <label>שם (תמונה ${i+1})<input data-bn="${i}" value="${esc(b.name)}" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="מספיק להתחיל להקליד"></label><div class="chips" data-bs="${i}"></div>
    <p class="muted" style="margin:0">${b.face?"ממוסגר על הפנים":"לא נמצאו פנים - ממוסגר במרכז"}</p>
    <div class="chips"><button type="button" class="btn" data-bfix="${i}">מסגור ידני</button><button type="button" class="btn icon-del" data-bdel="${i}" aria-label="הסרת תמונה ${i+1} מהרשימה"><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/></svg></button></div></div>`).join("");
   BU.forEach((b,i)=>{const inp=$(`[data-bn="${i}"]`);hookSug(inp,$(`[data-bs="${i}"]`),()=>{b.name=inp.value.trim()});inp.addEventListener("input",()=>{b.name=inp.value.trim()})})};
  $("#bu-files").addEventListener("change",async e=>{const files=[...e.target.files].slice(0,40),st=$("#bu-st");if(!files.length)return;
   st.textContent=`מכין ${files.length} תמונות...`;let fd=null;try{fd=await faceLoad()}catch(err){}
   for(const f of files){try{const bm=await createImageBitmap(f);const k=Math.min(1,2000/Math.max(bm.width,bm.height));const c=document.createElement("canvas");c.width=Math.round(bm.width*k);c.height=Math.round(bm.height*k);c.getContext("2d").drawImage(bm,0,0,c.width,c.height);
     let box=null;if(fd){const s2=Math.min(1,1024/Math.max(c.width,c.height)),t=document.createElement("canvas");t.width=Math.round(c.width*s2);t.height=Math.round(c.height*s2);t.getContext("2d").drawImage(c,0,0,t.width,t.height);
      const d=(fd.detect(t).detections||[]).map(x=>x.boundingBox).sort((a,b)=>b.width*b.height-a.width*a.height)[0];
      if(d)box={cx:(d.originX+d.width/2)/s2,cy:(d.originY+d.height*.42)/s2,side:Math.max(d.width,d.height)/s2*2.1}}
     const guess=f.name.replace(/\.[^.]+$/,"").replace(/[_-]+/g," ").trim();
     BU.push({img:c,face:!!box,data:buCrop(c,box),name:people.has(guess)?guess:""})}catch(err){}}
   e.target.value="";buDraw();st.textContent=`${BU.length} תמונות מוכנות. כתבו שם לכל אחת ולחצו "העלאת כל התמונות".`});
  $("#bu-list").addEventListener("click",e=>{const d=e.target.closest("[data-bdel]"),fx=e.target.closest("[data-bfix]");
   if(d){BU.splice(+d.dataset.bdel,1);buDraw();$("#bu-st").textContent="התמונה הוסרה מהרשימה."}
   if(fx){const b=BU[+fx.dataset.bfix];BU.splice(+fx.dataset.bfix,1);buDraw();cr.img=b.img;$("#up-name").value=b.name;$("#crop").hidden=false;whole();$("#up").scrollIntoView({block:"start"});$("#crop-s").textContent="אפשר לגרור ולהגדיל, ואז ללחוץ \"העלאה לאתר\"."}});
  $("#bu-go").addEventListener("click",async()=>{const st=$("#bu-st"),bad=BU.filter(b=>!b.name||!people.has(MERGE[b.name]||b.name));
   if(bad.length){st.textContent=`חסר שם, או שהשם לא נמצא באתר, ב-${bad.length} תמונות. בחרו שם מההצעות.`;return}
   let ok=0;for(const b of [...BU]){st.textContent=`מעלה ${ok+1} מתוך ${BU.length+ok}...`;
    try{const n=MERGE[b.name]||b.name;await call({action:"upload",name:n,image:b.data});PH[n]=b.data;ok++;BU.splice(BU.indexOf(b),1)}
    catch(c){if(c===401){login();return}st.textContent=`העלאה נעצרה אחרי ${ok} תמונות. התמונות שנשארו ברשימה לא עלו - נסו שוב.`;buDraw();return}}
   await panel();$("#bu-st").textContent=`${ok} תמונות עלו לאתר. הן יופיעו תוך דקה-שתיים.`;$("#bu-h").scrollIntoView()});
  const mgOpts=()=>{const a=$("#mg-a").value.trim(),b=$("#mg-b").value.trim(),ok=a&&b&&a!==b;$("#mg-pick").hidden=!ok;if(!ok)return;
   const cnt=n=>(people.get(MERGE[n]||n)||[]).length,ny=n=>Math.max(0,...(people.get(n)||[]).map(x=>x.p.y2||x.p.y1||0));const def=ny(b)>ny(a)?b:a;
   $("#mg-opts").innerHTML=[a,b].map(n=>`<label class="ck"><input type="radio" name="mg-to" value="${esc(n)}" ${n===def?"checked":""}><span>${esc(n)} <span class="muted">(${crN(cnt(n))}${ny(n)?", אחרון ב-"+ny(n):""})</span></span></label>`).join("")};
  hookSug($("#mg-a"),$("#mg-as"),mgOpts);hookSug($("#mg-b"),$("#mg-bs"),mgOpts);
  const mgList=()=>{const L=Object.entries(MERGE);$("#mg-list").innerHTML=L.length?`<h3 style="margin:8px 0 4px;font-size:1rem">איחודים קיימים</h3><div class="rows">${L.map(([f,t])=>`<div class="row"><div class="l"><span class="t">${esc(f)} ← מוצג כ: ${esc(t)}</span></div><button class="btn" type="button" data-unmg="${esc(f)}">ביטול<span class="sr"> האיחוד של ${esc(f)}</span></button></div>`).join("")}</div>`:""};
  mgList();
  {READY.then(()=>{$("#ci-l").innerHTML=[...CHN.values()].map(L=>`<option value="${esc(L[0].name)}">`).join("")});
   const curC=()=>{const v=$("#ci-n").value.trim(),e=chFor(v),u=e?chImgAny(e.name,e.L):"";$("#ci-cur").innerHTML=u?`<img class="chi big" src="${esc(u)}" alt="התמונה הנוכחית של ${esc(v)}">`:(e?'<p class="muted">אין עדיין תמונה לדמות הזאת.</p>':"");$("#ci-del").hidden=!CHM[tkey(v)]};
   Promise.all(["charauto.json","charimgs.json"].map(f=>fetch(RAW+f+"?t="+FRESH()).then(r=>r.ok?r.json():{}).catch(()=>({})))).then(([a,m])=>{CHA=a||{};CHM={};for(const k in m||{})CHM[tkey(k)]=RAW+String(m[k]).replace(/^\//,"");curC()});
   $("#ci-n").addEventListener("input",curC);
   $("#ci-go").addEventListener("click",async()=>{const st=$("#ci-st"),v=$("#ci-n").value.trim(),e=chFor(v),fl=$("#ci-f").files[0];
    if(!e){st.textContent="בחרו דמות מהרשימה.";$("#ci-n").focus();return}if(!fl){st.textContent="בחרו תמונה.";$("#ci-f").focus();return}
    st.textContent="מכין...";try{const img=await new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=URL.createObjectURL(fl)});
     const k=Math.min(1,600/Math.max(img.naturalWidth,img.naturalHeight)),c=document.createElement("canvas");c.width=Math.round(img.naturalWidth*k);c.height=Math.round(img.naturalHeight*k);const g=c.getContext("2d");g.fillStyle="#fff";g.fillRect(0,0,c.width,c.height);g.drawImage(img,0,0,c.width,c.height);
     st.textContent="שומר...";const r=await call({action:"charimg",character:e.name,image:c.toDataURL("image/jpeg",.88)});CHM[tkey(e.name)]=RAW+String(r.img).replace(/^\//,"");curC();$("#ci-f").value="";st.textContent="התמונה נשמרה. היא תופיע באתר תוך כמה דקות."}
    catch(err){st.textContent=err===401?"הסיסמה לא נכונה.":"השמירה נכשלה. נסו תמונה אחרת."}});
   $("#ci-del").addEventListener("click",async()=>{const st=$("#ci-st"),v=$("#ci-n").value.trim(),e=chFor(v);if(!e||!confirm("להסיר את התמונה של "+e.name+"?"))return;
    try{await call({action:"charimgDelete",character:e.name});delete CHM[tkey(e.name)];curC();st.textContent="התמונה הוסרה."}catch(err){st.textContent="ההסרה נכשלה."}})}
  {const sl=$("#lg-sl");READY.then(()=>{sl.innerHTML=[...new Set([...studios.keys(),...P.filter(p=>p&&p.dist).map(p=>p.dist)])].sort().map(x=>`<option value="${esc(x)}">`).join("")});
   const cur=()=>{const v=$("#lg-s").value.trim(),u=LOGO[v];$("#lg-cur").innerHTML=u?`<span class="logo big${/[?&]d=1/.test(u)?" dk":""}"><img src="${esc(u)}" alt="הלוגו הנוכחי של ${esc(v)}"></span>`:(v&&studios.has(v)?'<p class="muted">אין עדיין לוגו לאולפן הזה.</p>':"");$("#lg-del").hidden=!u};
   fetch(RAW+"logos.json?t="+FRESH()).then(r=>r.ok?r.json():{}).then(j=>{LOGO={};for(const k in j||{})LOGO[k]=RAW+String(j[k]).replace(/^\//,"");heLogos();cur()}).catch(()=>{});
   $("#lg-s").addEventListener("input",cur);
   $("#lg-go").addEventListener("click",async()=>{const st=$("#lg-st"),v=$("#lg-s").value.trim(),fl=$("#lg-f").files[0];
    if(!studios.has(v)){st.textContent="בחרו אולפן מהרשימה.";$("#lg-s").focus();return}if(!fl){st.textContent="בחרו קובץ.";$("#lg-f").focus();return}
    st.textContent="מכין...";try{const img=await new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=URL.createObjectURL(fl)});
     const k=Math.min(1,480/Math.max(img.naturalWidth||480,img.naturalHeight||480)),c=document.createElement("canvas");c.width=Math.max(1,Math.round((img.naturalWidth||480)*k));c.height=Math.max(1,Math.round((img.naturalHeight||480)*k));c.getContext("2d").drawImage(img,0,0,c.width,c.height);
     st.textContent="שומר...";const r=await call({action:"logo",studio:v,image:c.toDataURL("image/png")});LOGO[v]=RAW+String(r.logo).replace(/^\//,"");cur();$("#lg-f").value="";st.textContent="הלוגו נשמר. הוא יופיע באתר תוך כמה דקות."}
    catch(e){st.textContent=e===401?"הסיסמה לא נכונה.":"השמירה נכשלה. נסו קובץ אחר."}});
   $("#lg-del").addEventListener("click",async()=>{const st=$("#lg-st"),v=$("#lg-s").value.trim();if(!confirm("להסיר את הלוגו של "+v+"?"))return;
    try{await call({action:"logoDelete",studio:v});delete LOGO[v];cur();st.textContent="הלוגו הוסר."}catch(e){st.textContent="ההסרה נכשלה."}})}
  $("#mg-go").addEventListener("click",async()=>{const st=$("#mg-st"),a=$("#mg-a").value.trim(),b=$("#mg-b").value.trim(),to=($("input[name=mg-to]:checked")||{}).value;
   if(!a||!b||a===b||!to){st.textContent="בחרו שני שמות שונים, ואיזה מהם יוצג.";return}const from=to===a?b:a;st.textContent="שומר...";
   try{const r=await call({action:"merge",from,to});MERGE=r.people||MERGE;st.textContent=`אוחד: מעכשיו הקרדיטים של "${from}" מופיעים בדף של "${to}". באתר זה יופיע תוך כמה דקות.`;$("#mg-a").value=$("#mg-b").value="";$("#mg-pick").hidden=true;mgList()}
   catch(c){if(c===401){login();return}st.textContent="השמירה נכשלה. נסו שוב."}});
  $("#mg-list").addEventListener("click",async e=>{const b=e.target.closest("[data-unmg]");if(!b)return;const st=$("#mg-st"),f=b.dataset.unmg;st.textContent="מבטל...";
   try{const r=await call({action:"unmerge",from:f});MERGE=r.people||{};st.textContent=`האיחוד של "${f}" בוטל. אחרי רענון הדף השמות יופיעו בנפרד.`;mgList()}
   catch(c){if(c===401){login();return}st.textContent="הביטול נכשל. נסו שוב."}});
  // the name field: a few letters are enough - matching people show as buttons to tap
  const un=$("#up-name"),us=$("#up-sug"),sug=()=>{const q=tkey(un.value);if(q.length<2||names.includes(un.value)){us.innerHTML="";return}
   const L=names.filter(n=>tkey(n).includes(q)).sort((a,b)=>tkey(b).startsWith(q)-tkey(a).startsWith(q)).slice(0,6);
   us.innerHTML=L.map(n=>`<button type="button" class="chip" data-un="${esc(n)}">${esc(n)}</button>`).join("")||'<span class="muted">אין אדם כזה במאגר.</span>'};
  un.addEventListener("input",sug);us.addEventListener("click",e=>{const b=e.target.closest("[data-un]");if(!b)return;un.value=b.dataset.un;us.innerHTML="";un.dispatchEvent(new Event("change"));$("#up-file").focus()});
  if(prm&&prm.get("photo")){un.value=prm.get("photo");$("#up").scrollIntoView({block:"start"})}
  const saveEd=async fields=>{const st=$("#eds");if(!cur)return;st.textContent="שומר...";
   try{await call({action:"edit",key:cur.okey,fields});const o=fields;
    if(o){cur.platform=o.platform;cur.channels=o.platform?o.platform.split(/\s*,\s*/):[];cur.studio=o.studio;cur.kind=o.kind;cur.y1=o.y1?+o.y1:null;cur.y2=o.y2?+o.y2:null;cur.ongoing=!!o.ongoing;cur.edited=true;st.textContent="נשמר. באתר זה יופיע תוך דקה-שתיים."}
    else{st.textContent="השינויים בוטלו. אחרי רענון יוצגו שוב הפרטים מהמקורות."}}
   catch(c){if(c===401){login();return}st.textContent=c===400?"שנה צריכה להיות מספר בין 1900 ל-2100.":"השמירה נכשלה. נסו שוב."}};
  $("#ed-on").addEventListener("change",e=>{$("#ed-y2").disabled=e.target.checked;if(e.target.checked)$("#ed-y2").value=""});
  $("#ed").addEventListener("submit",e=>{e.preventDefault();saveEd({platform:$("#ed-pl").value,y1:$("#ed-y1").value.trim(),dubY:$("#ed-dy").value.trim(),y2:$("#ed-on").checked?"":$("#ed-y2").value.trim(),ongoing:$("#ed-on").checked,kind:$("#ed-k").value,studio:$("#ed-st").value,dist:$("#ed-di").value,distEn:$("#ed-de").value,trailer:ytId($("#ed-tr").value)})});
  $("#ed-undo").addEventListener("click",()=>saveEd(null));
  // studio suggestions, one title at a time with the evidence; "אושרו" goes back over studios already set by hand
  let skip=new Set();try{skip=new Set(JSON.parse(localStorage.getItem("sg-skip")||"[]"))}catch(e){}
  const SG=P.filter(p=>p.cr.length&&!p.studio).map(p=>({p,g:guessStudio(p)})).filter(x=>x.g).sort((a,b)=>byNew(a.p,b.p));
  const DONE=()=>P.filter(p=>OV[p.okey]&&OV[p.okey].studio&&p.cr.some(c=>c[1]==="director")).sort((a,b)=>byNew(a,b));
  let sgTab=1,sgI=0;
  const evidence=p=>{const dirs=[...new Set(p.cr.filter(c=>c[1]==="director").map(c=>c[0]))];return dirs.map(d=>{
    const L=(people.get(d)||[]).filter(x=>x.k==="director"&&x.p!==p&&x.p.y1&&p.y1&&Math.abs(x.p.y1-p.y1)<=2).sort((a,b)=>(a.p.y1-b.p.y1)).slice(0,12);
    return `<div class="ev"><b>מה ${esc(d)} ביים סביב ${p.y1||""}:</b>${L.length?`<ul>${L.map(x=>{const st=x.part!=null&&x.p.parts?(x.p.parts[x.part]||{}).studio:x.p.studio;return `<li>${x.p.y1} · ${esc(x.p.title)} · <bdi dir="auto">${esc(st||"אולפן לא ידוע")}</bdi></li>`}).join("")}</ul>`:"<p>אין בימויים אחרים בשנים האלה.</p>"}</div>`}).join("")};
  const studiosNear=p=>{const s=new Set();for(const c of p.cr)if(c[1]==="director")for(const x of people.get(c[0])||[]){const st=x.p.studio;if(x.k==="director"&&st&&!st.includes(", ")&&x.p.y1&&p.y1&&Math.abs(x.p.y1-p.y1)<=2)s.add(st)}return [...s]};
  const sgDraw=()=>{const box=$("#sg");$("#sg-t1").setAttribute("aria-pressed",sgTab===1);$("#sg-t2").setAttribute("aria-pressed",sgTab===2);
   const L=sgTab===1?SG.filter(x=>!x.done&&!skip.has(x.p.okey)):DONE().map(p=>({p,g:{studio:OV[p.okey].studio}}));
   if(!L.length){box.innerHTML=`<p class="muted">${sgTab===1?"אין הצעות כרגע.":"עוד לא אושרו אולפנים."}</p>`;return}
   sgI=Math.max(0,Math.min(sgI,L.length-1));const x=L[sgI],p=x.p,cur=x.g.studio,others=studiosNear(p).filter(s=>s!==cur);
   box.innerHTML=`<article class="sg-card" aria-labelledby="sg-tt"><div class="sg-nav"><span>${sgTab===1?"הצעה":"אושר"} ${sgI+1} מתוך ${L.length}</span><span class="chips"><button type="button" class="btn" id="sg-prev" ${sgI?"":"disabled"}>הקודם</button><button type="button" class="btn" id="sg-next" ${sgI<L.length-1?"":"disabled"}>הבא</button></span></div>
    <div class="rowl">${pst(p,1)}<div class="l"><h3 id="sg-tt" style="margin:0"><a href="${pl(p.id)}">${esc(p.title)}</a></h3><span class="s">${[p.kind,p.y1].filter(Boolean).join(" · ")}</span></div></div>
    <p class="sg-q">${sgTab===1?"האולפן המוצע":"האולפן שאושר"}: <bdi dir="auto">${esc(cur)}</bdi></p>${evidence(p)}
    <div class="sg-b">${sgTab===1?`<button type="button" class="btn pri" data-set="${esc(cur)}">${esc(cur)}</button>`:`<button type="button" class="btn pri" id="sg-keep">נכון, הבא</button>`}
    ${others.map(o=>`<button type="button" class="btn" data-set="${esc(o)}">${esc(o)}</button>`).join("")}
    <button type="button" class="btn" id="sg-other">אולפן אחר...</button>${sgTab===1?`<button type="button" class="btn" id="sg-skip">לא יודע</button>`:`<button type="button" class="btn" data-set="">בלי אולפן</button>`}</div></article>`;
   const st=$("#sg-st"),save=async studio=>{st.textContent="שומר...";
    try{await call({action:"editMany",items:[{key:p.okey,fields:{studio}}]});OV[p.okey]=Object.assign(OV[p.okey]||{},{studio});if(!studio)delete OV[p.okey].studio;p.studio=studio;p.edited=true;if(sgTab===1)x.done=true;else sgI++;
     st.textContent=studio?`נשמר: ${studio} ל${p.title}. באתר זה יופיע תוך דקה-שתיים.`:`האולפן של ${p.title} הוסר.`;sgDraw();$("#sg-tt")&&$("#sg-tt").focus()}
    catch(c){if(c===401){login();return}st.textContent="השמירה נכשלה. נסו שוב."}};
   box.querySelectorAll("[data-set]").forEach(b=>b.addEventListener("click",()=>save(b.dataset.set)));
   $("#sg-other").addEventListener("click",()=>{const v=prompt("איזה אולפן?",cur);if(v&&v.trim())save(v.trim())});
   const sk=$("#sg-skip");if(sk)sk.addEventListener("click",()=>{skip.add(p.okey);try{localStorage.setItem("sg-skip",JSON.stringify([...skip]))}catch(e){}st.textContent="דילגתי. ההצעה לא תוצג שוב במכשיר הזה.";sgDraw()});
   const kp=$("#sg-keep");if(kp)kp.addEventListener("click",()=>{sgI++;sgDraw()});
   $("#sg-prev").addEventListener("click",()=>{sgI--;sgDraw()});$("#sg-next").addEventListener("click",()=>{sgI++;sgDraw()})};
  $("#sg-t1").addEventListener("click",()=>{sgTab=1;sgI=0;sgDraw()});$("#sg-t2").addEventListener("click",()=>{sgTab=2;sgI=0;sgDraw()});
  sgDraw();
  $("#out").addEventListener("click",()=>{try{localStorage.removeItem("ed-admin")}catch(e){}pw="";login()})};
 if(pw)call({action:"check"}).then(panel,login);else login();
}
(function(){const lb=$("#lb"),im=$("#lb-img");let back=null,y0=null;
 document.addEventListener("click",e=>{const z=e.target.closest("[data-zoom]");if(!z)return;back=z;z.classList.toggle("nofv",e.detail>0)/* opened by a tap: no focus ring on it after closing (Elior 24.12) */;im.src=z.dataset.zoom;im.alt=z.dataset.alt||"";lb.showModal();lb.focus()});
 const close=()=>{if(lb.open)lb.close()};
 $("#lb-x").addEventListener("click",close);
 lb.addEventListener("click",e=>{if(e.target===lb)close()});
 lb.addEventListener("close",()=>{im.removeAttribute("src");if(back)back.focus()});
 lb.addEventListener("touchstart",e=>{y0=e.touches.length===1?e.touches[0].clientY:null},{passive:true});
 lb.addEventListener("touchend",e=>{if(y0!==null&&e.changedTouches[0].clientY-y0>90)close();y0=null});
 window.addEventListener("popstate",close);
})();
init();

// every voice: the busiest first, or all of them by letter; the search box filters the cards as you type
function voices(prm){const az=prm.get("v")==="az",cnt=new Map(),yr=+prm.get("y")||0,ys=new Map();
 /* a year (Elior 31.12, ice's "מדבבים מובילים 2025"): only productions DUBBED that year (cdy0, the credit's own dub year) */
 for(const [n,L] of people){const s=new Set();for(const x of L){if(!VOICE.includes(x.k))continue;const y=cdy0(x);if(y)ys.set(y,(ys.get(y)||0)+1);if(!yr||y===yr)s.add(x.p)}if(s.size)cnt.set(n,s.size)}
 const YRS=[...ys.keys()].filter(y=>y>=1950&&y<=new Date().getFullYear()+1).sort((a,b)=>b-a),q2=(v,y)=>"/voices"+((v||y)?"?"+[v?"v=az":"",y?"y="+y:""].filter(Boolean).join("&"):"");
 const L=[...cnt],card=([n,c])=>`<a class="tile av-on" href="${nl(n)}" data-n="${esc(n)}">${av(n)}<div style="display:flex;flex-direction:column;gap:2px;min-width:0"><span class="nm">${esc(n)}</span><span class="rl">${c} הפקות</span></div></a>`;
 let body;
 if(!az)body=`<div class="grid" id="vl">${L.sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],"he")).slice(0,60).map(card).join("")}</div><p class="muted">60 הפעילים ביותר${yr?` ב-${yr}, לפי מספר ההפקות שדובבו באותה שנה`:""}. את כולם אפשר לראות <a href="${q2(1,yr)}">לפי א'-ב'</a>, או לחפש לפי שם.</p>`;
 else{const g=new Map();for(const x of L.sort((a,b)=>a[0].localeCompare(b[0],"he"))){const k=/[\u05d0-\u05ea]/.test(x[0][0])?x[0][0]:"#";if(!g.has(k))g.set(k,[]);g.get(k).push(x)}
  body=`<nav class="chips" aria-label="קפיצה לאות">${[...g.keys()].map(k=>`<a class="chip" href="#l-${k==="#"?"x":k}">${k}</a>`).join("")}</nav><div id="vl">${[...g].map(([k,xs])=>`<section class="sec" id="l-${k==="#"?"x":k}"><h2>${k}</h2><div class="grid">${xs.map(card).join("")}</div></section>`).join("")}</div>`}
 render(`<div class="stack"><h1>מדבבים${yr?` ב-${yr}`:""} <span class="muted" style="font-size:1rem;font-weight:400">(${L.length.toLocaleString("he")})</span></h1>
 <label><span class="vh">חיפוש מדבב לפי שם</span><input type="search" id="vq" placeholder="חיפוש לפי שם" autocomplete="off"></label>
 <div role="group" aria-label="סדר הרשימה" class="chips"><button type="button" class="chip" aria-pressed="${!az}" onclick="go('${q2(0,yr)}')">הכי פעילים</button><button type="button" class="chip" aria-pressed="${az}" onclick="go('${q2(1,yr)}')">לפי א'-ב'</button></div>
 <label class="vy"><span>שנה</span> <select id="vy"><option value="">כל השנים</option>${YRS.map(y=>`<option value="${y}"${y===yr?" selected":""}>${y}</option>`).join("")}</select></label>
 ${body}<p id="vq-st" class="sr" role="status"></p></div>`,yr?`מדבבים ב-${yr}`:"מדבבים");
 $("#vy").addEventListener("change",e=>go(q2(az,+e.target.value||0)));
 const q=$("#vq");q.addEventListener("input",()=>{const k=tkey(q.value);
  if(k&&!az){const box=$("#vl");box.innerHTML=L.filter(([n])=>tkey(n).includes(k)).sort((a,b)=>b[1]-a[1]).slice(0,60).map(card).join("")}
  else if(!k&&!az){$("#vl").innerHTML=L.sort((a,b)=>b[1]-a[1]).slice(0,60).map(card).join("")}
  else document.querySelectorAll("#vl [data-n]").forEach(e=>e.hidden=!!k&&!tkey(e.dataset.n).includes(k));
  const n=az?document.querySelectorAll("#vl [data-n]:not([hidden])").length:$("#vl").children.length;$("#vq-st").textContent=k?`${n} תוצאות`:""})}
/* phone keyboard: the suggestions list fits the part of the screen above the keyboard and scrolls, and the logo row
   steps aside while typing so more suggestions show (Elior 25.12: only the first one showed above the keyboard) */
(()=>{const inp=document.getElementById("q"),box=document.getElementById("sug"),vv=window.visualViewport;if(!inp||!box)return;
 const fit=()=>{if(!vv){box.style.maxHeight="";return}const top=box.getBoundingClientRect().top;const h=vv.height+vv.offsetTop-top-10;box.style.maxHeight=Math.max(120,h)+"px"};
 const narrow=()=>matchMedia("(max-width:700px)").matches;
 inp.addEventListener("focus",()=>{if(narrow()){document.body.classList.add("qf");scrollTo(0,0)}requestAnimationFrame(fit)});
 inp.addEventListener("blur",()=>setTimeout(()=>{if(document.activeElement!==inp)document.body.classList.remove("qf")},200));
 if(vv){vv.addEventListener("resize",fit);vv.addEventListener("scroll",fit)}
 new MutationObserver(()=>{if(!box.hidden)fit()}).observe(box,{attributes:true,attributeFilter:["hidden"],childList:true})})();

/* a title's poster shows at once in the size the cards already loaded, then the bigger copy replaces it when it's in
   (Elior 25.12: the poster popped in a moment after the page) */
document.addEventListener("load",e=>{const i=e.target;if(i.tagName!=="IMG"||!i.dataset.hi)return;const u=i.dataset.hi;delete i.dataset.hi;const b=new Image();b.referrerPolicy="no-referrer";b.onload=()=>{i.src=u};b.src=u},true);

/* a trailer / opening playing on the page pauses once it is scrolled out of view (Elior 26.12); it doesn't start again by itself.
   Through each player's own library (YouTube IFrame API, Vimeo player.js), loaded only when a page has such a video */
(()=>{if(!("IntersectionObserver" in window))return;const P=new WeakMap(),seen=new WeakSet(),lib={};
 const load=(k,src,ready)=>lib[k]||(lib[k]=new Promise(res=>{if(ready())return res();if(k==="yt"){const o=window.onYouTubeIframeAPIReady;window.onYouTubeIframeAPIReady=()=>{o&&o();res()}}const s=document.createElement("script");s.src=src;s.async=true;if(k!=="yt")s.onload=()=>res();document.head.appendChild(s)}));
 const hook=f=>{if(P.has(f))return P.get(f);let pr=null;if(f.tagName==="VIDEO")pr=Promise.resolve(()=>f.pause());else 
  if(/youtube/.test(f.src))pr=load("yt","https://www.youtube.com/iframe_api",()=>window.YT&&YT.Player).then(()=>new Promise(r=>{const pl=new YT.Player(f,{events:{onReady:()=>r(()=>pl.pauseVideo())}})}));
  else if(/vimeo/.test(f.src))pr=load("vm","https://player.vimeo.com/api/player.js",()=>window.Vimeo&&Vimeo.Player).then(()=>{const pl=new Vimeo.Player(f);return()=>pl.pause().catch(()=>{})});
  if(pr)P.set(f,pr.catch(()=>null));return P.get(f)};
 const io=new IntersectionObserver(es=>{for(const e of es){const f=e.target;if(e.intersectionRatio>=.3){hook(f)}else if(P.has(f))P.get(f).then(pause=>pause&&pause())}},{threshold:[0,.3]});
 const scan=()=>{if(!document||!document.querySelectorAll)return;document.querySelectorAll(".trailer iframe,.trailer video").forEach(f=>{if(!seen.has(f)){seen.add(f);io.observe(f)}})};
 new MutationObserver(scan).observe(document.documentElement,{childList:true,subtree:true});scan()})();

/* ===== accessibility menu, "עוד" menu, legal pages (Elior 27.12) ===== */
const A11Y_KEYS=["hc","light","ul","font","lh","still"];
function a11yGet(){try{return JSON.parse(localStorage.getItem("ed-a11y")||"null")}catch(e){return null}}
function a11yNow(){const d=document.documentElement,a={fs:d.classList.contains("a-fs2")?2:d.classList.contains("a-fs1")?1:0};A11Y_KEYS.forEach(k=>{if(d.classList.contains("a-"+k))a[k]=1});return a}
function a11ySet(a,say){const d=document.documentElement;d.classList.remove("a-fs1","a-fs2");if(a.fs)d.classList.add("a-fs"+a.fs);A11Y_KEYS.forEach(k=>d.classList.toggle("a-"+k,!!a[k]));try{localStorage.setItem("ed-a11y",JSON.stringify(a))}catch(e){}
 a11ySync();if(say){const st=document.getElementById("a11y-st");if(st)st.textContent=say}
 if(a.still)document.querySelectorAll("video").forEach(v=>{try{v.pause()}catch(e){}});
 const tc=document.querySelector('meta[name="theme-color"]');if(tc)tc.content=a.light?"#ffffff":"#16171B"}
/* apply the saved choices also here: pages built before the menu existed lack the early script */
(function(){const d=document.documentElement;let a=a11yGet();if(!a)return;if(a.fs&&!d.classList.contains("a-fs"+a.fs))d.classList.add("a-fs"+a.fs);A11Y_KEYS.forEach(k=>{if(a[k])d.classList.add("a-"+k)})})();
function a11ySync(){const a=a11yNow();document.querySelectorAll(".a11y-t").forEach(b=>b.setAttribute("aria-pressed",a[b.dataset.a]?"true":"false"));document.querySelectorAll('input[name="a-fs"]').forEach(r=>r.checked=+r.value===(a.fs||0))}
(function(){const dlg=document.getElementById("a11y"),btn=document.getElementById("a11y-b"),mb=document.getElementById("more-b"),mn=document.getElementById("more");if(!dlg||!btn)return;
 let opener=btn;const openA=b=>{opener=b;a11ySync();if(dlg.showModal)dlg.showModal();else dlg.setAttribute("open","");closeMore()};
 btn.addEventListener("click",()=>openA(btn));document.getElementById("a11y-hb")?.addEventListener("click",e=>openA(e.currentTarget));
 document.getElementById("a11y-x").addEventListener("click",()=>dlg.close());
 dlg.addEventListener("click",e=>{if(e.target===dlg)dlg.close();if(e.target.closest(".a11y-links a"))dlg.close()});
 dlg.addEventListener("close",()=>(opener&&opener.offsetParent?opener:btn).focus());
 dlg.addEventListener("change",e=>{if(e.target.name==="a-fs"){const a=a11yNow();a.fs=+e.target.value;a11ySet(a,["טקסט רגיל","טקסט גדול","טקסט גדול מאוד"][a.fs])}});
 dlg.addEventListener("click",e=>{const t=e.target.closest(".a11y-t");if(!t)return;const a=a11yNow(),k=t.dataset.a;a[k]=a[k]?0:1;if(k==="light"&&a.light)a.hc=a.hc;a11ySet(a,t.textContent+(a[k]?" פעיל":" כבוי"))});
 document.getElementById("a11y-r").addEventListener("click",()=>a11ySet({fs:0},"ההגדרות אופסו"));
 const closeMore=()=>{if(mn&&!mn.hidden){mn.hidden=true;mb.setAttribute("aria-expanded","false")}};
 if(mb)mb.addEventListener("click",e=>{e.stopPropagation();const open=mn.hidden;mn.hidden=!open;mb.setAttribute("aria-expanded",open?"true":"false");if(open){const f=mn.querySelector("a");f&&f.focus()}});
 document.addEventListener("click",e=>{if(!e.target.closest(".hb"))closeMore();else if(e.target.closest(".more a"))closeMore()});
 document.addEventListener("keydown",e=>{if(e.key==="Escape"&&mn&&!mn.hidden){closeMore();mb.focus()}});
 window.closeMore=closeMore;
})();
function fixA11y(prm){const from=prm.get("from")||"";
 render(`<div class="stack"><h1>דיווח על בעיית נגישות</h1>
 <p class="muted" style="margin:0">נתקלתם בחלק באתר שלא נוח או לא אפשרי להשתמש בו? ספרו לנו ונתקן.</p>
 <form id="fxa" class="card stack" novalidate>
 <label>באיזה דף? (כתובת או שם הכותר)<input id="fa-page" name="page" required value="${esc(from)}"></label>
 <label>מה הבעיה?<textarea id="fa-note" name="note" required></textarea></label>
 <label>במה השתמשתם? (לא חובה, למשל קורא מסך, מקלדת, הגדלה)<input id="fa-tool" name="tool"></label>
 <input name="site" tabindex="-1" autocomplete="off" aria-hidden="true" class="vh">
 <button class="btn pri" type="submit">שליחה</button>
 <p id="fas" role="status" class="muted"></p></form></div>`,"דיווח על בעיית נגישות");
 $("#fxa").addEventListener("submit",async e=>{e.preventDefault();const form=e.currentTarget,st=$("#fas");const f=Object.fromEntries(new FormData(form));
  if(!f.page.trim()||!f.note.trim()){st.textContent="צריך למלא את הדף ואת הבעיה.";(f.page.trim()?$("#fa-note"):$("#fa-page")).focus();return}
  st.textContent="שולח...";
  try{const r=await fetch("/api/suggest",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({title:("נגישות: "+f.page).slice(0,200),name:"בעיית נגישות",role:(f.tool||"").slice(0,200),url:"",note:f.note.slice(0,1000),prod:null,site:f.site||""})});
   if(!r.ok)throw new Error(r.status);form.reset();st.textContent="תודה! הדיווח נשלח, ונטפל בו בהקדם."}
  catch(err){st.textContent="השליחה נכשלה. נסו שוב מאוחר יותר."}})}
function legal(kind){const upd="27 בדצמבר 2026";const L={
 accessibility:["הצהרת נגישות",`<p>אנחנו רוצים שכל אחד ואחת יוכלו להשתמש באקודאב, כולל אנשים עם מוגבלות. האתר נבנה מההתחלה כך שיהיה נגיש, ואנחנו ממשיכים לשפר אותו.</p>
 <h2>לפי מה הונגש האתר</h2><p>האתר הותאם לפי התקן הישראלי ת"י 5568, המבוסס על הנחיות WCAG, ברמה AA, ולפי תקנות שוויון זכויות לאנשים עם מוגבלות (התאמות נגישות לשירות), התשע"ג-2013.</p>
 <h2>מה עשינו באתר</h2><ul>
 <li>מבנה כותרות ואזורים ברור, שקוראי מסך מזהים.</li>
 <li>תיאור לכל כפתור, תמונה וקישור, כולל תמונות של מדבבים ודמויות.</li>
 <li>אפשר לנווט בכל האתר במקלדת, עם סימון ברור של המקום הנוכחי, וקישור "דלג לתוכן" בתחילת כל דף.</li>
 <li>ניגודיות צבעים גבוהה, ומידע שלא מועבר רק בצבע.</li>
 <li>כפתורים גדולים ונוחים לנגיעה בטלפון.</li>
 <li>האתר מתאים את עצמו להגדלת טקסט, ולהגדרות "הפחתת תנועה" ו"הגברת ניגודיות" של הטלפון או המחשב.</li>
 <li>סרטונים לא מתחילים לבד, ונעצרים כשגוללים מהם.</li>
 <li>האתר בנוי לעבודה עם קוראי מסך, ונבדק בדפדפנים Safari ו-Chrome, בטלפון ובמחשב.</li></ul>
 <h2>תפריט הנגישות</h2><p>בכל דף יש כפתור נגישות עגול וכחול בפינה השמאלית התחתונה של המסך. אפשר לבחור בו: גודל טקסט, ניגודיות גבוהה, מצב בהיר, קו מתחת לקישורים, גופן קריא, מרווח שורות גדול ועצירת תנועה. הבחירות נשמרות בדפדפן לביקור הבא.</p>
 <h2>מה עוד לא מושלם</h2><ul>
 <li>סרטונים מיוטיוב ומפייסבוק מוצגים בנגן של אותם אתרים, והנגישות שלהם תלויה בהם.</li>
 <li>חלק מהכרזות כוללות טקסט שמופיע רק בתמונה. שם הכותר ופרטיו מופיעים תמיד גם כטקסט בדף.</li>
 <li>אין כתוביות לפתיחים, כי הם שירים מדובבים. מילות השיר עצמן מוגנות בזכויות יוצרים.</li></ul>
 <p>אם נתקלתם בבעיה, נשמח לדעת ולתקן.</p>
 <h2>פנייה בנושא נגישות</h2><p>אפשר לפנות אלינו בכל בעיה או הצעה דרך <a href="/fix?a=1">טופס הדיווח על בעיית נגישות</a>. נחזור ונטפל בהקדם.</p>
 <p class="muted">ההצהרה עודכנה ב-${upd}.</p>`],
 privacy:["מדיניות פרטיות",`<p>אקודאב הוא מאגר מידע על הדיבוב העברי. אין באתר הרשמה, חשבונות משתמשים או מכירה, ואנחנו אוספים כמה שפחות מידע.</p>
 <h2>מה נאסף</h2><ul>
 <li><b>ספירת ביקורים:</b> אנחנו סופרים כמה פעמים נצפה כל דף, דרך שירות הסטטיסטיקה של Vercel, שמארחת את האתר. הספירה בלי עוגיות (cookies), בלי לזהות אתכם, ומילות החיפוש שלכם לא נשמרות.</li>
 <li><b>טופס הדיווח:</b> מה שכתבתם בטופס (כותר, שם, הערה, קישור) נשמר כדי שנוכל לבדוק ולעדכן את האתר. הטופס לא מבקש שם, טלפון או אימייל שלכם, ולכן אל תכתבו בו פרטים אישיים.</li>
 <li><b>הגדרות שנשמרות אצלכם:</b> הגדרות הנגישות נשמרות רק בדפדפן שלכם, ולא נשלחות אלינו.</li>
 <li><b>רישומים טכניים:</b> כמו בכל אתר, שרתי האחסון (Vercel ו-GitHub) רושמים באופן אוטומטי פרטים טכניים כמו כתובת IP וסוג הדפדפן, לצורך תפעול ואבטחה.</li></ul>
 <h2>תוכן מאתרים אחרים</h2><p>חלק מהסרטונים באתר מוצגים מיוטיוב ומפייסבוק. כשמפעילים אותם, אותם אתרים עשויים לשמור עוגיות ולאסוף מידע לפי המדיניות שלהם. כרזות ותמונות נטענות גם משירותים חיצוניים כמו TMDB.</p>
 <h2>שימוש במידע</h2><p>אנחנו לא מוכרים מידע, לא משתמשים בו לפרסום ולא מעבירים אותו לאחרים, מלבד שירותי האחסון שהאתר פועל עליהם.</p>
 <h2>פנייה</h2><p>לכל שאלה או בקשה בנושא פרטיות, כולל בקשה למחוק דיווח ששלחתם, אפשר לכתוב לנו דרך <a href="/fix">טופס הדיווח</a>.</p>
 <p class="muted">עודכן ב-${upd}.</p>`],
 terms:["תנאי שימוש",`<p>השימוש באקודאב חינמי ופתוח לכולם. כשאתם משתמשים באתר, אתם מסכימים לתנאים האלה.</p>
 <h2>המידע באתר</h2><ul>
 <li>הקרדיטים נאספו ממקורות פומביים, מקרדיטים של ההפקות עצמן ומדיווחים של הגולשים. אנחנו עושים כמיטב יכולתנו לדייק, אבל ייתכנו טעויות או חוסרים, והמידע ניתן כמו שהוא.</li>
 <li>אם מצאתם טעות, או שאתם מופיעים באתר ורוצים לתקן או להסיר פרט, כתבו לנו ב<a href="/fix">טופס הדיווח</a>.</li></ul>
 <h2>תמונות, כרזות וסרטונים</h2><p>כרזות, תמונות וסרטונים שייכים לבעלי הזכויות שלהם, ומוצגים כדי לזהות את ההפקות והאנשים. אם אתם בעלי זכויות ורוצים שנסיר משהו, כתבו לנו ונסיר.</p>
 <h2>שימוש בתוכן</h2><ul>
 <li>אפשר לשתף קישורים לכל דף באתר.</li>
 <li>חלק מהנתונים לקוחים מ-The Dubbing Database לפי רישיון CC BY-SA, ושימוש בהם כפוף לאותו רישיון.</li>
 <li>אין להעתיק את המאגר באופן אוטומטי או במלואו בלי אישור.</li></ul>
 <h2>קישורים לאתרים אחרים</h2><p>באתר יש קישורים לאתרים ושירותים חיצוניים. איננו אחראים לתוכן שלהם.</p>
 <h2>שינויים</h2><p>ייתכן שנעדכן את התנאים מדי פעם. הנוסח העדכני תמיד יופיע בדף הזה.</p>
 <p class="muted">עודכן ב-${upd}.</p>`]};
 const [t,b]=L[kind];render(`<div class="stack legal"><h1>${t}</h1><section class="card stack">${b}</section></div>`,t)}

/* Follow (Elior 27.12, design ב+ג): a bell beside a voice's / title's name; the header's bell opens "המעקב שלי"
   with what changed on the site (public/feed.json, built by scripts/build_feed.cjs). Kept on this device (localStorage "ed-follow");
   Google sign-in, e-mail and phone alerts come later. */
const FOL={get(){try{return JSON.parse(localStorage.getItem("ed-follow"))||{n:{},t:{},seen:""}}catch(e){return{n:{},t:{},seen:""}}},
 set(o){try{localStorage.setItem("ed-follow",JSON.stringify(o))}catch(e){}},
 has(k,id){const o=FOL.get();return !!(o[k]&&o[k][id])},
 count(){const o=FOL.get();return Object.keys(o.n||{}).length+Object.keys(o.t||{}).length}};
const BELL=on=>`<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="${on?"currentColor":"none"}" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9"/><path d="M10 20a2.2 2.2 0 0 0 4 0"/></svg>`;
function folIn(on){return on?`<span aria-hidden="true">✓</span> במעקב`:`${BELL(0)} עקוב`}
function folBtn(k,id,label){const on=FOL.has(k,id),nm=label||id;return `<button type="button" class="btn fol" data-fol="${k}" data-id="${esc(id)}" data-nm="${esc(nm)}" aria-pressed="${on}" aria-label="${on?"במעקב: ":"מעקב אחרי "}${esc(nm)}">${folIn(on)}</button>`}
let FEED=null,FEEDP=null;
function feedLoad(){if(FEED)return Promise.resolve(FEED);if(!FEEDP)FEEDP=fetch(RAW+"feed.json?t="+FRESH()).then(r=>r.ok?r.json():{ev:[]}).catch(()=>({ev:[]})).then(f=>(FEED=f));return FEEDP}
function folEvents(){const o=FOL.get(),ev=(FEED&&FEED.ev)||[];return ev.filter(e=>(e.n&&o.n[e.n]&&e.d>=o.n[e.n].slice(0,10))||(o.t[e.k]&&e.d>=o.t[e.k].slice(0,10)))}
function folBadge(){const o=FOL.get(),n=new Set(folEvents().filter(e=>!o.seen||e.d>o.seen.slice(0,10)).map(e=>e.d+e.k)).size,cur=location.pathname==="/follow";
 document.querySelectorAll(".fol-n").forEach(b=>{b.textContent=n>9?"9+":n;b.hidden=!n});
 document.querySelectorAll("#fol-b,.nfol").forEach(a=>{a.setAttribute("aria-label",n?`המעקב שלי, ${n} עדכונים חדשים`:"המעקב שלי");cur?a.setAttribute("aria-current","page"):a.removeAttribute("aria-current")})}
document.addEventListener("click",e=>{const b=e.target.closest(".fol");if(!b)return;const o=FOL.get(),k=b.dataset.fol,id=b.dataset.id,nm=b.dataset.nm;
 const first=!FOL.count();o[k]=o[k]||{};const on=!o[k][id];if(on)o[k][id]=new Date().toISOString();else delete o[k][id];FOL.set(o);
 document.querySelectorAll(`.fol[data-fol="${k}"]`).forEach(x=>{if(x.dataset.id!==id)return;x.setAttribute("aria-pressed",on);x.setAttribute("aria-label",(on?"במעקב: ":"מעקב אחרי ")+nm);x.innerHTML=folIn(on)});
 const st=document.getElementById("fol-st");if(st)st.textContent=on?`עכשיו במעקב: ${nm}.`+(first?" העדכונים יופיעו בכפתור מעקב בראש הדף.":""):`המעקב אחרי ${nm} הופסק.`;
 if(on&&first){const t=b.closest(".fol-row");if(t&&!t.nextElementSibling?.classList.contains("fol-tip"))t.insertAdjacentHTML("afterend",`<p class="fol-tip muted">נשמר במכשיר הזה. כל מה שחדש יופיע בכפתור <b>מעקב</b> בראש הדף.</p>`)}
 if(location.pathname==="/follow"&&!on){const r=b.closest(".row");if(r)r.remove()}
 {const c=document.getElementById("fol-cnt");if(c)c.textContent=FOL.count()}/* the count in "במעקב (n)" right away (Kobi 28.12) */
 folBadge()});
function follow(prm){const tab=prm.get("tab")==="list"?"list":"up",o=FOL.get(),cnt=FOL.count();
 const head=`<h1>המעקב שלי</h1><div class="seg fol-seg" role="group" aria-label="תצוגה"><a class="btn" href="/follow" aria-current="${tab==="up"?"page":"false"}">עדכונים</a><a class="btn" href="/follow?tab=list" aria-current="${tab==="list"?"page":"false"}">במעקב (<span id="fol-cnt">${cnt}</span>)</a></div>`;
 const byK=k=>P.find(p=>p.okey===k);
 if(tab==="list"){const T=Object.keys(o.t).map(byK).filter(Boolean),Nn=Object.keys(o.n).filter(n=>people.has(n));
  return render(`<div class="stack">${head}${cnt?`<div class="rows">${Nn.map(n=>`<div class="row"><div class="rowl">${av(n)}<div class="l"><a class="t" href="${nl(n)}">${esc(n)}</a><span class="s">מדבב או איש צוות</span></div></div>${folBtn("n",n)}</div>`).join("")}${T.map(p=>`<div class="row"><div class="rowl">${pst(p,1)}<div class="l"><span class="t">${prodLink(p)}</span><span class="s">${prodSub(p)}</span></div></div>${folBtn("t",p.okey,p.title)}</div>`).join("")}</div>`:`<p class="muted">עוד אין כלום במעקב. בדף של מדבב או של כותר יש כפתור "עקוב".</p>`}</div>`,"המעקב שלי")}
 render(`<div class="stack">${head}<div id="fol-list"><p class="muted">טוען…</p></div></div>`,"המעקב שלי");
 feedLoad().then(()=>{const box=document.getElementById("fol-list");if(!box)return;const seen=o.seen||"";
  const g=new Map();for(const e of folEvents()){const id=e.d+"|"+e.k;if(!g.has(id))g.set(id,{d:e.d,k:e.k,ev:[]});g.get(id).ev.push(e)}
  const L=[...g.values()].sort((a,b)=>a.d<b.d?1:a.d>b.d?-1:0).slice(0,150);
  const ago=d=>{const n=Math.round((Date.parse(new Date().toISOString().slice(0,10))-Date.parse(d))/864e5);return n<=0?"היום":n===1?"אתמול":n===2?"שלשום":n<7?`לפני ${n} ימים`:new Date(d).toLocaleDateString("he-IL",{day:"numeric",month:"long"})};
  const line=x=>{const cr=x.ev.filter(e=>e.e==="cr"),parts=[];if(x.ev.some(e=>e.e==="tt"))parts.push("כותר חדש באתר");
   if(cr.length===1){const e=cr[0];parts.push(`קרדיט חדש ל<a href="${nl(e.n)}">${esc(e.n)}</a>${e.r?" - "+esc(e.r):""}`)}else if(cr.length){const nm=[...new Set(cr.map(e=>e.n))];parts.push(nm.length<=3?`קרדיטים חדשים: ${nm.map(n=>`<a href="${nl(n)}">${esc(n)}</a>`).join(", ")}`:`${nm.length} שמות נוספו לקרדיטים`)}
   if(x.ev.some(e=>e.e==="op"))parts.push("פתיח מדובב עלה");return parts.join(" · ")};
  box.innerHTML=cnt?(L.length?`<div class="rows">${L.map(x=>{const p=byK(x.k);if(!p)return"";const nw=!seen||x.d>seen.slice(0,10);return `<div class="row"><div class="rowl">${pst(p,1)}<div class="l"><span class="s fol-d">${nw?`<b class="fol-new">חדש</b> · `:""}${ago(x.d)}</span><span class="t">${prodLink(p)}</span><span class="s">${line(x)}</span></div></div></div>`}).join("")}</div>`:`<p class="muted">אין עדכונים חדשים במה שבמעקב. כשיתווסף משהו, הוא יופיע כאן.</p>`):`<p class="muted">עוד אין כלום במעקב. בדף של מדבב או של כותר יש כפתור "עקוב" - לחיצה עליו מוסיפה אותו לכאן.</p>`;
  o.seen=new Date().toISOString();FOL.set(o);folBadge()})}
READY.then(()=>setTimeout(meNav,300));feedLoad().then(folBadge);addEventListener("popstate",()=>setTimeout(folBadge,50));document.addEventListener("click",e=>{if(e.target.closest("a[href]"))setTimeout(folBadge,80)});

/* the accessibility button goes see-through while scrolling and comes back when the page stops (27.12) */
(function(){const b=document.getElementById("a11y-b");if(!b)return;let t;addEventListener("scroll",()=>{b.classList.add("scr");clearTimeout(t);t=setTimeout(()=>b.classList.remove("scr"),700)},{passive:true})})();
/* floating tab bar: lens under the current tab, drag across to switch */
(()=>{const nav=document.querySelector("nav.tabs");if(!nav)return;const L=document.createElement("i");L.className="tb-lens";L.setAttribute("aria-hidden","true");nav.prepend(L);
const A=()=>[...nav.querySelectorAll("a")];const put=a=>{if(!a){L.style.opacity=0;return}L.style.opacity="";const g=8,W=nav.clientWidth,l=Math.max(3,a.offsetLeft-g),r=Math.min(W-3,a.offsetLeft+a.offsetWidth+g);L.style.left=l+"px";L.style.width=(r-l)+"px"};
const sync=()=>{if(!drag)put(A().find(a=>a.getAttribute("aria-current")==="page"))};
new MutationObserver(sync).observe(nav,{subtree:true,attributes:true,attributeFilter:["aria-current"]});addEventListener("resize",sync);
requestAnimationFrame(()=>{sync();requestAnimationFrame(()=>nav.classList.add("tb-ready"))});
let drag=null,hot=null,eat=false;const at=x=>A().find(a=>{const r=a.getBoundingClientRect();return x>=r.left&&x<r.right});
const setHot=a=>{if(hot===a)return;hot&&hot.classList.remove("tb-hot");hot=a;a&&a.classList.add("tb-hot")};
const DBG=/[?&]tbdbg/.test(location.search);let dbx=null;const log=m=>{if(!DBG)return;if(!dbx){dbx=document.createElement("pre");dbx.style.cssText="position:fixed;top:0;left:0;right:0;z-index:99;background:#000c;color:#0f0;font:12px monospace;max-height:40vh;overflow:auto;margin:0;padding:6px;direction:ltr";document.body.append(dbx)}dbx.textContent=(m+"\n"+dbx.textContent).slice(0,1500)};log("tb v3 ready - swipe on the bar");
const move=(x,y)=>{if(!drag)return false;const dx=x-drag.x;
 if(!drag.on){if(Math.abs(dx)<6)return true;if(Math.abs(y-drag.y)>Math.abs(dx)*1.5){log("vertical");drag=null;return false}drag.on=true;nav.classList.add("tb-drag")}
 const r=nav.getBoundingClientRect(),w=A()[0].offsetWidth+16,l=Math.max(r.left+3,Math.min(r.right-3-w,x-w/2));L.style.left=(l-r.left)+"px";L.style.width=w+"px";setHot(at(x)||hot);return true};
const end=()=>{if(!drag)return;const was=drag.on,go=hot;log("end on="+was+" go="+(go&&go.getAttribute("href")));drag=null;nav.classList.remove("tb-drag");setHot(null);
 if(!was)return;eat=true;setTimeout(()=>eat=false,500);if(go&&go.getAttribute("aria-current")!=="page"){put(go);go.click()}else sync()};
const start=(x,y,k)=>{drag={x,y,on:false,k};log("start "+k+" "+Math.round(x))};
nav.addEventListener("touchstart",e=>{if(e.touches.length!==1){drag=null;return}const t=e.touches[0];start(t.clientX,t.clientY,"touch")},{passive:true});
addEventListener("touchmove",e=>{if(!drag||drag.k!=="touch")return;const t=e.touches[0];if(!t)return;if(move(t.clientX,t.clientY)&&e.cancelable)e.preventDefault();log("move "+Math.round(t.clientX)+" c="+e.cancelable)},{passive:false});
addEventListener("touchend",e=>{if(!drag||drag.k!=="touch")return;if(drag.on&&e.cancelable)e.preventDefault();end()},{passive:false});
addEventListener("touchcancel",()=>{if(!drag||drag.k!=="touch")return;log("cancel");end()});
nav.addEventListener("pointerdown",e=>{if(e.pointerType!=="touch"&&e.pointerType!=="pen")return;if(drag)return;start(e.clientX,e.clientY,"ptr")});
addEventListener("pointermove",e=>{if(drag&&drag.k==="ptr")move(e.clientX,e.clientY)});
addEventListener("pointerup",()=>{if(drag&&drag.k==="ptr")end()});addEventListener("pointercancel",()=>{if(drag&&drag.k==="ptr"){log("pcancel");end()}});
nav.addEventListener("click",e=>{if(eat&&e.isTrusted){e.preventDefault();e.stopPropagation()}},true);
nav.addEventListener("contextmenu",e=>{if(drag&&drag.on)e.preventDefault()})})();

document.addEventListener("click",e=>{const b=e.target.closest(".st-all");if(!b)return;const open=b.getAttribute("aria-expanded")!=="true",g=document.getElementById("st-grid");[...g.children].forEach((a,i)=>{if(i>=12)a.hidden=!open});b.setAttribute("aria-expanded",String(open));b.textContent=open?"פחות אולפנים":`כל האולפנים (${b.dataset.n})`;if(open)g.children[12]?.focus()});
