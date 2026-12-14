import { useRef, useMemo } from 'react';

export const useHardwareLoopCache = () => {
  const isLooping = useRef(null);
  const loopTarget = useRef(null);
  const playbackIndex = useRef(null);
  const pendingIndex = useRef(null);

  return useMemo(
    () => ({
      isLooping,
      loopTarget,
      playbackIndex,
      pendingIndex,
    }),
    [],
  );
};
