/**
 * Ranger <-> rider banter. While the run is going the ranger closes in, shouts a cheeky line (pet names,
 * "stop!" calls, a joke set-up) and the rider fires back the punchline. Lines come from src/data/banter.js.
 *
 * Why it never feels repetitive: exchanges are dealt from a shuffled bag that is SAVED between sessions, so
 * every joke is heard once before any is repeated (N jokes x ~35 s apart = well over an hour of play).
 *
 * Everything is fail-soft and runs on game time (pausing the game pauses the banter). It never speaks over
 * the rarer high-priority voice lines (death, revive, high score, standoff), and never during the tutorial,
 * jetpack/headstart, teargas or a stumble.
 */
import { EXCHANGES, CALLS } from '../data/banter.js';

const KEY = 'islamabad-runner-banter-v1';
const FIRST_AT = 14;                 // seconds into a run before the first exchange
const GAP = [26, 40];                // seconds of clear running between exchanges
const REPLY_PAUSE = 0.3;             // beat between the ranger's line and the rider's comeback
const CALL_GAP = 9;                  // min seconds between stop-calls on stumbles

const rand = (a, b) => a + Math.random() * (b - a);
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

export class Banter {
  constructor(game) {
    this.game = game;
    this.bag = this._loadBag();
    this.step = 'idle';              // idle | ranger | reply | rider
    this.t = 0;
    this.next = FIRST_AT;
    this.cur = null;
    this.callAt = -Infinity;
    this.heard = 0;
  }

  _loadBag() {
    try {
      const b = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (Array.isArray(b?.bag) && b.n === EXCHANGES.length && b.bag.every((i) => Number.isInteger(i) && i >= 0 && i < EXCHANGES.length)) return b.bag;
    } catch (e) { /* no storage / corrupt: start a fresh deal */ }
    return shuffle(EXCHANGES.map((_, i) => i));
  }
  _saveBag() { try { localStorage.setItem(KEY, JSON.stringify({ n: EXCHANGES.length, bag: this.bag })); } catch (e) { /* ignore */ } }

  /** Deal the next exchange; when the bag runs dry reshuffle (never starting with the one just heard). */
  _deal() {
    if (!this.bag.length) {
      const last = this.cur?.id;
      this.bag = shuffle(EXCHANGES.map((_, i) => i));
      if (this.bag.length > 1 && EXCHANGES[this.bag[this.bag.length - 1]].id === last) this.bag.unshift(this.bag.pop());
    }
    const i = this.bag.pop();
    this._saveBag();
    return EXCHANGES[i];
  }

  reset() { this._end(); this.next = FIRST_AT; this.t = 0; this.callAt = -Infinity; this._prefetch(); }

  /** Start fetching the NEXT exchange's clips so they are decoded before they are needed. */
  _prefetch() {
    const e = EXCHANGES[this.bag[this.bag.length - 1]];
    if (e) this.game.audio.voice.prefetch([e.id + '_r', e.id + '_b']);
  }

  /** True when it is a good moment to talk. */
  _calm() {
    const g = this.game, p = g.player;
    if (g.state !== 'running') return false;
    if (g.run && g.run.time < FIRST_AT - 1) return false;
    if (!g.save.data.tutorialDone) return false;
    if (g.save.data.settings.voice === false || g.save.data.settings.sfx === false) return false;
    if (p.flying || g.headstart > 0 || g.dizzy > 0 || g.chaser.isNear) return false;
    return true;
  }

  update(dt) {
    this.t += dt;
    if (this.step === 'idle') {
      this.next -= dt;
      if (this.next <= 0) {
        if (!this._calm() || !EXCHANGES.length) { this.next = 3; return; }   // try again shortly
        this._begin();
      }
      return;
    }
    // abort cleanly if the run changes under us (stumble, powerup flight, death...)
    if (!this._calm() && this.step !== 'rider') { this._end(); this.next = rand(...GAP); return; }
    this.timer -= dt;
    if (this.timer > 0) return;
    if (this.step === 'ranger') { this.step = 'reply'; this.timer = REPLY_PAUSE; }
    else if (this.step === 'reply') {
      this.step = 'rider';
      this.timer = this._say(this.cur.id + '_b', this.cur.b, 'rider') + 0.5;
    } else { this._end(); this.next = rand(...GAP); }
  }

  _begin() {
    this.cur = this._deal();
    this.heard++;
    this._prefetch();
    this.game.chaser.tease(true);                      // ranger jogs into frame for the exchange
    this.step = 'ranger';
    this.timer = this._say(this.cur.id + '_r', this.cur.r, 'ranger');
  }

  _end() {
    if (this.step !== 'idle') this.game.chaser?.tease(false);
    this.step = 'idle';
    this.game.emit('banterHide');
  }

  /** Speak one line + caption. Returns its length in seconds. */
  _say(id, line, who) {
    this.game.emit('banter', { who, text: line.roman });
    return this.game.audio.voice.playLine(id, line.roman, who);
  }

  /** The ranger yells a stop-call when the rider stumbles. Rate-limited, never over another banter. */
  stumbleCall() {
    if (!CALLS.length || this.step !== 'idle') return;
    const g = this.game;
    if (g.save.data.settings.voice === false || !g.save.data.tutorialDone) return;
    if (this.t - this.callAt < CALL_GAP) return;
    this.callAt = this.t;
    const c = CALLS[Math.floor(Math.random() * CALLS.length)];
    const dur = this._say(c.id, c, 'ranger');
    clearTimeout(this._callTimer);
    this._callTimer = setTimeout(() => { if (this.step === 'idle') this.game.emit('banterHide'); }, (dur + 0.6) * 1000);
  }
}
