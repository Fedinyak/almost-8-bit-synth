import {
  SIGNAL_MAX_AMPLITUDE,
  ZERO_AUDIO_AMPLITUDE,
} from '../../constants/audioEngineConfig';

export const WAV_EXPORT_LIMITS = Object.freeze({
  MAX_MAIN_DURATION_SEC: 60,
  MAX_TAIL_DURATION_SEC: 10,
  MIN_REPEATS: 1,
  STEREO_CHANNELS: 2,
  BYTES_PER_KILOBYTE: 1024,
  BYTES_PER_MEGABYTE: 1048576,
  MIN_SILENCE_HOLD_SEC: 0.5,
  DELAY_SILENCE_MARGIN_SEC: 0.25,
  SILENCE_PEAK_THRESHOLD: 0.001,
  END_FADE_OUT_SEC: 0.025,
});

export const WAV_BIT_DEPTH_PROFILES = Object.freeze({
  PCM_16: Object.freeze({
    id: 'pcm16',
    label: '16-BIT PCM',
    audioFormat: 1,
    bitsPerSample: 16,
    bytesPerSample: 2,
    isHeavyOnMobile: false,
  }),
  PCM_24: Object.freeze({
    id: 'pcm24',
    label: '24-BIT PCM',
    audioFormat: 1,
    bitsPerSample: 24,
    bytesPerSample: 3,
    isHeavyOnMobile: true,
  }),
  FLOAT_32: Object.freeze({
    id: 'float32',
    label: '32-BIT FLOAT',
    audioFormat: 3,
    bitsPerSample: 32,
    bytesPerSample: 4,
    isHeavyOnMobile: true,
  }),
});

export const DEFAULT_WAV_PROFILE_ID = WAV_BIT_DEPTH_PROFILES.PCM_16.id;

const WAV_PROFILE_LIST = Object.freeze(Object.values(WAV_BIT_DEPTH_PROFILES));
const RIFF_HEADER_BYTES = 12;
const CHUNK_HEADER_BYTES = 8;
const FMT_CHUNK_BODY_BYTES = 16;
const STANDARD_HEADER_TOTAL_BYTES =
  RIFF_HEADER_BYTES +
  CHUNK_HEADER_BYTES +
  FMT_CHUNK_BODY_BYTES +
  CHUNK_HEADER_BYTES;
const EVEN_BYTE_MODULUS = 2;
const ZERO_PAD_BYTE = 0;
const INT16_NEGATIVE_SCALE = 32768;
const INT16_POSITIVE_SCALE = 32767;
const INT24_NEGATIVE_SCALE = 8388608;
const INT24_POSITIVE_SCALE = 8388607;
const BYTE_MASK = 0xff;
const SHIFT_ONE_BYTE = 8;
const SHIFT_TWO_BYTES = 16;
const GBOX_CHUNK_ID = 'GBOX';
const RIFF_CHUNK_ID = 'RIFF';
const WAVE_FORMAT_ID = 'WAVE';
const FMT_CHUNK_ID = 'fmt ';
const DATA_CHUNK_ID = 'data';
const BITS_PER_BYTE = 8;
const LITTLE_ENDIAN = true;
const INITIAL_BYTE_OFFSET = 0;
const GBOX_SCHEMA_VERSION = 1;

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

const isPositiveFiniteNumber = (value) =>
  typeof value === 'number' &&
  Number.isFinite(value) &&
  value > ZERO_AUDIO_AMPLITUDE;

const isOddByteLength = (byteLength) => byteLength % EVEN_BYTE_MODULUS === 1;

const isMatchingChunkId = (actualId, expectedId) => actualId === expectedId;

const hasMetadataPayload = (metadata) =>
  metadata !== null && metadata !== undefined;

const clampBipolarSample = (sample) =>
  Math.min(SIGNAL_MAX_AMPLITUDE, Math.max(-SIGNAL_MAX_AMPLITUDE, sample));

const writeAsciiTag = (view, offset, tag) => {
  for (let i = INITIAL_BYTE_OFFSET; i < tag.length; i++) {
    view.setUint8(offset + i, tag.charCodeAt(i));
  }
};

const readAsciiTag = (view, offset, length) => {
  let result = '';
  for (let i = INITIAL_BYTE_OFFSET; i < length; i++) {
    result += String.fromCharCode(view.getUint8(offset + i));
  }
  return result;
};

export const resolveWavProfile = (profileId) =>
  WAV_PROFILE_LIST.find((profile) => profile.id === profileId) ??
  WAV_BIT_DEPTH_PROFILES.PCM_16;

export const getWavProfileOptions = () => WAV_PROFILE_LIST;

