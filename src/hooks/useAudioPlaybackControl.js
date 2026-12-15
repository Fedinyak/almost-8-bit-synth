import { useEffect } from 'react';
import { useSelector } from 'react-redux';
import { transport } from '../audio/timeline/clock/transport';
import { scheduler } from '../audio/timeline/scheduler/scheduler';
import {
  selectBpm,
  selectSequencerPlayState,
} from '../store/selectors/audioSyncSelectors';

const isBpmDefined = (bpm) => Boolean(bpm);

const syncPlaybackEnginesState = (playState) => {
  transport.setPlayState(playState);
  scheduler.updateState(playState);
};

const applyTransportBpm = (bpm) => {
  if (isBpmDefined(bpm)) {
    transport.bpm = bpm;
  }
};

export const useAudioPlaybackControl = () => {
  const bpm = useSelector(selectBpm);
  const sequencerPlayState = useSelector(selectSequencerPlayState);

  useEffect(() => {
    syncPlaybackEnginesState(sequencerPlayState);
  }, [sequencerPlayState]);

  useEffect(() => {
    applyTransportBpm(bpm);
  }, [bpm]);
};
