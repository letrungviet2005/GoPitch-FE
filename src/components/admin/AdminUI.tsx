import React from "react";

/**
 * Bộ khung trang quản trị dùng chung.
 *
 * Mọi trang admin đều mở đầu bằng `AdminPage` để tiêu đề, mô tả và hành động
 * có cùng một nhịp thị giác — trước đây mỗi trang tự viết một kiểu khác nên
 * giao diện rất rời rạc.
 */

export const AdminPage = ({
  title,
  description,
  actions,
  children,
}: {
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) => (
  <div className="space-y-6">
    <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div className="min-w-0">
        <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white">
          {title}
        </h1>
        {description ? (
          <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-slate-500 dark:text-slate-400">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap gap-2">{actions}</div> : null}
    </header>
    {children}
  </div>
);

/** Nút hành động chính. */
export const PrimaryButton = ({
  children,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
  <button
    {...rest}
    className={`inline-flex items-center justify-center gap-2 rounded-xl bg-brand-500 px-4 py-2.5 text-sm font-bold text-white shadow-lg shadow-brand-500/25 transition hover:bg-brand-600 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 ${rest.className ?? ""}`}
  >
    {children}
  </button>
);

/** Nút phụ. */
export const SecondaryButton = ({
  children,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
  <button
    {...rest}
    className={`inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-50 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 ${rest.className ?? ""}`}
  >
    {children}
  </button>
);

/** Khung chứa một bảng hoặc một khối nội dung. */
export const AdminCard = ({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) => (
  <section
    className={`overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 ${className}`}
  >
    {children}
  </section>
);

/** Thẻ số liệu nhỏ. */
export const StatCard = ({
  label,
  value,
  hint,
  icon,
  tone = "brand",
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  icon?: React.ReactNode;
  tone?: "brand" | "success" | "warning" | "error";
}) => {
  const tones = {
    brand: "bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400",
    success:
      "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400",
    warning: "bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400",
    error: "bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400",
  } as const;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
            {label}
          </p>
          <p className="mt-2 text-2xl font-black text-slate-900 dark:text-white">
            {value}
          </p>
          {hint ? (
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{hint}</p>
          ) : null}
        </div>
        {icon ? (
          <div
            className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${tones[tone]}`}
          >
            {icon}
          </div>
        ) : null}
      </div>
    </div>
  );
};

/** Nhãn trạng thái. */
export const StatusBadge = ({
  active,
  activeLabel = "Hoạt động",
  inactiveLabel = "Tạm ngừng",
}: {
  active: boolean;
  activeLabel?: string;
  inactiveLabel?: string;
}) => (
  <span
    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold uppercase ${
      active
        ? "border-emerald-100 bg-emerald-50 text-emerald-600 dark:border-emerald-500/25 dark:bg-emerald-500/15 dark:text-emerald-400"
        : "border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400"
    }`}
  >
    <span
      className={`size-1.5 rounded-full ${active ? "bg-emerald-500" : "bg-slate-400"}`}
    />
    {active ? activeLabel : inactiveLabel}
  </span>
);

/** Thông báo lỗi. */
export const ErrorAlert = ({ message }: { message: string }) =>
  message ? (
    <div
      role="alert"
      className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
    >
      <span className="mt-0.5">⚠</span>
      <span className="flex-1">{message}</span>
    </div>
  ) : null;

/** Thông báo thành công. */
export const SuccessAlert = ({ message }: { message: string }) =>
  message ? (
    <div
      role="status"
      className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300"
    >
      <span className="mt-0.5">✓</span>
      <span className="flex-1">{message}</span>
    </div>
  ) : null;

/** Trạng thái tải. */
export const LoadingState = ({ label = "Đang tải dữ liệu…" }: { label?: string }) => (
  <div className="flex flex-col items-center justify-center gap-3 py-16 text-slate-400">
    <span className="size-8 animate-spin rounded-full border-4 border-slate-200 border-t-brand-500" />
    <p className="text-sm font-medium">{label}</p>
  </div>
);

/** Trạng thái rỗng. */
export const EmptyState = ({
  title,
  description,
  icon,
}: {
  title: string;
  description?: string;
  icon?: React.ReactNode;
}) => (
  <div className="flex flex-col items-center justify-center gap-2 py-16 text-center text-slate-400">
    {icon ? <div className="opacity-40">{icon}</div> : null}
    <p className="text-base font-bold text-slate-600 dark:text-slate-300">{title}</p>
    {description ? <p className="max-w-md text-sm">{description}</p> : null}
  </div>
);

/** Điều hướng trang. */
export const Pagination = ({
  page,
  pages,
  total,
  unit = "bản ghi",
  onChange,
}: {
  page: number;
  pages: number;
  total?: number;
  unit?: string;
  onChange: (page: number) => void;
}) => {
  if (pages <= 1) {
    return total !== undefined ? (
      <div className="border-t border-slate-100 px-5 py-3 text-xs font-bold text-slate-500 dark:border-slate-800">
        Tổng {total.toLocaleString()} {unit}
      </div>
    ) : null;
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-5 py-3 dark:border-slate-800">
      <span className="text-xs font-bold text-slate-500">
        Trang {page} / {pages}
        {total !== undefined ? ` · Tổng ${total.toLocaleString()} ${unit}` : ""}
      </span>
      <div className="flex gap-2">
        <SecondaryButton
          type="button"
          disabled={page <= 1}
          onClick={() => onChange(page - 1)}
          className="!px-3 !py-1.5 !text-xs"
        >
          Trước
        </SecondaryButton>
        <SecondaryButton
          type="button"
          disabled={page >= pages}
          onClick={() => onChange(page + 1)}
          className="!px-3 !py-1.5 !text-xs"
        >
          Sau
        </SecondaryButton>
      </div>
    </div>
  );
};

/** Nhãn form + trường nhập. */
export const FormField = ({
  label,
  children,
  hint,
}: {
  label: string;
  children: React.ReactNode;
  hint?: string;
}) => (
  <label className="block">
    <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
      {label}
    </span>
    <div className="mt-1.5">{children}</div>
    {hint ? <p className="mt-1 text-xs text-slate-400">{hint}</p> : null}
  </label>
);

export const inputClass =
  "w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-brand-500 focus:bg-white focus:ring-2 focus:ring-brand-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-800";

export default AdminPage;
