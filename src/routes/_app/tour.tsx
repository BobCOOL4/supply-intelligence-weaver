import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { CheckCircle2, Circle, ArrowRight } from "lucide-react";
import { useDB } from "@/lib/demo/store";
import { pageHead } from "@/lib/demo/head";
import { PageHeader, Panel, StatusBadge, DemoTag } from "@/components/biz/common";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/tour")({
  head: () => pageHead("产品演示导览", "十六步完整业务闭环演示：从采购需求到合同审核与驾驶舱更新。"),
  component: Tour,
});

function Tour() {
  const db = useDB();
  const navigate = useNavigate();
  const pr = db.requests.find((r) => r.category === "混凝土" && (r.title.includes("成都") || r.title.includes("天府")));
  const rfq = db.rfqs.find((r) => r.prId === pr?.id);
  const contract = db.contracts.find((c) => c.rfqId === rfq?.id || c.prId === pr?.id);
  const done = {
    created: !!pr,
    ai: !!pr?.aiRecord,
    approved: !!pr && ["已批准", "询价中", "已定标", "已签合同"].includes(pr.status),
    invited: !!rfq?.invited,
    quoted: (rfq?.quotations.length ?? 0) >= 3,
    parsed: !!rfq?.quotations.some((q) => q.source === "AI解析"),
    analyzed: !!rfq?.analyzed,
    confirmed: rfq?.status === "已定标",
    contract: !!contract,
    reviewed: !!contract?.reviewed,
    signed: !!contract && contract.status === "执行中",
  };
  const goNew = () => navigate({ to: "/requests/new" });
  const goPR = () => (pr ? navigate({ to: "/requests/$id", params: { id: pr.id } }) : goNew());
  const goRFQList = () => navigate({ to: "/rfq" });
  const goRFQNew = () => navigate({ to: "/rfq/new", search: pr ? { prId: pr.id } : {} });
  const goRFQ = () => (rfq ? navigate({ to: "/rfq/$id", params: { id: rfq.id } }) : goRFQNew());
  const goContract = () => (contract ? navigate({ to: "/contracts/$id", params: { id: contract.id } }) : navigate({ to: "/contracts" }));
  const goApprovals = () => navigate({ to: "/approvals" });
  const goDashboard = () => navigate({ to: "/dashboard" });

  const steps: { t: string; d: string; ok: boolean; who: string; go: () => void }[] = [
    { t: "创建采购需求", d: "在采购需求管理中新增「成都某工程项目商品混凝土采购」。", ok: done.created, who: "采购专员", go: goNew },
    { t: "AI 解析自然语言描述", d: "输入「成都某项目需要采购 C40 商品混凝土，预计 2000 立方米，希望七天内完成交付」，点击 AI 解析需求。", ok: done.ai, who: "采购专员", go: goNew },
    { t: "确认结构化采购参数", d: "核对 AI 提取的物资、强度等级、数量、单位、交付区域与周期，补充缺失参数后填入表单。", ok: done.ai, who: "采购专员", go: goNew },
    { t: "提交采购审批", d: "保存并提交审批，生成审批流程。", ok: done.created, who: "采购专员", go: goPR },
    { t: "审批人员完成审批", d: "切换到项目负责人、采购经理角色，在流程审批中心通过审批。", ok: done.approved, who: "项目负责人 / 采购经理", go: goApprovals },
    { t: "系统匹配供应商", d: "在需求详情页点击「智能匹配供应商」，查看匹配分、匹配原因与需人工核实项。", ok: done.approved, who: "采购专员", go: goPR },
    { t: "创建询价单并邀请供应商", d: "选择该需求与 3 家供应商，生成询价单并发送询价邀请（模拟）。", ok: done.invited, who: "采购专员", go: goRFQNew },
    { t: "三家供应商提交报价", d: "在报价页分别录入成都华建、四川宏远、成都兴业的报价，含运输、装卸、税率与付款条件差异。", ok: done.quoted, who: "采购专员（模拟供应商）", go: goRFQ },
    { t: "报价结构化展示", d: "使用「AI 报价结构化」解析报价文件，确认低置信字段后写入报价。", ok: done.parsed, who: "采购专员", go: goRFQ },
    { t: "AI 辅助分析报价差异", d: "点击「AI 分析报价」，查看价格、规格、交付、付款与异常提示分析。", ok: done.analyzed, who: "采购专员", go: goRFQ },
    { t: "查看同口径比价报告", d: "在「同口径比价」查看含税/不含税单价、综合采购成本与偏差对比。", ok: done.quoted, who: "采购专员", go: goRFQ },
    { t: "人工确认采购建议", d: "确认 AI 建议后提交「询价结果确认」，由采购经理审批确认。", ok: done.confirmed, who: "采购经理", go: goRFQ },
    { t: "生成模拟合同", d: "定标后点击「生成模拟合同」，合同金额按已确认的综合采购成本生成。", ok: done.contract, who: "采购专员", go: goRFQ },
    { t: "AI 对合同进行风险审查", d: "在合同详情页点击「AI 合同审查」，逐项确认风险并定位对应条款。", ok: done.reviewed, who: "采购专员", go: goContract },
    { t: "相关角色完成合同审核", d: "依次由采购经理、法务人员、集团管理人员完成审核。", ok: done.signed, who: "采购经理 / 法务 / 集团管理人员", go: goApprovals },
    { t: "驾驶舱数据同步更新", d: "返回工作台，查看采购金额、合同执行中、风险预警等指标同步变化。", ok: done.signed, who: "集团管理人员", go: goDashboard },
  ];
  const doneCount = steps.filter((s) => s.ok).length;

  return (
    <div>
      <PageHeader title="产品演示导览" desc="成都某工程项目商品混凝土采购：C40、2000m³、7 天交付、3 家供应商。所有企业、人员、报价与记录均为虚构模拟数据。" actions={<DemoTag />} />
      <Panel title={`演示进度 ${doneCount} / ${steps.length}`} className="mb-4">
        <div className="h-2 w-full rounded-full bg-muted"><div className="h-2 rounded-full bg-brand transition-all" style={{ width: `${(doneCount / steps.length) * 100}%` }} /></div>
        <p className="mt-2 text-xs text-muted-foreground">进度按当前演示数据实时计算。可在页脚「重置演示数据」后从头演示。</p>
      </Panel>
      <div className="grid gap-3 md:grid-cols-2">
        {steps.map((s, i) => (
          <div key={i} className={cn("flex gap-3 rounded-md border bg-card p-3", s.ok && "border-success/40")}>
            <span className="mt-0.5 shrink-0 text-muted-foreground">{s.ok ? <CheckCircle2 className="size-5 text-success" /> : <Circle className="size-5" />}</span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-foreground">第 {i + 1} 步 · {s.t}</span>
                <span className="rounded-sm bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">{s.who}</span>
                {s.ok && <StatusBadge status="已完成" />}
              </div>
              <p className="mt-1 text-xs leading-6 text-muted-foreground">{s.d}</p>
              <button onClick={s.go} className="mt-1.5 inline-flex items-center gap-1 text-xs text-brand hover:underline">前往操作 <ArrowRight className="size-3" /></button>
            </div>
          </div>
        ))}
      </div>
      <Panel title="三组预置报价（模拟）" className="mt-4">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead><tr>{["供应商", "含税单价", "税率", "运输费用", "装卸费用", "付款条件", "交付周期", "技术偏差"].map((h) => <th key={h} className="whitespace-nowrap border-b bg-muted px-3 py-2 text-left text-xs font-medium text-muted-foreground">{h}</th>)}</tr></thead>
            <tbody>
              {[
                ["成都华建建材有限公司", 485, "9%", 18000, 4000, "月结 60 天", "7 天", "无偏差"],
                ["四川宏远混凝土有限公司", 468, "9%", 36000, 6000, "预付 30%，到货付清", "10 天", "交付周期超出 7 天要求"],
                ["成都兴业新材料有限公司", 472, "3%（小规模）", 20000, 5000, "月结 90 天", "7 天", "坍落度低于泵送要求"],
              ].map((r, i) => (
                <tr key={i} className="hover:bg-muted/60">{r.map((c, j) => <td key={j} className="whitespace-nowrap border-b px-3 py-2 text-sm">{typeof c === "number" ? "¥" + c.toLocaleString("zh-CN") : c}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">综合采购成本 = 含税单价 × 2000 + 运输费用 + 装卸费用；系统按同一口径换算，最低报价不等于最佳供应商。</p>
      </Panel>
    </div>
  );
}
