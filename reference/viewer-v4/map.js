/* The First Century Genesis · map (from v2.1). Interface text for the map now lives in the CMS (platform text). One simple map of the land (terrain from NASA SRTM elevation data, first-century names only),
   plus name pronunciations. Loaded before app.js; everything runs when called, after app.js has defined S, F, u and CARD. */
const APP_VERSION = 'v3.0';


/* Pronunciation. Most from the script's own guide; Sarah, Reuel, Nadab and Nazareth are not in it. Stress on the capitals. */
const PRON = { elazar:'el-ah-ZAR', toviah:'toh-VEE-ah', miryam:'MEER-yam', yosef:'YOH-sef', yoel:'yoh-EL', sarah:'sah-RAH', rachel:'rah-KHEL', migdaleder:'mig-DAL EH-der', bethlehem:'bate-LEH-khem', nightshepherds:'Reuel: reh-oo-EL · Nadab: nah-DAHV' };
const pronLine = id => PRON[id] ? `<p class="pron">${PRON[id]}</p>` : '';

const MAP_NAMES = {
  en:{ galilee:'Galilee', samaria:'Samaria', judea:'Judea', sea:'The Great Sea', galsea:'Sea of Galilee', salt:'The Salt Sea', jordan:'Jordan', nazareth:'Nazareth', jerusalem:'Jerusalem', here:'Bethlehem and Migdal Eder' },
  es:{ galilee:'Galilea', samaria:'Samaria', judea:'Judea', sea:'El Gran Mar', galsea:'Mar de Galilea', salt:'El Mar Salado', jordan:'Jordán', nazareth:'Nazaret', jerusalem:'Jerusalén', here:'Belén y Migdal Eder' },
  hi:{ galilee:'गलील', samaria:'सामरिया', judea:'यहूदिया', sea:'महासागर', galsea:'गलील की झील', salt:'खारा सागर', jordan:'यरदन', nazareth:'नासरत', jerusalem:'यरूशलेम', here:'बेतलेहेम और मिग्दल एदेर' }
};
const mn = k => (MAP_NAMES[S.lang]||MAP_NAMES.en)[k] || MAP_NAMES.en[k];

/* The picture covers these bounds, so a place's position is a plain percentage */
const LAND = {n:33,s:31,w:34.2,e:36};
const at = (lat,lon) => `left:${((lon-LAND.w)/(LAND.e-LAND.w)*100).toFixed(2)}%;top:${((LAND.n-lat)/(LAND.n-LAND.s)*100).toFixed(2)}%`;

function mapThumb(){
  const k=3, pos=f=>((f*k-.5)/(k-1)*100).toFixed(2)+'%', fx=(35.2-LAND.w)/(LAND.e-LAND.w), fy=(LAND.n-31.705)/(LAND.n-LAND.s);
  return `<div class="th mapth" style="background-image:url(${IMG('map_land')});background-size:${k*100}%;background-position:${pos(fx)} ${pos(fy)}"><i></i></div>`;
}
/* Nazareth stays off the map in the player until the story reaches it */
const nazOpen = () => S.view!=='watch' || S.done || (S.maxT||0)>=745;
function mapFigure(){
  const names=[['galilee',32.86,35.12],['samaria',32.27,35.12],['judea',31.5,34.92],['sea',32.25,34.54],['galsea',32.8,35.76],['salt',31.42,35.74],['jordan',32.2,35.66]];
  return `<figure class="mapfig"><img src="${IMG('map_land')}" alt="">
    ${names.map(([k,a,b])=>`<span class="mapname" style="${at(a,b)}">${mn(k)}</span>`).join('')}
    ${nazOpen()?`<div class="mappin" style="${at(32.699,35.303)}"><i></i><span><b>${mn('nazareth')}</b><small>NAZ-uh-reth</small></span></div>`:''}
    <div class="mappin" style="${at(31.778,35.235)}"><i></i><span><b>${mn('jerusalem')}</b><small>Yerushalayim</small><small>yeh-roo-shah-LAH-yeem</small></span></div>
    <div class="mappin here" style="${at(31.705,35.2)}"><i></i><span><b>${mn('here')}</b><small>Beit Lechem: bate-LEH-khem</small><small>Migdal Eder: mig-DAL EH-der</small></span></div>
  </figure>`;
}
const mapWords = () => `<div class="mapwords"><p>${u('mapSum')}</p><p class="mapfact">${u('factJer')}</p>${nazOpen()?`<p class="mapfact">${u('factNaz')}</p>`:''}<p class="mapsmall">${u('terrainNote')}</p></div>`;

const ICO_MAP='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><path d="M9 4l6 2.5L21 4v15.5L15 22l-6-2.5L3 22V6.5zM9 4v15.5M15 6.5V22"/></svg>';
/* The Map tab: the land on one side; what it means and the places in the film on the other */
const mapTab = () => `<div class="maptab">${mapFigure()}<div class="mapright"><h2>${u('whereTitle')}</h2>${mapWords()}<h3>${u('placesL')}</h3><div class="mapplaces">${['migdaleder','fold','bethlehem','rachel','road','wayjerusalem'].map(id=>CARD[id]).filter(Boolean).map(cTile).join('')}</div></div></div>`;
const mapOpen = () => !!document.getElementById('mapx');
function closeMap(){ const m=document.getElementById('mapx'); if(!m) return; m.remove(); document.body.classList.remove('mapopen'); if(S.view==='watch'&&document.getElementById('xray')) paused(true); }
function openMap(){
  closeMap(); closeLayer();
  const d=document.createElement('div'); d.id='mapx'; d.className='mapover'; d.setAttribute('role','dialog'); d.setAttribute('aria-modal','true'); d.setAttribute('aria-label',u('whereWeAre'));
  d.innerHTML=`<div class="mapoverin">${mapFigure()}<div class="mapside"><h2>${u('whereWeAre')}</h2>${mapWords()}</div></div><button class="pbtn mapclose" data-mapclose aria-label="Close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button>`;
  document.body.appendChild(d); document.body.classList.add('mapopen');
  const c=d.querySelector('[data-mapclose]'); c.onclick=closeMap; c.focus();
}
