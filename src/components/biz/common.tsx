import { useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Inbox } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

const TONES: Record<string, string> = {
  success: "bg-success-soft text-success border-success/20",
  warning: "bg-warning-soft text-warning border-warning/25",
  danger: "bg-danger-soft text-destructive border-destructive/20",
  info: "bg-info-soft text-info border-info/20",
  muted: "bg-muted text-muted-foreground border-border",
};
const STATUS_TONE: Record<string, keyof typeof TONES> = {
  草稿: "muted", 审批中: "warning", 已批准: "success", 已驳回: "danger", 询价中: "info", 已定标: "success", 已签合同: "success",
  有效: "success", 即将到期: "warning", 异常: "danger", 已过期: "danger", 合作中: "success", 待准入: "warning", 暂停合作: "danger",
  良好: "success", 一般: "warning", 低: "success", 中: "warning", 高: "danger", 未审查: "muted",
  报价中: "info", 比价中: "warning", 待确认: "warning", 已结束: "muted", 审核中: "warning", 执行中: "info", 已完成: "success",
  已通过: "success", 待处理: "muted", 处理中: "warning", 补充材料: "warning", 已索引: "success", 启用: "success", 停用: "muted",
  已确认: "success", 已忽略: "muted", 成功: "success", 失败: "danger",
};
export function StatusBadge({ status, tone, className }: { status: string; tone?: keyof typeof TONES; className?: string }) {
  return (
    <span className={cn("inline-flex items-center whitespace-nowrap rounded-sm border px-1.5 py-0.5 text-xs font-medium", TONES[tone ?? STATUS_TONE[status] ?? "muted"], className)}>
      {status}
    </span>
  );
}
export function RiskBadge({ level }: { level: string }) {
  return <StatusBadge status={level === "未审查" ? level : `${level}风险`} tone={STATUS_TONE[level] ?? "muted"} />;
}
export function DemoTag() {
  return <span className="rounded-sm border border-warning/30 bg-warning-soft px-1.5 py-0.5 text-[11px] font-medium text-warning">模拟数据</span>;
}

export function PageHeader({ title, desc, actions }: { title: string; desc?: string; actions?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-xl font-semibold text-foreground">{title}</h1>
        {desc && <p className="mt-1 text-sm text-muted-foreground">{desc}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
export function Panel({ title, extra, children, className, bodyClass }: { title?: ReactNode; extra?: ReactNode; children: ReactNode; className?: string | undefined; bodyClass?: string | undefined }) {
  return (
    <section className={cn("rounded-md border bg-card", className)}>
      {title && (
        <div className="flex items-center justify-between gap-2 border-b px-4 py-2.5">
          <h2 className="text-sm font-semibold text-foreground">{title}</h2>
          {extra}
        </div>
      )}
      <div className={cn("p-4", bodyClass)}>{children}</div>
    </section>
  );
}
export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-0.5 break-words text-sm text-foreground">{children || "—"}</div>
    </div>
  );
}
export function Empty({ text = "暂无数据" }: { text?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-10 text-muted-foreground">
      <Inbox className="mb-2 size-8 opacity-50" />
      <span className="text-sm">{text}</span>
    </div>
  );
}

export const thCls = "whitespace-nowrap border-b bg-muted px-3 py-2 text-left text-xs font-medium text-muted-foreground";
export const tdCls = "whitespace-nowrap border-b px-3 py-2.5 text-sm";
export function DataTable({ head, children, empty }: { head: ReactNode[]; children: ReactNode; empty: boolean }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse">
        <thead><tr>{head.map((h, i) => <th key={i} className={thCls}>{h}</th>)}</tr></thead>
        <tbody>{children}</tbody>
      </table>
      {empty && <Empty text="没有符合条件的记录" />}
    </div>
  );
}

export function usePaged<T>(rows: T[], size = 8) {
  const [page, setPage] = useState(1);
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const cur = Math.min(page, pages);
  return { rows: rows.slice((cur - 1) * size, cur * size), page: cur, pages, total: rows.length, setPage };
}
export function Pager({ page, pages, total, setPage }: { page: number; pages: number; total: number; setPage: (n: number) => void }) {
  return (
    <div className="flex items-center justify-between px-3 py-2 text-xs text-muted-foreground">
      <span>共 {total} 条</span>
      <div className="flex items-center gap-1">
        <Button variant="outline" size="icon" className="size-7" disabled={page <= 1} onClick={() => setPage(page - 1)} aria-label="上一页"><ChevronLeft /></Button>
        <span className="px-2">{page} / {pages}</span>
        <Button variant="outline" size="icon" className="size-7" disabled={page >= pages} onClick={() => setPage(page + 1)} aria-label="下一页"><ChevronRight /></Button>
      </div>
    </div>
  );
}

export const inputCls = "h-9 w-full rounded-md border border-input bg-card px-2.5 text-sm outline-hidden focus:border-ring focus:ring-1 focus:ring-ring";
export const tabsCls = "w-full";
export function Select({ value, onChange, options, className, placeholder, ...rest }: { value: string; onChange: (v: string) => void; options: (string | { value: string; label: string })[]; className?: string; placeholder?: string; "aria-label"?: string }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} className={cn(inputCls, "pr-7", className)} {...rest}>
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options.map((o) => (typeof o === "string" ? <option key={o} value={o}>{o}</option> : <option key={o.value} value={o.value}>{o.label}</option>))}
    </select>
  );
}

export function Confirm({ trigger, title, desc, onConfirm, danger }: { trigger: ReactNode; title: string; desc: string; onConfirm: () => void; danger?: boolean }) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{desc}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <AlertDialogAction className={danger ? "bg-destructive text-destructive-foreground hover:bg-destructive/90" : ""} onClick={onConfirm}>确认</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function Steps({ steps, current }: { steps: { name: string; status?: string; sub?: string }[]; current: number }) {
  return (
    <ol className="flex flex-wrap gap-y-3">
      {steps.map((s, i) => {
        const done = s.status === "已通过" || i < current;
        const bad = s.status === "已驳回";
        const active = i === current && !bad;
        return (
          <li key={i} className="flex min-w-[130px] flex-1 items-start gap-2">
            <span className={cn("mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold",
              bad ? "border-destructive bg-destructive text-destructive-foreground" : done ? "border-success bg-success text-primary-foreground" : active ? "border-brand bg-brand text-brand-foreground" : "border-border bg-card text-muted-foreground")}>{i + 1}</span>
            <div className="min-w-0 pr-2">
              <div className={cn("text-sm", active ? "font-semibold text-foreground" : "text-foreground")}>{s.name}</div>
              {s.sub && <div className="text-xs text-muted-foreground">{s.sub}</div>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function Forbidden({ what = "该页面" }: { what?: string }) {
  return (
    <div className="rounded-md border bg-card p-10 text-center">
      <div className="text-base font-semibold text-foreground">当前角色无权访问{what}</div>
      <p className="mt-2 text-sm text-muted-foreground">系统按角色控制菜单与操作权限。可在顶部「演示角色」中切换到具备权限的角色。</p>
    </div>
  );
}
