/* 规则引擎模拟的 AI 能力：所有输出只基于输入文本与系统内模拟数据，不接入真实大模型。 */
import type { Contract, ContractRisk, DB, KnowledgeDocument, PurchaseRequest, RFQ, RoleId, Supplier } from "./types";
import { quoteCost, fmtMoney, prTotal } from "./calc";
import { ROLES } from "./roles";

export interface ParsedField { key: string; label: string; value: string; confidence: number }
const CITIES = ["成都", "重庆", "西安", "德阳", "绵阳", "贵阳", "昆明"];
const MATERIALS: { kw: RegExp; name: string; category: string; unit: string; questions: string[] }[] = [
  { kw: /混凝土|砼/, name: "商品混凝土", category: "混凝土", unit: "m³", questions: ["是否需要泵送？", "是否有坍落度要求（泵送宜 180±20mm）？", "是否有抗渗等级或特殊运输要求？", "是否需要提供配合比及 28 天强度检测报告？"] },
  { kw: /钢筋|螺纹钢/, name: "螺纹钢筋", category: "钢材", unit: "t", questions: ["钢筋直径规格及各规格比例？", "是否指定钢厂或品牌？", "是否需要分批交付？"] },
  { kw: /水泥/, name: "普通硅酸盐水泥", category: "水泥", unit: "t", questions: ["袋装还是散装？", "是否有早强要求？"] },
  { kw: /砂|骨料|碎石/, name: "机制砂", category: "砂石骨料", unit: "t", questions: ["细度模数要求？", "含泥量上限？"] },
  { kw: /防水|卷材/, name: "SBS 改性沥青防水卷材", category: "防水材料", unit: "m²", questions: ["卷材厚度与胎基类型？", "是否需要施工配套服务？"] },
];
const CN_NUM: Record<string, number> = { 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10, 十五: 15, 二十: 20, 三十: 30 };

export function parseRequirement(text: string) {
  const fields: ParsedField[] = [];
  const mat = MATERIALS.find((m) => m.kw.test(text));
  if (mat) fields.push({ key: "name", label: "采购物资", value: mat.name, confidence: 0.96 });
  const grade = text.match(/C\d{2}|HRB\d{3}E?|P\.?O\s?\d{2}\.?\d?/i)?.[0];
  if (grade) fields.push({ key: "spec", label: mat?.category === "混凝土" ? "强度等级" : "规格型号", value: grade.toUpperCase(), confidence: 0.95 });
  const qtyM = text.match(/(\d+(?:\.\d+)?)\s*(立方米|立方|方|m³|m3|吨|t|平方米|㎡|m²|台)/i);
  if (qtyM?.[1]) {
    const u = qtyM[2] ?? "";
    const unit = /立方|方|m³|m3/i.test(u) ? "m³" : /吨|t/i.test(u) ? "t" : /平方|㎡|m²/.test(u) ? "m²" : "台";
    fields.push({ key: "qty", label: "数量", value: qtyM[1], confidence: 0.93 });
    fields.push({ key: "unit", label: "单位", value: unit, confidence: 0.9 });
  } else if (mat) fields.push({ key: "unit", label: "单位", value: mat.unit, confidence: 0.6 });
  const city = CITIES.find((c) => text.includes(c));
  if (city) fields.push({ key: "location", label: "交付区域", value: city, confidence: 0.92 });
  const dm = text.match(/(\d+|[一二两三四五六七八九十]+)\s*(天|日)/);
  if (dm?.[1]) {
    const n = /\d/.test(dm[1]) ? Number(dm[1]) : CN_NUM[dm[1]] ?? 0;
    if (n) fields.push({ key: "days", label: "交付周期", value: `${n} 天`, confidence: 0.88 });
  }
  const missing: string[] = [];
  if (!mat) missing.push("未识别到采购物资名称，请补充。");
  if (!qtyM) missing.push("未识别到采购数量，请补充数量与单位。");
  if (!city) missing.push("未识别到交付地点，请补充。");
  if (!dm) missing.push("未识别到交付周期，请补充。");
  return { fields, questions: [...missing, ...(mat?.questions ?? [])], category: mat?.category ?? "" };
}

