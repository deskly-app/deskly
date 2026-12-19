import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  Award,
  BookOpen,
  Briefcase,
  Calendar,
  CalendarClock,
  ClipboardList,
  GraduationCap,
  LayoutDashboard,
  Library,
  Menu,
  Phone,
  Receipt,
  Search,
  Settings,
  Terminal,
  TrendingUp,
  User,
  UserCheck,
  X,
} from "lucide-react";
import Fuse from "fuse.js";

const primary = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Timetable", href: "/dashboard/timetable", icon: CalendarClock },
  { label: "Attendance", href: "/dashboard/attendance", icon: UserCheck },
  { label: "Courses", href: "/dashboard/courses", icon: BookOpen },
  { label: "Marks", href: "/dashboard/marks", icon: TrendingUp },
  { label: "Grades", href: "/dashboard/grades", icon: GraduationCap },
];

const pages = [
  ...primary,
  { label: "Exams", href: "/dashboard/exams", icon: ClipboardList },
  { label: "Curriculum", href: "/dashboard/curriculum", icon: Library },
  { label: "Academic Calendar", href: "/dashboard/academic-calendar", icon: Calendar },
  { label: "On Duty (OD)", href: "/dashboard/od", icon: Award },
  { label: "Payments", href: "/dashboard/payment-receipts", icon: Receipt },
  { label: "HOD & Dean", href: "/dashboard/hod-dean", icon: Briefcase },
  { label: "Contact", href: "/dashboard/contact", icon: Phone },
  { label: "Profile", href: "/dashboard/profile", icon: User },
  { label: "Settings", href: "/dashboard/settings", icon: Settings },
  { label: "Debug", href: "/debug", icon: Terminal },
];

const search = new Fuse(pages, { keys: ["label", "href"], threshold: 0.35 });

type HeaderProps = { home?: boolean; avatar?: string | null; today: Date };

