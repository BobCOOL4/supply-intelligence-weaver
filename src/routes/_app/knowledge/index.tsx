import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Search, Upload, Trash2, Library } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useDB, currentUser, actions } from "@/lib/demo/store";
import { can, roleLabel } from "@/lib/demo/roles";
import { searchKnowledge } from "@/lib/demo/ai";
import { pageHead } from "@/lib/demo/head";
import { PageHeader, Panel, Field, StatusBadge, inputCls, Select, Empty, Confirm, DemoTag } from "@/components/biz/common";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/knowledge/")({
  head: () => pageHead("AI 供应链知识库", "企业采购制度、技术标准与历史案例的检索与知识问答。"),
  component: Knowledge,
});

const CATS = ["企业采购制度", "供应商管理办法", "采购操作规范", "工程材料技术标准", "合同管理制度", "质量验收规范", "历史采购案例"];
const PRESETS = ["采购 C40 商品混凝土时，需要重点审核哪些技术参数？", "供应商资质审核需要哪些材料？", "采购合同需要重点审核哪些条款？", "比价的原则是什么？"];

function Knowledge() {
  const db = useDB();
  const user = currentUser(db);
  const [cat, setCat] = useState("");
  const [q, setQ] = useState("");
  const [ask, setAsk] = useState("");
  const [result, setResult] = useState<ReturnType<typeof searchKnowledge> | null>(null);
  const [adding, setAdding] = useState(false);
  const [doc, setDoc] = useState({ title: "", category: CATS[0] ?? "", section: "", content: "" });

  const docs = useMemo(() => db.docs.filter((d) => (!cat || d.category === cat) && (!q || (d.title + d.category).includes(q))), [db.docs, cat, q]);
  const run = (text: string) => {
    if (text.trim()) {
      setAsk(text);
      setResult(searchKnowledge(text, db, user?.role));
    }
  };

  return (
    <div>
      <PageHeader title="AI 供应链知识库" desc="企业制度、技术标准与历史案例的集中管理与智能检索；检索结果必须给出来源文档、章节与原文片段。"
        actions={can(user?.role, "knowledge.manage") ? <Button variant="outline" onClick={() => setAdding(true)}><Upload /> 新增文档（模拟上传）</Button> : null} />
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          { label: "知识文档总量", value: db.docs.length },
          { label: "已完成索引", value: db.docs.filter((d) => d.status === "已索引").length },
          { label: "待处理文档", value: db.docs.filter((d) => d.status === "待处理").length },
          { label: "累计检索阅读", value: db.docs.reduce((a, d) => a + d.views, 0) },
        ].map((k) => (
          <div key={k.label} className="rounded-md border bg-card p-3">
            <div className="text-xs text-muted-foreground">{k.label}</div>
            <div className="mt-1 text-2xl font-semibold">{k.value}</div>
          </div>
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-[1fr_420px]">
        <Panel title="文档管理" bodyClass="p-0">
          <div className="grid gap-2 border-b p-3 sm:grid-cols-3">
            <div className="relative sm:col-span-2">
              <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="搜索文档名称" className={inputCls + " pl-8"} aria-label="搜索文档" />
            </div>
            <Select value={cat} onChange={setCat} options={CATS} placeholder="全部分类" aria-label="分类筛选" />
          </div>
          {docs.length === 0 && <Empty text="没有符合条件的文档" />}
          {docs.map((d) => (
            <div key={d.id} className="border-b px-4 py-3 last:border-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium text-foreground">{d.title}</div>
                  <div className="mt-0.5 text-xs text-muted-foreground">{d.category} · {d.version} · 更新于 {d.updatedAt} · 阅读 {d.views} 次 · 权限范围：{d.scope}</div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <StatusBadge status={d.status} />
                  {d.status === "待处理" && can(user?.role, "knowledge.manage") && <Button variant="outline" size="sm" onClick={() => { actions.indexDoc(d.id); toast.success("已完成索引"); }}>完成索引</Button>}
                  {can(user?.role, "knowledge.manage") && <Confirm title="删除文档？" desc={`将删除《${d.title}》，删除后不可恢复。`} danger onConfirm={() => { actions.deleteDoc(d.id); toast.success("已删除"); }}
                    trigger={<Button variant="outline" size="sm" className="text-destructive"><Trash2 /></Button>} />}
                </div>
              </div>
              {d.sections.length > 0 && (
                <div className="mt-2 space-y-1.5">
                  {d.sections.slice(0, 2).map((s) => (
                    <div key={s.no} className="rounded-sm bg-muted px-2.5 py-1.5 text-xs text-muted-foreground">
                      <span className="font-medium text-foreground">{s.no} {s.title}：</span>{s.content}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </Panel>
        <div className="space-y-4">
          <Panel title="AI 知识问答" extra={<span className="rounded-sm border border-info/25 bg-info-soft px-1.5 py-0.5 text-[11px] text-info">检索增强 · 模拟</span>}>
            <p className="text-xs text-muted-foreground">回答仅基于已索引文档，并给出来源与原文引用位置；未检索到依据时不会编造答案。</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {PRESETS.map((p) => <button key={p} onClick={() => run(p)} className="rounded-sm border px-2 py-1 text-xs hover:border-brand hover:bg-accent">{p}</button>)}
            </div>
            <div className="mt-2 flex gap-2">
              <input value={ask} onChange={(e) => setAsk(e.target.value)} placeholder="输入问题…" className={inputCls} aria-label="知识问答输入" />
              <Button onClick={() => run(ask)}>检索</Button>
            </div>
            {result && (
              <div className="mt-3 space-y-2">
                {result.hits.length === 0 ? (
                  <div className="rounded-md border border-warning/30 bg-warning-soft px-3 py-2 text-sm text-warning">当前知识库未找到相关依据，建议联系业务部门确认。</div>
                ) : result.hits.map((h, i) => (
                  <div key={i} className="rounded-md border p-3">
                    <div className="text-sm font-medium text-foreground">{h.doc.title}</div>
                    <div className="text-xs text-brand">{h.no} · {h.title}</div>
                    <div className="mt-1 text-sm leading-6 text-muted-foreground">{h.content}</div>
                    <div className="mt-1 text-[11px] text-muted-foreground">引用位置：《{h.doc.title}》{h.no}（{h.doc.version}，更新于 {h.doc.updatedAt}）</div>
                  </div>
                ))}
                {result.hidden > 0 && <div className="text-xs text-warning">另有 {result.hidden} 条命中内容因当前角色「{roleLabel(user?.role ?? "viewer")}」无权限而未展示。</div>}
              </div>
            )}
          </Panel>
          <Panel title="知识库使用情况">
            <div className="space-y-1.5 text-sm">
              {CATS.slice(0, 5).map((c) => {
                const n = db.docs.filter((d) => d.category === c).length;
                return (
                  <div key={c} className="flex items-center gap-2">
                    <span className="w-28 shrink-0 truncate text-xs text-muted-foreground">{c}</span>
                    <div className="h-2 flex-1 rounded-full bg-muted"><div className="h-2 rounded-full bg-brand" style={{ width: `${Math.min(100, n * 34)}%` }} /></div>
                    <span className="w-6 shrink-0 text-right text-xs text-muted-foreground">{n}</span>
                  </div>
                );
              })}
            </div>
          </Panel>
          <Panel title="说明"><p className="text-xs leading-6 text-muted-foreground"><Library className="mr-1 inline size-3" /> AI 知识检索继承文档权限范围；未索引文档不参与检索。本模块内容为演示用虚构制度文本。<DemoTag /></p></Panel>
        </div>
      </div>
      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader><DialogTitle>新增知识文档（模拟上传）</DialogTitle><DialogDescription>演示环境不解析真实文件，仅登记文档信息与一个章节内容。</DialogDescription></DialogHeader>
          <div className="space-y-3">
            <Field label="文档名称 *"><input value={doc.title} onChange={(e) => setDoc({ ...doc, title: e.target.value })} className={inputCls} /></Field>
            <Field label="分类"><Select value={doc.category} onChange={(v) => setDoc({ ...doc, category: v })} options={CATS} /></Field>
            <Field label="章节号"><input value={doc.section} onChange={(e) => setDoc({ ...doc, section: e.target.value })} className={inputCls} placeholder="如：第三章 第九条" /></Field>
            <Field label="章节内容"><textarea rows={3} value={doc.content} onChange={(e) => setDoc({ ...doc, content: e.target.value })} className={cn(inputCls, "h-auto py-2")} /></Field>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAdding(false)}>取消</Button>
            <Button onClick={() => {
              if (!doc.title.trim()) {
              toast.error("请填写文档名称");
              return;
            }
              actions.addDoc({ title: doc.title, category: doc.category, status: "待处理", updatedAt: "2026-12-03", version: "V1.0", scope: "采购条线", views: 0, sections: doc.content ? [{ no: doc.section || "第1节", title: "内容", content: doc.content }] : [] });
              toast.success("文档已登记，等待索引");
              setAdding(false); setDoc({ title: "", category: CATS[0] ?? "", section: "", content: "" });
            }}>保存</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
