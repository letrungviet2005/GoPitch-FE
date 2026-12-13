import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  Building2,
  CalendarDays,
  ChevronDown,
  Download,
  RefreshCw,
  TrendingUp,
  UserRound,
  Wallet,
} from "lucide-react";
import {
  AdminCard,
  AdminPage,
  EmptyState,
  ErrorAlert,
  LoadingState,
  PrimaryButton,
  SecondaryButton,
  StatCard,
  inputClass,
} from "../../../components/admin/AdminUI";
import PageMeta from "../../../components/common/PageMeta";
import {
  getRevenueAnalysis,
  type OwnerRevenue,
  type RevenueAnalysis,
} from "../../../services/adminService";

const today = () => new Date().toLocaleDateString("en-CA");

const formatVnd = (value: number) => `${value.toLocaleString("vi-VN")} ₫`;

/**
 * Phân tích doanh thu theo từng chủ sân.
 *
 * Đơn vị phân tích là chủ sân chứ không phải CLB: một chủ có thể sở hữu
 * nhiều CLB, và doanh thu phải gộp theo chủ để biết ai đang đóng góp nhiều
 * nhất. Mỗi chủ mở rộng ra để xem tiếp doanh thu theo từng CLB của họ.
 */
export default function RevenueAnalysisPage() {
  const [from, setFrom] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 29);
    return d.toLocaleDateString("en-CA");
  });
  const [to, setTo] = useState(today);
  const [data, setData] = useState<RevenueAnalysis | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [expanded, setExpanded] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setData(await getRevenueAnalysis({ from, to }));
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Không tải được số liệu doanh thu",
      );
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [from, to]);

  useEffect(() => {
    void load();
  }, [load]);

  const dailyRows = useMemo(() => Object.entries(data?.daily ?? {}), [data]);
  const maxDaily = useMemo(
    () => Math.max(1, ...dailyRows.map(([, value]) => value)),
    [dailyRows],
  );
  const maxOwner = useMemo(
    () => Math.max(1, ...(data?.owners ?? []).map(o => o.total)),
    [data],
  );

  const exportCsv = () => {
    if (!data) return;
    const header = [
      "Chu san",
      "Email",
      "So CLB",
      "Doanh thu (VND)",
      "So hoa don",
      "Da thanh toan",
    ];
    const lines = data.owners.map(o =>
      [
        o.ownerName,
        o.ownerEmail,
        o.clubCount,
        o.total,
        o.count,
        o.paidCount,
      ].join(","),
    );
    // BOM để Excel đọc đúng tiếng Việt có dấu.
    const csv = "\uFEFF" + [header.join(","), ...lines].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `doanh-thu-chu-san-${from}_${to}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const toggle = (ownerId: number) =>
    setExpanded(current => (current === ownerId ? null : ownerId));

  return (
    <AdminPage
      title="Phân tích doanh thu"
      description="Doanh thu theo từng chủ sân trong khoảng ngày đã chọn. Mỗi chủ tách tiếp theo CLB sở hữu."
      actions={
        <>
          <SecondaryButton type="button" onClick={() => void load()}>
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
            Làm mới
          </SecondaryButton>
          <PrimaryButton type="button" onClick={exportCsv} disabled={!data}>
            <Download size={16} />
            Xuất CSV
          </PrimaryButton>
        </>
      }
    >
      <PageMeta title="Phân tích doanh thu | GoPitch" />

      <AdminCard className="!p-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-end">
          <label className="flex-1">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Từ ngày
            </span>
            <input
              type="date"
              value={from}
              max={to}
              onChange={e => setFrom(e.target.value)}
              className={`${inputClass} mt-1.5`}
            />
          </label>
          <label className="flex-1">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Đến ngày
            </span>
            <input
              type="date"
              value={to}
              min={from}
              onChange={e => setTo(e.target.value)}
              className={`${inputClass} mt-1.5`}
            />
          </label>
          <PrimaryButton
            type="button"
            onClick={() => void load()}
            disabled={loading}
          >
            <CalendarDays size={16} />
            Xem phân tích
          </PrimaryButton>
        </div>
      </AdminCard>

      <ErrorAlert message={error} />

      {loading ? (
        <AdminCard>
          <LoadingState label="Đang tổng hợp doanh thu theo chủ sân…" />
        </AdminCard>
      ) : !data ? null : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Tổng doanh thu"
              value={formatVnd(data.total)}
              hint={`${data.from} → ${data.to}`}
              icon={<Wallet size={20} />}
              tone="success"
            />
            <StatCard
              label="Hóa đơn đã thanh toán"
              value={data.paidCount.toLocaleString("vi-VN")}
              hint={`Trên tổng ${data.count.toLocaleString("vi-VN")} hóa đơn`}
              icon={<TrendingUp size={20} />}
            />
            <StatCard
              label="Chủ sân có doanh thu"
              value={data.owners.length.toLocaleString("vi-VN")}
              hint="Số chủ phát sinh hóa đơn trong khoảng"
              icon={<UserRound size={20} />}
              tone="warning"
            />
            <StatCard
              label="CLB được vận hành"
              value={data.owners
                .reduce((sum, o) => sum + o.clubCount, 0)
                .toLocaleString("vi-VN")}
              hint="Tổng số CLB của các chủ trong báo cáo"
              icon={<Building2 size={20} />}
            />
          </div>

          <div className="grid gap-6 xl:grid-cols-3">
            <AdminCard className="xl:col-span-2">
              <div className="border-b border-slate-100 px-5 py-4 dark:border-slate-800">
                <h2 className="text-base font-black text-slate-800 dark:text-white">
                  Doanh thu theo chủ sân
                </h2>
                <p className="text-xs text-slate-500">
                  Sắp xếp giảm dần. Bấm để xem doanh thu theo từng CLB.
                </p>
              </div>

              {data.owners.length === 0 ? (
                <EmptyState
                  title="Không có doanh thu trong khoảng ngày"
                  description="Hãy chọn khoảng thời gian khác hoặc kiểm tra lịch sử đặt sân."
                  icon={<BarChart3 size={40} />}
                />
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {data.owners.map((owner: OwnerRevenue) => (
                    <OwnerRow
                      key={owner.ownerId}
                      owner={owner}
                      ratio={owner.total / maxOwner}
                      expanded={expanded === owner.ownerId}
                      onToggle={() => toggle(owner.ownerId)}
                    />
                  ))}
                </ul>
              )}
            </AdminCard>

            <AdminCard>
              <div className="border-b border-slate-100 px-5 py-4 dark:border-slate-800">
                <h2 className="text-base font-black text-slate-800 dark:text-white">
                  Doanh thu theo ngày
                </h2>
                <p className="text-xs text-slate-500">
                  Chỉ tính hóa đơn đã thanh toán.
                </p>
              </div>
              {dailyRows.length === 0 ? (
                <EmptyState title="Chưa có dữ liệu theo ngày" />
              ) : (
                <div className="max-h-[420px] space-y-3 overflow-y-auto px-5 py-4">
                  {dailyRows.map(([day, value]) => (
                    <div key={day}>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-slate-600 dark:text-slate-300">
                          {day}
                        </span>
                        <span className="font-black text-slate-800 dark:text-white">
                          {formatVnd(value)}
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-brand-400 to-brand-600 transition-all"
                          style={{ width: `${(value / maxDaily) * 100}%` }}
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

function OwnerRow({
  owner,
  ratio,
  expanded,
  onToggle,
}: {
  owner: OwnerRevenue;
  ratio: number;
  expanded: boolean;
  onToggle: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={expanded}
        className="flex w-full items-center gap-4 px-5 py-4 text-left transition hover:bg-slate-50 dark:hover:bg-slate-800/40"
      >
        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-sm font-black text-brand-600 dark:bg-brand-500/15 dark:text-brand-400">
          {owner.ownerName.slice(0, 1).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold text-slate-800 dark:text-white">
            {owner.ownerName}
          </p>
          <p className="truncate text-xs text-slate-500">{owner.ownerEmail}</p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all"
              style={{ width: `${ratio * 100}%` }}
            />
          </div>
          <p className="mt-1 text-[11px] text-slate-400">
            {owner.clubCount} CLB · {owner.paidCount}/{owner.count} hóa đơn đã
            thanh toán
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="font-black text-emerald-600 dark:text-emerald-400">
            {formatVnd(owner.total)}
          </p>
        </div>
        <ChevronDown
          size={18}
          className={`shrink-0 text-slate-400 transition-transform ${expanded ? "rotate-180" : ""}`}
        />
      </button>

      {expanded ? (
        <ul className="space-y-2 bg-slate-50 px-5 pb-4 pt-1 dark:bg-slate-800/30">
          {owner.clubs.map(club => (
            <li
              key={club.clubId}
              className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm dark:border-slate-700 dark:bg-slate-900"
            >
              <span className="min-w-0 truncate font-semibold text-slate-700 dark:text-slate-200">
                {club.clubName}
              </span>
              <span className="ml-3 shrink-0 font-black text-slate-800 dark:text-white">
                {formatVnd(club.total)}
                <span className="ml-2 text-xs font-normal text-slate-400">
                  {club.paidCount}/{club.count}
                </span>
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </li>
  );
}
