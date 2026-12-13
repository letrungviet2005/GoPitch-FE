import React, { useEffect, useMemo, useState } from "react";
import { MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";
import { useNavigate, useSearchParams } from "react-router-dom";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { MapPin, Navigation, Search } from "lucide-react";
import apiClient, { errorMessage } from "../../../services/apiClient";
import type { ClubDetail } from "../../../types/api";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";

const DA_NANG_CENTER: [number, number] = [16.0471, 108.2068];
const CITIES = ["Đà Nẵng", "Tất cả", "TP.HCM", "Hà Nội"];
const SPORTS = ["Tất cả", "Cầu lông", "Bóng đá", "Pickleball", "Tennis", "Bóng rổ", "Golf"];

const DefaultIcon = L.icon({
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
});

const SelectedIcon = L.icon({
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
  iconSize: [30, 49],
  iconAnchor: [15, 49],
  popupAnchor: [1, -40],
});

const hasValidCoords = (c: ClubDetail): boolean =>
  c.latitude != null &&
  c.longitude != null &&
  Number.isFinite(Number(c.latitude)) &&
  Number.isFinite(Number(c.longitude)) &&
  Math.abs(Number(c.latitude)) <= 90 &&
  Math.abs(Number(c.longitude)) <= 180;

const directionsUrl = (c: ClubDetail) => {
  const q = hasValidCoords(c)
    ? `${c.latitude},${c.longitude}`
    : `${c.name}, ${c.address}${c.city ? `, ${c.city}` : ""}`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
};

function MapController({
  selected,
  locatedClubs,
  visibleKey,
}: {
  selected: ClubDetail | null;
  locatedClubs: ClubDetail[];
  visibleKey: string;
}) {
  const map = useMap();

  useEffect(() => {
    const t = setTimeout(() => map.invalidateSize(), 120);
    return () => clearTimeout(t);
  }, [map, visibleKey]);

  useEffect(() => {
    if (selected && hasValidCoords(selected)) {
      map.flyTo([Number(selected.latitude), Number(selected.longitude)], 15, { duration: 0.4 });
      return;
    }
    if (locatedClubs.length === 1) {
      const c = locatedClubs[0];
      map.setView([Number(c.latitude), Number(c.longitude)], 14);
    } else if (locatedClubs.length > 1) {
      const bounds = L.latLngBounds(
        locatedClubs.map((c) => [Number(c.latitude), Number(c.longitude)] as [number, number]),
      );
      map.fitBounds(bounds.pad(0.2), { maxZoom: 14 });
    } else {
      map.setView(DA_NANG_CENTER, 12);
    }
  }, [map, selected, locatedClubs]);

  return null;
}

const ClubMap: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [city, setCity] = useState(searchParams.get("city") || "Đà Nẵng");
  const [sport, setSport] = useState(searchParams.get("sport") || "Tất cả");
  const [keyword, setKeyword] = useState(searchParams.get("keyword") || "");
  const [selectedId, setSelectedId] = useState<number | null>(() => {
    const raw = searchParams.get("clubId");
    return raw && Number.isFinite(Number(raw)) ? Number(raw) : null;
  });
  const [mobileView, setMobileView] = useState<"list" | "map">("map");

  const [clubs, setClubs] = useState<ClubDetail[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tileError, setTileError] = useState(false);

  useEffect(() => {
    const fetchClubs = async () => {
      setLoading(true);
      setError("");
      try {
        const { data } = await apiClient.get("/clubs", {
          params: {
            page: 1,
            size: 100,
            active: true,
            city: city !== "Tất cả" ? city : undefined,
            sport: sport !== "Tất cả" ? sport : undefined,
            name: keyword.trim() || undefined,
          },
        });
        const actual = data.result ? data : data.data || data;
        const list: ClubDetail[] = actual.result || [];
        setClubs(list);
      } catch (err) {
        setError(errorMessage(err));
      } finally {
        setLoading(false);
      }
    };
    void fetchClubs();
  }, [city, sport, keyword]);

  const locatedClubs = useMemo(() => clubs.filter(hasValidCoords), [clubs]);
  const unlocatedCount = clubs.length - locatedClubs.length;
  const selectedClub = useMemo(
    () => clubs.find((c) => c.id === selectedId) || null,
    [clubs, selectedId],
  );

  // Gom nhóm các sân trùng tọa độ để hiện danh sách rõ ràng thay vì đè marker
  const groupedMarkers = useMemo(() => {
    const map = new Map<string, ClubDetail[]>();
    for (const c of locatedClubs) {
      const key = `${Number(c.latitude).toFixed(5)},${Number(c.longitude).toFixed(5)}`;
      const arr = map.get(key) || [];
      arr.push(c);
      map.set(key, arr);
    }
    return Array.from(map.entries()).map(([key, items]) => ({
      key,
      lat: Number(items[0].latitude),
      lng: Number(items[0].longitude),
      items,
    }));
  }, [locatedClubs]);

  const selectClub = (c: ClubDetail) => {
    setSelectedId(c.id);
    const next = new URLSearchParams(searchParams);
    next.set("clubId", String(c.id));
    setSearchParams(next, { replace: true });
    if (hasValidCoords(c)) {
      setMobileView("map");
    }
  };

  return (
    <div className="bg-slate-50 min-h-[calc(100vh-4rem)] flex flex-col">
      {/* Thanh lọc đồng bộ danh sách & bản đồ */}
      <section className="bg-white border-b border-slate-200">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-3.5 space-y-3">
          <div className="flex flex-col md:flex-row md:items-center gap-2.5">
            <select
              aria-label="Chọn thành phố"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="md:w-40 px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            >
              {CITIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <div className="relative flex-1">
              <Search
                size={16}
                aria-hidden="true"
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                aria-label="Tìm sân trên bản đồ"
                placeholder="Tìm theo tên sân, đường hoặc khu vực..."
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            {/* Chuyển đổi Danh sách / Bản đồ trên mobile */}
            <div className="flex lg:hidden rounded-lg border border-slate-200 p-0.5 bg-slate-100">
              <button
                type="button"
                onClick={() => setMobileView("list")}
                className={`flex-1 px-3 py-1.5 rounded-md text-xs font-semibold ${
                  mobileView === "list" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"
                }`}
              >
                Danh sách ({clubs.length})
              </button>
              <button
                type="button"
                onClick={() => setMobileView("map")}
                className={`flex-1 px-3 py-1.5 rounded-md text-xs font-semibold ${
                  mobileView === "map" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"
                }`}
              >
                Bản đồ ({locatedClubs.length})
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {SPORTS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSport(s)}
                  className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
                    sport === s
                      ? "bg-emerald-600 text-white"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
            <p className="text-xs text-slate-600">
              Hiển thị <strong>{clubs.length}</strong> sân ({locatedClubs.length} đã định vị
              {unlocatedCount > 0 ? ` · ${unlocatedCount} chưa định vị` : ""})
            </p>
          </div>
        </div>
      </section>

      {error && (
        <div role="alert" className="mx-auto max-w-7xl w-full px-4 sm:px-6 pt-3">
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            Không thể tải danh sách sân: {error}
          </div>
        </div>
      )}

      {/* Bố cục Desktop 2 cột cạnh nhau / Mobile chuyển tab */}
      <div className="mx-auto max-w-7xl w-full flex-1 px-4 sm:px-6 py-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* DANH SÁCH SÂN */}
        <aside
          aria-label="Danh sách địa điểm"
          className={`lg:col-span-5 xl:col-span-4 space-y-2.5 lg:max-h-[calc(100vh-12rem)] lg:overflow-y-auto pr-1 ${
            mobileView === "list" ? "block" : "hidden lg:block"
          }`}
        >
          {loading ? (
            <div className="bg-white border border-slate-200 rounded-xl p-6 text-center text-sm text-slate-500">
              Đang tải địa điểm...
            </div>
          ) : clubs.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-6 text-center space-y-2">
              <p className="text-sm font-semibold text-slate-800">Không tìm thấy sân phù hợp</p>
              <p className="text-xs text-slate-500">
                Thử bỏ bớt bộ lọc môn hoặc chuyển thành phố sang “Tất cả”.
              </p>
            </div>
          ) : (
            clubs.map((c) => {
              const located = hasValidCoords(c);
              const active = c.id === selectedId;
              return (
                <article
                  key={c.id}
                  onClick={() => selectClub(c)}
                  className={`cursor-pointer bg-white rounded-xl p-3.5 border transition-colors space-y-1.5 ${
                    active
                      ? "border-emerald-600 ring-1 ring-emerald-600"
                      : "border-slate-200 hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="text-sm font-semibold text-slate-900 leading-snug">
                      {c.name}
                    </h2>
                    {c.sport && (
                      <span className="shrink-0 text-[11px] font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                        {c.sport}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 flex items-start gap-1">
                    <MapPin size={13} className="shrink-0 mt-0.5 text-slate-400" aria-hidden="true" />
                    <span>
                      {c.address}
                      {c.area ? `, ${c.area}` : ""}
                      {c.city ? `, ${c.city}` : ""}
                    </span>
                  </p>
                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <span
                      className={`font-medium ${
                        c.listingType === "BOOKABLE" ? "text-emerald-700" : "text-slate-600"
                      }`}
                    >
                      {c.listingType === "BOOKABLE" ? "Đặt trực tuyến" : "Danh bạ · Liên hệ"}
                    </span>
                    {!located && (
                      <span className="text-amber-700 bg-amber-50 px-2 py-0.5 rounded font-medium">
                        Chưa định vị trên bản đồ
                      </span>
                    )}
                    {c.demoData && (
                      <span className="text-slate-600 bg-slate-100 px-2 py-0.5 rounded font-medium">
                        Dữ liệu minh họa
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(`/detailpitch/${c.id}`);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                    >
                      Xem sân
                    </button>
                    <a
                      href={directionsUrl(c)}
                      target="_blank"
                      rel="noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-medium"
                    >
                      <Navigation size={12} aria-hidden="true" />
                      Chỉ đường
                    </a>
                  </div>
                </article>
              );
            })
          )}
        </aside>

        {/* BẢN ĐỒ LEAFLET */}
        <section
          aria-label="Bản đồ sân thể thao"
          className={`lg:col-span-7 xl:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden relative min-h-[440px] lg:min-h-[calc(100vh-12rem)] ${
            mobileView === "map" ? "block" : "hidden lg:block"
          }`}
        >
          {tileError && (
            <div className="absolute top-3 left-14 right-3 z-[400] bg-amber-50 border border-amber-200 text-amber-800 text-xs px-3 py-2 rounded-lg">
              Không tải được lớp nền bản đồ. Bạn vẫn có thể xem danh sách sân và mở chỉ đường theo địa chỉ.
            </div>
          )}

          {!loading && clubs.length > 0 && locatedClubs.length === 0 && (
            <div className="absolute top-3 left-14 right-3 z-[400] bg-white/95 border border-slate-200 text-slate-700 text-xs px-3 py-2 rounded-lg shadow-xs">
              Các địa điểm trong bộ lọc hiện chưa có tọa độ xác minh trên bản đồ. Xem danh sách bên cạnh để mở hồ sơ hoặc chỉ đường theo địa chỉ.
            </div>
          )}

          <MapContainer
            center={DA_NANG_CENTER}
            zoom={12}
            scrollWheelZoom={true}
            className="w-full h-[68vh] lg:h-full min-h-[440px] z-0"
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              eventHandlers={{
                tileerror: () => setTileError(true),
              }}
            />

            <MapController
              selected={selectedClub}
              locatedClubs={locatedClubs}
              visibleKey={`${mobileView}-${locatedClubs.length}`}
            />

            {groupedMarkers.map((group) => {
              const isSelected = group.items.some((i) => i.id === selectedId);
              return (
                <Marker
                  key={group.key}
                  position={[group.lat, group.lng]}
                  icon={isSelected ? SelectedIcon : DefaultIcon}
                  eventHandlers={{
                    click: () => selectClub(group.items[0]),
                  }}
                >
                  <Popup>
                    <div className="space-y-2 min-w-[210px]">
                      {group.items.map((item) => (
                        <div key={item.id} className="space-y-1 border-b last:border-b-0 border-slate-100 pb-2 last:pb-0">
                          <p className="font-semibold text-slate-900 text-sm m-0">{item.name}</p>
                          <p className="text-xs text-slate-600 m-0">{item.address}</p>
                          <p className="text-[11px] text-emerald-700 font-medium m-0">
                            {item.listingType === "BOOKABLE" ? "Đặt trực tuyến" : "Danh bạ · Liên hệ"}
                            {item.demoData ? " · Dữ liệu minh họa" : ""}
                          </p>
                          <div className="flex gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => navigate(`/detailpitch/${item.id}`)}
                              className="px-2.5 py-1 rounded bg-emerald-600 text-white text-xs font-semibold"
                            >
                              Xem sân
                            </button>
                            <a
                              href={directionsUrl(item)}
                              target="_blank"
                              rel="noreferrer"
                              className="px-2.5 py-1 rounded border border-slate-200 text-slate-700 text-xs font-medium"
                            >
                              Chỉ đường
                            </a>
                          </div>
                        </div>
                      ))}
                    </div>
                  </Popup>
                </Marker>
              );
            })}
          </MapContainer>
        </section>
      </div>
    </div>
  );
};

export default ClubMap;
