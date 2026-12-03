import { describe, expect, it } from "vitest";
import { quoteCost, prTotal } from "@/lib/demo/calc";

describe("同口径比价计算", () => {
  it("综合采购成本 = 含税单价 × 数量 + 运输 + 装卸", () => {
    const c = quoteCost({ unitPrice: 485, qty: 2000, taxRate: 0.09, freight: 18000, handling: 4000 });
    expect(c.goods).toBe(970000);
    expect(c.total).toBe(992000);
    expect(c.compositeUnit).toBe(496);
  });
  it("不含税单价按税率换算", () => {
    const c = quoteCost({ unitPrice: 472, qty: 2000, taxRate: 0.03, freight: 20000, handling: 5000 });
    expect(c.exTaxUnit).toBe(458.25);
    expect(c.total).toBe(969000);
  });
  it("采购需求预算 = Σ 数量 × 预计单价", () => {
    expect(prTotal([{ qty: 2000, price: 480 }, { qty: 10, price: 50.5 }])).toBe(960505);
  });
});
