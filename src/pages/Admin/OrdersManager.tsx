import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Receipt,
  RefreshCw,
  RotateCcw,
  Search,
  XCircle,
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
  SuccessAlert,
  inputClass,
} from "../../components/admin/AdminUI";
import PageMeta from "../../components/common/PageMeta";
import { errorMessage } from "../../services/apiClient";
import {
  cancelAdminOrder,
  getAdminOrders,
  refundAdminOrder,
  type AdminPaymentOrder,
} from "../../services/adminService";

const STATE_OPTIONS = [
  { value: "", label: "Tất cả trạng thái" },
  { value: "BOOKED", label: "Đã đặt (BOOKED)" },
  { value: "PENDING", label: "Đang giữ chỗ (PENDING)" },
  { value: "PROCESSING", label: "Đang xử lý (PROCESSING)" },
  { value: "PAID_CONFLICT", label: "Xung đột cần đối soát" },
  { value: "CANCELLED_REFUND_PENDING", label: "Chờ hoàn tiền" },
  { value: "REFUNDED", label: "Đã hoàn tiền" },
  { value: "EXPIRED", label: "Hết hạn giữ chỗ" },
  { value: "CANCELLED", label: "Đã hủy" },
];

const STATE_BADGE: Record<string, { label: string; cls: string }> = {
  BOOKED: {
    label: "Đã đặt",
    cls: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300",
  },
  PENDING: {
    label: "Đang giữ chỗ",
    cls: "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300",
  },
  PROCESSING: {
    label: "Đang thanh toán",
    cls: "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-500/30 dark:bg-blue-500/15 dark:text-blue-300",
  },
  PAID_CONFLICT: {
    label: "Xung đột · Cần hoàn tiền",
    cls: "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300",
  },
  CANCELLED_REFUND_PENDING: {
    label: "Chờ hoàn tiền",
    cls: "border-orange-200 bg-orange-50 text-orange-700 dark:border-orange-500/30 dark:bg-orange-500/15 dark:text-orange-300",
  },
  REFUNDED: {
    label: "Đã hoàn tiền",
    cls: "border-teal-200 bg-teal-50 text-teal-700 dark:border-teal-500/30 dark:bg-teal-500/15 dark:text-teal-300",
  },
  EXPIRED: {
    label: "Hết hạn",
    cls: "border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300",
  },
  CANCELLED: {
    label: "Đã hủy",
    cls: "border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300",
  },
};

function formatDateTime(iso?: string | null) {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString("vi-VN");
}

function formatSlotRange(start: string, end: string) {
  const datePart = start.slice(0, 10);
  const startTime = start.slice(11, 16);
  const endTime = end.slice(11, 16);
  return `${datePart} · ${startTime}–${endTime}`;
}

