export type RoleId =
  | "group_admin"
  | "purchase_manager"
  | "purchase_staff"
  | "supplier_admin"
  | "legal"
  | "project_lead"
  | "viewer";

export type ModuleKey =
  | "dashboard"
  | "requests"
  | "suppliers"
  | "rfq"
  | "contracts"
  | "knowledge"
  | "analytics"
  | "approvals"
  | "system";

export interface Organization {
  id: string;
  name: string;
  type: "集团" | "分公司" | "项目部";
  parentId?: string;
}
export interface Department {
  id: string;
  orgId: string;
  name: string;
}
export interface User {
  id: string;
  name: string;
  orgId: string;
  deptId: string;
  title: string;
  status: "启用" | "停用";
  role: RoleId;
}
export interface Project {
  id: string;
  name: string;
  city: string;
  orgId: string;
  budget: number;
}
export interface Material {
  id: string;
  category: string;
  name: string;
  unit: string;
}
export interface LogEntry {
  at: string;
  user: string;
  action: string;
}
export interface PRItem {
  name: string;
  spec: string;
  params: string;
  unit: string;
  qty: number;
  price: number;
  quality: string;
  delivery: string;
}
export type PRStatus = "草稿" | "审批中" | "已批准" | "已驳回" | "询价中" | "已定标" | "已签合同";
export interface PurchaseRequest {
  id: string;
  code: string;
  title: string;
  projectId: string;
  dept: string;
  applicant: string;
  type: string;
  planDate: string;
  location: string;
  desc: string;
  category: string;
  items: PRItem[];
  status: PRStatus;
  createdAt: string;
  aiRecord?: string;
  attachments: string[];
  logs: LogEntry[];
}
export interface SupplierQualification {
  name: string;
  certNo: string;
  validUntil: string;
  status: "有效" | "即将到期" | "已过期";
}
export interface SupplierHistory {
  project: string;
  material: string;
  spec: string;
  amount: number;
  unitPrice: number;
  date: string;
  rating: number;
  note: string;
}
export interface Supplier {
  id: string;
  name: string;
  creditCode: string;
  type: string;
  categories: string[];
  region: string;
  city: string;
  qualStatus: "有效" | "即将到期" | "异常";
  coopStatus: "合作中" | "待准入" | "暂停合作";
  rating: number;
  coopCount: number;
  perf: "良好" | "一般" | "异常";
  risk: "低" | "中" | "高";
  intro: string;
  contact: string;
  phone: string;
  scale: string;
  scope: string;
  capacity: string;
  quals: SupplierQualification[];
  history: SupplierHistory[];
  risks: string[];
}
export interface SupplierQuotation {
  id: string;
  supplierId: string;
  unitPrice: number; // 含税单价
  qty: number;
  taxRate: number; // 0.09
  freight: number;
  handling: number;
  payment: string;
  days: number;
  validity: string;
  deviation: string;
  note: string;
  source: "人工录入" | "AI解析";
  confidence?: Record<string, number>;
  submittedAt: string;
}
export type RFQStatus = "草稿" | "报价中" | "比价中" | "待确认" | "已定标" | "已结束";
export interface RFQ {
  id: string;
  code: string;
  prId: string;
  supplierIds: string[];
  invited: boolean;
  deadline: string;
  status: RFQStatus;
  createdAt: string;
  quotations: SupplierQuotation[];
  analyzed: boolean;
  recommendation?: { supplierId: string; reason: string; by: string; at: string };
}
export interface Clause {
  id: string;
  title: string;
  text: string;
}
export interface ContractRisk {
  id: string;
  type: string;
  level: "高" | "中" | "低";
  clauseId: string;
  quote: string;
  reason: string;
  suggestion: string;
  status: "待确认" | "已确认" | "已忽略";
}
export type ContractStatus = "草稿" | "审核中" | "执行中" | "已驳回" | "已完成";
export interface Contract {
  id: string;
  code: string;
  name: string;
  supplierId: string;
  projectId: string;
  prId?: string;
  rfqId?: string;
  amount: number;
  signDate: string;
  validUntil: string;
  status: ContractStatus;
  risk: "低" | "中" | "高" | "未审查";
  payment: string;
  delivery: string;
  liability: string;
  clauses: Clause[];
  risks: ContractRisk[];
  reviewed: boolean;
  attachments: string[];
  logs: LogEntry[];
}
export interface ApprovalNode {
  name: string;
  role: RoleId | "system";
  status: "待处理" | "处理中" | "已通过" | "已驳回" | "补充材料";
  handler?: string;
  comment?: string;
  at?: string;
}
export type ApprovalType = "采购需求审批" | "供应商准入审批" | "询价结果确认" | "合同审核" | "采购执行审批";
export interface Approval {
  id: string;
  code: string;
  type: ApprovalType;
  bizId: string;
  title: string;
  applicant: string;
  applicantId: string;
  createdAt: string;
  nodes: ApprovalNode[];
  current: number;
  status: "审批中" | "已通过" | "已驳回";
  cc: RoleId[];
}
export interface KnowledgeDocument {
  id: string;
  title: string;
  category: string;
  status: "已索引" | "待处理";
  updatedAt: string;
  version: string;
  scope: "全集团" | "采购条线" | "法务条线";
  sections: { no: string; title: string; content: string }[];
  views: number;
}
export type RiskType = "资质风险" | "合同风险" | "报价异常" | "交付风险" | "审批超时" | "质量异常";
export interface RiskRecord {
  id: string;
  type: RiskType;
  level: "高" | "中" | "低";
  target: string;
  desc: string;
  at: string;
  link: string;
}
export interface AuditLog {
  id: string;
  at: string;
  user: string;
  role: string;
  module: string;
  action: string;
  result: "成功" | "失败";
}
export interface MonthlySpend {
  month: string;
  amount: number; // 万元
  budget: number; // 万元
  cost: number; // 综合单位成本指数
}
export interface DB {
  version: number;
  seq: number;
  sessionUserId: string | null;
  orgs: Organization[];
  depts: Department[];
  users: User[];
  projects: Project[];
  materials: Material[];
  requests: PurchaseRequest[];
  suppliers: Supplier[];
  rfqs: RFQ[];
  contracts: Contract[];
  approvals: Approval[];
  docs: KnowledgeDocument[];
  risks: RiskRecord[];
  audit: AuditLog[];
  monthly: MonthlySpend[];
}