export interface MatchResult { supplier: Supplier; score: number; dims: { name: string; score: number; note: string }[]; reasons: string[]; verify: string[]; risks: string[] }
export function matchSuppliers(pr: PurchaseRequest, db: DB): MatchResult[] {
  const project = db.projects.find((p) => p.id === pr.projectId);
  const city = project?.city ?? "";
  return db.suppliers
    .map((s) => {
      const cat = s.categories.includes(pr.category);
      const qual = s.qualStatus === "有效" ? 100 : s.qualStatus === "即将到期" ? 60 : 10;
      const geo = s.city === city ? 100 : s.region === "西南" && ["成都", "重庆", "德阳"].includes(city) ? 65 : 30;
      const perf = s.perf === "良好" ? 90 : s.perf === "一般" ? 60 : 20;
      const hist = Math.min(100, s.coopCount * 6);
      const rate = Math.round((s.rating / 5) * 100);
      const dims = [
        { name: "经营范围/品类匹配", score: cat ? 100 : 0, note: cat ? `经营品类包含「${pr.category}」` : "经营品类不包含该物资" },
        { name: "资质符合情况", score: qual, note: `资质状态：${s.qualStatus}` },
        { name: "地理位置", score: geo, note: `${s.city} → 项目所在地 ${city}` },
        { name: "交付能力", score: cat ? 80 : 0, note: s.capacity },
        { name: "历史履约", score: perf, note: `履约评价：${s.perf}` },
        { name: "历史合作", score: Math.round((hist + rate) / 2), note: `合作 ${s.coopCount} 次，综合评价 ${s.rating}` },
      ];
      const score = cat ? Math.round(dims.reduce((a, d) => a + d.score, 0) / dims.length) : 0;
      const reasons = dims.filter((d) => d.score >= 80).map((d) => d.note);
      const verify = ["现场核实产能与本项目交付高峰匹配", ...(s.qualStatus !== "有效" ? ["核实资质更新进度"] : []), ...(geo < 100 ? ["核实运距对交付时效与质量的影响"] : [])];
      return { supplier: s, score, dims, reasons, verify, risks: s.risks };
    })
    .filter((m) => m.score > 0)
    .sort((a, b) => b.score - a.score);
}

export function historyPrices(db: DB, name: string, spec: string) {
  return db.suppliers.flatMap((s) => s.history.filter((h) => h.material === name && (!spec || h.spec === spec)).map((h) => ({ ...h, supplier: s.name })));
}

