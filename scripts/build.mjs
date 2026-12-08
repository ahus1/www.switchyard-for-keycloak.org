// Fetches the logos, the fonts and the slide decks from the Switchyard repository and builds them into public/.
// SWITCHYARD_REPO (default: the GitHub repository) and SWITCHYARD_REF (default: main) say what to build from;
// pin SWITCHYARD_REF to a release tag to make the site reproducible.
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const repo = process.env.SWITCHYARD_REPO || 'https://github.com/ahus1/switchyard-for-keycloak.git';
const ref = process.env.SWITCHYARD_REF || 'main';
const cache = join(root, '.cache', 'switchyard');
const pub = join(root, 'public');
const windows = process.platform === 'win32';

const run = (cwd, command, args, env = {}) => {
  const result = spawnSync(command, args, { cwd, stdio: 'inherit', shell: windows, env: { ...process.env, ...env } });
  if (result.status !== 0) {
    console.error(`Failed: ${command} ${args.join(' ')}`);
    process.exit(result.status ?? 1);
  }
};

// a shallow, sparse checkout of the one ref loads only the files used here; the decks' footer shows that commit
rmSync(cache, { recursive: true, force: true });
mkdirSync(cache, { recursive: true });
run(cache, 'git', ['init', '--quiet']);
run(cache, 'git', ['remote', 'add', 'origin', repo]);
run(cache, 'git', ['sparse-checkout', 'set', 'docs/logo', 'docs/slides']);
run(cache, 'git', ['fetch', '--depth', '1', '--filter=blob:none', 'origin', ref]);
run(cache, 'git', ['checkout', '--force', '--detach', 'FETCH_HEAD']);

const slides = join(cache, 'docs', 'slides');
run(slides, 'npm', ['ci'], { PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD: '1' });

for (const dir of ['img', 'fonts', 'slides']) {
  rmSync(join(pub, dir), { recursive: true, force: true });
  mkdirSync(join(pub, dir), { recursive: true });
}

for (const logo of ['switchyard.svg', 'switchyard-mark.svg', 'switchyard-favicon.svg']) {
  cpSync(join(cache, 'docs', 'logo', logo), join(pub, 'img', logo));
}

// the social card: the wide logo, centred on white at the 2:1 size that social networks show
// the logo darkens its green text for light backgrounds with a media query, which the renderer ignores, so the card applies it here
const lightLogo = readFileSync(join(cache, 'docs', 'logo', 'switchyard.svg'), 'utf8').replace(
  /<[^<>]*font-size:(?:20|66\.6667)px[^<>]*>/g,
  (tag) => tag.replace('fill:#0cb87f', 'fill:#07875d'),
);
const logo = Buffer.from(lightLogo).toString('base64');
const card = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1280" height="640"><rect width="1280" height="640" fill="#fff"/><image x="80" y="${(640 - 1120 * 57.885 / 175.4097) / 2}" width="1120" height="${(1120 * 57.885) / 175.4097}" xlink:href="data:image/svg+xml;base64,${logo}"/></svg>`;
writeFileSync(join(pub, 'img', 'social-card.png'), new Resvg(card).render().asPng());

const fonts = [
  ['barlow', 'barlow-latin-400-normal.woff2'],
  ['barlow', 'barlow-latin-600-normal.woff2'],
  ['barlow-condensed', 'barlow-condensed-latin-500-normal.woff2'],
  ['jetbrains-mono', 'jetbrains-mono-latin-400-normal.woff2'],
];
for (const [family, file] of fonts) {
  cpSync(join(slides, 'node_modules', '@fontsource', family, 'files', file), join(pub, 'fonts', file));
}
for (const family of new Set(fonts.map(([f]) => f))) {
  cpSync(join(slides, 'node_modules', '@fontsource', family, 'LICENSE'), join(pub, 'fonts', `LICENSE-OFL-${family}.txt`));
}

// the decks for the audiences; the gallery of slide types is for authors
const meta = {
  pitch: 'Three minutes, for anyone who runs Keycloak',
  'decision-makers': 'Thirteen minutes, for those who approve a Keycloak upgrade',
  conference: 'Twenty-six minutes with a live demo, for Keycloak administrators and developers',
};
const version =
  spawnSync('git', ['log', '-1', '--format=%cs %h', '--', '.'], { cwd: slides, encoding: 'utf8' }).stdout.trim() || 'unknown version';
