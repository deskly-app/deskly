import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  Award, BookOpen, Briefcase, Calendar, CalendarClock, ClipboardList, GraduationCap,
  LayoutDashboard, Library, Menu, Phone, Receipt, Search, Settings, Terminal,
  TrendingUp, User, UserCheck, X,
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
  const results = query.trim() ? search.search(query.trim()).map(hit => hit.item) : pages;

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

  useEffect(() => { dialog.current?.close(); }, [pathname]);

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
    <header className="desk-header">
      <div>
        {home ? <h1>Welcome <span>back</span></h1> :
          <Link className="desk-brand" to="/dashboard" aria-label="Go to dashboard"><span>Desk</span>ly</Link>}
        <p>{today.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</p>
      </div>
      <nav ref={navRef} className="desk-nav" aria-label="Dashboard navigation">
        <span
          className="desk-nav-indicator"
          aria-hidden="true"
          style={{
            width: pill.w,
            height: pill.h,
            transform: `translate3d(${pill.x}px, ${pill.y}px, 0)`,
            opacity: pill.visible ? 1 : 0,
          }}
        />
        {primary.map(({ href, label, icon: Icon }) => (
          <NavLink key={href} to={href} end={href === "/dashboard"} title={label} aria-label={label}>
            <Icon size="1.5em" />
          </NavLink>
        ))}
        <button onClick={openPages} aria-label="All pages" title="All pages" aria-haspopup="dialog">
          <Menu size="1.5em"/>
        </button>
      </nav>
      <div className="desk-actions">
        <button title="Search all pages (Ctrl + K)" aria-label="Search all pages" aria-haspopup="dialog" onClick={openPages}>
          <Search size="1.45em" />
        </button>
        <NavLink to="/dashboard/profile" className="desk-profile" aria-label="View profile">
          {avatar ? <img src={avatar} alt=""/> : <User size="1.6em"/>}
        </NavLink>
      </div>
      <dialog ref={dialog} className="desk-picker" aria-label="All pages" onClose={() => setQuery("")}
        onClick={event => { if (event.target === dialog.current) dialog.current.close(); }}>
        <div>
          <div className="desk-row">
            <Search size="1.4em"/>
            <input ref={input} value={query} onChange={event => setQuery(event.target.value)}
              placeholder="Search..." aria-label="Search pages"
              onKeyDown={event => {
                if (event.key === "Enter" && results.length && !event.nativeEvent.isComposing) {
                  dialog.current?.close();
                  navigate(results[0].href);
                }
              }} />
            <button aria-label="Close search" onClick={() => dialog.current?.close()}><X size="1.4em"/></button>
          </div>
          <nav aria-label="All pages">
            {results.map(({ label, href, icon: Icon }) => (
              <NavLink key={href} to={href} end={href === "/dashboard"} onClick={() => dialog.current?.close()}>
                <Icon size="1.4em" />{label}
              </NavLink>
            ))}
            {!results.length && <p>No pages found.</p>}
          </nav>
        </div>
      </dialog>
    </header>
  );
}
