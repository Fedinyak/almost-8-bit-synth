const hasCache = (cache) => Boolean(cache);

const resolveEngineInstance = (enginesMap, instrumentName) =>
  enginesMap ? enginesMap[instrumentName] : null;

const isSnapshotUnchanged = (cache, instrumentName, snapshot, keyMap) => {
  if (!hasCache(cache)) return false;

  return Object.keys(keyMap).every(
    (field) => cache[`${keyMap[field]}${instrumentName}`] === snapshot[field],
  );
};

const writeSnapshotToCache = (cache, instrumentName, snapshot, keyMap) => {
  if (!hasCache(cache)) return;

  Object.keys(keyMap).forEach((field) => {
    cache[`${keyMap[field]}${instrumentName}`] = snapshot[field];
  });
};

export const syncInstrumentGroup = ({
  enginesMap,
  soundSettings,
  instrumentNames,
  cache,
  extractSnapshot,
  cacheKeyMap,
  applyToInstance,
}) => {
  instrumentNames.forEach((instrumentName) => {
    const settings = soundSettings[instrumentName];
    const currentSnapshot = extractSnapshot(settings);

    if (
      isSnapshotUnchanged(cache, instrumentName, currentSnapshot, cacheKeyMap)
    ) {
      return;
    }

    writeSnapshotToCache(cache, instrumentName, currentSnapshot, cacheKeyMap);

    const instance = resolveEngineInstance(enginesMap, instrumentName);
    applyToInstance(instance, settings);
  });
};
