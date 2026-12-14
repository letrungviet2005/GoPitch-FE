import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  Calendar,
  Clock,
  ExternalLink,
  MapPin,
  RefreshCw,
  Ticket,
  User as UserIcon,
} from "lucide-react";
import { confirmPayment, getMyPaymentOrders } from "../../../services/paymentService";
import { errorMessage } from "../../../services/apiClient";
import type { MyPaymentOrder } from "../../../types/api";
import { resolveClubImage } from "../../../utils/courtImages";

type TabKey = "holds" | "bookings";

const STATE_META: Record<string, { label: string; cls: string }> = {
  BOOKED: { label: "Đã đặt", cls: "bg-emerald-100 text-emerald-800 border-emerald-200" },
  PENDING: { label: "Đang giữ chỗ", cls: "bg-amber-100 text-amber-800 border-amber-200" },
  PROCESSING: { label: "Đang xử lý thanh toán", cls: "bg-blue-100 text-blue-800 border-blue-200" },
  EXPIRED: { label: "Hết hạn giữ chỗ", cls: "bg-slate-100 text-slate-600 border-slate-200" },
  CANCELLED: { label: "Đã hủy", cls: "bg-slate-100 text-slate-600 border-slate-200" },
  CANCELLED_REFUND_PENDING: {
    label: "Đã hủy · Chờ hoàn tiền",
    cls: "bg-orange-100 text-orange-800 border-orange-200",
  },
  REFUNDED: { label: "Đã hoàn tiền", cls: "bg-teal-100 text-teal-800 border-teal-200" },
  PAID_CONFLICT: { label: "Cần đối soát", cls: "bg-red-100 text-red-700 border-red-200" },
};

function getStateMeta(state?: string) {
  return (
    STATE_META[state || ""] || {
      label: state || "Không xác định",
      cls: "bg-slate-100 text-slate-700 border-slate-200",
    }
  );
}

function formatRemaining(expiresAt?: string, nowMs?: number): string {
  if (!expiresAt) return "";
  const diffSec = Math.floor((new Date(expiresAt).getTime() - (nowMs ?? Date.now())) / 1000);
  if (diffSec <= 0) return "Đã hết hạn";
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  return `Còn ${mins} phút ${String(secs).padStart(2, "0")} giây`;
}