export default function OrdersManager() {
  const isAdmin =
    (localStorage.getItem("userRole") || sessionStorage.getItem("userRole"))?.toLowerCase() ===
    "admin";

  const [orders, setOrders] = useState<AdminPaymentOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [stateFilter, setStateFilter] = useState("");
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [refundTarget, setRefundTarget] = useState<AdminPaymentOrder | null>(null);
  const [refundRef, setRefundRef] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await getAdminOrders({
        state: stateFilter || undefined,
        search: search.trim() || undefined,
      });
      setOrders(data);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [stateFilter, search]);

  useEffect(() => {
    void load();
  }, [load]);

  const stats = useMemo(() => {
    const booked = orders.filter((o) => o.state === "BOOKED");
    const pending = orders.filter((o) => o.state === "PENDING" || o.state === "PROCESSING");
    const needRefund = orders.filter(
      (o) => o.state === "PAID_CONFLICT" || o.state === "CANCELLED_REFUND_PENDING",
    );
    const totalBookedAmount = booked.reduce((sum, o) => sum + (o.amount || 0), 0);
    return {
      total: orders.length,
      bookedCount: booked.length,
      pendingCount: pending.length,
      needRefundCount: needRefund.length,
      totalBookedAmount,
    };
  }, [orders]);

  const handleCancel = async (order: AdminPaymentOrder) => {
    const msg =
      order.state === "BOOKED"
        ? `Xác nhận hủy đơn đã thanh toán #${order.orderCode} và giải phóng khung giờ?`
        : `Xác nhận hủy giữ chỗ đơn #${order.orderCode} và nhả khung giờ ngay?`;
    if (!window.confirm(msg)) return;
    setBusyId(order.orderCode);
    setError("");
    setNotice("");
    try {
      await cancelAdminOrder(order.orderCode);
      setNotice(`Đã hủy đơn #${order.orderCode} và cập nhật lại trạng thái khung giờ.`);
      await load();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refundTarget || !refundRef.trim()) return;
    setBusyId(refundTarget.orderCode);
    setError("");
    setNotice("");
    try {
      await refundAdminOrder(refundTarget.orderCode, refundRef.trim());
      setNotice(`Đã xác nhận hoàn tiền cho đơn #${refundTarget.orderCode} (Mã: ${refundRef.trim()}).`);
      setRefundTarget(null);
      setRefundRef("");
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const exportCsv = () => {
    const header = ["Ma don", "Trang thai", "Khach hang", "Email", "CLB", "So tien (VND)", "Tao luc"];
    const rows = orders.map((o) =>
      [
        o.orderCode,
        o.state,
        `"${(o.customerName || "").replace(/"/g, '""')}"`,
        o.customerEmail,
        `"${(o.clubName || "").replace(/"/g, '""')}"`,
        o.amount,
        o.createdAt || "",
      ].join(","),
    );
    const csv = "\uFEFF" + [header.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `don-dat-san-gopitch-${new Date().toLocaleDateString("en-CA")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AdminPage
      title="Đơn đặt sân & Giao dịch PayOS"
      description="Theo dõi toàn bộ giữ chỗ 15 phút, đơn đã thanh toán VietQR, hủy giữ chỗ và xác nhận hoàn tiền đối soát."
      actions={
        <>
          <SecondaryButton type="button" onClick={() => void load()} disabled={loading}>
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
            Làm mới
          </SecondaryButton>
          <PrimaryButton type="button" onClick={exportCsv} disabled={orders.length === 0}>
            <Download size={16} />
            Xuất CSV
          </PrimaryButton>
        </>
      }
    >
      <PageMeta title="Đơn đặt sân & PayOS | GoPitch" />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Tổng đơn hiển thị"
          value={stats.total.toLocaleString("vi-VN")}
          hint="Tất cả đơn đặt & giữ chỗ"
          icon={<Receipt size={20} />}
        />
        <StatCard
          label="Đã thanh toán"
          value={stats.bookedCount.toLocaleString("vi-VN")}
          hint={`Tổng ${stats.totalBookedAmount.toLocaleString("vi-VN")} ₫`}
          icon={<CheckCircle2 size={20} />}
          tone="success"
        />
        <StatCard
          label="Đang giữ chỗ"
          value={stats.pendingCount.toLocaleString("vi-VN")}
          hint="Hết hạn tự động sau 15 phút"
          icon={<Clock size={20} />}
          tone="warning"
        />
        <StatCard
          label="Cần đối soát / Hoàn tiền"
          value={stats.needRefundCount.toLocaleString("vi-VN")}
          hint="Xung đột lịch hoặc hủy sau thanh toán"
          icon={<AlertTriangle size={20} />}
          tone={stats.needRefundCount > 0 ? "error" : "brand"}
        />
      </div>

      <AdminCard className="!p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search
              size={16}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && void load()}
              placeholder="Tìm theo mã đơn, tên khách, email hoặc tên CLB..."
              className={`${inputClass} pl-10`}
            />
          </div>
          <select
            aria-label="Lọc trạng thái đơn"
            value={stateFilter}
            onChange={(e) => setStateFilter(e.target.value)}
            className={`${inputClass} md:w-64`}
          >
            {STATE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          <PrimaryButton type="button" onClick={() => void load()} disabled={loading}>
            Lọc đơn
          </PrimaryButton>
        </div>
      </AdminCard>

      <ErrorAlert message={error} />
      <SuccessAlert message={notice} />

      {refundTarget && (
        <AdminCard className="border-amber-200 bg-amber-50/60 !p-5 dark:border-amber-500/30 dark:bg-amber-500/10">
          <form onSubmit={handleConfirmRefund} className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Xác nhận đã hoàn tiền cho đơn #{refundTarget.orderCode} ({refundTarget.amount.toLocaleString("vi-VN")} ₫)
              </h2>
              <button
                type="button"
                onClick={() => setRefundTarget(null)}
                className="text-xs font-semibold text-slate-500 hover:text-slate-800"
              >
                Đóng
              </button>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <input
                type="text"
                required
                value={refundRef}
                onChange={(e) => setRefundRef(e.target.value)}
                placeholder="Nhập mã giao dịch hoàn tiền (VD: FT263480019283)"
                className={`${inputClass} flex-1 bg-white`}
              />
              <PrimaryButton type="submit" disabled={busyId === refundTarget.orderCode}>
                <RotateCcw size={16} />
                Lưu xác nhận hoàn tiền
              </PrimaryButton>
            </div>
          </form>
        </AdminCard>
      )}

      <AdminCard>
        {loading ? (
          <LoadingState label="Đang tải danh sách đơn đặt sân..." />
        ) : orders.length === 0 ? (
          <EmptyState
            title="Chưa có đơn đặt sân nào khớp bộ lọc"
            description="Thử chọn trạng thái 'Tất cả trạng thái' hoặc tạo một đơn đặt sân từ trang khách / chatbot."
            icon={<Receipt size={40} />}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3.5">Mã đơn</th>
                  <th className="px-5 py-3.5">Khách hàng</th>
                  <th className="px-5 py-3.5">CLB & Khung giờ</th>
                  <th className="px-5 py-3.5">Số tiền</th>
                  <th className="px-5 py-3.5">Trạng thái</th>
                  <th className="px-5 py-3.5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {orders.map((order) => {
                  const badge = STATE_BADGE[order.state] || {
                    label: order.state,
                    cls: "border-slate-200 bg-slate-100 text-slate-700",
                  };
                  const canCancel =
                    order.state === "PENDING" ||
                    order.state === "PROCESSING" ||
                    (order.state === "BOOKED" && !!order.billId);
                  const canRefund =
                    isAdmin &&
                    (order.state === "PAID_CONFLICT" ||
                      order.state === "CANCELLED_REFUND_PENDING");
                  return (
                    <tr
                      key={order.orderCode}
                      className="transition hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-5 py-4 align-top">
                        <p className="font-bold text-slate-900 dark:text-white">
                          #{order.orderCode}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {formatDateTime(order.createdAt)}
                        </p>
                        {order.billId && (
                          <p className="mt-0.5 text-[11px] font-medium text-emerald-600">
                            Hóa đơn #{order.billId}
                          </p>
                        )}
                      </td>
                      <td className="px-5 py-4 align-top">
                        <p className="font-semibold text-slate-800 dark:text-slate-100">
                          {order.customerName || "Khách hàng"}
                        </p>
                        <p className="text-xs text-slate-500">{order.customerEmail}</p>
                      </td>
                      <td className="px-5 py-4 align-top">
                        <p className="font-semibold text-slate-800 dark:text-slate-100">
                          {order.clubName}
                        </p>
                        <div className="mt-1 space-y-0.5">
                          {order.slots.map((s) => (
                            <p key={s.calendarId} className="text-xs text-slate-500">
                              {s.pitchName}: {formatSlotRange(s.startTime, s.endTime)}
                            </p>
                          ))}
                        </div>
                      </td>
                      <td className="px-5 py-4 align-top font-bold text-slate-900 dark:text-white">
                        {order.amount.toLocaleString("vi-VN")} ₫
                      </td>
                      <td className="px-5 py-4 align-top">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-bold ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                        {order.state === "PENDING" && order.expiresAt && (
                          <p className="mt-1 text-[11px] text-amber-600">
                            Hạn: {formatDateTime(order.expiresAt)}
                          </p>
                        )}
                        {order.refundReference && (
                          <p className="mt-1 text-[11px] text-teal-600">
                            Mã hoàn: {order.refundReference}
                          </p>
                        )}
                      </td>
                      <td className="px-5 py-4 align-top text-right">
                        <div className="flex flex-wrap justify-end gap-2">
                          {order.checkoutUrl && order.state === "PENDING" && (
                            <a
                              href={order.checkoutUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                            >
                              <ExternalLink size={13} />
                              Link PayOS
                            </a>
                          )}
                          {canCancel && (
                            <button
                              type="button"
                              disabled={busyId === order.orderCode}
                              onClick={() => void handleCancel(order)}
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                            >
                              <XCircle size={13} />
                              Hủy đơn
                            </button>
                          )}
                          {canRefund && (
                            <button
                              type="button"
                              disabled={busyId === order.orderCode}
                              onClick={() => {
                                setRefundTarget(order);
                                setRefundRef("");
                              }}
                              className="inline-flex items-center gap-1 rounded-lg bg-brand-500 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-brand-600 disabled:opacity-50"
                            >
                              <RotateCcw size={13} />
                              Hoàn tiền
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </AdminCard>
    </AdminPage>
  );
}
