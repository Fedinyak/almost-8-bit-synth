import { createSlice } from '@reduxjs/toolkit';
import { DRUM_PRESETS, SYNTH_PRESETS } from '../../constants/soundParamsConfig';
import {
  AUDIO_DEFAULT_ATTACK,
  AUDIO_DEFAULT_DECAY,
  AUDIO_DEFAULT_SUSTAIN,
  AUDIO_DEFAULT_RELEASE,
  AUDIO_DEFAULT_CUTOFF,
  ENGINE_TYPE_MONO_SYNTH,
  OSC2_ACTIVE_PARAM_KEY,
  OSC_ADSR_SYNC_PARAM_KEY,
  DEFAULT_OSC2_ACTIVE,
  DEFAULT_OSC2_WAVEFORM,
  DEFAULT_OSC_MIX_RATIO,
  DEFAULT_OSC2_OCTAVE_OFFSET,
  DEFAULT_OSC2_DETUNE_CENTS,
  DEFAULT_NOISE_LEVEL,
  DEFAULT_NOISE_COLOR,
  LFO_DEFAULT_PAN_VALUE,
  LFO_DEFAULT_ACTIVE_STATE,
  LFO_DEFAULT_RATE_HZ,
  LFO_DEFAULT_SYNC_STATE,
  LFO_DEFAULT_SYNC_NOTE_INDEX,
  LFO_DEFAULT_DEPTH_MULTIPLIER,
  LFO_DEFAULT_WAVEFORM,
  LFO_DEFAULT_TARGET_PARAM,
} from '../../constants/audioEngineConfig';
import {
  PROJECT_PRESET_MODES,
  buildMinimalInstrumentSettingsMap,
} from '../utils/projectPresetBuilder';

const deepClone = (data) => JSON.parse(JSON.stringify(data));

const isMonoSynthConfig = (config) =>
  config.engineType === ENGINE_TYPE_MONO_SYNTH;

const isActivatingSecondaryOsc = (paramName, value) =>
  paramName === OSC2_ACTIVE_PARAM_KEY && value === true;

const isDisablingAdsrSync = (paramName, value) =>
  paramName === OSC_ADSR_SYNC_PARAM_KEY && value === false;

const shouldCopyPrimaryEnvelope = (paramName, value) =>
  isActivatingSecondaryOsc(paramName, value) ||
  isDisablingAdsrSync(paramName, value);

const hasDirectSettingsSnapshot = (payload) =>
  Boolean(payload && typeof payload === 'object');

const isEmptyProjectMode = (mode) => mode === PROJECT_PRESET_MODES.EMPTY;

const buildCopiedSecondaryEnvelope = (instrumentState) => ({
  osc2Attack: instrumentState.attack ?? AUDIO_DEFAULT_ATTACK,
  osc2Decay: instrumentState.decay ?? AUDIO_DEFAULT_DECAY,
  osc2Sustain: instrumentState.sustain ?? AUDIO_DEFAULT_SUSTAIN,
  osc2Release: instrumentState.release ?? AUDIO_DEFAULT_RELEASE,
});

const buildInitialInstrumentSettings = (config) => {
  const initialWaveform = config.oscillatorType ?? DEFAULT_OSC2_WAVEFORM;

  return {
    ...config,
    oscillatorType: initialWaveform,
    osc1Octave: DEFAULT_OSC2_OCTAVE_OFFSET,
    noiseLevel: config.noiseLevel ?? DEFAULT_NOISE_LEVEL,
    noiseColor: config.noiseColor ?? DEFAULT_NOISE_COLOR,
    noiseTone: config.noiseTone ?? AUDIO_DEFAULT_CUTOFF,
    osc2Active: DEFAULT_OSC2_ACTIVE,
    osc2Type: initialWaveform,
    oscMix: DEFAULT_OSC_MIX_RATIO,
    osc2Octave: DEFAULT_OSC2_OCTAVE_OFFSET,
    osc2Detune: DEFAULT_OSC2_DETUNE_CENTS,
    oscAdsrSync: isMonoSynthConfig(config),
    osc2Attack: config.attack ?? AUDIO_DEFAULT_ATTACK,
    osc2Decay: config.decay ?? AUDIO_DEFAULT_DECAY,
    osc2Sustain: config.sustain ?? AUDIO_DEFAULT_SUSTAIN,
    osc2Release: config.release ?? AUDIO_DEFAULT_RELEASE,
    pan: LFO_DEFAULT_PAN_VALUE,
    lfoActive: LFO_DEFAULT_ACTIVE_STATE,
    lfoRate: LFO_DEFAULT_RATE_HZ,
    lfoSync: LFO_DEFAULT_SYNC_STATE,
    lfoSyncNote: LFO_DEFAULT_SYNC_NOTE_INDEX,
    lfoDepth: LFO_DEFAULT_DEPTH_MULTIPLIER,
    lfoWaveform: LFO_DEFAULT_WAVEFORM,
    lfoTarget: LFO_DEFAULT_TARGET_PARAM,
  };
};

const allInstrumentsPayload = { ...DRUM_PRESETS, ...SYNTH_PRESETS };
const preprocessedSynths = Object.fromEntries(
  Object.entries(allInstrumentsPayload).map(([name, config]) => [
    name,
    buildInitialInstrumentSettings(config),
  ]),
);

const resolveSoundSettingsBundle = (payload) => {
  if (hasDirectSettingsSnapshot(payload)) {
    return payload;
  }
  return isEmptyProjectMode(payload)
    ? buildMinimalInstrumentSettingsMap(preprocessedSynths)
    : deepClone(preprocessedSynths);
};

const initialState = {
  synths: preprocessedSynths,
};

export const soundSettingsSlice = createSlice({
  name: 'soundSettings',
  initialState,
  reducers: {
    updateSynthParam: (state, action) => {
      const { synthName, paramName, value } = action.payload;
      const instrumentState = state.synths[synthName];
      if (!instrumentState) return;

      instrumentState[paramName] = value;

      if (shouldCopyPrimaryEnvelope(paramName, value)) {
        Object.assign(
          instrumentState,
          buildCopiedSecondaryEnvelope(instrumentState),
        );
      }
    },
    replaceProjectSoundSettings: (state, action) => {
      state.synths = resolveSoundSettingsBundle(action.payload);
    },
  },
});

export const { updateSynthParam, replaceProjectSoundSettings } =
  soundSettingsSlice.actions;
export default soundSettingsSlice.reducer;
