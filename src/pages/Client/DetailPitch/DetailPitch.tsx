import React, { useState, useEffect, lazy, Suspense } from "react";
import { useParams, useNavigate } from "react-router-dom";

const Venue3DViewer = lazy(() => import("../../../components/viewer3d/Venue3DViewer"));
import {
  MapPin,
  Star,
  Share2,
  Heart,
  Clock,
  Phone,
  ChevronRight,
  X,
  LayoutGrid,
  CheckCircle2,
  MessageSquare,
  Send,
  Trash2,
} from "lucide-react";
import { getClubById, getExtraServicesByClub } from "../../../services/clubService";
import {
  createComment,
  deleteComment,
  getCommentsByClub,
} from "../../../services/commentService";
import type { ClubDetail, CommentResponseDTO } from "../../../types/api";
import { resolveClubImage } from "../../../utils/courtImages";

const DetailPitch = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [club, setClub] = useState<ClubDetail | null>(null);
  const [extraServices, setExtraServices] = useState<{id:number;name:string;price:number;description?:string;unit?:string}[]>([]);
  const [comments, setComments] = useState<CommentResponseDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAllPhotos, setShowAllPhotos] = useState(false);
  const [commentContent, setCommentContent] = useState("");
  const [commentRate, setCommentRate] = useState(5);
  const [submittingComment, setSubmittingComment] = useState(false);

  const formatTime = (timeString: string) => {
    if (!timeString) return "";
    const parts = timeString.split(":");
    return parts.length >= 2 ? `${parts[0]}:${parts[1]}` : timeString;
  };

  const loadComments = async (clubId: number) => {
    try {
      setComments(await getCommentsByClub(clubId));
    } catch (error) {
      console.error("Không thể tải bình luận:", error);
    }
  };

  useEffect(() => {
    const fetchAllData = async () => {
      if (!id) return;
      try {
        setLoading(true);
        const clubData = await getClubById(id);
        setClub(clubData);
        setExtraServices(await getExtraServicesByClub(id));
        await loadComments(Number(id));
      } catch (error) {
        console.error("Lỗi hệ thống:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchAllData();
  }, [id]);

  useEffect(() => {
    document.body.style.overflow = showAllPhotos ? "hidden" : "unset";
  }, [showAllPhotos]);

  const handleSubmitComment = async () => {
    if (!id || !commentContent.trim()) return;
    try {
      setSubmittingComment(true);
      await createComment({
        content: commentContent.trim(),
        rate: commentRate,
        clubId: Number(id),
      });
      setCommentContent("");
      setCommentRate(5);
      await loadComments(Number(id));
    } catch (error) {
      console.error("Không thể gửi bình luận:", error);
      alert("Vui lòng đăng nhập để bình luận.");
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleDeleteComment = async (commentId: number) => {
    try {
      await deleteComment(commentId);
      if (id) await loadComments(Number(id));
    } catch (error) {
      console.error("Không thể xóa bình luận:", error);
    }
  };

  if (loading)
    return (
      <div className="flex flex-col items-center justify-center min-h-screen space-y-4">
        <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
        <p className="text-slate-500 font-medium italic">
          Đang tải thông tin sân...
        </p>
      </div>
    );

  if (!club)
    return (
      <div className="text-center py-20 text-red-500 font-bold">
        Không tìm thấy thông tin sân!
      </div>
    );

  const allImages = [
    club.imageAvatar,
    ...(club.imageClubs?.map((img) => img.imageUrl) || []),
  ].filter(Boolean) as string[];
  const resolvedHero = resolveClubImage({
    id: club.id,
    name: club.name,
    sport: club.sport,
    imageAvatar: club.imageAvatar,
    preferLandscape: true,
  });
  const displayImages =
    allImages.length > 0 ? allImages : resolvedHero.src ? [resolvedHero.src] : [];

  const averageRating =
    comments.length > 0
      ? (
          comments.reduce((sum, c) => sum + c.rate, 0) / comments.length
        ).toFixed(1)
      : club.rating || "5.0";

  return (
    <div className="bg-slate-50 min-h-screen font-inter">
      <div className="max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-6 gap-4">
          <div>
            <h1 className="text-3xl font-black text-slate-900 uppercase italic mb-2">
              {club.name}
            </h1>
            <div className="flex flex-wrap items-center gap-4 text-sm font-semibold">
              <span className="flex items-center gap-1 text-amber-500">
                <Star size={16} fill="currentColor" /> {averageRating} (
                {comments.length} đánh giá)
              </span>
              <span className="flex items-center gap-1 text-slate-500 underline decoration-slate-300">
                <MapPin size={16} /> {club.address}
              </span>
            </div>
          </div>
          <div className="flex gap-2">
            <button className="flex items-center gap-2 px-4 py-2 hover:bg-slate-200 rounded-lg font-bold text-sm transition-all">
              <Share2 size={18} /> Chia sẻ
            </button>
            <button className="flex items-center gap-2 px-4 py-2 hover:bg-red-50 text-red-600 rounded-lg font-bold text-sm transition-all">
              <Heart size={18} /> Lưu
            </button>
          </div>
        </div>

        <section className="relative h-[280px] md:h-[420px] grid grid-cols-4 grid-rows-2 gap-3 rounded-3xl overflow-hidden mb-10 shadow-md bg-slate-100 group">
          <div
            className={`${
              displayImages.length > 1 ? "col-span-4 md:col-span-2" : "col-span-4"
            } row-span-2 relative overflow-hidden`}
          >
            {displayImages[0] ? (
              <img
                src={displayImages[0]}
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                alt={resolvedHero.alt}
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-100 to-emerald-50 px-6 text-center">
                <span className="text-sm font-bold uppercase tracking-wider text-emerald-700">
                  {club.sport || "Sân thể thao"}
                </span>
                <span className="mt-1 text-sm text-slate-500">
                  Ảnh hiện trạng đang chờ chủ sân cập nhật
                </span>
              </div>
            )}
          </div>
          {displayImages.slice(1, 5).map((url, idx) => (
            <div key={idx} className="hidden md:block relative overflow-hidden">
              <img
                src={url}
                className="w-full h-full object-cover transition-transform duration-500 hover:scale-110"
                alt={`${club.name} - ảnh ${idx + 2}`}
              />
            </div>
          ))}
          {displayImages.length > 1 && (
            <button
              onClick={() => setShowAllPhotos(true)}
              className="absolute bottom-5 right-5 bg-white/90 backdrop-blur px-4 py-2 rounded-xl text-xs sm:text-sm font-bold shadow-lg flex items-center gap-2 hover:bg-white transition-all active:scale-95"
            >
              <LayoutGrid size={16} /> Xem tất cả {displayImages.length} ảnh
            </button>
          )}
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
          <div className="lg:col-span-2 space-y-8">
            <div className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-slate-100">
              <h2 className="text-xl font-black text-slate-800 mb-4 uppercase italic">
                Giới thiệu sân
              </h2>
              <p className="text-slate-600 leading-relaxed mb-6">
                {club.description ||
                  club.notes ||
                  `Thông tin địa điểm ${club.name} tại ${club.address}.`}
              </p>
              {(club.sourceUrl || club.checkedOn) && (
                <div className="mb-6 p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-1">
                  {club.checkedOn && <p>Ngày tra cứu: <strong>{club.checkedOn}</strong></p>}
                  {club.sourceUrl && (
                    <p className="truncate">
                      Nguồn chính:{" "}
                      <a href={club.sourceUrl} target="_blank" rel="noreferrer" className="text-emerald-700 underline">
                        {club.sourceUrl}
                      </a>
                    </p>
                  )}
                  {club.secondSourceUrl && (
                    <p className="truncate">
                      Nguồn đối chiếu:{" "}
                      <a href={club.secondSourceUrl} target="_blank" rel="noreferrer" className="text-emerald-700 underline">
                        {club.secondSourceUrl}
                      </a>
                    </p>
                  )}
                </div>
              )}
              <div className="mb-6">
                <Suspense fallback={<p className="text-xs text-slate-500">Đang tải mô hình 3D...</p>}>
                  <Venue3DViewer
                    clubId={club.id}
                    clubName={club.name}
                    sport={club.sport}
                    pitches={club.pitches}
                  />
                </Suspense>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div className="flex items-center gap-4 p-4 bg-blue-50/50 rounded-2xl">
                  <div className="w-12 h-12 bg-blue-500 text-white rounded-xl flex items-center justify-center shadow-lg shadow-blue-200">
                    <Clock />
                  </div>
                  <div>
                    <p className="text-[10px] uppercase font-black text-slate-400">
                      Giờ hoạt động
                    </p>
                    <p className="font-bold text-blue-900">
                      {formatTime(club.timeStart || "")} -{" "}
                      {formatTime(club.timeEnd || "")}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-4 p-4 bg-emerald-50/50 rounded-2xl">
                  <div className="w-12 h-12 bg-emerald-500 text-white rounded-xl flex items-center justify-center shadow-lg shadow-emerald-200">
                    <Phone />
                  </div>
                  <div>
                    <p className="text-[10px] uppercase font-black text-slate-400">
                      Liên hệ đặt sân
                    </p>
                    <p className="font-bold text-emerald-900">
                      {club.phoneNumber || "Liên hệ xác nhận"}
                    </p>
                  </div>
                </div>
              </div>
              {(club.publicHoursReference || club.venueDetailsReference || club.galleryReferenceUrl || club.sourceUrl) && (
                <div className="mt-6 pt-5 border-t border-slate-100 space-y-2 text-xs text-slate-600">
                  <p className="font-bold text-slate-800 uppercase tracking-wide text-[11px]">
                    Thông tin tham khảo & đối soát nguồn
                  </p>
                  <p>
                    <span className="font-semibold text-slate-700">Giờ hoạt động tham khảo:</span>{" "}
                    {club.publicHoursStatus === "conflict"
                      ? "Liên hệ xác nhận (các nguồn công khai ghi khung giờ khác nhau)"
                      : club.publicHoursReference || "Chưa có dữ liệu giờ mở cửa"}
                  </p>
                  {club.venueDetailsReference && <p>{club.venueDetailsReference}</p>}
                  {club.photoPublicationStatus && club.photoPublicationStatus !== "approved" && (
                    <p className="text-slate-500">
                      Ảnh hiện trạng: đang chờ xác minh bản quyền / chủ sân tải lên.
                      {club.galleryReferenceUrl && (
                        <>
                          {" "}
                          <a
                            href={club.galleryReferenceUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-emerald-700 underline"
                          >
                            Xem nguồn tham khảo
                          </a>
                        </>
                      )}
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="bg-white rounded-[2.5rem] shadow-sm border border-slate-100 overflow-hidden">
              <div className="p-8 border-b border-slate-50 flex justify-between items-center">
                <h2 className="text-xl font-black text-slate-800 uppercase italic">
                  Bảng giá thuê sân
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-slate-50 text-[10px] uppercase font-black text-slate-400">
                    <tr>
                      <th className="px-8 py-4">Tên khung giờ</th>
                      <th className="px-8 py-4 text-center">Thời gian</th>
                      <th className="px-8 py-4 text-right">Đơn giá</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {club.pitchPrices?.map((price, idx) => (
                      <tr
                        key={idx}
                        className="hover:bg-slate-50/50 transition-colors"
                      >
                        <td className="px-8 py-5 font-bold text-slate-700">
                          {price.name}
                        </td>
                        <td className="px-8 py-5 text-center font-semibold text-slate-500">
                          {formatTime(price.timeStart)} -{" "}
                          {formatTime(price.timeEnd)}
                        </td>
                        <td className="px-8 py-5 text-right font-black text-blue-600 text-lg">
                          {price.price?.toLocaleString()}đ
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-slate-100">
              <h2 className="text-xl font-black text-slate-800 mb-6 uppercase italic">
                Dịch vụ & Tiện ích
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {extraServices.length > 0 ? (
                  extraServices.map((s, i) => (
                    <div
                      key={i}
                      className="flex justify-between items-center p-4 border border-slate-100 rounded-2xl hover:border-blue-200 transition-all"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-2 h-2 rounded-full bg-blue-500"></div>
                        <span className="font-bold text-slate-700">
                          {s.name}
                        </span>
                      </div>
                      <span className="text-sm font-black text-emerald-600 bg-emerald-50 px-3 py-1 rounded-lg">
                        {s.price?.toLocaleString()}đ/{s.unit}
                      </span>
                    </div>
                  ))
                ) : (
                  <p className="col-span-2 text-center text-slate-400 py-4 italic">
                    Chưa có dịch vụ bổ sung
                  </p>
                )}
              </div>
            </div>

            <div className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-slate-100">
              <h2 className="text-xl font-black text-slate-800 mb-6 uppercase italic flex items-center gap-2">
                <MessageSquare size={22} /> Đánh giá từ người chơi
              </h2>

              <div className="mb-6 p-4 bg-slate-50 rounded-2xl space-y-3">
                <textarea
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm"
                  rows={3}
                  placeholder="Chia sẻ trải nghiệm của bạn..."
                  value={commentContent}
                  onChange={(e) => setCommentContent(e.target.value)}
                />
                <div className="flex items-center justify-between gap-4">
                  <select
                    className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    value={commentRate}
                    onChange={(e) => setCommentRate(Number(e.target.value))}
                  >
                    {[5, 4, 3, 2, 1].map((rate) => (
                      <option key={rate} value={rate}>
                        {rate} sao
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={handleSubmitComment}
                    disabled={submittingComment || !commentContent.trim()}
                    className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-xl text-sm font-bold disabled:opacity-50"
                  >
                    <Send size={16} /> Gửi đánh giá
                  </button>
                </div>
              </div>

              <div className="space-y-4">
                {comments.length === 0 ? (
                  <p className="text-slate-400 italic">
                    Chưa có đánh giá nào cho CLB này.
                  </p>
                ) : (
                  comments.map((comment) => (
                    <div
                      key={comment.id}
                      className="border border-slate-100 rounded-2xl p-4"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="font-bold text-slate-800">
                            {comment.userName}
                          </p>
                          <p className="text-amber-500 text-sm">
                            {"★".repeat(comment.rate)}
                          </p>
                        </div>
                        <button
                          onClick={() => handleDeleteComment(comment.id)}
                          className="text-slate-400 hover:text-red-500"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                      <p className="mt-2 text-slate-600 text-sm">
                        {comment.content}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          <aside className="lg:col-span-1">
            <div className="sticky top-24 space-y-6">
              <div className="bg-white p-8 rounded-[2.5rem] shadow-2xl shadow-blue-900/10 border border-blue-50 overflow-hidden relative">
                <div className="mb-6">
                  <p className="text-xs font-black text-slate-400 uppercase tracking-widest">
                    Giá chỉ từ
                  </p>
                  <div className="flex items-baseline gap-1">
                    <span className="text-4xl font-black text-blue-600">
                      {club.pitchPrices?.[0]?.price?.toLocaleString() || "0"}đ
                    </span>
                    <span className="text-slate-400 font-bold text-sm">
                      / giờ
                    </span>
                  </div>
                </div>

                {club.listingType !== "DIRECTORY" && club.ownerVerified !== false ? (
                  <button
                    type="button"
                    onClick={() => navigate(`/bookingpitch/${id}`)}
                    className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-4 rounded-xl transition mb-6 flex items-center justify-center gap-2"
                  >
                    Đặt lịch trực tuyến <ChevronRight size={18} />
                  </button>
                ) : (
                  <div className="mb-6 space-y-2">
                    <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-xl p-3">
                      {club.sport === "Golf"
                        ? "Sân golf đặt tee time trực tiếp qua đơn vị vận hành."
                        : "Hồ sơ tham khảo danh bạ — chưa có dữ liệu lịch trống trực tuyến."}
                    </p>
                    {club.phoneNumber ? (
                      <a
                        href={`tel:${club.phoneNumber}`}
                        className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-3.5 rounded-xl transition flex items-center justify-center gap-2 text-sm"
                      >
                        Liên hệ sân ({club.phoneNumber})
                      </a>
                    ) : (
                      <a
                        href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${club.name} ${club.address} ${club.city || ""}`)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="w-full bg-slate-900 hover:bg-slate-800 text-white font-semibold py-3.5 rounded-xl transition flex items-center justify-center gap-2 text-sm"
                      >
                        Mở bản đồ theo tên và địa chỉ
                      </a>
                    )}
                  </div>
                )}

                <ul className="space-y-4 mb-8">
                  <li className="flex items-center gap-3 text-sm font-bold text-slate-600">
                    <CheckCircle2 className="text-emerald-500" size={18} /> Hoàn
                    tiền nếu hủy trước 24h
                  </li>
                  <li className="flex items-center gap-3 text-sm font-bold text-slate-600">
                    <CheckCircle2 className="text-emerald-500" size={18} /> Thanh
                    toán qua PayOS
                  </li>
                </ul>

                <div className="rounded-2xl overflow-hidden h-[200px] border border-slate-100">
                  <iframe
                    title="map"
                    src={`https://maps.google.com/maps?q=${encodeURIComponent(
                      club.address,
                    )}&output=embed`}
                    className="w-full h-full grayscale hover:grayscale-0 transition-all duration-700"
                  ></iframe>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </div>

      {showAllPhotos && (
        <div className="fixed inset-0 z-[999] bg-white overflow-y-auto animate-in slide-in-from-bottom duration-300">
          <div className="sticky top-0 bg-white/80 backdrop-blur-md px-6 py-4 flex justify-between items-center border-b z-10">
            <button
              onClick={() => setShowAllPhotos(false)}
              className="p-2 hover:bg-slate-100 rounded-full transition-all"
            >
              <X size={24} />
            </button>
            <h3 className="font-black text-slate-800 uppercase italic">
              Thư viện ảnh ({allImages.length})
            </h3>
            <div className="w-10"></div>
          </div>
          <div className="max-w-4xl mx-auto p-6 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {allImages.map((url, idx) => (
                <div
                  key={idx}
                  className="w-full rounded-2xl overflow-hidden shadow-lg border border-slate-100"
                >
                  <img
                    src={url}
                    className="w-full h-full object-cover"
                    alt={`Full ${idx}`}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DetailPitch;
