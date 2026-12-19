import { DesktopSkeleton } from "@/components/DesktopSkeleton";
import { FormEvent, useEffect, useState } from "react";
import { useNavigate, Link } from "@/router";
import { useAuth } from "@/hooks/useAuth";
import { User, ArrowRight, HelpCircle, Eye, EyeOff, LockKeyhole, Loader2 } from "lucide-react";
import { getVersion } from "@tauri-apps/api/app";
import { openUrl } from "@tauri-apps/plugin-opener";

export default function Home() {
  const navigate = useNavigate();
  const { authState, loading, error, login, initialized } = useAuth();
  const [regNo, setRegNo] = useState("");
  const [password, setPassword] = useState("");
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [version, setVersion] = useState("");
  const [isOffline, setIsOffline] = useState(!navigator.onLine);

  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  useEffect(() => {
    if (authState?.loggedIn) {
      navigate("/dashboard");
    }
  }, [authState, navigate]);

  useEffect(() => {
    async function loadVersion() {
      try {
        const ver = await getVersion();
        setVersion(ver);
      } catch (err) {
        console.warn("Failed to get app version:", err);
      }
    }
    loadVersion();
  }, []);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (loading) return;
    setSubmitError(null);

    if (!navigator.onLine) {
      setIsOffline(true);
      return;
    }

    try {
      await login(regNo, password);
      navigate("/dashboard");
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      const lowerErr = errMsg.toLowerCase();
      const isNetworkError =
        lowerErr.includes("request failed") ||
        lowerErr.includes("failed to fetch") ||
        lowerErr.includes("timeout") ||
        lowerErr.includes("connect error") ||
        lowerErr.includes("connection") ||
        lowerErr.includes("dns") ||
        lowerErr.includes("network");

      if (isNetworkError) {
        setSubmitError("Network error. Please check your internet connection and try again.");
      } else {
        setSubmitError(errMsg);
      }
    }
  };

  const message = isOffline
    ? "You’re offline. Connect to the internet to sign in."
    : submitError || error;

  return (
    <main className="h-full overflow-auto bg-card text-card-foreground font-sans">
      <div className="grid grid-cols-1 md:grid-cols-[1fr_1.04fr] grid-rows-[auto_auto_1fr_auto] md:grid-rows-[auto_1fr_auto] min-h-full p-4 sm:p-6 lg:p-9 gap-y-6 md:gap-y-10 gap-x-6 lg:gap-x-9">
        <div className="w-full max-w-[27rem] justify-self-center md:col-start-1 flex items-center gap-2 font-bold text-xl sm:text-2xl tracking-[-0.06em] pt-1">
          <img src="/logo.webp" alt="" className="w-8 sm:w-9" />
          Deskly
        </div>

        <section className="w-full max-w-[27rem] justify-self-center self-center md:col-start-1">
          {!initialized || authState?.loggedIn ? (
            <DesktopSkeleton label="Opening Deskly" rows={5} />
          ) : (
            <>
              <h1 className="font-bold text-3xl sm:text-4xl lg:text-5xl leading-[1.1] tracking-[-0.06em]">
                Welcome back<span className="text-primary">.</span>
              </h1>
              <p className="text-muted-foreground mt-2.5 text-sm sm:text-base">
                Sign in with your VTOP credentials.
              </p>
              <form onSubmit={onSubmit} aria-busy={loading} className="grid grid-cols-1 mt-6 sm:mt-10">
                <label htmlFor="reg-no" className="text-sm font-semibold mb-2">
                  Registration number
                </label>
                <div className="flex items-center gap-3 pl-4 pr-2 text-muted-foreground border border-field-edge rounded-2xl focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/20 transition-colors">
                  <User className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <input
                    id="reg-no"
                    name="username"
                    autoComplete="username"
                    autoCapitalize="characters"
                    spellCheck={false}
                    value={regNo}
                    onChange={(event) => setRegNo(event.target.value)}
                    disabled={loading || isOffline}
                    required
                    placeholder="Enter your registration number"
                    className="min-w-0 flex-1 py-3.5 text-sm text-foreground bg-transparent outline-none placeholder:text-muted-foreground disabled:opacity-60"
                  />
                </div>
                <label htmlFor="password" className="text-sm font-semibold mb-2 mt-5">
                  Password
                </label>
                <div className="flex items-center gap-3 pl-4 pr-2 text-muted-foreground border border-field-edge rounded-2xl focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/20 transition-colors">
                  <LockKeyhole className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <input
                    id="password"
                    name="password"
                    autoComplete="current-password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    disabled={loading || isOffline}
                    required
                    placeholder="Enter your password"
                    className="min-w-0 flex-1 py-3.5 text-sm text-foreground bg-transparent outline-none placeholder:text-muted-foreground disabled:opacity-60"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    onClick={() => setShowPassword((value) => !value)}
                    disabled={loading || isOffline}
                    className="p-2 rounded-lg hover:text-primary transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {message && (
                  <p className="text-danger-text mt-3.5 text-xs sm:text-sm break-words" role="alert">
                    {message}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={loading || isOffline}
                  className="flex items-center justify-center gap-2.5 py-3.5 px-4 mt-7 text-sm sm:text-base font-semibold rounded-2xl bg-primary text-primary-foreground hover:bg-primary-hover transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {loading ? (
                    <>
                      Signing in… <Loader2 className="w-4 h-4 animate-spin" />
                    </>
                  ) : (
                    <>
                      Sign in <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>
            </>
          )}
        </section>

        <aside className="relative isolate overflow-hidden row-start-2 md:row-start-1 md:row-span-3 md:col-start-2 h-36 sm:h-44 md:h-auto rounded-2xl md:rounded-[1.7rem] text-foreground text-center">
          <img
            src="/study-desk.webp"
            alt=""
            className="absolute -z-10 inset-0 w-full h-full object-cover object-center md:object-[50%_24%]"
          />
          <div className="hidden md:block absolute inset-x-[6%] top-[10%]">
            <h2 className="font-bold tracking-[-0.045em] text-2xl lg:text-4xl leading-tight">
              Your semester, in one place.
            </h2>
            <p className="w-3/4 max-w-[39ch] mx-auto mt-3 text-sm lg:text-base leading-relaxed text-muted-foreground font-medium">
              Track attendance, check grades and see what’s next on your timetable.
            </p>
          </div>
        </aside>

        <footer className="w-full max-w-[27rem] justify-self-center md:col-start-1 flex items-center gap-5 pb-2 text-muted-foreground text-xs font-medium flex-wrap">
          <button
            type="button"
            onClick={() =>
              openUrl("https://github.com/Vishal-770/deskly-tauri/issues").catch((err) =>
                console.error("Failed to open support link", err)
              )
            }
            className="flex items-center gap-1.5 hover:text-primary transition-colors cursor-pointer"
          >
            <HelpCircle className="w-4 h-4" /> Support
          </button>
          <Link to="/legal" className="hover:text-primary transition-colors">
            Legal &amp; privacy
          </Link>
          {version && <span className="ml-auto">v{version}</span>}
        </footer>
      </div>
    </main>
  );
}
