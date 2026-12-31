import { FiEye, FiEyeOff, FiLock } from "react-icons/fi";
import { shops } from "../../shared/shops";
import ThemeToggle from "../../shared/theme/ThemeToggle";
import { useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import {
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
} from "firebase/auth";
import { auth } from "../../firebase";
import { useAuth } from "./auth";
import LoadingSpinner from "../../shared/ui/LoadingSpinner";
export default function Login() {
  const { user, loading, isAdmin } = useAuth();
  const location = useLocation();
  const [email, setEmail] = useState(""),
    [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function signIn(google = false) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      if (google) await signInWithPopup(auth, new GoogleAuthProvider());
      else await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      setError(
        err.code === "auth/popup-closed-by-user"
          ? "Sign-in was cancelled. Please try again."
          : err.code === "auth/too-many-requests"
            ? "Too many attempts. Please wait before trying again."
            : "Unable to sign in. Check your details and connection, then try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  if (loading) return <LoadingSpinner fullScreen />;
  if (user) {
    const from = location.state?.from?.pathname;
    return (
      <Navigate
        to={
          from?.startsWith("/") && !from.startsWith("//") && from !== "/login"
            ? from
            : isAdmin
              ? "/dashboard"
              : "/stores"
        }
        replace
      />
    );
  }
  return (
    <main className="premium-login grid min-h-dvh lg:grid-cols-2">
      <section className="login-brand studio-login-brand">
        <div className="studio-brand">
          <span className="brand-mark">A.</span>
          <div>
            <strong>AMB Sales</strong>
            <small>Operations workspace</small>
          </div>
        </div>
        <div className="studio-login-copy">
          <h1>
            Every store.
            <br />
            One clear view.
          </h1>
          <p>
            Daily sales, expenses and stock. A single workspace for the business
            behind every counter.
          </p>
        </div>
        <div className="studio-login-stores">
          {shops.map((shop, index) => (
            <div className={"store-" + index} key={shop.name}>
              <span className="studio-store-mark">{shop.initials}</span>
              <strong>{shop.name}</strong>
            </div>
          ))}
        </div>
      </section>
      <section className="login-form studio-login-form">
        <div className="studio-login-theme">
          <ThemeToggle />
        </div>
        <div className="studio-login-card">
          <h2 aria-label="Sign in to your workspace">Sign in</h2>
          <p>Welcome back. Sign in to your workspace.</p>
          <form
            className="studio-login-fields"
            onSubmit={(event) => {
              event.preventDefault();
              void signIn();
            }}
          >
            <div>
              <label className="field-label" htmlFor="email">
                Email address
              </label>
              <input
                className="field"
                id="email"
                type="email"
                autoComplete="username"
                placeholder="you@company.com"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="password">
                Password
              </label>
              <div className="login-password">
                <input
                  className="field"
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Enter password"
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
                <button
                  type="button"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  onClick={() => setShowPassword((value) => !value)}
                >
                  {showPassword ? (
                    <FiEyeOff aria-hidden="true" />
                  ) : (
                    <FiEye aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>
            {error && (
              <p
                role="alert"
                className="rounded-xl bg-red-50 p-3 text-sm text-red-700"
              >
                {error}
              </p>
            )}
            <button disabled={busy} className="btn-primary w-full">
              {busy ? "Signing in…" : "Sign in"}
            </button>
            <div className="flex items-center gap-4 text-xs text-slate-400">
              <span className="h-px flex-1 bg-slate-200" />
              OR
              <span className="h-px flex-1 bg-slate-200" />
            </div>
            <button
              type="button"
              disabled={busy}
              className="btn-secondary w-full"
              onClick={() => signIn(true)}
            >
              Continue with Google
            </button>
          </form>
          <p className="mt-8 text-center text-xs text-slate-400">
            <FiLock aria-hidden="true" /> Authorized team members only.
          </p>
        </div>
      </section>
    </main>
  );
}
