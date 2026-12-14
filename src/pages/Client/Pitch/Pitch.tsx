import React, { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import apiClient, { errorMessage } from "../../../services/apiClient";
import type { ClubDetail } from "../../../types/api";
import Pagination from "../../../components/pagination/Pagination";
import { getStoredLocation } from "../../../hooks/locationHandler";
import { calculateDistance } from "../../../utils/distanceCalculator";
import { resolveClubImage } from "../../../utils/courtImages";

const CITIES = ["Tất cả", "Đà Nẵng", "TP.HCM", "Hà Nội"];
const SPORTS = ["Tất cả", "Cầu lông", "Bóng đá", "Pickleball", "Tennis", "Bóng rổ", "Golf"];

const Pitch: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [currentPage, setCurrentPage] = useState(1);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [totalPages, setTotalPages] = useState(1);
  const [clubs, setClubs] = useState<ClubDetail[]>([]);
  const [searchTerm, setSearchTerm] = useState(searchParams.get("keyword") || "");
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState(searchParams.get("keyword") || "");
  const [selectedCity, setSelectedCity] = useState(searchParams.get("city") || "Tất cả");
  const [selectedSport, setSelectedSport] = useState(searchParams.get("sport") || "Tất cả");

  const pitchesPerPage = 20;
  const { lat, lng } = getStoredLocation() ?? {};

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchTerm(searchTerm.trim());
      setCurrentPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  useEffect(() => {
    const next = new URLSearchParams();
    if (debouncedSearchTerm) next.set("keyword", debouncedSearchTerm);
    if (selectedCity !== "Tất cả") next.set("city", selectedCity);
    if (selectedSport !== "Tất cả") next.set("sport", selectedSport);
    setSearchParams(next, { replace: true });
  }, [debouncedSearchTerm, selectedCity, selectedSport, setSearchParams]);

  useEffect(() => {
    const fetchClubs = async () => {
      try {
        setLoading(true);
        setError("");
        const { data } = await apiClient.get(
          debouncedSearchTerm ? "/clubs/search" : "/clubs",
          {
            params: {
              page: currentPage,
              size: pitchesPerPage,
              keyword: debouncedSearchTerm || undefined,
              city: selectedCity !== "Tất cả" ? selectedCity : undefined,
              sport: selectedSport !== "Tất cả" ? selectedSport : undefined,
              active: true,
            },
          },
        );
        const actualData = data.result ? data : data.data || data;
        let rawClubs: ClubDetail[] = actualData.result || [];

        if (lat != null && lng != null) {
          rawClubs = rawClubs.map((club) => {
            if (club.latitude != null && club.longitude != null) {
              const dist = calculateDistance(
                lat,
                lng,
                Number(club.latitude),
                Number(club.longitude),
              );
              return { ...club, distance: dist };
            }
            return club;
          });
        }

        setClubs(rawClubs);
        if (actualData.meta) {
          setTotalPages(Math.max(1, actualData.meta.pages || 1));
        }
      } catch (err) {
        setError(errorMessage(err));
      } finally {
        setLoading(false);
      }
    };
    void fetchClubs();
  }, [currentPage, debouncedSearchTerm, selectedCity, selectedSport, lat, lng]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <div className="mx-auto px-4 sm:px-6 lg:px-8 py-8 max-w-[1520px] space-y-6">
        <header className="space-y-2">
          <h1 className="text-2xl md:text-3xl font-bold text-slate-900">
            Danh sách sân thể thao
          </h1>
          <p className="text-sm text-slate-600">
            Ưu tiên hiển thị Đà Nẵng lên đầu. Bạn có thể chuyển thành phố, lọc theo môn hoặc tìm theo khu vực.
          </p>
        </header>

        {/* Bộ lọc gọn, ưu tiên nhãn chữ */}
        <section
          aria-label="Bộ lọc tìm sân"
          className="bg-white border border-slate-200 rounded-2xl p-4 space-y-4"
        >
          <div className="flex flex-col md:flex-row gap-3">
            <div className="flex-1">
              <label htmlFor="pitch-search" className="sr-only">
                Tìm theo tên sân hoặc địa chỉ
              </label>
              <input
                id="pitch-search"
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Tìm tên sân, đường, khu vực (VD: Hòa Xuân, Thanh Khê, Ariyana)..."
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div className="md:w-48">
              <label htmlFor="pitch-city" className="sr-only">
                Chọn thành phố
              </label>
              <select
                id="pitch-city"
                value={selectedCity}
                onChange={(e) => {
                  setSelectedCity(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-600"
              >
                {CITIES.map((c) => (
                  <option key={c} value={c}>
                    {c === "Tất cả" ? "Tất cả thành phố" : c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap gap-2" role="group" aria-label="Lọc theo môn thể thao">
            {SPORTS.map((sport) => {
              const active = selectedSport === sport;
              return (
                <button
                  key={sport}
                  type="button"
                  onClick={() => {
                    setSelectedSport(sport);
                    setCurrentPage(1);
                  }}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition focus:outline-none focus:ring-2 focus:ring-emerald-600 ${
                    active
                      ? "bg-emerald-600 text-white border-emerald-600"
                      : "bg-slate-50 text-slate-700 border-slate-200 hover:border-emerald-600 hover:text-emerald-700"
                  }`}
                >
                  {sport}
                </button>
              );
            })}
          </div>
        </section>

        {error && (
          <div
            role="alert"
            className="bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-sm"
          >
            {error}
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {Array.from({ length: 8 }).map((_, idx) => (
              <div
                key={idx}
                className="bg-white border border-slate-200 rounded-2xl p-4 h-64 animate-pulse"
              />
            ))}
          </div>
        ) : clubs.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-2">
            <p className="text-base font-semibold text-slate-800">
              Không tìm thấy sân phù hợp với bộ lọc hiện tại.
            </p>
            <p className="text-sm text-slate-500">
              Thử đổi thành phố, bỏ chọn môn thể thao hoặc xóa từ khóa tìm kiếm.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {clubs.map((club) => {
              const isBookable =
                club.listingType !== "DIRECTORY" && club.ownerVerified !== false;
              const minPrice =
                club.pitchPrices && club.pitchPrices.length > 0
                  ? Math.min(...club.pitchPrices.map((p) => p.price))
                  : null;
              const locationLine = [club.area, club.city].filter(Boolean).join(", ");
              const resolved = resolveClubImage({
                id: club.id,
                name: club.name,
                sport: club.sport,
                imageAvatar: club.imageAvatar,
              });

              return (
                <article
                  key={club.id}
                  className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col justify-between hover:border-emerald-400 transition"
                >
                  <div>
                    <div className="relative aspect-[16/10] bg-slate-100 border-b border-slate-200 flex items-center justify-center overflow-hidden">
                      {resolved.src ? (
                        <img
                          src={resolved.src}
                          alt={resolved.alt}
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="text-center px-4">
                          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                            {club.sport || "Sân thể thao"}
                          </p>
                          <p className="text-xs text-slate-400 mt-1">Chưa có hình ảnh xác minh</p>
                        </div>
                      )}
                    </div>

                    <div className="p-4 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <h2 className="text-base font-semibold text-slate-900 leading-snug">
                          {club.name}
                        </h2>
                        {club.sport && (
                          <span className="shrink-0 text-[11px] font-medium px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
                            {club.sport}
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-slate-600 leading-relaxed">
                        {club.address}
                        {locationLine ? ` • ${locationLine}` : ""}
                        {club.distance != null ? ` (${club.distance.toFixed(1)} km)` : ""}
                      </p>

                      <div className="pt-1 flex flex-wrap items-center gap-2 text-xs">
                        {isBookable ? (
                          <span className="text-emerald-700 font-medium">
                            {minPrice != null
                              ? `Từ ${minPrice.toLocaleString("vi-VN")} VND/giờ`
                              : "Hỗ trợ đặt lịch trực tuyến"}
                          </span>
                        ) : (
                          <span className="text-slate-500">
                            Hồ sơ danh bạ • Chưa có lịch trống trực tuyến
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="px-4 pb-4 pt-2 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => navigate(`/detailpitch/${club.id}`)}
                      className="flex-1 py-2 px-3 rounded-xl border border-slate-200 text-slate-800 hover:bg-slate-50 text-xs font-semibold transition"
                    >
                      Xem thông tin
                    </button>
                    {isBookable && (
                      <button
                        type="button"
                        onClick={() => navigate(`/bookingpitch/${club.id}`)}
                        className="flex-1 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition"
                      >
                        Đặt lịch
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {totalPages > 1 && (
          <div className="pt-2">
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={(page) => setCurrentPage(page)}
            />
          </div>
        )}
      </div>
    </div>
  );
};

export default Pitch;
