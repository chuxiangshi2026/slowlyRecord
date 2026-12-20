import {describe, expect, it} from 'vitest';
import {DEFAULT_INTERVALS} from '@/constants';
import {
  canLevelUp,
  clampLevel,
  computeLevelDown,
  computeLevelUp,
  isDue,
  isWordMastered,
  MASTERED_LEVEL,
  MAX_LEVEL,
  normalizeLearnDate,
} from './srs';

describe('srs', () => {
  describe('normalizeLearnDate', () => {
    it('number 原样返回', () => {
      expect(normalizeLearnDate(123456789)).toBe(123456789);
    });

    it('NaN 返回当前时间附近', () => {
      const result = normalizeLearnDate(NaN);
      expect(result).toBeGreaterThanOrEqual(Date.now() - 1000);
      expect(result).toBeLessThanOrEqual(Date.now() + 1000);
    });

    it('字符串按 ISO 解析', () => {
      const ts = Date.UTC(2024, 0, 1, 12, 0, 0);
      expect(normalizeLearnDate('2024-01-01T12:00:00.000Z')).toBe(ts);
    });

    it('非法字符串返回当前时间附近', () => {
      const result = normalizeLearnDate('not-a-date');
      expect(result).toBeGreaterThanOrEqual(Date.now() - 1000);
      expect(result).toBeLessThanOrEqual(Date.now() + 1000);
    });

    it('Date 对象转时间戳', () => {
      const d = new Date('2024-06-15T00:00:00.000Z');
      expect(normalizeLearnDate(d)).toBe(d.getTime());
    });

    it('无效 Date 返回当前时间附近', () => {
      const result = normalizeLearnDate(new Date('invalid'));
      expect(result).toBeGreaterThanOrEqual(Date.now() - 1000);
      expect(result).toBeLessThanOrEqual(Date.now() + 1000);
    });

    it('undefined / null 返回当前时间附近', () => {
      const r1 = normalizeLearnDate(undefined);
      const r2 = normalizeLearnDate(null);
      expect(r1).toBeGreaterThanOrEqual(Date.now() - 1000);
      expect(r2).toBeGreaterThanOrEqual(Date.now() - 1000);
    });
  });

  describe('isWordMastered', () => {
    it('11 级且未标记 remember 不算记完', () => {
      expect(isWordMastered({ level: 11, remember: false })).toBe(false);
    });

    it('12 级即使 remember 未同步也算记完', () => {
      expect(isWordMastered({ level: 12, remember: false })).toBe(true);
    });

    it('低等级显式 remember=true 也算记完', () => {
      expect(isWordMastered({ level: 3, remember: true })).toBe(true);
    });

    it('超出上限的旧等级按记完处理', () => {
      expect(isWordMastered({ level: 15, remember: false })).toBe(true);
    });
  });

  describe('clampLevel', () => {
    it('低于 0 返回 0', () => {
      expect(clampLevel(-5)).toBe(0);
    });

    it('高于 max 返回 max', () => {
      expect(clampLevel(100, MAX_LEVEL)).toBe(MAX_LEVEL);
    });

    it('范围内原样返回', () => {
      expect(clampLevel(7, MAX_LEVEL)).toBe(7);
    });
  });

  describe('isDue', () => {
    it('learnDate 为假值时视为到期', () => {
      expect(isDue(0, 1, Date.now())).toBe(true);
      expect(isDue(undefined, 1, Date.now())).toBe(true);
      expect(isDue(null, 1, Date.now())).toBe(true);
    });

    it('未到期返回 false', () => {
      const now = Date.now();
      expect(isDue(now, 1, now)).toBe(false);
    });

    it('正好到间隔返回 true', () => {
      const now = Date.now();
      const intervalMs = DEFAULT_INTERVALS[1] * 60 * 1000;
      expect(isDue(now - intervalMs, 1, now)).toBe(true);
    });

    it('超出业务上限的旧等级使用 MAX_LEVEL 间隔而非数组末尾', () => {
      const now = Date.now();
      const elapsedMs = (DEFAULT_INTERVALS[MAX_LEVEL] + 1) * 60 * 1000;
      expect(elapsedMs).toBeLessThan(DEFAULT_INTERVALS[MAX_LEVEL + 1] * 60 * 1000);
      expect(isDue(now - elapsedMs, 99, now)).toBe(true);
    });
  });

  describe('canLevelUp', () => {
    it('learnDate 为假值时允许升级', () => {
      expect(canLevelUp(0, 1, Date.now())).toBe(true);
      expect(canLevelUp(undefined, 1, Date.now())).toBe(true);
    });

    it('窗口内返回 true', () => {
      const now = Date.now();
      const startMs = DEFAULT_INTERVALS[1] * 60 * 1000 + 1;
      expect(canLevelUp(now - startMs, 1, now)).toBe(true);
    });

    it('太早返回 false', () => {
      const now = Date.now();
      expect(canLevelUp(now, 1, now)).toBe(false);
    });

    it('超过原窗口仍返回 true（到期即可升级）', () => {
      const now = Date.now();
      const endMs = DEFAULT_INTERVALS[4] * 60 * 1000 + 1;
      expect(canLevelUp(now - endMs, 1, now)).toBe(true);
    });

    it('level 11 使用对应等级的间隔', () => {
      const now = Date.now();
      const startMs = DEFAULT_INTERVALS[11] * 60 * 1000 + 1;
      expect(canLevelUp(now - startMs, 11, now)).toBe(true);
    });

    it('超出业务上限的旧等级同样按 MAX_LEVEL 判断升级时间', () => {
      const now = Date.now();
      const elapsedMs = (DEFAULT_INTERVALS[MAX_LEVEL] + 1) * 60 * 1000;
      expect(canLevelUp(now - elapsedMs, 99, now)).toBe(true);
    });
  });

  describe('computeLevelUp', () => {
    it('默认 +1', () => {
      expect(computeLevelUp(1, undefined)).toBe(2);
      expect(computeLevelUp(1, '正常')).toBe(2);
    });

    it('较强 +2', () => {
      expect(computeLevelUp(1, '较强')).toBe(3);
    });

    it('极强 +3', () => {
      expect(computeLevelUp(1, '极强')).toBe(4);
    });

    it('封顶 MAX_LEVEL', () => {
      expect(computeLevelUp(11, '极强')).toBe(MAX_LEVEL);
      expect(computeLevelUp(MAX_LEVEL, '正常')).toBe(MAX_LEVEL);
    });
  });

  describe('computeLevelDown', () => {
    it('满级答错降 4 级（12 → 8）', () => {
      expect(computeLevelDown(MASTERED_LEVEL)).toBe(8);
    });

    it('降级幅度封顶 -4', () => {
      expect(computeLevelDown(9)).toBe(5);
      expect(computeLevelDown(6)).toBe(2);
    });

    it('下限 1', () => {
      expect(computeLevelDown(3)).toBe(1);
      expect(computeLevelDown(1)).toBe(1);
      expect(computeLevelDown(0)).toBe(1);
    });
  });
});
