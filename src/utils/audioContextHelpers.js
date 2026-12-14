import { getNativeContext } from '../audio/context/nativeContext';
import { INFRA_SCHEDULING_LOOKAHEAD_SEC } from '../constants/audioEngineConfig';

const CONTEXT_SUSPENDED_STATE = 'suspended';

const isContextSuspended = (ctx) =>
  Boolean(ctx && ctx.state === CONTEXT_SUSPENDED_STATE);

const isFutureAudioTime = (requestedTime, now) =>
  typeof requestedTime === 'number' && requestedTime >= now;

export const compensateLatency = (plannedTime) => {
  const ctx = getNativeContext();
  return Math.max(
    plannedTime,
    ctx.currentTime + INFRA_SCHEDULING_LOOKAHEAD_SEC,
  );
};

export const extractNativeAudioContext = (toneNode) =>
  toneNode.context?.rawContext || toneNode.context || window.audioContext;

export const ensureAudioContextIsActive = (ctx) => {
  if (isContextSuspended(ctx)) {
    ctx.resume().catch(() => {});
  }
};

export const calculateTimelineTimes = (ctx, requestedTime) => {
  const now = ctx.currentTime;
  return isFutureAudioTime(requestedTime, now) ? requestedTime : now;
};
