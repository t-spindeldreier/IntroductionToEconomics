import { afterEach, describe, expect, it, vi } from 'vitest';
import { AiMarker } from '../../src/stage/ai';

/** A stage with n real answers to one question that the AI marks. */
function setup(n: number) {
  const q = { type: 'prompt', id: 'q', text: 'Why?', answers: 3, rubric: 'x' };
  const answers = Array.from({ length: n }, (_x, i) => ({ key: 'q', pid: `p${i}`, at: i, fake: false, v: 0, t: JSON.stringify([`answer ${i}`]) }));
  const published = new Map<string, any>();
  const ctl = { session: { activities: { q } }, responses: () => answers, readResults: async () => null,
    publishExtra: async (id: string, d: any) => { published.set(id, d); } };
  return { ai: new AiMarker(ctl as any, () => {}), published };
}
const reply = () => new Response(JSON.stringify({ choices: [{ message: { content: '{"score": 7, "feedback": "ok"}' } }] }));
const start = async (ai: AiMarker) => { ai.tick(); await vi.advanceTimersByTimeAsync(0); ai.tick(); };

describe('AI marking queue', () => {
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it('marks 60 simultaneous answers, four at a time, within half a minute', async () => {
    vi.useFakeTimers();
    let running = 0, most = 0;
    vi.stubGlobal('fetch', async () => {
      most = Math.max(most, ++running);
      await new Promise((r) => setTimeout(r, 1500));
      running--;
      return reply();
    });
    const { ai, published } = setup(60);
    await start(ai);
    await vi.advanceTimersByTimeAsync(27_000);
    expect(most).toBe(4);
    expect(Object.keys(published.get('ai-q').f)).toHaveLength(60);
  });

  it('never gives up on an answer while KI:connect is busy', async () => {
    vi.useFakeTimers();
    let calls = 0;
    vi.stubGlobal('fetch', async () => (++calls <= 40 ? new Response('{}', { status: 429 }) : reply()));
    const { ai, published } = setup(3);
    await start(ai);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(ai.status).toBe('busy');
    expect(ai.waiting).toBe(3);
    await vi.advanceTimersByTimeAsync(120_000);
    expect(Object.keys(published.get('ai-q').f)).toHaveLength(3);
    expect(ai.waiting).toBe(0);
  });

  it('retries answers that failed for another reason', async () => {
    vi.useFakeTimers();
    let calls = 0;
    vi.stubGlobal('fetch', async () => { if (++calls <= 6) throw new Error('no helper'); return reply(); });
    const { ai, published } = setup(5);
    await start(ai);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(Object.keys(published.get('ai-q').f)).toHaveLength(5);
  });
});
