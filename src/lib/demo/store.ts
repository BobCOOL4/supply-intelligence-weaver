import { useSyncExternalStore } from "react";
import type { Approval, ApprovalNode, ApprovalType, Contract, DB, KnowledgeDocument, PurchaseRequest, RFQ, RoleId, Supplier, SupplierQuotation, User } from "./types";
import { createSeed } from "./seed";
import { roleLabel } from "./roles";
import { quoteCost } from "./calc";
import { reviewContract } from "./ai";

const KEY = "ai-supply-accounting-v2";
const serverState = createSeed();
let state: DB = serverState;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DB;
      if (parsed.version === serverState.version) state = parsed;
    }
  } catch {
    state = createSeed();
  }
}
function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
export function useDB(): DB {
  return useSyncExternalStore(subscribe, () => (load(), state), () => serverState);
}
export function getDB() {
  load();
  return state;
}
function update(fn: (d: DB) => void) {
  load();
  const next = structuredClone(state);
  fn(next);
  state = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* 存储空间不足时仅保留内存数据 */
  }
  listeners.forEach((l) => l());
}

export const now = () => {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
};
const nid = (d: DB, prefix: string) => `${prefix}${++d.seq}`;
const me = (d: DB) => d.users.find((u) => u.id === d.sessionUserId);
export const currentUser = (d: DB) => me(d);

function audit(d: DB, module: string, action: string, result: "成功" | "失败" = "成功") {
  const u = me(d);
  d.audit.unshift({ id: nid(d, "l"), at: now(), user: u?.name ?? "系统", role: u ? roleLabel(u.role) : "系统", module, action, result });
}
function newApproval(d: DB, type: ApprovalType, bizId: string, title: string, nodes: ApprovalNode[]): Approval {
  const u = me(d);
  const a: Approval = { id: nid(d, "a"), code: `SP-${new Date().getFullYear()}-${d.seq}`, type, bizId, title, applicant: u?.name ?? "系统", applicantId: u?.id ?? "", createdAt: now(), nodes, current: 0, status: "审批中", cc: ["group_admin"] };
  // 跳过已自动完成的系统节点
  while (a.nodes[a.current]?.status === "已通过") a.current++;
  d.approvals.unshift(a);
  return a;
}

