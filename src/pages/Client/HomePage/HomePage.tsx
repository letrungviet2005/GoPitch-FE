import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronLeft, ChevronRight, MapPin, Pause, Play, Search } from "lucide-react";
import apiClient, { errorMessage } from "../../../services/apiClient";
import type { ClubDetail } from "../../../types/api";
import { resolveClubImage } from "../../../utils/courtImages";

const openChatDrawer = () => {
  window.dispatchEvent(new CustomEvent("gopitch:open-chat"));
};

const SPORTS = ["Tất cả", "Cầu lông", "Bóng đá", "Pickleball", "Tennis", "Bóng rổ", "Golf"];
const CITIES = ["Đà Nẵng", "TP.HCM", "Hà Nội", "Tất cả"];

const HERO_SLIDES = [
  {
    src: "/images/courts/cau-long/badminton-05.webp",
    alt: "Sân cầu lông trong nhà mặt thảm xanh tiêu chuẩn",
    label: "Cầu lông",
  },
  {
    src: "/images/courts/bong-da/football-06.webp",
    alt: "Sân bóng đá cỏ nhân tạo tiêu chuẩn",
    label: "Bóng đá",
  },
  {
    src: "/images/courts/cau-long/badminton-01.webp",
    alt: "Nhà thi đấu cầu lông trong nhà ánh sáng đều",
    label: "Cầu lông",
  },
  {
    src: "/images/courts/bong-da/football-05.webp",
    alt: "Sân bóng đá ngoài trời cỏ nhân tạo",
    label: "Bóng đá",
  },
  {
    src: "/images/hero-pickleball.jpg",
    alt: "Cụm sân pickleball ngoài trời ven biển",
    label: "Pickleball",
  },
];

