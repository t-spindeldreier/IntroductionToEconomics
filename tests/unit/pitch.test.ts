import { describe, expect, it } from 'vitest';
import { finals, pitchDef, pitchPoints, tally } from '../../src/activities/pitch/def';
import { compileSession } from '../../src/core/session';

const vote = (pid: string, v: number) => ({ key: 'p-vote', pid, v, at: 0, fake: false });
const list = [{ pid: 'a', text: 'Idea A' }, { pid: 'b', text: 'Idea B' }, { pid: 'c', text: 'Idea C' }];

describe('pitch and vote', () => {
  it('counts votes, ignores votes for the own idea, and gives points', () => {
    const s = tally(list, [vote('x', 1), vote('y', 1), vote('z', 0), vote('a', 0), vote('c', 2)]);
    expect(s.map((f) => f.votes)).toEqual([1, 2, 0]);
    expect(s.map((f) => f.won)).toEqual([false, true, false]);
    expect(pitchPoints(s)).toEqual({ a: 5, b: 10, c: 5 });
  });

  it('has no winner without votes, and several winners in a tie', () => {
    expect(tally(list, []).some((f) => f.won)).toBe(false);
    expect(tally(list, [vote('x', 0), vote('y', 2)]).map((f) => f.won)).toEqual([true, false, true]);
  });

  it('opens a vote with one option per finalist and publishes the points with the result', () => {
    const c = compileSession({ title: 't', activities: { p: { type: 'pitch', text: 'One idea?' } }, steps: ['p'] });
    expect(c.ok).toBe(true);
    if (!c.ok) return;
    expect(c.session.frames.map((f) => f.phase)).toEqual(['show', 'final', 'vote', 'result']);
    finals.set('p', list);
    const enter = (i: number) => pitchDef.enter({ session: c.session, activity: c.session.activities.p, frame: c.session.frames[i],
      live: { responses: () => [vote('x', 1)], participants: new Map(), timing: () => null } });
    expect(enter(0).open).toMatchObject({ key: 'p', type: 'form' });
    expect(enter(2).open).toMatchObject({ key: 'p-vote', type: 'choice', n: 3 });
    expect(enter(3).open).toBeUndefined();
    expect(enter(3).results).toEqual({ id: 'pitch-p', data: { f: { a: 5, b: 10, c: 5 } }, board: false });
  });
});
