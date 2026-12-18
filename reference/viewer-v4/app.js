/* The Living Film · app. Reads TOWER (content.js) and GROUP, LANGS, UI, TR, SUBS (study.js). */
const IMGV = {};   // pictures replaced while the page is open get a fresh address
const IMG = n => `img/${n}.jpg${IMGV[n] ? '?v=' + IMGV[n] : ''}`;
const fmt = s => { s=Math.max(0,Math.floor(s)); return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`; };
const F = TOWER;
const CARDS = [...F.cards].sort((a,b)=>a.t-b.t);
const CARD = Object.fromEntries(CARDS.map(c=>[c.id,c]));
const ico = {
  play:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l13-7.5z"/></svg>',
  pause:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>',
  back:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M15 5l-7 7 7 7"/></svg>',
  fwd:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M9 5l7 7-7 7"/></svg>',
  r10:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 12a8 8 0 1 0 3-6.2M4 4v4h4"/></svg>',
  search:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>',
  book:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 5h6a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H4zM20 5h-6a3 3 0 0 0-3 3"/></svg>',
  globe:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18"/></svg>',
  home:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>',
  info:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.01"/></svg>',
  list:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h12v18l-6-4-6 4z"/></svg>',
  theatre:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="6" width="20" height="12" rx="2"/></svg>',
  full:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
  x:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  group:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="8" cy="9" r="3"/><circle cx="16" cy="9" r="3"/><path d="M2.5 19c.8-3 3-4.5 5.5-4.5s4.7 1.5 5.5 4.5M10.5 19c.8-3 3-4.5 5.5-4.5s4.7 1.5 5.5 4.5"/></svg>'
};

/* ---------- state ---------- */
/* An account holds profiles; each profile keeps its own place, saves and language */
const AC = { get(){ try{ return JSON.parse(localStorage.getItem('lfa')||'null') }catch(e){ return null } }, set(v){ try{ localStorage.setItem('lfa',JSON.stringify(v)) }catch(e){} } };
const ACC = AC.get() || { user:null, profiles:[], active:null, known:null };
const stateKey = () => 'lf5'+(ACC.user&&ACC.active?':'+ACC.active:'');
const store = { get(){ try{return JSON.parse(localStorage.getItem(stateKey())||'{}')}catch(e){return{}} }, set(v){ try{localStorage.setItem(stateKey(),JSON.stringify(v))}catch(e){} } };
const S = { view:'home', ftab:'about', ltab:'group', mtab:'stuff', playing:false, xtab:'scene', hot:true, cat:'scripture', rev:false, autoplay:false, article:null, kind:null, stack:[] };
function loadState(){ const v=store.get(); Object.assign(S,{ t:v.t??0, maxT:v.maxT||0, done:!!v.done, seen:v.seen||{}, tourOff:!!v.tourOff, lang:v.lang||'en', cc:v.cc??true, theatre:!!v.theatre, notify:v.notify||{films:true,study:false}, mylist:!!v.mylist,
  opened:new Set(v.opened||[]), read:new Set(v.read||[]), watched:new Set(v.watched||[]), saved:new Set(v.saved||[]), savedA:new Set(v.savedA||[]), quiz:v.quiz||{}, lesson:!!v.lesson }); }
const snapshot = () => ({t:S.t, maxT:S.maxT, done:S.done, seen:S.seen, tourOff:S.tourOff, lang:S.lang, cc:S.cc, theatre:S.theatre, notify:S.notify, mylist:S.mylist, opened:[...S.opened], read:[...S.read], watched:[...S.watched], saved:[...S.saved], savedA:[...S.savedA], quiz:S.quiz, lesson:S.lesson});
const persist = () => store.set(snapshot());
loadState();
const L = () => true;
const app = document.getElementById('app'), layer = document.getElementById('layer');

/* ---------- language helpers ---------- */
const u = k => ((UI[S.lang]||UI.en)[k] ?? UI.en[k] ?? k);
const uf = (k,v) => u(k).replace(/\{(\w+)\}/g,(_,x)=>v[x]);
const T = () => TR[S.lang];
const langOf = c => LANGS.find(l=>l.code===c);
const fTitle = () => T()?.title || F.title;
const fSyn = () => T()?.synopsis || F.synopsis;
const fLog = () => T()?.logline || F.logline;
const sTitle = s => T()?.scenes?.[sIdx(s)] || s.title;
const kLabel = k => T()?.kinds?.[k] || k;
const kPlural = k => T()?.kinds?.[k] || (k==='Person'?'People':k);
const cTitle = c => T()?.cards?.[c.id]?.[0] || c.title;
const cSub = c => T()?.cards?.[c.id]?.[1] || c.sub;
const aTitle = (k,a) => T()?.articles?.[k] || a.title;
const bT = (k,b,i) => T()?.back?.[k]?.[i] ?? [b.title,b.kind,b.desc][i];
const G = () => GROUP[S.lang] || GROUP.en;
// the complete approved translation of a card or article, when there is one (Scripture passages stay in the chosen Bible version)
const FT = (kind,id) => S.lang!=='en' ? T()?.full?.[kind]?.[id] || null : null;
const pick = (tr,en) => Array.isArray(en) ? (Array.isArray(tr)&&tr.length===en.length&&tr.every(Boolean) ? tr : en) : (tr || en);
const notEn = () => S.lang!=='en';

const thumb = c => c.thumb ? `<div class="th" style="background-image:url(${IMG(c.thumb.img)});background-size:${c.thumb.z||'cover'};background-position:${c.thumb.pos||'center'}"></div>` : `<div class="th" style="background-image:url(${IMG(shotAt(c.t).img)})"></div>`;
/* No spoilers while watching: the player only offers what the story has reached */
const isOpen = c => S.view!=='watch' || S.done || c.t<=S.maxT || S.opened.has(c.id);
const sceneOpen = s => true;
const sceneAt = t => { let s=F.scenes[0]; for (const x of F.scenes) if (t>=x.t) s=x; return s; };
const sIdx = s => F.scenes.indexOf(s);
const shotAt = t => { let s=F.shots[0]; for (const x of F.shots) if (t>=x.t) s=x; return s; };
const sceneEnd = s => (F.scenes[sIdx(s)+1]||{t:F.runtime}).t;
const cardsIn = s => CARDS.filter(c=>c.t>=s.t && c.t<sceneEnd(s));
const pct = () => Math.round(S.t/F.runtime*100);
let toastT; function toast(m){ const t=document.getElementById('toast'); t.textContent=m; t.hidden=false; clearTimeout(toastT); toastT=setTimeout(()=>{t.hidden=true},2000); }

/* ---------- navigation ---------- */
function go(view, opts={}, push=true){
  if(view!=='watch'&&document.fullscreenElement&&document.exitFullscreen) document.exitFullscreen();
  if (push && S.view!==view) S.stack.push({view:S.view, article:S.article, kind:S.kind, ltab:S.ltab});
  if (S.view==='watch'){ stopLoop(); stopFilm(); S.playing=false; persist(); }
  Object.assign(S, opts); S.view=view; closeLayer(); document.getElementById('mapx')?.remove(); document.body.classList.remove('mapopen');
  render(); window.scrollTo(0,0);
  app.classList.remove('fadein'); void app.offsetWidth; app.classList.add('fadein');
}
function goBack(){ const p=S.stack.pop(); if (p) go(p.view, {article:p.article, kind:p.kind, ltab:p.ltab}, false); else if (S.view!=='home') go('home',{},false); }
function setLang(code){ S.lang=code; persist(); closeLayer(); render(); }

const activeProfile = () => ACC.profiles.find(p=>p.id===ACC.active);
const avatar = (p,cls='') => `<span class="avatar ${cls}" style="--av:${AV[p.color%AV.length]}">${p.name.trim()[0].toUpperCase()}</span>`;
const AV=['#3E6FB0','#B0623E','#4E8F6B','#8A5FA8','#B0913E'];
const acctBtn = () => ACC.user&&activeProfile() ? `<button class="acbtn" id="acBtn" aria-label="${u('accountL')}">${avatar(activeProfile())}</button>` : `<button class="signbtn" data-go="signin">${u('signIn')}</button>`;
function topBar(){
  return `<header class="top wrap ${S.view==='film'?'float':''} ${['home','framework'].includes(S.view)?'nomobileicons':''}"><div class="brand"><button class="back" data-back aria-label="${u('back')}" ${S.stack.length&&S.view!=='home'?'':'hidden'}>${ico.back}</button><button class="brandbtn" data-go="home" aria-label="The First Century Genesis"><img src="logo/First-Century-Genesis-white.png" alt="The First Century Genesis" class="logo4"></button></div>
   <nav class="tabsbar" aria-label="Main"><button data-go="home" ${S.view==='home'?'aria-current="page"':''}>${u('home')}</button><button data-go="season" ${['season','sfilm'].includes(S.view)?'aria-current="page"':''}>${su('seasonTab')}</button><button data-go="mine" ${S.view==='mine'?'aria-current="page"':''}>${u('myStuff')}</button></nav>
   <div class="right"><button class="langbtn" data-lang aria-label="${u('language')}: ${langOf(S.lang).native}">${ico.globe}<span>${langOf(S.lang).native}</span></button>
   <button class="icon" data-search aria-label="${u('search')}">${ico.search}</button>${acctBtn()}</div></header>`;
}
/* Phone menu: Home plus the film's own tabs, always within thumb's reach */
function bottomBar(){
  if(S.view==='watch') return '';
  const item=(attr,icon,label,cur)=>`<button class="bb" ${attr} ${cur?'aria-current="page"':''}>${icon}<span>${label}</span></button>`;
  const inFilm=['film','article','study'].includes(S.view);
  const tabs=[['about',ico.info,'aboutTab'],['scenes',ico.play,'scenesTab'],['map',ICO_MAP,'mapL'],['read',ico.book,'readTab'],['group',ico.group,'groupStudy']];
  return `<nav class="bottombar" aria-label="Main">${item('data-go="home"',ico.home,u('home'),S.view==='home')}${inFilm
    ? tabs.map(([k,i,l])=>item(S.view==='film'?`data-ftab="${k}"`:`data-ftabgo="${k}"`,i,u(l),(S.view==='film'&&S.ftab===k)||(S.view==='study'&&k==='scenes'))).join('')
    : item('data-search',ico.search,u('search'))+item('data-lang',ico.globe,u('language'))+item('data-go="mine"',ico.list,u('myStuff'),S.view==='mine')}</nav>`;
}
const setGlow = c => document.documentElement.style.setProperty('--bg', c);
const viewGlow = () => S.view==='home'?HOME_GLOW:(['film','article','study'].includes(S.view)?F.glow:'#000000');
/* The chosen poster grows to fill the screen as the film page arrives */
function expandPoster(el){
  if(matchMedia('(prefers-reduced-motion:reduce)').matches){ go('film',{ftab:'about'}); return; }
  const r=el.getBoundingClientRect(), ov=document.createElement('div');
  ov.className='posterflip'; ov.style.cssText=`left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;background-image:url(${IMG(F.poster)})`;
  document.body.appendChild(ov); ov.getBoundingClientRect();
  Object.assign(ov.style,{left:'0',top:'0',width:'100vw',height:'82vh',borderRadius:'0'});
  setGlow(F.glow);
  setTimeout(()=>{ go('film',{ftab:'about'}); ov.style.opacity='0'; setTimeout(()=>ov.remove(),340); },440);
}
function render(){
  document.documentElement.lang = S.lang;
  const views={home:homeView, season:seasonView, sfilm:sfilmView, film:filmPage, watch:watchView, article:articleView, framework:frameworkView, mine:mineView, signin:signinView, who:whoView, study:studyView};
  const bare=['signin','who'].includes(S.view);
  document.body.classList.toggle('inwatch',S.view==='watch'); document.body.classList.toggle('theatre',S.view==='watch'&&S.theatre);
  setGlow(viewGlow());
  app.innerHTML = (bare?'':topBar()) + (views[S.view]||homeView)() + (bare?'':bottomBar());
  bind(); if (S.view==='watch') playerUI();
  const auto=S.autoplay; S.autoplay=false;
  runTour(()=>{ if(auto&&S.view==='watch'&&window.__setPlay) window.__setPlay(true); });
}

/* ---------- tiles ---------- */
const backTile = (k,b) => `<button class="tile" data-backstory="${k}"><div class="pic" style="background-image:url(${IMG(b.img)})"><span class="tag">${bT(k,b,1)}</span><span class="dur">${ico.play.replace('<svg','<svg width="11" height="11"')} ${b.dur}</span></div><h3>${bT(k,b,0)}</h3><p>${bT(k,b,2).slice(0,72)}…</p></button>`;
const artTile = (k,a) => `<button class="tile" data-article="${k}"><div class="pic" style="background-image:url(${IMG(a.img)})"><span class="tag">${u('articles')}</span><span class="dur">${a.mins} ${u('minRead')}</span></div><h3>${aTitle(k,a)}</h3>${S.read.has(k)?`<p class="seen">✓ ${u('read')}</p>`:''}</button>`;
const cTile = c => `<button class="ctile" data-card="${c.id}">${thumb(c)}<div><span class="k">${kLabel(c.kind)} · ${fmt(c.t)}</span><b>${cTitle(c)}</b><span class="s">${cSub(c)}</span>${S.opened.has(c.id)?'<div class="seen">✓</div>':''}</div></button>`;
const poster = f => `<button class="poster" style="--amb:${f.amb}" data-glow="${f.glow}" data-soon="${f.id}" aria-label="${u('comingSoon')}"><div class="pimg" style="background-image:url(${IMG(f.img)});background-position:${f.pos};background-size:${f.z||'cover'};filter:${f.tint}"></div><b class="soon">${u('comingSoon')}</b></button>`;
const towerPoster = () => `<button class="poster" style="--amb:${F.amb}" data-glow="${F.glow}" data-expand><div class="pimg" style="background-image:url(${IMG(F.poster)});background-position:${F.posterPos||'50% 50%'}"></div><b>${fTitle()}</b>${S.t>5&&S.t<F.runtime-1?`<i class="pprog"><i style="width:${pct()}%"></i></i>`:''}</button>`;
const catOf = c => CATS.find(x=>x.kinds.includes(c.kind));
const nCards = n => n===1?u('oneCard'):uf('nCards',{n});
function catBrowser(){
  const avail=x=>CARDS.filter(c=>x.kinds.includes(c.kind)&&isOpen(c));
  let cur=CATS.find(x=>x.id===S.cat)||CATS[0];
  if(!avail(cur).length) cur=CATS.find(x=>avail(x).length)||cur;
  const list=avail(cur);
  return `<div class="cats" role="tablist">${CATS.map(x=>{const n=avail(x).length;return `<button class="cat" role="tab" aria-selected="${x.id===cur.id}" ${n?'':'disabled'} data-cat="${x.id}"><b>${x.name[S.lang]||x.name.en}</b><span>${nCards(n)}</span></button>`}).join('')}</div>
   <p class="catd">${cur.d[S.lang]||cur.d.en}</p><div class="cardgrid">${list.map(cTile).join('')}</div>`;
}
const meta = () => `<div class="meta"><b>${F.year}</b><span>${Math.round(F.runtime/60)} ${u('min')}</span></div>`;

/* ---------- v4 home: the film now showing, the season around it, its people and its topics ---------- */
const su = k => (SU[S.lang]&&SU[S.lang][k]) || SU.en[k] || k;
const tl = o => (o&&(o[S.lang]||o.en))||'';
const statusChip = f => `<span class="chip ${f.status}">${su(f.status==='now'?'nowShowing':f.status)}</span>`;
const filmTile = f => f.id==='tower'
  ? `<button class="stile now" data-expand data-glow="${F.glow}" aria-label="${fTitle()}"><div class="spic" style="background-image:url(${IMG(F.poster)});background-position:${F.posterPos||'50% 50%'}"></div><div class="scap2"><span class="num">${su('film')} 1</span><b>${fTitle()}</b><span class="d">${fLog()}</span>${statusChip(f)}</div>${S.t>5&&S.t<F.runtime-1?`<i class="pprog"><i style="width:${pct()}%"></i></i>`:''}</button>`
  : `<button class="stile" data-sfilm="${f.id}" style="--t1:${f.tone[0]};--t2:${f.tone[1]}"><span class="big">${f.n}</span><div class="scap2"><span class="num">${su('film')} ${f.n} · ${f.day}</span><b>${f.title}</b><span class="d">${f.sub}</span>${statusChip(f)}</div></button>`;
const personPic = p => { const pr=p.profile&&F.profiles[p.profile]; return pr ? `<div class="pface" style="background-image:url(${IMG(pr.pic[0])});background-size:${pr.pic[1]};background-position:${pr.pic[2]}"></div>` : `<div class="pface blank"><span>${p.name[0]}</span></div>`; };
const personTile = p => `<button class="ptile" data-person="${p.id}">${personPic(p)}<b>${p.name}</b><span class="r">${p.role}</span><span class="f">${su('inFilms')} ${p.films.join(' · ')}</span></button>`;
const sceneThumb = s => `<button class="sctile" data-seek="${s.t}"><div class="scpic" style="background-image:url(${IMG(s.img)});background-position:${s.pos||'center'}"><span class="tc">${fmt(s.t)}</span></div><b>${sTitle(s)}</b><span>${su('film')} 1 · ${S.lang==='en'?'Scene':''} ${sIdx(s)+1}</span></button>`;

function homeView(){
  const resumeOn=S.t>5&&S.t<F.runtime-1;
  const topicN=t=>CARDS.filter(c=>t.kinds.includes(c.kind)).length;
  return `<section class="h4hero"><div class="hbg" style="background-image:url(${IMG(F.homeHero)});background-position:${F.homePos||'60% 50%'}"></div><div class="hshade"></div>
    <div class="hin wrap"><span class="eyebrow">${tl(SEASON.title)} · ${su('film')} 1 ${su('of')} 12 · ${su('nowShowing')}</span><h1>${fTitle()}</h1><p class="hlog">${fLog()}</p>
     <p class="hmeta">${F.year} · ${Math.round(F.runtime/60)} ${u('min')} · ${F.scenes.length} ${su('scenesN').toLowerCase()} · ${CARDS.length} ${su('cards')}</p>
     <div class="actions"><button class="btn btn-primary hbtn" data-go="watch">${ico.play} ${resumeOn?su('resume')+' · '+fmt(S.t):su('playFilm')}</button><button class="btn btn-ghost hbtn" data-expand>${su('explore')}</button></div>
     ${resumeOn?`<div class="pline"><i style="width:${pct()}%"></i></div>`:''}</div></section>

   <section class="h4row wrap" aria-labelledby="sH"><div class="h4head"><div><span class="kicker">${tl(SEASON.title)}</span><h2 id="sH">${tl(SEASON.name)}</h2><p>${tl(SEASON.line)}</p></div><button class="linkbtn" data-go="season">${su('seasonLine')} →</button></div>
    <div class="srail" data-rail>${FILMS.map(filmTile).join('')}</div></section>

   <section class="h4row wrap" aria-labelledby="pH"><div class="h4head"><div><span class="kicker">${tl(SEASON.title)}</span><h2 id="pH">${su('peopleH')}</h2><p>${su('peopleSub')}</p></div></div>
    <div class="prail" data-rail>${PEOPLE.map(personTile).join('')}</div></section>

   <section class="h4row wrap" aria-labelledby="aH"><div class="about4"><div class="apic" style="background-image:url(${IMG('FCG01_S02_0537_manger')})"></div>
    <div class="atext"><span class="kicker">${su('aboutH')}</span><h2 id="aH">${fTitle()}</h2><p class="syn">${fSyn()}</p>
     <dl class="afacts"><div><dt>${su('where')}</dt><dd>${F.setting.place}</dd></div><div><dt>${su('when')}</dt><dd>${F.setting.time}</dd></div><div><dt>${su('span')}</dt><dd>${F.setting.span}</dd></div><div><dt>${su('langsN')}</dt><dd>English, Español, हिन्दी</dd></div></dl>
     <div class="actions"><button class="btn btn-ghost" data-expand>${su('explore')}</button></div></div></div></section>

   <section class="h4row wrap" aria-labelledby="scH"><div class="h4head"><div><span class="kicker">${fTitle()}</span><h2 id="scH">${su('scenesH')}</h2></div></div>
    <div class="scrail" data-rail>${F.scenes.map(sceneThumb).join('')}</div></section>

   <section class="h4row wrap" aria-labelledby="tH"><div class="topics4"><div><span class="kicker">${u('learn')}</span><h2 id="tH" class="bigh">${su('topicsH')}</h2><p class="muted">${su('topicsSub')}</p></div>
    <ul class="tlist">${TOPICS.map(t=>`<li><button data-topic="${t.id}"><span class="tn">${tl(t.name)}</span><span class="td">${tl(t.d)}</span><span class="tc">${topicN(t)} ${su('cards')}</span></button></li>`).join('')}
     <li><button data-go="season" class="gold"><span class="tn">${su('foretold')}</span><span class="td">${su('foretoldSub')}</span><span class="tc">36</span></button></li></ul></div></section>

   <section class="h4row wrap"><div class="together4" style="background-image:url(${IMG('SITE_classroom')})"><div class="tshade"></div><div class="tin"><span class="kicker">${su('togetherH')}</span><h2>${su('togetherH')}</h2><p>${su('togetherP')}</p><button class="btn btn-ghost" data-ftabgo="group">${su('openGuide')}</button></div></div></section>

   <section class="gate4 wrap"><img src="logo/symbol-white.png" alt="" width="72"><blockquote>${su('gate')}</blockquote></section>
   <footer class="wrap foot4"><img src="logo/First-Century-Genesis-white.png" alt="The First Century Genesis" height="36"><span class="fwbtns"><button class="linkbtn" data-lang>${ico.globe} English · Español · हिन्दी</button><button class="linkbtn" id="tourAgain">${u('tourAgain')}</button><button class="linkbtn" data-go="framework">${u('howWorks')}</button></span></footer>`;
}
function bindCarousel(){}

/* ---------- Season: the whole season on one line of time, birth to the torn veil ---------- */
function seasonView(){
  const week=FILMS.filter(f=>f.era==='week');
  return `<section class="seasonhero wrap"><span class="kicker">${tl(SEASON.title)}</span><h1>${tl(SEASON.name)}</h1><p class="syn">${tl(SEASON.line)}</p><blockquote class="sverse">${SEASON.verse.text}<cite>${SEASON.verse.ref} BSB</cite></blockquote></section>
   <section class="wrap tline">
    <div class="tl-era"><span class="tl-lbl">${su('toBirth')} · about 6–4 BC</span>${filmTile(FILMS[0])}</div>
    <div class="tl-gap"><span>${su('toWeek')}</span></div>
    <div class="tl-week"><span class="tl-lbl">Passover week · Nisan, about 30 CE</span><p class="muted">${SEASON.shape}</p>
     <ol class="tl-list">${week.map(f=>`<li><span class="tl-day">${f.day}</span><button data-sfilm="${f.id}" class="tl-item" style="--t1:${f.tone[0]};--t2:${f.tone[1]}"><span class="n">${f.n}</span><span class="tt"><b>${f.title}</b><span>${f.pov||f.sub}</span></span>${statusChip(f)}</button></li>`).join('')}</ol></div>
   </section>
   <section class="wrap pairsall"><span class="kicker">${su('foretold')}</span><h2 class="bigh">${su('foretoldSub')}</h2>
    ${week.map(f=>`<div class="pblock"><button class="linkbtn" data-sfilm="${f.id}">${su('film')} ${f.n} · ${f.title} →</button><ol>${f.pairs.map(p=>`<li><b>${p[0]}</b><span>${p[1]} → ${p[3]}</span></li>`).join('')}</ol></div>`).join('')}
    <p class="muted" style="margin-top:20px">Film 1 carries its own Scriptures in its cards (Micah 4:8, Exodus 12:5, Luke 2:12 and others). Pairs for Films 2 to 12 are from the 4 December research, in BSB wording, for discussion.</p></section>`;
}

/* ---------- A film still being made ---------- */
function sfilmView(){
  const f=FILMS.find(x=>x.id===S.sf)||FILMS[1], i=FILMS.indexOf(f), prev=FILMS[i-1], next=FILMS[i+1];
  const ppl=(f.people||[]).map(id=>PEOPLE.find(p=>p.id===id)).filter(Boolean);
  return `<section class="sfhero" style="--t1:${f.tone[0]};--t2:${f.tone[1]}"><span class="sfbig" aria-hidden="true">${f.n}</span><div class="wrap sfin">
     <span class="eyebrow">${tl(SEASON.title)} · ${su('film')} ${f.n} ${su('of')} 12</span><h1>${f.title}</h1><p class="hlog">${f.sub}</p>
     <p class="hmeta">${f.when}</p><div class="actions">${statusChip(f)}<span class="muted small">${su('working')}</span></div></div></section>
   <div class="wrap sfbody">
    <div class="sfmain">
     <section><span class="kicker">${su('povH')}</span><p class="lead">${f.pov}</p></section>
     <section><span class="kicker">${su('storyH')}</span><p class="syn">${f.story}</p></section>
     <section class="sfdetail"><span class="kicker">${su('detailH')}</span><p>${f.detail}</p></section>
     <section><span class="kicker">${su('pairsH')}</span><div class="pairs">${f.pairs.map(p=>`<article class="pair"><h3>${p[0]}</h3><blockquote>${p[2]}<cite>${p[1]} BSB</cite></blockquote><p class="ful"><span>Fulfilled</span> ${p[3]}</p><span class="pk">${p[4]}</span></article>`).join('')}</div></section>
     <section><span class="kicker">${su('crossH')}</span><p class="syn">${f.crosses}</p></section>
    </div>
    <aside class="sfside">
     ${ppl.length?`<div class="box"><span class="kicker">${su('peopleIn')}</span><div class="mini">${ppl.map(p=>`<button data-person="${p.id}">${personPic(p)}<span><b>${p.name}</b><small>${p.role}</small></span></button>`).join('')}</div></div>`:''}
     <div class="box"><p class="muted">${su('notYet')}</p></div>
     <div class="sfnav">${prev?`<button class="btn btn-ghost" ${prev.id==='tower'?'data-expand':`data-sfilm="${prev.id}"`}>← ${su('film')} ${prev.n}</button>`:''}${next?`<button class="btn btn-ghost" data-sfilm="${next.id}">${su('film')} ${next.n} →</button>`:''}</div>
    </aside></div>`;
}

/* ---------- A person of the season (new characters have no Film 1 card yet) ---------- */
function openPerson(id){
  const p=PEOPLE.find(x=>x.id===id); if(!p) return;
  const films=p.films.map(n=>FILMS[n-1]);
  layer.innerHTML=`<div class="scrim light" data-x></div><aside class="drawer" role="dialog" aria-label="${p.name}">
   <div class="dbar"><button class="icon" data-x data-first aria-label="Close">${ico.x}</button><span class="sp"></span></div>
   ${p.profile?`<div class="dart" style="background-image:url(${IMG(F.profiles[p.profile].pic[0])});background-size:${F.profiles[p.profile].pic[1]};background-position:${F.profiles[p.profile].pic[2]}"></div>`:`<div class="dart blank"><span>${p.name[0]}</span></div>`}
   <div class="dhead"><span class="eyebrow">${kLabel('Person')}</span><h2>${p.name}</h2><p class="muted">${p.role}</p></div>
   <p class="lede">${p.arc}</p>
   <div class="block"><span class="lbl">${su('inFilms')}</span><div class="pfilms">${films.map(f=>`<button ${f.id==='tower'?'data-go="film"':`data-sfilm="${f.id}"`}><span class="n">${f.n}</span><span><b>${f.title}</b><small>${f.day}</small></span>${statusChip(f)}</button>`).join('')}</div></div>
   ${p.profile?`<div class="actions dfoot"><button class="btn btn-primary" data-card="${p.profile}">${su('viewProfile')}</button></div>`:`<p class="note">${p.from===3?'Working name, until Victoria names him. ':''}${su('arrives')} ${p.from}.</p>`}
  </aside>`;
  bindLayer();
  layer.querySelectorAll('[data-sfilm]').forEach(e=>e.onclick=()=>go('sfilm',{sf:e.dataset.sfilm}));
  layer.querySelectorAll('[data-go]').forEach(e=>e.onclick=()=>go(e.dataset.go,{ftab:'about'}));
  const f0=layer.querySelector('[data-first]'); if(f0) f0.focus();
}

/* ---------- film page ---------- */
function filmPage(){
  const tabs=[['about',u('aboutTab')],['scenes',u('scenesTab')],['map',u('mapL')],['read',u('readTab')],['group',u('groupStudy')]];
  if (!tabs.some(t=>t[0]===S.ftab)) S.ftab='about';
  const P={
   cast:()=>`<div class="grid castgrid">${F.cast.map(p=>{const c=p.id&&CARD[p.id];return c?`<button class="person" data-card="${c.id}"><div class="face" style="background-image:url(${IMG(c.thumb.img)});background-size:${c.thumb.z};background-position:${c.thumb.pos}"></div><h3>${cTitle(c)}</h3><p>${cSub(c)}</p>${pronLine(c.id)}</button>`:`<div class="person"><div class="face">${p.name[0]}</div><h3>${p.name}</h3><p>${p.role}</p>${p.composite?`<span class="badge">${u('composite')}</span>`:''}</div>`}).join('')}</div>`,
  };
  const V={
   scenes:()=>scenesTab(),
   map:()=>mapTab(),
   read:()=>readTab(),
   group:()=>groupTab(),
   about:()=>`<h2 class="sect">${u('cast')}</h2>${P.cast()}<h2 class="sect">${u('behind')}</h2><div class="grid">${Object.entries(F.backstories).map(([k,b])=>backTile(k,b)).join('')}</div>`
  };
  return `<section class="hero"><img class="bg" src="${IMG(F.hero)}" alt="${fTitle()}" style="object-position:${F.heroPos}">
   <div class="inner wrap"><span class="eyebrow">${u('origFilm')}</span><h1>${fTitle()}</h1>${meta()}<p class="syn">${fSyn()}</p>
   <div class="actions"><button class="btn btn-primary" data-go="watch">${ico.play} ${S.t>5&&S.t<F.runtime-1?u('resume')+' · '+fmt(S.t):u('play')}</button><button class="btn btn-ghost" id="listBtn" aria-pressed="${S.mylist}">${S.mylist?'✓ '+u('inList'):'+ '+u('addList')}</button></div>
   ${S.t>5&&S.t<F.runtime-1?`<div class="pline"><i style="width:${pct()}%"></i></div>`:''}</div></section>
   <div class="ftabs wrap" role="tablist">${tabs.map(([k,l])=>`<button role="tab" aria-selected="${S.ftab===k}" data-ftab="${k}">${l}</button>`).join('')}</div>
   <div class="wrap"><div class="panelpad">${V[S.ftab]()}</div></div>`;
}

/* ---------- learn: group study · articles · progress ---------- */
const sourcesTab = () => `<div class="tablewrap"><table><tbody>${CARDS.filter(isOpen).flatMap(c=>c.sources.map(s=>`<tr><td>${s.ref}</td><td><button data-card="${c.id}" style="color:var(--gold)">${cTitle(c)}</button></td><td>${fmt(c.t)}</td></tr>`)).join('')}</tbody></table></div>`;
function readTab(){
  const tabs=[['articles',u('articles')],['cards',u('cardsAll')],['sources',u('sources')]];
  if(!tabs.some(t=>t[0]===S.rtab)) S.rtab='articles';
  return `<div style="display:flex;flex-direction:column;gap:24px"><div class="seg big ltabs" role="group">${tabs.map(([k,l])=>`<button aria-pressed="${S.rtab===k}" data-rtab="${k}">${l}</button>`).join('')}</div>${S.rtab==='cards'?`<div>${catBrowser()}</div>`:S.rtab==='sources'?sourcesTab():articlesTab()}</div>`;
}
/* Scenes: the frames grouped under the ten scenes */
function scenesTab(){
  const list=frames();
  return `<div style="display:flex;flex-direction:column;gap:24px"><p class="catd" style="margin:0">${u('scenesIntro')}</p>${F.scenes.map((s,i)=>`<section class="sceneblock"><div class="scenehead"><div><h3>${i+1}. ${sTitle(s)}</h3><p class="wh">${fmt(s.t)} · ${s.place}</p>${notEn()?'':`<p class="sd">${s.desc}</p>`}</div><button class="btn btn-ghost" data-seek="${s.t}">${ico.play} ${u('watchScene')}</button></div><div class="framegrid">${list.map((f,n)=>[f,n]).filter(([f])=>f.t>=s.t&&f.t<sceneEnd(s)).map(([f,n])=>`<button class="tile" data-study="${n}"><div class="pic" style="background-image:url(${IMG(f.img)})"><span class="dur">${fmt(f.t)}</span></div></button>`).join('')}</div></section>`).join('')}</div>`;
}
function groupTab(){
  const g=G(), total=g.steps.reduce((n,s)=>n+s.min,0);
  const step=(s,i)=>`<li class="gstep"><div class="gnum"><b>${i+1}</b><span>${s.min} ${u('min')}</span></div><div class="gbody"><h3>${s.name}</h3><p>${s.body}</p>
    ${s.reading?`<blockquote>${s.reading.text}<cite>${s.reading.ref}</cite></blockquote>`:''}
    ${s.ask?`<p class="gask">${s.ask}</p>`:''}
    ${i===1?`<div class="actions"><button class="btn btn-primary" data-go="watch">${ico.play} ${u('play')}</button></div>`:''}
    ${s.cards?`<div class="rel">${s.cards.map(id=>`<button data-card="${id}">${thumb(CARD[id])}${cTitle(CARD[id])}</button>`).join('')}</div>`:''}
    ${s.article?`<button class="golink" data-article="${s.article}"><div class="gp" style="background-image:url(${IMG(F.articles[s.article].img)})"></div><div><span>${u('read')} · ${F.articles[s.article].mins} ${u('minRead')}</span><b>${aTitle(s.article,F.articles[s.article])}</b></div></button>`:''}
    ${s.questions?`<ol class="ask">${s.questions.map(q=>`<li>${q}</li>`).join('')}</ol>`:''}</div></li>`;
  return `<div class="gwrap"><div class="gmain"><div style="display:flex;flex-direction:column;gap:8px"><h2 style="font-size:36px">${g.title}</h2><p class="syn">${g.sub}</p><p class="muted">${total} ${u('minutes')} · ${g.steps.map(s=>s.name).join(' → ')}</p></div>
    <ol class="gsteps">${g.steps.map(step).join('')}</ol>
    <div class="box"><span class="eyebrow">${u('next')}</span><p class="syn" style="font-size:17px">${g.next}</p></div></div>
   <aside class="gside"><div class="box"><span class="eyebrow">${u('prepare')}</span><ul class="check">${g.prepare.map(x=>`<li>${x}</li>`).join('')}</ul></div>
    <img src="${IMG('shabbat')}" alt="" class="gimg"></aside></div>`;
}
function articlesTab(){
  return `<div class="grid">${Object.entries(F.articles).map(([k,a])=>artTile(k,a)).join('')}</div>`;
}
const score=()=>F.path.quiz.reduce((n,q,i)=>n+(S.quiz[i]===q.c?1:0),0);
function progressTab(){
  const Q=F.path.quiz, A=Object.keys(F.articles).length;
  const R=56, C=2*Math.PI*R, items=[[u('cardsOpened'),S.opened.size,CARDS.length],[u('articlesRead'),S.read.size,A],[u('backstories'),[...S.watched].filter(k=>F.backstories[k]).length,Object.keys(F.backstories).length]];
  const done=items.reduce((n,[,a,b])=>n+Math.min(1,a/b),0)/items.length;
  return `<div class="learn" style="padding-block:0"><div style="display:flex;flex-direction:column;gap:18px;min-width:0">
   <section id="quiz" style="display:flex;flex-direction:column;gap:14px"><h2 style="font-size:32px">${u('quiz')}</h2>${Q.map((q,i)=>{const a=S.quiz[i];return `<div class="q"><b>${i+1}. ${q.q}</b>${q.a.map((o,j)=>`<button class="opt ${a!==undefined&&j===q.c?'right':''} ${a===j&&j!==q.c?'wrong':''}" data-q="${i}" data-a="${j}" ${a!==undefined?'disabled':''}>${o}</button>`).join('')}${a!==undefined?`<p class="why">${a===q.c?u('correct'):u('notQuite')} ${q.why}</p>`:''}</div>`}).join('')}
   ${Object.keys(S.quiz).length===Q.length?`<div class="box"><b style="font-family:var(--display);font-size:24px;font-weight:500">${score()} / ${Q.length}</b><div class="actions"><button class="btn btn-ghost" id="retake">${u('retake')}</button></div></div>`:''}</section></div>
   <aside style="display:flex;flex-direction:column;gap:16px"><div class="box"><span class="eyebrow">${u('myProgress')}</span>
    <div style="display:flex;gap:18px;align-items:center;flex-wrap:wrap"><svg width="132" height="132" viewBox="0 0 132 132" role="img" aria-label="${Math.round(done*100)}%"><circle cx="66" cy="66" r="${R}" fill="none" stroke="var(--line)" stroke-width="10"/><circle cx="66" cy="66" r="${R}" fill="none" stroke="var(--gold)" stroke-width="10" stroke-linecap="round" stroke-dasharray="${C*done} ${C}" transform="rotate(-90 66 66)"/><text x="66" y="74" text-anchor="middle" fill="var(--ink)" font-family="Cormorant Garamond, Georgia, serif" font-size="30">${Math.round(done*100)}%</text></svg>
    <div class="kv">${items.map(([l,a,b])=>`<span class="muted">${l}</span><span>${a} / ${b}</span>`).join('')}<span class="muted">${u('quiz')}</span><span>${Object.keys(S.quiz).length?score()+' / '+Q.length:'—'}</span></div></div></div>
    <div class="box"><span class="eyebrow">${u('saved')}</span>${S.saved.size?[...S.saved].filter(id=>CARD[id]).map(id=>cTile(CARD[id])).join(''):'<p class="muted">—</p>'}</div></aside></div>`;
}

/* ---------- article ---------- */
function articleView(){
  const key=S.article&&F.articles[S.article]?S.article:'migdal', a=F.articles[key]; S.read.add(key); persist();
  const ft=FT('articles',key), ab=ft&&Array.isArray(ft.body)&&ft.body.length===a.body.length?a.body.map((e,i)=>{ const t=ft.body[i]||[]; return ['p','h'].includes(e[0])?[e[0],t[1]||e[1]]:e[0]==='quote'?[e[0],t[1]||e[1],t[2]||e[2]]:e[0]==='img'?[e[0],e[1],t[2]||e[2]]:e[0]==='verse'?[e[0],e[1],t[2]||e[2]]:e; }):null;
  const artTimes=[...new Set(a.body.filter(b=>b[0]==='card'&&CARD[b[1]]).map(b=>CARD[b[1]].t))].sort((x,y)=>x-y).slice(0,6);
  return `<article class="article wrap"><div class="cover" style="background-image:url(${IMG(a.img)})"></div><span class="eyebrow">${u('articles')} · ${a.mins} ${u('minRead')}</span><h1>${aTitle(key,a)}</h1>
   ${notEn()&&!ab?`<p class="note">${uf('articleNotTranslated',{lang:langOf(S.lang).native})}</p>`:''}
   <div class="text">${(ab||a.body).map(([k,v,w])=>k==='quote'?`<blockquote class="aquote"><p>${v}</p>${w?`<cite>${w}</cite>`:''}</blockquote>`:k==='verse'?`<div class="srcitem"><b>${v}</b><blockquote>${w||''}</blockquote></div>`:k==='img'?`<figure class="afig"><img src="${IMG(v)}" alt="${w||''}" loading="lazy">${w?`<figcaption>${w}</figcaption>`:''}</figure>`:k==='map'?`<div class="artmap">${mapFigure()}<p class="mapsmall">${u('terrainNote')}</p></div>`:k==='h'?`<h3>${v}</h3>`:k==='card'?`<button class="inl" data-card="${v}">${thumb(CARD[v])}<div><span>${kLabel(CARD[v].kind)} · ${u('openCard')}</span><b>${cTitle(CARD[v])}</b></div></button>`:`<p>${v}</p>`).join('')}</div>
   ${artTimes.length?`<div class="block"><span class="lbl">${u('seeInFilm')}</span>${stamps(artTimes)}</div>`:''}
   <div class="srcs"><b style="color:var(--ink);font-weight:600">${u('sources')}</b>${a.sources.map(s=>`<span>${s}</span>`).join('')}</div>
   <div class="actions"><button class="btn btn-primary" data-ftabgo="read">${u('backToFilm')}</button><button class="btn btn-ghost" data-savea="${key}">${S.savedA.has(key)?u('saved'):u('save')}</button></div></article>`;
}

/* ---------- player ---------- */
function watchView(){
  const s=sceneAt(S.t);
  return `<section class="player ${S.playing?'':'paused'} ${L()?'learning':'movie'}" id="pl">
   <div class="stage"><div class="filmbox"><div class="frame"><video id="fvid" playsinline webkit-playsinline preload="auto" poster="${IMG(shotAt(S.t).img)}" aria-label="${fTitle()}"></video></div><div class="shade"></div></div><div class="spin" aria-hidden="true"></div><div class="filmerr" id="filmerr" hidden><p>${u('filmErr')}</p><button class="btn btn-ghost" id="filmRetry">${u('retryL')}</button></div>
    <div class="ptop"><button class="pbtn" data-back aria-label="${u('back')}">${ico.back}</button><div class="ptitle">${fTitle()}<small id="sname"></small></div><button class="langbtn" data-lang aria-label="${u('language')}: ${langOf(S.lang).native}">${ico.globe}<span>${langOf(S.lang).native}</span></button></div>
    <div class="subline" id="subline" hidden></div></div>
   <div class="pausefade"></div><aside class="xray" id="xray" hidden></aside><div class="endcard" id="endcard" hidden></div>
   <div class="controls"><div class="scrub" id="scrub" role="slider" tabindex="0" aria-label="Seek" aria-valuemin="0" aria-valuemax="${F.runtime}"><div class="trk"></div><div class="fill" id="fill"></div>${CARDS.map(c=>`<span class="mk" data-mk="${c.id}" style="left:${c.t/F.runtime*100}%"></span>`).join('')}<div class="knob" id="knob"></div></div>
    <div class="crow"><button class="pbtn big playpill" id="pp"></button><button class="pbtn" id="r10" aria-label="-10s">${ico.r10}</button><span class="time" id="time"></span><span class="sp"></span>
     <button class="pbtn modebtn" id="muT" aria-pressed="${!!S.muted}" aria-label="${S.muted?u('unmuteL'):u('muteL')}" title="${S.muted?u('unmuteL'):u('muteL')} (M)">${S.muted?sndOff:sndOn}</button>
     <button class="chipbtn" id="ccT" aria-pressed="${S.cc}">${u('cc')}: ${S.cc?langOf(S.lang).native:u('off')}</button>
     <button class="pbtn modebtn" id="thT" aria-pressed="${S.theatre}" aria-label="${u('theatreL')}" title="${u('theatreL')} (T)">${ico.theatre}</button>
     <button class="pbtn modebtn" id="fsT" aria-label="${u('fullL')}" title="${u('fullL')} (F)">${ico.full}</button></div></div>
  </section>`;
}
let loop=null; function stopLoop(){ if(loop){clearInterval(loop);loop=null;} }
const sndOn='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10v4h4l5 4V6L8 10H4z"/><path d="M16.5 9a4.2 4.2 0 0 1 0 6"/><path d="M19 6.5a8 8 0 0 1 0 11"/></svg>';
const sndOff='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10v4h4l5 4V6L8 10H4z"/><path d="M17 9.5l5 5M22 9.5l-5 5"/></svg>';
/* The film itself, streamed in short pieces. The video is the clock: S.t follows it while playing, and it follows S.t after a seek. */
let filmHls=null;
function stopFilm(){ if(filmHls){ filmHls.destroy(); filmHls=null; } const v=document.getElementById('fvid'); if(v){ v.pause(); v.removeAttribute('src'); v.load(); } }
function loadFilm(v,at,onFail){
  if(filmHls){ filmHls.destroy(); filmHls=null; }
  if(!(window.Hls&&Hls.isSupported())){ onFail(); return; }
  let tries=0;
  const h=new Hls({startPosition:at,maxBufferLength:30,maxMaxBufferLength:60}); filmHls=h;
  h.on(Hls.Events.ERROR,(e,d)=>{ if(!d.fatal) return;
    if(tries++<3&&d.type===Hls.ErrorTypes.NETWORK_ERROR){ setTimeout(()=>{ if(filmHls===h) h.startLoad(); },1500); return; }
    if(tries<=3&&d.type===Hls.ErrorTypes.MEDIA_ERROR){ h.recoverMediaError(); return; }
    onFail(); });
  v.disableRemotePlayback=true;
  h.loadSource(F.stream); h.attachMedia(v);
}
/* Theatre fills the window; full screen fills the display. The whole page goes full screen so card panels still show. */
function toggleTheatre(){ S.theatre=!S.theatre; persist(); document.body.classList.toggle('theatre',S.theatre); const b=document.getElementById('thT'); if(b) b.setAttribute('aria-pressed',S.theatre); }
function toggleFull(){
  const d=document, e=d.documentElement;
  if(d.fullscreenElement||d.webkitFullscreenElement){ (d.exitFullscreen||d.webkitExitFullscreen).call(d); return; }
  const fallback=()=>{ if(!S.theatre) toggleTheatre(); toast(u('fsBlocked')); };
  const req=e.requestFullscreen||e.webkitRequestFullscreen;
  if(!req){ fallback(); return; }
  let failed=false; const p=req.call(e); if(p&&p.catch) p.catch(()=>{ failed=true; fallback(); });
  /* Some embedded pages neither enter full screen nor report a failure */
  setTimeout(()=>{ if(!failed&&!d.fullscreenElement&&!d.webkitFullscreenElement) fallback(); },900);
}
['fullscreenchange','webkitfullscreenchange'].forEach(n=>document.addEventListener(n,()=>{ const on=!!(document.fullscreenElement||document.webkitFullscreenElement); document.body.classList.toggle('isfs',on); const b=document.getElementById('fsT'); if(b) b.setAttribute('aria-pressed',on); }));
function playerUI(){
  stopLoop();
  const pl=document.getElementById('pl'), film=document.getElementById('fvid'), errBox=document.getElementById('filmerr');
  film.muted=!!S.muted;
  const failed=()=>{ errBox.hidden=false; pl.classList.remove('buffering'); if(S.playing) setPlay(false); };
  const upd=()=>{
    const s=sceneAt(S.t); if(!document.getElementById('fvid')) return;
    if(film.readyState>=1&&Math.abs(film.currentTime-S.t)>0.75) film.currentTime=S.t;
    document.getElementById('sname').textContent=`${sIdx(s)+1}. ${sTitle(s)}`;
    const p=S.t/F.runtime*100; document.getElementById('fill').style.width=p+'%'; document.getElementById('knob').style.left=p+'%';
    document.getElementById('time').textContent=`${fmt(S.t)} / ${fmt(F.runtime)}`; document.getElementById('scrub').setAttribute('aria-valuenow',Math.floor(S.t));
    if(S.t>S.maxT) S.maxT=S.t; if(S.t>=F.runtime-0.5) S.done=true;
    document.querySelectorAll('[data-mk]').forEach(m=>{ m.classList.toggle('seen',S.opened.has(m.dataset.mk)); m.hidden=!isOpen(CARD[m.dataset.mk]); });
    /* Rewrite the button only when its label changes: replacing it mid-press loses the click */
    { const pp=document.getElementById('pp'), key=S.playing?'pause':(S.t<1?'play':'resume'); if(pp.dataset.st!==key){ pp.dataset.st=key; pp.innerHTML=S.playing?`${ico.pause}<span>${u('pauseL')}</span>`:`${ico.play}<span>${S.t<1?u('play'):u('resume')}</span>`; } } pl.classList.toggle('paused',!S.playing);
    const sub=document.getElementById('subline'); const line=S.cc?SUBS.find(x=>S.t>=x.t&&S.t<x.t+x.d):null;
    if(line){ sub.hidden=false; sub.textContent=line[S.lang]||line.en; } else sub.hidden=true;

  };
  let lastSave=0;
  const tick=()=>{ if(film.readyState<1) return; S.t=Math.min(F.runtime,film.currentTime); if(S.t>=F.runtime) setPlay(false); else if(Math.abs(S.t-lastSave)>10){ lastSave=S.t; persist(); } upd(); };
  const setPlay=v=>{ if(v&&S.t>=F.runtime-0.5) S.t=0; S.playing=v; stopLoop(); if(v){ errBox.hidden||retry(); film.play().catch(err=>{ if(err.name!=='AbortError'&&S.playing) setPlay(false); }); closeLayer(); document.getElementById('endcard').hidden=true; loop=setInterval(tick,250); clearTimeout(revT); reveal(false); document.getElementById('xray').hidden=true; wake(); } else { clearTimeout(idleT); film.pause(); pl.classList.remove('buffering'); paused(); persist(); pl.classList.remove('idle'); } upd(); };
  const retry=()=>{ errBox.hidden=true; loadFilm(film,S.t,failed); };
  document.getElementById('filmRetry').onclick=e=>{ e.stopPropagation(); retry(); };
  film.addEventListener('loadedmetadata',()=>{ if(Math.abs(film.currentTime-S.t)>0.75) film.currentTime=S.t; });
  film.addEventListener('waiting',()=>{ if(S.playing) pl.classList.add('buffering'); });
  ['playing','canplay','seeked'].forEach(n=>film.addEventListener(n,()=>pl.classList.remove('buffering')));
  film.addEventListener('ended',()=>{ S.t=F.runtime; if(S.playing) setPlay(false); else upd(); });
  /* Headphones and keyboard media keys can pause or play the video directly */
  film.addEventListener('pause',()=>{ if(S.playing&&!film.ended&&!film.seeking) setPlay(false); });
  film.addEventListener('play',()=>{ if(!S.playing) setPlay(true); });
  const setMute=()=>{ S.muted=!S.muted; film.muted=S.muted; const b=document.getElementById('muT'), l=S.muted?u('unmuteL'):u('muteL'); b.innerHTML=S.muted?sndOff:sndOn; b.setAttribute('aria-pressed',S.muted); b.setAttribute('aria-label',l); b.title=l+' (M)'; };
  window.__mute=setMute; document.getElementById('muT').onclick=setMute;
  let idleT; const wake=()=>{ pl.classList.remove('idle'); clearTimeout(idleT); if(S.playing) idleT=setTimeout(()=>pl.classList.add('idle'),2500); };
  pl.onpointermove=wake; pl.onpointerdown=wake; window.__wake=wake;
  window.__setPlay=setPlay; window.__upd=upd;
  document.getElementById('pp').onclick=()=>setPlay(!S.playing);
  /* Click or tap the picture to pause or resume */
  pl.onclick=e=>{ if(e.target.closest('button,a,.controls,.xray,.endcard,.ptop,.filmerr')||S.t>=F.runtime-0.5) return; setPlay(!S.playing); };
  document.getElementById('r10').onclick=()=>{ S.t=Math.max(0,S.t-10); if(!S.playing) paused(); upd(); };
  document.getElementById('ccT').onclick=e=>{ S.cc=!S.cc; persist(); e.currentTarget.setAttribute('aria-pressed',S.cc); e.currentTarget.textContent=`${u('cc')}: ${S.cc?langOf(S.lang).native:u('off')}`; upd(); };
  document.getElementById('thT').onclick=toggleTheatre;
  document.getElementById('fsT').onclick=toggleFull;
  const sc=document.getElementById('scrub'); const seek=x=>{ const r=sc.getBoundingClientRect(); S.t=Math.max(0,Math.min(F.runtime,(x-r.left)/r.width*F.runtime)); if(!S.playing) paused(); upd(); };
  sc.onpointerdown=e=>{ seek(e.clientX); sc.setPointerCapture(e.pointerId); sc.onpointermove=ev=>seek(ev.clientX); };
  sc.onpointerup=()=>{ sc.onpointermove=null; persist(); };
  loadFilm(film,S.t,failed);
  if(S.playing){ film.play().catch(()=>{}); loop=setInterval(tick,250); wake(); } else paused();
  upd();
}
/* Pause: the picture stays exactly where it is; after a moment the black fade and cards come up over it */
let revT=null;
function reveal(on){
  S.rev=on; const pl=document.getElementById('pl'), x=document.getElementById('xray');
  if(pl) pl.classList.toggle('revealed',on); if(x) x.classList.toggle('show',on);
}
function paused(now){
  const x=document.getElementById('xray'), e=document.getElementById('endcard'); if(!x) return;
  const done=S.t>=F.runtime-0.5; clearTimeout(revT);
  e.hidden=!done; x.hidden=done;
  if (!done) { xray(); if(now) reveal(true); else { reveal(false); revT=setTimeout(()=>{ if(!S.playing&&!layer.innerHTML&&document.getElementById('pl')) reveal(true); },1300); } }
  else reveal(false);
  if (done) {
    e.innerHTML=`<h2>${u('endTitle')}</h2><p class="syn">${u('endSub')}</p>
     <div class="endbtns"><button class="btn btn-primary" data-end="read">${u('endRead')}</button><button class="btn btn-ghost" data-end="explore">${u('endLearn')}</button><button class="btn btn-ghost" data-end="group">${u('endGroup')}</button></div>
     <button class="linkbtn" data-end="again">${ico.play.replace('<svg','<svg width="14" height="14"')} ${u('watchAgain')}</button>`;
    e.querySelectorAll('[data-end]').forEach(b=>b.onclick=()=>{ const k=b.dataset.end;
      if(k==='again'){ S.t=0; persist(); e.hidden=true; window.__setPlay(true); return; }
      if(k==='read') go('film',{ftab:'read',rtab:'articles'}); else if(k==='explore') go('film',{ftab:'read',rtab:'cards'}); else go('film',{ftab:'group'}); window.scrollTo(0,520); });
  }
}
function xray(){
  const x=document.getElementById('xray'); if(!x) return;
  const s=sceneAt(S.t), list=(s.cards||[]).map(id=>CARD[id]).filter(Boolean);
  x.innerHTML=`<div class="xhead"><div><div class="xtitle">${u('exploreScene')}</div></div><div class="xbtns"><button class="xarrow" id="xPrev" aria-label="${u('back')}">${ico.back}</button><button class="xarrow" id="xNext" aria-label="${u('tourNext')}">${ico.fwd}</button><button class="xclose" id="xClose">${u('hideCards')}</button></div></div>
   <div class="xlist"><button class="xcard xmap" data-map>${mapThumb()}<b>${u('whereWeAre')}</b><span class="k">${u('nearBeth')}</span></button>${list.map(c=>`<button class="xcard" data-card="${c.id}">${thumb(c)}<b>${cTitle(c)}</b><span class="k">${kLabel(c.kind)}</span></button>`).join('')}</div>`;
  x.querySelector('#xClose').onclick=()=>{ clearTimeout(revT); reveal(false); };
  /* Arrows appear only when the row has more cards than fit */
  const row=x.querySelector('.xlist'), step=d=>row.scrollBy({left:d*row.clientWidth*.8,behavior:'smooth'});
  x.querySelector('#xPrev').onclick=()=>step(-1); x.querySelector('#xNext').onclick=()=>step(1);
  const fit=()=>{ if(row.isConnected) x.classList.toggle('overflow',row.scrollWidth>row.clientWidth+4); }; fit(); setTimeout(fit,60);
  x.querySelectorAll('[data-card]').forEach(b=>b.onclick=()=>openCard(b.dataset.card));
  x.querySelector('[data-map]').onclick=()=>openMap();
  /* Hover a card (mouse or trackpad) and its details open on the right; moving along the row swaps them */
  if(matchMedia('(hover:hover)').matches){ let ht; x.querySelectorAll('[data-card]').forEach(b=>{ b.onmouseenter=()=>{ clearTimeout(ht); ht=setTimeout(()=>{ if(S.playing||b.classList.contains('now')) return; window.__hov=true; openCard(b.dataset.card); window.__hov=false; }, document.body.classList.contains('dopen')?140:450); }; b.onmouseleave=()=>clearTimeout(ht); b.onfocus=()=>{ if(document.body.classList.contains('dopen')&&!b.classList.contains('now')){ window.__hov=true; openCard(b.dataset.card); window.__hov=false; } }; }); }
}

/* ---------- card panel ---------- */
/* Timestamps that jump straight to that moment in the film */
const stamps = ts => `<div class="tsrow">${ts.map(t=>`<button class="ts" data-moment="${t}">${ico.play.replace('<svg','<svg width="11" height="11"')} ${fmt(t)}</button>`).join('')}</div>`;
const timesOf = id => { const all=[CARD[id].t,...F.shots.filter(s=>(F.hotspots[s.img]||[]).some(h=>h.card===id)).map(s=>s.t)].sort((x,y)=>x-y); return all.filter((t,i)=>!i||t-all[i-1]>=8); };
/* What the film actually says: speaker and line, word for word from the script */
const convo = c => c.convo ? `<div class="convo">${c.convo.map(([w,l])=>w==='#'?`<span class="cvhead">${l}</span>`:`<p><b>${w}</b>${l}</p>`).join('')}</div>` : '';
function openCard(id){
  if (F.profiles[id]) { openProfile(id); return; }
  const c=CARD[id], ft=FT('cards',id); S.opened.add(id); persist();
  const open=CARDS.filter(isOpen), i=open.indexOf(c), prev=open[i-1], next=open[i+1];
  const a=(S.view!=='watch'||S.done)&&c.article&&F.articles[c.article], b=c.back&&F.backstories[c.back], inPlayer=S.view==='watch';
  const rel=(c.rel||[]).filter(r=>CARD[r]&&isOpen(CARD[r]));
  const inFilm=S.view==='watch';
  layer.innerHTML=`${inPlayer?'':'<div class="scrim light" data-x></div>'}<aside class="drawer" role="dialog" aria-label="${cTitle(c)}">
   <div class="dbar"><button class="icon" data-x data-first aria-label="Close">${ico.x}</button><span class="sp"></span>
    <button class="icon" ${prev?`data-card="${prev.id}"`:'disabled style="opacity:.35"'} aria-label="Previous">${ico.back}</button><span class="count">${i+1} / ${open.length}</span><button class="icon" ${next?`data-card="${next.id}"`:'disabled style="opacity:.35"'} aria-label="Next">${ico.fwd}</button></div>
   <div class="dart" style="background-image:url(${IMG(c.thumb.img)});background-size:${c.thumb.z};background-position:${c.thumb.pos}"></div>
   <div class="dhead"><span class="eyebrow">${kLabel(c.kind)}</span><h2>${cTitle(c)}</h2><p class="muted">${cSub(c)}</p>${pronLine(id)}</div>
   ${notEn()&&!ft?.overview?.length?`<p class="note">${uf('notTranslated',{lang:langOf(S.lang).native})}</p>`:''}
   ${c.composite?`<p class="compchip">${u('compositeNote')}</p>`:''}
   ${pick(ft?.overview,c.overview).map(p=>`<p class="lede">${p}</p>`).join('')}
   <div class="block"><span class="lbl">${u('inFilmL')}</span>${c.onscreen?`<p>${pick(ft?.onscreen,c.onscreen)}</p>`:''}${convo(c)}${inFilm?'':stamps(timesOf(id))}</div>
   ${c.sources.length?`<div class="block"><span class="lbl">${u('referencesL')}</span>${c.sources.map((s,si)=>{ const ts=ft?.sources?.[si]; return `<div class="srcitem"><b>${s.ref}${s.para?` · ${u('paraphrase')}`:''}</b>${s.ctx?`<p class="srcctx">${pick(ts?.ctx,s.ctx)}</p>`:''}<blockquote>${ts?.text||s.text}</blockquote></div>`; }).join('')}</div>`:''}
   ${(a||b)?`<div class="golinks">${a?`<button class="golink" data-article="${c.article}"><div class="gp" style="background-image:url(${IMG(a.img)})"></div><div><span>${u('read')} · ${a.mins} ${u('minRead')}</span><b>${aTitle(c.article,a)}</b></div></button>`:''}${b?`<button class="golink" data-backstory="${c.back}"><div class="gp" style="background-image:url(${IMG(b.img)})"></div><div><span>${u('watch')} · ${b.dur}</span><b>${bT(c.back,b,0)}</b></div></button>`:''}</div>`:''}
   ${c.details.length?`<div class="block"><span class="lbl">${u('factsL')}</span><dl class="facts">${pick(ft?.details,c.details).map(([k,v])=>`<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl></div>`:''}
   ${c.ask.length?`<div class="block studyq"><span class="lbl">${u('discuss')}</span>${pick(ft?.ask,c.ask).map(q=>`<p>${q}</p>`).join('')}</div>`:''}
   ${rel.length?`<div class="block"><span class="lbl">${u('related')}</span><div class="rel">${rel.map(r=>`<button data-card="${r}">${thumb(CARD[r])}${cTitle(CARD[r])}</button>`).join('')}</div></div>`:''}
   <div class="actions dfoot"><button class="btn btn-ghost" data-save="${id}">${S.saved.has(id)?u('saved'):u('save')}</button>${S.view==='watch'?'':`<button class="btn btn-primary" data-moment="${c.t}">${ico.play} ${u('watchMoment')}</button>`}</div>
  </aside>`;
  bindLayer();
  if (inPlayer){ const pl=document.getElementById('pl'); if(pl) pl.classList.add('revealed'); markNow(id); const h=document.getElementById('hots'); if(h) h.innerHTML=''; }
  const f=layer.querySelector('[data-first]'); if(f&&!window.__hov) f.focus();
}
function openProfile(id){
  const c=CARD[id], p=F.profiles[id], inPlayer=S.view==='watch', ft=FT('cards',id); S.opened.add(id); persist();
  if(inPlayer){ markNow(id); const h=document.getElementById('hots'); if(h) h.innerHTML=''; }
  const list=(F.appearances[id]||[]).filter(m=>!inPlayer||S.done||m[0]<=S.maxT);
  const rel=(c.rel||[]).filter(r=>CARD[r]&&isOpen(CARD[r]));
  layer.innerHTML=`${inPlayer?'':'<div class="scrim light" data-x></div>'}<aside class="drawer" role="dialog" aria-label="${cTitle(c)}">
   <div class="dbar"><button class="icon" data-x data-first aria-label="Close">${ico.x}</button><span class="sp"></span></div>
   <div class="dart portrait" style="background-image:url(${IMG(p.pic[0])});background-size:${p.pic[1]};background-position:${p.pic[2]}"></div>
   <div class="dhead"><span class="eyebrow">${u('characterL')}</span><h2>${cTitle(c)}</h2><p class="muted">${cSub(c)}</p>${pronLine(id)}</div>
   ${c.composite?`<p class="compchip">${u('compositeNote')}</p>`:''}
   ${p.about.map(x=>`<p class="lede">${x}</p>`).join('')}
   ${c.convo?`<div class="block"><span class="lbl">${u('inFilmL')}</span>${convo(c)}</div>`:''}
   <div class="block"><span class="lbl">${u('factsL')}</span><dl class="facts">${p.facts.map(([k,v])=>`<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl></div>
   ${list.length?`<div class="block"><span class="lbl">${u('appearsAt')}</span>${stamps(list.map(m=>m[0]))}</div>`:''}
   ${c.sources.length?`<div class="block"><span class="lbl">${u('referencesL')}</span>${c.sources.map((s,si)=>{ const ts=ft?.sources?.[si]; return `<div class="srcitem"><b>${s.ref}${s.para?` · ${u('paraphrase')}`:''}</b>${s.ctx?`<p class="srcctx">${pick(ts?.ctx,s.ctx)}</p>`:''}<blockquote>${ts?.text||s.text}</blockquote></div>`; }).join('')}</div>`:''}
   ${rel.length?`<div class="block"><span class="lbl">${u('related')}</span><div class="rel">${rel.map(r=>`<button data-card="${r}">${thumb(CARD[r])}${cTitle(CARD[r])}</button>`).join('')}</div></div>`:''}
   <div class="actions dfoot"><button class="btn btn-ghost" data-save="${id}">${S.saved.has(id)?u('saved'):u('save')}</button></div>
  </aside>`;
  bindLayer();
  const f=layer.querySelector('[data-first]'); if(f&&!window.__hov) f.focus();
}
function openBackstory(k){
  const b=F.backstories[k]; S.watched.add(k); persist();
  layer.innerHTML=`<div class="scrim" data-x></div><div class="modal" role="dialog" aria-modal="true" aria-label="${bT(k,b,0)}">
   <div class="vid" style="background-image:url(${IMG(b.img)})"><button class="big" id="bp" aria-label="${u('play')}">${ico.play}</button><div class="ov"><div class="scrub" style="pointer-events:none"><div class="trk"></div><div class="fill" id="bf" style="width:0"></div></div><span class="time" id="bt" style="font-size:12.5px;color:var(--soft)">0:00 / ${b.dur}</span></div></div>
   <div class="mb"><span class="eyebrow">${bT(k,b,1)} · ${b.dur}</span><h2 style="font-size:34px">${bT(k,b,0)}</h2><p class="syn">${bT(k,b,2)}</p>
   <p class="note">Prototype: the backstory film plays here, with ${langOf(S.lang).native} subtitles.</p>
   <div class="rel">${CARDS.filter(c=>c.back===k).map(c=>`<button data-card="${c.id}">${thumb(c)}${cTitle(c)}</button>`).join('')}</div></div></div>`;
  bindLayer();
  const [mm,ss]=b.dur.split(':').map(Number), tot=mm*60+ss; let t=0, iv=null;
  layer.querySelector('#bp').onclick=e=>{ if(iv){clearInterval(iv);iv=null;e.currentTarget.innerHTML=ico.play;return;} e.currentTarget.innerHTML=ico.pause; iv=setInterval(()=>{ const f=layer.querySelector('#bf'); if(!f){clearInterval(iv);return;} t=Math.min(tot,t+3); f.style.width=(t/tot*100)+'%'; layer.querySelector('#bt').textContent=`${fmt(t)} / ${b.dur}`; if(t>=tot) clearInterval(iv); },250); };
}
function openLang(){
  const row=l=>`<button class="lrow ${l.code===S.lang?'on':''}" ${l.ready?`data-setlang="${l.code}"`:'disabled'}><span class="ln">${l.native}</span><span class="le">${l.name}</span><span class="ls">${l.ready?(l.code===S.lang?'✓':u('readyNow')):u('atRelease')}</span></button>`;
  layer.innerHTML=`<div class="scrim" data-x></div><div class="modal langmodal" role="dialog" aria-modal="true" aria-label="${u('chooseLang')}"><div class="mb">
   <div style="display:flex;justify-content:space-between;align-items:center;gap:12px"><h2 style="font-size:32px">${u('chooseLang')}</h2><button class="icon" data-x data-first aria-label="Close">${ico.x}</button></div>
   <p class="muted">${u('langNote')}</p>
   <span class="eyebrow">${u('global')}</span><div class="lgrid">${LANGS.filter(l=>l.group==='Global').map(row).join('')}</div>
   <span class="eyebrow">${u('india')}</span><div class="lgrid">${LANGS.filter(l=>l.group==='India').map(row).join('')}</div></div></div>`;
  bindLayer(); layer.querySelectorAll('[data-setlang]').forEach(b=>b.onclick=()=>setLang(b.dataset.setlang));
  const f=layer.querySelector('[data-first]'); if(f&&!window.__hov) f.focus();
}
function openSearch(){
  layer.innerHTML=`<div class="scrim" data-x></div><div class="search" role="dialog" aria-modal="true" aria-label="${u('search')}"><input id="q" placeholder="${u('searchPh')}" autocomplete="off" aria-label="${u('search')}"><div class="res" id="res"></div></div>`;
  bindLayer(); const q=layer.querySelector('#q'), res=layer.querySelector('#res');
  const run=()=>{ const v=q.value.trim().toLowerCase(); const m=x=>!v||x.toLowerCase().includes(v);
    const cs=CARDS.filter(isOpen).filter(c=>m([cTitle(c),cSub(c),c.title,c.sub,c.kind,...c.overview,...c.sources.map(s=>s.ref)].join(' '))).slice(0,12);
    const ss=F.scenes.filter(sceneOpen).filter(s=>m(sTitle(s)+' '+s.title+' '+s.place)), as=Object.entries(F.articles).filter(([k,a])=>m(aTitle(k,a)+' '+a.title));
    res.innerHTML=(cs.length?`<div class="grp">${u('cards')}</div>${cs.map(c=>`<button class="hit" data-card="${c.id}">${thumb(c)}<div><b>${cTitle(c)}</b><span>${kLabel(c.kind)} · ${cSub(c)}</span></div></button>`).join('')}`:'')+
     (ss.length?`<div class="grp">${u('scenes')}</div>${ss.map(s=>`<button class="hit" data-seek="${s.t}"><div class="th" style="background-image:url(${IMG(s.img)});background-size:cover;background-position:${s.pos}"></div><div><b>${sTitle(s)}</b><span>${fmt(s.t)}</span></div></button>`).join('')}`:'')+
     (as.length?`<div class="grp">${u('articles')}</div>${as.map(([k,a])=>`<button class="hit" data-article="${k}"><div class="th" style="background-image:url(${IMG(a.img)});background-size:cover"></div><div><b>${aTitle(k,a)}</b><span>${a.mins} ${u('minRead')}</span></div></button>`).join('')}`:'') ||
     `<p class="muted" style="padding:14px">${u('nothing')}</p>`;
    bindLayer(); };
  q.oninput=run; run(); q.focus();
}
function closeLayer(){ layer.innerHTML=''; document.body.classList.remove('dopen'); document.querySelectorAll('.xcard.now').forEach(b=>b.classList.remove('now')); }
/* v4: in the player the cards stay along the bottom while a card's details sit in the panel on the right */
function markNow(id){ document.body.classList.add('dopen'); const x=document.getElementById('xray'); if(x){ x.hidden=false; x.classList.add('show'); x.querySelectorAll('.xcard').forEach(b=>b.classList.toggle('now',b.dataset.card===id)); const b=x.querySelector('.xcard.now'); if(b) b.scrollIntoView({block:'nearest',inline:'nearest'}); } }
function bindLayer(){
  layer.querySelectorAll('[data-x]').forEach(e=>e.onclick=()=>{ closeLayer(); if(S.view==='watch'&&!mapOpen()) paused(true); else if(S.view==='mine') render(); });
  layer.querySelectorAll('[data-card]').forEach(e=>e.onclick=()=>openCard(e.dataset.card));
  layer.querySelectorAll('[data-profile]').forEach(e=>e.onclick=()=>openProfile(e.dataset.profile));
  layer.querySelectorAll('[data-article]').forEach(e=>e.onclick=()=>go('article',{article:e.dataset.article}));
  layer.querySelectorAll('[data-backstory]').forEach(e=>e.onclick=()=>openBackstory(e.dataset.backstory));
  layer.querySelectorAll('[data-seek]').forEach(e=>e.onclick=()=>{ S.t=+e.dataset.seek; persist(); go('watch',{playing:false}); });
  layer.querySelectorAll('[data-save]').forEach(e=>e.onclick=()=>{ const id=e.dataset.save; const had=S.saved.has(id); had?S.saved.delete(id):S.saved.add(id); persist(); e.textContent=S.saved.has(id)?u('saved'):u('save'); if(!had) toast(ACC.user?u('savedToast'):u('guestHint')); });
  layer.querySelectorAll('[data-moment]').forEach(e=>e.onclick=()=>{ S.t=Math.max(0,+e.dataset.moment-3); persist(); if(S.view==='watch'){ closeLayer(); paused(true); if(window.__upd) window.__upd(); } else go('watch',{playing:false,autoplay:true}); });
}

/* ---------- Scene Study: still frames with gold points, kept apart from the film ---------- */
const frames = () => F.shots.filter(s=>(F.hotspots[s.img]||[]).length);
function studyGrid(){
  return `<p class="catd" style="margin-top:0">${u('sceneStudyIntro')}</p><div class="framegrid">${frames().map((s,i)=>`<button class="tile" data-study="${i}"><div class="pic" style="background-image:url(${IMG(s.img)})"><span class="dur">${fmt(s.t)}</span></div><h3>${sTitle(sceneAt(s.t))}</h3></button>`).join('')}</div>`;
}
function studyView(){
  const list=frames(), i=Math.min(S.studyI||0,list.length-1), f=list[i], pts=F.hotspots[f.img], cards=[...new Set(pts.map(p=>p.card))].map(id=>CARD[id]);
  return `<div class="wrap studypage">
    <div class="studyhead"><div><span class="eyebrow">${u('sceneStudy')} · ${uf('frameOf',{i:i+1,n:list.length})}</span><h1>${sTitle(sceneAt(f.t))}</h1></div>
     <div class="studyacts"><button class="pbtn" data-study="${i-1}" ${i?'':'disabled'} aria-label="${u('prevFrame')}">${ico.back}</button><button class="pbtn" data-study="${i+1}" ${i<list.length-1?'':'disabled'} aria-label="${u('nextFrame')}">${ico.fwd}</button><button class="btn btn-primary" data-seek="${f.t}">${ico.play} ${u('watchScene')} · ${fmt(f.t)}</button></div></div>
    <div class="studybox"><img src="${IMG(f.img)}" alt="${sTitle(sceneAt(f.t))}">${pts.map(h=>`<button class="hot ${h.x>62?'flip':''}" style="left:${h.x}%;top:${h.y}%" data-card="${h.card}" aria-label="${cTitle(CARD[h.card])}"><span class="lab">${cTitle(CARD[h.card])}</span></button>`).join('')}</div>
    <div class="studyrow">${cards.map(c=>`<button class="xcard" data-card="${c.id}">${thumb(c)}<b>${cTitle(c)}</b><span class="k">${kLabel(c.kind)}</span></button>`).join('')}</div>
   </div>`;
}
function bindStudy(){
  app.querySelectorAll('[data-study]').forEach(e=>e.onclick=()=>{ const n=+e.dataset.study; if(S.view==='study'){ S.studyI=n; render(); window.scrollTo(0,0); } else go('study',{studyI:n}); });
  /* Pointing at a gold mark lights up its card */
  app.querySelectorAll('.studybox .hot').forEach(h=>{
    const card=()=>app.querySelector(`.studyrow .xcard[data-card="${h.dataset.card}"]`);
    const on=()=>{ const c=card(); if(c) c.classList.add('lit'); }, off=()=>{ const c=card(); if(c) c.classList.remove('lit'); };
    h.onmouseenter=on; h.onfocus=on; h.onmouseleave=off; h.onblur=off;
  });
}

/* ---------- sign-in, profiles, My Stuff ---------- */
function signinView(){
  return `<section class="authpage"><div class="authbg" style="background-image:url(${IMG(F.homeHero)})"></div><div class="authcard">
    <span class="authbrand">${u('studio')}</span><h1>${u('signInTitle')}</h1><p>${u('signInSub')}</p>
    <button class="btn btn-primary authbtn" data-demo="Apple">${u('withApple')}</button>
    <button class="btn btn-ghost authbtn" data-demo="Google">${u('withGoogle')}</button>
    <details class="authmail"><summary>${u('withEmail')}</summary><form id="mailForm"><label>${u('yourName')}<input id="fName" required autocomplete="off"></label><label>${u('yourEmail')}<input id="fMail" type="email" autocomplete="off"></label><button class="btn btn-primary authbtn" type="submit">${u('continueL')}</button></form></details>
    <button class="linkbtn" data-go="home">${u('notNow')}</button><p class="authnote">${u('previewNote')}</p></div></section>`;
}
function whoView(){
  return `<section class="whopage"><h1>${u('whoWatching')}</h1><div class="wholist">${ACC.profiles.map(p=>`<button class="whoitem" data-pick="${p.id}">${avatar(p,'big')}<b>${p.name}</b></button>`).join('')}${ACC.profiles.length<5?`<button class="whoitem" id="addProf"><span class="avatar big add">+</span><b>${u('addProfile')}</b></button>`:''}</div></section>`;
}
function signInAs(name,email){
  const guest=(()=>{ try{ return JSON.parse(localStorage.getItem('lf5')||'{}') }catch(e){ return {} } })();
  if(ACC.known){ ACC.user=ACC.known.user; ACC.profiles=ACC.known.profiles; }
  else { ACC.user={name,email}; ACC.profiles=[{id:'p1',name:name.split(' ')[0],color:0}]; }
  ACC.active=ACC.profiles[0].id; ACC.known=null; AC.set(ACC);
  /* Anything saved before signing in moves into the account */
  const v=store.get(); const merged=Object.assign({},guest,v,{saved:[...new Set([...(v.saved||[]),...(guest.saved||[])])],savedA:[...new Set([...(v.savedA||[]),...(guest.savedA||[])])],opened:[...new Set([...(v.opened||[]),...(guest.opened||[])])]});
  store.set(merged); loadState(); S.stack=[];
  try{ localStorage.setItem('lf5',JSON.stringify({lang:guest.lang,tourOff:guest.tourOff,seen:guest.seen})); }catch(e){}
  go('who',{},false);
}
function pickProfile(id){ if(ACC.user&&ACC.active) persist(); ACC.active=id; AC.set(ACC); loadState(); S.stack=[]; go('home',{},false); }
function addProfile(name){ const n=name.trim(); if(!n) return; const id='p'+Date.now(); const from=snapshot(); ACC.profiles.push({id,name:n,color:ACC.profiles.length}); AC.set(ACC); try{ localStorage.setItem('lf5:'+id,JSON.stringify({lang:from.lang,tourOff:from.tourOff,seen:from.seen})); }catch(e){} render(); }
function removeProfile(id){ if(ACC.profiles.length<2) return; ACC.profiles=ACC.profiles.filter(p=>p.id!==id); try{ localStorage.removeItem('lf5:'+id); }catch(e){} if(ACC.active===id){ ACC.active=ACC.profiles[0].id; AC.set(ACC); loadState(); } AC.set(ACC); render(); }
function signOut(){ persist(); ACC.known={user:ACC.user,profiles:ACC.profiles}; ACC.user=null; ACC.profiles=[]; ACC.active=null; AC.set(ACC); loadState(); S.stack=[]; closeLayer(); go('home',{},false); }
function openAcctMenu(){
  layer.innerHTML=`<div class="menuscrim" data-x></div><div class="acmenu" role="menu">${ACC.profiles.map(p=>`<button role="menuitem" data-pick="${p.id}" class="${p.id===ACC.active?'cur':''}">${avatar(p)}<span>${p.name}</span>${p.id===ACC.active?'<em>✓</em>':''}</button>`).join('')}<hr>
    <button role="menuitem" data-mgo="stuff">${u('myStuff')}</button><button role="menuitem" data-mgo="profiles">${u('manageProfiles')}</button><button role="menuitem" data-mgo="settings">${u('settingsL')}</button><button role="menuitem" data-mgo="account">${u('accountL')}</button><hr><button role="menuitem" id="menuOut">${u('signOut')}</button></div>`;
  bindLayer();
  layer.querySelectorAll('[data-pick]').forEach(b=>b.onclick=()=>pickProfile(b.dataset.pick));
  layer.querySelectorAll('[data-mgo]').forEach(b=>b.onclick=()=>go('mine',{mtab:b.dataset.mgo}));
  layer.querySelector('#menuOut').onclick=signOut;
}
function mineView(){
  const tabs=[['stuff',u('myStuff')],['progress',u('myProgress')],...(ACC.user?[['profiles',u('profilesL')]]:[]),['settings',u('settingsL')],...(ACC.user?[['account',u('accountL')]]:[])];
  if(!tabs.some(t=>t[0]===S.mtab)) S.mtab='stuff';
  const row=(k,on)=>`<label class="setrow"><span>${u(k)}</span><input type="checkbox" data-set="${k}" ${on?'checked':''}><i class="sw"></i></label>`;
  const P={
   stuff:()=>{ const cards=[...S.saved].filter(id=>CARD[id]).map(id=>CARD[id]), arts=[...S.savedA].filter(k=>F.articles[k]); const going=S.t>5&&S.t<F.runtime-1;
     return `${going?`<h2 class="sect">${u('continueWatching')}</h2><div class="grid"><button class="tile" data-go="watch"><div class="pic" style="background-image:url(${IMG(shotAt(S.t).img)})"><span class="dur">${fmt(S.t)}</span></div><i class="pprog in"><i style="width:${pct()}%"></i></i><h3>${fTitle()}</h3></button></div>`:''}
      ${S.mylist?`<h2 class="sect">${u('myList')}</h2><div class="rail posters" data-rail>${towerPoster()}</div>`:''}
      <h2 class="sect">${u('savedCards')}</h2>${cards.length?`<div class="cardgrid">${cards.map(cTile).join('')}</div>`:`<p class="empty">${u('emptySaved')}</p>`}
      ${arts.length?`<h2 class="sect">${u('savedArticles')}</h2><div class="grid">${arts.map(k=>artTile(k,F.articles[k])).join('')}</div>`:''}
      ${ACC.user?'':`<div class="signprompt"><p>${u('guestHint')}</p><button class="btn btn-primary" data-go="signin">${u('signIn')}</button></div>`}`; },
   progress:()=>progressTab(),
   profiles:()=>`<div class="proflist">${ACC.profiles.map(p=>`<div class="profrow">${avatar(p)}<b>${p.name}</b>${ACC.profiles.length>1?`<button class="linkbtn" data-rmprof="${p.id}">${u('removeL')}</button>`:''}</div>`).join('')}</div>${ACC.profiles.length<5?`<form id="profForm" class="profform"><input id="profName" placeholder="${u('profileName')}" autocomplete="off" aria-label="${u('profileName')}"><button class="btn btn-ghost" type="submit">${u('addProfile')}</button></form>`:''}`,
   settings:()=>`<div class="setlist"><button class="setrow" data-lang><span>${u('langL')}</span><em>${langOf(S.lang).native}</em></button>${row('subsDefault',S.cc)}${row('theatreDefault',S.theatre)}${ACC.user?row('notifyFilms',S.notify.films)+row('notifyStudy',S.notify.study):''}<button class="setrow" id="tourAgain"><span>${u('replayTour')}</span></button><div class="setrow muted"><span>${u('versionL')}</span><em>${APP_VERSION}</em></div></div>`,
   account:()=>`<dl class="facts acctfacts"><dt>${u('nameL')}</dt><dd>${ACC.user.name}</dd>${ACC.user.email?`<dt>${u('emailL')}</dt><dd>${ACC.user.email}</dd>`:''}<dt>${u('membership')}</dt><dd>${u('memberVal')}</dd><dt>${u('devices')}</dt><dd>${u('thisDevice')}</dd></dl>
     <h2 class="sect">${u('dataPrivacy')}</h2><div class="setlist"><div class="setrow muted"><span>${u('downloadData')}</span><em>${u('finalBuild')}</em></div><div class="setrow muted"><span>${u('deleteAcct')}</span><em>${u('finalBuild')}</em></div></div><div class="actions" style="margin-top:20px"><button class="btn btn-ghost" id="pageOut">${u('signOut')}</button></div>`
  };
  const p=activeProfile();
  return `<div class="wrap minepage"><div class="minehead">${p?avatar(p,'mid'):''}<h1>${u('myStuff')}</h1></div><div class="seg big ltabs" role="tablist">${tabs.map(([k,l])=>`<button role="tab" aria-pressed="${S.mtab===k}" data-mtab="${k}">${l}</button>`).join('')}</div><div class="minebody">${P[S.mtab]()}</div></div>`;
}
function bindAccount(){
  const on=(id,fn)=>{ const e=document.getElementById(id); if(e) fn(e); };
  on('acBtn',e=>e.onclick=openAcctMenu);
  on('pageOut',e=>e.onclick=signOut);
  on('addProf',e=>e.onclick=()=>{ S.mtab='profiles'; go('mine',{}); });
  on('listBtn',e=>e.onclick=()=>{ S.mylist=!S.mylist; persist(); const y=window.scrollY; render(); window.scrollTo(0,y); });
  on('mailForm',e=>e.onsubmit=ev=>{ ev.preventDefault(); const n=document.getElementById('fName').value.trim(); if(n) signInAs(n,document.getElementById('fMail').value.trim()); });
  on('profForm',e=>e.onsubmit=ev=>{ ev.preventDefault(); addProfile(document.getElementById('profName').value); });
  app.querySelectorAll('[data-demo]').forEach(b=>b.onclick=()=>signInAs('Demo viewer',''));
  app.querySelectorAll('[data-pick]').forEach(b=>b.onclick=()=>pickProfile(b.dataset.pick));
  app.querySelectorAll('[data-mtab]').forEach(b=>b.onclick=()=>{ S.mtab=b.dataset.mtab; render(); });
  app.querySelectorAll('[data-rmprof]').forEach(b=>b.onclick=()=>removeProfile(b.dataset.rmprof));
  app.querySelectorAll('[data-savea]').forEach(b=>b.onclick=()=>{ const k=b.dataset.savea, had=S.savedA.has(k); had?S.savedA.delete(k):S.savedA.add(k); persist(); b.textContent=S.savedA.has(k)?u('saved'):u('save'); if(!had) toast(ACC.user?u('savedToast'):u('guestHint')); });
  app.querySelectorAll('[data-set]').forEach(b=>b.onchange=()=>{ const k=b.dataset.set, v=b.checked; if(k==='subsDefault') S.cc=v; if(k==='theatreDefault') S.theatre=v; if(k==='notifyFilms') S.notify.films=v; if(k==='notifyStudy') S.notify.study=v; persist(); });
  app.querySelectorAll('[data-moment]').forEach(e=>e.onclick=()=>{ S.t=Math.max(0,+e.dataset.moment-3); persist(); go('watch',{playing:false,autoplay:true}); });
}

/* ---------- first-time walkthrough ---------- */
const TOUR={home:[['.slide','t_home'],['.top .langbtn,.bottombar [data-lang]','t_lang']],film:[['.hero .btn-primary','t_play'],['.ftabs,.bottombar','t_tabs'],['.ftabs [data-ftab="scenes"],.bottombar [data-ftab="scenes"]','t_scenes']],watch:[['#pp','t_switch']]};
let tourEnd=null, tourStep=null;
window.addEventListener('resize',()=>{ if(document.getElementById('tour')&&tourStep) tourStep(); });
function endTour(){ const t=document.getElementById('tour'); if(t) t.remove(); const f=tourEnd; tourEnd=null; if(f) f(); }
function runTour(cb){
  const steps=TOUR[S.view];
  if(!steps||S.tourOff||S.seen[S.view]||layer.innerHTML){ cb(); return; }
  S.seen[S.view]=true; persist(); tourEnd=cb;
  const show=i=>{
    const old=document.getElementById('tour'); if(old) old.remove();
    const el=[...document.querySelectorAll(steps[i][0])].find(n=>n.getBoundingClientRect().width>0); if(!el){ i+1<steps.length?show(i+1):endTour(); return; }
    if(el.getBoundingClientRect().width<40||window.innerWidth<200){ setTimeout(()=>show(i),200); return; }
    el.scrollIntoView({block:'center'});
    tourStep=()=>show(i);
    const r=el.getBoundingClientRect(), pad=8, last=i===steps.length-1;
    const d=document.createElement('div'); d.id='tour';
    const below=r.top<window.innerHeight/2;
    const w=Math.min(360,window.innerWidth-32), left=Math.max(16,Math.min(window.innerWidth-w-16,r.left+r.width/2-w/2));
    d.innerHTML=`<div class="tourhole" style="left:${r.left-pad}px;top:${r.top-pad}px;width:${r.width+pad*2}px;height:${r.height+pad*2}px"></div>
     <div class="tourtip" role="dialog" aria-live="polite" style="width:${w}px;left:${left}px;${below?`top:${r.bottom+pad+14}px`:`bottom:${window.innerHeight-r.top+pad+14}px`}"><p>${u(steps[i][1])}</p>
     <div class="tourbtns"><button class="linkbtn" id="tourSkip">${u('tourSkip')}</button><button class="btn btn-primary" id="tourNext">${last?u('tourDone'):u('tourNext')}</button></div></div>`;
    document.body.appendChild(d);
    d.querySelector('#tourNext').onclick=()=>{ if(last){ window.scrollTo(0,0); endTour(); } else show(i+1); };
    d.querySelector('#tourSkip').onclick=()=>{ S.tourOff=true; persist(); window.scrollTo(0,0); endTour(); };
    d.querySelector('#tourNext').focus();
  };
  setTimeout(()=>show(0),350);
}

/* ---------- framework (for the team; English) ---------- */
function frameworkView(){
  const types=[['Scripture','The verse behind the scene'],['Source','Rabbinic and historical texts'],['Person','Who is on screen'],['Place','Where it happens'],['Geography','The land, distances, climate'],['Dress','Clothing and how it was worn'],['Object','Things people used'],['Custom','Practice and law in daily life'],['Word','Hebrew and Aramaic terms'],['Nature','Animals, plants, seasons'],['Timeline','Where it sits in history']];
  return `<div class="wrap"><div class="fw">
  <div style="display:flex;flex-direction:column;gap:12px"><span class="eyebrow">Framework · for the team</span><h1 style="font-size:clamp(38px,5vw,64px)">One framework. Every film plugs in.</h1>
   <p class="intro">Each film is one content package. A second file holds its study layer and languages. The app reads both and builds every screen, so a new film needs new content, not new software.</p></div>
  <section style="display:flex;flex-direction:column;gap:16px"><h2>The three files</h2><div class="model" style="grid-template-columns:repeat(auto-fit,minmax(240px,1fr))">
    <div class="m"><code>content.js</code><b>The film</b><p>Film details, scenes, cast, Scene Study frames, ${CARDS.length} cards, the behind-the-story film and the quiz.</p></div>
    <div class="m"><code>study.js + articles.js</code><b>Study and languages</b><p>11 full articles, the group study guide, 12 languages, interface text, translations and subtitles.</p></div>
    <div class="m"><code>app.js</code><b>The app</b><p>Never changes per film. It reads the two files above.</p></div></div></section>
  <section style="display:flex;flex-direction:column;gap:16px"><h2>Languages</h2><p class="intro">Twelve languages: English, five global and six Indian. Changing the language changes the interface, the film details, scene and card titles, the group study guide and subtitles. Long-form text falls back to English, marked as such, until its translation is approved.</p>
   <div class="tablewrap"><table><thead><tr><th>Language</th><th>Group</th><th>In this preview</th></tr></thead><tbody>${LANGS.map(l=>`<tr><td>${l.native} · ${l.name}</td><td>${l.group}</td><td>${l.ready?'Interface, titles, group study, sample subtitles':'Subtitles at release'}</td></tr>`).join('')}</tbody></table></div></section>
  <section style="display:flex;flex-direction:column;gap:16px"><h2>Eleven card types</h2><div class="tablewrap"><table><thead><tr><th>Type</th><th>Answers</th><th>Cards in this film</th></tr></thead><tbody>${types.map(([k,d])=>`<tr><td>${k}</td><td>${d}</td><td>${CARDS.filter(c=>c.kind===k).map(c=>c.title).join(', ')}</td></tr>`).join('')}</tbody></table></div></section>
  <section style="display:flex;flex-direction:column;gap:16px"><h2>How content is made for each film</h2><div class="flow">
    <div><em>Step 1</em><b>Research</b><span>Sources gathered and locked with the script</span></div>
    <div><em>Step 2</em><b>Write</b><span>Cards, articles and the group study guide</span></div>
    <div><em>Step 3</em><b>Time</b><span>Cards placed on each scene of the locked cut</span></div>
    <div><em>Step 4</em><b>Review</b><span>Advisors check every card and article against its source</span></div>
    <div class="gold"><em>Step 5</em><b>Victoria approves</b><span>The final cut, with every card in place</span></div>
    <div><em>Step 6</em><b>Translate</b><span>Subtitles and text, checked by native speakers</span></div></div></section>
  <section style="display:flex;flex-direction:column;gap:6px"><h2>Build plan</h2><p class="intro">A proposed sequence. Timings are estimates to be confirmed with the team.</p>
   <div class="phase"><span class="when">PHASE 0 · NOW</span><div><b>Prototype and decisions</b><ul><li>Review this prototype with Victoria</li><li>Decide the course layer: build it, or connect an existing system</li><li>Agree sign-in: watch freely, sign in to save progress</li></ul></div></div>
   <div class="phase"><span class="when">PHASE 1 · WEEKS 1–6</span><div><b>Foundations</b><ul><li>Design system, the film package schema and a content tool</li><li>Video hosting, the player and subtitle tracks</li></ul></div></div>
   <div class="phase"><span class="when">PHASE 2 · WEEKS 7–12</span><div><b>The Tower of the Flock, live</b><ul><li>Home with all films; a page for each film with Watch, Read, Learn and About tabs; cards that appear on pause, and Scene Study; a first-time walkthrough</li><li>English, Spanish and Hindi first; other languages as they are approved</li><li>Accounts, saved cards, progress and analytics</li></ul></div></div>
   <div class="phase"><span class="when">PHASE 3 · WEEKS 13–20</span><div><b>Apps and courses</b><ul><li>iPhone, Android and TV apps on the same files</li><li>Course layer: assigned paths, cohorts, quiz records</li></ul></div></div>
   <div class="phase"><span class="when">EACH NEW FILM</span><div><b>A new film plugs in</b><ul><li>Fill the two files as the film is made, following the six steps</li><li>Publish the film and its study material together</li></ul></div></div></section>
  </div></div>`;
}

/* ---------- binding ---------- */
function bind(){
  bindCarousel();
  bindAccount();
  bindStudy();
  app.querySelectorAll('[data-expand]').forEach(e=>e.onclick=()=>expandPoster(e));
  app.querySelectorAll('[data-glow]').forEach(e=>{ const on=()=>setGlow(e.dataset.glow), off=()=>setGlow(viewGlow()); e.onmouseenter=on; e.onfocus=on; e.onmouseleave=off; e.onblur=off; });
  app.querySelectorAll('[data-go]').forEach(e=>e.onclick=()=>{ const v=e.dataset.go; if(v==='watch'&&S.t>=F.runtime-1) S.t=0; go(v, v==='watch'?{playing:false,autoplay:true}:(v==='film'?{ftab:'about'}:{})); });
  app.querySelectorAll('[data-back]').forEach(e=>e.onclick=goBack);
  app.querySelectorAll('[data-soon]').forEach(e=>e.onclick=()=>toast(u('comingSoon')));
  app.querySelectorAll('[data-sfilm]').forEach(e=>e.onclick=()=>go('sfilm',{sf:e.dataset.sfilm}));
  app.querySelectorAll('[data-person]').forEach(e=>e.onclick=()=>openPerson(e.dataset.person));
  app.querySelectorAll('[data-topic]').forEach(e=>e.onclick=()=>go('film',{ftab:'read',rtab:'cards',cat:e.dataset.topic}));
  app.querySelectorAll('[data-ftabgo]').forEach(e=>e.onclick=()=>go('film',{ftab:e.dataset.ftabgo}));
  { const b=document.getElementById('tourAgain'); if(b) b.onclick=()=>{ S.seen={}; S.tourOff=false; persist(); S.stack=[]; go('home',{},false); }; }
  app.querySelectorAll('[data-cat]').forEach(e=>e.onclick=()=>{ S.cat=e.dataset.cat; const y=window.scrollY; render(); window.scrollTo(0,y); });
  app.querySelectorAll('[data-lang]').forEach(e=>e.onclick=openLang);
  app.querySelectorAll('[data-search]').forEach(e=>e.onclick=openSearch);
  app.querySelectorAll('[data-ftab]').forEach(e=>e.onclick=()=>{ const fromBar=!!e.closest('.bottombar'); S.ftab=e.dataset.ftab; const y=window.scrollY; render(); const h=document.querySelector('.hero'); window.scrollTo(0,fromBar&&h?Math.max(y,h.offsetHeight-64):y); });
  app.querySelectorAll('[data-rtab]').forEach(e=>e.onclick=()=>{ S.rtab=e.dataset.rtab; const y=window.scrollY; render(); window.scrollTo(0,y); });

  
  app.querySelectorAll('[data-seek]').forEach(e=>e.onclick=()=>{ S.t=+e.dataset.seek; persist(); go('watch',{playing:false,autoplay:true}); });
  app.querySelectorAll('[data-card]').forEach(e=>e.onclick=()=>openCard(e.dataset.card));
  app.querySelectorAll('[data-backstory]').forEach(e=>e.onclick=()=>openBackstory(e.dataset.backstory));
  app.querySelectorAll('[data-article]').forEach(e=>e.onclick=()=>go('article',{article:e.dataset.article}));
  app.querySelectorAll('[data-q]').forEach(e=>e.onclick=()=>{ S.quiz[e.dataset.q]=+e.dataset.a; persist(); const y=window.scrollY; render(); window.scrollTo(0,y); });
  const r=document.getElementById('retake'); if(r) r.onclick=()=>{ S.quiz={}; persist(); render(); };
}
/* A TV remote moves focus from item to item, so paused cards behave the same way here. */
function remoteMove(key){
  const pick=S.view==='watch'?'#xray.show button,.controls button':'#app button';
  const items=[...document.querySelectorAll(pick)].filter(b=>b.offsetParent!==null&&!b.disabled);
  if(!items.length) return;
  const cur=document.activeElement;
  if(!items.includes(cur)){ (document.querySelector('#xray.show .xcard,.studybox .hot,.hero .btn-primary')||items[0]).focus(); return; }
  const c=cur.getBoundingClientRect(), cx=c.left+c.width/2, cy=c.top+c.height/2;
  let best=null,bd=Infinity;
  for(const b of items){ if(b===cur) continue; const r=b.getBoundingClientRect(), dx=r.left+r.width/2-cx, dy=r.top+r.height/2-cy;
    const ok=key==='ArrowRight'?dx>4:key==='ArrowLeft'?dx<-4:key==='ArrowDown'?dy>4:dy<-4; if(!ok) continue;
    const along=(key==='ArrowRight'||key==='ArrowLeft')?Math.abs(dx):Math.abs(dy), across=(key==='ArrowRight'||key==='ArrowLeft')?Math.abs(dy):Math.abs(dx), d=along+across*2;
    if(d<bd){bd=d;best=b;} }
  if(best){ best.focus(); best.scrollIntoView({block:S.view==='watch'?'nearest':'center',inline:'nearest'}); }
}
document.addEventListener('keydown', e=>{
  const typing=['INPUT','TEXTAREA'].includes(e.target.tagName);
  if (document.getElementById('tour')) { if(e.key==='Escape'){ S.tourOff=true; persist(); endTour(); } return; }
  if (e.key==='Escape'){ if(layer.innerHTML){ closeLayer(); if(S.view==='watch'&&!mapOpen()) paused(true); } else if(mapOpen()){ closeMap(); } else if(S.view==='watch'&&S.rev){ clearTimeout(revT); reveal(false); } else if(S.stack.length) goBack(); return; }
  if (e.key==='/' && !typing){ e.preventDefault(); openSearch(); return; }
  if (S.view==='watch' && !typing && (e.key==='f'||e.key==='F')){ toggleFull(); return; }
  if (S.view==='watch' && !typing && (e.key==='t'||e.key==='T')){ toggleTheatre(); return; }
  if (S.view==='watch' && !typing && (e.key==='m'||e.key==='M')&&window.__mute){ window.__mute(); return; }
  if (layer.innerHTML || typing || mapOpen()) return;
  if (S.view==='watch' && window.__setPlay){
    if (e.code==='Space'){ e.preventDefault(); window.__setPlay(!S.playing); return; }
    if (e.key.startsWith('Arrow') && !S.playing && e.target.id!=='scrub'){ e.preventDefault(); remoteMove(e.key); return; }
    if (window.__wake) window.__wake();
    if (e.key==='ArrowRight'||e.key==='ArrowLeft'){ e.preventDefault(); S.t=Math.max(0,Math.min(F.runtime,S.t+(e.key==='ArrowRight'?10:-10))); if(!S.playing) paused(); window.__upd(); return; }
  }
  if (e.key.startsWith('Arrow') && S.view!=='article' && S.view!=='framework') { e.preventDefault(); remoteMove(e.key); return; }
  const rail=e.target.closest&&e.target.closest('[data-rail]');
  if (rail && (e.key==='ArrowRight'||e.key==='ArrowLeft')){ const items=[...rail.querySelectorAll(':scope > button')]; const i=items.indexOf(e.target); const n=items[i+(e.key==='ArrowRight'?1:-1)]; if(n){ e.preventDefault(); n.focus(); n.scrollIntoView({block:'nearest',inline:'nearest',behavior:'smooth'}); } }
});

window.addEventListener('scroll',()=>{ const t=document.querySelector('.top'); if(t) t.classList.toggle('solid',window.scrollY>30); },{passive:true});
const h0=(location.hash||'').slice(1);
S.view=['home','film','watch','framework','mine','signin'].includes(h0)?h0:(h0==='learn'?(S.ftab='group','film'):'home');
render();
