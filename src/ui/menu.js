import { DIFFICULTIES } from '../race/difficulty.js';
import { clock, ordinal } from './hud.js';

const $ = (id) => document.getElementById(id);
const CHEERS = ['', 'Champion of the desk!', 'So close!', 'On the podium!', 'Not bad!', 'Keep winding that key!', 'The eraser believes in you!'];

// The single card used for the start screen, pause screen and results.
export class Menu {
  constructor(race, { onPlay, onQuit, onLevel }) {
    this.race = race;
    this.mode = 'start';
    this.levels = Object.entries(DIFFICULTIES).map(([id, d]) => {
      const b = document.createElement('button');
      b.textContent = d.label;
      b.addEventListener('click', () => { onLevel(id); this.#showLevel(); });
      $('levels').append(b);
      return { id, b };
    });
    $('play').addEventListener('click', onPlay);
    $('quit').addEventListener('click', onQuit);
  }

  #showLevel() {
    for (const { id, b } of this.levels) b.setAttribute('aria-pressed', String(id === this.race.difficulty));
  }

  hide() { $('menu').hidden = true; }

  show(mode) {
    this.mode = mode;
    const { player } = this.race;
    const start = mode === 'start', results = mode === 'results';
    $('menu').hidden = false;
    $('menu-title').textContent = results ? `${player.place}${ordinal(player.place)} place!` : start ? 'Desk Racers' : 'Paused';
    $('menu-sub').textContent = results ? CHEERS[player.place] : 'Homework Dash, 3 laps';
    $('play').textContent = results ? 'Race again' : start ? 'Race!' : 'Continue';
    $('levels').hidden = mode === 'paused';
    $('quit').hidden = mode !== 'paused';
    $('keys').hidden = results;
    $('results').hidden = !results;
    this.#showLevel();
    if (results) this.updateResults();
    $('play').focus();
  }

  // Cars still on the track are filled in as they finish.
  updateResults() {
    const rows = this.race.standings.map((r) => [r.place, r.color, r.name, r.finishTime === null ? 'racing...' : clock(r.finishTime), r.isPlayer]);
    const now = JSON.stringify(rows);
    if (now === this.shown) return;
    this.shown = now;
    $('results').replaceChildren(...rows.map(([place, color, name, time, me]) => {
      const li = document.createElement('li');
      if (me) li.className = 'me';
      const dot = document.createElement('i');
      dot.style.background = color;
      const cell = (t) => Object.assign(document.createElement('span'), { textContent: t });
      li.append(cell(place), dot, cell(name), cell(time));
      return li;
    }));
  }
}
