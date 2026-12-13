import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  MapPin,
  RefreshCw,
  X,
} from "lucide-react";
import { getClubById } from "../../../services/clubService";
import { getCalendarsByDate } from "../../../services/calendarService";
import type { BookingSlot, CalendarSlot, ClubDetail, Pitch } from "../../../types/api";

type PitchWithCalendars = Pitch & { calendars: CalendarSlot[] };

const MAX_BOOKING_DAYS = 60;
const WEEKDAY_HEADERS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];

function getCoverFallback(sport?: string): string {
  const s = (sport || "").toLowerCase();
  if (s.includes("bóng đá") || s.includes("football")) return "/images/hero-football.jpg";
  if (s.includes("pickle")) return "/images/hero-pickleball.jpg";
  return "/images/hero-badminton.jpg";
}

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function addDays(iso: string, delta: number): string {
  const d = parseIsoDate(iso);
  d.setDate(d.getDate() + delta);
  return toIsoDate(d);
}

function formatVietnameseFullDate(iso: string): string {
  const d = parseIsoDate(iso);
  const weekday = d.toLocaleDateString("vi-VN", { weekday: "long" });
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  return `${weekday.charAt(0).toUpperCase()}${weekday.slice(1)}, ${day}/${month}/${d.getFullYear()}`;
}

