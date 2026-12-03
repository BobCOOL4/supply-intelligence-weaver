import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Bot, FilePlus2, FileSearch, Scale, Truck, ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useDB, currentUser } from "@/lib/demo/store";
import { roleLabel } from "@/lib/demo/roles";
import { prTotal, quoteCost, fmtMoney } from "@/lib/demo/calc";
import { pageHead } from "@/lib/demo/head";
import { DemoTag, Panel, StatusBadge, RiskBadge } from "@/components/biz/common";
import { SpendChart, DonutChart, HBarChart, TrendChart, Spark } from "@/components/biz/charts";
import { openAssistant } from "@/components/biz/shell";

export const Route = createFileRoute("/_app/dashboard")({
  head: () => pageHead("供应链运营驾驶舱", "采购需求、询价、供应商、合同与风险的实时运营总览。"),
  component: Dashboard,
});

function Dashboard() {
  const db = useDB();
  const user = currentUser(db);
  const navigate = useNavigate();
  const recentFrom = "2026-11-27";
  const m = db.monthly;
  const cur = m[m.length - 1];
  const prev = m[m.length - 2];
  const pendingQuotes = db.rfqs.filter((r) => r.status === "比价中").reduce((a, r) => a + r.quotations.length, 0);
  const riskCount = db.risks.length + db.contracts.filter((c) => c.reviewed && c.risk === "高" && !db.risks.some((r) => r.target === c.code)).length;
  const kpis = [
    { label: "采购需求总数", value: db.requests.length, sub: `近7日新增 ${db.requests.filter((r) => r.createdAt >= recentFrom).length}`, to: "/requests" },
    { label: "待审批采购需求", value: db.requests.filter((r) => r.status === "审批中").length, sub: "需项目负责人/采购经理处理", to: "/approvals" },
    { label: "询价执行中", value: db.rfqs.filter((r) => ["草稿", "报价中", "比价中", "待确认"].includes(r.status)).length, sub: `已定标 ${db.rfqs.filter((r) => r.status === "已定标").length}`, to: "/rfq" },
    { label: "待审核报价", value: pendingQuotes, sub: "比价中询价单的报价", to: "/rfq" },
    { label: "合作供应商数量", value: db.suppliers.filter((s) => s.coopStatus === "合作中").length, sub: `待准入 ${db.suppliers.filter((s) => s.coopStatus === "待准入").length}`, to: "/suppliers" },
    { label: "合同执行中", value: db.contracts.filter((c) => c.status === "执行中").length, sub: `审核中 ${db.contracts.filter((c) => c.status === "审核中").length}`, to: "/contracts" },
    { label: "采购风险预警", value: riskCount, sub: `高风险 ${db.risks.filter((r) => r.level === "高").length}`, to: "/analytics" },
    { label: "本月采购金额", value: `${cur?.amount ?? 0}`, unit: "万元", sub: `上月 ${prev?.amount ?? 0} 万元（月初累计）`, to: "/analytics", spark: m.map((x) => x.amount) },
  ];
  const byCat = Object.entries(db.requests.reduce<Record<string, number>>((a, r) => ((a[r.category] = (a[r.category] ?? 0) + Math.round(prTotal(r.items) / 10000)), a), {})).map(([name, value]) => ({ name, value }));
  const byRegion = Object.entries(db.suppliers.reduce<Record<string, number>>((a, s) => ((a[s.city] = (a[s.city] ?? 0) + 1), a), {})).map(([name, value]) => ({ name, value }));
  const statuses = ["草稿", "审批中", "已批准", "询价中", "已定标", "已签合同", "已驳回"];
  const byStatus = statuses.map((s) => ({ name: s, value: db.requests.filter((r) => r.status === s).length }));
  const perf = [...db.suppliers].sort((a, b) => b.rating - a.rating).slice(0, 6).map((s) => ({ name: s.name.replace(/有限公司|股份有限公司/, ""), value: s.rating }));
  const quotes = db.rfqs.flatMap((r) => r.quotations.map((q) => ({ r, q }))).sort((a, b) => b.q.submittedAt.localeCompare(a.q.submittedAt)).slice(0, 5);
  const todo = db.approvals.filter((a) => a.status === "审批中");

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 rounded-md border bg-card px-4 py-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-lg font-semibold text-foreground">您好，{user?.name}（{user ? roleLabel(user.role) : ""}）</h1>
          <p className="mt-0.5 text-xs text-muted-foreground">当前组织：Atlas Meridian Holdings 集团 · 当前项目：全部项目 · 统计周期：2026-06 至今 · 数据随业务操作实时更新</p>
        </div>
        <DemoTag />
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {kpis.map((k) => (
          <Link key={k.label} to={k.to} className="group rounded-md border bg-card p-3.5 transition-colors hover:border-brand">
            <div className="flex items-center justify-between text-xs text-muted-foreground">{k.label}<ArrowUpRight className="size-3.5 opacity-0 group-hover:opacity-100" /></div>
            <div className="mt-1.5 flex items-end justify-between">
              <div className="text-2xl font-semibold text-foreground">{k.value}<span className="ml-1 text-xs font-normal text-muted-foreground">{k.unit}</span></div>
              {k.spark && <Spark values={k.spark} />}
            </div>
            <div className="mt-1 truncate text-xs text-muted-foreground">{k.sub}</div>
          </Link>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Panel title="月度采购金额趋势（万元）" className="xl:col-span-2"><SpendChart data={m} /></Panel>
        <Panel title="采购需求分类分布（预算 万元）"><DonutChart data={byCat} unit=" 万元" onClick={() => navigate({ to: "/requests" })} /></Panel>
        <Panel title="供应商区域分布"><DonutChart data={byRegion} unit=" 家" onClick={() => navigate({ to: "/suppliers" })} /></Panel>
        <Panel title="采购流程状态分布"><HBarChart data={byStatus} unit=" 条" onClick={() => navigate({ to: "/requests" })} /></Panel>
        <Panel title="供应商履约表现（综合评分）"><HBarChart data={perf} color="var(--chart-5)" /></Panel>
        <Panel title="采购成本趋势（综合单位成本指数，6月=100）" className="xl:col-span-2"><TrendChart data={m.map((x) => ({ x: x.month.slice(5) + "月", cost: x.cost }))} lines={[{ key: "cost", name: "成本指数" }]} height={200} /></Panel>
        <Panel title="快捷操作">
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" asChild><Link to="/requests/new"><FilePlus2 /> 创建采购需求</Link></Button>
            <Button variant="outline" asChild><Link to="/rfq/new"><Scale /> 发起询价</Link></Button>
            <Button variant="outline" asChild><Link to="/suppliers"><Truck /> 查看供应商</Link></Button>
            <Button variant="outline" asChild><Link to="/contracts"><FileSearch /> 审核合同</Link></Button>
            <Button className="col-span-2" onClick={openAssistant}><Bot /> 打开 AI 助手</Button>
          </div>
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
        <Panel title="最新采购需求" extra={<Link to="/requests" className="text-xs text-brand">全部</Link>} bodyClass="p-0">
          {db.requests.slice(0, 5).map((r) => (
            <Link key={r.id} to="/requests/$id" params={{ id: r.id }} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b px-4 py-2 text-sm last:border-0 hover:bg-muted">
              <span className="truncate">{r.title}</span><StatusBadge status={r.status} />
            </Link>
          ))}
        </Panel>
        <Panel title="最新供应商报价" bodyClass="p-0">
          {quotes.length === 0 && <div className="p-4 text-sm text-muted-foreground">暂无报价</div>}
          {quotes.map(({ r, q }) => (
            <Link key={q.id} to="/rfq/$id" params={{ id: r.id }} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 border-b px-4 py-2 text-sm last:border-0 hover:bg-muted">
              <span className="truncate">{db.suppliers.find((s) => s.id === q.supplierId)?.name}</span>
              <span className="text-muted-foreground">{fmtMoney(quoteCost(q).total)}</span>
            </Link>
          ))}
        </Panel>
        <Panel title="待处理审批" extra={<Link to="/approvals" className="text-xs text-brand">审批中心</Link>} bodyClass="p-0">
          {todo.length === 0 && <div className="p-4 text-sm text-muted-foreground">暂无待处理审批</div>}
          {todo.slice(0, 5).map((a) => (
            <Link key={a.id} to="/approvals" className="block border-b px-4 py-2 text-sm last:border-0 hover:bg-muted">
              <div className="truncate">{a.title}</div>
              <div className="text-xs text-muted-foreground">{a.type} · 当前节点：{a.nodes[a.current]?.name}（{roleLabel(a.nodes[a.current]?.role ?? "system")}）</div>
            </Link>
          ))}
        </Panel>
        <Panel title="合同风险提醒" bodyClass="p-0">
          {db.contracts.filter((c) => c.risk === "高" || c.risk === "中").map((c) => (
            <Link key={c.id} to="/contracts/$id" params={{ id: c.id }} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 border-b px-4 py-2 text-sm last:border-0 hover:bg-muted">
              <span className="truncate">{c.name}</span><RiskBadge level={c.risk} />
            </Link>
          ))}
          {db.risks.filter((r) => r.type === "合同风险").map((r) => <div key={r.id} className="border-b px-4 py-2 text-xs text-muted-foreground last:border-0">{r.target}：{r.desc}</div>)}
        </Panel>
        <Panel title="系统业务操作记录" className="lg:col-span-2" bodyClass="p-0">
          {db.audit.slice(0, 6).map((l) => (
            <div key={l.id} className="grid grid-cols-[120px_minmax(0,1fr)] gap-2 border-b px-4 py-2 text-sm last:border-0">
              <span className="text-xs text-muted-foreground">{l.at}</span>
              <span className="truncate">{l.user}（{l.role}）· {l.module} · {l.action}</span>
            </div>
          ))}
        </Panel>
      </div>
    </div>
  );
}
