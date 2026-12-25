import { ITEMS } from '../race/powerups.js';

const $ = (id) => document.getElementById(id);
export const clock = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`;
export const ordinal = (n) => ['st', 'nd', 'rd'][n - 1] ?? 'th';

const ICONS = {
  band: '<ellipse cx="32" cy="32" rx="25" ry="14" fill="none" stroke="#ff6a4d" stroke-width="7" transform="rotate(-25 32 32)"/>',
  marbles: '<circle cx="21" cy="40" r="12" fill="#e4572e"/><circle cx="44" cy="41" r="12" fill="#3fa7a0"/><circle cx="32" cy="20" r="12" fill="#a56be0"/><g fill="#fff9"><circle cx="17" cy="36" r="3"/><circle cx="40" cy="37" r="3"/><circle cx="28" cy="16" r="3"/></g>',
  glue: '<path d="M8 40c0-9 10-8 14-14s16-10 21-1 14 5 14 14-12 13-25 13S8 50 8 40z" fill="#f4f7ff"/><path d="M20 36c3-5 8-5 11-7" stroke="#b9c6dd" stroke-width="4" fill="none" stroke-linecap="round"/>',
  bubble: '<circle cx="32" cy="32" r="24" fill="#bfeaff66" stroke="#dff5ff" stroke-width="4"/><path d="M18 26a16 16 0 0 1 10-10" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round"/>',
};

// Only touches the page when a value really changes.
function text(id) {
  const el = $(id);
  let old = null;
  return (v) => { if (v !== old) { old = v; el.textContent = v; } };
}

export class Hud {
  constructor() {
    this.race = null; // Set when a track opens.
    this.lap = text('lap');
    this.time = text('time');
    this.best = text('best');
    this.speed = text('speed');
    this.count = text('count');
    this.message = text('message');
    this.itemName = text('item-name');
    this.until = 0;
    this.goUntil = 0;
    this.reset();
  }

  reset() {
    this.until = 0;
    this.goUntil = 0;
    this.shownPlace = 0;
    this.shownItem = undefined;
    $('place').hidden = $('item').hidden = !!this.race?.trial;
    this.message('');
  }

  say(words, seconds = 1.2) {
    this.message(words);
    this.until = this.race.time + seconds;
  }

  update() {
    const { race } = this, { player, progress, car } = race;
    this.speed(String(Math.round(Math.abs(car.speed) * 3.6)));
    this.lap(race.autoReturn ? race.trial ? `Lap ${Math.max(1, progress.lap)}` : `Lap ${Math.min(race.laps, Math.max(1, progress.lap))}/${race.laps}` : 'Free driving');
    this.time(clock(race.trial ? progress.lapTime : player.finishTime ?? race.raceTime));
    if (race.trial) this.best(race.trial.best ? `Ghost ${clock(race.trial.best.time)}${progress.lastLap ? `   Last ${clock(progress.lastLap)}` : ''}` : 'Set a first lap to get a ghost');
    else this.best(progress.bestLap ? `Last ${clock(progress.lastLap)}   Best ${clock(progress.bestLap)}` : '');
    if (race.state === 'countdown') this.count(String(Math.max(1, Math.ceil(race.countdown))));
    else this.count(race.time < this.goUntil ? 'Go!' : '');
    if (player.place !== this.shownPlace) {
      this.shownPlace = player.place;
      $('place').innerHTML = `${player.place}<small>${ordinal(player.place)}</small>`;
    }
    if (player.item !== this.shownItem) {
      this.shownItem = player.item;
      $('item').classList.toggle('full', !!player.item);
      $('item-icon').innerHTML = player.item ? `<svg viewBox="0 0 64 64">${ICONS[player.item]}</svg>` : '';
      this.itemName(player.item ? `${ITEMS[player.item]} (E)` : '');
    }
    $('boost').firstElementChild.style.transform = `scaleX(${player.boost.toFixed(3)})`;
    $('boost').classList.toggle('on', car.boosting);
    if (progress.wrongWay > 0.8 && race.autoReturn && race.state === 'racing') this.say('Wrong way!', 0.3);
    if (race.time > this.until) this.message('');
    $('fade').classList.toggle('on', player.fallTimer > 0.42);
  }
}
