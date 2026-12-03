import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useDB, currentUser, actions } from "@/lib/demo/store";
import { ROLES, can, roleLabel } from "@/lib/demo/roles";
import { pageHead } from "@/lib/demo/head";
import type { RoleId, User } from "@/lib/demo/types";
import { PageHeader, Panel, Field, StatusBadge, DataTable, tdCls, Pager, usePaged, Select, inputCls, Empty, Confirm, tabsCls } from "@/components/biz/common";

export const Route = createFileRoute("/_app/system/")({
  head: () => pageHead("系统管理", "组织架构、用户与角色权限、审计日志。"),
  component: System,
});

const blankUser = (): User => ({ id: "", name: "", orgId: "o1", deptId: "d2", title: "", status: "启用", role: "purchase_staff" });

function System() {
  const db = useDB();
  const user = currentUser(db);
  const manage = can(user?.role, "system.manage");
  const [form, setForm] = useState<{ data: User; isNew: boolean } | null>(null);
  const [logQ, setLogQ] = useState("");
  const users = usePaged(db.users);
  const logs = usePaged(db.audit.filter((l) => !logQ || (l.user + l.module + l.action).includes(logQ)), 10);

  return (
    <div>
      <PageHeader title="系统管理" desc="组织架构、用户与角色权限、审计日志。演示环境支持角色切换以测试权限差异。"
        actions={manage ? <Button onClick={() => setForm({ data: blankUser(), isNew: true })}><Plus /> 新增用户</Button> : <span className="text-xs text-muted-foreground">仅集团管理人员可管理用户</span>} />
      <Tabs defaultValue="org" className={tabsCls}>
        <TabsList>
          <TabsTrigger value="org">组织架构</TabsTrigger>
          <TabsTrigger value="user">用户管理</TabsTrigger>
          <TabsTrigger value="role">角色权限</TabsTrigger>
          <TabsTrigger value="log">审计日志</TabsTrigger>
        </TabsList>
        <TabsContent value="org" className="mt-3">
          <Panel title="组织结构（集团 / 分公司 / 项目部）">
            <div className="space-y-3 text-sm">
              {db.orgs.filter((o) => !o.parentId).map((g) => (
                <div key={g.id} className="rounded-md border p-3">
                  <div className="font-medium text-foreground">{g.name}<span className="ml-2 text-xs text-muted-foreground">{g.type}</span></div>
                  <div className="mt-2 space-y-2 pl-4">
                    {db.orgs.filter((o) => o.parentId === g.id).map((c) => (
                      <div key={c.id}>
                        <div className="text-foreground">├─ {c.name}<span className="ml-2 text-xs text-muted-foreground">{c.type}</span></div>
                        <div className="pl-5 text-xs text-muted-foreground">
                          部门：{db.depts.filter((d) => d.orgId === c.id).map((d) => d.name).join("、") || "—"} ·
                          项目：{db.projects.filter((p) => p.orgId === c.id).map((p) => p.name).join("、") || "—"}
                        </div>
                      </div>
                    ))}
                    <div className="text-xs text-muted-foreground">部门：{db.depts.filter((d) => d.orgId === g.id).map((d) => d.name).join("、")}</div>
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-3 text-xs text-muted-foreground">数据权限：组织级隔离 + 项目级权限。演示环境统一以「全部项目」范围展示。</p>
          </Panel>
        </TabsContent>
        <TabsContent value="user" className="mt-3">
          <Panel bodyClass="p-0">
            <DataTable head={["用户名称", "所属组织", "所属部门", "职务", "账号状态", "角色", "操作"]} empty={users.total === 0}>
              {users.rows.map((u) => (
                <tr key={u.id} className="hover:bg-muted/60">
                  <td className={tdCls + " font-medium"}>{u.name}</td>
                  <td className={tdCls}>{db.orgs.find((o) => o.id === u.orgId)?.name}</td>
                  <td className={tdCls}>{db.depts.find((d) => d.id === u.deptId)?.name}</td>
                  <td className={tdCls}>{u.title}</td>
                  <td className={tdCls}><StatusBadge status={u.status} /></td>
                  <td className={tdCls}>{roleLabel(u.role)}</td>
                  <td className={tdCls}>
                    <div className="flex gap-2">
                      {manage && <Button variant="outline" size="sm" onClick={() => setForm({ data: { ...u }, isNew: false })}>编辑</Button>}
                      {manage && <Confirm title={`${u.status === "启用" ? "停用" : "启用"}用户 ${u.name}？`} desc="账号状态变更将立即影响该用户登录与审批权限。" danger={u.status === "启用"}
                        onConfirm={() => { actions.toggleUser(u.id); toast.success("已更新账号状态"); }}
                        trigger={<Button variant="outline" size="sm" className={u.status === "启用" ? "text-destructive" : ""}>{u.status === "启用" ? "停用" : "启用"}</Button>} />}
                    </div>
                  </td>
                </tr>
              ))}
            </DataTable>
            <Pager {...users} />
          </Panel>
        </TabsContent>
        <TabsContent value="role" className="mt-3">
          <Panel title="角色与菜单权限" extra={<span className="text-xs text-muted-foreground">当前角色：{roleLabel(user?.role ?? "viewer")}</span>}>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead><tr>{["角色", "可见菜单", "可执行操作", "切换体验"].map((h) => <th key={h} className="whitespace-nowrap border-b bg-muted px-3 py-2 text-left text-xs font-medium text-muted-foreground">{h}</th>)}</tr></thead>
                <tbody>
                  {ROLES.map((r) => (
                    <tr key={r.id} className="hover:bg-muted/60">
                      <td className={tdCls + " font-medium"}>{r.label}<div className="text-xs font-normal text-muted-foreground">{r.desc}</div></td>
                      <td className={tdCls + " max-w-[280px] whitespace-normal text-xs text-muted-foreground"}>{r.modules.map((m) => ["工作台", "采购需求", "供应商", "询价比价", "合同", "知识库", "数据分析", "审批中心", "系统管理"][(["dashboard", "requests", "suppliers", "rfq", "contracts", "knowledge", "analytics", "approvals", "system"]).indexOf(m)]).join("、")}</td>
                      <td className={tdCls + " max-w-[240px] whitespace-normal text-xs text-muted-foreground"}>{r.actions.length ? r.actions.join("、") : "仅查看"}</td>
                      <td className={tdCls}><Button variant="outline" size="sm" onClick={() => { actions.switchRole(r.id as RoleId); toast.success(`已切换为「${r.label}」`); }}>切换为{r.label}</Button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">审批权限由系统角色控制：普通用户不可执行高权限审批；敏感字段（联系方式）按最小权限脱敏。</p>
          </Panel>
        </TabsContent>
        <TabsContent value="log" className="mt-3">
          <Panel bodyClass="p-0">
            <div className="border-b p-3"><input value={logQ} onChange={(e) => setLogQ(e.target.value)} placeholder="搜索操作人 / 模块 / 操作内容" className={inputCls} aria-label="搜索审计日志" /></div>
            <DataTable head={["时间", "操作人", "角色", "模块", "操作内容", "结果"]} empty={logs.total === 0}>
              {logs.rows.map((l) => (
                <tr key={l.id} className="hover:bg-muted/60">
                  <td className={tdCls + " text-muted-foreground"}>{l.at}</td>
                  <td className={tdCls}>{l.user}</td>
                  <td className={tdCls}>{l.role}</td>
                  <td className={tdCls}>{l.module}</td>
                  <td className={tdCls + " max-w-[320px] truncate"}>{l.action}</td>
                  <td className={tdCls}><StatusBadge status={l.result} /></td>
                </tr>
              ))}
            </DataTable>
            {logs.total === 0 && <Empty text="暂无日志" />}
            <Pager {...logs} />
          </Panel>
        </TabsContent>
      </Tabs>

      <Dialog open={!!form} onOpenChange={(o) => !o && setForm(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>{form?.isNew ? "新增用户" : "编辑用户"}</DialogTitle><DialogDescription>用户角色决定其可见菜单与可执行操作。</DialogDescription></DialogHeader>
          {form && (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="用户名称 *"><input value={form.data.name} onChange={(e) => setForm({ ...form, data: { ...form.data, name: e.target.value } })} className={inputCls} /></Field>
              <Field label="职务"><input value={form.data.title} onChange={(e) => setForm({ ...form, data: { ...form.data, title: e.target.value } })} className={inputCls} /></Field>
              <Field label="所属组织"><Select value={form.data.orgId} onChange={(v) => setForm({ ...form, data: { ...form.data, orgId: v } })} options={db.orgs.map((o) => ({ value: o.id, label: o.name }))} /></Field>
              <Field label="所属部门"><Select value={form.data.deptId} onChange={(v) => setForm({ ...form, data: { ...form.data, deptId: v } })} options={db.depts.map((d) => ({ value: d.id, label: d.name }))} /></Field>
              <Field label="角色"><Select value={form.data.role} onChange={(v) => setForm({ ...form, data: { ...form.data, role: v as RoleId } })} options={ROLES.map((r) => ({ value: r.id, label: r.label }))} /></Field>
              <Field label="账号状态"><Select value={form.data.status} onChange={(v) => setForm({ ...form, data: { ...form.data, status: v as User["status"] } })} options={["启用", "停用"]} /></Field>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setForm(null)}>取消</Button>
            <Button onClick={() => {
              if (!form) return;
              if (!form.data.name.trim()) { toast.error("请填写用户名称"); return; }
              actions.saveUser(form.data, form.isNew);
              toast.success("已保存");
              setForm(null);
            }}>保存</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
