export const DEFAULT_SYNTH_NOTE_DURATION = '8n';
export const DRUM_STEP_OFF = 0;
export const DRUM_STEP_ON = 1;

export const INITIAL_DRUM_KIT_LIST = [
  'kick',
  'snare',
  'hiHatClose',
  'hiHatOpen',
  'crash',
  'ride',
  'tom',
];

export const INITIAL_SYNTH_DATA = {
  synth1: {
    patterns: [
      [
        { time: '0:0:0', note: 'C4', duration: '8n' },
        { time: '0:0:1', note: null },
        { time: '0:0:2', note: null },
        { time: '0:0:3', note: null },

        { time: '0:1:0', note: 'C4', duration: '8n' },
        { time: '0:1:1', note: null },
        { time: '0:1:2', note: null },
        { time: '0:1:3', note: null },

        { time: '0:2:0', note: 'C4', duration: '8n' },
        { time: '0:2:1', note: null },
        { time: '0:2:2', note: null },
        { time: '0:2:3', note: null },

        { time: '0:3:0', note: 'E4', duration: '8n' },
        { time: '0:3:1', note: null },
        { time: '0:3:2', note: null },
        { time: '0:3:3', note: null },
      ],
      [
        { time: '0:0:0', note: 'C2', duration: '8n' },
        { time: '0:0:1', note: null },
        { time: '0:0:2', note: null },
        { time: '0:0:3', note: null },

        { time: '0:1:0', note: 'C2', duration: '8n' },
        { time: '0:1:1', note: null },
        { time: '0:1:2', note: null },
        { time: '0:1:3', note: null },

        { time: '0:2:0', note: 'C2', duration: '8n' },
        { time: '0:2:1', note: null },
        { time: '0:2:2', note: null },
        { time: '0:2:3', note: null },

        { time: '0:3:0', note: 'E2', duration: '8n' },
        { time: '0:3:1', note: null },
        { time: '0:3:2', note: null },
        { time: '0:3:3', note: null },
      ],
      [
        { time: '0:0:0', note: 'C1', duration: '8n' },
        { time: '0:0:1', note: null },
        { time: '0:0:2', note: null },
        { time: '0:0:3', note: null },

        { time: '0:1:0', note: 'C1', duration: '8n' },
        { time: '0:1:1', note: null },
        { time: '0:1:2', note: null },
        { time: '0:1:3', note: null },

        { time: '0:2:0', note: 'C1', duration: '8n' },
        { time: '0:2:1', note: null },
        { time: '0:2:2', note: null },
        { time: '0:2:3', note: null },

        { time: '0:3:0', note: 'E1', duration: '8n' },
        { time: '0:3:1', note: null },
        { time: '0:3:2', note: null },
        { time: '0:3:3', note: null },
      ],
    ],
  },
  synth2: {
    patterns: [
      [
        { time: '0:0:0', note: 'C4', duration: '8n' },
        { time: '0:0:1', note: null },
        { time: '0:0:2', note: null },
        { time: '0:0:3', note: null },

        { time: '0:1:0', note: 'C4', duration: '8n' },
        { time: '0:1:1', note: null },
        { time: '0:1:2', note: null },
        { time: '0:1:3', note: null },

        { time: '0:2:0', note: 'C4', duration: '8n' },
        { time: '0:2:1', note: null },
        { time: '0:2:2', note: null },
        { time: '0:2:3', note: null },

        { time: '0:3:0', note: 'E4', duration: '8n' },
        { time: '0:3:1', note: null },
        { time: '0:3:2', note: null },
        { time: '0:3:3', note: null },
      ],
      [
        { time: '0:0:0', note: 'C1', duration: '8n' },
        { time: '0:0:1', note: null },
        { time: '0:0:2', note: null },
        { time: '0:0:3', note: null },

        { time: '0:1:0', note: 'C1', duration: '8n' },
        { time: '0:1:1', note: null },
        { time: '0:1:2', note: null },
        { time: '0:1:3', note: null },

        { time: '0:2:0', note: 'C1', duration: '8n' },
        { time: '0:2:1', note: null },
        { time: '0:2:2', note: null },
        { time: '0:2:3', note: null },

        { time: '0:3:0', note: 'E1', duration: '8n' },
        { time: '0:3:1', note: null },
        { time: '0:3:2', note: null },
        { time: '0:3:3', note: null },
      ],
      [
        { time: '0:0:0', note: 'C2', duration: '8n' },
        { time: '0:0:1', note: null },
        { time: '0:0:2', note: null },
        { time: '0:0:3', note: null },

        { time: '0:1:0', note: 'C2', duration: '8n' },
        { time: '0:1:1', note: null },
        { time: '0:1:2', note: null },
        { time: '0:1:3', note: null },

        { time: '0:2:0', note: 'C2', duration: '8n' },
        { time: '0:2:1', note: null },
        { time: '0:2:2', note: null },
        { time: '0:2:3', note: null },

        { time: '0:3:0', note: 'E2', duration: '8n' },
        { time: '0:3:1', note: null },
        { time: '0:3:2', note: null },
        { time: '0:3:3', note: null },
      ],
    ],
  },
};
export const INITIAL_DRUMS_DATA = {
  patterns: [
    {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hiHatClose: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
      hiHatOpen: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
      crash: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      ride: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
      tom: [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0],
    },
    {
      kick: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hiHatClose: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
      hiHatOpen: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
      crash: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      ride: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
      tom: [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0],
    },
    {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0],
      snare: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 0],
      hiHatClose: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
      hiHatOpen: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
      crash: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      ride: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
      tom: [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0],
    },
  ],
};
