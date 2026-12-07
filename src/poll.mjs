// Poll state: pure and in memory (R7). No I/O, no logging, no knowledge of who votes (C2).

export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 10;
export const MAX_LABEL_LENGTH = 60;

// Validate the parsed options file and return the trimmed labels. Throws a plain Error with a
// message that is safe to print on the console (R14).
export function parseOptions(raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.options)) {
    throw new Error('The options file must look like {"options": ["Place one", "Place two"]}.');
  }
  const list = raw.options;
  if (list.length < MIN_OPTIONS || list.length > MAX_OPTIONS) {
    throw new Error(`The options file must list between ${MIN_OPTIONS} and ${MAX_OPTIONS} places.`);
  }
  const seen = new Set();
  return list.map((item, i) => {
    if (typeof item !== 'string') throw new Error(`Option ${i + 1} must be text.`);
    const label = item.trim();
    if (!label) throw new Error(`Option ${i + 1} is empty.`);
    if (label.length > MAX_LABEL_LENGTH) {
      throw new Error(`Option ${i + 1} is longer than ${MAX_LABEL_LENGTH} characters.`);
    }
    const key = label.toLowerCase();
    if (seen.has(key)) throw new Error(`Option ${i + 1} repeats an earlier option.`);
    seen.add(key);
    return label;
  });
}

// Ids are positions (opt-1, opt-2, ...). State resets on restart, so stable ids are not needed.
export function createPoll(labels) {
  const options = labels.map((label, i) => ({ id: `opt-${i + 1}`, label, votes: 0 }));
  const byId = new Map(options.map((o) => [o.id, o]));

  function results() {
    return {
      options: options.map(({ id, label, votes }) => ({ id, label, votes })),
      total: options.reduce((sum, o) => sum + o.votes, 0),
    };
  }

  // Returns the new results, or null when optionId is not one of the listed options.
  function vote(optionId) {
    if (typeof optionId !== 'string') return null;
    const option = byId.get(optionId);
    if (!option) return null;
    option.votes += 1;
    return results();
  }

  function reset() {
    for (const o of options) o.votes = 0;
    return results();
  }

  return { results, vote, reset };
}
