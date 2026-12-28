// A lazily loaded file failed to arrive (network drop, or a release replaced it).
// Browsers word this differently; React.lazy caches the rejection, so the only
// reliable recovery is a reload, which we leave to the reader.
const CHUNK_ERROR =
  /failed to fetch dynamically imported module|error loading dynamically imported module|importing a module script failed|unable to preload css|is not a valid javascript mime type/i;

export const isChunkError = (error) => CHUNK_ERROR.test(String(error?.message || error || ''));
