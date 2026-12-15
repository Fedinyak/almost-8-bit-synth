import {
  DEFAULT_A4_FREQUENCY_HZ,
  SEMITONES_PER_OCTAVE,
  MIDI_OCTAVE_OFFSET,
  MIDI_A4_NOTE_NUMBER,
  EQUAL_TEMPERAMENT_RATIO_BASE,
  NOTE_SHARP_SYMBOL,
  NOTE_ROOT_START_INDEX,
  NOTE_SHARP_CHAR_INDEX,
  NOTE_SHARP_END_INDEX,
  NOTE_DECIMAL_RADIX,
  NOTE_NOT_FOUND_INDEX,
  CHROMATIC_SCALE_NOTES,
} from '../../../constants/audioEngineConfig';

const isInvalidNoteString = (noteStr) =>
  !noteStr || typeof noteStr !== 'string';

const hasSharpAccidental = (noteStr) =>
  noteStr[NOTE_SHARP_CHAR_INDEX] === NOTE_SHARP_SYMBOL;

const isInvalidParsedNote = (semitoneOffset, octave) =>
  semitoneOffset === NOTE_NOT_FOUND_INDEX || Number.isNaN(octave);

const parseNoteComponents = (noteStr) => {
  const isSharp = hasSharpAccidental(noteStr);
  const pitchEndIndex = isSharp ? NOTE_SHARP_END_INDEX : NOTE_SHARP_CHAR_INDEX;

  const pitch = noteStr.slice(NOTE_ROOT_START_INDEX, pitchEndIndex);
  const octaveStr = noteStr.slice(pitchEndIndex);

  return {
    semitoneOffset: CHROMATIC_SCALE_NOTES.indexOf(pitch),
    octave: parseInt(octaveStr, NOTE_DECIMAL_RADIX),
  };
};

const calculateMidiNoteNumber = (octave, semitoneOffset) =>
  (octave + MIDI_OCTAVE_OFFSET) * SEMITONES_PER_OCTAVE + semitoneOffset;

const midiNoteToFrequencyHz = (midiNumber) =>
  DEFAULT_A4_FREQUENCY_HZ *
  Math.pow(
    EQUAL_TEMPERAMENT_RATIO_BASE,
    (midiNumber - MIDI_A4_NOTE_NUMBER) / SEMITONES_PER_OCTAVE,
  );

/**
 * Утилита перевода строкового обозначения ноты ("C4", "D#3") в физическую частоту (Герцы)
 */
export const noteToFrequency = (noteStr) => {
  if (isInvalidNoteString(noteStr)) {
    return DEFAULT_A4_FREQUENCY_HZ;
  }

  const { semitoneOffset, octave } = parseNoteComponents(noteStr);
  if (isInvalidParsedNote(semitoneOffset, octave)) {
    return DEFAULT_A4_FREQUENCY_HZ;
  }

  const midiNumber = calculateMidiNoteNumber(octave, semitoneOffset);
  return midiNoteToFrequencyHz(midiNumber);
};
