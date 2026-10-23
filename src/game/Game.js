import * as THREE from 'three';
import { Banter } from './Banter.js';
import { LANE_W, SPEED, SCORE_PER_METRE, POWERUP_BASE_DURATION, POWERUP_UPGRADE_STEP, HOVERBOARD_TIME, BUBBLES_PER_TURBO, REVIVE_KEYS, COLORS, TRAIN_H, ZONE_LENGTH } from './constants.js';
import { Player } from './Player.js';
import { Chaser } from './Chaser.js';
import { Track, zoneAt } from './Track.js';
import { Effects } from './Effects.js';
import { Input } from './Input.js';
import { Audio } from './Audio.js';
import { Save } from './Save.js';
import { WeatherCheck } from './WeatherCheck.js';
import { NewsCheck } from './NewsCheck.js';
import { NewsBoards } from './NewsBoards.js';
import { CHARACTERS, BIKES } from '../data/characters.js';
import { MISSION_SETS, MAX_MULTIPLIER, DAILY_WORDS, DAILY_REWARDS } from '../data/missions.js';

const RPS_HANDS = ['rock', 'paper', 'scissors'];

const POWERUP_COLORS = { jetpack: 0xff4d2b, sneakers: 0xff3333, magnet: 0xff5a5a, multiplier: 0x3d8bff, biryani: 0xffb347, key: 0xffd53d, token: 0x7b3fe4, letter: 0xffffff, msg_bubble: 0x25a244 };
// Flight height. Must stay under the Metro bridge deck (slab 6.70-7.30 m; rider is +2.0 m
// above this value) and over the tallest barrier (road_closed_gantry yTop 3.0).
// ---- colour grade, compiled into every built-in material (Lambert/Basic) -- no extra render pass.
// Runs after tone/colour-space conversion, so it works in display space:
//  * warm highlights / cool shadows, faded out above luma ~0.9 so whites (the Faisal Mosque) stay white
//  * a touch of saturation
//  * distant fog leans warm (the haze near the horizon), near fog stays the cool blue
// The sky (ShaderMaterial) is graded separately in its own shader. Weather/day-night only change
// light + fog colours, so the grade follows them automatically.
const IR_NOGRADE = typeof location !== 'undefined' && /[?&]nograde=1/.test(location.search);   // A/B switch for tools/qa/grade-gate.mjs
if (!THREE.ShaderChunk.__irGrade && !IR_NOGRADE) {
  THREE.ShaderChunk.__irGrade = true;
  THREE.ShaderChunk.__origFog = THREE.ShaderChunk.fog_fragment; THREE.ShaderChunk.__origDither = THREE.ShaderChunk.dithering_fragment;   // the Standoff stage renders un-graded
  THREE.ShaderChunk.fog_fragment = THREE.ShaderChunk.fog_fragment.replace(
    'gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );',
    'gl_FragColor.rgb = mix( gl_FragColor.rgb, mix( fogColor, fogColor * vec3( 1.07, 1.0, 0.9 ), smoothstep( 0.55, 1.0, fogFactor ) ), fogFactor );');
  THREE.ShaderChunk.dithering_fragment = `
  {
    vec3 gc = gl_FragColor.rgb;
    float gL = dot( gc, vec3( 0.299, 0.587, 0.114 ) );
    gc = mix( vec3( gL ), gc, 1.1 );
    float hi = smoothstep( 0.42, 0.72, gL ) * ( 1.0 - smoothstep( 0.86, 0.98, gL ) );
    float lo = 1.0 - smoothstep( 0.06, 0.42, gL );
    gc += vec3( 0.045, 0.018, -0.035 ) * hi + vec3( -0.015, 0.0, 0.035 ) * lo;
    gl_FragColor.rgb = clamp( gc, 0.0, 1.0 );
  }
` + THREE.ShaderChunk.dithering_fragment;
}

const FLY_ALTITUDE = 4.2;
// Running camera: further back with a tight lens (a telephoto chase cam). Obstacles 30 m ahead come out
// ~2x the on-screen area of a wide close cam, the horizon sits ~1/3 down the screen, and the rangers --
// who follow 3-11 m behind the rider -- are still in frame when they close in (tools/qa/chase-shot.mjs).
// Clean-running rangers at farDist (11 m) sit just under/behind the lens and stay out of shot as before.
const CAM = { h: 4.4, back: 11.5, lookY: 2.5, fov: 38 };   // horizon ~36% down the frame
const DIZZY_TIME = 5;         // seconds of teargas wooziness (does not stack past this)
const STEP = 1 / 60;          // fixed simulation substep
const MAX_STEPS = 4;          // per rendered frame; anything beyond is dropped

// ---------------------------------------------------------------- weather presets (WeatherCheck.js)
// "Night" is a bright dusk/blue-hour palette on purpose — Kamal was explicit that night must never
// read as dark or hard to see. MIN_HEMI/MIN_SUN are hard floors so no weather x night combination
// can push the scene below a playable brightness; weather-probe.mjs enforces this with a real
// pixel-luminance sample against day.
const SKY_DAY = { top: 0x2b7fe8, mid: 0xaed9f4, bottom: 0xfbe6c8, warm: 0xf4d3a6 };   // clear Islamabad blue + warm horizon band
const SKY_NIGHT = { top: 0x1c3663, mid: 0x3f6aa8, bottom: 0x8fb0d6, warm: 0x3f6aa8 };
const WEATHER_BASE = {
  day: { sky: SKY_DAY, fog: 0xbcd3e4, fogNear: 70, fogFar: 240, hemi: 1.25, sunColor: 0xffd9a8, sunI: 2.05 },   // slightly warm key, soft blue haze (darker than the old near-white fog: no blob at the vanishing point)
  night: { sky: SKY_NIGHT, fog: 0x3c6190, fogNear: 55, fogFar: 210, hemi: 1.05, sunColor: 0xbcd4ff, sunI: 1.55 },
};
const WEATHER_TWEAK = {
  clear: { hemiMul: 1, sunMul: 1, fogNearMul: 1, fogFarMul: 1, tint: null, rain: false, snow: false },
  cloudy: { hemiMul: 0.85, sunMul: 0.78, fogNearMul: 1, fogFarMul: 0.92, tint: 0x9fb0c4, rain: false, snow: false },
  haze: { hemiMul: 0.9, sunMul: 0.82, fogNearMul: 0.42, fogFarMul: 0.55, tint: 0xcdc3a4, rain: false, snow: false },   // real Islamabad smog: flat, close fog
  rain: { hemiMul: 0.82, sunMul: 0.7, fogNearMul: 0.85, fogFarMul: 0.8, tint: 0x7d93ab, rain: true, snow: false, intensity: 1 },
  storm: { hemiMul: 0.75, sunMul: 0.6, fogNearMul: 0.7, fogFarMul: 0.65, tint: 0x5c6b80, rain: true, snow: false, intensity: 1.8 },
  snow: { hemiMul: 1.05, sunMul: 0.95, fogNearMul: 0.9, fogFarMul: 0.85, tint: 0xeaf1fb, rain: false, snow: true },
};
const MIN_HEMI = 0.78;   // floor: never below ~62% of the base day hemisphere, even storm+night stacked
const MIN_SUN = 0.85;    // floor: never below ~45% of the base day sun, even storm+night stacked

