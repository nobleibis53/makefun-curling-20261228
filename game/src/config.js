// Aurora Curling - shared constants: world geometry in metres, pixel scale, physics tuning.
// World axes: x runs down the sheet from the hack (x=0) toward the backboard,
// y runs across the sheet, centred on the centre line (y=0).

export const WORLD = {
  hackX: 0,            // delivery end of the sheet
  teeX: 21.0,          // tee line: centre of the house
  backlineX: 23.2,     // stones fully past this are out of play
  hoglineX: 6.4,       // stones not fully past this at rest are out of play
  halfWidth: 2.375,    // sheet half width (4.75 m wide sheet)
  backboardX: 24.2,    // stones hitting the backboard stop there
};

export const HOUSE = {
  cx: WORLD.teeX,
  cy: 0,
  ringsM: [0.152, 0.61, 1.22, 1.83], // button, 4ft, 8ft, 12ft radii
  twelveFoot: 1.83,
};

export const STONE = {
  radiusM: 0.145,      // 29 kg granite, ~29 cm across
  massKg: 19.0,
};

export const PIX = {
  scale: 52,           // pixels per metre
  width: 1280,
  height: 800,
  sheetCentreY: 400,   // canvas y of world y=0
};

// Physical tuning. Friction is expressed as deceleration (m/s^2); a delivered
// stone travels roughly 21-28 m depending on the weight chosen.
export const PHYSICS = {
  decelBase: 1.0,         // unswept deceleration
  decelSwept: 0.78,       // deceleration while a sweeper works the stone
  curlBase: 0.08,         // sideways accel from rotation, unswept, at moderate speed
  curlSweptFactor: 0.45,  // sweeping flattens the curl as well as extending the run
  curlSlowBoost: 1.0,     // curl tightens as the stone slows toward its stop
  restSpeed: 0.05,        // below this the stone is considered at rest
  maxSpeed: 8.2,          // full-hack weight top speed (m/s)
  bumperRestitution: 0.35, // sheet walls are snowbanks: they eat energy
  stoneRestitution: 0.94,  // granite-on-granite keeps nearly all relative speed
};

// Match shape: mixed doubles spirit, five stones a side, four ends.
export const MATCH = {
  stonesPerEnd: 5,
  endsTotal: 4,
  teamNames: ['Frost', 'Ember'],
  colors: {
    Frost: { body: '#3e8ec4', dark: '#255a80', light: '#9fccec' },
    Ember: { body: '#c4503a', dark: '#7d2e1f', light: '#eea08d' },
  },
};

// Weight presets: keys 1/2/3 lock the delivery weight so a player can aim the
// line without also riding the power bar. Draw reaches the tee at ~79% power.
export const WEIGHT_PRESETS = [
  { label: 'guard weight', power: 0.52 },
  { label: 'draw weight', power: 0.74 },
  { label: 'hack weight · heavy', power: 0.95 },
];

export const SCENES = {
  title: 'title', aiming: 'aiming', sliding: 'sliding',
  settled: 'settled', endBreak: 'endBreak', final: 'final',
};
