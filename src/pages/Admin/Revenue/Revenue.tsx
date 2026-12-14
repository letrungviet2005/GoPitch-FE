import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  Download,
  Receipt,
  RefreshCw,
  Wallet,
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
  StatCard,
  inputClass,
} from "../../../components/admin/AdminUI";
import PageMeta from "../../../components/common/PageMeta";
import apiClient, { errorMessage } from "../../../services/apiClient";

type Row = {
  id: number;
  club: string;
  amount: number;
  paid: boolean;
  date: string;
  slots: { pitch: string; start: string; end: string }[];
};
type Report = {
  transactions: Row[];
  daily: Record<string, number>;
  total: number;
  paidCount: number;
  conflicts: { orderCode: number; amount: number; state: string }[];
};

const formatVnd = (v: number) => `${v.toLocaleString("vi-VN")} ₫`;

export default function Revenue() {
  const today = new Date().toLocaleDateString("en-CA");
  const [from, setFrom] = useState(today.slice(0, 8) + "01");
  const [to, setTo] = useState(today);
  const [data, setData] = useState<Report | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);

  const load = useCallback(async () => {
    setBusy(true);
    setError("");
    try {
      const res = await apiClient.get<Report>("/owner/operations/report", {
        params: { from, to },
      });
      setData(res.data);
      setPage(1);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }, [from, to]);

  useEffect(() => {
    void load();
  }, [load]);

  const dailyEntries = useMemo(() => Object.entries(data?.daily ?? {}), [data]);
  const maxDaily = useMemo(
    () => Math.max(1, ...dailyEntries.map(([, val]) => val)),
    [dailyEntries],
  );
  const pageSize = 10;
  const totalPages = Math.max(1, Math.ceil((data?.transactions.length ?? 0) / pageSize));
  const pagedRows = (data?.transactions ?? []).slice((page - 1) * pageSize, page * pageSize);

  const exportCsv = () => {
    if (!data) return;
    const header = ["Ma hoa don", "CLB", "Ngay tao", "So tien (VND)", "Trang thai"];
    const rows = data.transactions.map((r) =>
      [
        r.id,
        `"${(r.club || "").replace(/"/g, '""')}"`,
        r.date,
        r.amount,
        r.paid ? "Da thanh toan" : "Chua thanh toan",
      ].join(","),
    );
    const csv = "\uFEFF" + [header.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `hoa-don-doanh-thu-${from}_${to}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AdminPage
      title="Hóa đơn & Doanh thu"
      description="Báo cáo doanh thu thực thu theo khoảng ngày, chi tiết hóa đơn và cảnh báo giao dịch xung đột cần hoàn tiền."
      actions={
        <>
          <SecondaryButton type="button" onClick={() => void load()} disabled={busy}>
            <RefreshCw size={16} className={busy ? "animate-spin" : ""} />
            Làm mới
          </SecondaryButton>
          <PrimaryButton
            type="button"
            onClick={exportCsv}
            disabled={!data || data.transactions.length === 0}
          >
            <Download size={16} />
            Xuất CSV
          </PrimaryButton>
        </>
      }
    >
      <PageMeta title="Hóa đơn & Doanh thu | GoPitch" />

      <AdminCard className="!p-5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void load();
          }}
          className="flex flex-col gap-4 md:flex-row md:items-end"
        >
          <div className="flex-1">
            <FormField label="Từ ngày">
              <input
                required
                type="date"
                value={from}
                max={to}
                onChange={(e) => setFrom(e.target.value)}
                className={inputClass}
              />
            </FormField>
          </div>
          <div className="flex-1">
            <FormField label="Đến ngày">
              <input
                required
                type="date"
                value={to}
                min={from}
                onChange={(e) => setTo(e.target.value)}
                className={inputClass}
              />
            </FormField>
          </div>
          <PrimaryButton type="submit" disabled={busy}>
            <CalendarDays size={16} />
            {busy ? "Đang tải..." : "Xem báo cáo"}
          </PrimaryButton>
        </form>
      </AdminCard>

      <ErrorAlert message={error} />

      {busy ? (
        <AdminCard>
          <LoadingState label="Đang tổng hợp báo cáo doanh thu..." />
        </AdminCard>
      ) : !data ? null : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard
              label="Tổng doanh thu đã thanh toán"
              value={formatVnd(data.total)}
              hint={`${from} → ${to}`}
              icon={<Wallet size={20} />}
              tone="success"
            />
            <StatCard
              label="Hóa đơn đã thanh toán"
              value={data.paidCount.toLocaleString("vi-VN")}
              hint={`Trên tổng ${data.transactions.length.toLocaleString("vi-VN")} hóa đơn`}
              icon={<CheckCircle2 size={20} />}
            />
            <StatCard
              label="Đơn xung đột cần đối soát"
              value={data.conflicts.length.toLocaleString("vi-VN")}
              hint="Đã nhận tiền nhưng lịch bị trùng"
              icon={<AlertTriangle size={20} />}
              tone={data.conflicts.length > 0 ? "error" : "brand"}
            />
          </div>

          {data.conflicts.length > 0 && (
            <AdminCard className="border-rose-200 bg-rose-50/70 !p-4 dark:border-rose-500/30 dark:bg-rose-500/10">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1 text-sm text-rose-800 dark:text-rose-200">
                  {data.conflicts.map((c) => (
                    <p key={c.orderCode} role="alert" className="font-semibold">
                      Đơn #{c.orderCode}: đã nhận {formatVnd(c.amount)} nhưng lịch xung đột. Cần
                      liên hệ khách và hoàn tiền qua PayOS.
                    </p>
                  ))}
                </div>
                <Link
                  to="/admin/orders"
                  className="rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-rose-700"
                >
                  Xử lý hoàn tiền
                </Link>
              </div>
            </AdminCard>
          )}

          <div className="grid gap-6 xl:grid-cols-3">
            <AdminCard className="xl:col-span-2">
              <div className="border-b border-slate-100 px-5 py-4 dark:border-slate-800">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Danh sách hóa đơn ({data.transactions.length})
                </h2>
              </div>
              {pagedRows.length === 0 ? (
                <EmptyState
                  title="Không có hóa đơn trong khoảng ngày"
                  description="Thử chọn khoảng ngày rộng hơn hoặc tạo đơn đặt sân mới."
                  icon={<Receipt size={36} />}
                />
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {pagedRows.map((r) => (
                    <details key={r.id} className="group px-5 py-3.5">
                      <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 text-sm">
                        <div>
                          <span className="font-bold text-slate-900 dark:text-white">
                            #{r.id} · {r.club}
                          </span>
                          <span className="ml-2 text-xs text-slate-500">
                            {r.date ? new Date(r.date).toLocaleString("vi-VN") : "—"}
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-bold text-slate-900 dark:text-white">
                            {formatVnd(r.amount)}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                              r.paid
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-amber-50 text-amber-700"
                            }`}
                          >
                            {r.paid ? "Đã thanh toán" : "Chưa thanh toán"}
                          </span>
                        </div>
                      </summary>
                      <div className="mt-2.5 space-y-1 rounded-xl bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-800/50 dark:text-slate-300">
                        {r.slots.map((s, idx) => (
                          <p key={idx}>
                            • <strong>{s.pitch}</strong>: {String(s.start).slice(0, 16).replace("T", " ")} –{" "}
                            {String(s.end).slice(11, 16)}
                          </p>
                        ))}
                      </div>
                    </details>
                  ))}
                </div>
              )}
              <Pagination
                page={page}
                pages={totalPages}
                total={data.transactions.length}
                unit="hóa đơn"
                onChange={setPage}
              />
            </AdminCard>

            <AdminCard>
              <div className="border-b border-slate-100 px-5 py-4 dark:border-slate-800">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Doanh thu theo ngày
                </h2>
              </div>
              {dailyEntries.length === 0 ? (
                <EmptyState title="Chưa có dữ liệu theo ngày" />
              ) : (
                <div className="max-h-[420px] space-y-3 overflow-y-auto p-5">
                  {dailyEntries.map(([day, val]) => (
                    <div key={day}>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-600 dark:text-slate-300">
                          {day}
                        </span>
                        <span className="font-bold text-slate-900 dark:text-white">
                          {formatVnd(val)}
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <div
                          className="h-full rounded-full bg-brand-500 transition-all"
                          style={{ width: `${(val / maxDaily) * 100}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </AdminCard>
          </div>
        </>
      )}
    </AdminPage>
  );
}
