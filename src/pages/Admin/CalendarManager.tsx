import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  CheckCircle2,
  Lock,
  PlusCircle,
  RefreshCw,
  Unlock,
} from "lucide-react";
import {
  AdminCard,
  AdminPage,
  EmptyState,
  ErrorAlert,
  FormField,
  LoadingState,
  PrimaryButton,
  SecondaryButton,
  StatCard,
  SuccessAlert,
  inputClass,
} from "../../components/admin/AdminUI";
import PageMeta from "../../components/common/PageMeta";
import apiClient, { errorMessage } from "../../services/apiClient";

type Club = {
  id: number;
  name: string;
  pitches: { id: number; name: string }[];
};
type Slot = {
  id: number;
  startTime: string;
  endTime: string;
  active: boolean;
  price: number;
};

const addDaysIso = (offset: number) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toLocaleDateString("en-CA");
};

export default function CalendarManager() {
  const [clubs, setClubs] = useState<Club[]>([]);
  const [pitch, setPitch] = useState(0);
  const [date, setDate] = useState(() => addDaysIso(0));
  const [slots, setSlots] = useState<Slot[]>([]);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    apiClient
      .get("/owner/clubs", { params: { size: 100 } })
      .then((res) => {
        const list: Club[] = res.data.result || [];
        setClubs(list);
        const firstPitch = list.flatMap((c) => c.pitches || [])[0];
        if (firstPitch) setPitch(firstPitch.id);
      })
      .catch((err) => setError(errorMessage(err)));
  }, []);

  const load = useCallback(async () => {
    if (!pitch) return;
    setLoading(true);
    setError("");
    try {
      const res = await apiClient.get<Slot[] | { result?: Slot[] }>("/calendars", {
        params: { pitchId: pitch, date },
      });
      const data = Array.isArray(res.data) ? res.data : res.data?.result;
      setSlots(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [pitch, date]);

  useEffect(() => {
    if (pitch) void load();
  }, [pitch, date, load]);

  async function generate() {
    if (!pitch) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await apiClient.post("/calendars/generate", null, {
        params: { pitchId: pitch, date },
      });
      setNotice(`Đã sinh lịch khung giờ cho ngày ${date} từ bảng giá cấu hình.`);
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function toggle(slot: Slot) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await apiClient.patch(`/owner/operations/calendars/${slot.id}/active`, null, {
        params: { active: !slot.active },
      });
      setNotice(
        `Đã ${slot.active ? "khóa bảo trì" : "mở lại"} khung giờ ${slot.startTime.slice(11, 16)}–${slot.endTime.slice(11, 16)}.`,
      );
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const summary = useMemo(() => {
    const activeCount = slots.filter((s) => s.active).length;
    return {
      total: slots.length,
      activeCount,
      lockedCount: slots.length - activeCount,
    };
  }, [slots]);

  return (
    <AdminPage
      title="Lịch sân & Khóa khung giờ"
      description="Tạo lịch 60 phút theo bảng giá đã cấu hình và khóa/mở lại từng khung giờ cho bảo trì (không áp dụng với slot đã có khách đặt)."
      actions={
        <>
          <SecondaryButton type="button" disabled={!pitch || loading || busy} onClick={() => void load()}>
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
            Tải lại
          </SecondaryButton>
          <PrimaryButton type="button" disabled={!pitch || busy} onClick={() => void generate()}>
            <PlusCircle size={16} />
            Tạo lịch từ bảng giá
          </PrimaryButton>
        </>
      }
    >
      <PageMeta title="Lịch sân & Khóa giờ | GoPitch" />

      <AdminCard className="!p-5">
        <div className="grid gap-4 md:grid-cols-12 md:items-end">
          <div className="md:col-span-6">
            <FormField label="Chọn cụm sân & sân con">
              <select
                aria-label="Sân"
                className={inputClass}
                value={pitch}
                onChange={(e) => setPitch(Number(e.target.value))}
              >
                <option value={0}>— Chọn sân —</option>
                {clubs.flatMap((club) =>
                  (club.pitches || []).map((p) => (
                    <option key={p.id} value={p.id}>
                      {club.name} — {p.name}
                    </option>
                  )),
                )}
              </select>
            </FormField>
          </div>
          <div className="md:col-span-3">
            <FormField label="Ngày xem lịch">
              <input
                aria-label="Ngày"
                type="date"
                className={inputClass}
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </FormField>
          </div>
          <div className="flex gap-2 md:col-span-3">
            <SecondaryButton
              type="button"
              onClick={() => setDate(addDaysIso(0))}
              className="flex-1 !px-3"
            >
              Hôm nay
            </SecondaryButton>
            <SecondaryButton
              type="button"
              onClick={() => setDate(addDaysIso(1))}
              className="flex-1 !px-3"
            >
              Ngày mai
            </SecondaryButton>
          </div>
        </div>
      </AdminCard>

      <ErrorAlert message={error} />
      <SuccessAlert message={notice} />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Tổng khung giờ trong ngày"
          value={summary.total}
          hint={`Ngày ${date}`}
          icon={<CalendarDays size={20} />}
        />
        <StatCard
          label="Đang mở cho đặt"
          value={summary.activeCount}
          hint="Khách có thể đặt trực tuyến"
          icon={<CheckCircle2 size={20} />}
          tone="success"
        />
        <StatCard
          label="Đang khóa / Bảo trì"
          value={summary.lockedCount}
          hint="Tạm ẩn trên lịch đặt"
          icon={<Lock size={20} />}
          tone="warning"
        />
      </div>

      <AdminCard className="p-5">
        {loading ? (
          <LoadingState label="Đang tải danh sách khung giờ..." />
        ) : !slots.length ? (
          <EmptyState
            title="Chưa có khung giờ cho ngày này"
            description="Bấm 'Tạo lịch từ bảng giá' ở góc trên để sinh tự động các slot 60 phút theo cấu hình giá."
            icon={<CalendarDays size={40} />}
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {slots.map((slot) => (
              <article
                key={slot.id}
                className={`rounded-2xl border p-4 transition ${
                  slot.active
                    ? "border-emerald-200 bg-emerald-50/40 dark:border-emerald-500/30 dark:bg-emerald-500/10"
                    : "border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800/60"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-base font-black text-slate-900 dark:text-white">
                    {slot.startTime.slice(11, 16)} – {slot.endTime.slice(11, 16)}
                  </p>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                      slot.active
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-slate-200 text-slate-600"
                    }`}
                  >
                    {slot.active ? "Đang mở" : "Đã khóa"}
                  </span>
                </div>
                <p className="mt-1 text-sm font-bold text-slate-600 dark:text-slate-300">
                  {slot.price.toLocaleString("vi-VN")} ₫
                </p>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void toggle(slot)}
                  className={`mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition disabled:opacity-50 ${
                    slot.active
                      ? "border border-amber-200 bg-white text-amber-700 hover:bg-amber-50"
                      : "bg-brand-500 text-white hover:bg-brand-600"
                  }`}
                >
                  {slot.active ? <Lock size={13} /> : <Unlock size={13} />}
                  {slot.active ? "Khóa slot" : "Mở lại slot"}
                </button>
              </article>
            ))}
          </div>
        )}
      </AdminCard>
    </AdminPage>
  );
}