export const encodeStereoBlockToProfileBytes = (
  leftChannel,
  rightChannel,
  profile,
) => {
  const frameCount = leftChannel.length;
  const channels = WAV_EXPORT_LIMITS.STEREO_CHANNELS;
  const totalBytes = frameCount * channels * profile.bytesPerSample;
  const buffer = new ArrayBuffer(totalBytes);
  const view = new DataView(buffer);
  let byteOffset = INITIAL_BYTE_OFFSET;

  for (let frame = INITIAL_BYTE_OFFSET; frame < frameCount; frame++) {
    const pair = [leftChannel[frame], rightChannel[frame]];

    for (let ch = INITIAL_BYTE_OFFSET; ch < channels; ch++) {
      const rawSample = pair[ch];

      if (profile.id === WAV_BIT_DEPTH_PROFILES.FLOAT_32.id) {
        view.setFloat32(byteOffset, rawSample, LITTLE_ENDIAN);
      } else if (profile.id === WAV_BIT_DEPTH_PROFILES.PCM_24.id) {
        const clamped = clampBipolarSample(rawSample);
        const scaled =
          clamped < ZERO_AUDIO_AMPLITUDE
            ? Math.round(clamped * INT24_NEGATIVE_SCALE)
            : Math.round(clamped * INT24_POSITIVE_SCALE);
        view.setUint8(byteOffset, scaled & BYTE_MASK);
        view.setUint8(byteOffset + 1, (scaled >> SHIFT_ONE_BYTE) & BYTE_MASK);
        view.setUint8(byteOffset + 2, (scaled >> SHIFT_TWO_BYTES) & BYTE_MASK);
      } else {
        const clamped = clampBipolarSample(rawSample);
        const scaled =
          clamped < ZERO_AUDIO_AMPLITUDE
            ? Math.round(clamped * INT16_NEGATIVE_SCALE)
            : Math.round(clamped * INT16_POSITIVE_SCALE);
        view.setInt16(byteOffset, scaled, LITTLE_ENDIAN);
      }

      byteOffset += profile.bytesPerSample;
    }
  }

  return new Uint8Array(buffer);
};

const buildGboxMetadataChunk = (projectSnapshot) => {
  if (!hasMetadataPayload(projectSnapshot)) return null;

  const envelope = {
    schemaVersion: GBOX_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    project: projectSnapshot,
  };
  const payloadBytes = textEncoder.encode(JSON.stringify(envelope));
  const padByteCount = isOddByteLength(payloadBytes.byteLength) ? 1 : 0;
  const chunkBuffer = new ArrayBuffer(
    CHUNK_HEADER_BYTES + payloadBytes.byteLength + padByteCount,
  );
  const headerView = new DataView(chunkBuffer);
  const chunkBytes = new Uint8Array(chunkBuffer);

  writeAsciiTag(headerView, INITIAL_BYTE_OFFSET, GBOX_CHUNK_ID);
  headerView.setUint32(4, payloadBytes.byteLength, LITTLE_ENDIAN);
  chunkBytes.set(payloadBytes, CHUNK_HEADER_BYTES);

  if (padByteCount > 0) {
    headerView.setUint8(
      CHUNK_HEADER_BYTES + payloadBytes.byteLength,
      ZERO_PAD_BYTE,
    );
  }

  return chunkBytes;
};

const buildRiffWaveHeader = ({
  sampleRate,
  dataByteLength,
  extraChunkByteLength,
  profile,
}) => {
  const headerBuffer = new ArrayBuffer(STANDARD_HEADER_TOTAL_BYTES);
  const view = new DataView(headerBuffer);
  const channels = WAV_EXPORT_LIMITS.STEREO_CHANNELS;
  const blockAlign = channels * profile.bytesPerSample;
  const byteRate = sampleRate * blockAlign;
  const riffPayloadSize =
    STANDARD_HEADER_TOTAL_BYTES -
    CHUNK_HEADER_BYTES +
    dataByteLength +
    extraChunkByteLength;

  writeAsciiTag(view, 0, RIFF_CHUNK_ID);
  view.setUint32(4, riffPayloadSize, LITTLE_ENDIAN);
  writeAsciiTag(view, 8, WAVE_FORMAT_ID);
  writeAsciiTag(view, 12, FMT_CHUNK_ID);
  view.setUint32(16, FMT_CHUNK_BODY_BYTES, LITTLE_ENDIAN);
  view.setUint16(20, profile.audioFormat, LITTLE_ENDIAN);
  view.setUint16(22, channels, LITTLE_ENDIAN);
  view.setUint32(24, sampleRate, LITTLE_ENDIAN);
  view.setUint32(28, byteRate, LITTLE_ENDIAN);
  view.setUint16(32, blockAlign, LITTLE_ENDIAN);
  view.setUint16(34, profile.bitsPerSample, LITTLE_ENDIAN);
  writeAsciiTag(view, 36, DATA_CHUNK_ID);
  view.setUint32(40, dataByteLength, LITTLE_ENDIAN);

  return new Uint8Array(headerBuffer);
};

