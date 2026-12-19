import { useEffect, useRef, useState } from "react";
import { Outlet, useLocation, useMatch, useNavigate } from "react-router-dom";
import DesktopHeader from "@/components/DesktopHeader";
import { DesktopSkeleton } from "@/components/DesktopSkeleton";
import { useToday } from "@/components/DashboardCalendar";
import { useAuth } from "@/hooks/useAuth";

export default function DashboardLayout() {
  const { isLoggedIn, loading } = useAuth();
  const home = useMatch("/dashboard");
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const today = useToday();
  const mainRef = useRef<HTMLElement>(null);
  const [avatar, setAvatar] = useState<string | null>(() => {
    try {
      const cache = JSON.parse(localStorage.getItem("deskly::cache::dashboard") || "null");
      return cache?.profileImageUrl || cache?.profile?.student?.photoUrl || null;
    } catch { return null; }
  });

  useEffect(() => {
    if (!loading && !isLoggedIn) navigate("/", { replace: true });
  }, [isLoggedIn, loading, navigate]);

  useEffect(() => {
    mainRef.current?.scrollTo(0, 0);
  }, [pathname]);

  if (loading || !isLoggedIn) {
    return <main className="desk-home"><DesktopSkeleton className="desk-sheet" label="Opening dashboard" /></main>;
  }

  return (
    <main ref={mainRef} className="h-full overflow-auto">
      <div className="desk-home">
        <DesktopHeader home={!!home} today={today} avatar={avatar} />
        {home ? <Outlet context={{ setAvatar, today }} /> :
          <div className="desk-view"><Outlet /></div>}
      </div>
    </main>
  );
}
