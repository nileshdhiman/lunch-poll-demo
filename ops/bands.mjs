// Minimal reader for ops/bands.yaml (block maps, scalars, inline [a, b] lists, "- item" lists, # comments).
// Kept dependency-free on purpose; if your bands grow beyond this subset, switch to the `yaml` package.
import { readFileSync } from 'node:fs';

function scalar(v) {
  v = v.trim();
  if (v === '') return null;
  if (/^".*"$/.test(v) || /^'.*'$/.test(v)) return v.slice(1, -1);
  if (/^\[.*\]$/.test(v)) {
    const out = [];
    let cur = '', q = null;
    for (const ch of v.slice(1, -1)) {
      if (q) { if (ch === q) q = null; else cur += ch; }
      else if (ch === '"' || ch === "'") q = ch;
      else if (ch === ',') { out.push(cur.trim()); cur = ''; }
      else cur += ch;
    }
    if (cur.trim()) out.push(cur.trim());
    return out.map((x) => scalar(x));
  }
  if (v === 'true' || v === 'false') return v === 'true';
  if (/^-?\d+(\.\d+)?$/.test(v)) return Number(v);
  return v;
}

const stripComment = (l) => {
  let q = null;
  for (let i = 0; i < l.length; i++) {
    const ch = l[i];
    if (q) { if (ch === q) q = null; }
    else if (ch === '"' || ch === "'") q = ch;
    else if (ch === '#' && (i === 0 || /\s/.test(l[i - 1]))) return l.slice(0, i);
  }
  return l;
};

export function parseYaml(text) {
  const lines = text.split(/\r?\n/).map(stripComment).filter((l) => l.trim());
  const root = {};
  const stack = [{ indent: -1, node: root }];
  lines.forEach((line, idx) => {
    const indent = line.length - line.trimStart().length;
    const t = line.trim();
    while (stack.length > 1 && indent <= stack[stack.length - 1].indent) stack.pop();
    const parent = stack[stack.length - 1];
    if (t.startsWith('- ')) {
      if (!Array.isArray(parent.node)) throw new Error(`bands.yaml line ${idx + 1}: list item outside a list`);
      parent.node.push(scalar(t.slice(2)));
      return;
    }
    const m = t.match(/^([^:]+):(.*)$/);
    if (!m) throw new Error(`bands.yaml line ${idx + 1}: cannot parse "${t}"`);
    const key = m[1].trim();
    const rest = m[2];
    if (rest.trim() !== '') { parent.node[key] = scalar(rest); return; }
    const next = lines[idx + 1];
    const child = next && next.trim().startsWith('- ') ? [] : {};
    parent.node[key] = child;
    stack.push({ indent, node: child });
  });
  return root;
}

export function loadBands(path) {
  return parseYaml(readFileSync(path, 'utf8'));
}
