import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Sparkles, Trash2, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useDB, currentUser, actions } from "@/lib/demo/store";
import { can, roleLabel } from "@/lib/demo/roles";
import { prTotal, fmtMoney } from "@/lib/demo/calc";
import { parseRequirement, type ParsedField } from "@/lib/demo/ai";
import { pageHead } from "@/lib/demo/head";
import type { PRItem } from "@/lib/demo/types";
import { PageHeader, Panel, Field, inputCls, Select } from "@/components/biz/common";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/requests/new")({
  validateSearch: (s: Record<string, unknown>): { id?: string } => (typeof s["id"] === "string" ? { id: s["id"] } : {}),
  head: () => pageHead("新增采购需求", "编制采购需求，并可通过 AI 需求标准化助手解析自然语言描述。"),
  component: NewRequest,
});

const blankItem = (): PRItem => ({ name: "", spec: "", params: "", unit: "m³", qty: 0, price: 0, quality: "", delivery: "" });

function NewRequest() {
  const { id } = Route.useSearch();
  const db = useDB();
  const user = currentUser(db);
  const navigate = useNavigate();
  const editing = db.requests.find((r) => r.id === id);
  const [form, setForm] = useState(() => editing ? {
    title: editing.title, projectId: editing.projectId, dept: editing.dept, applicant: editing.applicant, type: editing.type,
    planDate: editing.planDate, location: editing.location, desc: editing.desc, category: editing.category, items: editing.items.map((i) => ({ ...i })),
  } : { title: "", projectId: db.projects[0]?.id ?? "", dept: "物资设备部", applicant: user?.name ?? "", type: "比价采购", planDate: "", location: "", desc: "", category: "混凝土", items: [blankItem()] });
  const [err, setErr] = useState("");
  const [aiText, setAiText] = useState("成都某项目需要采购 C40 商品混凝土，预计 2000 立方米，希望七天内完成交付。");
  const [parsed, setParsed] = useState<{ fields: ParsedField[]; questions: string[]; category: string } | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));
  const setItem = (i: number, k: keyof PRItem, v: string | number) => setForm((f) => ({ ...f, items: f.items.map((it, j) => (j === i ? { ...it, [k]: v } : it)) }));

  const runAI = () => {
    if (!aiText.trim()) return;
    setBusy(true);
    window.setTimeout(() => {
      setParsed(parseRequirement(aiText));
      setBusy(false);
      toast.success("AI 解析完成，请人工确认后再填入表单");
    }, 700);
  };
  const apply = () => {
    if (!parsed) return;
    const get = (k: string) => parsed.fields.find((f) => f.key === k)?.value ?? "";
    const qty = Number(get("qty")) || 0;
    setForm((f) => ({
      ...f,
      title: f.title || `${get("location") || "某"}项目 ${get("name") || "物资"}采购`,
      category: parsed.category || f.category,
      location: get("location") || f.location,
      desc: f.desc || aiText,
      items: f.items.map((it, i) => (i === 0 ? { ...it, name: get("name") || it.name, spec: get("spec") || it.spec, qty: qty || it.qty, unit: get("unit") || it.unit, delivery: get("days") || it.delivery } : it)),
    }));
    toast.success("解析结果已填入表单（可继续修改）");
  };
  const save = (submit: boolean) => {
    if (!form.title.trim()) return setErr("请填写采购需求名称");
    if (!form.projectId) return setErr("请选择采购项目");
    if (!form.planDate) return setErr("请选择计划采购日期");
    if (form.items.some((i) => !i.name.trim() || !i.qty || !i.price)) return setErr("物资明细需填写名称、数量与预计单价");
    setErr("");
    const newId = actions.savePR({ ...form, aiRecord: parsed ? `输入：${aiText}\n解析：${parsed.fields.map((f) => `${f.label}=${f.value}`).join("；")}\n补充：${Object.entries(answers).map(([k, v]) => `${k}→${v}`).join("；")}` : undefined }, submit);
    toast.success(submit ? "已提交审批" : "已保存草稿");
    navigate({ to: "/requests/$id", params: { id: newId } });
  };

  return (
    <div>
      <PageHeader title={editing ? "编辑采购需求" : "新增采购需求"} desc="填写基本信息与物资明细；可先用 AI 需求标准化助手解析自然语言描述。"
        actions={<><Button variant="outline" onClick={() => save(false)}>保存草稿</Button><Button onClick={() => save(true)}>保存并提交审批</Button></>} />
      <div className="grid gap-4 xl:grid-cols-[1fr_380px]">
        <div className="space-y-4">
          <Panel title="基本信息">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="采购需求名称 *"><input value={form.title} onChange={(e) => set("title", e.target.value)} className={inputCls} /></Field>
              <Field label="采购项目 *"><Select value={form.projectId} onChange={(v) => set("projectId", v)} options={db.projects.map((p) => ({ value: p.id, label: p.name }))} /></Field>
              <Field label="需求部门"><Select value={form.dept} onChange={(v) => set("dept", v)} options={["物资设备部", "项目工程部", "供应链管理部"]} /></Field>
              <Field label="申请人"><input value={form.applicant} onChange={(e) => set("applicant", e.target.value)} className={inputCls} /></Field>
              <Field label="采购类型"><Select value={form.type} onChange={(v) => set("type", v)} options={["公开询价", "邀请询价", "比价采购", "招标采购"]} /></Field>
              <Field label="计划采购日期 *"><input type="date" value={form.planDate} onChange={(e) => set("planDate", e.target.value)} className={inputCls} /></Field>
              <Field label="交付地点"><input value={form.location} onChange={(e) => set("location", e.target.value)} className={inputCls} /></Field>
              <Field label="物资类别"><Select value={form.category} onChange={(v) => set("category", v)} options={[...new Set(db.materials.map((m) => m.category))]} /></Field>
              <div className="sm:col-span-2"><Field label="需求说明"><textarea value={form.desc} onChange={(e) => set("desc", e.target.value)} rows={2} className={cn(inputCls, "h-auto py-2")} /></Field></div>
            </div>
          </Panel>
          <Panel title="物资明细" extra={<Button variant="outline" size="sm" onClick={() => set("items", [...form.items, blankItem()])}><Plus /> 添加物资</Button>}>
            <div className="space-y-3">
              {form.items.map((it, i) => (
                <div key={i} className="rounded-md border p-3">
                  <div className="mb-2 flex items-center justify-between text-xs font-medium text-muted-foreground">
                    <span>明细 {i + 1}</span>
                    {form.items.length > 1 && <Button variant="ghost" size="sm" onClick={() => set("items", form.items.filter((_, j) => j !== i))}><Trash2 /> 删除</Button>}
                  </div>
                  <div className="grid gap-2 sm:grid-cols-4">
                    <Field label="物资名称 *"><input value={it.name} onChange={(e) => setItem(i, "name", e.target.value)} className={inputCls} /></Field>
                    <Field label="规格型号"><input value={it.spec} onChange={(e) => setItem(i, "spec", e.target.value)} className={inputCls} /></Field>
                    <Field label="技术参数"><input value={it.params} onChange={(e) => setItem(i, "params", e.target.value)} className={inputCls} /></Field>
                    <Field label="计量单位"><input value={it.unit} onChange={(e) => setItem(i, "unit", e.target.value)} className={inputCls} /></Field>
                    <Field label="采购数量 *"><input type="number" value={it.qty || ""} onChange={(e) => setItem(i, "qty", Number(e.target.value))} className={inputCls} /></Field>
                    <Field label="预计单价 *"><input type="number" value={it.price || ""} onChange={(e) => setItem(i, "price", Number(e.target.value))} className={inputCls} /></Field>
                    <Field label="质量标准"><input value={it.quality} onChange={(e) => setItem(i, "quality", e.target.value)} className={inputCls} /></Field>
                    <Field label="交付要求"><input value={it.delivery} onChange={(e) => setItem(i, "delivery", e.target.value)} className={inputCls} /></Field>
                  </div>
                  <div className="mt-2 text-xs text-muted-foreground">小计：{fmtMoney(it.qty * it.price)}</div>
                </div>
              ))}
            </div>
            <div className="mt-3 border-t pt-2 text-sm">预计总金额：<span className="font-semibold text-foreground">{fmtMoney(prTotal(form.items))}</span></div>
          </Panel>
          {err && <div className="rounded-md border border-destructive/30 bg-danger-soft px-3 py-2 text-sm text-destructive">{err}</div>}
        </div>
        <Panel title="AI 需求标准化助手" extra={<span className="rounded-sm border border-info/25 bg-info-soft px-1.5 py-0.5 text-[11px] text-info">AI 智能</span>}>
          <p className="text-xs text-muted-foreground">输入自然语言采购描述，AI 提取结构化参数并提示缺失项；结果需人工确认后方可填入表单。</p>
          <textarea rows={4} value={aiText} onChange={(e) => setAiText(e.target.value)} className={cn(inputCls, "mt-2 h-auto py-2")} />
          <div className="mt-2 flex gap-2">
            <Button size="sm" onClick={runAI} disabled={busy}><Sparkles /> {busy ? "解析中…" : "AI 解析需求"}</Button>
            {parsed && <Button size="sm" variant="outline" onClick={apply}>确认并填入表单</Button>}
          </div>
          {parsed && (
            <div className="mt-3 space-y-3">
              <div className="rounded-md border">
                {parsed.fields.map((f) => (
                  <div key={f.key} className="flex items-center gap-2 border-b px-3 py-1.5 text-sm last:border-0">
                    <span className="w-20 shrink-0 text-xs text-muted-foreground">{f.label}</span>
                    <input value={f.value} onChange={(e) => setParsed({ ...parsed, fields: parsed.fields.map((x) => (x.key === f.key ? { ...x, value: e.target.value } : x)) })} className="min-w-0 flex-1 bg-transparent outline-hidden" />
                    <span className="shrink-0 text-[11px] text-muted-foreground">置信度 {(f.confidence * 100).toFixed(0)}%</span>
                  </div>
                ))}
                {parsed.fields.length === 0 && <div className="px-3 py-2 text-sm text-muted-foreground">未能识别有效参数，请补充描述。</div>}
              </div>
              <div>
                <div className="text-xs font-medium text-warning">AI 识别缺失参数，请补充：</div>
                <ul className="mt-1 space-y-1.5">
                  {parsed.questions.map((qs, i) => (
                    <li key={i} className="text-sm">
                      <span className="text-foreground">{qs}</span>
                      <input placeholder="填写答复…" value={answers[qs] ?? ""} onChange={(e) => setAnswers({ ...answers, [qs]: e.target.value })} className={cn(inputCls, "mt-1 h-8")} />
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </Panel>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">当前角色：{roleLabel(user?.role ?? "viewer")}{can(user?.role, "pr.create") ? "（可创建/编辑采购需求）" : "（无创建权限）"}</p>
    </div>
  );
}
