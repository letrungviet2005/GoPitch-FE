import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock,
  Receipt,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import {
  AdminCard,
  AdminPage,
  EmptyState,
  ErrorAlert,
  LoadingState,
  SecondaryButton,
  StatCard,
} from "../../../components/admin/AdminUI";
import PageMeta from "../../../components/common/PageMeta";
import { errorMessage } from "../../../services/apiClient";
import {
  getAdminOrders,
  getDashboardMetrics,
  type AdminPaymentOrder,
  type DashboardMetrics,
} from "../../../services/adminService";

const formatVnd = (value?: number) => `${(value ?? 0).toLocaleString("vi-VN")} ₫`;

export default function Home() {
  const isAdmin =
    (localStorage.getItem("userRole") || sessionStorage.getItem("userRole"))?.toLowerCase() ===
    "admin";

  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [recentOrders, setRecentOrders] = useState<AdminPaymentOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [m, orders] = await Promise.all([
        isAdmin ? getDashboardMetrics() : Promise.resolve(null),
        getAdminOrders().catch(() => []),
      ]);
      setMetrics(m);
      setRecentOrders(orders.slice(0, 6));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    void load();
  }, [load]);

  const quickLinks = [
    {
      title: "Đơn đặt sân & PayOS",
      desc: "Xem giữ chỗ 15 phút, đơn VietQR, hủy đơn & hoàn tiền.",
      to: "/admin/orders",
      icon: <Receipt size={20} />,
    },
    {
      title: "Quản lý CLB & Sân",
      desc: "Thêm mới, cập nhật giá, ảnh và mô hình 3D sân thể thao.",
      to: "/admin/clubs",
      icon: <Building2 size={20} />,
    },
    {
      title: "Lịch sân & Bảo trì",
      desc: "Sinh lịch theo bảng giá, khóa hoặc mở lại từng khung giờ.",
      to: "/admin/calendar",
      icon: <CalendarDays size={20} />,
    },
    {
      title: "Hóa đơn & Doanh thu",
      desc: "Báo cáo doanh thu theo ngày và lịch sử giao dịch.",
      to: "/admin/revenue",
      icon: <Wallet size={20} />,
    },
    ...(isAdmin
      ? [
          {
            title: "Duyệt sân & Mô hình 3D",
            desc: "Phê duyệt hoặc từ chối hồ sơ sân và file GLB mới.",
            to: "/admin/moderation",
            icon: <ShieldCheck size={20} />,
          },
          {
            title: "AI Playground (NLP)",
            desc: "Trực quan hóa 21 bước Hybrid RAG, BGE-M3 & Gemini.",
            to: "/admin/ai-playground",
            icon: <Bot size={20} />,
          },
        ]
      : []),
  ];

  return (
    <AdminPage
      title="Tổng quan quản trị GoPitch"
      description={
        isAdmin
          ? "Theo dõi tình trạng hệ thống, doanh thu đã thanh toán, duyệt sân, giữ chỗ PayOS và AI Chatbot theo thời gian thực."
          : "Quản lý cụm sân, lịch đặt, đơn hàng PayOS và báo cáo doanh thu của bạn."
      }
      actions={
        <SecondaryButton type="button" onClick={() => void load()} disabled={loading}>
          <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
          Làm mới số liệu
        </SecondaryButton>
      }
    >
      <PageMeta title="Tổng quan quản trị | GoPitch" />
      <ErrorAlert message={error} />

      {loading ? (
        <AdminCard>
          <LoadingState label="Đang tổng hợp số liệu hệ thống..." />
        </AdminCard>
      ) : (
        <>
          {isAdmin && metrics && (
            <>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard
                  label="Tổng doanh thu"
                  value={formatVnd(metrics.revenue)}
                  hint="Tổng hóa đơn đã thanh toán"
                  icon={<Wallet size={20} />}
                  tone="success"
                />
                <StatCard
                  label="Tổng cụm sân (CLB)"
                  value={metrics.clubs.toLocaleString("vi-VN")}
                  hint={`${(metrics.activeClubs ?? metrics.clubs).toLocaleString("vi-VN")} CLB đang hoạt động`}
                  icon={<Building2 size={20} />}
                />
                <StatCard
                  label="Tài khoản hệ thống"
                  value={metrics.users.toLocaleString("vi-VN")}
                  hint="Người chơi, Chủ sân & Admin"
                  icon={<Users size={20} />}
                  tone="brand"
                />
                <StatCard
                  label="Hóa đơn đặt sân"
                  value={metrics.bills.toLocaleString("vi-VN")}
                  hint={`${(metrics.paidOrders ?? 0).toLocaleString("vi-VN")} đơn hoàn tất qua PayOS`}
                  icon={<TrendingUp size={20} />}
                  tone="success"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <Link
                  to="/admin/moderation"
                  className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-brand-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex size-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                      <ShieldCheck size={20} />
                    </span>
                    <div>
                      <p className="text-xs font-bold uppercase text-slate-400">Chờ duyệt sân / 3D</p>
                      <p className="text-xl font-black text-slate-900 dark:text-white">
                        {(metrics.pendingModeration ?? 0).toLocaleString("vi-VN")}
                      </p>
                    </div>
                  </div>
                  <ArrowRight size={18} className="text-slate-400" />
                </Link>

                <Link
                  to="/admin/orders"
                  className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-brand-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex size-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                      <Clock size={20} />
                    </span>
                    <div>
                      <p className="text-xs font-bold uppercase text-slate-400">Đang giữ chỗ 15p</p>
                      <p className="text-xl font-black text-slate-900 dark:text-white">
                        {(metrics.activeHolds ?? 0).toLocaleString("vi-VN")}
                      </p>
                    </div>
                  </div>
                  <ArrowRight size={18} className="text-slate-400" />
                </Link>

                <Link
                  to="/admin/orders"
                  className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-rose-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex size-10 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                      <AlertTriangle size={20} />
                    </span>
                    <div>
                      <p className="text-xs font-bold uppercase text-slate-400">Xung đột cần đối soát</p>
                      <p className="text-xl font-black text-slate-900 dark:text-white">
                        {(metrics.conflictOrders ?? 0).toLocaleString("vi-VN")}
                      </p>
                    </div>
                  </div>
                  <ArrowRight size={18} className="text-slate-400" />
                </Link>
              </div>
            </>
          )}

          <div className="grid gap-6 xl:grid-cols-3">
            <AdminCard className="xl:col-span-2">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Đơn đặt sân & Giữ chỗ gần nhất
                  </h2>
                  <p className="text-xs text-slate-500">
                    Cập nhật trực tiếp từ hệ thống thanh toán PayOS
                  </p>
                </div>
                <Link
                  to="/admin/orders"
                  className="inline-flex items-center gap-1 text-xs font-bold text-brand-600 hover:text-brand-700"
                >
                  Xem tất cả <ArrowRight size={14} />
                </Link>
              </div>
              {recentOrders.length === 0 ? (
                <EmptyState
                  title="Chưa phát sinh đơn đặt sân"
                  description="Khi người chơi đặt sân trên Web hoặc qua Chatbot, đơn hàng sẽ hiển thị ngay tại đây."
                  icon={<Receipt size={36} />}
                />
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {recentOrders.map((order) => (
                    <div
                      key={order.orderCode}
                      className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 dark:text-white">
                          #{order.orderCode} · {order.clubName}
                        </p>
                        <p className="text-xs text-slate-500">
                          {order.customerName || order.customerEmail} ·{" "}
                          {order.slots.length} khung giờ
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-slate-900 dark:text-white">
                          {formatVnd(order.amount)}
                        </p>
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600">
                          <CheckCircle2 size={12} /> {order.state}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </AdminCard>

            <AdminCard>
              <div className="border-b border-slate-100 px-5 py-4 dark:border-slate-800">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Truy cập nhanh nghiệp vụ
                </h2>
                <p className="text-xs text-slate-500">Các chức năng quản trị chính</p>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {quickLinks.map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    className="flex items-start gap-3 px-5 py-3.5 transition hover:bg-slate-50 dark:hover:bg-slate-800/40"
                  >
                    <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400">
                      {item.icon}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-slate-800 dark:text-white">
                        {item.title}
                      </p>
                      <p className="text-xs text-slate-500">{item.desc}</p>
                    </div>
                    <ArrowRight size={15} className="mt-1 shrink-0 text-slate-400" />
                  </Link>
                ))}
              </div>
            </AdminCard>
          </div>
        </>
      )}
    </AdminPage>
  );
}
