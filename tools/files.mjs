// Shared by the tools in this folder.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const HERE = new URL('..', import.meta.url);
export const PLACE = 'public/community/';
export const load = file => readFileSync(new URL(file, HERE), 'utf8');
export const save = (file, text) => writeFileSync(new URL(file, HERE), text);
export const exists = file => existsSync(new URL(file, HERE));

/** "--town Aurora --many" and plain words, as { words: [], town: 'Aurora', many: true }. */
export function options(args, switches = []) {
  const found = { words: [] };
  for (let i = 0; i < args.length; i++) {
    const name = args[i].match(/^--([\w-]+)$/)?.[1];
    if (!name) found.words.push(args[i]);
    else found[name] = switches.includes(name) ? true : args[++i];
  }
  return found;
}

/** Stops with a plain message instead of a wall of code. */
export const quit = message => {
  console.error(`\n${message}\n`);
  process.exit(1);
};

/** Employers, one per line, so a change is easy to read. */
export function employersText(employers) {
  const parts = Object.entries(employers).map(([system, value]) =>
    Array.isArray(value)
      ? `  "${system}": [${value.length ? `\n${value.map(e => '    ' + oneLine(e)).join(',\n')}\n  ` : ''}]`
      : `  "${system}": ${oneLine(value)}`,
  );
  return `{\n${parts.join(',\n')}\n}\n`;
}
const oneLine = value =>
  Array.isArray(value)
    ? `[${value.map(oneLine).join(', ')}]`
    : value && typeof value === 'object'
      ? `{${Object.entries(value)
          .map(([k, v]) => `${JSON.stringify(k)}: ${oneLine(v)}`)
          .join(', ')}}`
      : JSON.stringify(value);
