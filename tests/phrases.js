// The phrasebook's entries, in the same shape as lesson snippets, so programs can include
// them with lines such as `//@ ns3: Cancel it`. WORDS lists entries that are a description
// rather than something to type.
const { load } = require('./extract.js');
const { PHRASES, INSTALL } = load(['scene', 'models', 'lessons', 'player', 'phrasebook'], '({ PHRASES, INSTALL })');
const WORDS = {
  'ns3: Where structure is written': 'prose', 'ns3: Try several values': 'prose; the results lesson runs such a loop',
  'omnetpp: A computer': 'prose; StandardHost is used throughout the lesson tests', 'omnetpp: A network card': 'prose; ppp[0] and wlan[0] are used in the lesson tests',
  'omnetpp: Where structure is written': 'prose', 'omnetpp: Routing tables': 'prose; the sandbox tests depend on it', 'omnetpp: Change without recompiling': 'prose',
};
const phrases = PHRASES.flatMap(([, rows]) => rows).flatMap(([say, n, o]) => [['ns3: ' + say, n], ['omnetpp: ' + say, o]]).map(([id, text]) => ({ id, variants: { default: { params: {}, text } } }));
module.exports = { phrases, WORDS, INSTALL };
