const CACHE_NAME='langstrasse-bordello-v38';
const PRECACHE=[
  './',
  './index.html',
  './lineup.html',
  './manifest.webmanifest',
  './icon.svg',
  './crew.js?v=38-1',
  './jukebox.js?v=38-1',
  './tunes.js?v=38-1',
  './bus.js?v=38-1',
  './cast.js?v=38-1',
  './entrances.js?v=38-1',
  './fights.js?v=38-1',
  './roadblock.js?v=38-1',
  './furniture.js?v=38-1',
  './smash.js?v=38-1',
  './drops.js?v=38-1',
  './street.js?v=38-1',
  './venues.js?v=38-1',
  './claus.js?v=38-1',
  './moves.js?v=38-1',
  './wardrobe.js?v=38-1',
  './receipt.js?v=38-1',
  './events.js?v=38-1',
  './night.js?v=38-1',
  './railscape.js?v=38-1',
  './carriages.js?v=38-1',
  './inspectors.js?v=38-1',
  './train-sound.js?v=38-1',
  './train.js?v=38-1',
  './soundstage.js?v=38-1',
  './assets/polizei.webp',
  './assets/audio/new/combo13.wav',
  './assets/audio/new/combo17.wav',
  './assets/audio/new/combo5.wav',
  './assets/audio/new/combo9.wav',
  './assets/audio/new/kebab-bibi.wav',
  './assets/audio/new/kebab.wav',
  './assets/audio/new/laugh-bibi.wav',
  './assets/audio/new/laugh.wav',
  './assets/audio/new/low-bibi.wav',
  './assets/audio/new/low.wav',
  './assets/audio/new/perfect-bibi.wav',
  './assets/audio/new/perfect-lucky.wav',
  './assets/audio/new/perfect-marco.wav',
  './assets/audio/new/perfect-uli.wav',
  './assets/audio/new/rage.wav',
  './assets/audio/new/roxy-bass.wav',
  './assets/audio/new/roxy-drums.wav',
  './assets/audio/new/roxy-guitar.wav',
  './assets/audio/new/roxy-sax.wav',
  './assets/audio/new/roxy-singer.wav',
  './assets/audio/new/victory-bibi.wav',
  './assets/audio/new/victory-lucky.wav',
  './assets/audio/new/victory-marco.wav',
  './assets/audio/new/victory-uli.wav',
  './assets/links-a-wreck.webp', './assets/links-b-wreck.webp',
  './assets/clubs-wreck.webp', './assets/locales-wreck.webp',
  './assets/links-a.webp', './assets/links-b.webp',
  './assets/clubs.webp', './assets/locales.webp', './assets/artists.webp',
  './assets/patrons-a.webp', './assets/patrons-b.webp',
  './assets/doors.webp', './assets/thugs.webp',
  './assets/langstrasse-night.png', './assets/friends.webp',
  './assets/pickpocket.webp', './assets/claus-sprites.webp', './assets/pusher-sprites.webp',
  './assets/atlas.js', './assets/lucky.webp', './assets/portraits.webp',
  './assets/lucky-portrait.webp', './assets/uli-portrait.webp',
  './assets/duo.webp', './assets/melee.webp', './assets/gotthard.webp',
  ...['lucky-attack','uli-attack','uli-special','marco-attack','marco-special']
    .map(name=>'./assets/audio/voices/announcer/'+name+'.wav'),
  ...['play/','clean/',''].flatMap(folder=>['lucky','uli','marco','bibi'].flatMap(id=>
    (id==='lucky' && folder!=='play/' ? ['attack'] : ['attack','special'])
      .map(event=>'./assets/audio/voices/'+folder+id+'-'+event+'.wav'))),
  './assets/audio/betonriff.wav', './assets/audio/nachtzug.wav', './assets/audio/neonsturm.wav',
  './assets/audio/gleis31.wav', './assets/audio/kreis4.wav', './assets/audio/vollgas.wav',
  './assets/audio/stage-1-superhero-cc0.ogg',
  './assets/audio/stage-2-jungle-battle-cc0.ogg',
  './assets/audio/stage-3-oldschool-action-cc0.ogg'
];

self.addEventListener('install',event=>{
  event.waitUntil(caches.open(CACHE_NAME).then(cache=>cache.addAll(PRECACHE)).then(()=>self.skipWaiting()));
});

self.addEventListener('activate',event=>{
  event.waitUntil(
    caches.keys()
      .then(keys=>Promise.all(keys.filter(key=>key.startsWith('langstrasse-bordello-') && key!==CACHE_NAME).map(key=>caches.delete(key))))
      .then(()=>self.clients.claim())
  );
});

self.addEventListener('fetch',event=>{
  if (event.request.method!=='GET') return;
  if (event.request.mode==='navigate') {
    const page = new URL(event.request.url).pathname.endsWith('/lineup.html') ? './lineup.html' : './index.html';
    event.respondWith(
      fetch(event.request)
        .then(response=>{
          if (response.ok) {
            const copy=response.clone();
            caches.open(CACHE_NAME).then(cache=>cache.put(page,copy));
          }
          return response;
        })
        .catch(()=>caches.match(page))
    );
    return;
  }
  event.respondWith(caches.match(event.request).then(cached=>cached||fetch(event.request)));
});
