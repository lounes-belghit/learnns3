// Usage: node tests/check-manifest.js
// Fails if a snippet on the site is not classified in manifest.js, or the reverse,
// so a new or renamed snippet can never be skipped quietly.
const manifest = require('./manifest.js'), { snippets } = require('./extract.js');
const KINDS = ['whole', 'part', 'command', 'output', 'explain'];

function problems(manifest, found) {
  const out = [], ids = found.map(s => s.id);
  if (!ids.length) out.push('no snippets found on the site');
  for (const id of new Set(ids.filter((id, i) => ids.indexOf(id) !== i))) out.push(`${id}: appears twice`);
  for (const id of ids) if (!(id in manifest)) out.push(`${id}: on the site but not in manifest.js`);
  for (const [id, m] of Object.entries(manifest)) {
    if (!ids.includes(id)) out.push(`${id}: in manifest.js but not on the site`);
    if (!KINDS.includes(m.kind)) out.push(`${id}: unknown kind "${m.kind}"`);
    if (m.kind === 'explain' && !m.why) out.push(`${id}: say why it is not meant to run`);
    for (const w of m.with || []) if (!(w in manifest)) out.push(`${id}: needs unknown snippet ${w}`);
  }
  return out;
}
module.exports = { problems };

if (require.main === module) {
  const found = snippets(), bad = problems(manifest, found);
  for (const b of bad) console.log(`::error title=Snippet list::${b}`);
  if (bad.length) process.exit(1);
  const count = sim => KINDS.map(k => `${k} ${found.filter(s => s.id.endsWith(sim) && manifest[s.id].kind === k).length}`).join(', ');
  const files = found.reduce((n, s) => n + Object.keys(s.variants).length, 0);
  console.log(`::notice title=All ${found.length} snippets accounted for::ns-3: ${count('-ns3')}%0AOMNeT++: ${count('-omnetpp')}%0A${files} versions with the controls at both ends`);
}
