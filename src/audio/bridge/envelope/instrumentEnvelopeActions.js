import {
  AUDIO_DEFAULT_ATTACK,
  AUDIO_DEFAULT_DECAY,
  AUDIO_DEFAULT_SUSTAIN,
  AUDIO_DEFAULT_RELEASE,
  DEFAULT_SYNTH_ENGINE_TYPE,
  MIXER_CACHE_PREFIX,
} from '../../../constants/audioEngineConfig';
import { syncInstrumentGroup } from '../sync/mixerCacheSync';

const SYNTH_ENVELOPE_CACHE_MAP = {
  attack: MIXER_CACHE_PREFIX.ENVELOPE_ATTACK,
  decay: MIXER_CACHE_PREFIX.ENVELOPE_DECAY,
  sustain: MIXER_CACHE_PREFIX.ENVELOPE_SUSTAIN,
  release: MIXER_CACHE_PREFIX.ENVELOPE_RELEASE,
  engineType: MIXER_CACHE_PREFIX.ENVELOPE_TYPE,
};

const DRUM_ENVELOPE_CACHE_MAP = {
  attack: MIXER_CACHE_PREFIX.ENVELOPE_ATTACK,
  decay: MIXER_CACHE_PREFIX.ENVELOPE_DECAY,
  release: MIXER_CACHE_PREFIX.ENVELOPE_RELEASE,
};

const isPresent = (target) => Boolean(target);

const resolveInstrumentEnvelope = (instance) =>
  instance?.instrument?.envelope ?? null;

const canApplyEnvelope = (envelopeNode, settings) =>
  isPresent(envelopeNode) && isPresent(settings);

const extractSynthEnvelopeSnapshot = (settings) => ({
  attack: settings?.attack ?? AUDIO_DEFAULT_ATTACK,
  decay: settings?.decay ?? AUDIO_DEFAULT_DECAY,
  sustain: settings?.sustain ?? AUDIO_DEFAULT_SUSTAIN,
  release: settings?.release ?? AUDIO_DEFAULT_RELEASE,
  engineType: settings?.engineType ?? DEFAULT_SYNTH_ENGINE_TYPE,
});

const extractDrumEnvelopeSnapshot = (settings) => ({
  attack: settings?.attack ?? AUDIO_DEFAULT_ATTACK,
  decay: settings?.decay ?? AUDIO_DEFAULT_DECAY,
  release: settings?.release ?? AUDIO_DEFAULT_RELEASE,
});

const applySynthEnvelopeTrack = (synthInstance, settings) => {
  const envelopeNode = resolveInstrumentEnvelope(synthInstance);
  if (!canApplyEnvelope(envelopeNode, settings)) return;

  const values = extractSynthEnvelopeSnapshot(settings);

  envelopeNode.attackTime = values.attack;
  envelopeNode.decayTime = values.decay;
  envelopeNode.sustainLevel = values.sustain;
  envelopeNode.releaseTime = values.release;
};

const applyDrumEnvelopeTrack = (drumInstance, settings) => {
  const envelopeNode = resolveInstrumentEnvelope(drumInstance);
  if (!canApplyEnvelope(envelopeNode, settings)) return;

  const values = extractDrumEnvelopeSnapshot(settings);

  envelopeNode.attack = values.attack;
  envelopeNode.decay = values.decay;
  envelopeNode.release = values.release;
};

export const syncAllEnvelopes = ({
  synthEngines,
  drumsEngine,
  soundSettings,
  SYNTH_LIST,
  DRUM_KIT_LIST,
  cache,
}) => {
  // Защита от залипания паттернов: если хоть одно число изменилось или сменился пресет, шьем граф
  syncInstrumentGroup({
    enginesMap: synthEngines,
    soundSettings,
    instrumentNames: SYNTH_LIST,
    cache,
    extractSnapshot: extractSynthEnvelopeSnapshot,
    cacheKeyMap: SYNTH_ENVELOPE_CACHE_MAP,
    applyToInstance: applySynthEnvelopeTrack,
  });

  syncInstrumentGroup({
    enginesMap: drumsEngine,
    soundSettings,
    instrumentNames: DRUM_KIT_LIST,
    cache,
    extractSnapshot: extractDrumEnvelopeSnapshot,
    cacheKeyMap: DRUM_ENVELOPE_CACHE_MAP,
    applyToInstance: applyDrumEnvelopeTrack,
  });
};
