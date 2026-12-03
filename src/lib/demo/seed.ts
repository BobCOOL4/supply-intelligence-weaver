import type { DB, Supplier, ApprovalNode } from "./types";

const q = (name: string, certNo: string, validUntil: string, status: "有效" | "即将到期" | "已过期" = "有效") => ({ name, certNo, validUntil, status });

function sup(p: Partial<Supplier> & Pick<Supplier, "id" | "name" | "categories" | "region" | "city">): Supplier {
  return {
    creditCode: "ATM" + p.id.toUpperCase().padStart(14, "0"),
    type: "有限责任公司",
    qualStatus: "有效",
    coopStatus: "合作中",
    rating: 4.2,
    coopCount: 6,
    perf: "良好",
    risk: "低",
    intro: "区域优质企业，专注工程建设物资供应。",
    contact: "王经理",
    phone: "13800001234",
    scale: "200-500 人",
    scope: p.categories.join("、") + "的生产与销售",
    capacity: "月供应能力稳定",
    quals: [
      q("营业执照", "ATM-YYZZ-" + p.id, "长期"),
      q("质量管理体系认证 ISO9001", "ATM-QMS-" + p.id, "2027-08-31"),
      q("安全生产许可证", "ATM-AQ-" + p.id, "2027-05-30"),
    ],
    history: [],
    risks: [],
    ...p,
  };
}

const reqNodes = (): ApprovalNode[] => [
  { name: "项目负责人审核", role: "project_lead", status: "待处理" },
  { name: "采购经理审批", role: "purchase_manager", status: "待处理" },
];

