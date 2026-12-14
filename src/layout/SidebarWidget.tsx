import { Link } from "react-router-dom";

export default function SidebarWidget() {
  return (
    <div className="mx-auto mb-6 w-full max-w-60 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4 text-center dark:border-slate-800 dark:bg-white/[0.03]">
      <h3 className="mb-1 text-sm font-bold text-slate-900 dark:text-white">
        GoPitch Portal
      </h3>
      <p className="mb-3 text-xs text-slate-500 dark:text-slate-400">
        Hệ thống quản trị sân thể thao & AI đặt sân
      </p>
      <Link
        to="/"
        className="flex items-center justify-center rounded-xl bg-brand-500 px-3 py-2 text-xs font-bold text-white transition hover:bg-brand-600"
      >
        Về trang người chơi
      </Link>
    </div>
  );
}
