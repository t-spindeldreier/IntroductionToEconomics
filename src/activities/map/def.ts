// Map: the 16 Länder, coloured by a value (for example GDP per inhabitant), with optional
// places and arrows between them (for example firms that moved), one arrow per key press.
//
// Session file fields:
//   title     heading
//   values    optional { HH: 87.7, BY: 60.3, ... }: colours the Länder, darker = higher
//   prefix, suffix   around the values in the labels ("€", "k")
//   places    optional list of { name, lon, lat, left }: dots with a name (left: true puts
//             the name on the left of the dot)
//   arrows    optional list of { from, to, label }: from and to are place names
//   takeaway  text beside the map, shown with the last arrow (or at once)
//   source    small print
//
// Phases: show, then arrow1 ... arrowN.

import { S } from '../../strings';
import type { ActivityDef } from '../../core/types';

export const LAND_CODES = ['HH', 'BY', 'HE', 'HB', 'BW', 'BE', 'NW', 'NI', 'RP', 'SH', 'SL', 'SN', 'BB', 'MV', 'ST', 'TH'];

export const mapDef: ActivityDef = {
  type: 'map',
  validate(a, v) {
    v.only(a, ['type', 'id', 'title', 'values', 'prefix', 'suffix', 'places', 'arrows', 'takeaway', 'source']);
    v.text(a, 'title', { required: true, max: 120 });
    v.text(a, 'prefix', { max: 10 });
    v.text(a, 'suffix', { max: 10 });
    v.text(a, 'takeaway', { max: 700 });
    v.text(a, 'source', { max: 300 });
    if (a.values !== undefined) {
      if (typeof a.values !== 'object' || a.values === null || Object.entries(a.values).some(([k, x]) => !LAND_CODES.includes(k) || typeof x !== 'number')) {
        v.at('values').err(`must map Land codes (${LAND_CODES.join(', ')}) to numbers`);
        a.values = null;
      }
    }
    a.values ??= null;
    a.places ??= [];
    a.arrows ??= [];
    if (!Array.isArray(a.places) || a.places.some((p: any) => typeof p?.name !== 'string' || typeof p?.lon !== 'number' || typeof p?.lat !== 'number' || (p.left !== undefined && typeof p.left !== 'boolean'))) {
      v.at('places').err('must be a list of { name, lon, lat }');
      a.places = [];
    }
    const names = a.places.map((p: any) => p.name);
    if (!Array.isArray(a.arrows) || a.arrows.length > 6) {
      v.at('arrows').err('must be a list of at most 6 arrows');
      a.arrows = [];
    }
    a.arrows.forEach((r: any, i: number) => {
      const rv = v.at(`arrows[${i + 1}]`);
      if (typeof r !== 'object' || r === null) return rv.err('must have from, to and a label');
      rv.only(r, ['from', 'to', 'label']);
      rv.text(r, 'label', { required: true, max: 140 });
      for (const end of ['from', 'to']) if (!names.includes(r[end])) rv.at(end).err(`must be one of the places: ${names.join(', ')}`);
    });
  },
  itemCount: () => 0,
  phases: (a) => ['show', ...a.arrows.map((_r: unknown, i: number) => `arrow${i + 1}`)],
  defaultPhases(a) {
    return this.phases(a);
  },
  phaseLabel: (a, phase) => (phase === 'show' ? S.phase.show : S.phase.revealStep(Number(phase.slice(5)), a.arrows.length)),
  stepLabel: (a) => `${S.step.map}: ${a.title}`,
  enter: ({ frame }) => ({ view: { type: 'map', phase: frame.phase } }),
};
