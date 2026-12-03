/** @internal Parse strict JSON and reject duplicate decoded object keys.
 * JSON.parse remains responsible for the grammar and all value decoding. The
 * subsequent scan only tracks object scopes and string tokens in validated text;
 * it neither builds an AST nor reconstructs the parsed value.
 */
export function parseJSONText(text: string): unknown {
  const value: unknown = JSON.parse(text);
  const objects: Set<string>[] = [];
  for (let index = 0; index < text.length; index++) {
    const char = text.charCodeAt(index);
    if (char === 123) objects.push(new Set()); // {
    else if (char === 125) objects.pop(); // }
    else if (char === 34) { // "
      const start = index;
      let escaped = false;
      index++;
      while (text.charCodeAt(index) !== 34) {
        if (text.charCodeAt(index) === 92) { escaped = true; index += 2; }
        else index++;
      }
      let next = index + 1;
      while ([32, 9, 10, 13].includes(text.charCodeAt(next))) next++;
      // In valid JSON, only a property-name string can precede a colon.
      if (text.charCodeAt(next) === 58) {
        const key: string = escaped ? JSON.parse(text.slice(start, index + 1)) : text.slice(start + 1, index);
        const keys = objects[objects.length - 1]!;
        if (keys.has(key)) throw new SyntaxError(`Duplicate JSON object key ${JSON.stringify(key)} at position ${start}`);
        keys.add(key);
      }
    }
  }
  return value;
}
