import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useDB, currentUser, actions } from "@/lib/demo/store";
import { can, roleLabel } from "@/lib/demo/roles";
import { fmtMoney, quoteCost } from "@/lib/demo/calc";
import { analyzeQuotes, parseQuoteFile, historyPrices } from "@/lib/demo/ai";
import { pageHead } from "@/lib/demo/head";
import type { SupplierQuotation } from "@/lib/demo/types";
import { PageHeader, Panel, Field, StatusBadge, inputCls, Select, Empty, Steps, Confirm, DemoTag } from "@/components/biz/common";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/rfq/$id")({
  head: () => pageHead("询价单详情", "供应商报价、报价结构化解析、同口径比价与 AI 分析。"),
  component: RFQDetail,
});

const blank = (supplierId: string, qty: number): Omit<SupplierQuotation, "id" | "submittedAt"> => ({
  supplierId, unitPrice: 0, qty, taxRate: 0.09, freight: 0, handling: 0, payment: "月结 60 天", days: 7, validity: "2026-12-31", deviation: "无偏差", note: "", source: "人工录入",
});

function RFQDetail() {
  const { id } = Route.useParams();
  const db = useDB();
  const user = currentUser(db);
  const navigate = useNavigate();
  const rfq = db.rfqs.find((r) => r.id === id);
  const pr = db.requests.find((r) => r.id === rfq?.prId);
  const [tab, setTab] = useState("quote");
  const [sort, setSort] = useState<"total" | "days">("total");
  const [detail, setDetail] = useState<SupplierQuotation | null>(null);
  const [confirmRec, setConfirmRec] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [parsed, setParsed] = useState<{ fileName: string; fields: { key: string; label: string; value: string; confidence: number }[] } | null>(null);
  const [form, setForm] = useState(() => blank(rfq?.supplierIds[0] ?? "", pr?.items[0]?.qty ?? 0));
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));

  if (!rfq || !pr) return <Empty text="未找到该询价单" />;
  const canManage = can(user?.role, "rfq.manage");
  const rows = [...rfq.quotations].map((q) => ({ q, c: quoteCost(q), s: db.suppliers.find((x) => x.id === q.supplierId) }))
    .sort((a, b) => (sort === "total" ? a.c.total - b.c.total : a.q.days - b.q.days));
  const analysis = analyzeQuotes(rfq, pr, db);
  const hist = historyPrices(db, pr.items[0]?.name ?? "", pr.items[0]?.spec ?? "");
  const approval = db.approvals.filter((a) => a.bizId === rfq.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  const contract = db.contracts.find((c) => c.rfqId === rfq.id);
  const steps = [
    { name: "创建询价", status: "已通过" },
    { name: "邀请供应商", status: rfq.invited ? "已通过" : "待处理" },
    { name: "供应商报价", status: rfq.quotations.length ? "已通过" : "待处理" },
    { name: "报价结构化", status: rfq.quotations.some((q) => q.source === "AI解析") ? "已通过" : "待处理" },
    { name: "同口径比价", status: rfq.quotations.length >= 2 ? "已通过" : "待处理" },
    { name: "AI 分析", status: rfq.analyzed ? "已通过" : "待处理" },
    { name: "人工确认建议", status: rfq.recommendation ? (rfq.status === "已定标" ? "已通过" : "处理中") : "待处理" },
    { name: "生成合同", status: contract ? "已通过" : "待处理" },
  ];

  const submitQuote = () => {
    if (!form.supplierId) { toast.error("请选择供应商"); return; }
    if (!form.unitPrice || !form.qty) { toast.error("请填写报价单价与数量"); return; }
    actions.addQuotation(rfq.id, form);
    toast.success("报价已录入");
    setForm(blank(form.supplierId, form.qty));
  };
  const onFile = (name: string) => {
    if (!name) return;
    const p = parseQuoteFile(name, form.supplierId, db, form.qty);
    setParsed(p);
    toast.info("AI 报价解析完成，请人工确认低置信字段");
  };
  const applyParsed = () => {
    if (!parsed) return;
    const g = (k: string) => parsed.fields.find((f) => f.key === k)?.value ?? "";
    actions.addQuotation(rfq.id, {
      supplierId: form.supplierId, unitPrice: Number(g("unitPrice")) || 0, qty: Number(g("qty")) || form.qty, taxRate: Number(g("taxRate")) || 0,
      freight: Number(g("freight")) || 0, handling: Number(g("handling")) || 0, payment: g("payment"), days: Number(g("days")) || 0,
      validity: "2026-12-31", deviation: "无偏差", note: `由报价文件 ${parsed.fileName} 解析，已人工确认`, source: "AI解析",
      confidence: Object.fromEntries(parsed.fields.map((f) => [f.key, f.confidence])),
    });
    setParsed(null);
    toast.success("报价已写入（来源：AI 解析 + 人工确认）");
    setTab("compare");
  };
  const recommend = () => {
    if (!analysis?.suggestedId) { toast.error("暂无满足要求的报价"); return; }
    actions.recommend(rfq.id, analysis.suggestedId, analysis.suggestion);
    setConfirmRec(false);
    toast.success("采购建议已提交采购经理确认");
  };

  return (
    <div>
      <PageHeader title={`${rfq.code} · ${pr.title}`} desc={`${db.projects.find((p) => p.id === pr.projectId)?.name} · 截止 ${rfq.deadline} · 已报价 ${rfq.quotations.length}/${rfq.supplierIds.length}`}
        actions={<>
          <Button variant="outline" asChild><Link to="/rfq">返回列表</Link></Button>
          {!rfq.invited && canManage && <Button onClick={() => { actions.sendInvites(rfq.id); toast.success("询价邀请已发送（模拟）"); }}>发送询价邀请</Button>}
          {rfq.invited && rfq.status === "报价中" && canManage && <Confirm title="结束询价？" desc="结束报价收集，进入比价阶段。" onConfirm={() => { actions.closeQuoting(rfq.id); toast.success("已结束询价"); }} trigger={<Button variant="outline">结束询价</Button>} />}
          {rfq.status === "已定标" && !contract && canManage && <Button onClick={() => { const cid = actions.generateContract(rfq.id); if (cid) { toast.success("合同草稿已生成"); navigate({ to: "/contracts/$id", params: { id: cid } }); } }}>生成模拟合同</Button>}
        </>} />
      <Panel title="询价业务闭环" className="mb-4"><Steps steps={steps} current={steps.findIndex((s) => s.status !== "已通过")} /></Panel>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <StatusBadge status={rfq.status} />
        <DemoTag />
        <span className="text-xs text-muted-foreground">当前角色：{roleLabel(user?.role ?? "viewer")}</span>
      </div>
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="quote">供应商报价</TabsTrigger>
          <TabsTrigger value="parse">AI 报价结构化</TabsTrigger>
          <TabsTrigger value="compare">同口径比价</TabsTrigger>
          <TabsTrigger value="ai">AI 比价分析</TabsTrigger>
        </TabsList>
        <TabsContent value="quote" className="mt-3 space-y-4">
          <Panel title="报价录入" extra={<span className="text-xs text-muted-foreground">演示：模拟供应商提交报价</span>}>
            <div className="grid gap-2 sm:grid-cols-4">
              <Field label="供应商 *"><Select value={form.supplierId} onChange={(v) => set("supplierId", v)} options={rfq.supplierIds.map((s) => ({ value: s, label: db.suppliers.find((x) => x.id === s)?.name ?? s }))} /></Field>
              <Field label="报价单价（含税）*"><input type="number" value={form.unitPrice || ""} onChange={(e) => set("unitPrice", Number(e.target.value))} className={inputCls} /></Field>
              <Field label="数量 *"><input type="number" value={form.qty || ""} onChange={(e) => set("qty", Number(e.target.value))} className={inputCls} /></Field>
              <Field label="税率"><Select value={String(form.taxRate)} onChange={(v) => set("taxRate", Number(v))} options={[{ value: "0.13", label: "13%" }, { value: "0.09", label: "9%" }, { value: "0.03", label: "3%（小规模）" }, { value: "0", label: "免税" }]} /></Field>
              <Field label="运输费用"><input type="number" value={form.freight || ""} onChange={(e) => set("freight", Number(e.target.value))} className={inputCls} /></Field>
              <Field label="装卸费用"><input type="number" value={form.handling || ""} onChange={(e) => set("handling", Number(e.target.value))} className={inputCls} /></Field>
              <Field label="付款条件"><Select value={form.payment} onChange={(v) => set("payment", v)} options={["月结 30 天", "月结 60 天", "月结 90 天", "预付 30%，到货付清", "货到验收后 30 天付 95%"]} /></Field>
              <Field label="交付周期（天）"><input type="number" value={form.days || ""} onChange={(e) => set("days", Number(e.target.value))} className={inputCls} /></Field>
              <Field label="报价有效期"><input type="date" value={form.validity} onChange={(e) => set("validity", e.target.value)} className={inputCls} /></Field>
              <div className="sm:col-span-2"><Field label="技术偏差说明"><input value={form.deviation} onChange={(e) => set("deviation", e.target.value)} className={inputCls} /></Field></div>
              <div className="sm:col-span-2"><Field label="附加说明"><input value={form.note} onChange={(e) => set("note", e.target.value)} className={inputCls} /></Field></div>
            </div>
            <Button className="mt-3" onClick={submitQuote} disabled={!canManage}>提交报价</Button>
          </Panel>
          <Panel title="已收报价" bodyClass="p-0">
            {rfq.quotations.length === 0 ? <Empty text="暂无报价" /> : rfq.quotations.map((q) => {
              const c = quoteCost(q);
              return (
                <div key={q.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b px-4 py-2.5 text-sm last:border-0">
                  <div className="min-w-0">
                    <div className="truncate font-medium">{db.suppliers.find((s) => s.id === q.supplierId)?.name}</div>
                    <div className="truncate text-xs text-muted-foreground">含税单价 {fmtMoney(q.unitPrice)} × {q.qty} + 运输 {fmtMoney(q.freight)} + 装卸 {fmtMoney(q.handling)} = 综合成本 {fmtMoney(c.total)} · {q.source}</div>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => setDetail(q)}>报价详情</Button>
                </div>
              );
            })}
          </Panel>
        </TabsContent>
        <TabsContent value="parse" className="mt-3">
          <Panel title="AI 报价结构化解析" extra={<span className="rounded-sm border border-info/25 bg-info-soft px-1.5 py-0.5 text-[11px] text-info">能力模拟</span>}>
            <p className="text-xs text-muted-foreground">模拟上传报价文件，AI 提取关键字段并给出置信度；置信度低于 80% 的字段必须人工确认后方可写入。</p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Field label="对应供应商"><Select value={form.supplierId} onChange={(v) => set("supplierId", v)} options={rfq.supplierIds.map((s) => ({ value: s, label: db.suppliers.find((x) => x.id === s)?.name ?? s }))} /></Field>
              <input ref={fileRef} type="file" className="hidden" onChange={(e) => onFile(e.target.files?.[0]?.name ?? "")} />
              <Button variant="outline" onClick={() => fileRef.current?.click()}>选择报价文件（模拟）</Button>
              <Button variant="outline" onClick={() => onFile(`报价单-${db.suppliers.find((s) => s.id === form.supplierId)?.name ?? ""}.pdf`)}>使用演示报价文件</Button>
            </div>
            {parsed && (
              <div className="mt-4">
                <div className="text-sm font-medium">识别结果：{parsed.fileName}</div>
                <div className="mt-2 rounded-md border">
                  {parsed.fields.map((f) => (
                    <div key={f.key} className="flex items-center gap-2 border-b px-3 py-1.5 text-sm last:border-0">
                      <span className="w-28 shrink-0 text-xs text-muted-foreground">{f.label}</span>
                      <input value={f.value} onChange={(e) => setParsed({ ...parsed, fields: parsed.fields.map((x) => (x.key === f.key ? { ...x, value: e.target.value, confidence: 1 } : x)) })} className="min-w-0 flex-1 bg-transparent outline-hidden" />
                      <span className={cn("shrink-0 text-[11px]", f.confidence < 0.8 ? "font-medium text-warning" : "text-muted-foreground")}>
                        置信度 {(f.confidence * 100).toFixed(0)}%{f.confidence < 0.8 && " · 需人工确认"}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="mt-3 flex gap-2">
                  <Button onClick={applyParsed} disabled={!canManage}>确认无误，写入报价</Button>
                  <Button variant="outline" onClick={() => setParsed(null)}>放弃</Button>
                </div>
              </div>
            )}
          </Panel>
        </TabsContent>
        <TabsContent value="compare" className="mt-3">
          <Panel title="同口径比价表" extra={<Select value={sort} onChange={(v) => setSort(v as "total" | "days")} options={[{ value: "total", label: "按综合成本排序" }, { value: "days", label: "按交付周期排序" }]} className="h-8 w-44" aria-label="排序方式" />}>
            {rows.length === 0 ? <Empty text="暂无报价，无法比价" /> : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse">
                  <thead><tr>{["供应商", "含税单价", "不含税单价", "货物含税金额", "运输+装卸", "综合采购成本", "综合单位成本", "付款条件", "交付周期", "规格/质量偏差", "操作"].map((h) => <th key={h} className="whitespace-nowrap border-b bg-muted px-3 py-2 text-left text-xs font-medium text-muted-foreground">{h}</th>)}</tr></thead>
                  <tbody>
                    {rows.map(({ q, c, s }, i) => (
                      <tr key={q.id} className={cn("hover:bg-muted/60", i === 0 && sort === "total" && "bg-accent/60")}>
                        <td className="whitespace-nowrap border-b px-3 py-2.5 text-sm font-medium">{s?.name}</td>
                        <td className="whitespace-nowrap border-b px-3 py-2.5 text-sm">{fmtMoney(c.taxIncUnit)}</td>
                        <td className="whitespace-nowrap border-b px-3 py-2.5 text-sm">{fmtMoney(c.exTaxUnit)}</td>
                        <td className="whitespace-nowrap border-b px-3 py-2.5 text-sm">{fmtMoney(c.goodsExTax)}</td>
                        <td className="whitespace-nowrap border-b px-3 py-2.5 text-sm">{fmtMoney(c.extra)}</td>
                        <td className="whitespace-nowrap border-b px-3 py-2.5 text-sm font-semibold text-foreground">{fmtMoney(c.total)}</td>
                        <td className="whitespace-nowrap border-b px-3 py-2.5 text-sm">{fmtMoney(c.compositeUnit)}/{pr.items[0]?.unit}</td>
                        <td className="whitespace-nowrap border-b px-3 py-2.5 text-sm">{q.payment}</td>
                        <td className="whitespace-nowrap border-b px-3 py-2.5 text-sm">{q.days} 天</td>
                        <td className="whitespace-nowrap border-b px-3 py-2.5 text-sm text-muted-foreground">{/无/.test(q.deviation) ? "无" : q.deviation}</td>
                        <td className="whitespace-nowrap border-b px-3 py-2.5"><Button variant="outline" size="sm" onClick={() => setDetail(q)}>详情</Button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="mt-3 text-xs font-medium text-warning">最低报价不等于最佳供应商：请同时核对不含税口径、规格偏差、交付能力与付款条件。</p>
          </Panel>
          <Panel title="历史价格参考" className="mt-4">
            {hist.length === 0 ? <div className="text-sm text-muted-foreground">暂无可用历史价格数据</div> : (
              <ul className="space-y-1.5 text-sm">
                {hist.map((h, i) => <li key={i} className="text-muted-foreground">· {h.date} {h.supplier} {h.spec} 成交单价 {fmtMoney(h.unitPrice)}（{h.project}）</li>)}
              </ul>
            )}
          </Panel>
        </TabsContent>
        <TabsContent value="ai" className="mt-3">
          <Panel title="AI 比价分析" extra={<span className="rounded-sm border border-info/25 bg-info-soft px-1.5 py-0.5 text-[11px] text-info">能力模拟</span>}>
            {!rfq.analyzed && (
              <div className="flex flex-wrap items-center gap-2">
                <Button onClick={() => { actions.markAnalyzed(rfq.id); toast.success("AI 分析完成"); }}>AI 分析报价</Button>
                <span className="text-xs text-muted-foreground">分析仅基于本询价单与系统内模拟数据，不接入外部市场价格。</span>
              </div>
            )}
            {rfq.analyzed && analysis && (
              <div className="space-y-3">
                {analysis.sections.map((sec) => (
                  <div key={sec.title} className="rounded-md border">
                    <div className="border-b bg-muted px-3 py-1.5 text-sm font-semibold">{sec.title}</div>
                    <ul className="space-y-1 px-3 py-2 text-sm">
                      {sec.findings.map((f, i) => <li key={i} className="text-foreground">· {f}</li>)}
                    </ul>
                    <div className="border-t px-3 py-1.5 text-xs text-muted-foreground">{sec.basis}</div>
                  </div>
                ))}
                <div className="rounded-md border border-brand/30 bg-accent px-3 py-2 text-sm">
                  <span className="font-semibold text-brand">AI 建议：</span>{analysis.suggestion}
                  <div className="mt-2 flex gap-2">
                    <Button size="sm" onClick={() => setConfirmRec(true)} disabled={!can(user?.role, "rfq.confirm")}>人工确认采购建议</Button>
                    <Button size="sm" variant="outline" onClick={() => toast.success("分析报告已导出（模拟）")}>导出分析报告</Button>
                  </div>
                  {!can(user?.role, "rfq.confirm") && <p className="mt-1 text-xs text-destructive">当前角色「{roleLabel(user?.role ?? "viewer")}」无询价结果确认权限</p>}
                </div>
              </div>
            )}
            {rfq.analyzed && !analysis && <div className="text-sm text-muted-foreground">暂无报价数据，无法分析。</div>}
          </Panel>
        </TabsContent>
      </Tabs>

      {rfq.recommendation && (
        <Panel title="采购建议与人工审核" className="mt-4">
          <div className="text-sm">
            <span className="font-medium">{db.suppliers.find((s) => s.id === rfq.recommendation?.supplierId)?.name}</span>
            <span className="ml-2 text-muted-foreground">{rfq.recommendation.reason}</span>
          </div>
          <div className="mt-1 text-xs text-muted-foreground">提交人 {rfq.recommendation.by} · {rfq.recommendation.at}</div>
          {approval && <div className="mt-2 flex flex-wrap items-center gap-2 text-sm"><span>确认流程 {approval.code}</span><StatusBadge status={approval.status} /><span className="text-xs text-muted-foreground">当前节点 {approval.nodes[approval.current]?.name ?? "已完成"}</span><Button variant="outline" size="sm" asChild><Link to="/approvals">前往审批</Link></Button></div>}
          {contract && <div className="mt-2 text-sm">合同：{contract.code} <StatusBadge status={contract.status} /> <Link to="/contracts/$id" params={{ id: contract.id }} className="text-brand hover:underline">查看合同</Link></div>}
        </Panel>
      )}

      <Dialog open={!!detail} onOpenChange={(o) => !o && setDetail(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader><DialogTitle>报价详情</DialogTitle><DialogDescription>报价单字段与同口径换算结果</DialogDescription></DialogHeader>
          {detail && (() => {
            const c = quoteCost(detail);
            return (
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="供应商">{db.suppliers.find((s) => s.id === detail.supplierId)?.name}</Field>
                <Field label="来源">{detail.source}{detail.confidence ? "（含人工确认）" : ""}</Field>
                <Field label="报价单价（含税）">{fmtMoney(detail.unitPrice)}</Field>
                <Field label="数量">{detail.qty}</Field>
                <Field label="税率">{(detail.taxRate * 100).toFixed(0)}%</Field>
                <Field label="不含税单价">{fmtMoney(c.exTaxUnit)}</Field>
                <Field label="运输费用">{fmtMoney(detail.freight)}</Field>
                <Field label="装卸费用">{fmtMoney(detail.handling)}</Field>
                <Field label="综合采购成本">{fmtMoney(c.total)}</Field>
                <Field label="综合单位成本">{fmtMoney(c.compositeUnit)}</Field>
                <Field label="付款条件">{detail.payment}</Field>
                <Field label="交付周期">{detail.days} 天</Field>
                <Field label="报价有效期">{detail.validity}</Field>
                <Field label="技术偏差">{detail.deviation}</Field>
                <div className="sm:col-span-2"><Field label="附加说明">{detail.note}</Field></div>
              </div>
            );
          })()}
          <DialogFooter><Button variant="outline" onClick={() => setDetail(null)}>关闭</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={confirmRec} onOpenChange={setConfirmRec}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>人工确认采购建议</DialogTitle><DialogDescription>确认后将提交「询价结果确认」审批，由采购经理审核。</DialogDescription></DialogHeader>
          <div className="rounded-md bg-muted p-3 text-sm">{analysis?.suggestion}</div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmRec(false)}>取消</Button>
            <Button onClick={recommend}>确认并提交</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
