import type { ModuleKey, RoleId } from "./types";

export type Action =
  | "pr.create"
  | "supplier.edit"
  | "rfq.manage"
  | "rfq.confirm"
  | "contract.manage"
  | "knowledge.manage"
  | "system.manage"
  | "sensitive.view";

export const ROLES: { id: RoleId; label: string; desc: string; modules: ModuleKey[]; actions: Action[] }[] = [
  { id: "group_admin", label: "集团管理人员", desc: "全局查看、合同最终审批、系统管理", modules: ["dashboard", "requests", "suppliers", "rfq", "contracts", "knowledge", "analytics", "approvals", "system"], actions: ["system.manage", "sensitive.view", "knowledge.manage"] },
  { id: "purchase_manager", label: "采购经理", desc: "审批采购需求、确认询价结果、采购部门合同审核", modules: ["dashboard", "requests", "suppliers", "rfq", "contracts", "knowledge", "analytics", "approvals"], actions: ["pr.create", "rfq.manage", "rfq.confirm", "contract.manage", "sensitive.view", "knowledge.manage"] },
  { id: "purchase_staff", label: "采购专员", desc: "创建需求、发起询价、录入报价、生成合同", modules: ["dashboard", "requests", "suppliers", "rfq", "contracts", "knowledge", "analytics", "approvals"], actions: ["pr.create", "rfq.manage", "contract.manage"] },
  { id: "supplier_admin", label: "供应商管理员", desc: "供应商档案与准入管理", modules: ["dashboard", "suppliers", "knowledge", "approvals"], actions: ["supplier.edit", "sensitive.view"] },
  { id: "legal", label: "法务人员", desc: "合同法务审核", modules: ["dashboard", "contracts", "knowledge", "approvals"], actions: ["knowledge.manage"] },
  { id: "project_lead", label: "项目负责人", desc: "提报并审核本项目采购需求", modules: ["dashboard", "requests", "knowledge", "analytics", "approvals"], actions: ["pr.create"] },
  { id: "viewer", label: "普通查看人员", desc: "只读查看驾驶舱、知识库与分析", modules: ["dashboard", "knowledge", "analytics"], actions: [] },
];

export const roleLabel = (r: RoleId | "system") => (r === "system" ? "系统（AI 辅助）" : ROLES.find((x) => x.id === r)?.label ?? r);
export const can = (r: RoleId | undefined, a: Action) => !!r && !!ROLES.find((x) => x.id === r)?.actions.includes(a);
export const canModule = (r: RoleId | undefined, m: ModuleKey) => !!r && !!ROLES.find((x) => x.id === r)?.modules.includes(m);

export function mask(value: string, r: RoleId | undefined) {
  if (can(r, "sensitive.view")) return value;
  if (value.length <= 4) return "****";
  return value.slice(0, 3) + "*".repeat(Math.max(4, value.length - 7)) + value.slice(-4);
}
