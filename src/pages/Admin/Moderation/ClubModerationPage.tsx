import React, { useCallback, useEffect, useState } from "react";
import apiClient, { errorMessage } from "../../../services/apiClient";
import { getOwnerClubs, type OwnerClub } from "../../../services/adminService";
import PageMeta from "../../../components/common/PageMeta";

interface ModelAsset {
  id: number;
  clubId: number;
  versionNumber: number;
  status: string;
  fileName: string;
  fileSizeBytes: number;
  fileUrl: string;
}

interface QueueItem {
  clubId: number;
  name: string;
  sport?: string;
  city?: string;
  area?: string;
  address?: string;
  approvalStatus: string;
  pendingRevisionStatus?: string | null;
  listingType?: string;
}

const unwrap = <T,>(res: { data: unknown }): T => {
  const raw = res.data as Record<string, unknown>;
  return ((raw && "data" in raw ? raw.data : raw) as T);
};

const ClubModerationPage: React.FC = () => {
  const role = (localStorage.getItem("userRole") || sessionStorage.getItem("userRole") || "").toLowerCase();
  const isAdmin = role === "admin";

  const [myClubs, setMyClubs] = useState<OwnerClub[]>([]);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [modelsByClub, setModelsByClub] = useState<Record<number, ModelAsset[]>>({});
  const [statusMsg, setStatusMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [loading, setLoading] = useState(false);

  // Draft form
  const [draftName, setDraftName] = useState("Sân Cầu lông 3D Test Hải Châu");
  const [draftSport, setDraftSport] = useState("Cầu lông");
  const [draftArea, setDraftArea] = useState("Hải Châu");
  const [draftAddress, setDraftAddress] = useState("12 Bạch Đằng, Hải Châu, Đà Nẵng");
  const [draftPhone, setDraftPhone] = useState("0905123456");

  // Revision form
  const [revClubId, setRevClubId] = useState<number | null>(null);
  const [revName, setRevName] = useState("");
  const [revDesc, setRevDesc] = useState("");

  const loadModelsForClub = useCallback(async (clubId: number) => {
    try {
      const res = await apiClient.get(`/owner/clubs/${clubId}/models`);
      const list = unwrap<ModelAsset[]>(res) || [];
      setModelsByClub((prev) => ({ ...prev, [clubId]: list }));
    } catch {
      // ignore
    }
  }, []);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const ownerRes = await getOwnerClubs({ page: 1, size: 50 });
      const list = ownerRes.result || [];
      setMyClubs(list);
      for (const c of list.slice(0, 10)) {
        void loadModelsForClub(c.id);
      }
      if (isAdmin) {
        const qRes = await apiClient.get("/admin/moderation/clubs");
        setQueue(unwrap<QueueItem[]>(qRes) || []);
      }
    } catch (err) {
      setErrorMsg(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [isAdmin, loadModelsForClub]);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  const handleCreateDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setStatusMsg("");
    try {
      const res = await apiClient.post("/owner/clubs/draft", {
        name: draftName,
        description: "Sân nháp kiểm thử duyệt & mô hình 3D GLB",
        sport: draftSport,
        city: "Đà Nẵng",
        area: draftArea,
        address: draftAddress,
        phoneNumber: draftPhone,
        timeStart: "06:00",
        timeEnd: "22:00",
      });
      const created = unwrap<{ id: number; name: string }>(res);
      setStatusMsg(`Đã tạo sân nháp #${created.id}: ${created.name}`);
      await refreshAll();
    } catch (err) {
      setErrorMsg(errorMessage(err));
    }
  };

  const handleUploadGlb = async (clubId: number, file: File | null) => {
    if (!file) return;
    setErrorMsg("");
    setStatusMsg("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await apiClient.post(`/owner/clubs/${clubId}/models`, fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      const asset = unwrap<ModelAsset>(res);
      setStatusMsg(`Đã tải lên GLB #${asset.id} (${asset.fileName}) cho sân #${clubId} — trạng thái ${asset.status}`);
      await loadModelsForClub(clubId);
    } catch (err) {
      setErrorMsg(errorMessage(err));
    }
  };

  const handleSubmitForReview = async (clubId: number) => {
    setErrorMsg("");
    setStatusMsg("");
    try {
      await apiClient.post(`/owner/clubs/${clubId}/submit`);
      setStatusMsg(`Đã gửi duyệt sân #${clubId} (PENDING_REVIEW)`);
      await refreshAll();
    } catch (err) {
      setErrorMsg(errorMessage(err));
    }
  };

  const handleSubmitRevision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!revClubId) return;
    setErrorMsg("");
    setStatusMsg("");
    try {
      const res = await apiClient.post(`/owner/clubs/${revClubId}/revisions`, {
        name: revName,
        description: revDesc || "Bản cập nhật thông tin sân đang chờ Admin duyệt",
        sport: "Cầu lông",
        city: "Đà Nẵng",
        area: "Hải Châu",
        address: draftAddress,
        phoneNumber: draftPhone,
        timeStart: "06:00",
        timeEnd: "22:00",
      });
      const data = unwrap<{ clubId?: number; pendingRevisionStatus?: string }>(res);
      setStatusMsg(`Đã gửi bản sửa cho sân công khai #${data.clubId || revClubId} (trạng thái bản sửa: ${data.pendingRevisionStatus || "PENDING_REVIEW"}). Bản công khai cũ vẫn giữ nguyên cho đến khi Admin duyệt.`);
      setRevClubId(null);
      await refreshAll();
    } catch (err) {
      setErrorMsg(errorMessage(err));
    }
  };

  const handleApprove = async (clubId: number) => {
    setErrorMsg("");
    setStatusMsg("");
    try {
      await apiClient.post(`/admin/moderation/clubs/${clubId}/approve`, {
        reason: "Đã kiểm tra hồ sơ và mô hình GLB hợp lệ",
      });
      setStatusMsg(`Admin đã duyệt sân/bản sửa #${clubId}`);
      await refreshAll();
    } catch (err) {
      setErrorMsg(errorMessage(err));
    }
  };

  const handleReject = async (clubId: number) => {
    setErrorMsg("");
    setStatusMsg("");
    try {
      await apiClient.post(`/admin/moderation/clubs/${clubId}/reject`, {
        reason: "Cần bổ sung thông tin hồ sơ",
      });
      setStatusMsg(`Admin đã từ chối #${clubId}`);
      await refreshAll();
    } catch (err) {
      setErrorMsg(errorMessage(err));
    }
  };

  return (
    <div className="p-4 md:p-8 bg-slate-50 min-h-screen space-y-6">
      <PageMeta title="Duyệt sân & Mô hình 3D | GoPitch" />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Duyệt sân & Mô hình 3D (.glb)</h1>
          <p className="text-sm text-slate-600">
            Vai trò hiện tại: <strong className="uppercase">{role || "unknown"}</strong> — Mọi sân mới, mô hình GLB và bản sửa đều phải qua Admin duyệt trước khi hiển thị công khai.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void refreshAll()}
          className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-100"
        >
          {loading ? "Đang tải..." : "Làm mới"}
        </button>
      </div>

      {statusMsg && (
        <div role="status" className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-medium">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-medium">
          {errorMsg}
        </div>
      )}

      {/* ADMIN QUEUE */}
      {isAdmin && (
        <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <h2 className="text-lg font-bold text-slate-900">Hàng chờ Admin duyệt ({queue.length})</h2>
          {queue.length === 0 ? (
            <p className="text-sm text-slate-500">Hiện không có hồ sơ hoặc bản sửa nào đang chờ duyệt.</p>
          ) : (
            <div className="space-y-3">
              {queue.map((item) => (
                <div key={item.clubId} className="p-4 rounded-xl border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-slate-900">#{item.clubId} — {item.name}</span>
                      <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                        {item.approvalStatus}
                      </span>
                      {item.pendingRevisionStatus === "PENDING_REVIEW" && (
                        <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800">
                          Có bản sửa chờ duyệt
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      {item.sport || "Thể thao"} · {item.area || item.city || "Đà Nẵng"} · {item.address || ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleApprove(item.clubId)}
                      className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700"
                    >
                      Duyệt công khai
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleReject(item.clubId)}
                      className="px-4 py-2 rounded-xl border border-red-300 text-red-700 text-sm font-semibold hover:bg-red-50"
                    >
                      Từ chối
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* OWNER CREATE DRAFT */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
        <h2 className="text-lg font-bold text-slate-900">Tạo sân nháp mới (Owner)</h2>
        <form onSubmit={handleCreateDraft} className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input
            aria-label="Tên sân nháp"
            value={draftName}
            onChange={(e) => setDraftName(e.target.value)}
            placeholder="Tên sân"
            className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
            required
          />
          <input
            aria-label="Môn thể thao"
            value={draftSport}
            onChange={(e) => setDraftSport(e.target.value)}
            placeholder="Môn thể thao"
            className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
            required
          />
          <input
            aria-label="Khu vực"
            value={draftArea}
            onChange={(e) => setDraftArea(e.target.value)}
            placeholder="Khu vực"
            className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
          />
          <input
            aria-label="Địa chỉ"
            value={draftAddress}
            onChange={(e) => setDraftAddress(e.target.value)}
            placeholder="Địa chỉ"
            className="px-3 py-2 rounded-xl border border-slate-300 text-sm md:col-span-2"
            required
          />
          <input
            aria-label="Số điện thoại"
            value={draftPhone}
            onChange={(e) => setDraftPhone(e.target.value)}
            placeholder="Số điện thoại"
            className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
            required
          />
          <div className="md:col-span-3">
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700"
            >
              Tạo sân nháp (DRAFT)
            </button>
          </div>
        </form>
      </section>

      {/* OWNER CLUBS + GLB UPLOAD + REVISION */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
        <h2 className="text-lg font-bold text-slate-900">Sân của tôi & Quản lý mô hình 3D ({myClubs.length})</h2>
        <div className="space-y-3">
          {myClubs.map((c) => {
            const assets = modelsByClub[c.id] || [];
            const st = (c as unknown as { approvalStatus?: string }).approvalStatus || (c.active ? "APPROVED" : "DRAFT");
            return (
              <div key={c.id} className="p-4 rounded-xl border border-slate-200 space-y-3">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-slate-900">#{c.id} — {c.name}</span>
                      <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                        {st}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">{c.address}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="px-3 py-1.5 rounded-xl border border-slate-300 bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer hover:bg-slate-100">
                      Tải file .glb
                      <input
                        type="file"
                        accept=".glb"
                        className="sr-only"
                        onChange={(e) => void handleUploadGlb(c.id, e.target.files?.[0] || null)}
                      />
                    </label>
                    {(st === "DRAFT" || st === "REJECTED") && (
                      <button
                        type="button"
                        onClick={() => void handleSubmitForReview(c.id)}
                        className="px-3 py-1.5 rounded-xl bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700"
                      >
                        Gửi duyệt
                      </button>
                    )}
                    {st === "APPROVED" && (
                      <button
                        type="button"
                        onClick={() => {
                          setRevClubId(c.id);
                          setRevName(`${c.name} (Bản cập nhật v2)`);
                          setRevDesc("Cập nhật thông tin mới chờ Admin duyệt");
                        }}
                        className="px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700"
                      >
                        Gửi bản sửa
                      </button>
                    )}
                  </div>
                </div>
                {assets.length > 0 && (
                  <div className="text-xs text-slate-600 bg-slate-50 rounded-lg p-2.5 space-y-1">
                    <p className="font-semibold text-slate-700">Mô hình 3D (.glb):</p>
                    {assets.map((a) => (
                      <div key={a.id} className="flex items-center justify-between">
                        <span>#{a.id} · v{a.versionNumber} · {a.fileName} ({a.fileSizeBytes} bytes)</span>
                        <span className="font-semibold text-emerald-700">{a.status}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {revClubId && (
        <section className="bg-indigo-50 border border-indigo-200 rounded-2xl p-5 space-y-3">
          <h3 className="text-base font-bold text-indigo-950">Gửi bản sửa cho sân công khai #{revClubId}</h3>
          <form onSubmit={handleSubmitRevision} className="space-y-3">
            <input
              aria-label="Tên sân bản sửa"
              value={revName}
              onChange={(e) => setRevName(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-indigo-300 bg-white text-sm"
              required
            />
            <input
              aria-label="Mô tả bản sửa"
              value={revDesc}
              onChange={(e) => setRevDesc(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-indigo-300 bg-white text-sm"
            />
            <div className="flex gap-2">
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700"
              >
                Xác nhận gửi bản sửa
              </button>
              <button
                type="button"
                onClick={() => setRevClubId(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-700"
              >
                Hủy
              </button>
            </div>
          </form>
        </section>
      )}
    </div>
  );
};

export default ClubModerationPage;