export function analyzeQuotes(rfq: RFQ, pr: PurchaseRequest, db: DB) {
  const item = pr.items[0];
  const rows = rfq.quotations.map((q) => ({ q, c: quoteCost(q), s: db.suppliers.find((x) => x.id === q.supplierId) }));
  if (!rows.length || !item) return null;
  const byTotal = [...rows].sort((a, b) => a.c.total - b.c.total);
  const byExTax = [...rows].sort((a, b) => a.c.goodsExTax + a.c.extra - (b.c.goodsExTax + b.c.extra));
  const reqDays = Number((pr.items[0]?.delivery.match(/\d+/) ?? [""])[0]) || Number(pr.desc.match(/(\d+)\s*天/)?.[1] ?? 0);
  const hist = historyPrices(db, item.name, item.spec);
  const avgHist = hist.length ? hist.reduce((a, h) => a + h.unitPrice, 0) / hist.length : 0;
  const lo = byTotal[0];
  const hi = byTotal[byTotal.length - 1];
  const sections: { title: string; findings: string[]; basis: string }[] = [
    { title: "价格差异分析", basis: "依据：本询价单各供应商报价（统一含税、含运输装卸口径）",
      findings: [
        `含税综合成本最低：${lo?.s?.name}（${fmtMoney(lo?.c.total ?? 0)}），最高：${hi?.s?.name}（${fmtMoney(hi?.c.total ?? 0)}），差额 ${fmtMoney((hi?.c.total ?? 0) - (lo?.c.total ?? 0))}。`,
        `按不含税口径（可抵扣进项后）最低：${byExTax[0]?.s?.name}。税率不同（${rows.map((r) => `${r.s?.name.slice(0, 4)} ${Math.round(r.q.taxRate * 100)}%`).join("、")}）会改变排序。`,
        "最低报价不等于最佳供应商，需结合规格偏差、交付与付款条件综合判断。",
      ] },
    { title: "规格一致性分析", basis: "依据：报价单技术偏差说明 vs 采购需求规格",
      findings: rows.map((r) => `${r.s?.name}：${/无/.test(r.q.deviation) ? "无技术偏差" : r.q.deviation}`) },
    { title: "交付能力分析", basis: `依据：报价交付周期 vs 需求要求${reqDays ? `（${reqDays} 天）` : ""}`,
      findings: rows.map((r) => `${r.s?.name}：${r.q.days} 天${reqDays && r.q.days > reqDays ? "，⚠ 超出需求交付周期" : "，满足要求"}`) },
    { title: "付款条件分析", basis: "依据：报价付款条件；《合同管理制度》第三章第十一条（预付不超过 30%）",
      findings: rows.map((r) => `${r.s?.name}：${r.q.payment}${/预付/.test(r.q.payment) ? "，涉及预付款，需提供等额银行保函" : "，账期对资金占用有利"}`) },
    { title: "历史价格参考", basis: hist.length ? `依据：系统内 ${hist.length} 条同规格历史成交记录（模拟数据）` : "依据：系统内历史成交记录",
      findings: hist.length ? [...hist.map((h) => `${h.date} ${h.supplier} ${h.spec} 成交单价 ${fmtMoney(h.unitPrice)}`), `历史均价 ${fmtMoney(Math.round(avgHist * 100) / 100)}`] : ["暂无可用历史价格数据"] },
    { title: "潜在异常报价提示", basis: "规则：单价偏离历史均价 ±8% 或偏离本轮均价 ±10% 提示",
      findings: (() => {
        const avg = rows.reduce((a, r) => a + r.q.unitPrice, 0) / rows.length;
        const out = rows.filter((r) => Math.abs(r.q.unitPrice - avg) / avg > 0.1 || (avgHist && Math.abs(r.q.unitPrice - avgHist) / avgHist > 0.08));
        return out.length ? out.map((r) => `${r.s?.name} 单价 ${fmtMoney(r.q.unitPrice)} 偏离较大，建议核实`) : ["未发现明显异常报价"];
      })() },
  ];
  const ok = rows.filter((r) => /无/.test(r.q.deviation) && (!reqDays || r.q.days <= reqDays)).sort((a, b) => a.c.total - b.c.total);
  const suggestion = ok[0] ? `在满足规格与交付要求的供应商中，${ok[0].s?.name} 综合成本最低（${fmtMoney(ok[0].c.total)}），可作为候选；最终由采购人员确认。` : "暂无完全满足要求的报价，建议与供应商澄清偏差。";
  return { sections, suggestion, suggestedId: ok[0]?.q.supplierId };
}

export function parseQuoteFile(fileName: string, supplierId: string, db: DB, qty: number) {
  const preset: Record<string, { unitPrice: number; taxRate: number; freight: number; handling: number; payment: string; days: number }> = {
    s1: { unitPrice: 485, taxRate: 0.09, freight: 18000, handling: 4000, payment: "月结 60 天", days: 7 },
    s2: { unitPrice: 468, taxRate: 0.09, freight: 36000, handling: 6000, payment: "预付 30%，到货付清", days: 10 },
    s3: { unitPrice: 472, taxRate: 0.03, freight: 20000, handling: 5000, payment: "月结 90 天", days: 7 },
  };
  const s = db.suppliers.find((x) => x.id === supplierId);
  const p = preset[supplierId] ?? { unitPrice: 0, taxRate: 0.13, freight: 0, handling: 0, payment: "", days: 0 };
  return {
    fileName,
    fields: [
      { key: "supplier", label: "供应商名称", value: s?.name ?? "", confidence: 0.98 },
      { key: "spec", label: "产品规格", value: "按询价单规格", confidence: 0.82 },
      { key: "unitPrice", label: "报价单价（含税）", value: String(p.unitPrice), confidence: p.unitPrice ? 0.95 : 0.3 },
      { key: "taxRate", label: "税率", value: String(p.taxRate), confidence: supplierId === "s3" ? 0.68 : 0.9 },
      { key: "freight", label: "运输费用", value: String(p.freight), confidence: 0.86 },
      { key: "handling", label: "装卸费用", value: String(p.handling), confidence: 0.72 },
      { key: "days", label: "交付周期（天）", value: String(p.days), confidence: 0.91 },
      { key: "payment", label: "付款条件", value: p.payment, confidence: 0.77 },
      { key: "qty", label: "数量", value: String(qty), confidence: 0.97 },
    ],
  };
}

