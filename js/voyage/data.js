// The regions of the cloud sea: where things stand, the light, the wind.
export const REGIONS = [
  {
    id: 'mist', name: 'Vịnh Sương Sớm', seed: 11, reach: 330, wind: [70, 8.5], sea: [2.6, 9, 3],
    dock: { x: 0, z: 0 }, great: { x: -60, z: -760 },
    lamps: [{ id: 'A', x: 0, z: -180 }, { id: 'B', x: 230, z: -330 }, { id: 'C', x: -210, z: -390 }, { id: 'D', x: 60, z: -560 }, { id: 'F', x: 20, z: -360 }],
    rocks: [
      { x: -120, z: -170, r: 30, h: 46, s: 1, shape: 0 }, { x: 120, z: -190, r: 17, h: 74, s: 2, shape: 1 }, { x: 160, z: -480, r: 40, h: 58, s: 3, shape: 0 }, { x: -110, z: -520, r: 19, h: 96, s: 4, shape: 1 },
      { x: -330, z: -260, r: 52, h: 88, s: 5, shape: 0 }, { x: 360, z: -240, r: 26, h: 120, s: 6, shape: 1 }, { x: 330, z: -620, r: 60, h: 104, s: 7, shape: 0 }, { x: -300, z: -640, r: 34, h: 66, s: 8, shape: 2 },
      { x: 110, z: -820, r: 24, h: 130, s: 9, shape: 1 }, { x: -230, z: -930, r: 70, h: 140, s: 10, shape: 0 }, { x: 250, z: -1010, r: 48, h: 90, s: 12, shape: 2 }, { x: -70, z: 120, r: 26, h: 34, s: 13, shape: 0 },
      { x: 560, z: -480, r: 90, h: 190, s: 14, shape: 0 }, { x: -560, z: -520, r: 80, h: 170, s: 15, shape: 0 },
    ],
    leaf: [[0.42, 0.20, 0.22], [0.52, 0.28, 0.27], [0.17, 0.21, 0.07], [0.23, 0.25, 0.09]],
    sky: { sun: [62, 9], sunCol: [3.5, 2.05, 1.25], zen: [0.10, 0.17, 0.42], hor: [0.95, 0.55, 0.47], glow: [1.05, 0.44, 0.24], amb: [0.42, 0.40, 0.58], haze: 1150, night: 0, aurora: 0, exposure: 0.60 },
  },
];
