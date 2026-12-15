import { getNativeContext } from '../../audio/context/nativeContext';
import {
  INFRA_SCHEDULING_LOOKAHEAD_SEC,
  CONTEXT_SUSPENDED_STATE,
} from '../../constants/audioEngineConfig';

const isContextSuspended = (ctx) =>
  Boolean(ctx && ctx.state === CONTEXT_SUSPENDED_STATE);

const isFutureAudioTime = (requestedTime, now) =>
  typeof requestedTime === 'number' && requestedTime >= now;

const getContextCurrentTime = (ctx) => ctx.currentTime;
const getRawToneContext = (toneNode) => toneNode.context?.rawContext;
const getToneWrapperContext = (toneNode) => toneNode.context;
const getWindowAudioContext = () => window.audioContext;

export const compensateLatency = (plannedTime) => {
  const currentTime = getContextCurrentTime(getNativeContext());
  return Math.max(plannedTime, currentTime + INFRA_SCHEDULING_LOOKAHEAD_SEC);
};

export const extractNativeAudioContext = (toneNode) =>
  getRawToneContext(toneNode) ||
  getToneWrapperContext(toneNode) ||
  getWindowAudioContext();

export const ensureAudioContextIsActive = (ctx) => {
  if (isContextSuspended(ctx)) {
    ctx.resume().catch(() => {});
  }
};

export const calculateTimelineTimes = (ctx, requestedTime) => {
  const now = getContextCurrentTime(ctx);
  return isFutureAudioTime(requestedTime, now) ? requestedTime : now;
};
