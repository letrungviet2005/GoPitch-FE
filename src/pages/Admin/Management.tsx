import { useCallback, useEffect, useMemo, useState } from "react";
import {
  KeyRound,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Shield,
  Trash2,
  UserCheck,
  UserX,
  Users,
} from "lucide-react";
import {
  AdminCard,
  AdminPage,
  EmptyState,
  ErrorAlert,
  FormField,
  LoadingState,
  Pagination,
  PrimaryButton,
  SecondaryButton,
  StatusBadge,
  SuccessAlert,
  inputClass,
} from "../../components/admin/AdminUI";
import PageMeta from "../../components/common/PageMeta";
import apiClient, { errorMessage } from "../../services/apiClient";
import { deleteAdminPermission, deleteAdminRole } from "../../services/adminService";

type Item = {
  id: number;
  name: string;
  email?: string;
  active?: boolean;
  role?: { id: number; name: string };
  description?: string;
  permissions?: string[];
  apiPath?: string;
  method?: string;
  module?: string;
};

const METHOD_BADGE: Record<string, string> = {
  GET: "bg-emerald-50 text-emerald-700 border-emerald-200",
  POST: "bg-blue-50 text-blue-700 border-blue-200",
  PUT: "bg-amber-50 text-amber-700 border-amber-200",
  PATCH: "bg-purple-50 text-purple-700 border-purple-200",
  DELETE: "bg-rose-50 text-rose-700 border-rose-200",
};

