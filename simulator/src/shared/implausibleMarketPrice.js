import { itemVendorPriceByHrid } from './gameDataIndex.js';

// 天价卖单过滤：便宜物品的卖单被买光后，有人挂天价（2026-12-30 蓝莓蛋糕 900B、收购价 712）
// 就会成为唯一卖价，取中价或卖价的估值会跟着暴增。门槛取自当日全市场：正常 +0 物品的卖价
// 最多约为收购价的 180 倍、商店价的 7000 倍，留足余量以免误伤冷门物品。
// 与仓库根目录 mwiTools.js、profit.js 的同名规则保持一致。
export const MAX_ASK_TO_BID_RATIO = 1000;
export const MAX_PRICE_TO_VENDOR_PRICE_RATIO = 50000;

// 有收购价、商店价时必须两者都离谱才算；两者都没有则无从比较，保留原价。
export function isImplausibleAskPrice(ask, bid, vendorPrice) {
  const hasBid = bid > 0;
  const hasVendorPrice = vendorPrice > 0;
  if (!(ask > 0) || (!hasBid && !hasVendorPrice)) {
    return false;
  }
  return (
    (!hasBid || ask > bid * MAX_ASK_TO_BID_RATIO) &&
    (!hasVendorPrice || ask > vendorPrice * MAX_PRICE_TO_VENDOR_PRICE_RATIO)
  );
}

// 导入载荷里的估值已经是合成中价，看不到买卖两侧，只能与商店价比较。
export function isImplausibleItemValue(itemHrid, value) {
  return isImplausibleAskPrice(value, 0, itemVendorPriceByHrid[itemHrid]);
}

// 天价卖单改为 -1（无卖单哨兵），下游本来就会退回收购价。只看 +0：强化装备的收购价
// 常常很低，倍数没有可比性。不修改传入的行情。
export function removeImplausibleAskPrices(marketData) {
  const cleaned = { ...marketData };
  for (const [itemHrid, levels] of Object.entries(cleaned)) {
    const basePrice = levels?.['0'];
    if (basePrice && isImplausibleAskPrice(basePrice.a, basePrice.b, itemVendorPriceByHrid[itemHrid])) {
      cleaned[itemHrid] = { ...levels, 0: { ...basePrice, a: -1 } };
    }
  }
  return cleaned;
}