export default function DesktopHeader({ home, avatar, today }: HeaderProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const [query, setQuery] = useState("");
  const [pill, setPill] = useState({ x: 0, y: 0, w: 0, h: 0, visible: false });
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const results = query.trim() ? search.search(query.trim()).map((hit) => hit.item) : pages;

  function openPages() {
    dialog.current?.showModal();
    input.current?.focus();
  }

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        openPages();
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);

  useEffect(() => {
    dialog.current?.close();
  }, [pathname]);

  useLayoutEffect(() => {
    const nav = navRef.current;
    if (!nav) return;

    const updatePill = () => {
      const active = nav.querySelector<HTMLElement>('[aria-current="page"]');
      if (!active) {
        setPill((prev) => (prev.visible ? { ...prev, visible: false } : prev));
        return;
      }
      setPill({
        x: active.offsetLeft,
        y: active.offsetTop,
        w: active.offsetWidth,
        h: active.offsetHeight,
        visible: true,
      });
    };

    updatePill();
    const ro = new ResizeObserver(updatePill);
    ro.observe(nav);
    return () => ro.disconnect();
  }, [pathname]);

  return (
    <header className="contents print:hidden">
      {/* Brand / Greeting */}
      <div className="min-w-0">
        {home ? (
          <h1 className="text-[clamp(1.25rem,2.5vw,2.25rem)] font-bold tracking-[-0.055em] leading-[1.1] text-foreground">
            Welcome <span className="text-primary">back</span>
          </h1>
        ) : (
          <Link
            className="text-[clamp(1.25rem,2.5vw,2.25rem)] font-bold tracking-[-0.055em] leading-[1.1] text-foreground"
            to="/dashboard"
            aria-label="Go to dashboard"
          >
            <span className="text-record-ink">Desk</span>ly
          </Link>
        )}
        <p className="text-[11px] text-muted-foreground mt-1">
          {today.toLocaleDateString("en-GB", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric",
          })}
        </p>
      </div>

      {/* Sticky Center Dock with Sliding Indicator */}
      <nav
        ref={navRef}
        aria-label="Dashboard navigation"
        className="sticky top-2 md:top-3 z-30 col-span-2 row-start-2 md:col-span-1 md:row-start-auto justify-self-center w-full md:w-auto flex items-center justify-between md:justify-center gap-1 p-1 rounded-full liquid-glass"
      >
        <span
          aria-hidden="true"
          className="absolute top-0 left-0 z-0 rounded-full bg-primary pointer-events-none transition-[transform,width,height,opacity] duration-250 ease-out"
          style={{
            width: pill.w,
            height: pill.h,
            transform: `translate3d(${pill.x}px, ${pill.y}px, 0)`,
            opacity: pill.visible ? 1 : 0,
          }}
        />
        {primary.map(({ href, label, icon: Icon }) => (
          <NavLink
            key={href}
            to={href}
            end={href === "/dashboard"}
            title={label}
            aria-label={label}
            className={({ isActive }) =>
              `relative z-10 w-10 h-10 sm:w-11 sm:h-11 rounded-full grid place-items-center transition-colors ${
                isActive
                  ? "bg-transparent text-primary-foreground"
                  : "bg-muted text-foreground hover:bg-hover-surface hover:text-card-foreground"
              }`
            }
          >
            <Icon className="w-[18px] h-[18px] stroke-[1.7]" />
          </NavLink>
        ))}
        <button
          type="button"
          onClick={openPages}
          aria-label="All pages"
          title="All pages"
          aria-haspopup="dialog"
          className="relative z-10 w-10 h-10 sm:w-11 sm:h-11 rounded-full grid place-items-center bg-muted text-foreground hover:bg-hover-surface hover:text-card-foreground transition-colors cursor-pointer"
        >
          <Menu className="w-[18px] h-[18px] stroke-[1.7]" />
        </button>
      </nav>

      {/* Right Actions */}
      <div className="flex items-center justify-self-end gap-2.5">
        <button
          type="button"
          title="Search all pages (Ctrl + K)"
          aria-label="Search all pages"
          aria-haspopup="dialog"
          onClick={openPages}
          className="w-10 h-10 sm:w-11 sm:h-11 rounded-full grid place-items-center liquid-glass text-foreground hover:bg-hover-surface hover:text-card-foreground transition-colors cursor-pointer"
        >
          <Search className="w-[18px] h-[18px]" />
        </button>
        <NavLink
          to="/dashboard/profile"
          aria-label="View profile"
          className={({ isActive }) =>
            `flex items-center rounded-full ${isActive ? "ring-2 ring-primary" : ""}`
          }
        >
          {avatar ? (
            <img
              src={avatar}
              alt=""
              className="w-10 h-10 sm:w-11 sm:h-11 rounded-full object-cover bg-card border-2 border-card shadow-xs"
            />
          ) : (
            <span className="w-10 h-10 sm:w-11 sm:h-11 rounded-full grid place-items-center bg-card text-foreground border-2 border-card shadow-xs">
              <User className="w-[18px] h-[18px]" />
            </span>
          )}
        </NavLink>
      </div>

      {/* Command Picker Dialog */}
      <dialog
        ref={dialog}
        aria-label="All pages"
        onClose={() => setQuery("")}
        onClick={(event) => {
          if (event.target === dialog.current) dialog.current.close();
        }}
        className="desk-dialog m-auto w-[min(92%,39rem)] max-h-[85dvh] rounded-2xl bg-popover text-popover-foreground border border-border/20 p-0 shadow-xl"
      >
        <div className="p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2.5 pb-3.5 border-b border-divider">
            <Search className="w-4 h-4 text-primary shrink-0" />
            <input
              ref={input}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search..."
              aria-label="Search pages"
              className="flex-1 min-w-0 text-sm sm:text-base bg-transparent text-foreground placeholder:text-muted-foreground outline-none"
              onKeyDown={(event) => {
                if (event.key === "Enter" && results.length && !event.nativeEvent.isComposing) {
                  dialog.current?.close();
                  navigate(results[0].href);
                }
              }}
            />
            <button
              type="button"
              aria-label="Close search"
              onClick={() => dialog.current?.close()}
              className="p-1.5 rounded-lg text-muted-foreground hover:bg-hover-surface hover:text-card-foreground transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <nav
            aria-label="All pages"
            className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-1.5 mt-4"
          >
            {results.map(({ label, href, icon: Icon }) => (
              <NavLink
                key={href}
                to={href}
                end={href === "/dashboard"}
                onClick={() => dialog.current?.close()}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 px-3.5 py-3 rounded-xl text-sm font-semibold transition-colors ${
                    isActive
                      ? "bg-primary text-primary-foreground"
                      : "text-popover-foreground hover:bg-hover-surface"
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? "text-primary-foreground" : "text-primary"
                      }`}
                    />
                    <span className="truncate">{label}</span>
                  </>
                )}
              </NavLink>
            ))}
            {!results.length && (
              <p className="col-span-full py-6 text-center text-sm text-muted-foreground">
                No pages found.
              </p>
            )}
          </nav>
        </div>
      </dialog>
    </header>
  );
}
