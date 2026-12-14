import React, { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { MessageCircle, Minus, RotateCcw, X } from "lucide-react";
import apiClient, { errorMessage } from "../../../services/apiClient";
import { resolveClubImage } from "../../../utils/courtImages";
import FormattedChatMessage from "./FormattedChatMessage";

type Option = {
  id: string;
  clubId: number;
  clubName: string;
  sport?: string;
  imageAvatar?: string | null;
  demoData?: boolean;
  address?: string;
  pitchId: number;
  pitchName: string;
  date: string;
  startTime: string;
  endTime: string;
  durationMinutes?: number;
  amount: number;
  calendarIds: number[];
  reason: string;
  detailUrl?: string;
  orderCode?: number;
  orderState?: string;
  checkoutUrl?: string;
  qrCode?: string | null;
  accountName?: string | null;
  accountNumber?: string | null;
  expiresAt?: string;
  paymentError?: string;
};

type ConfirmationCard = {
  optionId: string;
  clubId: number;
  clubName: string;
  address?: string;
  pitchId: number;
  pitchName: string;
  date: string;
  startTime: string;
  endTime: string;
  durationMinutes?: number;
  amount: number;
  holdMinutes: number;
};

type VenueCard = {
  id: number;
  name: string;
  sport?: string;
  city?: string;
  area?: string;
  address: string;
  publicPhone?: string;
  publicHoursReference?: string | null;
  publicHoursStatus?: string | null;
  galleryReferenceUrl?: string | null;
  photoPublicationStatus?: string | null;
  venueDetailsReference?: string | null;
  matchReason?: string;
  price?: number | null;
  scheduleStatus: string;
  listingType?: string;
  demoData?: boolean;
  latitude?: number | null;
  longitude?: number | null;
  detailUrl: string;
};

type ChatResponse = {
  conversationId: string;
  guestSessionId?: string;
  reply: string;
  state: string;
  queryStatus?: "FOUND" | "NO_RESULTS" | "MISSING_INFO" | "AI_ERROR" | string;
  options: Option[];
  venues?: VenueCard[];
  confirmation?: ConfirmationCard | null;
  checkout: Option | null;
};

const QUICK_SUGGESTIONS = [
  "Tìm sân bóng rổ tối mai",
  "Tìm sân cầu lông ở Hòa Xuân",
  "Tìm sân bóng rổ tối mai từ 7 đến 9 giờ",
];

function getGuestSessionId(): string {
  const key = "gopitch_guest_chat_id";
  let id = localStorage.getItem(key);
  if (!id) {
    id = `g-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(key, id);
  }
  return id;
}

export default function ChatBot() {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [lastAttempt, setLastAttempt] = useState<{ message: string; optionId?: string; confirm?: boolean } | null>(null);
  const [messages, setMessages] = useState<{ role: "user" | "bot"; text: string }[]>([]);
  const [data, setData] = useState<ChatResponse | null>(null);
  const [orderStatus, setOrderStatus] = useState<{ orderCode: number; state: string; expiresAt?: string } | null>(null);
  const [showAllOptions, setShowAllOptions] = useState(false);
  const sending = useRef(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const scrollAreaRef = useRef<HTMLDivElement | null>(null);
  const savedScrollTop = useRef(0);
  const navigate = useNavigate();
  const location = useLocation();
  const isBookingPage = location.pathname.startsWith("/bookingpitch");

  useEffect(() => {
    const onOpen = () => setOpen(true);
    const onToggle = () => setOpen((v) => !v);
    window.addEventListener("gopitch:open-chat", onOpen);
    window.addEventListener("gopitch:toggle-chat", onToggle);
    return () => {
      window.removeEventListener("gopitch:open-chat", onOpen);
      window.removeEventListener("gopitch:toggle-chat", onToggle);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    if (scrollAreaRef.current && savedScrollTop.current > 0) {
      scrollAreaRef.current.scrollTop = savedScrollTop.current;
    }
    inputRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  async function send(message: string, optionId?: string, reset = false, confirm?: boolean) {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setError("");
    if (!reset) setLastAttempt({ message, optionId, confirm });
    try {
      const savedConvId = data?.conversationId || localStorage.getItem("gopitch_chat_conv_id") || undefined;
      const postChat = (convId?: string) =>
        apiClient.post<ChatResponse>("/ai/chat", {
          conversationId: reset ? undefined : convId,
          guestSessionId: getGuestSessionId(),
          message,
          optionId,
          reset,
          confirm,
        });
      let r;
      try {
        r = await postChat(savedConvId);
      } catch (firstErr: unknown) {
        const status = (firstErr as { response?: { status?: number } })?.response?.status;
        if (!reset && savedConvId && status === 403) {
          localStorage.removeItem("gopitch_chat_conv_id");
          r = await postChat(undefined);
        } else {
          throw firstErr;
        }
      }
      const payload = ((r.data as unknown as { data?: ChatResponse }).data || r.data) as ChatResponse;
      setData(payload);
      setShowAllOptions(false);
      if (payload.conversationId) {
        if (reset) localStorage.removeItem("gopitch_chat_conv_id");
        else localStorage.setItem("gopitch_chat_conv_id", payload.conversationId);
      }
      if (payload.checkout?.orderCode) {
        setOrderStatus({
          orderCode: payload.checkout.orderCode,
          state: payload.checkout.orderState || "PENDING",
          expiresAt: payload.checkout.expiresAt,
        });
      } else if (reset) {
        setOrderStatus(null);
      }
      setMessages((prev) =>
        reset
          ? []
          : [
              ...prev,
              ...(message ? [{ role: "user" as const, text: message }] : []),
              { role: "bot" as const, text: payload.reply },
            ],
      );
      setText("");
      setTimeout(() => {
        if (scrollAreaRef.current) {
          scrollAreaRef.current.scrollTop = scrollAreaRef.current.scrollHeight;
        }
      }, 40);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
      sending.current = false;
    }
  }

  async function checkOrderStatus(orderCode: number) {
    setBusy(true);
    setError("");
    try {
      const r = await apiClient.get(`/payment/orders/${orderCode}`);
      const d = ((r.data as { data?: Record<string, unknown> }).data || r.data) as Record<string, unknown>;
      setOrderStatus({
        orderCode,
        state: String(d.state || "PENDING"),
        expiresAt: d.expiresAt ? String(d.expiresAt) : undefined,
      });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  function openBookingGridForOption(o: Option) {
    const params = new URLSearchParams();
    if (o.date) params.set("date", o.date);
    if (o.pitchId) params.set("pitchId", String(o.pitchId));
    if (o.startTime) params.set("startTime", o.startTime);
    if (o.endTime) params.set("endTime", o.endTime);
    navigate(`/bookingpitch/${o.clubId}?${params.toString()}`);
    setOpen(false);
  }

  function goToCheckout(o: Option) {
    navigate("/payment", {
      state: {
        clubId: o.clubId,
        clubName: o.clubName,
        totalAmount: o.amount,
        demoData: o.demoData,
        selectedSlots: o.calendarIds.map((id, i) => ({
          calendarId: id,
          slotKey: String(id),
          pitchId: o.pitchId,
          pitchName: o.pitchName,
          date: o.date,
          time: `${String(Number(o.startTime.slice(0, 2)) + i).padStart(2, "0")}:${o.startTime.slice(3, 5)}`,
          price: o.amount / o.calendarIds.length,
        })),
      },
    });
    setOpen(false);
  }

  return (
    <>
      {/* Một nút tròn nổi duy nhất góc dưới phải (56px); tự động đẩy lên trên trang đặt lịch để không che thanh tổng tiền */}
      <div
        className={`fixed right-4 sm:right-6 z-50 group ${
          isBookingPage ? "bottom-24" : "bottom-6"
        }`}
      >
        <button
          type="button"
          aria-label={open ? "Đóng Hỏi sân" : "Hỏi sân"}
          aria-expanded={open}
          title="Hỏi sân"
          onClick={() => setOpen((v) => !v)}
          className="w-14 h-14 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg border border-emerald-700 flex items-center justify-center transition-transform hover:scale-105 active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
        >
          {open ? <X size={24} aria-hidden="true" /> : <MessageCircle size={24} aria-hidden="true" />}
        </button>
        {!open && (
          <span
            role="tooltip"
            className="hidden md:block pointer-events-none opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity absolute right-16 top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-lg bg-slate-900 text-white text-xs font-medium whitespace-nowrap shadow-md"
          >
            Hỏi sân
          </span>
        )}
      </div>

      {/* Cửa sổ chat nổi kiểu khung nhắn tin (popup bo góc ngay phía trên nút launcher, mở đè không làm co trang) */}
      {open && (
        <aside
          role="dialog"
          aria-label="Trợ lý tra cứu sân Go Pitch"
          className={`fixed left-3 right-3 sm:left-auto sm:right-6 sm:w-[400px] z-50 bg-white border border-slate-200 rounded-2xl shadow-2xl flex flex-col overflow-hidden ${
            isBookingPage
              ? "bottom-40 max-h-[min(560px,calc(100dvh-11.5rem))]"
              : "bottom-24 max-h-[min(620px,calc(100dvh-7.5rem))]"
          }`}
        >
          <header className="px-4 py-3 border-b border-emerald-700/20 flex items-center justify-between bg-emerald-600 text-white shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-8 h-8 rounded-lg bg-white text-emerald-700 font-black text-xs flex items-center justify-center shrink-0 shadow-xs">
                GP
              </span>
              <div className="min-w-0">
                <h2 className="text-sm font-bold leading-tight truncate">Hỏi sân Go Pitch</h2>
                <p className="text-[11px] text-emerald-100 truncate">
                  Tìm sân trống, xem giá và giữ chỗ 15 phút
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                disabled={busy}
                title="Bắt đầu cuộc trò chuyện mới"
                aria-label="Bắt đầu cuộc trò chuyện mới"
                onClick={() => void send("", undefined, true)}
                className="px-2 py-1 rounded-lg text-[11px] font-medium text-emerald-50 hover:bg-white/15 transition-colors disabled:opacity-50 inline-flex items-center gap-1"
              >
                <RotateCcw size={13} aria-hidden="true" />
                <span className="hidden sm:inline">Mới</span>
              </button>
              <button
                type="button"
                title="Thu gọn"
                aria-label="Thu gọn cửa sổ Hỏi sân"
                onClick={() => setOpen(false)}
                className="p-1.5 rounded-lg text-emerald-50 hover:bg-white/15 transition-colors"
              >
                <Minus size={16} aria-hidden="true" />
              </button>
              <button
                type="button"
                title="Đóng"
                aria-label="Đóng cửa sổ Hỏi sân"
                onClick={() => setOpen(false)}
                className="p-1.5 rounded-lg text-emerald-50 hover:bg-white/15 transition-colors"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
          </header>

          <div
            ref={scrollAreaRef}
            onScroll={(e) => {
              savedScrollTop.current = e.currentTarget.scrollTop;
            }}
            className="flex-1 overflow-y-auto p-4 space-y-3"
            aria-live="polite"
          >
            {/* Lời chào chỉ hiện khi bắt đầu cuộc chat mới */}
            {messages.length === 0 && (
              <div className="space-y-3">
                <div className="rounded-xl px-3.5 py-3 text-sm leading-relaxed bg-slate-100 text-slate-800 mr-4">
                  Chào bạn! Mình có thể tìm sân trống, xem giá hoặc giúp bạn đặt sân. Bạn muốn chơi môn gì và vào lúc nào?
                </div>
                <div className="flex flex-wrap gap-2">
                  {QUICK_SUGGESTIONS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      disabled={busy}
                      onClick={() => void send(q)}
                      className="text-left text-xs font-medium px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 transition-colors"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m, i) => (
              <div
                key={i}
                className={`rounded-2xl px-3.5 py-2.5 text-sm ${
                  m.role === "user"
                    ? "bg-emerald-600 text-white ml-8 rounded-br-sm"
                    : "bg-slate-100 text-slate-800 mr-6 rounded-bl-sm"
                }`}
              >
                {m.role === "user" ? m.text : <FormattedChatMessage text={m.text} />}
              </div>
            ))}

            {busy && (
              <div role="status" className="text-xs text-slate-500 px-1 flex items-center gap-2">
                <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                GoPitch đang kiểm tra lịch trống...
              </div>
            )}

            {/* Thẻ suất trống: hiển thị tối đa 3 sân ban đầu + nút Xem thêm */}
            {data?.options && data.options.length > 0 && (
              <div className="space-y-2.5">
                {(showAllOptions ? data.options : data.options.slice(0, 3)).map((o, i) => {
                  const resolved = resolveClubImage({
                    id: o.clubId,
                    name: o.clubName,
                    sport: o.sport,
                    imageAvatar: o.imageAvatar,
                  });
                  return (
                  <article
                    key={o.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => openBookingGridForOption(o)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        openBookingGridForOption(o);
                      }
                    }}
                    className="cursor-pointer group border border-slate-200 hover:border-emerald-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded-xl overflow-hidden bg-white transition-colors"
                  >
                    <div className="flex gap-3 p-3">
                      <div className="w-20 h-20 rounded-lg overflow-hidden bg-slate-100 shrink-0 relative">
                        {resolved.src ? (
                          <img
                            src={resolved.src}
                            alt={resolved.alt}
                            loading="lazy"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-slate-100 to-emerald-50 px-1 text-center">
                            <span className="text-[10px] font-bold uppercase text-emerald-700">
                              {o.sport || "Thể thao"}
                            </span>
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-start justify-between gap-1.5">
                          <p className="text-sm font-semibold text-slate-900 group-hover:text-emerald-700 leading-snug line-clamp-2">
                            {i + 1}. {o.clubName}
                          </p>
                        </div>
                        <p className="text-xs text-slate-600 truncate">
                          {o.pitchName}
                          {o.address ? ` · ${o.address}` : ""}
                        </p>
                        <p className="text-xs text-slate-700">
                          {o.date} | <strong>{o.startTime}–{o.endTime}</strong> |{" "}
                          <span className="font-semibold text-emerald-700">
                            {o.amount.toLocaleString("vi-VN")} VND
                          </span>
                        </p>
                        <div className="flex items-center justify-between pt-0.5">
                          <span className="text-[11px] font-semibold text-emerald-700">
                            Chọn khung giờ →
                          </span>
                        </div>
                      </div>
                    </div>
                    <div
                      className="px-3 pb-2.5 pt-1 border-t border-slate-100 flex flex-wrap items-center gap-2"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void send("", o.id)}
                        className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                      >
                        Chọn suất
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          navigate(o.detailUrl || `/detailpitch/${o.clubId}`);
                          setOpen(false);
                        }}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-medium"
                      >
                        Xem sân
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setText("Đổi sang ");
                          inputRef.current?.focus();
                        }}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-medium"
                      >
                        Đổi giờ
                      </button>
                    </div>
                  </article>
                  );
                })}
                {data.options.length > 3 && (
                  <button
                    type="button"
                    onClick={() => setShowAllOptions((v) => !v)}
                    className="w-full py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 transition-colors"
                  >
                    {showAllOptions
                      ? "Thu gọn bớt"
                      : `Xem thêm ${data.options.length - 3} sân phù hợp khác`}
                  </button>
                )}
              </div>
            )}

            {/* Thẻ sân danh bạ (chưa có lịch online) */}
            {data?.venues && data.venues.length > 0 && (!data.options || data.options.length === 0) && (
              <div className="space-y-2.5">
                {data.venues.map((v) => (
                  <article
                    key={v.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      navigate(v.detailUrl || `/detailpitch/${v.id}`);
                      setOpen(false);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        navigate(v.detailUrl || `/detailpitch/${v.id}`);
                        setOpen(false);
                      }
                    }}
                    className="cursor-pointer border border-slate-200 hover:border-emerald-500 rounded-xl p-3 bg-white space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-slate-900">{v.name}</p>
                      {v.sport && (
                        <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-700 shrink-0">
                          {v.sport}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-600">
                      {v.address}
                      {v.area ? `, ${v.area}` : ""}
                      {v.city ? `, ${v.city}` : ""}
                    </p>
                    <p className="text-xs text-slate-500">
                      Trạng thái lịch: <span className="font-medium text-slate-700">{v.scheduleStatus}</span>
                    </p>
                    <div
                      className="flex flex-wrap items-center gap-2 pt-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {v.publicPhone && (
                        <a
                          href={`tel:${v.publicPhone.replace(/\s+/g, "")}`}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                        >
                          Liên hệ sân
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          navigate(v.detailUrl || `/detailpitch/${v.id}`);
                          setOpen(false);
                        }}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 text-emerald-700 hover:bg-emerald-50 text-xs font-semibold"
                      >
                        Xem sân
                      </button>
                      {v.latitude != null && v.longitude != null ? (
                        <button
                          type="button"
                          onClick={() => {
                            navigate(`/maps?clubId=${v.id}`);
                            setOpen(false);
                          }}
                          className="px-3 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-medium"
                        >
                          Xem bản đồ
                        </button>
                      ) : (
                        <a
                          href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${v.name}, ${v.address}${v.city ? `, ${v.city}` : ""}`)}`}
                          target="_blank"
                          rel="noreferrer"
                          className="px-3 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-medium"
                        >
                          Chỉ đường
                        </a>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}

            {/* Thẻ xác nhận giữ sân (đặt hộ trực tiếp trong chat) */}
            {data?.confirmation && (data.state === "SELECTED" || data.state === "LOGIN_REQUIRED") && (
              <section className="border border-emerald-200 bg-emerald-50/70 rounded-xl p-3 space-y-1.5 text-xs">
                <p className="font-bold text-emerald-900">Thẻ xác nhận đặt sân</p>
                <p className="font-semibold text-slate-900">
                  {data.confirmation.clubName} — {data.confirmation.pitchName}
                </p>
                {data.confirmation.address && <p className="text-slate-600">{data.confirmation.address}</p>}
                <p className="text-slate-700">
                  {data.confirmation.date} | {data.confirmation.startTime}–{data.confirmation.endTime}
                </p>
                <p className="font-semibold text-emerald-800">
                  Tổng tiền: {data.confirmation.amount.toLocaleString("vi-VN")} VND • Giữ chỗ {data.confirmation.holdMinutes} phút
                </p>
                {data.state === "LOGIN_REQUIRED" ? (
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      navigate("/signin");
                    }}
                    className="w-full mt-1 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold"
                  >
                    Đăng nhập để tiếp tục đặt sân
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void send("Xác nhận giữ sân", data.confirmation?.optionId, false, true)}
                    className="w-full mt-1 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                  >
                    Xác nhận giữ sân
                  </button>
                )}
              </section>
            )}

            {/* Thẻ đơn chờ thanh toán / trạng thái thanh toán */}
            {data?.checkout && (
              <section className="border border-slate-300 bg-slate-50 rounded-xl p-3 space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-bold text-slate-900">
                    {data.checkout.orderCode ? `Đơn #${data.checkout.orderCode}` : "Đơn đặt sân"}
                  </p>
                  <span
                    className={`px-2 py-0.5 rounded font-semibold ${
                      orderStatus?.state === "BOOKED"
                        ? "bg-emerald-100 text-emerald-800"
                        : orderStatus?.state === "EXPIRED" || orderStatus?.state === "PAID_CONFLICT"
                          ? "bg-red-100 text-red-700"
                          : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {orderStatus?.state === "BOOKED"
                      ? "Đặt sân thành công"
                      : orderStatus?.state === "EXPIRED"
                        ? "Đã hết hạn giữ chỗ"
                        : orderStatus?.state === "PAID_CONFLICT"
                          ? "Cần đối soát thanh toán"
                          : "Đã giữ chỗ · Chờ thanh toán"}
                  </span>
                </div>
                <p className="font-semibold text-slate-900">
                  {data.checkout.clubName} — {data.checkout.pitchName}
                </p>
                <p className="text-slate-700">
                  {data.checkout.date} | {data.checkout.startTime}–{data.checkout.endTime} |{" "}
                  <strong>{data.checkout.amount.toLocaleString("vi-VN")} VND</strong>
                </p>
                {data.checkout.expiresAt && (
                  <p className="text-slate-500">Hạn giữ chỗ: {new Date(data.checkout.expiresAt).toLocaleString("vi-VN")}</p>
                )}
                {data.checkout.paymentError && <p className="text-red-700">{data.checkout.paymentError}</p>}
                <div className="flex flex-wrap gap-2 pt-1">
                  {data.checkout.checkoutUrl && orderStatus?.state !== "BOOKED" && (
                    <a
                      href={data.checkout.checkoutUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="flex-1 text-center py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                    >
                      Thanh toán
                    </a>
                  )}
                  {data.checkout.orderCode && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void checkOrderStatus(data.checkout!.orderCode!)}
                      className="px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-semibold"
                    >
                      Kiểm tra trạng thái
                    </button>
                  )}
                  {!data.checkout.checkoutUrl && (
                    <button
                      type="button"
                      onClick={() => goToCheckout(data.checkout!)}
                      className="w-full py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold"
                    >
                      Sang trang thanh toán
                    </button>
                  )}
                </div>
              </section>
            )}

            {error && (
              <div
                role="alert"
                className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2 flex items-center justify-between gap-2"
              >
                <span>{error}</span>
                {lastAttempt && (
                  <button
                    type="button"
                    onClick={() => void send(lastAttempt.message, lastAttempt.optionId, false, lastAttempt.confirm)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white border border-red-200 font-semibold shrink-0"
                  >
                    <RotateCcw size={12} /> Thử lại
                  </button>
                )}
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (text.trim()) void send(text);
            }}
            className="p-3 border-t border-slate-200 bg-white flex gap-2 shrink-0 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
          >
            <input
              ref={inputRef}
              aria-label="Nhập câu hỏi tìm sân"
              maxLength={1000}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Hỏi sân, môn, khu vực, khung giờ..."
              className="flex-1 min-w-0 px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
            <button
              type="submit"
              disabled={busy || !text.trim()}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-semibold"
            >
              {busy ? "Đang gửi" : "Gửi"}
            </button>
          </form>
        </aside>
      )}
    </>
  );
}
