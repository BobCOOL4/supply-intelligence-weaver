import { useState } from "react";
import { Bot, Send, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useDB, currentUser } from "@/lib/demo/store";
import { assistantAnswer } from "@/lib/demo/ai";
import { cn } from "@/lib/utils";

const PRESETS = ["当前有哪些采购需求等待审批？", "帮我分析这个采购项目的报价差异。", "哪些供应商存在资质风险？", "采购合同需要重点审核哪些条款？", "查询企业采购制度中的比价原则。"];
interface Msg { role: "user" | "bot"; text: string; sources?: string[] }

export function Assistant({ open, setOpen }: { open: boolean; setOpen: (v: boolean) => void }) {
  const db = useDB();
  const user = currentUser(db);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const ask = (q: string) => {
    if (!q.trim() || busy) return;
    setMsgs((m) => [...m, { role: "user", text: q }]);
    setInput("");
    setBusy(true);
    window.setTimeout(() => {
      const a = assistantAnswer(q, db, user?.role);
      setMsgs((m) => [...m, { role: "bot", text: a.text, sources: a.sources }]);
      setBusy(false);
    }, 600);
  };
  return (
    <>
      {!open && (
        <button onClick={() => setOpen(true)} className="fixed bottom-5 right-5 z-40 flex items-center gap-2 rounded-full bg-primary px-4 py-3 text-sm font-medium text-primary-foreground shadow-lg hover:bg-primary/90">
          <Bot className="size-4" /> 智链助手
        </button>
      )}
      <aside className={cn("fixed inset-y-0 right-0 z-50 flex w-full max-w-[400px] flex-col border-l bg-card shadow-xl transition-transform", open ? "translate-x-0" : "translate-x-full")} aria-hidden={!open}>
        <div className="flex items-center justify-between border-b bg-primary px-4 py-3 text-primary-foreground">
          <div className="flex items-center gap-2 font-semibold"><Bot className="size-4" /> 智链助手</div>
          <button onClick={() => setOpen(false)} aria-label="关闭助手"><X className="size-4" /></button>
        </div>
        <div className="border-b bg-warning-soft px-4 py-2 text-xs text-warning">当前为产品演示环境，AI 回复基于模拟数据，不代表真实业务系统结论。</div>
        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {msgs.length === 0 && (
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">可询问采购需求、报价差异、供应商资质、合同条款与企业制度。快速体验：</p>
              {PRESETS.map((p) => (
                <button key={p} onClick={() => ask(p)} className="block w-full rounded-md border px-3 py-2 text-left text-sm hover:border-brand hover:bg-accent">{p}</button>
              ))}
            </div>
          )}
          {msgs.map((m, i) => (
            <div key={i} className={cn("max-w-[90%] rounded-md px-3 py-2 text-sm", m.role === "user" ? "ml-auto bg-primary text-primary-foreground" : "bg-muted text-foreground")}>
              <div className="whitespace-pre-wrap">{m.text}</div>
              {m.sources && m.sources.length > 0 && (
                <div className="mt-2 border-t pt-1.5 text-xs text-muted-foreground">数据依据：{m.sources.join("；")}</div>
              )}
            </div>
          ))}
          {busy && <div className="text-xs text-muted-foreground">正在检索模拟业务数据…</div>}
        </div>
        <form className="flex gap-2 border-t p-3" onSubmit={(e) => { e.preventDefault(); ask(input); }}>
          <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="输入问题…" className="h-9 flex-1 rounded-md border border-input px-2.5 text-sm outline-hidden focus:border-ring" />
          <Button type="submit" size="icon" aria-label="发送"><Send /></Button>
        </form>
      </aside>
    </>
  );
}