export function reviewContract(c: Contract, db: DB): ContractRisk[] {
  const risks: ContractRisk[] = [];
  const s = db.suppliers.find((x) => x.id === c.supplierId);
  const pr = db.requests.find((x) => x.id === c.prId);
  const rfq = db.rfqs.find((x) => x.id === c.rfqId);
  const cl = (id: string) => c.clauses.find((x) => x.id === id);
  let n = 0;
  const add = (clauseId: string, type: string, level: ContractRisk["level"], reason: string, suggestion: string) =>
    risks.push({ id: `cr${++n}`, type, level, clauseId, quote: cl(clauseId)?.text ?? "", reason, suggestion, status: "待确认" });
  const t1 = cl("t1")?.text ?? "";
  if (s && !t1.includes(s.name)) add("t1", "合同主体信息不一致", "高", `乙方名称与供应商档案登记名称「${s.name}」不一致。`, `将乙方名称修改为「${s.name}」，并核对统一社会信用代码。`);
  const rec = rfq?.quotations.find((q) => q.supplierId === rfq.recommendation?.supplierId);
  const recTotal = rec ? quoteCost(rec).total : 0;
  const budget = pr ? prTotal(pr.items) : 0;
  const amt = Number((cl("t3")?.text.match(/([\d,]+(?:\.\d+)?)\s*元/)?.[1] ?? "0").replace(/,/g, ""));
  if (recTotal && Math.abs(amt - recTotal) > 1) add("t3", "合同金额与审批金额不一致", "高", `合同金额 ${fmtMoney(amt)} 与已确认采购建议金额 ${fmtMoney(recTotal)} 不一致。`, "以询价结果确认金额为准修改合同金额。");
  else if (budget && amt > budget) add("t3", "合同金额超出需求预算", "中", `合同金额 ${fmtMoney(amt)} 超出采购需求预算 ${fmtMoney(budget)}。`, "补充预算调整审批或说明超支原因。");
  const pay = cl("t4")?.text ?? "";
  const pre = Number(pay.match(/预付\s*(\d+)%/)?.[1] ?? 0);
  if (pre > 30) add("t4", "付款条件不合理", "高", `预付比例 ${pre}% 超过制度上限 30%。`, "将预付比例降至 30% 以内，并要求提供等额银行保函。");
  else if (pre > 0 && !/保函/.test(pay)) add("t4", "付款条件不合理", "中", "存在预付款但未约定银行保函。", "补充等额预付款银行保函条款。");
  if (/合理期限|原则上|尽快/.test(cl("t5")?.text ?? "")) add("t5", "交付期限不明确", "中", "使用「合理期限」「原则上」等模糊表述，无法据此追究延期责任。", "明确约定交付起止日期、分批计划及每日供应量。");
  if (/惯例|视为验收合格/.test(cl("t6")?.text ?? "")) add("t6", "验收标准不明确", "高", "验收依据为「行业惯例」，且收货即视为合格，排除了 28 天强度验收。", "约定依据 GB/T 50107 及技术协议验收，以 28 天标养试块强度报告为最终验收依据。");
  if (!/\d/.test(cl("t7")?.text ?? "")) add("t7", "违约责任不清晰", "中", "未约定违约金比例、计算方式及上限。", "约定逾期交付按日 0.05% 计违约金，质量不合格承担退换及损失赔偿。");
  if (!/\d{4}/.test(cl("t8")?.text ?? "")) add("t8", "合同有效期存在问题", "低", "仅约定生效时间，未约定合同终止日期。", "补充合同有效期至交付完成及质保期满之日。");
  if (!/技术协议|质量保证/.test(cl("t9")?.text ?? "")) add("t9", "缺少必要附件", "中", "附件仅有报价单，缺少技术协议、质量保证书和供货计划。", "补充技术协议、质量保证承诺书及供货计划作为合同附件。");
  return risks;
}

