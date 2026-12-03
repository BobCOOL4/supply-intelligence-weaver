import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useDB } from "@/lib/demo/store";
import { fmtMoney, prTotal } from "@/lib/demo/calc";
import { pageHead } from "@/lib/demo/head";
import { PageHeader, Panel, DemoTag } from "@/components/biz/common";
import { SpendChart, DonutChart, HBarChart, TrendChart } from "@/components/biz/charts";

export const Route = createFileRoute("/_app/analytics/")({
  head: () => pageHead("数据分析中心", "采购、供应商、成本与风险的管理层分析工作台。"),
  component: Analytics,
});

function Analytics() {
  const db = useDB();
  const navigate = useNavigate();
  const total = db.requests.reduce((a, r) => a + prTotal(r.items), 0);
  const byCat = Object.entries(db.requests.reduce<Record<string, number>>((a, r) => ((a[r.category] = (a[r.category] ?? 0) + Math.round(prTotal(r.items) / 10000)), a), {})).map(([name, value]) => ({ name, value }));
  const byProject = db.projects.map((p) => ({ name: p.name.replace(/项目$/, ""), value: Math.round(db.requests.filter((r) => r.projectId === p.id).reduce((a, r) => a + prTotal(r.items), 0) / 10000) })).sort((a, b) => b.value - a.value);
  const byRegion = Object.entries(db.suppliers.reduce<Record<string, number>>((a, s) => ((a[s.region] = (a[s.region] ?? 0) + 1), a), {})).map(([name, value]) => ({ name, value }));
  const byCoop = db.suppliers.map((s) => ({ name: s.name.replace(/有限公司|股份有限公司/, ""), value: Math.round(s.history.reduce((a, h) => a + h.amount, 0) / 10000) })).sort((a, b) => b.value - a.value).slice(0, 6);
  const riskByType = ["资质风险", "合同风险", "报价异常", "交付风险", "审批超时", "质量异常"].map((t) => ({ name: t, value: db.risks.filter((r) => r.type === t).length }));
  const perf = db.suppliers.map((s) => ({ name: s.name.replace(/有限公司|股份有限公司/, ""), value: s.rating })).sort((a, b) => b.value - a.value);
  const priceTrend = db.monthly.map((m) => ({ x: m.month.slice(5) + "月", 综合单位成本指数: m.cost }));
  const catPrice = ["混凝土", "钢材", "水泥"].map((c) => ({ name: c, value: Math.round(db.requests.filter((r) => r.category === c).reduce((a, r) => a + (r.items[0]?.price ?? 0), 0) / Math.max(1, db.requests.filter((r) => r.category === c).length)) }));
  const diff = db.rfqs.filter((r) => r.quotations.length >= 2).map((r) => ({ name: r.code, value: Math.round((Math.max(...r.quotations.map((q) => q.unitPrice)) - Math.min(...r.quotations.map((q) => q.unitPrice))) * (r.quotations[0]?.qty ?? 1)) }));

  const KPI = ({ label, value, sub, onClick }: { label: string; value: string | number; sub?: string; onClick?: () => void }) => (
    <div className={"rounded-md border bg-card p-3" + (onClick ? " cursor-pointer hover:border-brand" : "")} onClick={onClick}>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-1 text-2xl font-semibold text-foreground">{value}</div>
      {sub && <div className="mt-0.5 text-xs text-muted-foreground">{sub}</div>}
    </div>
  );

  return (
    <div>
      <PageHeader title="数据分析中心" desc="管理层分析工作台：图表可点击进入对应业务详情。" actions={<DemoTag />} />
      <Tabs defaultValue="purchase">
        <TabsList>
          <TabsTrigger value="purchase">采购分析</TabsTrigger>
          <TabsTrigger value="supplier">供应商分析</TabsTrigger>
          <TabsTrigger value="cost">成本分析</TabsTrigger>
          <TabsTrigger value="risk">风险分析</TabsTrigger>
        </TabsList>
        <TabsContent value="purchase" className="mt-4 space-y-4">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <KPI label="采购总金额（预算口径）" value={fmtMoney(total)} sub="含全部采购需求" onClick={() => navigate({ to: "/requests" })} />
            <KPI label="采购需求数量" value={db.requests.length} onClick={() => navigate({ to: "/requests" })} />
            <KPI label="本月采购金额" value={`${db.monthly[db.monthly.length - 1]?.amount ?? 0} 万元`} onClick={() => navigate({ to: "/dashboard" })} />
            <KPI label="预算执行率" value={`${Math.round((db.monthly.reduce((a, m) => a + m.amount, 0) / Math.max(1, db.monthly.reduce((a, m) => a + m.budget, 0))) * 100)}%`} sub="近 7 个月累计" />
          </div>
          <div className="grid gap-4 xl:grid-cols-3">
            <Panel title="月度采购趋势（万元）" className="xl:col-span-2"><SpendChart data={db.monthly} /></Panel>
            <Panel title="采购品类分布（预算 万元）"><DonutChart data={byCat} unit=" 万元" onClick={() => navigate({ to: "/requests" })} /></Panel>
            <Panel title="项目采购金额排名（万元）" className="xl:col-span-2"><HBarChart data={byProject} unit=" 万元" onClick={() => navigate({ to: "/requests" })} /></Panel>
            <Panel title="预算执行对比（万元）">
              <div className="space-y-2">
                {db.monthly.slice(-4).map((m) => (
                  <div key={m.month} className="text-xs">
                    <div className="flex justify-between text-muted-foreground"><span>{m.month}</span><span>{m.amount} / {m.budget}</span></div>
                    <div className="mt-1 h-2 rounded-full bg-muted"><div className={"h-2 rounded-full " + (m.amount > m.budget ? "bg-warning" : "bg-brand")} style={{ width: `${Math.min(100, (m.amount / m.budget) * 100)}%` }} /></div>
                  </div>
                ))}
              </div>
            </Panel>
          </div>
        </TabsContent>
        <TabsContent value="supplier" className="mt-4 space-y-4">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <KPI label="供应商总数" value={db.suppliers.length} onClick={() => navigate({ to: "/suppliers" })} />
            <KPI label="有效供应商" value={db.suppliers.filter((s) => s.qualStatus === "有效" && s.coopStatus === "合作中").length} onClick={() => navigate({ to: "/suppliers" })} />
            <KPI label="资质异常供应商" value={db.suppliers.filter((s) => s.qualStatus !== "有效").length} onClick={() => navigate({ to: "/suppliers" })} />
            <KPI label="履约异常" value={db.suppliers.filter((s) => s.perf === "异常").length} onClick={() => navigate({ to: "/suppliers" })} />
          </div>
          <div className="grid gap-4 xl:grid-cols-3">
            <Panel title="供应商区域分布"><DonutChart data={byRegion} unit=" 家" onClick={() => navigate({ to: "/suppliers" })} /></Panel>
            <Panel title="供应商合作金额排名（万元）" className="xl:col-span-2"><HBarChart data={byCoop} unit=" 万元" onClick={() => navigate({ to: "/suppliers" })} /></Panel>
            <Panel title="供应商履约评分" className="xl:col-span-3"><HBarChart data={perf} color="var(--chart-5)" onClick={() => navigate({ to: "/suppliers" })} /></Panel>
          </div>
        </TabsContent>
        <TabsContent value="cost" className="mt-4 space-y-4">
          <div className="grid gap-4 xl:grid-cols-2">
            <Panel title="采购成本趋势（综合单位成本指数，6月=100）"><TrendChart data={priceTrend} lines={[{ key: "综合单位成本指数", name: "成本指数" }]} /></Panel>
            <Panel title="物资类别平均单价（元）"><HBarChart data={catPrice} unit=" 元" color="var(--chart-4)" onClick={() => navigate({ to: "/requests" })} /></Panel>
            <Panel title="同类物资报价差异（元，本轮询价）"><HBarChart data={diff} unit=" 元" color="var(--chart-2)" onClick={() => navigate({ to: "/rfq" })} /></Panel>
            <Panel title="预算与实际采购对比（万元）">
              <div className="space-y-2 text-sm">
                {db.monthly.slice(-5).map((m) => (
                  <div key={m.month} className="grid grid-cols-[70px_minmax(0,1fr)_90px] items-center gap-2">
                    <span className="text-muted-foreground">{m.month}</span>
                    <div className="h-4 rounded-sm bg-muted"><div className="h-4 rounded-sm bg-brand" style={{ width: `${Math.min(100, (m.amount / m.budget) * 100)}%` }} /></div>
                    <span className="text-right text-xs text-muted-foreground">{m.amount} / {m.budget}</span>
                  </div>
                ))}
              </div>
            </Panel>
          </div>
          <p className="text-xs text-muted-foreground">说明：以上成本与价格数据均为模拟数据；无历史数据的项目显示为“暂无可用历史价格数据”，系统不编造市场价格。</p>
        </TabsContent>
        <TabsContent value="risk" className="mt-4 space-y-4">
          <div className="grid gap-4 xl:grid-cols-2">
            <Panel title="风险类型分布"><HBarChart data={riskByType} unit=" 项" color="var(--destructive)" onClick={(t) => { const r = db.risks.find((x) => x.type === t); if (r) navigate({ to: r.link }); else toast.info("该类型暂无风险记录"); }} /></Panel>
            <Panel title="风险清单（点击进入业务详情）" bodyClass="p-0">
              {db.risks.map((r) => (
                <button key={r.id} onClick={() => navigate({ to: r.link })} className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b px-4 py-2.5 text-left text-sm last:border-0 hover:bg-muted">
                  <span className="min-w-0"><span className="block truncate">{r.target}</span><span className="block truncate text-xs text-muted-foreground">{r.type} · {r.desc} · {r.at}</span></span>
                  <span className={"shrink-0 rounded-sm border px-1.5 py-0.5 text-xs " + (r.level === "高" ? "border-destructive/20 bg-danger-soft text-destructive" : r.level === "中" ? "border-warning/25 bg-warning-soft text-warning" : "border-border bg-muted text-muted-foreground")}>{r.level}</span>
                </button>
              ))}
            </Panel>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
