import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ChevronDown, Menu, X } from "lucide-react";

const NAV_LINKS = [
  { path: "/", label: "Khám phá" },
  { path: "/pitch", label: "Đặt sân" },
  { path: "/maps", label: "Bản đồ" },
  { path: "/contact", label: "Liên hệ" },
];

const Header = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [userRole, setUserRole] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const accountRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const token =
      localStorage.getItem("accessToken") ||
      sessionStorage.getItem("accessToken");
    const role = (
      localStorage.getItem("userRole") ||
      sessionStorage.getItem("userRole") ||
      ""
    ).toLowerCase();
    setIsLoggedIn(!!token);
    setUserRole(role);
    setMobileMenuOpen(false);
    setAccountOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setAccountOpen(false);
        setMobileMenuOpen(false);
      }
    };
    const onClickOutside = (e: MouseEvent) => {
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) {
        setAccountOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onClickOutside);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onClickOutside);
    };
  }, []);

  const isActive = (path: string) =>
    path === "/" ? location.pathname === "/" : location.pathname.startsWith(path);

  const canManage = userRole === "admin" || userRole === "owner";

  const handleLogout = () => {
    localStorage.removeItem("accessToken");
    localStorage.removeItem("userRole");
    sessionStorage.removeItem("accessToken");
    sessionStorage.removeItem("userRole");
    setIsLoggedIn(false);
    setUserRole("");
    setAccountOpen(false);
    navigate("/");
  };

  return (
    <header className="sticky top-0 z-40 w-full bg-white/95 backdrop-blur border-b border-slate-200">
      <div className="mx-auto max-w-[1520px] px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* LOGO */}
        <button
          type="button"
          onClick={() => navigate("/")}
          className="flex items-center gap-1.5 shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded-lg"
          aria-label="Go Pitch — Trang chủ"
        >
          <span className="inline-flex items-center justify-center bg-emerald-600 text-white font-black text-base px-2 py-1 rounded-lg tracking-tight">
            GO
          </span>
          <span className="text-slate-900 font-black text-xl tracking-tight">
            PITCH
          </span>
        </button>

        {/* DESKTOP NAV — liền mạch, cùng lề, không hộp nổi */}
        <nav aria-label="Điều hướng chính" className="hidden md:flex items-center gap-1">
          {NAV_LINKS.map((item) => {
            const active = isActive(item.path);
            return (
              <button
                key={item.path}
                type="button"
                onClick={() => navigate(item.path)}
                aria-current={active ? "page" : undefined}
                className={`px-3.5 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                  active
                    ? "text-emerald-700 bg-emerald-50 font-semibold"
                    : "text-slate-700 hover:text-slate-900 hover:bg-slate-100"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* RIGHT ACTIONS: Tài khoản + Mobile menu (nút tròn "Hỏi sân" nổi cố định góc dưới phải) */}
        <div className="flex items-center gap-2 shrink-0">

          {isLoggedIn ? (
            <div ref={accountRef} className="relative">
              <button
                type="button"
                aria-expanded={accountOpen}
                aria-haspopup="menu"
                onClick={() => setAccountOpen((v) => !v)}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
              >
                <span>Tài khoản</span>
                <ChevronDown size={15} aria-hidden="true" />
              </button>

              {accountOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-56 bg-white border border-slate-200 rounded-xl shadow-lg py-1.5 z-50"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => navigate("/profile")}
                    className="w-full text-left px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
                  >
                    Tài khoản của tôi
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => navigate("/booking-history?tab=holds")}
                    className="w-full text-left px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
                  >
                    Giữ chỗ của tôi
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => navigate("/booking-history?tab=bookings")}
                    className="w-full text-left px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
                  >
                    Sân đã đặt
                  </button>
                  {canManage && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => navigate("/admin")}
                      className="w-full text-left px-4 py-2 text-sm font-medium text-emerald-700 hover:bg-emerald-50"
                    >
                      Quản trị sân
                    </button>
                  )}
                  <div className="my-1 border-t border-slate-100" />
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleLogout}
                    className="w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50"
                  >
                    Đăng xuất
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => navigate("/signin")}
              className="hidden sm:inline-flex px-3.5 py-2 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
            >
              Đăng nhập
            </button>
          )}

          <button
            type="button"
            aria-label={mobileMenuOpen ? "Đóng menu" : "Mở menu điều hướng"}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="md:hidden p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
          >
            {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {/* MOBILE DRAWER MENU */}
      {mobileMenuOpen && (
        <nav
          aria-label="Điều hướng di động"
          className="md:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1"
        >
          {NAV_LINKS.map((item) => {
            const active = isActive(item.path);
            return (
              <button
                key={item.path}
                type="button"
                onClick={() => navigate(item.path)}
                className={`w-full text-left px-3.5 py-2.5 rounded-lg text-sm font-medium ${
                  active
                    ? "bg-emerald-50 text-emerald-700 font-semibold"
                    : "text-slate-700 hover:bg-slate-100"
                }`}
              >
                {item.label}
              </button>
            );
          })}
          <div className="pt-2 mt-2 border-t border-slate-100 space-y-1">
            {isLoggedIn ? (
              <>
                <button
                  type="button"
                  onClick={() => navigate("/profile")}
                  className="w-full text-left px-3.5 py-2.5 rounded-lg text-sm text-slate-700 hover:bg-slate-100"
                >
                  Tài khoản của tôi
                </button>
                <button
                  type="button"
                  onClick={() => navigate("/booking-history?tab=holds")}
                  className="w-full text-left px-3.5 py-2.5 rounded-lg text-sm text-slate-700 hover:bg-slate-100"
                >
                  Giữ chỗ của tôi
                </button>
                <button
                  type="button"
                  onClick={() => navigate("/booking-history?tab=bookings")}
                  className="w-full text-left px-3.5 py-2.5 rounded-lg text-sm text-slate-700 hover:bg-slate-100"
                >
                  Sân đã đặt
                </button>
                {canManage && (
                  <button
                    type="button"
                    onClick={() => navigate("/admin")}
                    className="w-full text-left px-3.5 py-2.5 rounded-lg text-sm font-medium text-emerald-700 hover:bg-emerald-50"
                  >
                    Quản trị sân
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full text-left px-3.5 py-2.5 rounded-lg text-sm text-red-600 hover:bg-red-50"
                >
                  Đăng xuất
                </button>
              </>
            ) : (
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => navigate("/signin")}
                  className="flex-1 py-2.5 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Đăng nhập
                </button>
                <button
                  type="button"
                  onClick={() => navigate("/signup")}
                  className="flex-1 py-2.5 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700"
                >
                  Đăng ký
                </button>
              </div>
            )}
          </div>
        </nav>
      )}
    </header>
  );
};

export default Header;
