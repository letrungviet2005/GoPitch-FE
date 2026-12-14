import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router";

import {
  BoxCubeIcon,
  ChevronDownIcon,
  GridIcon,
  HorizontaLDots,
  PieChartIcon,
  UserCircleIcon,
  CalenderIcon, // Giữ lại icon lịch cho quản lý sân
} from "../icons";
import { useSidebar } from "../context/useSidebar";
import SidebarWidget from "./SidebarWidget";

type NavItem = {
  name: string;
  icon: React.ReactNode;
  path?: string;
  subItems?: { name: string; path: string; pro?: boolean; new?: boolean }[];
};

const mainNavItems: NavItem[] = [
  {
    icon: <GridIcon />,
    name: "Tổng quan",
    path: "/admin",
  },
  {
    icon: <CalenderIcon />,
    name: "Đơn đặt sân & PayOS",
    path: "/admin/orders",
  },
  {
    icon: <BoxCubeIcon />,
    name: "Quản lý CLB & Sân",
    path: "/admin/clubs",
  },
  {
    icon: <CalenderIcon />,
    name: "Lịch sân & Khóa giờ",
    path: "/admin/calendar",
  },
  {
    icon: <PieChartIcon />,
    name: "Hóa đơn & Doanh thu",
    path: "/admin/revenue",
  },
  {
    icon: <BoxCubeIcon />,
    name: "Duyệt sân & Mô hình 3D",
    path: "/admin/moderation",
  },
  {
    icon: <PieChartIcon />,
    name: "Dự báo lượt đặt (AI)",
    path: "/admin/predict",
  },
  {
    icon: <BoxCubeIcon />,
    name: "AI Playground (NLP)",
    path: "/admin/ai-playground",
  },
];

const systemAdminItems: NavItem[] = [
  {
    icon: <PieChartIcon />,
    name: "Phân tích doanh thu",
    path: "/admin/revenue-analysis",
  },
  {
    icon: <UserCircleIcon />,
    name: "Quản lý tài khoản",
    path: "/admin/users",
  },
  {
    icon: <UserCircleIcon />,
    name: "Vai trò & Phân quyền",
    path: "/admin/roles",
  },
  {
    icon: <UserCircleIcon />,
    name: "Danh mục quyền API",
    path: "/admin/permissions",
  },
];