export const actions = {
  login(role: RoleId) {
    update((d) => {
      const u = d.users.find((x) => x.role === role && x.status === "启用");
      d.sessionUserId = u?.id ?? null;
      audit(d, "系统", `用户登录（${roleLabel(role)}）`);
    });
  },
  switchRole(role: RoleId) {
    update((d) => {
      const u = d.users.find((x) => x.role === role && x.status === "启用");
      if (u) d.sessionUserId = u.id;
      audit(d, "系统", `切换角色为 ${roleLabel(role)}`);
    });
  },
  logout() {
    update((d) => {
      audit(d, "系统", "退出登录");
      d.sessionUserId = null;
    });
  },
  reset() {
    const keep = state.sessionUserId;
    update((d) => {
      Object.assign(d, createSeed());
      d.sessionUserId = keep;
      audit(d, "系统", "重置数据");
    });
  },

  savePR(input: Omit<PurchaseRequest, "id" | "code" | "status" | "createdAt" | "logs" | "attachments" | "aiRecord"> & { id?: string | undefined; aiRecord?: string | undefined }, submit: boolean): string {
    let id = input.id ?? "";
    update((d) => {
      const u = me(d);
      const { aiRecord, ...rest } = input;
      const existing = d.requests.find((r) => r.id === input.id);
      if (existing) {
        Object.assign(existing, rest);
        if (aiRecord !== undefined) existing.aiRecord = aiRecord;
        existing.logs.push({ at: now(), user: u?.name ?? "", action: "修改采购需求" });
        audit(d, "采购需求", `修改采购需求 ${existing.code}`);
      } else {
        id = nid(d, "pr");
        const pr: PurchaseRequest = { ...rest, id, code: `XQ-${new Date().getFullYear()}-${1100 + d.seq}`, status: "草稿", createdAt: now(), attachments: [], logs: [{ at: now(), user: u?.name ?? "", action: "创建采购需求" }] };
        if (aiRecord !== undefined) pr.aiRecord = aiRecord;
        if (aiRecord) pr.logs.push({ at: now(), user: "AI 需求标准化助手", action: "结构化解析，经人工确认后填入" });
        d.requests.unshift(pr);
        audit(d, "采购需求", `新增采购需求 ${pr.code}`);
      }
    });
    if (submit) actions.submitPR(id);
    return id;
  },
  submitPR(id: string) {
    update((d) => {
      const pr = d.requests.find((r) => r.id === id);
      if (!pr) return;
      pr.status = "审批中";
      pr.logs.push({ at: now(), user: me(d)?.name ?? "", action: "提交审批" });
      newApproval(d, "采购需求审批", pr.id, pr.title, [
        { name: "项目负责人审核", role: "project_lead", status: "待处理" },
        { name: "采购经理审批", role: "purchase_manager", status: "待处理" },
      ]);
      audit(d, "采购需求", `提交审批 ${pr.code}`);
    });
  },
  withdrawPR(id: string) {
    update((d) => {
      const pr = d.requests.find((r) => r.id === id);
      if (!pr) return;
      pr.status = "草稿";
      pr.logs.push({ at: now(), user: me(d)?.name ?? "", action: "撤回审批" });
      d.approvals = d.approvals.filter((a) => !(a.bizId === id && a.status === "审批中"));
      audit(d, "采购需求", `撤回审批 ${pr.code}`);
    });
  },
  deletePR(id: string) {
    update((d) => {
      const pr = d.requests.find((r) => r.id === id);
      d.requests = d.requests.filter((r) => r.id !== id);
      audit(d, "采购需求", `删除采购需求 ${pr?.code ?? id}`);
    });
  },

  decide(approvalId: string, decision: "通过" | "驳回" | "补充材料", comment: string) {
    update((d) => {
      const a = d.approvals.find((x) => x.id === approvalId);
      const u = me(d);
      const node = a?.nodes[a.current];
      if (!a || !node || !u || a.status !== "审批中") return;
      if (node.role !== u.role) {
        audit(d, "流程审批", `越权审批尝试 ${a.code}`, "失败");
        return;
      }
      node.handler = u.name;
      node.comment = comment || (decision === "通过" ? "同意" : "");
      node.at = now();
      if (decision === "补充材料") {
        node.status = "补充材料";
        audit(d, "流程审批", `要求补充材料 ${a.code}`);
        return;
      }
      if (decision === "驳回") {
        node.status = "已驳回";
        a.status = "已驳回";
        onFinish(d, a, false);
      } else {
        node.status = "已通过";
        a.current++;
        if (a.current >= a.nodes.length) {
          a.status = "已通过";
          onFinish(d, a, true);
        }
      }
      audit(d, "流程审批", `${decision} ${a.code}（${a.type}·${node.name}）`);
    });
  },

  saveSupplier(s: Supplier, isNew: boolean) {
    update((d) => {
      if (isNew) {
        const ns = { ...s, id: nid(d, "s"), coopStatus: "待准入" as const };
        d.suppliers.unshift(ns);
        newApproval(d, "供应商准入审批", ns.id, `${ns.name}准入`, [
          { name: "供应商管理员初审", role: "supplier_admin", status: "待处理" },
          { name: "采购经理审批", role: "purchase_manager", status: "待处理" },
        ]);
        audit(d, "供应商", `新增供应商并发起准入 ${ns.name}`);
      } else {
        d.suppliers = d.suppliers.map((x) => (x.id === s.id ? s : x));
        audit(d, "供应商", `修改供应商资料 ${s.name}`);
      }
    });
  },

  createRFQ(prId: string, supplierIds: string[], deadline: string): string {
    let id = "";
    update((d) => {
      id = nid(d, "r");
      const rfq: RFQ = { id, code: `XJ-${new Date().getFullYear()}-${d.seq}`, prId, supplierIds, invited: false, deadline, status: "草稿", createdAt: now(), quotations: [], analyzed: false };
      d.rfqs.unshift(rfq);
      const pr = d.requests.find((r) => r.id === prId);
      if (pr) {
        pr.status = "询价中";
        pr.logs.push({ at: now(), user: me(d)?.name ?? "", action: `创建询价单 ${rfq.code}` });
      }
      audit(d, "询价比价", `创建询价 ${rfq.code}`);
    });
    return id;
  },
  sendInvites(rfqId: string) {
    update((d) => {
      const r = d.rfqs.find((x) => x.id === rfqId);
      if (!r) return;
      r.invited = true;
      r.status = "报价中";
      audit(d, "询价比价", `发送询价邀请 ${r.code}（${r.supplierIds.length} 家，模拟）`);
    });
  },
  addQuotation(rfqId: string, q: Omit<SupplierQuotation, "id" | "submittedAt">) {
    update((d) => {
      const r = d.rfqs.find((x) => x.id === rfqId);
      if (!r) return;
      r.quotations = r.quotations.filter((x) => x.supplierId !== q.supplierId);
      r.quotations.push({ ...q, id: nid(d, "q"), submittedAt: now() });
      if (r.status === "报价中" || r.status === "草稿") r.status = r.quotations.length >= r.supplierIds.length ? "比价中" : "报价中";
      const s = d.suppliers.find((x) => x.id === q.supplierId);
      audit(d, "询价比价", `录入报价 ${r.code} · ${s?.name ?? ""}（${q.source}）`);
    });
  },
  closeQuoting(rfqId: string) {
    update((d) => {
      const r = d.rfqs.find((x) => x.id === rfqId);
      if (r && r.quotations.length) r.status = "比价中";
      audit(d, "询价比价", `截止报价 ${r?.code ?? ""}`);
    });
  },
  markAnalyzed(rfqId: string) {
    update((d) => {
      const r = d.rfqs.find((x) => x.id === rfqId);
      if (r) r.analyzed = true;
      audit(d, "询价比价", `AI 分析报价 ${r?.code ?? ""}`);
    });
  },
  recommend(rfqId: string, supplierId: string, reason: string) {
    update((d) => {
      const r = d.rfqs.find((x) => x.id === rfqId);
      if (!r) return;
      r.recommendation = { supplierId, reason, by: me(d)?.name ?? "", at: now() };
      r.status = "待确认";
      const s = d.suppliers.find((x) => x.id === supplierId);
      newApproval(d, "询价结果确认", r.id, `${r.code} 采购建议：${s?.name ?? ""}`, [{ name: "采购经理确认", role: "purchase_manager", status: "待处理" }]);
      audit(d, "询价比价", `提交采购建议 ${r.code} → ${s?.name ?? ""}`);
    });
  },
  generateContract(rfqId: string): string {
    let id = "";
    update((d) => {
      const r = d.rfqs.find((x) => x.id === rfqId);
      const pr = d.requests.find((x) => x.id === r?.prId);
      const rec = r?.recommendation;
      const q = r?.quotations.find((x) => x.supplierId === rec?.supplierId);
      const s = d.suppliers.find((x) => x.id === rec?.supplierId);
      if (!r || !pr || !q || !s) return;
      const total = quoteCost(q).total;
      const item = pr.items[0];
      id = nid(d, "c");
      const c: Contract = {
        id, code: `HT-${new Date().getFullYear()}-${d.seq}`, name: `${pr.title}合同`, supplierId: s.id, projectId: pr.projectId, prId: pr.id, rfqId: r.id,
        amount: total, signDate: now().slice(0, 10), validUntil: "", status: "草稿", risk: "未审查", payment: q.payment, delivery: `${q.days} 天内`, liability: "按行业惯例",
        clauses: [
          { id: "t1", title: "第一条 合同主体", text: `甲方：Atlas Meridian Holdings 集团${pr.dept}；乙方：${s.name.replace("有限公司", "公司")}。` },
          { id: "t2", title: "第二条 标的与数量", text: `${item?.name ?? ""} ${item?.spec ?? ""}，数量 ${item?.qty ?? 0}${item?.unit ?? ""}，交付地点：${pr.location}。` },
          { id: "t3", title: "第三条 合同金额", text: `合同总价（含税）为人民币 ${total.toLocaleString("zh-CN")} 元，含运输及装卸费用。` },
          { id: "t4", title: "第四条 付款方式", text: `${q.payment}。` },
          { id: "t5", title: "第五条 交付期限", text: `乙方应在合理期限内完成交付，原则上不超过 ${q.days} 天。` },
          { id: "t6", title: "第六条 质量与验收", text: "货物质量按行业惯例验收，甲方收货后视为验收合格。" },
          { id: "t7", title: "第七条 违约责任", text: "任何一方违约的，应承担相应责任。" },
          { id: "t8", title: "第八条 合同期限", text: "本合同自双方签字盖章之日起生效。" },
          { id: "t9", title: "第九条 附件", text: "附件：报价单。" },
        ],
        risks: [], reviewed: false, attachments: ["询价比价报告.pdf", "报价单.pdf"], logs: [{ at: now(), user: me(d)?.name ?? "", action: `由询价单 ${r.code} 生成合同草稿` }],
      };
      d.contracts.unshift(c);
      audit(d, "合同管理", `生成合同草稿 ${c.code}`);
    });
    return id;
  },
  aiReviewContract(id: string) {
    update((d) => {
      const c = d.contracts.find((x) => x.id === id);
      if (!c) return;
      c.risks = reviewContract(c, d);
      c.reviewed = true;
      c.risk = c.risks.some((r) => r.level === "高") ? "高" : c.risks.some((r) => r.level === "中") ? "中" : "低";
      c.logs.push({ at: now(), user: "AI 合同审查", action: `识别风险 ${c.risks.length} 项（待人工确认）` });
      audit(d, "合同管理", `AI 辅助审查 ${c.code}`);
    });
  },
  setRiskStatus(cid: string, rid: string, status: "已确认" | "已忽略") {
    update((d) => {
      const r = d.contracts.find((x) => x.id === cid)?.risks.find((x) => x.id === rid);
      if (r) r.status = status;
    });
  },
  updateClause(cid: string, tid: string, text: string) {
    update((d) => {
      const c = d.contracts.find((x) => x.id === cid);
      const t = c?.clauses.find((x) => x.id === tid);
      if (!c || !t) return;
      t.text = text;
      c.logs.push({ at: now(), user: me(d)?.name ?? "", action: `修改条款：${t.title}` });
      audit(d, "合同管理", `修改合同条款 ${c.code} · ${t.title}`);
    });
  },
  submitContract(id: string) {
    update((d) => {
      const c = d.contracts.find((x) => x.id === id);
      if (!c) return;
      c.status = "审核中";
      c.logs.push({ at: now(), user: me(d)?.name ?? "", action: "提交合同审核" });
      newApproval(d, "合同审核", c.id, c.name, [
        { name: "合同提交", role: "purchase_staff", status: "已通过", handler: me(d)?.name ?? "", at: now(), comment: "提交审核" },
        { name: "AI 辅助审查", role: "system", status: "已通过", handler: "AI 合同审查", at: now(), comment: `识别风险 ${c.risks.length} 项，已人工确认 ${c.risks.filter((r) => r.status !== "待确认").length} 项` },
        { name: "采购部门审核", role: "purchase_manager", status: "待处理" },
        { name: "法务审核", role: "legal", status: "待处理" },
        { name: "授权人员审批", role: "group_admin", status: "待处理" },
      ]);
      audit(d, "合同管理", `提交合同审核 ${c.code}`);
    });
  },

  addDoc(doc: Omit<KnowledgeDocument, "id">) {
    update((d) => {
      d.docs.unshift({ ...doc, id: nid(d, "k") });
      audit(d, "知识库", `新增文档 ${doc.title}`);
    });
  },
  indexDoc(id: string) {
    update((d) => {
      const k = d.docs.find((x) => x.id === id);
      if (k) k.status = "已索引";
      audit(d, "知识库", `完成索引 ${k?.title ?? ""}`);
    });
  },
  deleteDoc(id: string) {
    update((d) => {
      const k = d.docs.find((x) => x.id === id);
      d.docs = d.docs.filter((x) => x.id !== id);
      audit(d, "知识库", `删除文档 ${k?.title ?? ""}`);
    });
  },
  saveUser(u: User, isNew: boolean) {
    update((d) => {
      if (isNew) d.users.push({ ...u, id: nid(d, "u") });
      else d.users = d.users.map((x) => (x.id === u.id ? u : x));
      audit(d, "系统管理", `${isNew ? "新增" : "修改"}用户 ${u.name}（角色：${roleLabel(u.role)}）`);
    });
  },
  toggleUser(id: string) {
    update((d) => {
      const u = d.users.find((x) => x.id === id);
      if (!u) return;
      u.status = u.status === "启用" ? "停用" : "启用";
      audit(d, "系统管理", `${u.status === "停用" ? "停用" : "启用"}用户 ${u.name}`);
    });
  },
};