export function createSeed(): DB {
  return {
    version: 1,
    seq: 100,
    sessionUserId: null,
    orgs: [
      { id: "o1", name: "Atlas Meridian Holdings 集团", type: "集团" },
      { id: "o2", name: "西南分公司", type: "分公司", parentId: "o1" },
      { id: "o3", name: "西北分公司", type: "分公司", parentId: "o1" },
      { id: "o4", name: "成都天府新区综合体项目部", type: "项目部", parentId: "o2" },
      { id: "o5", name: "重庆两江轨道配套项目部", type: "项目部", parentId: "o2" },
      { id: "o6", name: "西安高新产业园项目部", type: "项目部", parentId: "o3" },
    ],
    depts: [
      { id: "d1", orgId: "o1", name: "集团领导班子" },
      { id: "d2", orgId: "o1", name: "供应链管理部" },
      { id: "d3", orgId: "o1", name: "法务合规部" },
      { id: "d4", orgId: "o2", name: "物资设备部" },
      { id: "d5", orgId: "o4", name: "项目工程部" },
      { id: "d6", orgId: "o1", name: "审计监察部" },
    ],
    users: [
      { id: "u1", name: "王建国", orgId: "o1", deptId: "d1", title: "集团副总经理", status: "启用", role: "group_admin" },
      { id: "u2", name: "李明", orgId: "o1", deptId: "d2", title: "采购经理", status: "启用", role: "purchase_manager" },
      { id: "u3", name: "张伟", orgId: "o2", deptId: "d4", title: "采购专员", status: "启用", role: "purchase_staff" },
      { id: "u4", name: "刘洋", orgId: "o1", deptId: "d2", title: "供应商管理主管", status: "启用", role: "supplier_admin" },
      { id: "u5", name: "陈静", orgId: "o1", deptId: "d3", title: "法务经理", status: "启用", role: "legal" },
      { id: "u6", name: "赵磊", orgId: "o4", deptId: "d5", title: "项目经理", status: "启用", role: "project_lead" },
      { id: "u7", name: "孙悦", orgId: "o1", deptId: "d6", title: "审计专员", status: "启用", role: "viewer" },
      { id: "u8", name: "周涛", orgId: "o2", deptId: "d4", title: "采购专员", status: "停用", role: "purchase_staff" },
    ],
    projects: [
      { id: "p1", name: "成都天府新区综合体项目", city: "成都", orgId: "o4", budget: 86000000 },
      { id: "p2", name: "重庆两江轨道配套项目", city: "重庆", orgId: "o5", budget: 54000000 },
      { id: "p3", name: "西安高新产业园项目", city: "西安", orgId: "o6", budget: 42000000 },
    ],
    materials: [
      { id: "m1", category: "混凝土", name: "商品混凝土", unit: "m³" },
      { id: "m2", category: "钢材", name: "螺纹钢筋", unit: "t" },
      { id: "m3", category: "水泥", name: "普通硅酸盐水泥", unit: "t" },
      { id: "m4", category: "砂石骨料", name: "机制砂", unit: "t" },
      { id: "m5", category: "防水材料", name: "SBS 改性沥青防水卷材", unit: "m²" },
      { id: "m6", category: "机电设备", name: "配电箱", unit: "台" },
    ],
    requests: [
      {
        id: "pr1", code: "XQ-2026-1101", title: "重庆项目 HRB400E 螺纹钢采购", projectId: "p2", dept: "物资设备部", applicant: "张伟",
        type: "公开询价", planDate: "2026-11-20", location: "重庆两江新区项目现场", desc: "主体结构施工用钢筋。", category: "钢材",
        items: [{ name: "螺纹钢筋", spec: "HRB400E Φ25", params: "GB/T 1499.2-2024", unit: "t", qty: 600, price: 3650, quality: "附出厂质保书", delivery: "分 3 批交付" }],
        status: "已签合同", createdAt: "2026-10-28 09:12", attachments: ["钢筋需求计划表.xlsx"],
        logs: [{ at: "2026-10-28 09:12", user: "张伟", action: "创建采购需求" }, { at: "2026-11-02 16:40", user: "李明", action: "审批通过" }],
      },
      {
        id: "pr2", code: "XQ-2026-1105", title: "西安项目 P.O 42.5 水泥采购", projectId: "p3", dept: "物资设备部", applicant: "张伟",
        type: "比价采购", planDate: "2026-12-10", location: "西安高新区项目现场", desc: "二次结构及砌筑砂浆用水泥。", category: "水泥",
        items: [{ name: "普通硅酸盐水泥", spec: "P.O 42.5", params: "袋装 50kg", unit: "t", qty: 300, price: 420, quality: "GB 175", delivery: "两周内" }],
        status: "询价中", createdAt: "2026-11-15 10:03", attachments: [],
        logs: [{ at: "2026-11-15 10:03", user: "张伟", action: "创建采购需求" }, { at: "2026-11-18 11:20", user: "李明", action: "审批通过" }],
      },
      {
        id: "pr3", code: "XQ-2026-1112", title: "天府项目地下室防水卷材采购", projectId: "p1", dept: "项目工程部", applicant: "张伟",
        type: "比价采购", planDate: "2026-12-18", location: "成都天府新区项目现场", desc: "地下室底板及侧墙防水。", category: "防水材料",
        items: [{ name: "SBS 改性沥青防水卷材", spec: "4mm Ⅱ型 PY", params: "聚酯胎", unit: "m²", qty: 18000, price: 32, quality: "GB 18242", delivery: "按施工进度" }],
        status: "审批中", createdAt: "2026-11-28 14:30", attachments: ["防水施工图节选.pdf"],
        logs: [{ at: "2026-11-28 14:30", user: "张伟", action: "创建采购需求" }, { at: "2026-11-28 14:35", user: "张伟", action: "提交审批" }],
      },
      {
        id: "pr4", code: "XQ-2026-1118", title: "重庆项目机制砂采购", projectId: "p2", dept: "物资设备部", applicant: "张伟",
        type: "比价采购", planDate: "2026-12-22", location: "重庆两江新区项目现场", desc: "砂浆及混凝土用机制砂。", category: "砂石骨料",
        items: [{ name: "机制砂", spec: "中砂 细度模数 2.6", params: "含泥量≤3%", unit: "t", qty: 5000, price: 88, quality: "GB/T 14684", delivery: "按日供应" }],
        status: "草稿", createdAt: "2026-12-01 09:45", attachments: [],
        logs: [{ at: "2026-12-01 09:45", user: "张伟", action: "创建采购需求（草稿）" }],
      },
      {
        id: "pr5", code: "XQ-2026-1120", title: "西安项目配电箱采购", projectId: "p3", dept: "项目工程部", applicant: "赵磊",
        type: "邀请询价", planDate: "2027-01-05", location: "西安高新区项目现场", desc: "临电及正式用电配电箱。", category: "机电设备",
        items: [{ name: "配电箱", spec: "XL-21", params: "IP54", unit: "台", qty: 40, price: 6800, quality: "3C 认证", delivery: "一次到货" }],
        status: "已驳回", createdAt: "2026-11-20 15:10", attachments: [],
        logs: [{ at: "2026-11-20 15:10", user: "赵磊", action: "创建采购需求" }, { at: "2026-11-22 09:00", user: "李明", action: "驳回：技术参数不完整" }],
      },
    ],
    suppliers: [
      sup({
        id: "s1", name: "成都华建建材有限公司", categories: ["混凝土", "砂石骨料"], region: "西南", city: "成都", rating: 4.6, coopCount: 14,
        intro: "成都本地商品混凝土生产企业，拥有 3 个搅拌站。", scale: "500-1000 人", capacity: "日供应能力 3000m³，自有泵车 12 台",
        quals: [q("营业执照", "ATM-YYZZ-s1", "长期"), q("预拌混凝土专业承包资质", "ATM-ZZ-s1", "2028-03-31"), q("质量管理体系认证 ISO9001", "ATM-QMS-s1", "2027-09-30"), q("安全生产许可证", "ATM-AQ-s1", "2027-06-30")],
        history: [
          { project: "成都东部新区学校项目", material: "商品混凝土", spec: "C40", amount: 1425000, unitPrice: 475, date: "2026-06-15", rating: 4.7, note: "按期交付" },
          { project: "成都天府新区综合体项目一期", material: "商品混凝土", spec: "C40", amount: 2010000, unitPrice: 482, date: "2026-09-10", rating: 4.5, note: "一次泵送延误 2 小时" },
        ],
      }),
      sup({
        id: "s2", name: "四川宏远混凝土有限公司", categories: ["混凝土"], region: "西南", city: "德阳", rating: 4.1, coopCount: 7,
        intro: "川西地区混凝土企业。", capacity: "日供应能力 2000m³，运距较远", risk: "中",
        quals: [q("营业执照", "ATM-YYZZ-s2", "长期"), q("预拌混凝土专业承包资质", "ATM-ZZ-s2", "2027-01-15", "即将到期"), q("质量管理体系认证 ISO9001", "ATM-QMS-s2", "2027-04-30")],
        qualStatus: "即将到期", risks: ["预拌混凝土专业承包资质将于 2027-01-15 到期"],
        history: [{ project: "德阳物流园项目", material: "商品混凝土", spec: "C40", amount: 920000, unitPrice: 460, date: "2026-04-20", rating: 4.0, note: "运距长，坍落度损失偏大" }],
      }),
      sup({
        id: "s3", name: "成都兴业新材料有限公司", categories: ["混凝土", "水泥"], region: "西南", city: "成都", rating: 4.3, coopCount: 5,
        intro: "成都新型建材企业，小规模纳税人。", scale: "100-200 人", capacity: "日供应能力 1500m³",
        history: [{ project: "成都高新区厂房项目", material: "商品混凝土", spec: "C35", amount: 680000, unitPrice: 455, date: "2026-07-08", rating: 4.3, note: "质量稳定" }],
      }),
      sup({ id: "s4", name: "重庆渝钢物资贸易有限公司", categories: ["钢材"], region: "西南", city: "重庆", rating: 4.4, coopCount: 21,
        history: [{ project: "重庆两江轨道配套项目", material: "螺纹钢筋", spec: "HRB400E", amount: 2190000, unitPrice: 3650, date: "2026-11-06", rating: 4.4, note: "执行中" }] }),
      sup({ id: "s5", name: "陕西秦岭水泥股份有限公司", categories: ["水泥"], region: "西北", city: "西安", rating: 4.5, coopCount: 11 }),
      sup({ id: "s6", name: "四川川防建筑防水科技有限公司", categories: ["防水材料"], region: "西南", city: "成都", rating: 3.6, coopCount: 3, perf: "一般", risk: "高", qualStatus: "异常",
        quals: [q("营业执照", "ATM-YYZZ-s6", "长期"), q("全国工业产品生产许可证", "ATM-XK-s6", "2026-10-31", "已过期")],
        risks: ["生产许可证已于 2026-10-31 过期", "2026-08 一批次卷材复检不合格"] }),
      sup({ id: "s7", name: "西安长安电气成套有限公司", categories: ["机电设备"], region: "西北", city: "西安", rating: 4.2, coopCount: 4 }),
      sup({ id: "s8", name: "重庆嘉陵砂石有限公司", categories: ["砂石骨料"], region: "西南", city: "重庆", rating: 3.9, coopCount: 2, coopStatus: "待准入", perf: "一般", risk: "中" }),
    ],
    rfqs: [
      {
        id: "r1", code: "XJ-2026-0901", prId: "pr1", supplierIds: ["s4"], invited: true, deadline: "2026-11-05", status: "已定标", createdAt: "2026-11-02 17:00",
        quotations: [{ id: "q1", supplierId: "s4", unitPrice: 3650, qty: 600, taxRate: 0.13, freight: 0, handling: 0, payment: "货到验收后 30 天付 95%", days: 15, validity: "2026-11-30", deviation: "无", note: "含运费", source: "人工录入", submittedAt: "2026-11-04 10:00" }],
        analyzed: true, recommendation: { supplierId: "s4", reason: "唯一合格报价，价格与历史成交一致", by: "李明", at: "2026-11-05 15:00" },
      },
      {
        id: "r2", code: "XJ-2026-0915", prId: "pr2", supplierIds: ["s5", "s3"], invited: true, deadline: "2026-12-08", status: "报价中", createdAt: "2026-11-19 09:30",
        quotations: [{ id: "q2", supplierId: "s5", unitPrice: 415, qty: 300, taxRate: 0.13, freight: 3000, handling: 900, payment: "月结 30 天", days: 5, validity: "2026-12-31", deviation: "无", note: "", source: "人工录入", submittedAt: "2026-11-25 14:10" }],
        analyzed: false,
      },
    ],
    contracts: [
      { id: "c1", code: "HT-2026-0811", name: "成都天府项目一期 C40 混凝土供应合同", supplierId: "s1", projectId: "p1", amount: 2010000, signDate: "2026-09-12", validUntil: "2026-12-31", status: "执行中", risk: "低", payment: "月结 60 天", delivery: "按日计划供应", liability: "延误每日 0.05%", clauses: [], risks: [], reviewed: true, attachments: ["合同正本.pdf", "技术协议.pdf"], logs: [] },
      { id: "c2", code: "HT-2026-1106", name: "重庆项目 HRB400E 螺纹钢采购合同", supplierId: "s4", projectId: "p2", prId: "pr1", rfqId: "r1", amount: 2190000, signDate: "2026-11-06", validUntil: "2027-02-28", status: "执行中", risk: "低", payment: "货到验收后 30 天付 95%", delivery: "分 3 批", liability: "延误每日 0.05%", clauses: [], risks: [], reviewed: true, attachments: ["合同正本.pdf"], logs: [] },
      { id: "c3", code: "HT-2026-0702", name: "成都高新区厂房 C35 混凝土合同", supplierId: "s3", projectId: "p1", amount: 680000, signDate: "2026-07-08", validUntil: "2026-10-31", status: "已完成", risk: "低", payment: "月结 90 天", delivery: "按计划", liability: "按约定", clauses: [], risks: [], reviewed: true, attachments: ["合同正本.pdf"], logs: [] },
      { id: "c4", code: "HT-2026-0820", name: "天府项目屋面防水工程材料合同", supplierId: "s6", projectId: "p1", amount: 456000, signDate: "2026-08-20", validUntil: "2026-12-20", status: "执行中", risk: "高", payment: "预付 50%", delivery: "按施工进度", liability: "未约定", clauses: [], risks: [], reviewed: true, attachments: [], logs: [] },
    ],
    approvals: [
      { id: "a1", code: "SP-2026-1201", type: "采购需求审批", bizId: "pr3", title: "天府项目地下室防水卷材采购", applicant: "张伟", applicantId: "u3", createdAt: "2026-11-28 14:35", nodes: reqNodes(), current: 0, status: "审批中", cc: ["group_admin"] },
      { id: "a2", code: "SP-2026-1102", type: "采购需求审批", bizId: "pr1", title: "重庆项目 HRB400E 螺纹钢采购", applicant: "张伟", applicantId: "u3", createdAt: "2026-10-28 09:20", nodes: [{ name: "项目负责人审核", role: "project_lead", status: "已通过", handler: "赵磊", comment: "同意", at: "2026-10-30 10:00" }, { name: "采购经理审批", role: "purchase_manager", status: "已通过", handler: "李明", comment: "同意采购", at: "2026-11-02 16:40" }], current: 2, status: "已通过", cc: [] },
      { id: "a3", code: "SP-2026-1120", type: "采购需求审批", bizId: "pr5", title: "西安项目配电箱采购", applicant: "赵磊", applicantId: "u6", createdAt: "2026-11-20 15:12", nodes: [{ name: "项目负责人审核", role: "project_lead", status: "已通过", handler: "赵磊", comment: "同意", at: "2026-11-21 09:00" }, { name: "采购经理审批", role: "purchase_manager", status: "已驳回", handler: "李明", comment: "技术参数不完整，请补充防护等级与品牌要求", at: "2026-11-22 09:00" }], current: 1, status: "已驳回", cc: [] },
      { id: "a4", code: "SP-2026-1125", type: "供应商准入审批", bizId: "s8", title: "重庆嘉陵砂石有限公司准入", applicant: "刘洋", applicantId: "u4", createdAt: "2026-11-25 11:00", nodes: [{ name: "供应商管理员初审", role: "supplier_admin", status: "已通过", handler: "刘洋", comment: "资料齐全", at: "2026-11-25 11:05" }, { name: "采购经理审批", role: "purchase_manager", status: "待处理" }], current: 1, status: "审批中", cc: [] },
    ],
    docs: [
      { id: "k1", title: "集团物资采购管理办法（2026 版）", category: "企业采购制度", status: "已索引", updatedAt: "2026-03-01", version: "V3.0", scope: "全集团", views: 412, sections: [
        { no: "第三章 第十二条", title: "采购方式", content: "单项预算 50 万元以上的物资采购，原则上采用公开询价或招标方式；不少于 3 家合格供应商参与报价。" },
        { no: "第四章 第十八条", title: "比价原则", content: "比价应在同一口径下进行，统一含税/不含税、运输费用、付款条件后综合评审，最低价不作为唯一定标依据。" },
        { no: "第五章 第二十三条", title: "审批权限", content: "采购需求由项目负责人审核、采购经理审批；询价结果由采购经理确认；合同须经法务审核与授权人员审批。" },
      ] },
      { id: "k2", title: "供应商准入与评价管理办法", category: "供应商管理办法", status: "已索引", updatedAt: "2026-02-15", version: "V2.1", scope: "全集团", views: 268, sections: [
        { no: "第二章 第六条", title: "准入资质材料", content: "供应商准入须提交：营业执照、相关生产许可证或专业资质、产品认证、质量管理体系认证、安全生产许可证、近三年无重大违法记录承诺书。" },
        { no: "第四章 第十五条", title: "资质有效期管理", content: "资质到期前 60 天系统预警；资质过期的供应商暂停参与新询价，直至更新完成。" },
      ] },
      { id: "k3", title: "预拌混凝土采购技术要求", category: "工程材料技术标准", status: "已索引", updatedAt: "2026-05-20", version: "V1.4", scope: "采购条线", views: 189, sections: [
        { no: "第2节", title: "关键技术参数", content: "采购 C40 商品混凝土应明确：强度等级、坍落度（泵送宜 180±20mm）、骨料最大粒径、抗渗等级、外加剂类型、初凝时间及氯离子含量。" },
        { no: "第3节", title: "检测与验收", content: "每批次须提供出厂合格证、配合比报告；现场按规范留置试块，28 天强度报告作为验收依据。" },
        { no: "第4节", title: "运输要求", content: "运输时间不宜超过 90 分钟，运距超过 30 公里应评估坍落度损失风险。" },
      ] },
      { id: "k4", title: "合同管理制度", category: "合同管理制度", status: "已索引", updatedAt: "2026-01-10", version: "V2.0", scope: "法务条线", views: 233, sections: [
        { no: "第三章 第九条", title: "重点审核条款", content: "合同审核应重点关注：主体信息、合同金额与审批金额一致性、付款条件、交付期限、验收标准、违约责任、合同有效期及附件完整性。" },
        { no: "第三章 第十一条", title: "付款条件", content: "物资采购原则上不得预付超过合同金额 30%；预付款须提供等额银行保函。" },
      ] },
      { id: "k5", title: "物资采购操作规范", category: "采购操作规范", status: "已索引", updatedAt: "2026-04-08", version: "V1.2", scope: "采购条线", views: 156, sections: [
        { no: "第1节", title: "需求编制", content: "采购需求须明确物资名称、规格型号、技术参数、计量单位、数量、交付地点与交付期限。" },
      ] },
      { id: "k6", title: "混凝土工程质量验收规范摘要", category: "质量验收规范", status: "已索引", updatedAt: "2026-06-01", version: "V1.0", scope: "全集团", views: 98, sections: [
        { no: "第5节", title: "强度评定", content: "混凝土强度按 GB/T 50107 评定，标准养护试块 28 天强度为验收依据。" },
      ] },
      { id: "k7", title: "2026 年成都区域混凝土采购案例汇编", category: "历史采购案例", status: "待处理", updatedAt: "2026-11-30", version: "V0.9", scope: "采购条线", views: 12, sections: [] },
    ],
    risks: [
      { id: "rk1", type: "资质风险", level: "高", target: "四川川防建筑防水科技有限公司", desc: "生产许可证已过期", at: "2026-11-01", link: "/suppliers/s6" },
      { id: "rk2", type: "资质风险", level: "中", target: "四川宏远混凝土有限公司", desc: "专业承包资质 2027-01-15 到期", at: "2026-11-16", link: "/suppliers/s2" },
      { id: "rk3", type: "合同风险", level: "高", target: "HT-2026-0820", desc: "预付 50% 超出制度上限，且未约定违约责任", at: "2026-08-21", link: "/contracts/c4" },
      { id: "rk4", type: "质量异常", level: "中", target: "四川川防建筑防水科技有限公司", desc: "2026-08 一批次卷材复检不合格", at: "2026-08-30", link: "/suppliers/s6" },
      { id: "rk5", type: "审批超时", level: "低", target: "SP-2026-1125", desc: "供应商准入审批超过 5 个工作日未处理", at: "2026-12-02", link: "/approvals" },
      { id: "rk6", type: "交付风险", level: "低", target: "HT-2026-1106", desc: "第二批钢筋交付晚于计划 1 天", at: "2026-11-28", link: "/contracts/c2" },
    ],
    audit: [
      { id: "l1", at: "2026-12-02 09:01", user: "李明", role: "采购经理", module: "系统", action: "用户登录", result: "成功" },
      { id: "l2", at: "2026-12-01 09:45", user: "张伟", role: "采购专员", module: "采购需求", action: "新增采购需求 XQ-2026-1118", result: "成功" },
      { id: "l3", at: "2026-11-28 14:35", user: "张伟", role: "采购专员", module: "采购需求", action: "提交审批 XQ-2026-1112", result: "成功" },
      { id: "l4", at: "2026-11-25 11:00", user: "刘洋", role: "供应商管理员", module: "供应商", action: "发起准入 重庆嘉陵砂石有限公司", result: "成功" },
    ],
    monthly: [
      { month: "2026-06", amount: 1860, budget: 2000, cost: 100 },
      { month: "2026-07", amount: 2140, budget: 2200, cost: 101.2 },
      { month: "2026-08", amount: 2410, budget: 2300, cost: 102.8 },
      { month: "2026-09", amount: 2680, budget: 2600, cost: 103.5 },
      { month: "2026-10", amount: 2290, budget: 2500, cost: 102.1 },
      { month: "2026-11", amount: 2530, budget: 2600, cost: 101.6 },
      { month: "2026-12", amount: 320, budget: 2700, cost: 101.9 },
    ],
  };
}

/** 演示案例的三组预置报价（成都项目 C40 商品混凝土 2000m³）。 */
export const DEMO_QUOTES: Record<string, { unitPrice: number; taxRate: number; freight: number; handling: number; payment: string; days: number; deviation: string; note: string }> = {
  s1: { unitPrice: 485, taxRate: 0.09, freight: 18000, handling: 4000, payment: "月结 60 天", days: 7, deviation: "无偏差", note: "含泵送，自有泵车" },
  s2: { unitPrice: 468, taxRate: 0.09, freight: 36000, handling: 6000, payment: "预付 30%，到货付清", days: 10, deviation: "交付周期 10 天，超出 7 天要求", note: "德阳站发货，运距约 75km" },
  s3: { unitPrice: 472, taxRate: 0.03, freight: 20000, handling: 5000, payment: "月结 90 天", days: 7, deviation: "坍落度 160±20mm，低于泵送 180±20mm 要求", note: "小规模纳税人，3% 征收率" },
};
