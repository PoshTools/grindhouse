// Inlines fonts and scripts into one self-contained file: node build.mjs
import fs from 'fs';
const f = n => fs.readFileSync(new URL(n, import.meta.url));
const font = (name, file) => `@font-face{font-family:"${name}";src:url(data:font/woff2;base64,${f('fonts/' + file).toString('base64')}) format("woff2");font-display:block}`;
const js = ['math', 'mesh', 'level', 'physics', 'figure', 'render', 'audio', 'main'].map(n => `<script>\n${f('src/' + n + '.js')}</script>`).join('\n');
const html = f('src/index.html').toString().replace('/*FONTS*/', () => font('Anton', 'Anton.woff2') + font('Special Elite', 'SpecialElite.woff2')).replace('<!--SCRIPTS-->', () => js);
fs.writeFileSync(new URL('grindhouse.html', import.meta.url), html); console.log('grindhouse.html', (html.length / 1024).toFixed(0) + ' KB');
