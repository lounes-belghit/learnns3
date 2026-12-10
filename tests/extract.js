// Usage: node tests/extract.js <output folder>
// Writes every lesson snippet to files, exactly as the Copy button gives it: the text
// goes through the site's own highlight() and is read back out of the HTML.
// Snippets that follow the controls are written once per setting: default, and every
// combination of each control's lowest and highest value.
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..');

function load(files = ['scene', 'models', 'lessons', 'player'], expression = '({ LESSONS, highlight })') {
  // player.js touches the page as it loads; these stand-ins are enough for highlight().
  const ctx = vm.createContext({ console, matchMedia: () => ({ matches: false }), document: { addEventListener() { } } });
  ctx.window = ctx;
  for (const f of files)
    vm.runInContext(fs.readFileSync(path.join(root, 'js', f + '.js'), 'utf8'), ctx, { filename: f + '.js' });
  return vm.runInContext(expression, ctx);
}

const ENTITIES = { '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&amp;': '&' };
// What the Copy button does: the text of each line, with the blank-line filler removed.
const copied = html => html.split('<span class="ln').slice(1)
  .map(l => l.replace(/^[^>]*>/, '').replace(/<[^>]*>/g, '').replace(/&[a-z#0-9]+;/g, e => {
    if (!(e in ENTITIES)) throw new Error('unknown entity ' + e);
    return ENTITIES[e];
  })).map(l => l === ' ' ? '' : l).join('\n');

function settings(knobs = []) {
  const out = { default: Object.fromEntries(knobs.map(k => [k.id, k.val])) };
  let ends = [{}];
  for (const k of knobs) {
    const [low, high] = k.opts ? [k.opts[0], k.opts[k.opts.length - 1]] : [k.min, k.max];
    if (low === undefined || high === undefined) throw new Error('control without a range: ' + k.id);
    ends = ends.flatMap(e => [{ ...e, [k.id]: low }, { ...e, [k.id]: high }]);
  }
  if (knobs.length) for (const e of ends) out[knobs.map(k => k.id + '=' + e[k.id]).join(',')] = e;
  return out;
}

function snippets() {
  const out = [], { LESSONS, highlight } = load();
  for (const lesson of LESSONS) lesson.steps.forEach((step, i) => {
    for (const sim of ['n', 'o']) {
      if (!step.code || !step.code[sim]) continue;
      const [title, src] = step.code[sim];
      const dynamic = typeof src === 'function', variants = {};
      for (const [name, p] of Object.entries(dynamic ? settings(step.knobs) : { default: {} })) {
        const source = dynamic ? src(p) : src, text = copied(highlight(source));
        // Highlighting must never change the code itself.
        if (text !== source.replace(/^»/gm, '').replace(/\n+$/, '')) throw new Error(`Copy alters ${lesson.id} step ${i + 1}`);
        if (/undefined|NaN/.test(text)) throw new Error(`broken value in ${lesson.id} step ${i + 1} at ${name}`);
        variants[name] = { params: p, text };
      }
      out.push({ id: `${lesson.id}-${i + 1}-${sim === 'n' ? 'ns3' : 'omnetpp'}`, title, dynamic, variants });
    }
  });
  return out;
}

module.exports = { snippets, load, copied };
if (require.main === module) {
  const dir = process.argv[2];
  if (!dir) { console.error('Usage: node tests/extract.js <output folder>'); process.exit(2); }
  const all = snippets();
  for (const s of all) for (const [name, v] of Object.entries(s.variants)) {
    fs.mkdirSync(path.join(dir, s.id), { recursive: true });
    fs.writeFileSync(path.join(dir, s.id, name + '.txt'), v.text + '\n');
  }
  console.log(`${all.length} snippets, ${all.reduce((n, s) => n + Object.keys(s.variants).length, 0)} files`);
}
