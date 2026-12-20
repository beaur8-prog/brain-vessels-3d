import fs from 'node:fs';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';

const read = name => fs.readFileSync(name, 'utf8');
const hash = (text, encoding = 'hex') => createHash('sha256').update(text).digest(encoding);
const html = read('atlas/index.html');
const source = [...html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)];
const mark = html.match(/<header><div class="row">(<svg[^>]*>[\s\S]*?<\/svg>)/)?.[1];
assert(mark && mark.length < 1200 && html.includes('atlasStats21'));
assert.equal(source.length, 5, 'Review script order before packaging');
const [app, stats] = source.slice(3);
assert(!app[1] && app[2].includes('setView(0);applyLanguage();'));
assert(!stats[1] && stats[2].includes('atlasStats21'));
const dataset = [];
let shell = html;
for (const [original, attributes, content] of source.slice(0, 3)) {
  const id = attributes.match(/\bid="([A-Za-z0-9]+)"/)?.[1];
  assert(attributes.includes('type="application/json"') && id);
  JSON.parse(content);
  dataset.push([id, content]);
  shell = shell.replace(original, () => '<script' + attributes + '></script>');
}
assert.deepEqual(dataset.map(([key]) => key), ['basalCellData33','anatomy','thJunction22']);

// The data and UI use independent content hashes, so an interface edit need not invalidate anatomy.
const dataCode = dataset.map(([id, text]) =>
  'document.getElementById(' + JSON.stringify(id) + ').textContent=' + JSON.stringify(text) + ';'
).join('\n') + '\ndocument.getElementById("atlasStart").setAttribute("data-loaded","");\n';
const appCode = "'use strict';\n" +
  'if(!document.getElementById("atlasStart").hasAttribute("data-loaded"))throw Error("Missing atlas data");\n' +
  app[2] + '\n;document.getElementById("atlasStart").setAttribute("data-ready","");\n';
const files = [];
function asset(role, text) {
  const name = 'atlas-shapes-' + role + '-' + hash(text).slice(0, 16) + '.js';
  files.push({name,text});
  return 'src="/' + name + '" integrity="sha256-' + hash(text, 'base64') + '"';
}
const data = asset('anatomy', dataCode);
const viewer = asset('viewer', appCode);
const preload = [data, viewer].map(a =>
  '<link rel="preload" as="script" ' + a.replace('src=', 'href=') + '>'
).join('');
const metadata = '<meta name="theme-color" content="#08111d">' +
  '<meta name="description" content="뇌 구조와 혈관을 살펴보고 퀴즈로 복습하는 3D 신경해부 아틀라스">' +
  '<link rel="icon" type="image/svg+xml" href="/favicon.svg">';
const intro = read('scripts/atlas-start.html').replace('<!-- atlas-mark -->', () => mark);
const css = read('scripts/atlas-start.css');
assert(shell.includes(app[0] + stats[0]) && shell.includes('<body>') && shell.includes('</title>'));
shell = shell.replace('</title>', () => '</title>' + metadata + preload)
  .replace('</head>', () => '<style>\n' + css + '\n</style></head>')
  .replace('<body>', () => '<body>' + intro)
  .replace(app[0] + stats[0], () =>
    '<script data-atlas-file ' + data + '></script>' +
    '<script data-atlas-file ' + viewer + '></script>' +
    '<script>if(document.getElementById("atlasStart").finishAtlas()){\n' + stats[2] + '\n}</script>'
  );
assert(Buffer.byteLength(shell) < 500000 && shell.includes('atlasStats21'));
// A second build can leave outdated generated files in public/. Only move the files this script owns.
for (const old of fs.readdirSync('public')) {
  if (!/^atlas-shapes-(?:anatomy|viewer)-[0-9a-f]{16}\.js$/.test(old) || files.some(f => f.name === old)) continue;
  const file = 'public/' + old;
  assert(fs.lstatSync(file).isFile() && old.endsWith(hash(read(file)).slice(0,16) + '.js'));
  fs.mkdirSync('.sites-runtime/previous-atlas', {recursive:true});
  fs.renameSync(file, '.sites-runtime/previous-atlas/' + old);
}
for (const {name,text} of files) {
  fs.writeFileSync('public/' + name, text);
  assert.equal(hash(read('public/' + name)), hash(text));
}
fs.writeFileSync('atlas/shell.html', shell);
console.log('Atlas', hash(html), 'shell bytes', Buffer.byteLength(shell), files.map(f => f.name));
