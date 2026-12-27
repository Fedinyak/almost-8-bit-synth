import { RAW_DRUM_PRESETS, STATIC_DRUM_TYPE_MAP } from './audioEngineConfig';
import { DEFAULT_FX_SWITCHES } from './effectDevicesConfig';

export const SYNTH_PRESETS = {
  synth1: {
    ...DEFAULT_FX_SWITCHES,
    engineType: 'monoSynth',
    oscillatorType: 'square',
    volume: -35,
    attack: 0.005,
    decay: 0.2,
    sustain: 0.3,
    release: 0.15,
    detune: 0,
    filterLowpassCutoff: 4500,
    filterHighpassCutoff: 20,
    bitcrusherWet: 0.15,
    bitcrusherBits: 4,
    distortionWet: 0.0,
    distortionDrive: 1.5,
    delayWet: 0.3,
    delayFeedback: 0.4,
    delayTime: 2,
    pingpongWet: 0.35,
    pingpongFeedback: 0.4,
    pingpongTime: 2,
    synthGlide: 0.0,
    filterQ: 1.0,
    filterEnvOctaves: 0.0,
    saturatorWet: 0.35,
    saturatorOrder: 3,
    chorusWet: 0.4,
    chorusFrequency: 1.5,
    chorusDepth: 0.7,
    bitcrusherActive: true,
    delayActive: true,
  },
  synth2: {
    ...DEFAULT_FX_SWITCHES,
    engineType: 'monoSynth',
    oscillatorType: 'triangle',
    volume: -35,
    attack: 0.005,
    decay: 0.5,
    sustain: 0.6,
    release: 0.2,
    detune: 0,
    filterLowpassCutoff: 800,
    filterHighpassCutoff: 20,
    delayTime: 2,
    pingpongWet: 0.35,
    pingpongFeedback: 0.4,
    pingpongTime: 2,
    synthGlide: 0.0,
    filterQ: 1.0,
    filterEnvOctaves: 0.0,
    saturatorWet: 0.35,
    saturatorOrder: 3,
    chorusWet: 0.4,
    chorusFrequency: 1.5,
    chorusDepth: 0.7,
  },
};

export const DRUM_PRESETS = Object.entries(RAW_DRUM_PRESETS).reduce(
  (acc, [drumKey, drumConfig]) => {
    acc[drumKey] = { ...DEFAULT_FX_SWITCHES, ...drumConfig };
    return acc;
  },
  {},
);

export const DRUM_TYPE_MAP = STATIC_DRUM_TYPE_MAP;