const ROLE_SCOPES: Record<RoleId, KnowledgeDocument["scope"][]> = {
  group_admin: ["全集团", "采购条线", "法务条线"], purchase_manager: ["全集团", "采购条线", "法务条线"], purchase_staff: ["全集团", "采购条线"],
  supplier_admin: ["全集团", "采购条线"], legal: ["全集团", "法务条线"], project_lead: ["全集团", "采购条线"], viewer: ["全集团"],
};
export function searchKnowledge(q: string, db: DB, role: RoleId | undefined) {
  const scopes = role ? ROLE_SCOPES[role] : ["全集团"];
  const terms: string[] = [];
  for (const m of q.match(/C\d{2}|[\u4e00-\u9fa5]{2}/g) ?? []) if (!terms.includes(m)) terms.push(m);
  for (const m of q.match(/[\u4e00-\u9fa5]{2,4}/g) ?? []) if (!terms.includes(m)) terms.push(m);
  const stop = new Set(["需要", "哪些", "重点", "什么", "时候", "要求", "查询", "相关", "规定", "企业", "如何"]);
  const hits: { doc: KnowledgeDocument; no: string; title: string; content: string; score: number }[] = [];
  let hidden = 0;
  for (const doc of db.docs.filter((d) => d.status === "已索引")) {
    for (const s of doc.sections) {
      const text = doc.title + s.title + s.content;
      const score = terms.filter((t) => !stop.has(t) && text.includes(t)).length;
      if (score >= 2) {
        if (scopes.includes(doc.scope)) hits.push({ doc, no: s.no, title: s.title, content: s.content, score });
        else hidden++;
      }
    }
  }
  return { hits: hits.sort((a, b) => b.score - a.score).slice(0, 4), hidden };
}

export function assistantAnswer(q: string, db: DB, role: RoleId | undefined): { text: string; sources: string[] } {
  if (/等待审批|待审批|审批中/.test(q)) {
    const list = db.requests.filter((r) => r.status === "审批中");
    return list.length ? { text: `当前有 ${list.length} 条采购需求处于审批中：\n` + list.map((r) => `· ${r.code} ${r.title}（预算 ${fmtMoney(prTotal(r.items))}）`).join("\n"), sources: ["采购需求管理"] } : { text: "当前没有处于审批中的采购需求。", sources: ["采购需求管理"] };
  }
  if (/报价差异|比价|报价/.test(q)) {
    const rfq = db.rfqs.find((r) => r.quotations.length >= 2);
    const pr = db.requests.find((p) => p.id === rfq?.prId);
    if (!rfq || !pr) return { text: "当前没有包含两家以上报价的询价单，暂无法进行报价差异分析。", sources: ["智能询价比价"] };
    const a = analyzeQuotes(rfq, pr, db);
    return { text: `询价单 ${rfq.code}（${pr.title}）：\n` + (a?.sections[0]?.findings.join("\n") ?? "") + "\n" + (a?.suggestion ?? ""), sources: [`询价单 ${rfq.code}`] };
  }
  if (/资质风险|资质/.test(q)) {
    const list = db.suppliers.filter((s) => s.qualStatus !== "有效");
    return { text: list.length ? list.map((s) => `· ${s.name}：${s.risks.join("；") || s.qualStatus}`).join("\n") : "当前没有存在资质风险的供应商。", sources: ["供应商管理"] };
  }
  const k = searchKnowledge(q, db, role);
  if (k.hits.length) return { text: k.hits.map((h) => `· ${h.content}`).join("\n"), sources: k.hits.map((h) => `《${h.doc.title}》${h.no}`) };
  return { text: "当前模拟数据与知识库中未找到相关依据，建议联系业务部门确认。", sources: [] };
}

export const roleName = (r: RoleId) => ROLES.find((x) => x.id === r)?.label ?? r;
