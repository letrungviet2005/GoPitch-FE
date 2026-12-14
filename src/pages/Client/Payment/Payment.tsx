import React, { useState, useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import classNames from "classnames/bind";
import {
  User,
  Phone,
  Mail,
  MapPin,
  CreditCard,
  CheckCircle2,
  ChevronLeft,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { getMyProfile } from "../../../services/userService";
import {
  confirmPayment,
  createPaymentLink,
  storePendingBooking,
} from "../../../services/paymentService";
import type { BookingSlot, PaymentLinkResponse, UserProfile } from "../../../types/api";
import apiClient, {errorMessage} from "../../../services/apiClient";
import styles from "./Payment.module.scss";

const cx = classNames.bind(styles);

const Payment: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const { selectedSlots, clubId, clubName } =
    (location.state as {
      selectedSlots?: BookingSlot[];
      totalAmount?: number;
      clubId?: number;
      clubName?: string;
    }) || {};

  const [totalAmount,setTotalAmount]=useState<number|null>(null);
  const [quoteError,setQuoteError]=useState("");
  const [userInfo, setUserInfo] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(false);
  const [createdPayment, setCreatedPayment] = useState<PaymentLinkResponse | null>(null);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [statusNotice, setStatusNotice] = useState("");
  const sending=useRef(false);
  const requestKey=useRef(crypto.randomUUID());
  const [pageLoading, setPageLoading] = useState(true);

  useEffect(() => {
    if (!selectedSlots) {
      navigate("/");
      return;
    }

    const fetchUserData = async () => {
      try {
        const token =
          localStorage.getItem("accessToken") ||
          sessionStorage.getItem("accessToken");
        if (!token) {
          navigate("/signin");
          return;
        }

        const [profile,quote]=await Promise.all([getMyProfile(),apiClient.post("/payment/quote",{clubId:Number(clubId),calendarIds:selectedSlots.map(s=>s.calendarId)})]);
        setUserInfo(profile);setTotalAmount(quote.data.amount);
        const cacheKey="checkout-key:"+profile.id+":"+selectedSlots.map(s=>s.calendarId).sort().join(",");
        const cached=sessionStorage.getItem(cacheKey);
        if(cached){try{const value=JSON.parse(cached);if(value.until>Date.now())requestKey.current=value.key;}catch{/* corrupted cache ignored */}}
        sessionStorage.setItem(cacheKey,JSON.stringify({key:requestKey.current,until:Date.now()+15*60*1000}));
      } catch (error) {
        setQuoteError(errorMessage(error));
      } finally {
        setPageLoading(false);
      }
    };

    fetchUserData();
  }, [selectedSlots, navigate, clubId]);

  const handlePayOSPayment = async () => {
    if(sending.current || totalAmount===null || quoteError) return;
    sending.current=true;
    try {
      setLoading(true);

      const paymentData = await createPaymentLink(clubId!,selectedSlots!,requestKey.current);

      storePendingBooking({
        slots: selectedSlots!,
        clubId: clubId!,
        totalAmount: totalAmount!,
        orderCode: paymentData.orderCode,
      });

      if (paymentData.qrCode) {
        // Chế độ PayOS thật: hiển thị ngay mã VietQR & thông tin chuyển khoản kèm nút mở trang PayOS
        setCreatedPayment(paymentData);
      } else if (paymentData.checkoutUrl) {
        window.location.href = paymentData.checkoutUrl;
      } else {
        setQuoteError("Không nhận được link thanh toán từ PayOS.");
      }
    } catch (error) {
      setQuoteError(errorMessage(error));
    } finally {
      sending.current=false;
      setLoading(false);
    }
  };

  if (pageLoading)
    return (
      <div className={cx("loading-screen")}>
        <Loader2 className={cx("spin")} /> Đang chuẩn bị đơn hàng...
      </div>
    );

  return (
    <div className={cx("payment-page")}>
      <div className={cx("container")}>
        <button className={cx("back-btn")} onClick={() => navigate(-1)}>
          <ChevronLeft size={20} /> Quay lại
        </button>

        <header className={cx("header")}>
          <h1>Xác nhận & Thanh toán</h1>
          <p>
            Sử dụng cổng thanh toán an toàn PayOS
          </p>
        </header>

        {quoteError && <p role="alert">{quoteError}</p>}
        <div className={cx("content-grid")}>
          <div className={cx("info-section")}>
            <section className={cx("card")}>
              <div className={cx("card-header")}>
                <MapPin size={20} className={cx("icon")} />
                <h3>Thông tin sân đặt</h3>
              </div>
              <div className={cx("club-name")}>{clubName}</div>
              <div className={cx("slots-list")}>
                {selectedSlots?.map((slot, idx) => (
                  <div key={idx} className={cx("slot-item")}>
                    <div className={cx("slot-info")}>
                      <span className={cx("date")}>{slot.date}</span>
                      <span className={cx("time")}>
                        {slot.time} • {slot.pitchName}
                      </span>
                    </div>
                    <span className={cx("price")}>
                      {slot.price.toLocaleString()}đ
                    </span>
                  </div>
                ))}
              </div>
            </section>

            <section className={cx("card")}>
              <div className={cx("card-header")}>
                <User size={20} className={cx("icon")} />
                <h3>Thông tin người đặt</h3>
              </div>
              <div className={cx("user-details")}>
                <div className={cx("detail-item")}>
                  <User size={16} />{" "}
                  <span>
                    {userInfo?.userInformation?.fullName || userInfo?.name}
                  </span>
                </div>
                <div className={cx("detail-item")}>
                  <Phone size={16} />{" "}
                  <span>
                    {userInfo?.userInformation?.phoneNumber || "Chưa có SĐT"}
                  </span>
                </div>
                <div className={cx("detail-item")}>
                  <Mail size={16} /> <span>{userInfo?.email}</span>
                </div>
              </div>
            </section>
          </div>

          <div className={cx("action-section")}>
            <section className={cx("card", "payment-card")}>
              <div className={cx("total-section")}>
                <span>Tổng thanh toán</span>
                <div className={cx("amount")}>
                  {totalAmount?.toLocaleString()} VNĐ
                </div>
              </div>

              <div className={cx("payos-info-box")}>
                <div className={cx("payos-header")}>
                  <CreditCard size={20} color="#00b894" />
                  <span>Cổng thanh toán PayOS</span>
                </div>
                <ul className={cx("benefit-list")}>
                  <li>
                    <ShieldCheck size={14} /> Thanh toán an toàn qua QR Code
                  </li>
                  <li>
                    <ShieldCheck size={14} /> Xác nhận tức thì
                  </li>
                  <li>
                    <ShieldCheck size={14} /> Hỗ trợ tất cả ngân hàng Việt Nam
                  </li>
                </ul>
              </div>

              <button
                className={cx("confirm-btn", "payos-btn")}
                disabled={loading||totalAmount===null||!!quoteError}
                onClick={handlePayOSPayment}
              >
                {loading ? (
                  <Loader2 className={cx("spin")} />
                ) : (
                  <>
                    <CheckCircle2 size={20} /> THANH TOÁN NGAY
                  </>
                )}
              </button>

              {createdPayment && (
                <div className="mt-4 p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-3 text-xs text-slate-800">
                  <p className="font-bold text-emerald-900 text-sm">
                    Đơn #{createdPayment.orderCode} — Đã giữ chỗ 15 phút
                  </p>
                  {createdPayment.bin && createdPayment.accountNumber && (
                    <div className="flex flex-col items-center bg-white rounded-xl p-3 border border-emerald-100">
                      <img
                        src={`https://img.vietqr.io/image/${encodeURIComponent(createdPayment.bin)}-${encodeURIComponent(createdPayment.accountNumber)}-compact2.png?amount=${encodeURIComponent(String(createdPayment.amount ?? totalAmount ?? 0))}&addInfo=${encodeURIComponent(`GO-PITCH ${createdPayment.orderCode}`)}${createdPayment.accountName ? `&accountName=${encodeURIComponent(createdPayment.accountName)}` : ""}`}
                        alt="Mã VietQR PayOS"
                        className="w-56 max-w-full rounded-lg border border-slate-100"
                      />
                      <p className="mt-2 text-[11px] text-slate-500 text-center">
                        Quét bằng ứng dụng ngân hàng bất kỳ (VietQR)
                      </p>
                    </div>
                  )}
                  <div className="space-y-1">
                    {createdPayment.accountName && (
                      <p>
                        Người nhận: <strong>{createdPayment.accountName}</strong>
                        {createdPayment.accountNumber ? ` · STK ${createdPayment.accountNumber}` : ""}
                      </p>
                    )}
                    <p>
                      Nội dung CK: <strong>GO-PITCH {createdPayment.orderCode}</strong>
                    </p>
                    {createdPayment.expiresAt && (
                      <p className="text-slate-600">
                        Hạn giữ chỗ: {new Date(createdPayment.expiresAt).toLocaleString("vi-VN")}
                      </p>
                    )}
                  </div>
                  {statusNotice && (
                    <p className="text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                      {statusNotice}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2 pt-1">
                    {createdPayment.checkoutUrl && (
                      <a
                        href={createdPayment.checkoutUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="flex-1 text-center py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                      >
                        Mở trang thanh toán PayOS (VietQR)
                      </a>
                    )}
                    {createdPayment.orderCode && (
                      <button
                        type="button"
                        disabled={checkingStatus}
                        onClick={async () => {
                          try {
                            setCheckingStatus(true);
                            setStatusNotice("");
                            setQuoteError("");
                            const st = await confirmPayment({
                              orderCode: String(createdPayment.orderCode),
                            });
                            setCreatedPayment((prev) =>
                              prev ? { ...prev, state: st.state, amount: st.amount } : prev,
                            );
                            if (st.state === "BOOKED") {
                              navigate(`/payment-success?orderCode=${createdPayment.orderCode}`);
                            } else if (st.state === "PENDING" || st.state === "PROCESSING") {
                              setStatusNotice(
                                "PayOS chưa ghi nhận chuyển khoản. Nếu bạn vừa quét mã, vui lòng bấm kiểm tra lại sau vài giây.",
                              );
                            } else {
                              setStatusNotice(`Trạng thái đơn hàng hiện tại: ${st.state}`);
                            }
                          } catch (err) {
                            setQuoteError(errorMessage(err));
                          } finally {
                            setCheckingStatus(false);
                          }
                        }}
                        className="px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 font-semibold"
                      >
                        {checkingStatus ? "Đang kiểm tra..." : "Tôi đã chuyển khoản · Kiểm tra"}
                      </button>
                    )}
                  </div>
                </div>
              )}

              <p className={cx("secure-text")}>
                Bằng cách nhấn thanh toán, bạn đồng ý với điều khoản sử dụng của
                GoPitch.
              </p>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Payment;
