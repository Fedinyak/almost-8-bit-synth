import { useEffect, useRef } from 'react';
import { writeRefValue } from '../utils/system/refUtils';

export const useSyncedRef = (value) => {
  const refContainer = useRef(value);

  useEffect(() => {
    writeRefValue(refContainer, value);
  }, [value]);

  return refContainer;
};
