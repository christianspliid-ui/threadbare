/**
 * A dealt hand holds one card per job (Christian, 2026-12-18: a scene's choices
 * "all need to be distinct"), and every library card has a job with a mark.
 */
import { describe, expect, it } from 'vitest';
import { cardJob } from '../encounters/cardJob';
import { dealHand } from '../encounters/dealHand';
import { buildRepertoire } from '../nudgeCardRepertoire';
import { NUDGE_CARD_LIBRARY, PLAY_PROFILES } from '../../data/nudge-card-library';
import { CARD_JOB_DISPLAY } from '../../data/nudge-card-display';
import { UI_TOOLTIPS } from '../../data/ui-content';
import { HUNGER_IDS } from '../../types/hunger';
import { SPHERE_NAMES } from '../../types';
import { REACH_DOMAINS } from '../../types/traits';

type Step = Parameters<typeof dealHand>[0];

describe('cardJob', () => {
  it('reads the job off the card\'s rules, not its name', () => {
    expect(cardJob({ essenceCost: 2, forecastDelta: 0.12 })).toBe('odds');
    expect(cardJob({ essenceCost: 0, forecastDelta: 0.08 })).toBe('character');
    expect(cardJob({ essenceCost: 3, forecastDelta: 0, rider: 'floor_at_cost' })).toBe('floor');
    expect(cardJob({ essenceCost: 2, forecastDelta: 0.18, costs: { detectionDelta: 3 } })).toBe('loud');
    expect(cardJob({ essenceCost: 0, forecastDelta: 0.14, costs: { doomDelta: 1 } })).toBe('doom');
    expect(cardJob(undefined)).toBe('other');
  });

  it('gives every library card a job with a mark and a hover', () => {
    for (const member of NUDGE_CARD_LIBRARY) {
      const profile = PLAY_PROFILES[member.id];
      if (!profile) continue;
      const job = cardJob(profile);
      expect(job, member.id).not.toBe('other');
      expect(CARD_JOB_DISPLAY[job as keyof typeof CARD_JOB_DISPLAY], member.id).toBeDefined();
      expect(UI_TOOLTIPS[`ui.card.job.${job}`], job).toBeDefined();
    }
  });

  it('a dealt hand never holds two cards doing one job, for any god on any kind of step', () => {
    let hands = 0;
    HUNGER_IDS.forEach((hunger, h) => {
      const primary = SPHERE_NAMES[h % SPHERE_NAMES.length];
      const secondary = SPHERE_NAMES[(h + 5) % SPHERE_NAMES.length];
      const repertoire = buildRepertoire({ primary, secondary, hunger, unlockedActionIds: new Set() });
      for (const reach of REACH_DOMAINS) {
        for (const difficulty of [0.1, 0.4, 0.7]) {
          const step = { deal: { count: 4 }, reach, difficulty } as unknown as Step;
          const hand = dealHand(step, repertoire, { primarySphere: primary, secondarySphere: secondary }).nudges;
          const jobs = hand.map((n) => cardJob(n));
          expect(new Set(jobs).size, `${hunger} ${reach} ${difficulty}: ${hand.map((n) => n.name).join(', ')}`).toBe(jobs.length);
          expect(hand.length).toBeGreaterThanOrEqual(4);
          hands++;
        }
      }
    });
    expect(hands).toBeGreaterThan(200);
  });

  it('a card the scene authored holds its job against the fill', () => {
    const repertoire = buildRepertoire({ primary: 'energy', secondary: 'mind', hunger: 'witness', unlockedActionIds: new Set() });
    const authored = [{ id: 'own.push', name: 'Own Push', essenceCost: 2, forecastDelta: 0.12, effectLine: '' }];
    const step = { deal: { count: 4 }, reach: 'iron', nudges: authored } as unknown as Step;
    const dealt = dealHand(step, repertoire, { primarySphere: 'energy', secondarySphere: 'mind' });
    expect(dealt.nudges.map((n) => cardJob(n))).not.toContain('odds');
    expect(dealt.report.candidates.some((c) => c.eliminated === 'job_taken')).toBe(true);
  });
});
