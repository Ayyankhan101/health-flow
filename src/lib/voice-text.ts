/**
 * The text of the box after a recording: added at the end, or put in the place of
 * `last`, the recording it corrects. What was typed around that one stays.
 */
export function withRecording(before: string, said: string, last = ""): string {
  const place = last ? before.lastIndexOf(last) : -1;
  if (place < 0) return [before, said].filter(Boolean).join(" ");
  return before.slice(0, place) + said + before.slice(place + last.length);
}