export const buildWavBlobFromEncodedChunks = ({
  encodedChunks,
  sampleRate,
  profileId = DEFAULT_WAV_PROFILE_ID,
  projectSnapshot = null,
}) => {
  const profile = resolveWavProfile(profileId);
  const dataByteLength = encodedChunks.reduce(
    (sum, chunk) => sum + chunk.byteLength,
    0,
  );
  const metadataChunk = buildGboxMetadataChunk(projectSnapshot);
  const extraChunkByteLength = metadataChunk ? metadataChunk.byteLength : 0;
  const headerBytes = buildRiffWaveHeader({
    sampleRate,
    dataByteLength,
    extraChunkByteLength,
    profile,
  });
  const blobParts = metadataChunk
    ? [headerBytes, ...encodedChunks, metadataChunk]
    : [headerBytes, ...encodedChunks];

  return new Blob(blobParts, { type: 'audio/wav' });
};

export const readGboxMetadataFromWavBuffer = (arrayBuffer) => {
  if (!arrayBuffer || arrayBuffer.byteLength < RIFF_HEADER_BYTES) {
    return null;
  }

  const view = new DataView(arrayBuffer);
  const riffTag = readAsciiTag(view, 0, 4);
  const waveTag = readAsciiTag(view, 8, 4);

  if (
    !isMatchingChunkId(riffTag, RIFF_CHUNK_ID) ||
    !isMatchingChunkId(waveTag, WAVE_FORMAT_ID)
  ) {
    return null;
  }

  let offset = RIFF_HEADER_BYTES;
  while (offset + CHUNK_HEADER_BYTES <= arrayBuffer.byteLength) {
    const chunkId = readAsciiTag(view, offset, 4);
    const chunkSize = view.getUint32(offset + 4, LITTLE_ENDIAN);
    const bodyStart = offset + CHUNK_HEADER_BYTES;
    const bodyEnd = bodyStart + chunkSize;

    if (bodyEnd > arrayBuffer.byteLength) {
      return null;
    }

    if (isMatchingChunkId(chunkId, GBOX_CHUNK_ID)) {
      const jsonBytes = new Uint8Array(arrayBuffer, bodyStart, chunkSize);
      return JSON.parse(textDecoder.decode(jsonBytes));
    }

    const paddedSize = isOddByteLength(chunkSize) ? chunkSize + 1 : chunkSize;
    offset = bodyStart + paddedSize;
  }

  return null;
};

export const calculateWavExportSummary = ({
  loopDurationSec,
  repeats,
  sampleRate,
  profileId = DEFAULT_WAV_PROFILE_ID,
}) => {
  const safeLoopSec = isPositiveFiniteNumber(loopDurationSec)
    ? loopDurationSec
    : 1;
  const maxRepeats = Math.max(
    WAV_EXPORT_LIMITS.MIN_REPEATS,
    Math.floor(WAV_EXPORT_LIMITS.MAX_MAIN_DURATION_SEC / safeLoopSec),
  );
  const clampedRepeats = Math.min(
    maxRepeats,
    Math.max(WAV_EXPORT_LIMITS.MIN_REPEATS, Math.round(repeats)),
  );
  const mainDurationSec = safeLoopSec * clampedRepeats;
  const maxTotalDurationSec =
    mainDurationSec + WAV_EXPORT_LIMITS.MAX_TAIL_DURATION_SEC;
  const profile = resolveWavProfile(profileId);
  const bytesPerSecond =
    sampleRate *
    WAV_EXPORT_LIMITS.STEREO_CHANNELS *
    (profile.bitsPerSample / BITS_PER_BYTE);
  const estimatedMainMegabytes =
    (mainDurationSec * bytesPerSecond) / WAV_EXPORT_LIMITS.BYTES_PER_MEGABYTE;
  const estimatedMaxMegabytes =
    (maxTotalDurationSec * bytesPerSecond) /
    WAV_EXPORT_LIMITS.BYTES_PER_MEGABYTE;

  return {
    maxRepeats,
    clampedRepeats,
    mainDurationSec,
    maxTailDurationSec: WAV_EXPORT_LIMITS.MAX_TAIL_DURATION_SEC,
    maxTotalDurationSec,
    estimatedMainMegabytes,
    estimatedMaxMegabytes,
    profile,
  };
};