// hidden source maps name the packages that each bundle contains, for the third-party notices; the maps themselves are not published
writeFileSync(join(slides, 'vite.config.ts'), "export default { build: { sourcemap: 'hidden' } }\n");
const packages = new Set();
const collect = (dir) => {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) collect(path);
    else if (entry.endsWith('.map')) {
      for (const source of JSON.parse(readFileSync(path, 'utf8')).sources ?? []) {
        const match = source.match(/node_modules\/((?:@[^/]+\/)?[^/]+)\//);
        if (match && existsSync(join(slides, 'node_modules', match[1], 'package.json'))) packages.add(match[1]);
      }
      rmSync(path);
    }
  }
};
// the deck's Markdown for readers that do not run JavaScript, such as language-model tools (R-WEB-16);
// a slide that imports another file with src: gets that file's slide, with the frontmatter of both, where the deck's keys win
const deckMarkdown = (name) =>
  readFileSync(join(slides, `${name}.md`), 'utf8').replace(/^---\nsrc: (\S+)\n([\s\S]*?)^---\n/gm, (_, src, own) => {
    const [, front, body] = readFileSync(join(slides, src), 'utf8').match(/^---\n([\s\S]*?)^---\n([\s\S]*)$/m);
    const keys = new Set(own.match(/^[\w-]+(?=:)/gm));
    const imported = front.split('\n').filter((line) => !keys.has(line.match(/^[\w-]+(?=:)/)?.[0])).join('\n');
    return `---\n${own}${imported}---\n${body.trimEnd()}\n\n`;
  });
const decks = Object.keys(meta).filter((name) => existsSync(join(slides, `${name}.md`)));
const titles = {};
for (const name of decks) {
  // Slidev's router needs the absolute base, which deck.mjs does not allow; the footer shows the slides' last change as deck.mjs computes it
  run(slides, 'npx', ['slidev', 'build', `${name}.md`, '--out', `dist/${name}`, '--base', `/slides/${name}/`], {
    VITE_SWITCHYARD_SLIDES_VERSION: version,
  });
  collect(join(slides, 'dist', name));
  cpSync(join(slides, 'dist', name), join(pub, 'slides', name), { recursive: true });
  titles[name] = readFileSync(join(slides, `${name}.md`), 'utf8').match(/^title:\s*(.+)$/m)?.[1] ?? name;
  writeFileSync(join(pub, 'slides', `${name}.md`), deckMarkdown(name));
}

// MIT, ISC and Apache-2.0 require the notice and the licence text to travel with the copies
const notices = [...packages].sort().map((name) => {
  const dir = join(slides, 'node_modules', name);
  const json = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
  const file = readdirSync(dir).find((f) => /^licen[cs]e(\.md|\.txt)?$/i.test(f));
  return `${name} ${json.version}\nLicense: ${json.license}\n\n${file ? readFileSync(join(dir, file), 'utf8').trim() : 'No licence file in the package.'}\n`;
});
writeFileSync(
  join(pub, 'slides', 'third-party-notices.txt'),
  `The slide decks bundle the following third-party packages.\n\n${notices.join(`\n${'='.repeat(72)}\n\n`)}`,
);

const escape = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;');
writeFileSync(join(pub, 'slides', 'index.html'), `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>Slide decks · Switchyard for Keycloak</title>
<link rel="icon" type="image/svg+xml" href="/img/switchyard-favicon.svg">
<link rel="stylesheet" href="/style.css">
</head>
<body>
<header class="top scrolled">
  <a class="brand" href="/"><img src="/img/switchyard-mark.svg" alt="" width="32" height="32"><span>Switchyard <small>for Keycloak</small></span></a>
  <nav aria-label="Main"><a class="button small" href="https://github.com/ahus1/switchyard-for-keycloak">GitHub</a></nav>
</header>
<main>
<section>
  <div class="wrap narrow">
    <p class="eyebrow">Slide decks</p>
    <h2>Present Switchyard</h2>
    <p>Each deck fits a different audience and length.</p>
    <div class="cards">
${decks.map((name) => `      <a class="card deck" href="/slides/${name}/"><h3>${escape(titles[name])}</h3><p>${escape(meta[name])}</p></a>`).join('\n')}
    </div>
    <p class="note">The decks are licensed under CC BY 4.0. The <a href="/slides/third-party-notices.txt">third-party notices</a> list the packages that the decks bundle.</p>
  </div>
</section>
</main>
<footer>
  <div class="wrap">
    <p><a href="/">Switchyard for Keycloak</a> · <a href="https://www.ahus1.de/impressum">Imprint</a></p>
  </div>
</footer>
</body>
</html>
`);
console.log(`Built ${decks.length} decks from ${repo} at ${ref}.`);