export default function Management({ kind }: { kind: "users" | "roles" | "permissions" }) {
  const [items, setItems] = useState<Item[]>([]);
  const [roles, setRoles] = useState<Item[]>([]);
  const [permissions, setPermissions] = useState<Item[]>([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [selected, setSelected] = useState<Item | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [roleId, setRoleId] = useState(0);
  const [description, setDescription] = useState("");
  const [permissionIds, setPermissionIds] = useState<number[]>([]);
  const [apiPath, setApiPath] = useState("");
  const [method, setMethod] = useState("GET");
  const [module, setModule] = useState("");

  const metaConfig = {
    users: {
      title: "Quản lý tài khoản",
      desc: "Tạo tài khoản mới, phân vai trò (USER / OWNER / ADMIN) và bật/tắt trạng thái hoạt động.",
      unit: "tài khoản",
      icon: <Users size={36} />,
    },
    roles: {
      title: "Vai trò & Phân quyền",
      desc: "Quản lý các nhóm vai trò và gán danh sách quyền API tương ứng cho từng vai trò.",
      unit: "vai trò",
      icon: <Shield size={36} />,
    },
    permissions: {
      title: "Danh mục quyền API",
      desc: "Khai báo và quản lý các endpoint API cần kiểm soát phân quyền trong hệ thống.",
      unit: "quyền",
      icon: <KeyRound size={36} />,
    },
  }[kind];

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const r = await apiClient.get(`/admin/${kind}`, { params: { page, size: 10 } });
      setItems(r.data.result || []);
      setPages(r.data.meta?.pages || 1);
      setTotal(r.data.meta?.total ?? (r.data.result || []).length);
      const [rs, ps] = await Promise.all([
        apiClient.get("/admin/roles", { params: { size: 1000 } }),
        apiClient.get("/admin/permissions", { params: { size: 1000 } }),
      ]);
      setRoles(rs.data.result || []);
      setPermissions(ps.data.result || []);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [kind, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) =>
        (i.name || "").toLowerCase().includes(q) ||
        (i.email || "").toLowerCase().includes(q) ||
        (i.description || "").toLowerCase().includes(q) ||
        (i.apiPath || "").toLowerCase().includes(q) ||
        (i.module || "").toLowerCase().includes(q) ||
        (i.role?.name || "").toLowerCase().includes(q),
    );
  }, [items, search]);

  function choose(i: Item | null) {
    setSelected(i);
    setName(i?.name || "");
    setEmail(i?.email || "");
    setPassword("");
    setRoleId(i?.role?.id || 0);
    setDescription(i?.description || "");
    setPermissionIds(permissions.filter((p) => i?.permissions?.includes(p.name)).map((p) => p.id));
    setApiPath(i?.apiPath || "");
    setMethod(i?.method || "GET");
    setModule(i?.module || "");
    setNotice("");
    setError("");
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const payload =
        kind === "users"
          ? { name, email, ...(!selected ? { password } : {}), roleId, active: selected?.active ?? true }
          : kind === "roles"
            ? { name, description, active: selected?.active ?? true, permissionIds }
            : { ...(selected ? { id: selected.id } : {}), name, apiPath, method, module };
      if (selected) {
        await apiClient.put(`/admin/${kind}${kind === "permissions" ? "" : `/${selected.id}`}`, payload);
        setNotice(`Đã cập nhật "${name}" thành công.`);
      } else {
        await apiClient.post(`/admin/${kind}`, payload);
        setNotice(`Đã tạo mới "${name}" thành công.`);
      }
      choose(null);
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function toggleUser(i: Item) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await apiClient.patch(`/admin/users/${i.id}/active`, null, { params: { active: !i.active } });
      setNotice(`Đã ${i.active ? "tạm ngừng" : "kích hoạt lại"} tài khoản ${i.email || i.name}.`);
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function removeItem(i: Item) {
    if (!window.confirm(`Bạn chắc chắn muốn xóa "${i.name}"?`)) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (kind === "roles") {
        await deleteAdminRole(i.id);
      } else if (kind === "permissions") {
        await deleteAdminPermission(i.id);
      }
      if (selected?.id === i.id) choose(null);
      setNotice(`Đã xóa "${i.name}".`);
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminPage
      title={metaConfig.title}
      description={metaConfig.desc}
      actions={
        <>
          <SecondaryButton type="button" onClick={() => void load()} disabled={loading || busy}>
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
            Làm mới
          </SecondaryButton>
          <PrimaryButton type="button" onClick={() => choose(null)} disabled={busy}>
            <Plus size={16} />
            Tạo mới
          </PrimaryButton>
        </>
      }
    >
      <PageMeta title={`${metaConfig.title} | GoPitch`} />
      <ErrorAlert message={error} />
      <SuccessAlert message={notice} />

      <div className="grid gap-6 xl:grid-cols-12">
        <AdminCard className="xl:col-span-7">
          <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
            <div className="relative flex-1">
              <Search
                size={16}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={`Tìm nhanh trong danh sách ${metaConfig.unit}...`}
                className={`${inputClass} pl-10`}
              />
            </div>
            <span className="text-xs font-bold text-slate-500">
              {filteredItems.length} / {total} {metaConfig.unit}
            </span>
          </div>

          {loading ? (
            <LoadingState label={`Đang tải danh sách ${metaConfig.unit}...`} />
          ) : filteredItems.length === 0 ? (
            <EmptyState
              title={`Chưa có ${metaConfig.unit} phù hợp`}
              description="Thử từ khóa khác hoặc tạo bản ghi mới ở khung bên phải."
              icon={metaConfig.icon}
            />
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredItems.map((item) => (
                <li
                  key={item.id}
                  className={`flex flex-wrap items-center justify-between gap-3 px-5 py-4 transition hover:bg-slate-50/70 dark:hover:bg-slate-800/40 ${
                    selected?.id === item.id ? "bg-brand-50/50 dark:bg-brand-500/10" : ""
                  }`}
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-bold text-slate-900 dark:text-white">{item.name}</p>
                      {kind === "users" && item.role && (
                        <span className="rounded-full border border-brand-200 bg-brand-50 px-2.5 py-0.5 text-[11px] font-bold text-brand-700">
                          {item.role.name}
                        </span>
                      )}
                      {kind === "users" && <StatusBadge active={!!item.active} />}
                      {kind === "permissions" && item.method && (
                        <span
                          className={`rounded-md border px-2 py-0.5 text-[11px] font-bold ${
                            METHOD_BADGE[item.method] || "border-slate-200 bg-slate-100 text-slate-700"
                          }`}
                        >
                          {item.method}
                        </span>
                      )}
                    </div>
                    <p className="truncate text-xs text-slate-500">
                      {item.email || item.description || item.apiPath || "—"}
                    </p>
                    {kind === "permissions" && item.module && (
                      <p className="text-[11px] font-semibold text-slate-400">
                        Module: {item.module}
                      </p>
                    )}
                    {kind === "roles" && (
                      <p className="text-[11px] font-semibold text-slate-400">
                        {item.permissions?.length ?? 0} quyền được gán
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => choose(item)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      <Pencil size={13} />
                      Sửa
                    </button>
                    {kind === "users" ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void toggleUser(item)}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                          item.active
                            ? "border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100"
                            : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                        }`}
                      >
                        {item.active ? <UserX size={13} /> : <UserCheck size={13} />}
                        {item.active ? "Khóa" : "Mở khóa"}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void removeItem(item)}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                      >
                        <Trash2 size={13} />
                        Xóa
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}

          <Pagination
            page={page}
            pages={Math.max(pages, 1)}
            total={total}
            unit={metaConfig.unit}
            onChange={(next) => setPage(next)}
          />
        </AdminCard>

        <AdminCard className="h-fit p-5 xl:col-span-5">
          <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {selected ? `Chỉnh sửa: ${selected.name}` : `Tạo ${metaConfig.unit} mới`}
              </h2>
              <p className="text-xs text-slate-500">
                {selected ? "Cập nhật thông tin và bấm Lưu thay đổi." : "Điền đầy đủ thông tin bên dưới."}
              </p>
            </div>
            {selected && (
              <button
                type="button"
                onClick={() => choose(null)}
                className="text-xs font-bold text-brand-600 hover:underline"
              >
                Hủy chọn
              </button>
            )}
          </div>

          <form onSubmit={(e) => void save(e)} className="space-y-4">
            <FormField label="Tên hiển thị">
              <input
                className={inputClass}
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={
                  kind === "users"
                    ? "Nguyễn Văn A"
                    : kind === "roles"
                      ? "VD: OWNER, STAFF..."
                      : "VD: CLUB_MANAGE"
                }
              />
            </FormField>

            {kind === "users" && (
              <>
                <FormField label="Email đăng nhập">
                  <input
                    className={inputClass}
                    required
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="user@gopitch.dev"
                  />
                </FormField>
                {!selected && (
                  <FormField label="Mật khẩu khởi tạo" hint="Tối thiểu 8 ký tự.">
                    <input
                      className={inputClass}
                      required
                      minLength={8}
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                    />
                  </FormField>
                )}
                <FormField label="Vai trò">
                  <select
                    className={inputClass}
                    required
                    value={roleId || ""}
                    onChange={(e) => setRoleId(Number(e.target.value))}
                  >
                    <option value="">— Chọn vai trò —</option>
                    {roles.map((r) => (
                      <option value={r.id} key={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </FormField>
              </>
            )}

            {kind === "roles" && (
              <>
                <FormField label="Mô tả vai trò">
                  <input
                    className={inputClass}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Mô tả phạm vi truy cập của vai trò..."
                  />
                </FormField>
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Quyền được gán ({permissionIds.length}/{permissions.length})
                  </span>
                  <div className="mt-2 max-h-60 space-y-1.5 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/50">
                    {permissions.map((p) => (
                      <label
                        key={p.id}
                        className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-xs hover:bg-white dark:hover:bg-slate-800"
                      >
                        <input
                          type="checkbox"
                          className="size-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                          checked={permissionIds.includes(p.id)}
                          onChange={(e) =>
                            setPermissionIds(
                              e.target.checked
                                ? [...permissionIds, p.id]
                                : permissionIds.filter((id) => id !== p.id),
                            )
                          }
                        />
                        <span className="font-semibold text-slate-800 dark:text-slate-100">
                          {p.name}
                        </span>
                        {p.module && (
                          <span className="ml-auto text-[11px] text-slate-400">{p.module}</span>
                        )}
                      </label>
                    ))}
                  </div>
                </div>
              </>
            )}

            {kind === "permissions" && (
              <>
                <FormField label="Đường dẫn API">
                  <input
                    className={inputClass}
                    required
                    value={apiPath}
                    onChange={(e) => setApiPath(e.target.value)}
                    placeholder="/api/v1/admin/..."
                  />
                </FormField>
                <div className="grid grid-cols-2 gap-3">
                  <FormField label="Phương thức HTTP">
                    <select
                      className={inputClass}
                      value={method}
                      onChange={(e) => setMethod(e.target.value)}
                    >
                      {["GET", "POST", "PUT", "PATCH", "DELETE"].map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </FormField>
                  <FormField label="Module">
                    <input
                      className={inputClass}
                      required
                      value={module}
                      onChange={(e) => setModule(e.target.value)}
                      placeholder="CLUB / USER / ORDER"
                    />
                  </FormField>
                </div>
              </>
            )}

            <div className="flex flex-wrap gap-2 pt-2">
              <PrimaryButton type="submit" disabled={busy} className="flex-1">
                {busy ? "Đang lưu..." : selected ? "Lưu thay đổi" : "Tạo mới"}
              </PrimaryButton>
              <SecondaryButton type="button" disabled={busy} onClick={() => choose(null)}>
                Làm trống
              </SecondaryButton>
            </div>
          </form>
        </AdminCard>
      </div>
    </AdminPage>
  );
}
