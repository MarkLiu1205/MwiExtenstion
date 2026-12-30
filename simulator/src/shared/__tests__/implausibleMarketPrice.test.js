import { describe, expect, it } from 'vitest';
import {
  isImplausibleAskPrice,
  isImplausibleItemValue,
  removeImplausibleAskPrices,
} from '../implausibleMarketPrice.js';

const CAKE = '/items/blueberry_cake';
const CHARM = '/items/grandmaster_melee_charm';

describe('isImplausibleAskPrice', () => {
  it.each([
    ['便宜物品挂 900B', 900e9, 712, 10, true],
    ['没有收购价时与商店价比较', 900e9, -1, 10, true],
    ['普通买卖价差', 2500, 712, 10, false],
    ['冷门贵重物品：卖价为收购价的 100 倍', 2e9, 20e6, 10e6, false],
    ['贵重物品被乱出 1 元收购', 574e6, 1, 10e6, false],
    ['贵重物品没有人收购', 574e6, -1, 10e6, false],
    ['商店价很低但确实很贵的物品', 10.6e6, 10.5e6, 1500, false],
    ['收购价与商店价都没有', 900e9, -1, undefined, false],
    ['没有卖单', -1, 712, 10, false],
  ])('%s', (_name, ask, bid, vendorPrice, expected) => {
    expect(isImplausibleAskPrice(ask, bid, vendorPrice)).toBe(expected);
  });
});

describe('isImplausibleItemValue', () => {
  it('与商店价比较', () => {
    expect(isImplausibleItemValue(CAKE, 450e9)).toBe(true);
    expect(isImplausibleItemValue(CAKE, 1000)).toBe(false);
    expect(isImplausibleItemValue('/items/unknown', 450e9)).toBe(false);
  });
});

describe('removeImplausibleAskPrices', () => {
  it('只把 +0 的天价卖单改为 -1，其他物品、等级与传入的行情都不变', () => {
    const marketData = {
      [CAKE]: { 0: { a: 900e9, b: 712, p: 1000, v: 5 } },
      [CHARM]: { 0: { a: 574e6, b: 1 }, 12: { a: 900e9, b: 1 } },
    };
    const original = structuredClone(marketData);

    expect(removeImplausibleAskPrices(marketData)).toEqual({
      ...original,
      [CAKE]: { 0: { a: -1, b: 712, p: 1000, v: 5 } },
    });
    expect(marketData).toEqual(original);
  });

  it('行情缺失时返回空对象', () => {
    expect(removeImplausibleAskPrices(undefined)).toEqual({});
  });
});
