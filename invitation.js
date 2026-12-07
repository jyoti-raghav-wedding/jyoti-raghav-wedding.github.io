const album = document.querySelector('#album');
const frames = [...album.querySelectorAll('.portrait-window a')];
const viewer = document.querySelector('#viewer');
const photo = document.querySelector('#full-photo');
const caption = document.querySelector('#caption');
let current = 0;

function showFrame(index) {
  current = (index + frames.length) % frames.length;
  const frame = frames[current];
  photo.src = frame.href;
  photo.alt = frame.querySelector('img').alt;
  caption.textContent = `${current + 1} / ${frames.length} — ${frame.dataset.caption}`;
}

if (typeof viewer.showModal === 'function') {
  frames.forEach((frame, index) => frame.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    showFrame(index);
    viewer.showModal();
  }));
  document.querySelector('#close').onclick = () => viewer.close();
  document.querySelector('#previous').onclick = () => showFrame(current - 1);
  document.querySelector('#next').onclick = () => showFrame(current + 1);
  viewer.addEventListener('click', event => { if (event.target === viewer) viewer.close(); });
  viewer.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    showFrame(current + (event.key === 'ArrowLeft' ? -1 : 1));
  });
}

const cover = document.querySelector('.cover');
const entrance = document.querySelector('#baraat');
const motion = document.querySelector('#motion');
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
let playing = !reduce.matches;
let postcardIndex = 0;
let requestId = 0;
let timer;
let albumHovered = false;
const bursts = [...entrance.querySelectorAll('.gate-burst')];
let fireworkTimer;

function scheduleFireworks() {
  clearTimeout(fireworkTimer);
  if (!playing || reduce.matches || document.hidden || entrance.hidden || entrance.classList.contains('opening')) {
    for (const burst of bursts) for (const animation of burst.getAnimations()) animation.cancel();
    return;
  }
  fireworkTimer = setTimeout(() => {
    const burst = bursts[Math.floor(Math.random() * bursts.length)];
    for (const animation of burst.getAnimations()) animation.cancel();
    burst.style.left = `${burst.closest('.right') ? 65 + Math.random() * 20 : 6 + Math.random() * 22}%`;
    burst.style.top = `${14 + Math.random() * 12}%`;
    burst.style.width = `clamp(42px, ${6 + Math.random() * 5}vw, 120px)`;
    const angle = Math.random() * 90;
    burst.animate([
      { opacity: 0, transform: `scale(.15) rotate(${angle}deg)` },
      { opacity: .75, transform: `scale(.85) rotate(${angle}deg)`, offset: .4 },
      { opacity: 0, transform: `scale(1.15) rotate(${angle}deg)` }
    ], { duration: 2400, easing: 'ease-out' });
    scheduleFireworks();
  }, 1000 + Math.random() * 1800);
}

function renderPostcard(index) {
  postcardIndex = index;
  frames.forEach((frame, i) => {
    frame.inert = i !== index;
    frame.classList.toggle('current', i === index);
  });
  document.querySelector('#postcard-note').textContent = frames[index].dataset.caption;
  document.querySelector('.stamp-caption small').textContent = `${index + 1} / ${frames.length}`;
}

function canAdvance() {
  return playing && !document.hidden && entrance.hidden && cover.classList.contains('on-screen') &&
    !viewer.open && !albumHovered && !album.contains(document.activeElement);
}
async function turnPostcard(direction, manual = false) {
  clearTimeout(timer);
  const index = (postcardIndex + direction + frames.length) % frames.length;
  const id = ++requestId;
  const next = frames[index].querySelector('img');
  next.loading = 'eager';
  try {
    await next.decode();
  } catch (error) {
    if (id !== requestId) return;
    setMotion(false);
    document.querySelector('#postcard-note').textContent = 'Photo unavailable · Retry';
    console.error('Unable to display postcard:', next.src, error);
    return;
  }
  if (id === requestId && (manual || canAdvance())) renderPostcard(index);
  schedulePost();
}

