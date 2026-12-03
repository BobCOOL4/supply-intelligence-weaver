import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { actions } from "@/lib/demo/store";
import type { Supplier } from "@/lib/demo/types";
import { Field, inputCls, Select } from "./common";
import { cn } from "@/lib/utils";

const CATS = ["混凝土", "钢材", "水泥", "砂石骨料", "防水材料", "机电设备"];

export function SupplierForm({ data, isNew, onClose }: { data: Supplier; isNew: boolean; onClose: () => void }) {
  const [s, setS] = useState<Supplier>(data);
  const [err, setErr] = useState("");
  const set = <K extends keyof Supplier>(k: K, v: Supplier[K]) => setS((x) => ({ ...x, [k]: v }));
  const save = () => {
    if (!s.name.trim()) return setErr("请填写企业名称");
    if (!s.city.trim()) return setErr("请填写注册城市");
    if (s.categories.length === 0) return setErr("请至少选择一类经营类别");
    setErr("");
    actions.saveSupplier({ ...s, creditCode: s.creditCode || "DEMO" + Math.abs(s.name.length * 7919 + s.city.length * 104729).toString().padStart(14, "0").slice(0, 14) }, isNew);
    toast.success(isNew ? "已新增供应商并发起准入审批" : "供应商资料已更新");
    onClose();
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{isNew ? "新增供应商" : "修改供应商信息"}</DialogTitle>
          <DialogDescription>新增供应商将自动发起「供应商准入审批」，由供应商管理员与采购经理审核。</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="企业名称 *"><input value={s.name} onChange={(e) => set("name", e.target.value)} className={inputCls} /></Field>
          <Field label="统一社会信用代码"><input value={s.creditCode} onChange={(e) => set("creditCode", e.target.value)} className={inputCls} placeholder="系统自动生成演示编号" /></Field>
          <Field label="企业类型"><Select value={s.type} onChange={(v) => set("type", v)} options={["有限责任公司", "股份有限公司", "国有企业", "个体工商户"]} /></Field>
          <Field label="注册区域"><Select value={s.region} onChange={(v) => set("region", v)} options={["西南", "西北", "华东", "华北"]} /></Field>
          <Field label="注册城市 *"><input value={s.city} onChange={(e) => set("city", e.target.value)} className={inputCls} /></Field>
          <Field label="企业规模"><Select value={s.scale} onChange={(v) => set("scale", v)} options={["20 人以下", "20-100 人", "100-200 人", "200-500 人", "500-1000 人", "1000 人以上"]} /></Field>
          <Field label="联系人"><input value={s.contact} onChange={(e) => set("contact", e.target.value)} className={inputCls} /></Field>
          <Field label="联系电话"><input value={s.phone} onChange={(e) => set("phone", e.target.value)} className={inputCls} /></Field>
          <div className="sm:col-span-2">
            <Field label="主要经营类别 *">
              <div className="flex flex-wrap gap-1.5 pt-1">
                {CATS.map((c) => (
                  <button key={c} type="button" onClick={() => set("categories", s.categories.includes(c) ? s.categories.filter((x) => x !== c) : [...s.categories, c])}
                    className={cn("rounded-sm border px-2 py-1 text-xs", s.categories.includes(c) ? "border-brand bg-accent text-brand" : "hover:bg-muted")}>{c}</button>
                ))}
              </div>
            </Field>
          </div>
          <div className="sm:col-span-2"><Field label="企业简介"><textarea rows={2} value={s.intro} onChange={(e) => set("intro", e.target.value)} className={cn(inputCls, "h-auto py-2")} /></Field></div>
          <div className="sm:col-span-2"><Field label="经营范围"><textarea rows={2} value={s.scope} onChange={(e) => set("scope", e.target.value)} className={cn(inputCls, "h-auto py-2")} /></Field></div>
          <div className="sm:col-span-2"><Field label="交付能力说明"><textarea rows={2} value={s.capacity} onChange={(e) => set("capacity", e.target.value)} className={cn(inputCls, "h-auto py-2")} /></Field></div>
        </div>
        {err && <div className="rounded-md border border-destructive/30 bg-danger-soft px-3 py-2 text-sm text-destructive">{err}</div>}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>取消</Button>
          <Button onClick={save}>保存</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
