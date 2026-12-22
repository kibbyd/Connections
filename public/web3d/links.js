// Straight Truth 3D web: the app's own connections, read from its own data files.
// The groups here are the same ones the connections window builds for a verse
// (app/page.tsx): nothing is added, dropped or relabelled in the data.

// words: what the reader sees before the entry's own name. They say what kind of entry it is and claim nothing more.
export const KIND = {
  Parallels: ['Same event', 'event'],
  Family: ['Person', 'person'], Kings: ['King', 'person'], Prophets: ['Prophet', 'person'],
  Peoples: ['People or group', 'people'],
  Places: ['Place', 'place'], Waters: ['Sea, river or spring', 'place'], Mountains: ['Mountain', 'place'],
  Definitions: ['Word', 'word'], 'Names of God': ['Name for God', 'word'],
  DailyLife: ['Daily life', 'thing'], Measures: ['Measure', 'thing'],
  Festivals: ['Feast', 'other'], Prayers: ['Prayer', 'other'], Covenants: ['Covenant', 'other'],
  'Miracles of Jesus': ['Miracle', 'other'], 'Parables of Jesus': ['Parable', 'other'],
};
const QUOTES = {                 // [when this verse points out, when another verse points here]
  QUOTE: ['This verse quotes', 'Quoted in'],
  FULFILMENT: ['Marked as coming true here', 'Marked as coming true in'],
  REFERENCE: ['This verse refers to', 'Referred to in'],
  ALLUSION: ['This verse uses words like', 'Words like these are used in'],
};
export const keyOf = (b, c, v) => b + '.' + c + '.' + v;

export class Store {
  constructor(getJson) { this.get = getJson; this.books = new Map(); this.order = new Map(); this.names = new Map(); this.sorted = new Map(); this.nodes = new Map(); }
  async init() {
    const d = await this.get('/data/bsb/index.json');
    d.books.forEach((b, i) => { this.order.set(b.code, i); this.names.set(b.code, b.name); });
  }
  has(code) { return this.order.has(code); }
  node(key) {
    let n = this.nodes.get(key);
    if (!n) { const [b, c, v] = key.split('.'); n = { key, b, c: +c, v: +v, ord: this.order.get(b) * 1e6 + +c * 1000 + +v, label: this.names.get(b) + ' ' + c + ':' + v }; this.nodes.set(key, n); }
    return n;
  }
  // the words of a book, and its verses in order
  text(code) {
    let e = this.books.get(code); if (!e) this.books.set(code, e = {});
    return e.text ||= this.get('/data/bsb/' + code + '.json').then(d => {
      const words = new Map(), seq = [];
      for (const ch of Object.keys(d.chapters).map(Number).sort((a, b) => a - b)) for (const x of d.chapters[String(ch)]) { const k = keyOf(code, ch, x.v); seq.push(k); words.set(k, x.text); }
      return { words, seq, at: new Map(seq.map((k, i) => [k, i])) };
    }).catch(err => { e.text = null; throw err; });
  }
  // everything needed to stand in a book: its words and its connections
  book(code) {
    let e = this.books.get(code); if (!e) this.books.set(code, e = {});
    return e.full ||= Promise.all([this.text(code), this.get('/data/tags/' + code + '.json', {}), this.get('/data/tag-refs/' + code + '.json', {}), this.get('/data/quotations/' + code + '.json', {})])
      .then(([t, tags, refs, quotes]) => ({ code, ...t, tags, refs, quotes, groups: new Map() })).catch(err => { e.full = null; throw err; });
  }
  // the verse's connections, grouped. direct: joined verse to verse. Otherwise the group is one thread running through all its verses.
  groupsAt(B, key) {
    let out = B.groups.get(key); if (out) return out;
    out = []; const n = this.node(key), link = new Map(), back = new Map();
    for (const l of B.quotes[String(n.c)] ?? []) for (const [from, to] of l.pairs ?? [[l.fromVerse, l.toVerse]]) {
      if (from !== n.v) continue;
      const k = keyOf(l.book, l.chapter, to); if (k === key) continue;
      const m = l.kind === 'quoted-by' ? back : link, t = l.type ?? 'QUOTE';
      if (!m.has(t)) m.set(t, new Set()); m.get(t).add(k);
    }
    for (const [m, side] of [[link, 0], [back, 1]]) for (const t of Object.keys(QUOTES)) if (m.has(t))
      out.push({ id: (side ? 'b-' : 'q-') + t, kind: t, words: QUOTES[t][side], name: '', colour: 'quote', direct: true, refs: [...m.get(t)] });
    const here = (B.tags[String(n.c)] ?? []).filter(t => t.verse === n.v), seen = new Set();
    for (const t of [...here.filter(t => t.kind === 'Parallels'), ...here.filter(t => t.kind !== 'Parallels')]) {
      if (seen.has(t.key)) continue; seen.add(t.key);
      const all = this.thread(B, t.key), refs = all.filter(k => k !== key);
      if (!refs.length) continue;
      let [words, colour] = KIND[t.kind] ?? [t.kind, 'other'];
      // these entries join every verse with one Hebrew or Greek word; say which word, then the entry's title
      if (t.kind === 'Definitions') words = (this.order.get(n.b) < 39 ? 'Hebrew' : 'Greek') + (t.match ? ' word for “' + t.match + '”' : ' word') + ', listed as';
      out.push({ id: 't-' + t.key, kind: t.kind, words, name: t.name, colour, direct: t.kind === 'Parallels', refs });
    }
    for (const g of out) if (g.id[0] !== 't') g.refs.sort((a, b) => this.node(a).ord - this.node(b).ord);
    B.groups.set(key, out); return out;
  }
  // all the verses carrying one entry, in Bible order
  thread(B, tagKey) {
    let s = this.sorted.get(tagKey);
    if (!s) { s = [...new Set((B.refs[tagKey] ?? []).map(([b, c, v]) => keyOf(b, c, v)))].sort((a, b) => this.node(a).ord - this.node(b).ord); this.sorted.set(tagKey, s); }
    return s;
  }
}
