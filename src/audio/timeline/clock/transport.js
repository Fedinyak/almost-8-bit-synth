import { PLAYBACK_STATES } from '../../../constants/audioEngineConfig';
import { SEQUENCER_CONFIG } from '../../../constants/sequencerConfig';
import { getStepsPerPattern } from '../../../utils/math/audioMathUtils';
import { calculateSecondsPerTick } from './timeMathCore';

const MIN_VALID_BPM = 0;

let isPlayingState = false;
let currentBpmValue = SEQUENCER_CONFIG.DEFAULT_BPM;

const isValidBpmValue = (value) =>
  typeof value === 'number' && !Number.isNaN(value) && value > MIN_VALID_BPM;

const calculateSecondsPerMeasure = (bpm) =>
  calculateSecondsPerTick(bpm) * getStepsPerPattern();

const PLAYBACK_STATE_HANDLERS = {
  [PLAYBACK_STATES.START]: () => transport.start(),
  [PLAYBACK_STATES.PAUSE]: () => transport.pause(),
  [PLAYBACK_STATES.STOP]: () => transport.stop(),
};

const resolvePlaybackHandler = (state) =>
  PLAYBACK_STATE_HANDLERS[state] ||
  PLAYBACK_STATE_HANDLERS[PLAYBACK_STATES.STOP];

export const transport = {
  get bpm() {
    return currentBpmValue;
  },
  set bpm(value) {
    if (isValidBpmValue(value)) {
      currentBpmValue = value;
    }
  },

  get isPlaying() {
    return isPlayingState;
  },

  getSecondsPerTick() {
    return calculateSecondsPerTick(currentBpmValue);
  },

  getSecondsPerMeasure() {
    return calculateSecondsPerMeasure(currentBpmValue);
  },

  start() {
    isPlayingState = true;
  },

  pause() {
    isPlayingState = false;
  },

  stop() {
    isPlayingState = false;
  },

  setPlayState(state) {
    const executeStateTransition = resolvePlaybackHandler(state);
    executeStateTransition();
  },
};
