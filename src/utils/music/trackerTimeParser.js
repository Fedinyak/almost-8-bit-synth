import {
  NOTE_DECIMAL_RADIX,
  TIME_VALID_COORDINATES_COUNT,
  TIME_MEASURES_INDEX,
  TIME_BEATS_INDEX,
  TIME_SIXTEENTHS_INDEX,
  TIME_FALLBACK_COORDINATE_VALUE,
  TIME_STRING_SPLIT_CHAR,
} from '../../constants/audioEngineConfig';

export const isParsedCoordinatesMissing = (coordinates) => coordinates === null;

const isCoordinateCountInvalid = (partsArray) =>
  partsArray.length !== TIME_VALID_COORDINATES_COUNT;

const splitTimeCoordinates = (timeStr) => timeStr.split(TIME_STRING_SPLIT_CHAR);

const parseCoordinateValue = (coordinateStr) =>
  parseInt(coordinateStr, NOTE_DECIMAL_RADIX) || TIME_FALLBACK_COORDINATE_VALUE;

export const parseTrackerCoordinates = (timeStr) => {
  const parts = splitTimeCoordinates(timeStr);
  if (isCoordinateCountInvalid(parts)) return null;

  return {
    measures: parseCoordinateValue(parts[TIME_MEASURES_INDEX]),
    beats: parseCoordinateValue(parts[TIME_BEATS_INDEX]),
    sixteenths: parseCoordinateValue(parts[TIME_SIXTEENTHS_INDEX]),
  };
};
