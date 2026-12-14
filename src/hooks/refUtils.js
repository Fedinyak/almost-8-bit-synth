import { useEffect, useRef } from 'react';

export const writeRefValue = (refContainer, value) => {
  refContainer.current = value;
};

export const useSyncedRef = (value) => {
  const refContainer = useRef(value);

  useEffect(() => {
    writeRefValue(refContainer, value);
  }, [value]);

  return refContainer;
};
