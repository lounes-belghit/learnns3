// Fills a test program with the site's snippets. A line such as
//     //@ tictoc-2-ns3 | drop TicToc::HandleRead
// is replaced by that snippet, optionally trimmed:
//   drop NAME     leave out the function NAME (a later step of the lesson replaces it)
//   member CODE   add CODE to the end of the class, as the lesson tells the learner to
//   before TEXT   keep only the lines above the first one containing TEXT
//   from TEXT     keep that line and everything after it
//   after TEXT    keep only the lines below it
//   swap A => B   put a real name where the phrasebook has a stand-in
// Anything that does not match is an error, so a trim can never silently do nothing.
function trim(text, op, id) {
  const [, verb, arg] = op.match(/^(\w+)\s+(.+)$/) || [], lines = text.split('\n');
  const find = test => { const i = lines.findIndex(test); if (i < 0) throw new Error(`${id}: "${op}" matches nothing`); return i; };
  if (verb === 'drop') {
    const a = find(l => /^\S/.test(l) && l.includes(arg + '(')), b = lines.findIndex((l, i) => i > a && /^};?$/.test(l));
    if (b < 0) throw new Error(`${id}: no end for ${arg}`);
    return [...lines.slice(0, a), ...lines.slice(b + 1)].join('\n');
  }
  if (verb === 'member') { const i = find(l => l === '};'); return [...lines.slice(0, i), '    ' + arg, ...lines.slice(i)].join('\n'); }
  if (verb === 'before') return lines.slice(0, find(l => l.includes(arg))).join('\n');
  if (verb === 'from') return lines.slice(find(l => l.includes(arg))).join('\n');
  if (verb === 'after') return lines.slice(find(l => l.includes(arg)) + 1).join('\n');
  if (verb === 'swap') { const [a, b] = arg.split(' => '); if (!text.includes(a)) throw new Error(`${id}: "${op}" matches nothing`); return text.replace(a, b); }
  throw new Error(`${id}: unknown trim "${op}"`);
}

// Returns the filled-in program and the ids it used. `pick` maps a snippet id to the
// version to use; every other snippet is taken at its default setting.
function render(template, snippets, pick = {}) {
  const used = new Set();
  const text = template.split('\n').map(line => {
    const m = line.match(/^\s*(?:\/\/|#)@ (.+)$/);
    if (!m) return line;
    const [id, ...ops] = m[1].split(' | ').map(s => s.trim()), s = snippets.find(x => x.id === id);
    if (!s) throw new Error('no snippet called ' + id);
    used.add(id);
    return ops.reduce((t, op) => trim(t, op, id), s.variants[pick[id] || 'default'].text);
  }).join('\n');
  return { text, used: [...used] };
}
module.exports = { render };
