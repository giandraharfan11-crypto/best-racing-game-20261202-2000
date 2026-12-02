// Senja Ridge Rally — config.js
// One clear job: every tunable constant of the game — the mountain track, the
// cars, the race rules and the sunset palette — in a single place.

export const GAME_TITLE = 'Senja Ridge Rally';
export const GAME_TAGLINE = 'Rally senja di pegunungan — 3 lap, 4 mobil, 1 garis finish.';
export const WORLD_WIDTH = 3600;
export const WORLD_HEIGHT = 2400;
export const TRACK_WIDTH = 124;
export const TOTAL_LAPS = 3;
export const COUNTDOWN_SECONDS = 3;

// The mountain circuit: a closed loop of control points. The right-hand side
// climbs the ridge in hairpin switchbacks; the top runs along the ridge; the
// left-hand side drops back down to the start straight. The loop is sampled
// with a Catmull-Rom spline in track.js.
export const TRACK_CONTROL_POINTS = [
  { x: 620, y: 1900 },
  { x: 1380, y: 1960 },
  { x: 2150, y: 1860 },
  { x: 2580, y: 1520 },
  { x: 2320, y: 1220 },
  { x: 2790, y: 980 },
  { x: 2520, y: 620 },
  { x: 3010, y: 420 },
  { x: 2640, y: 250 },
  { x: 1850, y: 190 },
  { x: 1180, y: 300 },
  { x: 700, y: 470 },
  { x: 430, y: 820 },
  { x: 820, y: 1060 },
  { x: 420, y: 1420 },
  { x: 480, y: 1760 },
];

// Checkpoints that validate a lap: a lap only counts after the car has passed
// every sector gate, so cutting a corner can never skip a lap.
export const CHECKPOINT_FRACTIONS = [0.25, 0.5, 0.75];

// Car specs. Four cars that play differently: the player car is balanced,
// the rivals trade top speed for grip, acceleration for stability, and so on.
export const CARS = [
  {
    id: 'komet',
    name: 'Komet',
    driver: 'Kamu',
    body: '#ffb020',
    roof: '#7a3c00',
    stripe: '#fff3d6',
    topSpeed: 545,
    acceleration: 400,
    braking: 760,
    grip: 3.4,
    driftGrip: 1.55,
    isPlayer: true,
  },
  {
    id: 'seroja',
    name: 'Seroja',
    driver: 'Seroja',
    body: '#19c2b8',
    roof: '#053f3c',
    stripe: '#d9fffa',
    topSpeed: 560,
    acceleration: 370,
    braking: 720,
    grip: 3.1,
    driftGrip: 1.4,
    isPlayer: false,
  },
  {
    id: 'bara',
    name: 'Bara',
    driver: 'Bara',
    body: '#e5484d',
    roof: '#4d0a12',
    stripe: '#ffe1e1',
    topSpeed: 530,
    acceleration: 440,
    braking: 800,
    grip: 3.6,
    driftGrip: 1.7,
    isPlayer: false,
  },
  {
    id: 'lumut',
    name: 'Lumut',
    driver: 'Lumut',
    body: '#7ac74f',
    roof: '#1d3a10',
    stripe: '#efffdc',
    topSpeed: 552,
    acceleration: 385,
    braking: 740,
    grip: 3.25,
    driftGrip: 1.5,
    isPlayer: false,
  },
];

// Sunset palette. The world is a dusk mountainside: warm sky light on the
// ridge, cool purple shade in the valleys, amber asphalt.
export const PALETTE = {
  grassLight: '#5d7a4a',
  grassDark: '#42592f',
  grassDusk: '#6b5a6e',
  rock: '#7d7468',
  rockDark: '#5c5348',
  asphalt: '#3a3a44',
  asphaltEdge: '#2c2c34',
  kerbRed: '#d64545',
  kerbWhite: '#f2ead8',
  line: '#ffd76a',
  pine: '#2e5230',
  pineDark: '#1f3a22',
  pineSnow: '#cfe3d8',
  sunGlow: '#ff9a3d',
  skyTop: '#2b1e4f',
  skyMid: '#7a3a6e',
  skyLow: '#ff7a3d',
  hudPanel: 'rgba(16, 12, 32, 0.72)',
  hudText: '#fff6e0',
  hudAccent: '#ffb020',
};

// Speed shown on the dial: display km/h = world px/s * this factor.
export const SPEED_DISPLAY_FACTOR = 0.52;

// Camera tuning: how far the view pulls back at speed, and where it sits
// on the title screen, the grid and the finish.
export const CAMERA = {
  titleZoom: 0.42,
  countdownZoom: 0.85,
  baseZoom: 0.92,
  speedZoomOut: 0.22,
  followRate: 4.5,
};

// Physics tuning shared by every car.
export const PHYSICS = {
  reverseSpeed: 170,
  offTrackDrag: 0.62,
  offTrackGrip: 1.9,
  wallBounce: 0.35,
  wallSpeedLoss: 0.55,
  driftTurnBoost: 1.9,
  driftSpeedLoss: 0.35,
  skidMarkMinSpeed: 240,
  dustMinSpeed: 200,
};

// Rival rubber-banding: how far ahead or behind the player a rival may sit
// before the field is gently pulled back together, so the race stays close.
export const RUBBER_BAND = {
  maxLead: 0.16,
  maxTrail: 0.16,
  catchUp: 34,
  fallBack: 30,
};
