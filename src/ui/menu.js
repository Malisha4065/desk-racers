import { DIFFICULTIES } from '../race/difficulty.js';
import { CARS, statsFor } from '../race/cars.js';
import { TRACKS } from '../tracks/index.js';
import { QUALITY } from '../render/quality.js';
import { bestLaps, isOpen, places } from '../core/progress.js';
import { clock, ordinal } from './hud.js';

const $ = (id) => document.getElementById(id);
const CHEERS = ['', 'Champion of the bedroom!', 'So close!', 'On the podium!', 'Not bad!', 'Keep winding that key!', 'The eraser believes in you!'];
const LEVEL_NAMES = { easy: 'Easy', medium: 'Medium', hard: 'Hard', final: 'Final' };
const LOCK = '<svg viewBox="0 0 24 24"><path d="M7 11V8a5 5 0 0 1 10 0v3" fill="none" stroke="#fff6e3" stroke-width="2.4"/><rect x="5" y="10.5" width="14" height="10" rx="2.5" fill="#fff6e3"/></svg>';

const make = (tag, props, ...kids) => { const el = Object.assign(document.createElement(tag), props); el.append(...kids); return el; };

// Every menu screen. choice holds what will be raced: { mode, track, car, difficulty }.
export class Menu {
  constructor(choice, on) {
    this.choice = choice;
    this.on = on;
    this.trail = []; // Pages to return to with Back.
    this.page = 'start';
    const click = (id, fn) => $(id).addEventListener('click', () => { on.click(); fn(); });
    click('to-race', () => this.#setup('race'));
    click('to-trial', () => this.#setup('trial'));
    click('play', () => on.play());
    click('resume', () => on.resume());
    click('restart', () => on.restart());
    click('again', () => on.restart());
    click('next', () => { choice.track = this.nextTrack; on.play(); });
    for (const b of $('menu').querySelectorAll('.quit')) b.addEventListener('click', () => { on.click(); on.quit(); });
    for (const b of $('menu').querySelectorAll('[data-to]')) b.addEventListener('click', () => { on.click(); this.#open(b.dataset.to); });
    for (const b of $('menu').querySelectorAll('[data-back]')) b.addEventListener('click', () => { on.click(); this.back(); });

    this.trackTiles = TRACKS.map((t, i) => {
      const info = make('small');
      const lock = make('span', { className: 'lock', innerHTML: LOCK });
      const b = make('button', { className: 'tile' }, make('img', { src: `./thumbs/${t.id}.webp`, alt: '', draggable: false }), lock, make('span', { textContent: t.name }), info);
      b.addEventListener('click', () => { if (isOpen(i)) { choice.track = t.id; on.click(); on.choose(); } this.#refresh(); });
      $('tracks').append(b);
      return { t, i, b, info, lock };
    });
    this.carTiles = CARS.map((c) => {
      const bars = make('span', { className: 'bars' });
      for (const [name, v] of Object.entries(statsFor(c))) { const bar = make('i'); bar.style.setProperty('--v', `${Math.round(v * 100)}%`); bars.append(make('span', { textContent: name }), bar); }
      const dot = make('span', { className: 'dot' });
      dot.style.background = c.color;
      const b = make('button', { className: 'tile' }, dot, make('span', { textContent: c.name }), make('small', { textContent: c.about }), bars);
      b.addEventListener('click', () => { choice.car = c.id; on.click(); on.choose(); on.car(c); this.#refresh(); });
      $('cars').append(b);
      return { id: c.id, b };
    });
    const options = (box, entries, pick) => entries.map(([id, { label }]) => {
      const b = make('button', { textContent: label });
      b.addEventListener('click', () => { pick(id); on.click(); this.#refresh(); });
      $(box).append(b);
      return { id, b };
    });
    this.levels = options('levels', Object.entries(DIFFICULTIES), (id) => { choice.difficulty = id; on.choose(); });
    this.qualities = options('quality', [...Object.entries(QUALITY), ['auto', { label: 'Automatic' }]], (id) => on.quality(id));
    for (const id of ['music', 'effects']) $(id).addEventListener('input', () => on.volume(id, Number($(id).value) / 100));
  }

  #setup(mode) {
    this.choice.mode = mode;
    if (!isOpen(TRACKS.findIndex((t) => t.id === this.choice.track))) this.choice.track = TRACKS[0].id;
    this.#open('setup');
  }

  #open(page) {
    this.trail.push(this.page);
    this.#draw(page);
  }

  back() {
    if (this.trail.length) this.#draw(this.trail.pop());
    else if (this.page === 'paused') this.on.resume();
  }

  hide() { $('menu').hidden = true; }

  show(page, race) {
    this.trail = [];
    this.race = race;
    this.#draw(page);
  }

  #draw(page) {
    this.page = page;
    $('menu').hidden = false;
    $('menu').dataset.page = page;
    for (const s of $('card').children) s.hidden = s.dataset.page !== page;
    this.#refresh();
    if (page === 'results') this.#results();
    const box = $('card').querySelector('section:not([hidden])');
    (box.querySelector('.main:not([hidden])') ?? box.querySelector('button')).focus();
  }

  #refresh() {
    const { choice } = this, best = bestLaps(), done = places(), trial = choice.mode === 'trial';
    const press = (list, id) => { for (const x of list) x.b.setAttribute('aria-pressed', String((x.t?.id ?? x.id) === id)); };
    press(this.trackTiles, choice.track);
    press(this.carTiles, choice.car);
    press(this.levels, choice.difficulty);
    $('setup-title').textContent = trial ? 'Time trial: beat your own ghost' : 'Choose a track';
    $('levels').hidden = trial;
    for (const { t, i, b, info, lock } of this.trackTiles) {
      const open = isOpen(i);
      b.setAttribute('aria-disabled', String(!open));
      lock.hidden = open;
      const result = trial ? best[t.id] && `Best ${clock(best[t.id])}` : done[t.id] && `Best result: ${done[t.id]}${ordinal(done[t.id])}`;
      info.textContent = open ? result || LEVEL_NAMES[t.difficulty] : `Top 3 in ${TRACKS[i - 1].name} opens this`;
    }
    const { volumes, quality, level } = this.on.settings();
    for (const id of ['music', 'effects']) $(id).value = Math.round(volumes[id] * 100);
    press(this.qualities, quality);
    $('quality-note').textContent = quality === 'auto' ? `Using ${QUALITY[level].label} on this computer.` : QUALITY[level].about;
    if (this.race) $('paused-sub').textContent = this.race.track.data.name;
  }

  #results() {
    const { player, track } = this.race, i = TRACKS.findIndex((t) => t.id === track.data.id);
    const next = TRACKS[i + 1], unlocked = this.on.unlocked();
    $('results-title').textContent = `${player.place}${ordinal(player.place)} place!`;
    $('results-sub').textContent = !next && player.place === 1 ? 'You won the Grand Room Tour. The whole bedroom is yours!' : CHEERS[player.place];
    $('unlocked').hidden = !unlocked;
    if (unlocked) $('unlocked').textContent = `New track: ${unlocked.name}!`;
    this.nextTrack = next?.id;
    $('next').hidden = !next || !isOpen(i + 1);
    $('again').classList.toggle('main', $('next').hidden);
    this.updateResults();
  }

  // Cars still on the track are filled in as they finish.
  updateResults() {
    const rows = this.race.standings.map((r) => [r.place, r.color, r.name, r.finishTime === null ? 'racing...' : clock(r.finishTime), r.isPlayer]);
    const now = JSON.stringify(rows);
    if (now === this.shown) return;
    this.shown = now;
    $('results').replaceChildren(...rows.map(([place, color, name, time, me]) => {
      const dot = make('i');
      dot.style.background = color;
      return make('li', { className: me ? 'me' : '' }, make('span', { textContent: place }), dot, make('span', { textContent: name }), make('span', { textContent: time }));
    }));
  }

  // Arrow keys and gamepad: jump to the nearest button in that direction.
  move(dir) {
    const all = [...$('card').querySelectorAll('section:not([hidden]) :is(button, input)')].filter((b) => b.offsetParent);
    const now = document.activeElement;
    if (!all.includes(now)) { all[0]?.focus(); return; }
    if (now.type === 'range' && (dir === 'left' || dir === 'right')) {
      now.value = Number(now.value) + (dir === 'left' ? -5 : 5);
      now.dispatchEvent(new Event('input'));
      return;
    }
    const mid = (el) => { const r = el.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; };
    const [x, y] = mid(now), side = dir === 'left' || dir === 'right', sign = dir === 'left' || dir === 'up' ? -1 : 1;
    let best = null, score = Infinity;
    for (const b of all) {
      const [bx, by] = mid(b), along = (side ? bx - x : by - y) * sign, off = Math.abs(side ? by - y : bx - x);
      if (b === now || along < 4 || (side && off > 30)) continue;
      const s = along + off * (side ? 2 : 0.35);
      if (s < score) { score = s; best = b; }
    }
    best?.focus();
  }

  confirm() { if ($('card').contains(document.activeElement)) document.activeElement.click(); }
}
