// Renders the brand icon set and the 1200x630 Open Graph image with resvg.
// Requires the Instrument font TTFs in /tmp/fonts-convert (see docs/WEBSITE.md).
import {execFileSync} from 'node:child_process';
import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

import {Resvg} from '@resvg/resvg-js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');
const pub = join(root, 'public');
const fontDir = '/tmp/fonts-convert';

const fontFiles = [
  'instrument-sans.ttf',
  'instrument-sans-italic.ttf',
  'instrument-serif.ttf',
  'instrument-serif-italic.ttf',
  'jetbrains-mono.ttf',
].map(file => join(fontDir, file));

const iconSvg = await readFile(join(pub, 'brand/icon.svg'), 'utf8');
const maskableSvg = await readFile(join(pub, 'brand/maskable.svg'), 'utf8');

const render = (svg, width, output, extra = {}) => {
  const resvg = new Resvg(svg, {
    fitTo: {mode: 'width', value: width},
    font: {fontFiles, loadSystemFonts: false, defaultFontFamily: 'Instrument Sans'},
    ...extra,
  });
  return writeFile(output, resvg.render().asPng());
};

await render(iconSvg, 512, join(pub, 'icon-512.png'));
await render(iconSvg, 192, join(pub, 'icon-192.png'));
await render(iconSvg, 180, join(pub, 'apple-touch-icon.png'));
await render(iconSvg, 32, join(pub, 'favicon-32.png'));
await render(iconSvg, 16, join(pub, 'favicon-16.png'));
await render(maskableSvg, 512, join(pub, 'maskable-512.png'));

// Convert the real Model Center screenshot to PNG for embedding in the OG card.
const shotPng = '/tmp/og-models.png';
execFileSync('ffmpeg', [
  '-y',
  '-loglevel',
  'error',
  '-i',
  join(pub, 'screenshots/models.webp'),
  '-frames:v',
  '1',
  shotPng,
]);
const shotB64 = (await readFile(shotPng)).toString('base64');

const markGradient = `
  <linearGradient id="markGrad" x1="4" y1="2" x2="60" y2="62" gradientUnits="userSpaceOnUse">
    <stop stop-color="#B49CFF"/><stop offset=".48" stop-color="#7C5CF5"/><stop offset="1" stop-color="#4F7DF7"/>
  </linearGradient>`;

const mark = (x, y, size, id) => `
  <g transform="translate(${x} ${y}) scale(${size / 64})">
    <rect x="1" y="1" width="62" height="62" rx="18" fill="url(#${id})"/>
    <rect x="1.5" y="1.5" width="61" height="61" rx="17.5" stroke="#fff" stroke-opacity=".28"/>
    <g transform="translate(13.5 13.5) scale(0.77)">
      <path d="M10 12a4 4 0 0 1 4-4h20a4 4 0 0 1 4 4v11a13 13 0 0 1-26 0V12Z" stroke="#fff" stroke-width="3.2" stroke-linejoin="round"/>
      <path d="M24 31.5v7.5M15.5 41h17" stroke="#fff" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M24 15.5l1.9 4.8 4.8 1.9-4.8 1.9-1.9 4.8-1.9-4.8-4.8-1.9 4.8-1.9 1.9-4.8Z" fill="#fff"/>
    </g>
  </g>`;

const ogSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" fill="none">
  <defs>
    ${markGradient}
    <linearGradient id="bg" x1="0" y1="0" x2="1200" y2="630" gradientUnits="userSpaceOnUse">
      <stop stop-color="#0B0A14"/><stop offset=".52" stop-color="#06060A"/><stop offset="1" stop-color="#08070F"/>
    </linearGradient>
    <radialGradient id="violetGlow" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(980 300) rotate(90) scale(430 480)">
      <stop stop-color="#7C5CF5" stop-opacity=".55"/><stop offset="1" stop-color="#7C5CF5" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="skyGlow" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(1080 560) rotate(-130) scale(360 320)">
      <stop stop-color="#38BDF8" stop-opacity=".24"/><stop offset="1" stop-color="#38BDF8" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="leftGlow" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(60 40) rotate(40) scale(520 420)">
      <stop stop-color="#8B5CF6" stop-opacity=".18"/><stop offset="1" stop-color="#8B5CF6" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="serifGrad" x1="80" y1="380" x2="720" y2="470" gradientUnits="userSpaceOnUse">
      <stop stop-color="#F5F3EF"/><stop offset=".4" stop-color="#C4B5FD"/><stop offset=".72" stop-color="#8B5CF6"/><stop offset="1" stop-color="#67E8F9"/>
    </linearGradient>
    <linearGradient id="phoneBody" x1="0" y1="0" x2="1" y2="1">
      <stop stop-color="#4A4A5C"/><stop offset=".16" stop-color="#1A1A25"/><stop offset=".5" stop-color="#07070B"/><stop offset=".8" stop-color="#14141E"/><stop offset="1" stop-color="#353545"/>
    </linearGradient>
    <linearGradient id="chipBg" x1="0" y1="0" x2="0" y2="1">
      <stop stop-color="#1C1C2A" stop-opacity=".92"/><stop offset="1" stop-color="#0C0C14" stop-opacity=".9"/>
    </linearGradient>
    <clipPath id="screenClip"><rect x="0" y="0" width="226" height="488" rx="30"/></clipPath>
    <pattern id="grid" width="48" height="48" patternUnits="userSpaceOnUse">
      <path d="M48 0H0V48" stroke="#fff" stroke-opacity=".035"/>
    </pattern>
  </defs>

  <rect width="1200" height="630" fill="url(#bg)"/>
  <rect width="1200" height="630" fill="url(#grid)"/>
  <rect width="1200" height="630" fill="url(#leftGlow)"/>
  <rect width="1200" height="630" fill="url(#violetGlow)"/>
  <rect width="1200" height="630" fill="url(#skyGlow)"/>

  <!-- Top bar -->
  ${mark(80, 64, 46, 'markGrad')}
  <text x="140" y="97" font-family="Instrument Sans" font-weight="650" font-size="25" letter-spacing="1.4" fill="#F4F2FA">POCKET <tspan fill="#C4B5FD">AI</tspan></text>
  <rect x="910" y="69" width="210" height="36" rx="18" fill="#fff" fill-opacity=".045" stroke="#fff" stroke-opacity=".14"/>
  <circle cx="932" cy="87" r="4.5" fill="#34D399"/>
  <text x="946" y="92" font-family="JetBrains Mono" font-weight="500" font-size="11" letter-spacing="1.6" fill="#D7D3E6">ANDROID · v1.0.0 LIVE</text>

  <!-- Headline -->
  <text x="76" y="246" font-family="Instrument Sans" font-weight="700" font-size="88" letter-spacing="-5.5" fill="#F5F3EF">YOUR AI.</text>
  <text x="76" y="334" font-family="Instrument Sans" font-weight="700" font-size="88" letter-spacing="-5.5" fill="#F5F3EF">YOUR DEVICE.</text>
  <text x="76" y="455" font-family="Instrument Serif" font-size="104" letter-spacing="-2.5" fill="url(#serifGrad)">YOUR CONTROL.</text>

  <text x="80" y="512" font-family="Instrument Sans" font-weight="450" font-size="20.5" fill="#B9B5CB">A private-first AI workspace for Android.</text>

  <line x1="80" y1="548" x2="680" y2="548" stroke="#fff" stroke-opacity=".1"/>
  <text x="80" y="580" font-family="JetBrains Mono" font-weight="500" font-size="11.5" letter-spacing="2.2" fill="#8F8AA6">LOCAL MODELS · AGENTS · RESEARCH · GIT · WORKFLOWS</text>

  <!-- Right: orbit rings + phone -->
  <circle cx="1002" cy="318" r="232" stroke="#fff" stroke-opacity=".07"/>
  <circle cx="1002" cy="318" r="284" stroke="#fff" stroke-opacity=".04"/>
  <circle cx="1002" cy="318" r="184" stroke="#fff" stroke-opacity=".08" stroke-dasharray="3 9"/>

  <g transform="rotate(6.5 1000 312)">
    <ellipse cx="1008" cy="560" rx="128" ry="20" fill="#000" fill-opacity=".55"/>
    <rect x="876" y="56" width="256" height="526" rx="44" fill="url(#phoneBody)" stroke="#fff" stroke-opacity=".18" stroke-width="1.5"/>
    <rect x="883" y="63" width="242" height="512" rx="38" fill="#07070B"/>
    <g transform="translate(891 75)">
      <image href="data:image/png;base64,${shotB64}" x="0" y="0" width="226" height="488" preserveAspectRatio="xMidYMin slice" clip-path="url(#screenClip)"/>
      <rect x="0" y="0" width="226" height="488" rx="30" stroke="#fff" stroke-opacity=".1"/>
    </g>
    <rect x="878" y="130" width="4" height="58" rx="2" fill="#3E3E4F"/>
    <rect x="1126" y="180" width="4" height="84" rx="2" fill="#3E3E4F"/>
  </g>

  <!-- Floating chips -->
  <g>
    <rect x="806" y="150" width="206" height="62" rx="18" fill="url(#chipBg)" stroke="#fff" stroke-opacity=".16"/>
    <rect x="820" y="165" width="32" height="32" rx="10" fill="#8B5CF6" fill-opacity=".28"/>
    <path d="M836 172l2.7 6.4 6.4 2.7-6.4 2.7-2.7 6.4-2.7-6.4-6.4-2.7 6.4-2.7 2.7-6.4Z" fill="#DDD6FE"/>
    <text x="863" y="178" font-family="Instrument Sans" font-weight="600" font-size="13.5" fill="#F0EDF8">Local GGUF models</text>
    <text x="863" y="196" font-family="JetBrains Mono" font-size="9.5" letter-spacing="1" fill="#9C97B2">IMPORTED ON-DEVICE</text>
  </g>
  <g>
    <rect x="962" y="474" width="186" height="62" rx="18" fill="url(#chipBg)" stroke="#fff" stroke-opacity=".16"/>
    <rect x="976" y="489" width="32" height="32" rx="10" fill="#8B5CF6" fill-opacity=".28"/>
    <rect x="984" y="500" width="16" height="12" rx="3" stroke="#DDD6FE" stroke-width="2" fill="none"/>
    <path d="M988 500v-3a4 4 0 0 1 8 0v3" stroke="#DDD6FE" stroke-width="2" stroke-linecap="round" fill="none"/>
    <text x="1019" y="502" font-family="Instrument Sans" font-weight="600" font-size="13.5" fill="#F0EDF8">PIN lock · Keychain</text>
    <text x="1019" y="520" font-family="JetBrains Mono" font-size="9.5" letter-spacing="1" fill="#9C97B2">NO CLOUD BACKUP</text>
  </g>
  <rect x="0.5" y="0.5" width="1199" height="629" stroke="#fff" stroke-opacity=".08"/>
</svg>`;

await render(ogSvg, 1200, join(pub, 'og-image.png'), {fitTo: {mode: 'original'}});

// Keep the SVG source next to the scripts for future edits (not deployed).
await mkdir(join(root, 'scripts'), {recursive: true});
await writeFile(join(root, 'scripts/og-image.svg'), ogSvg, 'utf8');

console.log('brand assets rendered');