export class Game {
  constructor(canvas, assets) {
    this.canvas = canvas;
    this.assets = assets;
    this.save = new Save();
    this.audio = new Audio(this.save.data.settings);
    this.listeners = {};
    this.state = 'menu';         // menu | running | paused | dying | dead | revive
    this.time = 0;
    this.distance = 0;

    // renderer — quality from settings: low | auto (default) | high. Antialias is fixed at creation.
    this.quality = this.save.data.settings.quality || 'auto';
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: this.quality === 'high', powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping;
    if (typeof document !== 'undefined' && !IR_NOGRADE && !document.getElementById('ir-vignette')) {
      const v = document.createElement('div'); v.id = 'ir-vignette';
      v.style.cssText = 'position:fixed;inset:0;pointer-events:none;background:radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 58%, rgba(40,20,10,0.22) 100%)';
      canvas.insertAdjacentElement('afterend', v);   // after the canvas, before #ui: under the HUD
    }
    this._applyQuality(this.quality);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(COLORS.fog, 60, 230);
    this.camera = new THREE.PerspectiveCamera(58, 9 / 16, 0.3, 600);
    this.camShake = 0;

    this._buildSky();
    this._buildLights();

    this.player = new Player(assets, this.scene, this.characterDef(), this.bikeDef());
    this.chaser = new Chaser(assets, this.scene);
    this.banter = new Banter(this);
    for (const root of [this.player.group, this.chaser.group]) root.traverse((o) => { if (o.isMesh || o.isSkinnedMesh) o.castShadow = true; });
    // Islamabad news headlines on the roadside billboards (NewsCheck.js / NewsBoards.js). Same contract
    // as weather: boards exist and are readable from frame 1 (evergreen lines), real headlines swap in later.
    this.news = new NewsCheck();
    this.newsBoards = new NewsBoards(this.news, () => (this.weather ? this.weather.state : null));
    this.track = new Track(assets, this.scene, this);
    this.fx = new Effects(this.scene);
    this._buildSkyline();

    // Islamabad weather + day/night (WeatherCheck.js). Never blocks boot: effective() returns a
    // safe default (clear, device-hour day/night guess) the instant it's created, and the real
    // fetch (if any) is fire-and-forget — _applyWeather just gets called again if/when it resolves.
    this.weather = new WeatherCheck();
    this._applyWeather(this.weather.effective());
    this.weather.on(() => this._applyWeather(this.weather.effective()));

    this.input = new Input(canvas);
    this.input.on((t) => this._onInput(t));

    window.addEventListener('resize', () => this.resize());
    this.resize();

    this.speed = 0;
    this.baseMultiplier = 1;
    this.run = null;
    this.powerups = {};              // kind -> remaining seconds
    this.hoverTimer = 0;
    this.invuln = 0;
    this.dizzy = 0;
    this.reviveCount = 0;
    this.dailyWord = this._dailyWord();
    this.dailyLettersCollected = this.save.data.daily.letters;
    this._setupMissionBase();

    this.slowmo = 1;
    this.frames = 0;
    this.fps = 60;
    this._fpsAcc = 0;
    this.idleCam();
    this._loop();
  }

  // ------------------------------------------------------------------ events
  on(ev, fn) { (this.listeners[ev] = this.listeners[ev] || []).push(fn); }
  emit(ev, data) { for (const f of this.listeners[ev] || []) f(data); }