const AppSidebar: React.FC = () => {
  const { isExpanded, isMobileOpen, isHovered, setIsHovered } = useSidebar();
  const location = useLocation();
  const isAdmin =
    (localStorage.getItem("userRole") || sessionStorage.getItem("userRole"))?.toLowerCase() ===
    "admin";
  const visibleItems = mainNavItems;
  const visibleOthers = isAdmin ? systemAdminItems : [];

  const [openSubmenu, setOpenSubmenu] = useState<{
    type: "main" | "others";
    index: number;
  } | null>(null);

  const [subMenuHeight, setSubMenuHeight] = useState<Record<string, number>>(
    {},
  );
  const subMenuRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const isActive = useCallback(
    (path: string) => location.pathname === path,
    [location.pathname],
  );

  useEffect(() => {
    let submenuMatched = false;
    ["main", "others"].forEach((menuType) => {
      const items = menuType === "main" ? mainNavItems : systemAdminItems;
      items.forEach((nav, index) => {
        if (nav.subItems) {
          nav.subItems.forEach((subItem) => {
            if (isActive(subItem.path)) {
              setOpenSubmenu({ type: menuType as "main" | "others", index });
              submenuMatched = true;
            }
          });
        }
      });
    });
    if (!submenuMatched) setOpenSubmenu(null);
  }, [location, isActive]);

  useEffect(() => {
    if (openSubmenu !== null) {
      const key = `${openSubmenu.type}-${openSubmenu.index}`;
      if (subMenuRefs.current[key]) {
        setSubMenuHeight((prev) => ({
          ...prev,
          [key]: subMenuRefs.current[key]?.scrollHeight || 0,
        }));
      }
    }
  }, [openSubmenu]);

  const handleSubmenuToggle = (index: number, menuType: "main" | "others") => {
    setOpenSubmenu((prev) => {
      if (prev?.type === menuType && prev?.index === index) return null;
      return { type: menuType, index };
    });
  };

  const renderMenuItems = (items: NavItem[], menuType: "main" | "others") => (
    <ul className="flex flex-col gap-2">
      {items.map((nav, index) => (
        <li key={nav.name}>
          {nav.subItems ? (
            <div>
              <button
                onClick={() => handleSubmenuToggle(index, menuType)}
                className={`menu-item group ${
                  openSubmenu?.type === menuType && openSubmenu?.index === index
                    ? "menu-item-active"
                    : "menu-item-inactive"
                } cursor-pointer w-full flex items-center ${
                  !isExpanded && !isHovered
                    ? "lg:justify-center"
                    : "lg:justify-start"
                }`}
              >
                <span
                  className={`menu-item-icon-size ${
                    openSubmenu?.type === menuType &&
                    openSubmenu?.index === index
                      ? "menu-item-icon-active"
                      : "menu-item-icon-inactive"
                  }`}
                >
                  {nav.icon}
                </span>
                {(isExpanded || isHovered || isMobileOpen) && (
                  <>
                    <span className="menu-item-text">{nav.name}</span>
                    <ChevronDownIcon
                      className={`ml-auto w-4 h-4 transition-transform duration-200 ${
                        openSubmenu?.type === menuType &&
                        openSubmenu?.index === index
                          ? "rotate-180 text-brand-500"
                          : ""
                      }`}
                    />
                  </>
                )}
              </button>

              {(isExpanded || isHovered || isMobileOpen) && (
                <div
                  ref={(el) => {
                    subMenuRefs.current[`${menuType}-${index}`] = el;
                  }}
                  className="overflow-hidden transition-all duration-300"
                  style={{
                    height:
                      openSubmenu?.type === menuType &&
                      openSubmenu?.index === index
                        ? `${subMenuHeight[`${menuType}-${index}`]}px`
                        : "0px",
                  }}
                >
                  <ul className="mt-2 space-y-1 ml-9 border-l border-gray-100 dark:border-gray-800">
                    {nav.subItems.map((subItem) => (
                      <li key={subItem.name}>
                        <Link
                          to={subItem.path}
                          className={`menu-dropdown-item py-2 px-4 block text-sm ${
                            isActive(subItem.path)
                              ? "menu-dropdown-item-active font-bold"
                              : "menu-dropdown-item-inactive opacity-70"
                          }`}
                        >
                          {subItem.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            nav.path && (
              <Link
                to={nav.path}
                className={`menu-item group ${
                  isActive(nav.path) ? "menu-item-active" : "menu-item-inactive"
                } flex items-center ${
                  !isExpanded && !isHovered
                    ? "lg:justify-center"
                    : "lg:justify-start"
                }`}
              >
                <span
                  className={`menu-item-icon-size ${
                    isActive(nav.path)
                      ? "menu-item-icon-active"
                      : "menu-item-icon-inactive"
                  }`}
                >
                  {nav.icon}
                </span>
                {(isExpanded || isHovered || isMobileOpen) && (
                  <span className="menu-item-text">{nav.name}</span>
                )}
              </Link>
            )
          )}
        </li>
      ))}
    </ul>
  );

  return (
    <aside
      className={`fixed mt-16 flex flex-col lg:mt-0 top-0 px-5 left-0 bg-white dark:bg-gray-900 text-gray-900 h-screen transition-all duration-300 ease-in-out z-50 border-r border-gray-200 dark:border-gray-800 
        ${isExpanded || isMobileOpen || isHovered ? "w-[280px]" : "w-[90px]"}
        ${
          isMobileOpen ? "translate-x-0" : "-translate-x-full"
        } lg:translate-x-0`}
      onMouseEnter={() => !isExpanded && setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div
        className={`py-8 flex items-center ${
          !isExpanded && !isHovered ? "lg:justify-center" : "justify-start"
        }`}
      >
        <div className="h-10 w-10 bg-brand-500 rounded-xl flex items-center justify-center text-white font-bold">
          GP
        </div>
        {(isExpanded || isHovered || isMobileOpen) && (
          <span className="ml-3 font-bold text-xl tracking-tight">GoPitch</span>
        )}
      </div>

      <div className="flex flex-col overflow-y-auto duration-300 ease-linear no-scrollbar flex-grow">
        <nav className="mb-6">
          <div className="flex flex-col gap-6">
            <div>
              <h2
                className={`mb-4 text-[10px] font-semibold uppercase tracking-wider text-gray-400 flex ${
                  !isExpanded && !isHovered
                    ? "lg:justify-center"
                    : "justify-start"
                }`}
              >
                {isExpanded || isHovered || isMobileOpen ? (
                  "Quản lý chính"
                ) : (
                  <HorizontaLDots className="w-5 h-5" />
                )}
              </h2>
              {renderMenuItems(visibleItems, "main")}
            </div>

            {visibleOthers.length > 0 && (
              <div>
                <h2
                  className={`mb-4 text-[10px] font-semibold uppercase tracking-wider text-gray-400 flex ${
                    !isExpanded && !isHovered
                      ? "lg:justify-center"
                      : "justify-start"
                  }`}
                >
                  {isExpanded || isHovered || isMobileOpen ? (
                    "Hệ thống & Phân quyền"
                  ) : (
                    <HorizontaLDots className="w-5 h-5" />
                  )}
                </h2>
                {renderMenuItems(visibleOthers, "others")}
              </div>
            )}
          </div>
        </nav>
      </div>

      {(isExpanded || isHovered || isMobileOpen) && (
        <div className="pb-8">
          <SidebarWidget />
        </div>
      )}
    </aside>
  );
};

export default AppSidebar;
