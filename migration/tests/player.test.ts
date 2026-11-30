import { describe, expect, it } from 'vitest';
import { createPlayer, stepPlayer, GROUND_Y, PLAYER_HEIGHT } from '../src/player';

describe('baseline player movement', () => {
  it('uses the original jump impulses and limits a jump to two', () => {
    const p = createPlayer();
    stepPlayer(p, true, false);
    expect(p.vy).toBeCloseTo(-12.82);
    stepPlayer(p, true, false);
    expect(p.vy).toBeCloseTo(-10.82);
    stepPlayer(p, true, false);
    expect(p.jumps).toBe(2);
    expect(p.vy).toBeCloseTo(-10.14);
  });
  it('fast falls and resets jumps upon landing', () => {
    const p = createPlayer();
    stepPlayer(p, true, false);
    const before = p.vy;
    stepPlayer(p, false, true);
    expect(p.vy).toBeCloseTo(before + 1.58);
    for (let i = 0; i < 100; i++) stepPlayer(p, false, true);
    expect(p.y).toBe(GROUND_Y - PLAYER_HEIGHT);
    expect(p.jumps).toBe(0);
  });
});
