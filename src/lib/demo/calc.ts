import type { SupplierQuotation } from "./types";

const r2 = (n: number) => Math.round(n * 100) / 100;

/** 同口径成本：报价单价为含税单价，运输与装卸费用为含税总额。 */
export function quoteCost(q: Pick<SupplierQuotation, "unitPrice" | "qty" | "taxRate" | "freight" | "handling">) {
  const goods = r2(q.unitPrice * q.qty);
  const exTaxUnit = r2(q.unitPrice / (1 + q.taxRate));
  const goodsExTax = r2(goods / (1 + q.taxRate));
  const extra = r2(q.freight + q.handling);
  const total = r2(goods + extra);
  const compositeUnit = q.qty > 0 ? r2(total / q.qty) : 0;
  return { taxIncUnit: q.unitPrice, exTaxUnit, goods, goodsExTax, extra, total, compositeUnit };
}

export function prTotal(items: { qty: number; price: number }[]) {
  return r2(items.reduce((s, i) => s + i.qty * i.price, 0));
}

export function fmtMoney(n: number) {
  return "¥" + n.toLocaleString("zh-CN", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}
export function fmtWan(n: number) {
  return (n / 10000).toLocaleString("zh-CN", { maximumFractionDigits: 1 }) + " 万元";
}
