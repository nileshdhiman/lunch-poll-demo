// Lunch poll page. Text is always set with textContent, never innerHTML, so option labels cannot inject markup.
(() => {
  const REFRESH_MS = 3000; // spec R3: new votes visible within 5 seconds

  const MESSAGES = {
    voteThanks: 'Thanks, your vote is in.',
    voteFailed: "We couldn't record your vote. Try again.",
    resetDone: 'The poll was reset. Every count is back to zero.',
    resetFailed: "We couldn't reset the poll. Try again.",
    refreshFailed: "We couldn't refresh the votes. We'll keep trying.",
    voteButton: 'Vote for {label}',
    totalNone: 'No votes yet. Be the first to vote.',
    voteCount: { one: '{n} vote', other: '{n} votes' },
    totalSoFar: { one: '{n} vote so far', other: '{n} votes so far' },
  };

  const locale = undefined; // use the browser's locale
  const numberFormat = new Intl.NumberFormat(locale);
  const percentFormat = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 });
  const plurals = new Intl.PluralRules(locale);

  const fill = (template, values) => template.replace(/\{(\w+)\}/g, (_, key) => String(values[key]));
  const plural = (forms, n) => fill(forms[plurals.select(n) === 'one' ? 'one' : 'other'], { n: numberFormat.format(n) });

  const el = (id) => document.getElementById(id);
  const ui = {
    message: el('message'),
    loading: el('loading'),
    empty: el('empty'),
    error: el('error'),
    retry: el('retry'),
    content: el('content'),
    options: el('options'),
    total: el('total'),
    resetOpen: el('reset-open'),
    dialog: el('reset-dialog'),
  };

  const rows = new Map(); // option id -> { item, label, count, bar, button }
  let haveData = false;
  let busy = false;

  function showOnly(name) {
    ui.loading.hidden = name !== 'loading';
    ui.empty.hidden = name !== 'empty';
    ui.error.hidden = name !== 'error';
    ui.content.hidden = name !== 'content';
  }

  function say(text, isError = false) {
    ui.message.textContent = text;
    ui.message.classList.toggle('is-error', isError);
  }

  function buildRow(option) {
    const item = document.createElement('li');
    item.className = 'option';

    const head = document.createElement('div');
    head.className = 'option-head';
    const label = document.createElement('span');
    label.className = 'option-label';
    const count = document.createElement('span');
    count.className = 'option-count';
    head.append(label, count);

    const bar = document.createElement('progress');
    bar.setAttribute('aria-hidden', 'true'); // the numbers are in the text next to it

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'button';
    button.addEventListener('click', () => vote(option.id));

    item.append(head, bar, button);
    return { item, label, count, bar, button };
  }

  // Update in place so keyboard focus is not lost on every refresh.
  function render(results) {
    haveData = true;
    if (!results.options.length) {
      showOnly('empty');
      return;
    }
    const ids = results.options.map((o) => o.id).join('|');
    if (ui.options.dataset.ids !== ids) {
      ui.options.replaceChildren();
      rows.clear();
      for (const option of results.options) {
        const row = buildRow(option);
        rows.set(option.id, row);
        ui.options.append(row.item);
      }
      ui.options.dataset.ids = ids;
    }
    for (const option of results.options) {
      const row = rows.get(option.id);
      row.label.textContent = option.label;
      const share = results.total ? option.votes / results.total : 0;
      row.count.textContent = results.total
        ? `${plural(MESSAGES.voteCount, option.votes)} (${percentFormat.format(share)})`
        : plural(MESSAGES.voteCount, 0);
      row.bar.max = Math.max(results.total, 1);
      row.bar.value = option.votes;
      row.button.textContent = fill(MESSAGES.voteButton, { label: option.label });
      row.button.disabled = busy;
    }
    ui.total.textContent = results.total ? plural(MESSAGES.totalSoFar, results.total) : MESSAGES.totalNone;
    ui.resetOpen.disabled = busy;
    showOnly('content');
  }

  async function request(path, init) {
    const res = await fetch(path, { cache: 'no-store', ...init });
    let body = null;
    try { body = await res.json(); } catch { /* not JSON */ }
    return { ok: res.ok, body };
  }

  async function refresh() {
    try {
      const { ok, body } = await request('/api/poll');
      if (!ok) throw new Error('bad response');
      render(body);
      if (ui.message.classList.contains('is-error') && ui.message.dataset.kind === 'refresh') say('');
    } catch {
      if (!haveData) {
        showOnly('error');
      } else {
        say(MESSAGES.refreshFailed, true);
        ui.message.dataset.kind = 'refresh';
      }
    }
  }

  async function act(path, init, doneText, failText) {
    if (busy) return;
    busy = true;
    for (const row of rows.values()) row.button.disabled = true;
    ui.resetOpen.disabled = true;
    delete ui.message.dataset.kind;
    try {
      const { ok, body } = await request(path, init);
      if (ok) {
        busy = false;
        render(body);
        say(doneText);
      } else {
        busy = false;
        say(body?.error?.message || failText, true);
        await refresh();
      }
    } catch {
      busy = false;
      say(failText, true);
      await refresh();
    }
  }

  function vote(optionId) {
    return act(
      '/api/votes',
      { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ optionId }) },
      MESSAGES.voteThanks,
      MESSAGES.voteFailed,
    );
  }

  ui.resetOpen.addEventListener('click', () => {
    ui.dialog.returnValue = '';
    ui.dialog.showModal();
  });

  // Pressing Escape or "Keep votes" leaves returnValue as anything but "confirm", so nothing is reset.
  ui.dialog.addEventListener('close', () => {
    if (ui.dialog.returnValue === 'confirm') {
      act('/api/poll/reset', { method: 'POST' }, MESSAGES.resetDone, MESSAGES.resetFailed);
    }
  });

  ui.retry.addEventListener('click', () => {
    showOnly('loading');
    refresh();
  });

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refresh();
  });

  refresh();
  setInterval(() => {
    if (!document.hidden && !busy) refresh();
  }, REFRESH_MS);
})();