  // ------------------------------------------------------------------ scene setup
  _buildSky() {
    const geo = new THREE.SphereGeometry(500, 24, 12);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color(0x4aa3ff) }, mid: { value: new THREE.Color(0x9dd3ff) }, bottom: { value: new THREE.Color(0xf2f6ff) }, warm: { value: new THREE.Color(0x9dd3ff) } },
      vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      // sky-only grade: a thin warm band at the horizon only: a taller one washed out the white skyline mosque
      fragmentShader: `uniform vec3 top; uniform vec3 mid; uniform vec3 bottom; uniform vec3 warm; varying vec3 vP; void main(){ float h = normalize(vP).y; vec3 c = h > 0.0 ? mix(mid, top, pow(h, 0.6)) : mix(mid, bottom, clamp(-h*4.0,0.0,1.0)); float b = exp(-max(h, 0.0) * 16.0); c = mix(c, warm, 0.7 * b); gl_FragColor = vec4(c,1.0); }`,
    });
    this.sky = new THREE.Mesh(geo, mat);
    this.scene.add(this.sky);
    // a few soft clouds
    this.clouds = new THREE.Group();
    const cm = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, fog: false });
    for (let i = 0; i < 14; i++) {
      const g = new THREE.Group();
      const n = 3 + Math.floor(Math.random() * 3);
      for (let k = 0; k < n; k++) {
        const s = new THREE.Mesh(new THREE.SphereGeometry(6 + Math.random() * 8, 8, 6), cm);
        s.position.set(k * 9 - n * 4, Math.random() * 3, Math.random() * 4);
        s.scale.y = 0.55;
        g.add(s);
      }
      g.position.set((Math.random() - 0.5) * 500, 60 + Math.random() * 50, -180 - Math.random() * 220);
      this.clouds.add(g);
    }
    this.scene.add(this.clouds);
    // endless ground plane under everything (dry Islamabad grass / earth)
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(700, 900), new THREE.MeshLambertMaterial({ color: 0x9db06a }));
    ground.receiveShadow = true;
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.08;
    this.ground = ground;
    this.scene.add(ground);
  }

  _buildLights() {
    this.hemi = new THREE.HemisphereLight(0xc4ddff, 0xbab2a0, 1.25);   // cool sky fill = cool shadows, neutral warm bounce
    this.scene.add(this.hemi);
    const sun = new THREE.DirectionalLight(0xfff4e0, 1.9);
    sun.position.set(-6, 14, 8);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    const sc = sun.shadow.camera;
    sc.left = -7; sc.right = 7; sc.top = 9; sc.bottom = -9; sc.near = 2; sc.far = 40;
    sun.shadow.bias = -0.0015;
    sun.shadow.normalBias = 0.02;
    this.scene.add(sun);
    this.scene.add(sun.target);
    this.sun = sun;
    const fill = new THREE.DirectionalLight(0xbfdcff, 0.75);   // cool rim from behind-right
    fill.position.set(8, 6, -10);
    this.scene.add(fill);
  }

  _buildSkyline() {
    // Far backdrop that travels with the player (skybox-like)
    this.skyline = new THREE.Group();
    const fogC = new THREE.Color(COLORS.fog);
    const add = (name, x, z, ry = 0, s = 1, tint = 0.45) => {
      const m = this.assets.prop(name); m.position.set(x, 0, z); m.rotation.y = ry; m.scale.setScalar(s);
      // unlit: the backdrop keeps its painted aerial-perspective colours whatever the sun does
      m.traverse((o) => { if (!o.isMesh) return; const mats = Array.isArray(o.material) ? o.material : [o.material]; o.material = mats.map((mm) => { const c = new THREE.MeshBasicMaterial({ map: mm.map || null, vertexColors: !!o.geometry.attributes.color, fog: false, color: new THREE.Color(0xffffff).lerp(fogC, tint) }); return c; }); if (o.material.length === 1) o.material = o.material[0]; });
      this.skyline.add(m); return m; };
    add('margalla_hills', 0, -420, 0, 2.2);
    add('margalla_hills', -260, -400, 0.3, 1.8);
    add('margalla_hills', 260, -400, -0.3, 1.8);
    // landmarks sit near the centre of the view: the street corridor hides anything far off-axis.
    // Light fog tint only, so they read as Faisal Mosque / Centaurus, not as grey ghosts.
    // Faisal Mosque and the Centaurus on the horizon, scaled up so they clear the overhead gantries;
    // hidden while their trackside twin is in view (see _updateSkyline), Centaurus only near Blue Area.
    this.skyFaisal = add('faisal_mosque', -14, -300, 0.3, 1.8, 0.18);
    this.skyCentaurus = add('centaurus', 28, -330, -0.15, 1.3, 0.2);   // faces the rider: three towers spread across the view
    this.skyParliament = add('landmark_parliament', 0, -320, 0, 1.7, 0.2);   // D-Chowk faces Parliament
    this.skyMonument = add('landmark_monument', -16, -250, 0, 1.6, 0.12);   // Shakarparian: on axis in the Red Zone run-in, mosque steps aside
    for (let i = 0; i < 10; i++) {
      const s = i % 2 ? 1 : -1;
      add('building_' + [0, 2, 3, 5][i % 4], s * (45 + Math.random() * 40), -160 - i * 18, s * Math.PI / 2 + (Math.random() - 0.5), 1.0 + Math.random() * 0.5);   // low blocks only: towers are near-field now
    }
    this.scene.add(this.skyline);
  }

  /** Apply a {bucket, is_day} weather reading to sky/fog/lights + arm rain/snow particles.
   *  Called once immediately with the safe default, and again whenever WeatherCheck resolves a
   *  real fetch. Never touches gameplay/collision — visuals + `_weatherRain`/`_weatherSnow` flags only. */
  _applyWeather(state) {
    const base = state.is_day ? WEATHER_BASE.day : WEATHER_BASE.night;
    const tweak = WEATHER_TWEAK[state.bucket] || WEATHER_TWEAK.clear;
    const skyU = this.sky.material.uniforms;
    skyU.top.value.set(base.sky.top);
    skyU.mid.value.set(base.sky.mid);
    skyU.bottom.value.set(base.sky.bottom);
    skyU.warm.value.set(base.sky.warm != null ? base.sky.warm : base.sky.mid);
    const fogColor = new THREE.Color(base.fog);
    if (tweak.tint != null) {
      const tint = new THREE.Color(tweak.tint);
      skyU.top.value.lerp(tint, 0.25);
      skyU.mid.value.lerp(tint, 0.2);
      skyU.bottom.value.lerp(tint, 0.12);
      skyU.warm.value.lerp(tint, 0.3);
      fogColor.lerp(tint, 0.4);
    }
    this.scene.fog.color.copy(fogColor);
    this.scene.fog.near = Math.max(18, base.fogNear * tweak.fogNearMul);
    this.scene.fog.far = Math.max(this.scene.fog.near + 60, base.fogFar * tweak.fogFarMul);
    this.hemi.intensity = Math.max(MIN_HEMI, base.hemi * tweak.hemiMul);
    this.sun.intensity = Math.max(MIN_SUN, base.sunI * tweak.sunMul);
    this.sun.color.set(base.sunColor);
    this._weatherRain = !!tweak.rain;
    this._weatherSnow = !!tweak.snow;
    this._weatherIntensity = tweak.intensity || 1;
  }

  /** DPR + shadow settings for a quality tier (antialias can't change after renderer creation). */
  /** Public: change render quality from the settings screen. `_applyQuality` is the internal
   *  auto-downgrade path; this keeps `quality` in step so the setting survives the session. */
  setQuality(q) {
    this.quality = q;
    this._applyQuality(q === 'auto' ? 'high' : q);
    this.save.data.settings.quality = q;
    this.save.write();
  }

  _applyQuality(q) {
    const dpr = window.devicePixelRatio || 1;
    this.renderer.setPixelRatio(q === 'low' ? 1 : Math.min(dpr, q === 'high' ? 2 : 1.5));
    this.renderer.shadowMap.enabled = q !== 'low';
    this.renderer.shadowMap.type = q === 'high' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    this.renderer.shadowMap.needsUpdate = true;
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // wider screens see less vertical => keep the runner nicely framed
    this.baseFov = w > h ? CAM.fov - 6 : CAM.fov;
    this.camera.fov = this.baseFov;
    this.camera.updateProjectionMatrix();
  }

  // ------------------------------------------------------------------ helpers
  characterDef() { return CHARACTERS.find((c) => c.id === this.save.data.character) || CHARACTERS[0]; }
  bikeDef() { return BIKES.find((b) => b.id === this.save.data.board) || BIKES[0]; }

  /** Daily Word Hunt rollover. Uses the LOCAL calendar date throughout; safe to call on every run start. */
  _dailyWord() {
    const d = new Date();
    const local = (x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
    const start = new Date(d.getFullYear(), 0, 0);
    const day = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - start) / 86400000);
    const today = local(d);
    const daily = this.save.data.daily;
    if (daily.date !== today) {
      // new day: the streak survives only if yesterday's word was completed
      const yesterday = local(new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1));
      if (daily.lastDone !== yesterday) daily.streak = 0;
      daily.date = today; daily.letters = 0; daily.done = false;
      this.save.write();
    }
    return DAILY_WORDS[day % DAILY_WORDS.length];
  }

  _setupMissionBase() {
    const s = this.save.data;
    if (!s.missionBase) {
      s.missionBase = {};
      const set = MISSION_SETS[Math.min(s.missionSet, MISSION_SETS.length - 1)];
      for (const m of set) if (m.scope === 'total') s.missionBase[m.stat] = s.stats[m.stat] || 0;
      this.save.write();
    }
  }

  get multiplier() {
    let m = this.baseMultiplier + (this.run ? this.run.boosterBonus : 0);
    if (this.powerups.multiplier > 0) m *= 2;
    return m;
  }

  // ------------------------------------------------------------------ run control
  startRun(opts = {}) {
    this.audio.init();
    this.audio.startMusic();
    const s = this.save.data;
    this.dailyWord = this._dailyWord();                  // re-run the day rollover on every start
    this.dailyLettersCollected = s.daily.letters;
    this.perk = this.characterDef().perk || null;        // 'coins' | 'shield' | 'powerups' | null
    this.distance = 0;
    this.speed = SPEED.start;
    this.baseMultiplier = Math.min(MAX_MULTIPLIER, 1 + s.missionSet);
    this.player.reset();
    this.player.setCharacter(this.characterDef(), this.bikeDef());
    this.chaser.reset();
    this.chaser.startRun();
    this.banter.reset();
    this.track.reset(opts.startDistance || 0);
    this.distance = opts.startDistance || 0;
    this.powerups = {};
    this.hoverTimer = 0;
    this.headstart = 0;   // was undefined on runs without a headstart: `undefined <= 0` is false, so the jetpack never landed
    this.invuln = 0;
    this.dizzy = 0;
    this.reviveCount = 0;
    this.slowmo = 1;
    this.bubbleCharge = s.bubbleCharge || 0;   // signal charge survives death
    this.run = {
      luckOffers: 0, luckLost: false, score: 0, coins: 0, jumps: 0, rolls: 0, powerups: 0, sneakers: 0, magnets: 0, jetpacks: 0, multipliers: 0, boxes: 0, keys: 0,
      barriersDodged: 0, stumbles: 0, hoverboards: 0, hoverNoCrash: 0, trainBumps: 0, trainJumps: 0, trainStreak: 0, letters: 0,
      signals: 0, bushes: 0, centerRolls: 0, sameLane: 0, sameLaneCur: 0, magnetCoins: 0, boosterBonus: 0, headstarts: 0,
      noCoinScore: 0, noJumpScore: 0, noRollScore: 0, noPowerupScore: 0, allPowerups: 0, kinds: new Set(), earlyCaught: 0,
      hoverCrashed: false, time: 0, tokens: 0, dodgedIds: new Set(), bubbles: 0, laps: 0,
      closeCalls: 0, newBestDistance: false, shieldUsed: false,
    };
    this._lastCloseCall = -1;
    this._laneChangeAt = -1; this._laneChangeFrom = 0;
    this._perfFrames = 0; this._perfWall = 0; this._perfChecked = false;
    this.zoneId = null;
    this.lastLap = 0;
    this.player.play('Ride');
    this.state = 'running';
    this.emit('runStart');
    if (opts.headstart && s.headstarts > 0) {
      s.headstarts--; this.save.addStat('headstarts'); this.run.headstarts++;
      this._activateHeadstart();
    }
    if (opts.booster && s.scoreBoosters > 0) {
      s.scoreBoosters--; this.run.boosterBonus = 5 + Math.floor(Math.random() * 3);
      this.emit('toast', `Score Booster +${this.run.boosterBonus}`);
    }
    this.save.write();
  }

  _activateHeadstart() {
    this.headstart = 4.5;
    this.player.setFlying(true, FLY_ALTITUDE);
    this.invuln = 5.4;   // 4.5 s flight + ~0.6 s fall
    this.audio.jetpack();
    this.emit('toast', 'HEADSTART!');
  }

  pause() { if (this.state !== 'running') return; this.state = 'paused'; this.audio.stopMusic(); this.emit('paused'); }
  resume() { if (this.state !== 'paused') return; this.state = 'running'; this.audio.init(); this.audio.startMusic(); this.emit('resumed'); }

  /** Player died. Offer revive if keys are available. */
  _die(cause) {
    if (this.state !== 'running') return;
    this.state = 'dying';
    this._clearDizzy();
    this.player.die();
    this.chaser.catchPlayer();
    this.audio.crash();
    this.audio.whistle();
    this.audio.stopMusic();
    this.camShake = 0.6;
    this.slowmo = 0.02; this.hitStop = 0.08;   // hit-stop, then 0.35 slow-mo (see _tick)
    this.fx.crash(this.player.x, this.player.y + 1, this.player.z);
    if (this.run.time < 10) { this.run.earlyCaught = 1; this.save.addStat('earlyCaught'); }
    this.banter.reset();
    this.audio.say('death');
    this.emit('dying', cause);
    this.deathCause = cause;
    this.dyingTimer = 1.6;
    if (navigator.vibrate && this.save.data.settings.haptics) navigator.vibrate(120);
  }

  /** Cost of the next revive: keys, or the coin equivalent. */
  reviveCost() {
    const keysNeeded = REVIVE_KEYS[Math.min(this.reviveCount, REVIVE_KEYS.length - 1)];
    return { keysNeeded, coinsNeeded: 120 * Math.pow(2, this.reviveCount) };
  }

  _afterDeath() {
    if (this.run && Math.floor(this.run.score) > (this.save.data.highScore || 0)) this.audio.say('highScore');
    this.state = 'dead';
    const { keysNeeded, coinsNeeded } = this.reviveCost();
    const s = this.save.data;
    this.emit('gameOver', { run: this.run, canRevive: s.keys >= keysNeeded, keysNeeded, coinsNeeded, canReviveWithCoins: s.coins >= coinsNeeded, cause: this.deathCause });
  }

  /** Spend keys to continue the run. */
  revive() {
    if (this.state !== 'dead' || (this.run && this.run.luckLost)) return false;
    const { keysNeeded } = this.reviveCost();
    if (this.save.data.keys < keysNeeded) return false;
    this.save.data.keys -= keysNeeded;
    this._doRevive();
    return true;
  }

  /** Spend banked coins (keysNeeded * 400) to continue the run. */
  reviveWithCoins() {
    if (this.state !== 'dead' || (this.run && this.run.luckLost)) return false;
    const { coinsNeeded } = this.reviveCost();
    if (this.save.data.coins < coinsNeeded) return false;
    this.save.data.coins -= coinsNeeded;
    this._doRevive();
    return true;
  }

  // ---- "Try your luck?" police standoff (rock-paper-scissors). One offer per run, free, no cost escalation.
  /** Open the standoff. False if already used this run or not at the game-over screen. */
  beginLuck() {
    if (this.state !== 'dead' || !this.run || this.run.luckOffers > 0) return false;
    this.run.luckOffers = 1;
    return true;
  }

  /** The cop's hand: 0 rock, 1 paper, 2 scissors. Uniformly random; `rpsForce` only exists via ?rps= debug querystring. */
  rpsCopPick(playerPick) {
    const idx = (p) => (typeof p === 'number' ? p : RPS_HANDS.indexOf(p));
    const me = idx(playerPick);
    if (this.rpsForce === 'win') return (me + 2) % 3;    // player's pick beats cop's
    if (this.rpsForce === 'lose') return (me + 1) % 3;
    if (this.rpsForce === 'draw') return me;
    const buf = new Uint32Array(1);
    (globalThis.crypto || { getRandomValues: (a) => { a[0] = Math.floor(Math.random() * 4294967296); } }).getRandomValues(buf);
    return buf[0] % 3;
  }

  /** Resolve one round: returns { cop, result: 'win'|'lose'|'draw' }. Pure, no state change. */
  rpsRound(playerPick) {
    const me = typeof playerPick === 'number' ? playerPick : RPS_HANDS.indexOf(playerPick);
    const cop = this.rpsCopPick(me);
    const d = (me - cop + 3) % 3;     // rock(0) beats scissors(2), paper(1) beats rock, scissors(2) beats paper
    return { cop, result: d === 0 ? 'draw' : d === 1 ? 'win' : 'lose' };
  }

  luckWin() {
    if (this.state !== 'dead' || !this.run || !this.run.luckOffers) return false;
    this._doRevive({ free: true, quiet: true });   // the cop's line already played at the reveal
    return true;
  }

  luckLose() {
    if (this.run) this.run.luckLost = true;
  }

  _doRevive(opts = {}) {
    this.dizzy = 0;
    if (!opts.free) this.reviveCount++;
    this.save.write();
    // clear the immediate neighbourhood and lift the player
    this.player.dead = false;
    this.player.rolling = 0; this.player.stumbling = 0;
    this.player.play('Ride', 0);
    this.player.setFlying(true, FLY_ALTITUDE);
    this.headstart = 2.4;
    this.invuln = 3.6;   // 2.4 s flight + fall
    this.chaser.reset(); this.chaser.startRun();
    this.slowmo = 1;
    this.state = 'running';
    this.audio.init(); this.audio.startMusic();
    if (!opts.quiet) this.audio.say('revive');
    this.emit('revived');
  }

  /** Bank the run into the save. */
  finishRun() {
    const s = this.save.data;
    const r = this.run;
    const banked = this.perk === 'coins' ? Math.ceil(r.coins * 11 / 10) : r.coins;   // Noor: +10% coins (integer maths, no float ceil)
    s.coins += banked;
    this.save.addStat('coins', banked);
    this.save.addStat('score', Math.floor(r.score));
    this.save.addScore({ score: Math.floor(r.score), coins: r.coins, distance: Math.floor(this.distance), date: new Date().toISOString().slice(0, 10), character: s.character, name: s.playerName || 'Guest' });
    this._checkMissions(true);
    this.save.write();
    this.emit('runFinished', r);
    this.run = null;
  }

  goToMenu() {
    this._clearDizzy();
    if (this.run) this.finishRun();
    this.state = 'menu';
    this.audio.stopMusic();
    this.player.reset();
    this.player.setCharacter(this.characterDef(), this.bikeDef());
    this.chaser.reset();
    this.track.reset();
    this.distance = 0;
    this.idleCam();
    this.emit('menu');
  }

  idleCam() {
    this.camTarget = new THREE.Vector3();
  }

  // ------------------------------------------------------------------ input
  _onInput(t) {
    if (t === 'pause') { if (this.state === 'running') this.pause(); else if (this.state === 'paused') this.resume(); return; }
    if (this.state === 'menu' && (t === 'tap' || t === 'up' || t === 'doubletap')) { this.emit('tapToPlay'); return; }
    if (this.state !== 'running') return;
    const p = this.player;
    switch (t) {
      case 'left': if (p.moveLane(this.dizzy > 0 ? 1 : -1)) { this.audio.swipe(); this.run.sameLaneCur = 0; this._laneChangeAt = this.run.time; this._laneChangeFrom = p.lane; } break;
      case 'right': if (p.moveLane(this.dizzy > 0 ? -1 : 1)) { this.audio.swipe(); this.run.sameLaneCur = 0; this._laneChangeAt = this.run.time; this._laneChangeFrom = p.lane; } break;
      case 'up':
        if (p.jump()) { this.audio.jump(); this.run.jumps++; this.save.addStat('jumps'); if (!this.run.firstJump) this.run.firstJump = this.run.score; this.fx.dust(p.x, p.y, p.z + 0.3, 5); }
        break;
      case 'down':
        if (p.roll()) { this.audio.roll(); this.run.rolls++; this.save.addStat('rolls'); if (p.lane === 0) { this.run.centerRolls++; this.save.addStat('centerRolls'); } if (!this.run.firstRoll) this.run.firstRoll = this.run.score; }
        break;
      case 'doubletap': this.useHoverboard(); break;
    }
  }

  useHoverboard() {
    if (this.state !== 'running' || this.player.hover || this.player.flying) return false;
    if (this.save.data.hoverboards <= 0) { this.emit('toast', `No Turbo! Collect ${BUBBLES_PER_TURBO} signal bubbles or buy one in the shop.`); return false; }
    this.save.data.hoverboards--;
    this.save.write();
    this.hoverTimer = HOVERBOARD_TIME + (this.bikeDef().bonus === 'extraHover' ? 5 : 0);
    this.player.setHover(true);
    this.run.hoverboards++; this.save.addStat('hoverboards');
    this.run.hoverCrashed = false;
    this.audio.hover();
    this.audio.say('turbo');
    this.emit('hoverboard', { time: this.hoverTimer });
    return true;
  }

  /** Rode into a teargas cloud. Never fatal — the rider just loses the plot for a few seconds. */
  _gassed() {
    const fresh = this.dizzy <= 0;
    this.dizzy = DIZZY_TIME;                      // re-dosing refreshes, never stacks
    this.run.gassed = (this.run.gassed || 0) + 1;
    this.save.addStat('gassed');
    this.camShake = Math.max(this.camShake, 0.45);
    this.audio.stumble();
    this.player.stumble();
    if (navigator.vibrate && this.save.data.settings.haptics) navigator.vibrate(60);
    this.audio.say('dizzy');
    this.emit('dizzy', DIZZY_TIME);
    if (fresh) this.emit('toast', 'TEARGAS! STEERING IS ALL WRONG');
  }

  /** Drop the teargas effect and tell the UI. The countdown only ticks while running, so anything that
   *  leaves the running state (death, menu, new run, revive) has to clear it explicitly — otherwise the
   *  haze and the "controls reversed" pill sit frozen on top of the game-over screen. */
  _clearDizzy() {
    if (this.dizzy > 0) { this.dizzy = 0; this.emit('dizzyEnd'); }
  }

  _endHoverboard(crashed) {
    this.player.setHover(false);
    this.hoverTimer = 0;
    if (!crashed) { this.run.hoverNoCrash++; this.save.addStat('hoverNoCrash'); }
    this.emit('hoverboardEnd');
  }

  // ------------------------------------------------------------------ pickups & power-ups
  _pickup(kind, letter) {
    const p = this.player;
    const s = this.save.data;
    this.fx.powerup(p.x, p.y + 1, p.z, POWERUP_COLORS[kind] || 0xffffff);
    if (['jetpack', 'sneakers', 'magnet', 'multiplier'].includes(kind)) {
      const dur = POWERUP_BASE_DURATION[kind] + POWERUP_UPGRADE_STEP * (s.upgrades[kind] || 0) + (this.perk === 'powerups' ? 3 : 0);
      this.powerups[kind] = dur;
      this.run.powerups++; this.save.addStat('powerups');
      this.run.kinds.add(kind);
      if (this.run.kinds.size >= 4) this.run.allPowerups = 1;
      if (!this.run.firstPowerup) this.run.firstPowerup = this.run.score;
      const statKey = { jetpack: 'jetpacks', sneakers: 'sneakers', magnet: 'magnets', multiplier: 'multipliers' }[kind];
      this.run[statKey]++; this.save.addStat(statKey);
      if (kind === 'jetpack') { p.setFlying(true, FLY_ALTITUDE); this.audio.jetpack(); }
      else this.audio.powerup();
      this.audio.say('powerup');
      if (kind === 'sneakers') p.superJump = true;
      this.emit('powerup', { kind, duration: dur });
    } else if (kind === 'msg_bubble') {
      this.run.bubbles++; this.save.addStat('bubbles');
      this.bubbleCharge = (this.bubbleCharge || 0) + 1;
      this.audio.letter();
      if (this.bubbleCharge >= BUBBLES_PER_TURBO) {
        this.bubbleCharge = 0; s.hoverboards++; this.emit('toast', 'SIGNAL FULL — +1 TURBO!');
      } else this.emit('toast', `SIGNAL ${this.bubbleCharge}/${BUBBLES_PER_TURBO}`);
      s.bubbleCharge = this.bubbleCharge;
      this.emit('bubbles', this.bubbleCharge);
    } else if (kind === 'biryani') {
      this.run.boxes++; this.save.addStat('boxes');
      const reward = this.openMysteryBox();
      this.audio.powerup();
      this.emit('mystery', reward);
    } else if (kind === 'key') {
      s.keys++; this.run.keys++; this.save.addStat('keys');
      this.audio.key();
      this.emit('toast', '+1 KEY');
    } else if (kind === 'token') {
      s.tokens++; this.run.tokens++; this.save.addStat('tokens');
      this.audio.key();
      this.emit('toast', '+1 TOKEN');
      const ranger = CHARACTERS.find((c) => c.tokens);
      if (ranger && s.tokens >= ranger.tokens && !s.unlockedCharacters.includes(ranger.id)) { s.unlockedCharacters.push(ranger.id); this.emit('toast', `${ranger.name.toUpperCase()} UNLOCKED!`); }
    } else if (kind === 'letter') {
      this.run.letters++; this.save.addStat('letters');
      this.dailyLettersCollected++;
      s.daily.letters = this.dailyLettersCollected;
      this.audio.letter();
      if (this.dailyLettersCollected >= this.dailyWord.length && !s.daily.done) {
        s.daily.done = true; s.daily.streak = (s.daily.streak || 0) + 1; s.daily.lastDone = s.daily.date;
        this.save.addStat('daily');
        const reward = DAILY_REWARDS[Math.min(s.daily.streak - 1, DAILY_REWARDS.length - 1)];
        if (typeof reward === 'number') { s.coins += reward; this.emit('toast', `WORD HUNT COMPLETE! +${reward} coins`); }
        else if (reward.keys) { s.keys += reward.keys; this.emit('toast', `WORD HUNT COMPLETE! +${reward.keys} keys`); }
        else if (reward.mystery) { s.mysteryBoxes += reward.mystery; this.emit('toast', 'WORD HUNT COMPLETE! +1 Mystery Box'); }
      } else this.emit('letter', { letter, index: this.dailyLettersCollected });
    }
    this.save.write();
    this._checkMissions();
  }

  openMysteryBox() {
    const s = this.save.data;
    const r = Math.random();
    let reward;
    if (r < 0.45) {
      const c = [50, 100, 150, 250, 500][Math.floor(Math.random() * 5)];
      // in a run the coins ride along in run.coins (banked + counted once by finishRun); otherwise bank now
      if (this.run) this.run.coins += c; else { s.coins += c; this.save.addStat('coins', c); }
      reward = { type: 'coins', amount: c };
    }
    else if (r < 0.62) { s.keys++; reward = { type: 'keys', amount: 1 }; }
    else if (r < 0.78) { s.hoverboards++; reward = { type: 'hoverboard', amount: 1 }; }
    else if (r < 0.88) { s.tokens++; this.save.addStat('tokens'); if (this.run) this.run.tokens++; reward = { type: 'token', amount: 1 }; }
    else if (r < 0.95) { s.headstarts++; reward = { type: 'headstart', amount: 1 }; }
    else { s.scoreBoosters++; reward = { type: 'booster', amount: 1 }; }
    const ranger = CHARACTERS.find((c) => c.tokens);
    if (ranger && s.tokens >= ranger.tokens && !s.unlockedCharacters.includes(ranger.id)) { s.unlockedCharacters.push(ranger.id); reward.unlock = ranger.name; }
    this.save.write();
    return reward;
  }

  // ------------------------------------------------------------------ missions
  missionProgress() {
    const s = this.save.data;
    const set = MISSION_SETS[Math.min(s.missionSet, MISSION_SETS.length - 1)];
    return set.map((m, i) => {
      let v;
      if (m.scope === 'run') v = this.run ? this._runStat(m.stat) : 0;
      else v = (s.stats[m.stat] || 0) - (s.missionBase[m.stat] || 0);
      const done = s.missionDone[i] || v >= m.target;
      return { ...m, value: Math.min(m.target, done ? m.target : v), done };
    });
  }

  _runStat(stat) {
    const r = this.run;
    if (!r) return 0;
    switch (stat) {
      case 'score': return Math.floor(r.score);
      case 'distance': return Math.floor(this.distance);
      case 'noCoinScore': return Math.floor(r.coins > 0 ? (r.firstCoin || 0) : r.score);
      case 'noJumpScore': return Math.floor(r.jumps > 0 ? (r.firstJump || 0) : r.score);
      case 'noRollScore': return Math.floor(r.rolls > 0 ? (r.firstRoll || 0) : r.score);
      case 'noPowerupScore': return Math.floor(r.powerups > 0 ? (r.firstPowerup || 0) : r.score);
      case 'sameLane': return Math.floor(r.sameLane);
      default: return r[stat] || 0;
    }
  }

  _checkMissions(final = false) {
    const s = this.save.data;
    if (s.missionSet >= MISSION_SETS.length) return;
    const prog = this.missionProgress();
    let changed = false;
    prog.forEach((m, i) => { if (m.done && !s.missionDone[i]) { s.missionDone[i] = true; changed = true; this.audio.mission(); this.emit('missionComplete', m); } });
    if (s.missionDone.every(Boolean)) {
      s.missionSet++;
      s.missionDone = [false, false, false];
      s.missionBase = {};
      const set = MISSION_SETS[Math.min(s.missionSet, MISSION_SETS.length - 1)];
      for (const m of set) if (m.scope === 'total') s.missionBase[m.stat] = s.stats[m.stat] || 0;
      this.baseMultiplier = Math.min(MAX_MULTIPLIER, 1 + s.missionSet);
      this.emit('missionSetComplete', { set: s.missionSet, multiplier: this.baseMultiplier });
      changed = true;
    }
    if (changed) this.save.write();
  }

  // ------------------------------------------------------------------ main loop
  _loop() {
    requestAnimationFrame(() => this._loop());
    const now = performance.now();
    const wall = this._lastFrame === undefined ? STEP : (now - this._lastFrame) / 1000;
    this._lastFrame = now;
    // fps from real wall-clock deltas (never clamped)
    this._fpsAcc += wall; this.frames++;
    if (this._fpsAcc > 1) { this.fps = this.frames / this._fpsAcc; this.frames = 0; this._fpsAcc = 0; }
    this.time += wall;
    if (this.state === 'paused') { this._render(); return; }
    if (this.state === 'running' && this.run && this.run.time < 4) { this._perfFrames++; this._perfWall += wall; }
    // fixed 1/60 s substeps so game time tracks wall time; at most MAX_STEPS per frame, the rest is dropped
    this._acc = Math.min((this._acc || 0) + wall, MAX_STEPS * STEP);
    let steps = 0;
    while (this._acc >= STEP - 1e-9 && steps < MAX_STEPS) { this._acc -= STEP; steps++; this._tick(STEP); }
    const dt = Math.min(0.25, wall) * this.slowmo;   // camera / particles: clamp so a hidden tab can't fling them
    this.fx.update(dt);
    this._updateCamera(dt);
    if (this.standoff) this.standoff.update(Math.min(0.1, wall));
    this._render();
  }

  /** One fixed simulation step. `raw` is unscaled game-clock time; slow-mo scales it. */
  _tick(raw) {
    const dt = raw * this.slowmo;
    if (this.state === 'running') this._update(dt);
    else if (this.state === 'dying') {
      this.dyingTimer -= raw;
      if (this.hitStop > 0) { this.hitStop -= raw; if (this.hitStop <= 0) this.slowmo = 0.35; }
      else this.slowmo += (1 - this.slowmo) * dt * 2;
      this.player.update(dt, 0, false);
      this.chaser.update(dt, this.player, 0, false);
      if (this.dyingTimer <= 0) this._afterDeath();
    } else if (this.state !== 'paused') {
      this.player.update(dt, 0, false);
      this.chaser.update(dt, this.player, 0, false, this.state === 'menu');
      this.track.coins.update(dt, this.player, false, this.player.z + 30);
    }
  }

  _update(dt) {
    const p = this.player;
    const r = this.run;
    r.time += dt;

    // speed
    const targetSpeed = Math.min(SPEED.max, SPEED.start + this.distance * SPEED.perMetre);
    let speed = targetSpeed;
    if (this.headstart > 0) { speed = SPEED.headstart; this.headstart -= dt; if (this.headstart <= 0 && !(this.powerups.jetpack > 0)) p.setFlying(false); }
    if (p.hover) speed *= (this.bikeDef().bonus === 'speed' ? 1.5 : 1.35);
    this.speed = speed;
    this.audio.intensity = Math.min(1, this.distance / 2000);

    // move
    const dz = speed * dt;
    p.z -= dz;
    this.distance += dz;
    r.score += dz * SCORE_PER_METRE * this.multiplier;

    // zones & the D-Chowk milestone every 3000 m
    const zone = zoneAt(this.distance);
    if (zone.id !== this.zoneId) { this.zoneId = zone.id; this.emit('zone', zone); }
    const lap = Math.floor(this.distance / ZONE_LENGTH);
    if (lap > this.lastLap) {
      this.lastLap = lap; r.laps = lap; this.save.addStat('dchowk');
      const bonus = 250 * lap;
      r.coins += bonus;
      this.audio.mission();
      this.audio.say('milestone');
      this.emit('milestone', { lap, bonus });
    }

    // beat the previous best distance (once per run)
    const best = this.save.data.bestDistance;
    if (best > 0 && !r.newBestDistance && this.distance > best) {
      r.newBestDistance = true;
      this.audio.mission();
      this.emit('toast', 'NEW RECORD DISTANCE!');
    }

    // 'auto' quality: if the first 4 s of a run render under 28 fps, drop to low settings for this session
    if (r.time >= 4 && !this._perfChecked) {
      this._perfChecked = true;
      if (this.quality === 'auto' && !this._perfDropped && this._perfWall > 0 && this._perfFrames / this._perfWall < 28) {
        this._perfDropped = true;
        this._applyQuality('low');
        this.emit('toast', 'Performance mode');
      }
    }

    // same lane tracking
    r.sameLaneCur += dt; r.sameLane = Math.max(r.sameLane, r.sameLaneCur);

    // timers
    for (const k of Object.keys(this.powerups)) {
      if (this.powerups[k] > 0) {
        this.powerups[k] -= dt;
        if (this.powerups[k] <= 0) {
          this.powerups[k] = 0;
          if (k === 'jetpack' && this.headstart <= 0) { p.setFlying(false); this.invuln = Math.max(this.invuln, 0.8); }
          if (k === 'sneakers') p.superJump = false;
          this.emit('powerupEnd', k);
        }
      }
    }
    if (this.hoverTimer > 0) { this.hoverTimer -= dt; if (this.hoverTimer <= 0) this._endHoverboard(false); }
    if (this.invuln > 0) this.invuln -= dt;
    if (this.dizzy > 0) { this.dizzy -= dt; if (this.dizzy <= 0) { this.dizzy = 0; this.emit('dizzyEnd'); } }

    // world
    const prevZ = p.z + dz;
    this.track.update(p.z, dt, speed);
    const wasGrounded = p.grounded;
    const prevGround = p.groundY;
    p.groundY = this.track.groundHeight(p);
    p.update(dt, speed, true);
    // re-sample the ground at the post-move position: at 36 m/s one step is 0.6 m, enough for the bumper to
    // enter a container roof before the pre-move sample saw it (collide() below uses the post-move bounds)
    if (!p.flying && !p.dead) {
      const g2 = this.track.groundHeight(p);
      if (g2 > p.y + 1e-6) { const wasAir = !p.grounded; p.snapTo(g2); p._sync(); if (wasAir) { this.audio.landing(); this.fx.dust(p.x, p.y, p.z, 6); if (g2 > TRAIN_H - 0.5) { r.trainJumps++; this.save.addStat('trainJumps'); } } }
      else if (p.grounded && g2 > p.groundY) { p.groundY = g2; p.y = g2; p._sync(); }
    }

    // landings (a buffered jump re-launches inside p.update, so it also counts as a landing)
    if ((!wasGrounded && p.grounded) || p.bufferedJump) {
      this.audio.landing();
      this.fx.dust(p.x, p.y, p.z, 6);
      if (p.groundY > TRAIN_H - 0.5) {
        r.trainJumps++; this.save.addStat('trainJumps'); r.trainStreak++;
      } else r.trainStreak = 0;
    }
    if (p.bufferedJump) {
      p.bufferedJump = false;
      this.audio.jump(); r.jumps++; this.save.addStat('jumps'); if (!r.firstJump) r.firstJump = r.score; this.fx.dust(p.x, p.y, p.z + 0.3, 5);
    }
    // fell off a train? nothing special. Jetpack flame
    if (this.powerups.jetpack > 0 && p.flying) this.track.airCoins(p.z, p.flyAltitude);
    if (p.flying) { this.fx.jet(p.x - 0.22, p.y + 0.7, p.z + 0.4); this.fx.jet(p.x + 0.22, p.y + 0.7, p.z + 0.4); }
    // weather particles (WeatherCheck.js) — spawn ahead of the player, purely cosmetic
    if (this._weatherRain && Math.random() < dt * 16 * this._weatherIntensity) this.fx.rain(p.x + (Math.random() - 0.5) * 7, p.y + 6 + Math.random() * 3, p.z - 8 - Math.random() * 25);
    if (this._weatherSnow && Math.random() < dt * 7) this.fx.snow(p.x + (Math.random() - 0.5) * 7, p.y + 6 + Math.random() * 3, p.z - 8 - Math.random() * 25);
        if (p.grounded && !p.flying && Math.random() < dt * 10) this.fx.dust(p.x, p.y, p.z + 1.0, 1);
    if (p.hover && p.grounded) { this.fx.hoverTrail(p.x + 0.2, p.y + 0.6, p.z + 1.4); this.fx.turboTrail(p.x, p.y + 0.3, p.z + 1.2); this.camShake = Math.max(this.camShake, 0.08); }
    if (p.rolling > 0 && p.grounded) this.fx.sparks(p.x + 0.55, p.y + 0.08, p.z + 0.3);

    // coins
    const magnet = this.powerups.magnet > 0;
    const got = this.track.coins.update(dt, p, magnet, p.z + 25);
    if (got.length) {
      for (const c of got) this.fx.coin(c.x, c.y, c.z);
      const coinMult = (this.bikeDef().bonus === 'doubleCoins' && p.hover) ? 2 : 1;
      r.coins += got.length * coinMult;
      if (magnet) { r.magnetCoins += got.length; this.save.addStat('magnetCoins', got.length); }
      if (!r.firstCoin) r.firstCoin = r.score;
      this.audio.coin();
      this.emit('coins', r.coins);
    }

    // collisions
    const lowrider = this.bikeDef().bonus === 'lowrider' && p.hover;
    const events = this.track.collide(p, prevZ, this.invuln > 0 || p.flying);
    for (const e of events) {
      if (e.type === 'pickup') { this._pickup(e.kind, e.letter); continue; }
      if (e.type === 'stumble') {
        if (p.hover) continue;   // turbo ploughs through cones, tyres and rangers
        r.stumbles++; this.save.addStat('stumbles');
        if (e.obstacle.type === 'tyre_stack') { r.bushes++; this.save.addStat('bushes'); } else if (e.obstacle.type === 'ranger') { r.rangers = (r.rangers || 0) + 1; this.save.addStat('rangers'); } else { r.signals++; this.save.addStat('signals'); }
        this.audio.stumble();
        this.camShake = 0.25;
        const caught = this._chaserStumble();
        p.stumble();
        this.emit('stumble');
        if (caught) { this._die('caught'); return; }
        continue;
      }
      if (e.type === 'sideswipe') {
        if (p.hover) { p.bounceBack(); continue; }
        r.trainBumps++; this.save.addStat('trainBumps');
        this.audio.stumble();
        this.camShake = 0.3;
        const caught = this._chaserStumble();
        p.bounceBack();
        p.stumble();
        this.emit('stumble');
        if (caught) { this._die('caught'); return; }
        continue;
      }
      if (e.type === 'gas') {
        if (!p.hover) this._gassed();             // Turbo blasts through the cloud
        continue;
      }
      if (e.type === 'death') {
        if (lowrider && e.obstacle.kind === 'barrier' && e.obstacle.type !== 'police_barricade') continue;
        if (p.hover) {
          // board saves you once
          this.fx.boardBreak(p.x, p.y + 0.3, p.z);
          this.audio.boardBreak();
          r.hoverCrashed = true;
          this._endHoverboard(true);
          this.invuln = 1.6;
          if (e.obstacle.kind === 'train' && !e.obstacle.moving) { p.y = p.groundY = e.obstacle.yTop; p.grounded = true; p.vy = 0; }   // hop onto the roof, don't run inside it
          e.obstacle.counted = true;   // a crash is not a dodge
          this.camShake = 0.4;
          this.emit('toast', 'TURBO saved you!');
          continue;
        }
        if (e.obstacle.kind === 'train') { r.trainBumps++; this.save.addStat('trainBumps'); }
        this._die(e.cause);
        return;
      }
    }

    // barrier dodge counting: barrier passed behind the player without hitting
    const canCloseCall = this.invuln <= 0 && !p.flying;
    for (const o of this.track.obstacles) {
      if (o.kind === 'barrier' && !o.counted && o.zNear > p.z + 1.0 && o.lane === p.lane) {
        o.counted = true;
        if (Math.abs(p.x - o.lane * LANE_W) < 1.2) {
          r.barriersDodged++; this.save.addStat('barriersDodged');
          // close call: barely cleared it in the air, or ducked under a gantry / teargas cloud
          const overhang = !p.grounded && (p.y - o.yTop) < 0.35;
          const ducked = p.rolling > 0 && (o.type === 'road_closed_gantry' || o.type === 'teargas');
          if (canCloseCall && (overhang || ducked)) this._closeCall();
        }
      }
      // close call: swerved out of this obstacle's lane just before reaching it
      if (!o.passed && o.zNear > p.z && (o.kind === 'train' || o.kind === 'solid' || o.kind === 'barrier')) {
        o.passed = true;
        const wasOnIt = o.kind === 'train' && p.y > o.yTop - 0.5;
        if (canCloseCall && !wasOnIt && o.lane === this._laneChangeFrom && o.lane !== p.targetLane && r.time - this._laneChangeAt < 0.3) this._closeCall();
      }
    }

    // sneakers indicator: stretch the runner a tiny bit while active
    this.chaser.update(dt, p, speed, true);
    this.banter.update(dt);

    // world re-basing to keep float precision
    if (p.z < -2000) {
      const shift = 2000;
      p.z += shift; this.track.shift(shift); this.fx.shift(shift);
      this.chaser.group.position.z += shift;
    }

    // periodic mission check
    this._missionTick = (this._missionTick || 0) + dt;
    if (this._missionTick > 0.5) { this._missionTick = 0; this._checkMissions(); }

    this.emit('hud', { score: Math.floor(r.score), coins: r.coins, multiplier: this.multiplier, powerups: this.powerups, hover: this.hoverTimer, speed, distance: this.distance, bubbles: this.bubbleCharge || 0, fast: this._speedPull() > 0.6 });
  }

  /** 0..1 how far along the base speed ramp we are (headstart / turbo can push it to 1). */
  _speedPull() { return Math.max(0, Math.min(1, (this.speed - SPEED.start) / (SPEED.max - SPEED.start))); }

  /** Rangers close in on a stumble — unless Guddu's shield eats the first one of the run. */
  _chaserStumble() {
    if (this.perk === 'shield' && !this.run.shieldUsed) { this.run.shieldUsed = true; this.emit('toast', 'GUDDU SHRUGS IT OFF'); return false; }
    const caught = this.chaser.stumble();
    this.banter.stumbleCall();
    return caught;
  }

  /** Near-miss reward. Throttled to one per 0.6 s of run time. */
  _closeCall() {
    const r = this.run;
    if (r.time - this._lastCloseCall < 0.6) return;
    this._lastCloseCall = r.time;
    const p = this.player;
    this.fx.sparks(p.x, p.y + 0.6, p.z);
    this.camShake = Math.max(this.camShake, 0.12);
    this.audio.say('closeCall');
    this.audio.whoosh();
    r.score += 50 * this.multiplier;
    r.closeCalls++; this.save.addStat('closeCalls');
    this.emit('toast', 'CLOSE CALL +50');
  }

  _updateCamera(dt) {
    const p = this.player;
    const cam = this.camera;
    const speedPull = this.state === 'running' ? this._speedPull() : 0;
    if (this.state === 'menu') {
      // slow sway across the FRONT of the bike (the rider faces -z): a full orbit swung the camera behind the rangers,
      // so a ranger filled the frame and hid the rider on the home screen. From the front they stay behind him.
      const a = Math.sin(this.time * 0.25) * 0.9;
      const target = new THREE.Vector3(Math.sin(a) * 4.6, 2.0, -Math.cos(a) * 4.6);
      cam.position.lerp(target, Math.min(1, dt * 3));
      cam.lookAt(0, 1.1, 0);
    } else if (this.state === 'dying' || this.state === 'dead') {
      // swing to the side so we see the runner get caught
      const side = p.lane <= 0 ? 1 : -1;
      const target = new THREE.Vector3(Math.max(-4.2, Math.min(4.2, p.x + side * 2.8)), p.y + 3.4, p.z + 4.6);
      cam.position.lerp(target, Math.min(1, dt * 2.5));
      cam.lookAt(p.x, p.y + 0.9, p.z - 0.5);
    } else {
      const yFollow = p.flying ? p.y - 0.6 : Math.min(p.y, p.groundY + 0.6) * 0.9;
      this._camY = this._camY === undefined ? yFollow : this._camY + (yFollow - this._camY) * Math.min(1, dt * 5);
      // speed reads as speed: camera drops, pulls back and widens as the run accelerates
      const target = new THREE.Vector3(p.x * 0.5, this._camY + CAM.h - speedPull * 0.4, p.z + CAM.back + speedPull * 1.2);   // see CAM
      cam.position.lerp(target, Math.min(1, dt * 10));
      cam.lookAt(p.x * 0.5, this._camY + CAM.lookY, p.z - 8);
    }
    // teargas: the world tips and swims until it wears off
    if (this.dizzy > 0) {
      const t = this.time, f = Math.min(1, this.dizzy / DIZZY_TIME);
      cam.position.x += Math.sin(t * 2.1) * 0.85 * f;
      cam.position.y += Math.sin(t * 1.4 + 1) * 0.3 * f;
      cam.rotateZ(Math.sin(t * 1.7) * 0.13 * f);
    }
    // shake applies in every state so the death hit lands too
    if (this.camShake > 0) {
      this.camShake -= dt;
      cam.position.x += (Math.random() - 0.5) * this.camShake * 0.6;
      cam.position.y += (Math.random() - 0.5) * this.camShake * 0.6;
    }
    // widen the lens with speed, and more when going fast (turbo / jetpack / headstart)
    const wantFov = (this.baseFov || 60) + speedPull * 8 + ((this.state === 'running' && p.hover) ? 12 : (this.state === 'running' && (p.flying || this.speed > 40)) ? 7 : 0);
    if (Math.abs(cam.fov - wantFov) > 0.05) { cam.fov += (wantFov - cam.fov) * Math.min(1, dt * 4); cam.updateProjectionMatrix(); }
    this.sky.position.set(cam.position.x, 0, p.z);
    this.ground.position.z = p.z - 200;
    this.skyline.position.z = p.z;
    if (this.skyFaisal) {
      // an on-axis skyline landmark in every zone: Faisal Mosque behind Faisal Ave, the Chokepoint and
      // the Red Zone; Centaurus over Blue Area / D-Chowk. A copy hides only while its trackside twin is
      // actually on screen.
      const d = ((this.distance || 0) % ZONE_LENGTH + ZONE_LENGTH) % ZONE_LENGTH;
      if (!this._frustum) { this._frustum = new THREE.Frustum(); this._pv = new THREE.Matrix4(); }
      cam.updateMatrixWorld(); this._pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this._frustum.setFromProjectionMatrix(this._pv);
      let twinF = false, twinC = false, twinM = false;
      for (const dd of this.track.decor) {
        const n = dd.mesh.userData.poolName;
        // only counts when it is close enough to actually read (fog hides it beyond ~200 m)
        if ((n === 'landmark_faisal' || n === 'landmark_centaurus' || n === 'landmark_monument') && dd.mesh.visible && p.z - dd.z < (n === 'landmark_centaurus' ? 320 : 220) && this._frustum.intersectsObject(dd.mesh)) { if (n === 'landmark_centaurus') twinC = true; else if (n === 'landmark_monument') twinM = true; else twinF = true; }
      }
      const monZone = d > 1550 && d < 1950;
      this.skyFaisal.visible = d < 2600 && !twinF && !twinM && !monZone;
      this.skyMonument.visible = monZone && !twinM;   // never two monuments at once
      this.skyCentaurus.visible = (d < 700 || d > 2600) && !twinC;   // Blue Area + Jinnah Ave / D-Chowk; hides while the trackside one is in view
      this.skyParliament.visible = d > 2600;
    }
    this.clouds.position.z = p.z;
    this.sun.position.set(p.x - 3, 14, p.z + 9);   // more frontal: both verges catch the key (left-verge truck art sat in shade)
    this.sun.target.position.set(p.x, 0, p.z - 10);
    this.sun.target.updateMatrixWorld();
  }

  _render() { if (this.standoff) this.standoff.render(this.renderer); else this.renderer.render(this.scene, this.camera); }
}
