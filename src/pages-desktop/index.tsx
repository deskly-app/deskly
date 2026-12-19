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
    <main className="desk-login">
      <div className="login-layout">
        <div className="login-brand"><img src="/logo.webp" alt="" />Deskly</div>

        <section className="login-access">
          {!initialized || authState?.loggedIn ? (
            <DesktopSkeleton label="Opening Deskly" rows={5} />
          ) : (
            <>
              <h1>Welcome back<span>.</span></h1>
              <p>Sign in with your VTOP credentials.</p>
              <form onSubmit={onSubmit} aria-busy={loading}>
                <label htmlFor="reg-no">Registration number</label>
                <div className="login-field">
                  <User aria-hidden="true" />
                  <input
                    id="reg-no" name="username" autoComplete="username"
                    autoCapitalize="characters" spellCheck={false}
                    value={regNo} onChange={event => setRegNo(event.target.value)}
                    disabled={loading || isOffline} required
                    placeholder="Enter your registration number"
                  />
                </div>
                <label htmlFor="password">Password</label>
                <div className="login-field">
                  <LockKeyhole aria-hidden="true" />
                  <input
                    id="password" name="password" autoComplete="current-password"
                    type={showPassword ? "text" : "password"}
                    value={password} onChange={event => setPassword(event.target.value)}
                    disabled={loading || isOffline} required
                    placeholder="Enter your password"
                  />
                  <button
                    type="button" aria-label={showPassword ? "Hide password" : "Show password"}
                    onClick={() => setShowPassword(value => !value)}
                    disabled={loading || isOffline}
                  >
                    {showPassword ? <EyeOff /> : <Eye />}
                  </button>
                </div>
                {message && <p className="login-error" role="alert">{message}</p>}
                <button type="submit" disabled={loading || isOffline}>
                  {loading ? <>Signing in… <Loader2 className="animate-spin" /></> : <>Sign in <ArrowRight /></>}
                </button>
              </form>
            </>
          )}
        </section>

        <aside className="login-art">
          <img src="/study-desk.webp" alt="" />
          <div>
            <h2>Your semester, in one place.</h2>
            <p>Track attendance, check grades and see what’s next on your timetable.</p>
          </div>
        </aside>

        <footer>
          <button onClick={() => openUrl("https://github.com/Vishal-770/deskly-tauri/issues")
            .catch(err => console.error("Failed to open support link", err))}>
            <HelpCircle /> Support
          </button>
          <Link to="/legal">Legal &amp; privacy</Link>
          {version && <span>v{version}</span>}
        </footer>
      </div>
    </main>
  );
}
