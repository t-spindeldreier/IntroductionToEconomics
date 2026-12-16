import { h, rich } from '../../ui/dom';
import { fitText } from '../../stage/fit';
import type { StageViewFn } from '../../stage/env';

/** The table; in stepwise mode the rows appear one by one, the newest one highlighted. */
export const tableStage: StageViewFn = (env) => {
  const a = env.activity;
  const rows: string[][] = a.rows;
  const shown = env.frame.phase === 'show' ? rows.length : Number(env.frame.phase.slice(3));
  const table = h('table', { class: 'compare-table' },
    h('thead', null, h('tr', null, (a.columns as string[]).map((c, i) => h('th', { style: a.widths ? `width:${a.widths[i]}%` : null }, c)))),
      h('tbody', null, rows.map((row, i) =>
        h('tr', { class: i >= shown ? 'hidden-row' : a.stepwise && i === shown - 1 && shown < rows.length ? 'new-row' : '' },
          row.map((cell, k) => h(k === 0 ? 'th' : 'td', null, rich(cell)))))));
  // The note keeps its place from the first row on, so the text size stays the same.
  const view = h('div', { class: 'view table-view' },
    h('h1', { class: 'headline' }, a.title),
    table,
    a.note ? h('p', { class: `plot-note muted ${shown === rows.length ? '' : 'prod-hidden'}` }, rich(a.note)) : null,
    a.source ? h('p', { class: `figure-source muted ${shown === rows.length ? '' : 'prod-hidden'}` }, rich(a.source)) : null);
  fitText(view, table, 2.3, 1.5);
  return view;
};
