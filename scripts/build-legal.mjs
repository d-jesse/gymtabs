// Generates docs/privacy.md and docs/terms.md from src/data/legal.json so the
// hosted pages (GitHub Pages) always match what the app shows.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const root = new URL('..', import.meta.url);
const legal = JSON.parse(readFileSync(new URL('src/data/legal.json', root), 'utf8'));
const config = readFileSync(new URL('src/lib/config.ts', root), 'utf8');
const read = (name) => config.match(new RegExp(`${name} = '([^']+)'`))[1];
const app = read('APP_NAME');
const email = read('SUPPORT_EMAIL');
const fill = (s) => s.replaceAll('{app}', app).replaceAll('{email}', email);

mkdirSync(new URL('docs/', root), { recursive: true });
for (const key of ['privacy', 'terms']) {
  const doc = legal[key];
  const lines = [`# ${app} ${doc.title}`, '', `_Last updated ${legal.updated}_`, ''];
  for (const section of doc.sections) {
    lines.push(`## ${fill(section.heading)}`, '');
    for (const p of section.body) lines.push(fill(p), '');
  }
  writeFileSync(new URL(`docs/${key}.md`, root), lines.join('\n'));
}
writeFileSync(
  new URL('docs/index.md', root),
  `# ${app}\n\nTrack your sets and reps, with a tab for every gym you train at.\n\n- [Privacy Policy](privacy.md)\n- [Terms of Use](terms.md)\n- Support: ${email}\n`
);
console.log('Wrote docs/privacy.md, docs/terms.md, docs/index.md');
