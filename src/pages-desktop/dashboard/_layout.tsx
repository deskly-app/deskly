import { useEffect, useRef, useState } from "react";
import { Outlet, useLocation, useMatch, useNavigate } from "react-router-dom";
import DesktopHeader from "@/components/DesktopHeader";
import { Skeleton } from "@/components/ui/skeleton";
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
    } catch {
      return null;
    }
  });

  useEffect(() => {
    if (!loading && !isLoggedIn) navigate("/", { replace: true });
  }, [isLoggedIn, loading, navigate]);

  useEffect(() => {
    mainRef.current?.scrollTo(0, 0);
  }, [pathname]);

  if (loading || !isLoggedIn) {
    return (
      <main
        className="desk-canvas min-h-full p-3 sm:p-5 lg:p-8 flex flex-col gap-5"
        role="status"
        aria-label="Opening dashboard"
        aria-busy="true"
      >
        <div className="grid grid-cols-[1fr_auto] md:grid-cols-[1fr_auto_1fr] items-center gap-3">
          <div className="space-y-1.5">
            <Skeleton className="h-8 w-44 rounded-xl" />
            <Skeleton className="h-3.5 w-36 rounded" />
          </div>
          <div className="hidden md:flex items-center gap-1.5 p-1.5 rounded-full liquid-glass">
            {Array.from({ length: 7 }, (_, i) => (
              <Skeleton key={i} className="w-10 h-10 rounded-full" />
            ))}
          </div>
          <div className="flex items-center justify-self-end gap-2.5">
            <Skeleton className="w-10 h-10 rounded-full" />
            <Skeleton className="w-10 h-10 rounded-full" />
          </div>
        </div>
        <div className="flex-1 grid gap-4 grid-cols-1 md:grid-cols-2 lg:grid-cols-4">
          <div className="lg:row-span-2 rounded-2xl liquid-glass p-4 grid grid-cols-2 lg:grid-cols-1 gap-3">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-28 rounded-2xl" />
            ))}
          </div>
          <div className="lg:col-span-2 rounded-2xl liquid-glass p-6 space-y-4">
            <Skeleton className="h-5 w-32 rounded" />
            <Skeleton className="h-44 w-full rounded-xl" />
          </div>
          <div className="md:row-span-2 lg:col-start-4 lg:row-start-1 lg:row-span-2 rounded-2xl liquid-glass p-6 space-y-4">
            <Skeleton className="h-5 w-36 rounded" />
            <Skeleton className="h-44 w-full rounded-xl" />
            <Skeleton className="h-28 w-full rounded-xl" />
          </div>
          <div className="rounded-2xl liquid-glass p-6 space-y-2.5">
            <Skeleton className="h-5 w-28 rounded" />
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-10 w-full rounded-full" />
            ))}
          </div>
          <div className="rounded-2xl liquid-glass p-6 space-y-3">
            <Skeleton className="h-5 w-32 rounded" />
            <Skeleton className="h-20 w-full rounded-xl" />
            <Skeleton className="h-20 w-full rounded-xl" />
          </div>
        </div>
      </main>
    );
  }

  return (
    <main ref={mainRef} className="h-full overflow-auto">
      <div className="desk-canvas min-h-full grid grid-cols-[minmax(0,1fr)_auto] md:grid-cols-[auto_1fr_auto] lg:grid-cols-[1fr_auto_1fr] grid-rows-[auto_1fr] items-center gap-x-2.5 gap-y-4 sm:gap-y-5 lg:gap-y-6 p-3 sm:p-5 lg:p-8 text-[13px] font-medium leading-relaxed">
        <DesktopHeader home={!!home} today={today} avatar={avatar} />
        <div className="col-span-full self-stretch min-w-0 flex flex-col">
          {home ? (
            <Outlet context={{ setAvatar, today }} />
          ) : (
            <div className="min-w-0 flex-1 text-sm leading-relaxed">
              <Outlet />
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