const BookingPitch = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const todayIso = useMemo(() => toIsoDate(new Date()), []);
  const maxDateIso = useMemo(() => addDays(todayIso, MAX_BOOKING_DAYS - 1), [todayIso]);

  const initialDateParam = searchParams.get("date");
  const initialDate =
    initialDateParam && /^\d{4}-\d{2}-\d{2}$/.test(initialDateParam) && initialDateParam >= todayIso && initialDateParam <= maxDateIso
      ? initialDateParam
      : todayIso;
  const highlightPitchId = searchParams.get("pitchId") ? Number(searchParams.get("pitchId")) : null;
  const highlightStart = searchParams.get("startTime") || null;
  const highlightEnd = searchParams.get("endTime") || null;

  const [clubInfo, setClubInfo] = useState<ClubDetail | null>(null);
  const [pitches, setPitches] = useState<PitchWithCalendars[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [selectedDate, setSelectedDate] = useState(initialDate);
  const [selectedSlots, setSelectedSlots] = useState<BookingSlot[]>([]);
  const [selectionMessage, setSelectionMessage] = useState("");
  const [highlightedKeys, setHighlightedKeys] = useState<string[]>([]);
  const appliedDeepLinkRef = useRef(false);
  const pitchRowRefs = useRef<Record<number, HTMLTableRowElement | null>>({});

  // Lịch tháng (Month picker)
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [viewMonth, setViewMonth] = useState(() => {
    const d = parseIsoDate(initialDate);
    return { year: d.getFullYear(), month: d.getMonth() };
  });

  useEffect(() => {
    if (!calendarOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setCalendarOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [calendarOpen]);

  // Dãy 7 ô ngày nhanh — tự động dịch theo ngày đã chọn nếu vượt ra ngoài 7 ngày đầu
  const quickDates = useMemo(() => {
    const diffFromToday = Math.round(
      (parseIsoDate(selectedDate).getTime() - parseIsoDate(todayIso).getTime()) / 86400000,
    );
    const startOffset = diffFromToday >= 7 ? Math.max(0, Math.min(diffFromToday - 3, MAX_BOOKING_DAYS - 7)) : 0;
    const items = [];
    for (let i = 0; i < 7; i++) {
      const iso = addDays(todayIso, startOffset + i);
      const d = parseIsoDate(iso);
      items.push({
        fullDate: iso,
        dayName:
          iso === todayIso
            ? "Hôm nay"
            : iso === addDays(todayIso, 1)
              ? "Ngày mai"
              : d.toLocaleDateString("vi-VN", { weekday: "short" }),
        dateNum: `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`,
      });
    }
    return items;
  }, [selectedDate, todayIso]);

  const monthGrid = useMemo(() => {
    const first = new Date(viewMonth.year, viewMonth.month, 1);
    const startCol = (first.getDay() + 6) % 7; // Monday = 0
    const daysInMonth = new Date(viewMonth.year, viewMonth.month + 1, 0).getDate();
    const cells: (string | null)[] = [];
    for (let i = 0; i < startCol; i++) cells.push(null);
    for (let day = 1; day <= daysInMonth; day++) {
      cells.push(toIsoDate(new Date(viewMonth.year, viewMonth.month, day)));
    }
    return cells;
  }, [viewMonth]);

  const timeLabels = useMemo(
    () =>
      [
        ...new Set(
          pitches.flatMap((pitch) =>
            pitch.calendars
              .filter((c) => c.startTime?.startsWith(`${selectedDate}T`))
              .map((c) => c.startTime.split("T")[1].substring(0, 5)),
          ),
        ),
      ].sort(),
    [pitches, selectedDate],
  );

  const isPastSlot = (date: string, time: string) =>
    new Date(`${date}T${time}:00`).getTime() <= Date.now();

  const fetchBookingData = useCallback(
    async (isCurrent: () => boolean) => {
      if (!selectedDate || !id) return;
      try {
        setLoading(true);
        setLoadError("");
        const club = await getClubById(id);
        if (!isCurrent()) return;
        setClubInfo(club);

        const pitchData = await Promise.all(
          (club.pitches || []).map(async (p) => {
            try {
              const calendars = await getCalendarsByDate(p.id, selectedDate);
              return { ...p, calendars };
            } catch {
              return { ...p, calendars: [] };
            }
          }),
        );
        if (isCurrent()) setPitches(pitchData);
      } catch {
        if (isCurrent()) {
          setPitches([]);
          setLoadError("Không thể tải lịch sân cho ngày này. Vui lòng thử lại.");
        }
      } finally {
        if (isCurrent()) setLoading(false);
      }
    },
    [id, selectedDate],
  );

  useEffect(() => {
    let current = true;
    setSelectedSlots([]);
    setSelectionMessage("");
    setHighlightedKeys([]);
    void fetchBookingData(() => current);
    return () => {
      current = false;
    };
  }, [fetchBookingData]);

  const getSlotStatus = useCallback(
    (
      calendar: CalendarSlot | undefined,
      time: string,
    ): "AVAILABLE" | "HELD" | "BOOKED" | "LOCKED" | "PAST" | "EMPTY" => {
      if (!calendar) return "EMPTY";
      if (calendar.booked || calendar.status === "BOOKED") return "BOOKED";
      if (calendar.held || calendar.status === "HELD") return "HELD";
      if (calendar.locked || calendar.status === "LOCKED" || !calendar.active) return "LOCKED";
      if (isPastSlot(selectedDate, time)) return "PAST";
      if ((calendar.price ?? 0) <= 0) return "LOCKED";
      return "AVAILABLE";
    },
    [selectedDate],
  );

  // Nếu mở từ thẻ chat (?date=...&pitchId=...&startTime=...&endTime=...) -> tự cuộn tới đúng sân con & làm nổi/chọn sẵn suất nếu còn trống
  useEffect(() => {
    if (appliedDeepLinkRef.current || loading || pitches.length === 0) return;
    if (!highlightPitchId && !highlightStart) return;
    appliedDeepLinkRef.current = true;

    const targetPitch =
      pitches.find((p) => p.id === highlightPitchId) || pitches[0];
    if (!targetPitch) return;

    const rowEl = pitchRowRefs.current[targetPitch.id];
    rowEl?.scrollIntoView({ behavior: "smooth", block: "center" });

    if (!highlightStart) return;
    const startH = Number(highlightStart.slice(0, 2));
    const endH = highlightEnd ? Number(highlightEnd.slice(0, 2)) : startH + 1;
    const wantedHours: string[] = [];
    for (let h = startH; h < endH; h++) {
      wantedHours.push(`${String(h).padStart(2, "0")}:00`);
    }

    const keys: string[] = [];
    const autoSelected: BookingSlot[] = [];
    let anyUnavailable = false;
    for (const hh of wantedHours) {
      const cal = targetPitch.calendars.find((c) => c.startTime?.startsWith(`${selectedDate}T${hh}:`));
      const st = getSlotStatus(cal, hh);
      keys.push(`${targetPitch.id}-${hh}`);
      if (st === "AVAILABLE" && cal) {
        autoSelected.push({
          slotKey: `${targetPitch.id}-${hh}`,
          calendarId: cal.id,
          pitchId: targetPitch.id,
          pitchName: targetPitch.name,
          time: hh,
          date: selectedDate,
          price: cal.price,
        });
      } else {
        anyUnavailable = true;
      }
    }
    setHighlightedKeys(keys);
    if (!anyUnavailable && autoSelected.length > 0) {
      setSelectedSlots(autoSelected);
      setSelectionMessage("");
    } else if (anyUnavailable) {
      setSelectionMessage(
        `Khung giờ ${highlightStart}${highlightEnd ? `–${highlightEnd}` : ""} trên ${targetPitch.name} vừa không còn trống. Bạn có thể chọn khung giờ khác bên dưới.`,
      );
    }
  }, [loading, pitches, highlightPitchId, highlightStart, highlightEnd, selectedDate, getSlotStatus]);

  const handleSelectDate = (iso: string) => {
    if (iso < todayIso || iso > maxDateIso) return;
    setSelectedDate(iso);
    setSelectedSlots([]);
    setSelectionMessage("");
    const d = parseIsoDate(iso);
    setViewMonth({ year: d.getFullYear(), month: d.getMonth() });
    setCalendarOpen(false);
  };

  const handleCellClick = (pitch: PitchWithCalendars, time: string) => {
    if (loading) return;
    const calendar = pitch.calendars.find((c) => c.startTime?.startsWith(`${selectedDate}T${time}:`));
    const st = getSlotStatus(calendar, time);
    if (st !== "AVAILABLE" || !calendar) return;

    const slotKey = `${pitch.id}-${time}`;
    const exists = selectedSlots.some((s) => s.slotKey === slotKey);
    if (!exists && selectedSlots.some((s) => s.pitchId !== pitch.id)) {
      setSelectionMessage("Mỗi lần đặt chỉ chọn một sân con. Hãy xóa lựa chọn hiện tại để đổi sân.");
      return;
    }

    const next = exists
      ? selectedSlots.filter((s) => s.slotKey !== slotKey)
      : [
          ...selectedSlots,
          {
            slotKey,
            calendarId: calendar.id,
            pitchId: pitch.id,
            pitchName: pitch.name,
            time,
            date: selectedDate,
            price: calendar.price,
          },
        ];
    next.sort((a, b) => a.time.localeCompare(b.time));

    const cals = next.map((s) => pitch.calendars.find((c) => c.id === s.calendarId));
    const valid = cals.every(
      (c, index) =>
        c &&
        new Date(c.endTime).getTime() - new Date(c.startTime).getTime() === 60 * 60 * 1000 &&
        (index === 0 || new Date(cals[index - 1]!.endTime).getTime() === new Date(c.startTime).getTime()),
    );
    if (!valid) {
      setSelectionMessage(
        exists
          ? "Không thể bỏ ô giữa vì sẽ làm lịch bị ngắt quãng. Hãy bỏ ô đầu/cuối hoặc xóa lựa chọn."
          : "Hãy chọn các khung giờ 60 phút liền kề nhau trên cùng một sân con.",
      );
      return;
    }
    if (next.length > 12) {
      setSelectionMessage("Mỗi lần đặt tối đa 12 khung giờ liên tục.");
      return;
    }

    setSelectedSlots(next);
    setSelectionMessage("");
  };

  const totalAmount = selectedSlots.reduce((sum, s) => sum + s.price, 0);
  const selectedRangeText = useMemo(() => {
    if (selectedSlots.length === 0) return "";
    const first = selectedSlots[0];
    const last = selectedSlots[selectedSlots.length - 1];
    const endHour = Number(last.time.slice(0, 2)) + 1;
    const endStr = `${String(endHour).padStart(2, "0")}:${last.time.slice(3, 5)}`;
    return `${first.time}–${endStr}`;
  }, [selectedSlots]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-28">
      {/* Dải tiêu đề gọn có ảnh bìa, cùng lề max-w-7xl với Navbar */}
      <section className="bg-white border-b border-slate-200">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="w-full sm:w-36 h-24 rounded-xl overflow-hidden bg-slate-100 border border-slate-200 shrink-0 relative">
              <img
                src={clubInfo?.imageAvatar || getCoverFallback(clubInfo?.sport)}
                alt={clubInfo?.name || "Sân thể thao"}
                className="w-full h-full object-cover"
              />
              {!clubInfo?.imageAvatar && (
                <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/65 text-white text-[10px]">
                  Ảnh minh họa
                </span>
              )}
            </div>
            <div className="space-y-1 flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => navigate(-1)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  <ArrowLeft size={14} aria-hidden="true" />
                  Quay lại
                </button>
                {clubInfo?.demoData && (
                  <span className="px-2.5 py-1 rounded-md bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold">
                    Dữ liệu minh họa
                  </span>
                )}
              </div>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 pt-0.5 truncate">
                {clubInfo?.name || "Đặt lịch sân"}
              </h1>
              {clubInfo?.address && (
                <p className="text-sm text-slate-600 flex items-center gap-1.5">
                  <MapPin size={14} className="shrink-0 text-slate-400" aria-hidden="true" />
                  <span className="truncate">{clubInfo.address}</span>
                </p>
              )}
            </div>
          </div>

          {/* Bộ chọn ngày: Hôm nay + 7 ô nhanh + Nút "Chọn ngày" mở lịch tháng */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-slate-800">
                Ngày đang chọn:{" "}
                <span className="text-emerald-700">{formatVietnameseFullDate(selectedDate)}</span>
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleSelectDate(todayIso)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
                >
                  Hôm nay
                </button>
                <button
                  type="button"
                  onClick={() => setCalendarOpen((v) => !v)}
                  aria-expanded={calendarOpen}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                >
                  <CalendarIcon size={14} aria-hidden="true" />
                  Chọn ngày
                </button>
              </div>
            </div>

            {/* 7 ô chọn ngày nhanh */}
            <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
              {quickDates.map((opt) => {
                const active = selectedDate === opt.fullDate;
                return (
                  <button
                    key={opt.fullDate}
                    type="button"
                    onClick={() => handleSelectDate(opt.fullDate)}
                    className={`py-2 px-1 sm:px-2 rounded-xl border text-center transition-colors ${
                      active
                        ? "bg-emerald-600 border-emerald-600 text-white font-semibold"
                        : "bg-slate-50 border-slate-200 text-slate-700 hover:border-emerald-500"
                    }`}
                  >
                    <div className="text-[11px] leading-tight truncate">{opt.dayName}</div>
                    <div className="text-xs sm:text-sm font-bold mt-0.5">{opt.dateNum}</div>
                  </button>
                );
              })}
            </div>

            {/* Lịch tháng (Month Calendar) */}
            {calendarOpen && (
              <div
                role="dialog"
                aria-label="Chọn ngày trên lịch tháng"
                className="bg-white border border-slate-200 rounded-xl shadow-lg p-4 max-w-sm space-y-3"
              >
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    aria-label="Tháng trước"
                    onClick={() =>
                      setViewMonth((prev) =>
                        prev.month === 0
                          ? { year: prev.year - 1, month: 11 }
                          : { year: prev.year, month: prev.month - 1 },
                      )
                    }
                    className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700"
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <span className="text-sm font-bold text-slate-900">
                    Tháng {viewMonth.month + 1} / {viewMonth.year}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label="Tháng sau"
                      onClick={() =>
                        setViewMonth((prev) =>
                          prev.month === 11
                            ? { year: prev.year + 1, month: 0 }
                            : { year: prev.year, month: prev.month + 1 },
                        )
                      }
                      className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700"
                    >
                      <ChevronRight size={16} />
                    </button>
                    <button
                      type="button"
                      aria-label="Đóng lịch"
                      onClick={() => setCalendarOpen(false)}
                      className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700"
                    >
                      <X size={16} />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-slate-500">
                  {WEEKDAY_HEADERS.map((w) => (
                    <div key={w} className="py-1">
                      {w}
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-7 gap-1">
                  {monthGrid.map((iso, i) => {
                    if (!iso) return <div key={`empty-${i}`} />;
                    const disabled = iso < todayIso || iso > maxDateIso;
                    const active = iso === selectedDate;
                    const dayNum = Number(iso.slice(8, 10));
                    return (
                      <button
                        key={iso}
                        type="button"
                        disabled={disabled}
                        onClick={() => handleSelectDate(iso)}
                        className={`h-9 rounded-lg text-xs font-semibold transition-colors ${
                          active
                            ? "bg-emerald-600 text-white"
                            : disabled
                              ? "text-slate-300 cursor-not-allowed bg-slate-50"
                              : "text-slate-800 hover:bg-emerald-50 hover:text-emerald-700"
                        }`}
                      >
                        {dayNum}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                  <span className="text-slate-500">Mở đặt trong {MAX_BOOKING_DAYS} ngày tới</span>
                  <button
                    type="button"
                    onClick={() => handleSelectDate(todayIso)}
                    className="font-semibold text-emerald-700 hover:underline"
                  >
                    Về hôm nay
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* NỘI DUNG LƯỚI GIỜ — cùng lề max-w-7xl, không cắt chữ mép trái */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 py-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs sm:text-sm text-slate-600">
            Chọn tối đa 12 khung giờ liên tiếp trên cùng một sân con. Mỗi ô là 60 phút.
          </p>
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 rounded border border-slate-300 bg-white inline-block" />
              Trống
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 rounded bg-emerald-600 inline-block" />
              Đang chọn
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 rounded bg-amber-100 border border-amber-300 inline-block" />
              Đã giữ / Đặt
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 rounded bg-slate-200 inline-block" />
              Khóa
            </span>
          </div>
        </div>

        {selectionMessage && (
          <div role="alert" className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs sm:text-sm text-amber-900">
            {selectionMessage}
          </div>
        )}

        {loadError && (
          <div role="alert" className="p-4 rounded-xl bg-red-50 border border-red-200 flex items-center justify-between gap-3 text-sm text-red-700">
            <span>{loadError}</span>
            <button
              type="button"
              onClick={() => void fetchBookingData(() => true)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-red-200 text-xs font-semibold text-red-700 hover:bg-red-50"
            >
              <RefreshCw size={13} /> Thử lại
            </button>
          </div>
        )}

        {selectedSlots.length > 0 && (
          <div className="flex items-center justify-between bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-2.5 text-xs sm:text-sm">
            <span className="text-emerald-900 font-medium">
              Đang chọn: <strong>{selectedSlots[0].pitchName}</strong> · {selectedRangeText} ({selectedSlots.length} ô)
            </span>
            <button
              type="button"
              onClick={() => {
                setSelectedSlots([]);
                setSelectionMessage("");
              }}
              className="font-semibold text-emerald-800 hover:underline"
            >
              Xóa lựa chọn
            </button>
          </div>
        )}

        {loading ? (
          <div role="status" className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
            Đang tải lịch sân...
          </div>
        ) : timeLabels.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
            <p className="text-sm font-semibold text-slate-800">Chưa có lịch cho ngày đã chọn</p>
            <p className="text-xs text-slate-500">
              Vui lòng chọn ngày khác trong 30 ngày tới bằng nút “Chọn ngày” ở trên.
            </p>
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200">
                    <th className="sticky left-0 z-10 bg-slate-50 text-left px-3 py-3 font-bold text-slate-700 border-r border-slate-200 min-w-[150px]">
                      Sân con
                    </th>
                    {timeLabels.map((t) => (
                      <th key={t} className="px-2 py-3 text-center font-semibold text-slate-600 min-w-[74px]">
                        {t}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pitches.map((p) => (
                    <tr
                      key={p.id}
                      ref={(el) => {
                        pitchRowRefs.current[p.id] = el;
                      }}
                    >
                      <td className="sticky left-0 z-10 bg-white px-3 py-3 font-semibold text-slate-900 border-r border-slate-200">
                        {p.name}
                      </td>
                      {timeLabels.map((t) => {
                        const calendar = p.calendars.find((c) => c.startTime?.startsWith(`${selectedDate}T${t}:`));
                        const st = getSlotStatus(calendar, t);
                        const slotKey = `${p.id}-${t}`;
                        const isSelected = selectedSlots.some((s) => s.slotKey === slotKey);
                        const isHighlighted = highlightedKeys.includes(slotKey);
                        const clickable = st === "AVAILABLE";

                        return (
                          <td key={t} className="p-1 text-center">
                            <button
                              type="button"
                              disabled={!clickable}
                              onClick={() => handleCellClick(p, t)}
                              title={
                                calendar
                                  ? `${p.name} · ${t}–${calendar.endTime?.split("T")[1]?.substring(0, 5)} · ${st}`
                                  : "Chưa có lịch"
                              }
                              className={`w-full h-11 rounded-lg text-[11px] font-semibold transition-colors border ${
                                isHighlighted ? "ring-2 ring-emerald-500 ring-offset-1 " : ""
                              }${
                                isSelected
                                  ? "bg-emerald-600 border-emerald-700 text-white"
                                  : st === "AVAILABLE"
                                    ? "bg-white border-slate-200 text-slate-800 hover:border-emerald-500 hover:bg-emerald-50"
                                    : st === "HELD"
                                      ? "bg-amber-50 border-amber-200 text-amber-800 cursor-not-allowed"
                                      : st === "BOOKED"
                                        ? "bg-rose-50 border-rose-200 text-rose-700 cursor-not-allowed"
                                        : "bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed"
                              }`}
                            >
                              {isSelected
                                ? `✓ ${Math.round((calendar?.price ?? 0) / 1000)}k`
                                : st === "AVAILABLE"
                                  ? `${Math.round((calendar?.price ?? 0) / 1000)}k`
                                  : st === "HELD"
                                    ? "Đã giữ"
                                    : st === "BOOKED"
                                      ? "Đã đặt"
                                      : st === "LOCKED"
                                        ? "Khóa"
                                        : "--"}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Thanh tổng tiền cố định đáy, cùng lề max-w-7xl */}
      <footer className="fixed inset-x-0 bottom-0 z-30 bg-white border-t border-slate-200 shadow-lg">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs text-slate-500">
              {selectedSlots.length > 0
                ? `${selectedSlots[0].pitchName} · ${selectedDate} · ${selectedRangeText} (${selectedSlots.length} ô)`
                : "Chưa chọn khung giờ"}
            </p>
            <p className="text-lg font-bold text-emerald-700">
              {totalAmount.toLocaleString("vi-VN")} VND
            </p>
          </div>
          <button
            type="button"
            disabled={loading || selectedSlots.length === 0}
            onClick={() =>
              navigate("/payment", {
                state: {
                  selectedSlots,
                  totalAmount,
                  clubId: id,
                  clubName: clubInfo?.name,
                  demoData: clubInfo?.demoData,
                },
              })
            }
            className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-sm font-semibold transition-colors"
          >
            Tiếp tục đặt sân
          </button>
        </div>
      </footer>
    </div>
  );
};

export default BookingPitch;