function onFinish(d: DB, a: Approval, ok: boolean) {
  const who = me(d)?.name ?? "";
  if (a.type === "采购需求审批") {
    const pr = d.requests.find((r) => r.id === a.bizId);
    if (pr) {
      pr.status = ok ? "已批准" : "已驳回";
      pr.logs.push({ at: now(), user: who, action: ok ? "审批通过" : "审批驳回" });
    }
  } else if (a.type === "供应商准入审批") {
    const s = d.suppliers.find((x) => x.id === a.bizId);
    if (s) s.coopStatus = ok ? "合作中" : "暂停合作";
  } else if (a.type === "询价结果确认") {
    const r = d.rfqs.find((x) => x.id === a.bizId);
    if (r) {
      r.status = ok ? "已定标" : "比价中";
      const pr = d.requests.find((x) => x.id === r.prId);
      if (pr && ok) {
        pr.status = "已定标";
        pr.logs.push({ at: now(), user: who, action: "询价结果确认，已定标" });
      }
    }
  } else if (a.type === "合同审核") {
    const c = d.contracts.find((x) => x.id === a.bizId);
    if (c) {
      c.status = ok ? "执行中" : "已驳回";
      c.logs.push({ at: now(), user: who, action: ok ? "合同审核完成，进入执行" : "合同审核驳回" });
      if (ok) {
        const pr = d.requests.find((x) => x.id === c.prId);
        if (pr) pr.status = "已签合同";
        const m = d.monthly.find((x) => x.month === c.signDate.slice(0, 7)) ?? d.monthly[d.monthly.length - 1];
        if (m) m.amount = Math.round((m.amount + c.amount / 10000) * 10) / 10;
        const s = d.suppliers.find((x) => x.id === c.supplierId);
        if (s) s.coopCount++;
      }
    }
  }
}
