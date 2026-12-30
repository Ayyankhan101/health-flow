/** Urdu or Pashto letters. Their digits alone do not count: any reader knows "3". */
export function hasUrduLetters(text: string): boolean {
  return /(?=\p{L})\p{Script=Arabic}/u.test(text);
}
