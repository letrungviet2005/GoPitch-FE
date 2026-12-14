import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Building2,
  CalendarDays,
  Edit,
  Eye,
  MapPin,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import {
  AdminCard,
  AdminPage,
  EmptyState,
  ErrorAlert,
  LoadingState,
  Pagination,
  PrimaryButton,
  SecondaryButton,
  StatusBadge,
  SuccessAlert,
  inputClass,
} from "../../../components/admin/AdminUI";
import PageMeta from "../../../components/common/PageMeta";
import { errorMessage } from "../../../services/apiClient";
import {
  deleteOwnerClub,
  getOwnerClubs,
  type OwnerClub,
  type PaginationMeta,
} from "../../../services/adminService";
import { resolveClubImage } from "../../../utils/courtImages";

export default function Club() {
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [clubs, setClubs] = useState<OwnerClub[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [meta, setMeta] = useState<PaginationMeta>({
    page: 1,
    pageSize: 10,
    pages: 1,
    total: 0,
  });

  const fetchClubs = useCallback(
    async (pageNumber: number = 1) => {
      setLoading(true);
      setError("");
      try {
        const data = await getOwnerClubs({
          page: pageNumber,
          size: meta.pageSize,
          name: searchTerm.trim() || undefined,
        });
        setClubs(data.result || []);
        if (data.meta) setMeta(data.meta);
      } catch (err) {
        setError(errorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [meta.pageSize, searchTerm],
  );

  useEffect(() => {
    void fetchClubs(1);
  }, [fetchClubs]);

  const handleDelete = async (club: OwnerClub, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!window.confirm(`Bạn chắc chắn muốn xóa cụm sân "${club.name}"?`)) return;
    setDeletingId(club.id);
    setError("");
    setNotice("");
    try {
      await deleteOwnerClub(club.id);
      setNotice(`Đã xóa cụm sân "${club.name}".`);
      await fetchClubs(meta.page);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <AdminPage
      title="Quản lý CLB & Sân thể thao"
      description={`Bạn đang quản lý ${meta.total.toLocaleString("vi-VN")} địa điểm kinh doanh trên hệ thống GoPitch.`}
      actions={
        <>
          <SecondaryButton
            type="button"
            onClick={() => void fetchClubs(meta.page)}
            disabled={loading}
          >
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
            Làm mới
          </SecondaryButton>
          <PrimaryButton type="button" onClick={() => navigate("/admin/clubs/add")}>
            <Plus size={16} />
            Thêm CLB mới
          </PrimaryButton>
        </>
      }
    >
      <PageMeta title="Quản lý CLB & Sân | GoPitch" />

      <AdminCard className="!p-4">
        <div className="flex flex-col gap-3 md:flex-row">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              size={16}
            />
            <input
              type="text"
              placeholder="Nhập tên cụm sân rồi bấm Enter để tìm..."
              className={`${inputClass} pl-10`}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && void fetchClubs(1)}
            />
          </div>
          <PrimaryButton type="button" onClick={() => void fetchClubs(1)} disabled={loading}>
            Tìm kiếm
          </PrimaryButton>
        </div>
      </AdminCard>

      <ErrorAlert message={error} />
      <SuccessAlert message={notice} />

      <AdminCard>
        {loading ? (
          <LoadingState label="Đang tải danh sách cụm sân..." />
        ) : clubs.length === 0 ? (
          <EmptyState
            title="Không tìm thấy cụm sân nào"
            description="Thử từ khóa khác hoặc bấm 'Thêm CLB mới' để tạo địa điểm."
            icon={<Building2 size={40} />}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                  <th className="px-6 py-3.5">Thông tin cụm sân</th>
                  <th className="px-6 py-3.5 text-center">Quy mô</th>
                  <th className="px-6 py-3.5">Trạng thái</th>
                  <th className="px-6 py-3.5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {clubs.map((club) => (
                  <tr
                    key={club.id}
                    onClick={() => navigate(`/admin/clubs/details/${club.id}`)}
                    className="group cursor-pointer transition hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                  >
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-4">
                        <div className="size-12 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-800">
                          <img
                            src={
                              resolveClubImage({
                                id: club.id,
                                name: club.name,
                                imageAvatar: club.imageAvatar,
                              }).src || undefined
                            }
                            className="size-full object-cover"
                            alt={club.name}
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate font-bold text-slate-900 transition-colors group-hover:text-brand-600 dark:text-white">
                            {club.name}
                          </p>
                          <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-slate-500">
                            <MapPin size={12} className="shrink-0" />
                            {club.address || "Chưa cập nhật địa chỉ"}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <span className="inline-flex items-center justify-center rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700 dark:border-blue-500/20 dark:bg-blue-500/10 dark:text-blue-400">
                        {club.pitches?.length || 0} sân con
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <StatusBadge active={club.active} inactiveLabel="Tạm nghỉ" />
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          title="Xem trang khách"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/detailpitch/${club.id}`);
                          }}
                          className="rounded-lg border border-slate-200 p-2 text-slate-500 transition hover:bg-slate-50 hover:text-brand-600 dark:border-slate-700"
                        >
                          <Eye size={16} />
                        </button>
                        <button
                          type="button"
                          title="Quản lý lịch sân"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate("/admin/calendar");
                          }}
                          className="rounded-lg border border-slate-200 p-2 text-slate-500 transition hover:bg-slate-50 hover:text-emerald-600 dark:border-slate-700"
                        >
                          <CalendarDays size={16} />
                        </button>
                        <button
                          type="button"
                          title="Chỉnh sửa CLB"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/admin/clubs/details/${club.id}`);
                          }}
                          className="rounded-lg border border-slate-200 p-2 text-slate-500 transition hover:bg-blue-50 hover:text-blue-600 dark:border-slate-700"
                        >
                          <Edit size={16} />
                        </button>
                        <button
                          type="button"
                          title="Xóa CLB"
                          disabled={deletingId === club.id}
                          onClick={(e) => void handleDelete(club, e)}
                          className="rounded-lg border border-rose-200 bg-rose-50 p-2 text-rose-600 transition hover:bg-rose-100 disabled:opacity-50"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <Pagination
          page={meta.page}
          pages={Math.max(meta.pages, 1)}
          total={meta.total}
          unit="cụm sân"
          onChange={(next) => void fetchClubs(next)}
        />
      </AdminCard>
    </AdminPage>
  );
}