function schedulePost() {
  clearTimeout(timer);
  if (canAdvance()) timer = setTimeout(() => turnPostcard(1), 4800);
}
function setMotion(value) {
  playing = value;
  requestId++;
  document.body.classList.toggle('moving', playing);
  document.querySelector('#motion-label').textContent = playing ? 'Pause motion' : 'Play motion';
  schedulePost();
  scheduleFireworks();
}
document.querySelector('.postcard-next').onclick = () => turnPostcard(1, true);
document.querySelector('#prev-frame').onclick = () => turnPostcard(-1, true);
motion.onclick = () => setMotion(!playing);
reduce.addEventListener('change', () => setMotion(!reduce.matches));
document.addEventListener('visibilitychange', schedulePost);
document.addEventListener('visibilitychange', scheduleFireworks);
viewer.addEventListener('close', schedulePost);
album.addEventListener('focusin', schedulePost);
album.addEventListener('focusout', () => queueMicrotask(schedulePost));
album.addEventListener('pointerenter', e => { albumHovered = e.pointerType === 'mouse'; schedulePost(); });
album.addEventListener('pointerleave', () => { albumHovered = false; schedulePost(); });
const watch = new IntersectionObserver(entries => {
  let update = false;
  for (const entry of entries) {
    const visible = entry.isIntersecting && entry.intersectionRatio >= .15;
    entry.target.classList.toggle('on-screen', visible);
    if (entry.target === cover) update = true;
  }
  if (update) schedulePost();
}, { threshold: .15 });
for (const element of document.querySelectorAll('.cover, .folio, .day, .closing')) watch.observe(element);
renderPostcard(0);
album.classList.add('slideshow');
document.querySelector('.postcard-controls').hidden = motion.hidden = false;
setMotion(playing);

entrance.hidden = Boolean(location.hash);
const behindDoors = [
  document.querySelector('.skip'), document.querySelector('.masthead'), cover,
  document.querySelector('.folio'), document.querySelector('#events'),
  document.querySelector('.closing'), document.querySelector('footer'),
  document.querySelector('#music'), motion, document.querySelector('#viewer')
];
function setDoorsClosed(closed) {
  document.body.classList.toggle('invitation-closed', closed);
  for (const element of behindDoors) element.inert = closed;
}
setDoorsClosed(!entrance.hidden);
scheduleFireworks();
let startMusic = () => {};
function revealInvitation(focusNames) {
  if (entrance.hidden) return;
  entrance.hidden = true;
  setDoorsClosed(false);
  if (focusNames) document.querySelector('#names').focus({ preventScroll: true });
  schedulePost();
  scheduleFireworks();
  startMusic();
}
document.querySelector('#open-invitation').addEventListener('click', () => {
  if (!playing || reduce.matches) return revealInvitation(true);
  entrance.classList.add('opening');
  scheduleFireworks();
  const doors = entrance.querySelector('.gate-leaf').getAnimations();
  Promise.allSettled(doors.map(animation => animation.finished)).then(() => revealInvitation(true));
}, { once: true });
window.addEventListener('hashchange', () => { if (location.hash) revealInvitation(false); });