const BookingHistory: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get("tab");
  const activeTab: TabKey = tabParam === "holds" ? "holds" : "bookings";

  const [orders, setOrders] = useState<MyPaymentOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [checkingId, setCheckingId] = useState<number | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const loadOrders = useCallback(async () => {
    const token =
      localStorage.getItem("accessToken") || sessionStorage.getItem("accessToken");
    if (!token) {
      navigate("/signin");
      return;
    }
    try {
      setLoading(true);
      setError("");
      const data = await getMyPaymentOrders();
      setOrders(data);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  // Cập nhật đếm ngược mỗi giây cho các đơn đang giữ chỗ
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const activeHolds = useMemo(
    () =>
      orders.filter((o) => {
        const isPending = o.state === "PENDING" || o.state === "PROCESSING";
        if (!isPending) return false;
        if (o.expiresAt && new Date(o.expiresAt).getTime() <= nowMs) return false;
        return true;
      }),
    [orders, nowMs],
  );

  const visibleOrders = useMemo(() => {
    if (activeTab === "holds") return activeHolds;
    return orders;
  }, [activeTab, activeHolds, orders]);

  const setTab = (next: TabKey) => {
    const params = new URLSearchParams(searchParams);
    params.set("tab", next);
    setSearchParams(params, { replace: true });
  };

  const handleCheckStatus = async (orderCode: number) => {
    try {
      setCheckingId(orderCode);
      await confirmPayment({ orderCode: String(orderCode) });
      await loadOrders();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setCheckingId(null);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <div className="mx-auto max-w-[1520px] px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
              {activeTab === "holds" ? "Giữ chỗ của tôi" : "Sân đã đặt & Đơn hàng"}
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Theo dõi các khung giờ đang giữ chỗ chờ thanh toán và toàn bộ lịch sử đặt sân của tài khoản hiện tại.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => navigate("/profile")}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs sm:text-sm font-semibold text-slate-700"
            >
              <UserIcon size={15} aria-hidden="true" />
              Hồ sơ tài khoản
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => void loadOrders()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs sm:text-sm font-semibold text-slate-700 disabled:opacity-50"
            >
              <RefreshCw size={15} className={loading ? "animate-spin" : ""} aria-hidden="true" />
              Làm mới
            </button>
          </div>
        </header>

        {/* Thanh chuyển tab Giữ chỗ của tôi / Sân đã đặt */}
        <div
          role="tablist"
          aria-label="Phân loại đơn đặt sân"
          className="inline-flex rounded-xl bg-white border border-slate-200 p-1 gap-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "holds"}
            onClick={() => setTab("holds")}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors flex items-center gap-2 ${
              activeTab === "holds"
                ? "bg-emerald-600 text-white"
                : "text-slate-700 hover:bg-slate-100"
            }`}
          >
            <span>Giữ chỗ của tôi</span>
            <span
              className={`px-2 py-0.5 rounded-full text-xs ${
                activeTab === "holds"
                  ? "bg-white/20 text-white"
                  : "bg-amber-100 text-amber-800"
              }`}
            >
              {activeHolds.length}
            </span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "bookings"}
            onClick={() => setTab("bookings")}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors flex items-center gap-2 ${
              activeTab === "bookings"
                ? "bg-emerald-600 text-white"
                : "text-slate-700 hover:bg-slate-100"
            }`}
          >
            <span>Sân đã đặt</span>
            <span
              className={`px-2 py-0.5 rounded-full text-xs ${
                activeTab === "bookings"
                  ? "bg-white/20 text-white"
                  : "bg-slate-100 text-slate-700"
              }`}
            >
              {orders.length}
            </span>
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 flex flex-wrap items-center justify-between gap-3"
          >
            <span>Không thể tải danh sách đơn: {error}</span>
            <button
              type="button"
              onClick={() => void loadOrders()}
              className="px-3 py-1.5 rounded-lg bg-white border border-red-200 text-xs font-semibold hover:bg-red-50"
            >
              Thử lại
            </button>
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="bg-white border border-slate-200 rounded-2xl p-5 h-44 animate-pulse"
              />
            ))}
          </div>
        ) : visibleOrders.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3">
            <Ticket size={36} className="mx-auto text-slate-300" aria-hidden="true" />
            <p className="text-base font-semibold text-slate-800">
              {activeTab === "holds"
                ? "Bạn không có giữ chỗ nào đang chờ thanh toán."
                : "Bạn chưa có đơn đặt sân nào."}
            </p>
            <p className="text-sm text-slate-500">
              Hãy chọn sân và khung giờ phù hợp hoặc dùng nút Hỏi sân góc dưới phải để đặt nhanh.
            </p>
            <button
              type="button"
              onClick={() => navigate("/pitch")}
              className="inline-flex px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold"
            >
              Khám phá danh sách sân
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {visibleOrders.map((o) => {
              const expiredByClock =
                (o.state === "PENDING" || o.state === "PROCESSING") &&
                Boolean(o.expiresAt) &&
                new Date(o.expiresAt!).getTime() <= nowMs;
              const displayState = expiredByClock ? "EXPIRED" : o.state;
              const meta = getStateMeta(displayState);
              const canPay =
                Boolean(o.canContinuePayment) &&
                !expiredByClock &&
                Boolean(o.checkoutUrl);
              const img = resolveClubImage({
                id: o.clubId,
                name: o.clubName,
                sport: o.clubSport,
                imageAvatar: o.clubImageAvatar,
              });

              return (
                <article
                  key={o.orderCode}
                  className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4 hover:border-slate-300 transition-colors"
                >
                  <div className="flex gap-4">
                    <div className="w-24 h-24 rounded-xl overflow-hidden bg-slate-100 border border-slate-200 shrink-0 relative hidden sm:block">
                      {img.src ? (
                        <img
                          src={img.src}
                          alt={img.alt}
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-slate-100 to-emerald-50 px-2 text-center">
                          <span className="text-[10px] font-bold uppercase text-emerald-700">
                            {o.clubSport || "Thể thao"}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-500">
                          Đơn #{o.orderCode}
                          {o.billId ? ` · Hóa đơn #${o.billId}` : ""}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-md border text-[11px] font-semibold ${meta.cls}`}
                        >
                          {meta.label}
                        </span>
                      </div>

                      <h2 className="text-base font-bold text-slate-900 truncate">
                        {o.clubName || "Sân thể thao"}
                        {o.pitchName ? ` — ${o.pitchName}` : ""}
                      </h2>

                      {o.clubAddress && (
                        <p className="text-xs text-slate-600 flex items-center gap-1 truncate">
                          <MapPin size={13} className="shrink-0 text-slate-400" aria-hidden="true" />
                          <span className="truncate">{o.clubAddress}</span>
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-700 pt-0.5">
                        {o.date && (
                          <span className="inline-flex items-center gap-1">
                            <Calendar size={13} className="text-slate-400" aria-hidden="true" />
                            {o.date}
                          </span>
                        )}
                        {o.startTime && o.endTime && (
                          <span className="inline-flex items-center gap-1 font-semibold">
                            <Clock size={13} className="text-slate-400" aria-hidden="true" />
                            {o.startTime}–{o.endTime}
                            {o.slotCount ? ` (${o.slotCount} ô)` : ""}
                          </span>
                        )}
                      </div>

                      {(displayState === "PENDING" || displayState === "PROCESSING") && o.expiresAt && (
                        <p className="text-xs text-amber-700 font-medium">
                          Hạn giữ chỗ: {new Date(o.expiresAt).toLocaleString("vi-VN")} ({formatRemaining(o.expiresAt, nowMs)})
                        </p>
                      )}

                      {o.refundReference && (
                        <p className="text-xs text-teal-700">
                          Mã hoàn tiền: <strong>{o.refundReference}</strong>
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-[11px] text-slate-500">Tổng tiền</p>
                      <p className="text-base font-bold text-emerald-700">
                        {o.amount.toLocaleString("vi-VN")} VND
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {canPay && (
                        <a
                          href={o.checkoutUrl!}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors"
                        >
                          Tiếp tục thanh toán
                          <ExternalLink size={13} aria-hidden="true" />
                        </a>
                      )}
                      {(displayState === "PENDING" || displayState === "PROCESSING") && (
                        <button
                          type="button"
                          disabled={checkingId === o.orderCode}
                          onClick={() => void handleCheckStatus(o.orderCode)}
                          className="px-3 py-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold disabled:opacity-50"
                        >
                          {checkingId === o.orderCode ? "Đang kiểm tra..." : "Kiểm tra trạng thái"}
                        </button>
                      )}
                      {o.clubId && (
                        <button
                          type="button"
                          onClick={() => navigate(`/detailpitch/${o.clubId}`)}
                          className="px-3 py-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold"
                        >
                          Xem sân
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default BookingHistory;