const HomePage: React.FC = () => {
  const navigate = useNavigate();

  // Hero slider state (hỗ trợ prefers-reduced-motion + điều khiển thủ công)
  const [slideIdx, setSlideIdx] = useState(0);
  const [paused, setPaused] = useState(() =>
    typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );

  // Search form
  const [city, setCity] = useState("Đà Nẵng");
  const [sport, setSport] = useState("Tất cả");
  const [keyword, setKeyword] = useState("");

  // Sân tại Đà Nẵng (dữ liệu công khai thật từ API)
  const [daNangSport, setDaNangSport] = useState("Tất cả");
  const [clubs, setClubs] = useState<ClubDetail[]>([]);
  const [loadingClubs, setLoadingClubs] = useState(true);
  const [clubsError, setClubsError] = useState("");

  useEffect(() => {
    if (paused) return;
    const id = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 6000);
    return () => window.clearInterval(id);
  }, [paused]);

  useEffect(() => {
    const loadDaNangClubs = async () => {
      setLoadingClubs(true);
      setClubsError("");
      try {
        const { data } = await apiClient.get("/clubs", {
          params: {
            page: 1,
            size: 24,
            city: "Đà Nẵng",
            sport: daNangSport !== "Tất cả" ? daNangSport : undefined,
            active: true,
          },
        });
        const actual = data.result ? data : data.data || data;
        setClubs(actual.result || []);
      } catch (err) {
        setClubsError(errorMessage(err));
      } finally {
        setLoadingClubs(false);
      }
    };
    void loadDaNangClubs();
  }, [daNangSport]);

  const displayedClubs = useMemo(() => clubs.slice(0, 12), [clubs]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (city && city !== "Tất cả") params.set("city", city);
    if (sport && sport !== "Tất cả") params.set("sport", sport);
    if (keyword.trim()) params.set("keyword", keyword.trim());
    navigate(`/pitch?${params.toString()}`);
  };

  return (
    <div className="bg-slate-50 text-slate-900">
      {/* HERO ẢNH SÂN LỚN */}
      <section className="relative bg-slate-900 overflow-hidden">
        <div className="relative min-h-[460px] md:min-h-[520px] flex items-center">
          {/* Ảnh nền — luôn hiển thị ảnh đầu ngay cả khi JS animation tắt */}
          {HERO_SLIDES.map((slide, idx) => (
            <img
              key={slide.src}
              src={slide.src}
              alt={slide.alt}
              width={1600}
              height={900}
              loading={idx === 0 ? "eager" : "lazy"}
              fetchPriority={idx === 0 ? "high" : "auto"}
              className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-500 ${
                idx === slideIdx ? "opacity-100" : "opacity-0 pointer-events-none"
              }`}
            />
          ))}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/55 to-slate-950/35" />

          <div className="relative z-10 mx-auto max-w-[1520px] w-full px-4 sm:px-6 lg:px-8 py-12 md:py-16">
            <div className="max-w-3xl">
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-300">
                Go Pitch · Đà Nẵng
              </p>
              <h1 className="mt-2 text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight text-white">
                Tìm sân, lên lịch chơi
              </h1>
              <p className="mt-3 text-sm sm:text-base text-slate-200 max-w-xl">
                Tra cứu sân bóng đá, cầu lông, pickleball, tennis, bóng rổ và golf theo khu vực và lịch trống thực tế.
              </p>
            </div>

            {/* Thanh tìm kiếm gọn */}
            <form
              onSubmit={handleSearch}
              className="mt-7 bg-white rounded-2xl p-2.5 sm:p-3 shadow-lg max-w-4xl grid grid-cols-1 md:grid-cols-12 gap-2.5"
            >
              <div className="md:col-span-3">
                <label htmlFor="hero-city" className="sr-only">
                  Thành phố
                </label>
                <select
                  id="hero-city"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                >
                  {CITIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-3">
                <label htmlFor="hero-sport" className="sr-only">
                  Môn thể thao
                </label>
                <select
                  id="hero-sport"
                  value={sport}
                  onChange={(e) => setSport(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                >
                  {SPORTS.map((s) => (
                    <option key={s} value={s}>
                      {s === "Tất cả" ? "Tất cả các môn" : s}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-4 relative">
                <label htmlFor="hero-keyword" className="sr-only">
                  Khu vực hoặc tên sân
                </label>
                <Search
                  size={16}
                  aria-hidden="true"
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  id="hero-keyword"
                  type="text"
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                  placeholder="Khu vực hoặc tên sân..."
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              <div className="md:col-span-2">
                <button
                  type="submit"
                  className="w-full h-full min-h-[42px] px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:ring-offset-2"
                >
                  Tìm sân
                </button>
              </div>
            </form>

            {/* Lối nhanh sang Bản đồ & Hỏi sân + điều khiển ảnh */}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-4 max-w-4xl">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => navigate("/maps")}
                  className="px-4 py-2 rounded-lg bg-white/15 hover:bg-white/25 text-white border border-white/25 text-sm font-medium backdrop-blur-xs transition-colors"
                >
                  Mở bản đồ sân
                </button>
                <button
                  type="button"
                  onClick={openChatDrawer}
                  className="px-4 py-2 rounded-lg bg-emerald-500/90 hover:bg-emerald-500 text-white text-sm font-semibold transition-colors"
                >
                  Hỏi sân nhanh
                </button>
              </div>

              <div className="flex items-center gap-2 text-xs text-slate-200">
                <span className="hidden sm:inline text-slate-300">
                  Môn nổi bật: {HERO_SLIDES[slideIdx].label}
                </span>
                <button
                  type="button"
                  aria-label="Ảnh trước"
                  onClick={() => setSlideIdx((prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length)}
                  className="p-1.5 rounded-lg bg-black/35 hover:bg-black/55 text-white border border-white/15"
                >
                  <ChevronLeft size={15} />
                </button>
                <button
                  type="button"
                  aria-label={paused ? "Tiếp tục chuyển ảnh" : "Tạm dừng chuyển ảnh"}
                  onClick={() => setPaused((v) => !v)}
                  className="p-1.5 rounded-lg bg-black/35 hover:bg-black/55 text-white border border-white/15"
                >
                  {paused ? <Play size={14} /> : <Pause size={14} />}
                </button>
                <button
                  type="button"
                  aria-label="Ảnh tiếp theo"
                  onClick={() => setSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length)}
                  className="p-1.5 rounded-lg bg-black/35 hover:bg-black/55 text-white border border-white/15"
                >
                  <ChevronRight size={15} />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SÂN TẠI ĐÀ NẴNG — DỮ LIỆU CÔNG KHAI THẬT TỪ API */}
      <section className="mx-auto max-w-[1520px] px-4 sm:px-6 lg:px-8 py-10 md:py-12 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">Sân tại Đà Nẵng</h2>
            <p className="text-sm text-slate-600 mt-1">
              Dữ liệu công khai đã duyệt từ hệ thống. Phân biệt rõ sân đặt trực tuyến và hồ sơ danh bạ liên hệ.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate("/pitch?city=%C4%90%C3%A0%20N%E1%BA%B5ng")}
            className="text-sm font-semibold text-emerald-700 hover:text-emerald-800 whitespace-nowrap"
          >
            Xem tất cả ({clubs.length}) →
          </button>
        </div>

        {/* Lọc nhanh theo môn */}
        <div className="flex flex-wrap gap-2" role="group" aria-label="Lọc sân Đà Nẵng theo môn">
          {SPORTS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setDaNangSport(s)}
              className={`px-3.5 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                daNangSport === s
                  ? "bg-emerald-600 text-white"
                  : "bg-white border border-slate-200 text-slate-700 hover:border-emerald-600 hover:text-emerald-700"
              }`}
            >
              {s}
            </button>
          ))}
        </div>

        {clubsError && (
          <div role="alert" className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
            Không thể tải danh sách sân Đà Nẵng: {clubsError}
          </div>
        )}

        {loadingClubs ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
              <div key={n} className="bg-white border border-slate-200 rounded-xl overflow-hidden animate-pulse">
                <div className="aspect-[16/10] bg-slate-200" />
                <div className="p-4 space-y-2.5">
                  <div className="h-4 bg-slate-200 rounded w-3/4" />
                  <div className="h-3 bg-slate-200 rounded w-1/2" />
                </div>
              </div>
            ))}
          </div>
        ) : displayedClubs.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-600">
            Chưa có địa điểm công khai nào khớp bộ lọc hiện tại.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {displayedClubs.map((club) => {
              const resolved = resolveClubImage({
                id: club.id,
                name: club.name,
                sport: club.sport,
                imageAvatar: club.imageAvatar,
              });
              return (
                <article
                  key={club.id}
                  onClick={() => navigate(`/detailpitch/${club.id}`)}
                  className="cursor-pointer group bg-white border border-slate-200 hover:border-emerald-500 rounded-xl overflow-hidden transition-colors flex flex-col"
                >
                  <div className="aspect-[16/10] bg-slate-100 relative overflow-hidden">
                    {resolved.src ? (
                      <img
                        src={resolved.src}
                        alt={resolved.alt}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-100 to-emerald-50/70 px-4 text-center">
                        <span className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                          {club.sport || "Thể thao"}
                        </span>
                        <span className="mt-1 text-xs text-slate-500">
                          Ảnh hiện trạng chờ chủ sân xác minh
                        </span>
                      </div>
                    )}
                    <span
                      className={`absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-md text-[11px] font-semibold ${
                        club.listingType === "BOOKABLE"
                          ? "bg-emerald-600 text-white"
                          : "bg-white/95 text-slate-700 border border-slate-200"
                      }`}
                    >
                      {club.listingType === "BOOKABLE" ? "Đặt trực tuyến" : "Danh bạ · Liên hệ"}
                    </span>
                  </div>

                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-base font-semibold text-slate-900 group-hover:text-emerald-700 transition-colors line-clamp-1">
                          {club.name}
                        </h3>
                      </div>
                      <p className="text-xs text-slate-600 flex items-start gap-1">
                        <MapPin size={13} className="shrink-0 mt-0.5 text-slate-400" aria-hidden="true" />
                        <span className="line-clamp-1">
                          {club.address}
                          {club.area ? `, ${club.area}` : ""}
                        </span>
                      </p>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                      <span className="text-slate-500">
                        {club.sport || "Thể thao"}
                      </span>
                      <span className="font-semibold text-emerald-700">Xem sân</span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Quy trình ngắn gọn đặt phía dưới */}
      <section className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-[1520px] px-4 sm:px-6 lg:px-8 py-10">
          <h2 className="text-lg font-bold text-slate-900">Đặt sân nhanh với Go Pitch</h2>
          <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
              <p className="text-xs font-semibold text-emerald-700">01 · Tìm kiếm</p>
              <p className="mt-1 text-sm text-slate-700">
                Lọc theo khu vực, môn chơi hoặc hỏi trực tiếp qua bảng Hỏi sân.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
              <p className="text-xs font-semibold text-emerald-700">02 · Kiểm tra lịch</p>
              <p className="mt-1 text-sm text-slate-700">
                Xem sân còn trống theo giờ thực tế, giá niêm yết hoặc liên hệ sân danh bạ.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
              <p className="text-xs font-semibold text-emerald-700">03 · Giữ chỗ 15 phút</p>
              <p className="mt-1 text-sm text-slate-700">
                Xác nhận giữ sân và thanh toán trực tuyến qua liên kết an toàn từ hệ thống.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default HomePage;