const audio = document.querySelector('#soundtrack');
if (audio.getAttribute('src')) {
  const control = document.querySelector('#music');
  const label = document.querySelector('#music-label');
  control.hidden = false;
  audio.volume = .55;
  let started = false;
  const sync = () => { label.textContent = !audio.paused ? 'Pause' : started ? 'Resume' : 'Play'; };
  for (const event of ['play', 'playing', 'pause', 'ended', 'error']) audio.addEventListener(event, sync);
  audio.addEventListener('playing', () => { started = true; sync(); });
  // If a browser still blocks sound after the doors open, the guest's next tap starts it.
  const retry = event => { if (!control.contains(event.target)) play(); };
  const play = () => {
    for (const type of ['pointerdown', 'keydown']) document.removeEventListener(type, retry, true);
    if (audio.error) audio.load();
    return audio.play().catch(error => {
      sync();
      if (error.name === 'NotAllowedError' && !started) {
        for (const type of ['pointerdown', 'keydown']) document.addEventListener(type, retry, { capture: true, once: true });
      } else if (error.name !== 'AbortError') console.error('Music could not play:', error);
    });
  };
  control.onclick = () => (audio.paused ? play() : audio.pause());
  startMusic = () => { if (!started) play(); };
  if (entrance.hidden) startMusic();
  // A second open copy of the invitation takes over instead of playing on top.
  if ('BroadcastChannel' in window) {
    const copies = new BroadcastChannel('raghav-jyoti-wedding-music');
    copies.onmessage = ({ data }) => { if (data === 'active') audio.pause(); };
    audio.addEventListener('playing', () => copies.postMessage('active'));
  }
  sync();
}
const calendarLinks = [...document.querySelectorAll('.event-cal')];
for (const [index, link] of calendarLinks.entries()) {
  const event = link.closest('.event');
  const venue = event.closest('.day').querySelector('.venue');
  const start = new Date(event.querySelector('time').dateTime).toISOString().replace(/[-:]|\.\d{3}/g, '');
  const title = event.querySelector('summary span').firstChild.textContent.trim();
  const params = new URLSearchParams({
    action: 'TEMPLATE', text: `Raghav & Jyoti: ${title}`,
    dates: `${start}/${link.dataset.end}`, ctz: 'Asia/Kolkata',
    location: title === 'Departure of the Baraat' ? '' : `${venue.querySelector('h4').textContent}, ${venue.querySelector('p').innerText.replace(/\n/g, ', ')}`,
    details: `Wedding venue: ${venue.querySelector('a').href}`
  });
  link.href = `https://calendar.google.com/calendar/render?${params}`;
  link.target = '_blank';
  link.rel = 'noopener';
  const nextEvent = calendarLinks[index + 1]?.closest('.event');
  if (nextEvent) {
    const nextMoment = document.createElement('button');
    nextMoment.type = 'button';
    nextMoment.className = 'next-moment';
    nextMoment.textContent = 'Next moment →';
    nextMoment.onclick = () => {
      nextEvent.open = true;
      const summary = nextEvent.querySelector('summary');
      summary.focus({ preventScroll: true });
      summary.scrollIntoView({ block: 'center', behavior: playing ? 'smooth' : 'instant' });
    };
    link.after(nextMoment);
  }
}

const share = document.querySelector('#share');
const status = document.querySelector('#share-status');
share.hidden = false;
share.addEventListener('click', async () => {
  const local = location.protocol === 'file:' || ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  const data = { title: 'The Wedding Post — Raghav & Jyoti',
    text: 'Join Raghav Gupta & Jyoti Thakur on 26–27 January 2027 in Kalka and Zirakpur.' };
  if (local) {
    data.text += '\n26 Jan: Haldi at 10 AM; DJ Night & Dinner at 7 PM. https://maps.app.goo.gl/NjKKW9NY3q7jwmcd9\n27 Jan: Baraat departs at 6 PM; dinner at 8 PM; pheras at midnight, into 28 Jan. https://maps.app.goo.gl/bHjhviqGZkgADJ9w6';
  } else {
    data.url = new URL(location.pathname, location.origin).href;
  }
  try {
    if (navigator.share) await navigator.share(data);
    else {
      await navigator.clipboard.writeText(data.url || data.text);
      status.textContent = local ? 'Invitation details copied.' : 'Invitation link copied.';
    }
  } catch (error) {
    if (error.name !== 'AbortError') status.textContent = `Share isn’t available here. Copy this invitation: ${data.url || data.text}`;
  }
});
