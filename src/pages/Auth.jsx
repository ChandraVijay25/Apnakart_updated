import React, { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../state/AuthContext.jsx";

export default function Auth({ sellerMode = false }) {
  const [role, setRole] = useState(sellerMode ? "seller" : "customer");
  const [mode, setMode] = useState("login");           // login | signup
  const [loginMethod, setLoginMethod] = useState("password"); // password | otp
  const [stage, setStage] = useState("form");          // form | otp | done
  const [otpFlow, setOtpFlow] = useState("signup");    // signup | login
  const [form, setForm] = useState({});
  const [otp, setOtp] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [resendIn, setResendIn] = useState(0);
  const { signIn, signUp, verifySignupOtp, resendSignupOtp, sendLoginOtp, verifyLoginOtp, configured } = useAuth();
  const nav = useNavigate();
  const location = useLocation();
  const from = location.state?.from; // where to return after login (e.g. /payment)
  const set = (key, value) => setForm(old => ({ ...old, [key]: value }));
  const home = r => (r === "admin" ? "/admin" : r === "seller" ? "/seller" : "/account");
  const goAfterLogin = r => nav(r === "customer" && from ? from : home(r), { replace: true });

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = setTimeout(() => setResendIn(v => v - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  async function submit(e) {
    e.preventDefault(); setMsg(""); setBusy(true);
    try {
      if (mode === "login" && loginMethod === "otp") {
        await sendLoginOtp(form.email);
        setOtpFlow("login"); setStage("otp"); setOtp(""); setResendIn(60);
        setMsg(`A 6-digit login code has been sent to ${form.email}. Please check your Gmail inbox and spam folder.`);
      } else if (mode === "login") {
        await signIn(form.email, form.password, role);
        goAfterLogin(role);
      } else {
        if (form.password !== form.confirmPassword) throw new Error("Passwords do not match.");
        if (form.password.length < 8) throw new Error("Password must contain at least 8 characters.");
        await signUp({ ...form, role });
        setOtpFlow("signup"); setStage("otp"); setOtp(""); setResendIn(60);
        setMsg(`A 6-digit verification code has been sent to ${form.email}. Please check your inbox and spam folder.`);
      }
    } catch (err) {
      if (err.notConfirmed) {
        // Account exists but email was never verified: send a fresh code and continue verification.
        try {
          await resendSignupOtp(form.email);
          setOtpFlow("signup"); setStage("otp"); setOtp(""); setResendIn(60);
          setMsg(`Your email is not verified yet. We sent a new 6-digit code to ${form.email}.`);
        } catch (e2) { setMsg(e2.message || "Could not send verification code."); }
      } else setMsg(err.message || "Something went wrong.");
    } finally { setBusy(false); }
  }

  async function verify(e) {
    e.preventDefault(); setMsg("");
    if (!/^\d{6}$/.test(otp)) { setMsg("Please enter the complete 6-digit OTP."); return; }
    setBusy(true);
    try {
      if (otpFlow === "login") {
        await verifyLoginOtp(form.email, otp, role);
        goAfterLogin(role);
      } else {
        await verifySignupOtp(form.email, otp);
        if (role === "seller") {
          setMsg("Your email is verified. Your seller account is awaiting admin approval.");
          setStage("done");
        } else {
          nav(from || "/account", { replace: true });
        }
      }
    } catch (err) { setMsg(err.message || "OTP verification failed."); }
    finally { setBusy(false); }
  }

  async function resend() {
    if (resendIn > 0 || busy) return;
    setBusy(true); setMsg("");
    try {
      if (otpFlow === "login") await sendLoginOtp(form.email); else await resendSignupOtp(form.email);
      setResendIn(60); setMsg("A new code has been sent. The previous code may no longer work.");
    } catch (err) { setMsg(err.message || "Could not resend OTP."); }
    finally { setBusy(false); }
  }

  const switchMode = () => { setMode(mode === "login" ? "signup" : "login"); setStage("form"); setMsg(""); setOtp(""); };
  const otpLogin = mode === "login" && loginMethod === "otp";

  return <section className="auth-wrap"><div className="auth-card">
    <div className="auth-heading"><h1>{stage === "otp" ? "Verify your email" : stage === "done" ? "Application submitted" : mode === "login" ? (role === "admin" ? "Admin Login" : role === "seller" ? "Seller Login" : "Welcome to ApnaKart") : `Create ${role === "seller" ? "seller" : "customer"} account`}</h1>
      <p>{stage === "otp" ? "Enter the 6-digit code sent to your Gmail / email address." : stage === "done" ? "You will be able to sell after admin approval." : mode === "login" ? (from ? "Please login to place your order." : "Sign in to continue to your ApnaKart account.") : "Verify your email with a real-time OTP to finish registration."}</p></div>

    {stage === "form" && mode === "login" && !sellerMode && <div className="role-tabs role-tabs-two">
      <button type="button" className={role === "customer" ? "active" : ""} onClick={() => { setRole("customer"); setMsg(""); }}>Customer</button>
      <button type="button" className={role === "admin" ? "active" : ""} onClick={() => { setRole("admin"); setMsg(""); }}>Admin</button>
    </div>}
    {stage === "form" && mode === "login" && <div className="role-tabs role-tabs-two">
      <button type="button" className={loginMethod === "password" ? "active" : ""} onClick={() => { setLoginMethod("password"); setMsg(""); }}>Password</button>
      <button type="button" className={loginMethod === "otp" ? "active" : ""} onClick={() => { setLoginMethod("otp"); setMsg(""); }}>Email OTP</button>
    </div>}
    {stage === "form" && !configured && <div className="auth-note">Supabase is not connected yet. The button will show the setup error, but OTP cannot be sent until you add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env and restart the app.</div>}

    {stage === "form" && <form onSubmit={submit} className="auth-form">
      {mode === "signup" && <>
        <label>Full Name<input className="input" required autoComplete="name" value={form.fullName || ""} onChange={e => set("fullName", e.target.value)} /></label>
        {role === "seller" && <>
          <label>Business / Shop Name<input className="input" required value={form.businessName || ""} onChange={e => set("businessName", e.target.value)} /></label>
          <label>Business Address<textarea className="input" required value={form.businessAddress || ""} onChange={e => set("businessAddress", e.target.value)} /></label>
        </>}
        <label>Mobile Number<input className="input" type="tel" required autoComplete="tel" value={form.phone || ""} onChange={e => set("phone", e.target.value)} /></label>
      </>}
      <label>Email Address<input className="input" type="email" required autoComplete="email" placeholder="yourname@gmail.com" value={form.email || ""} onChange={e => set("email", e.target.value)} /></label>
      {!otpLogin && <label>Password<input className="input" type="password" required minLength="8" autoComplete={mode === "login" ? "current-password" : "new-password"} value={form.password || ""} onChange={e => set("password", e.target.value)} /></label>}
      {mode === "signup" && <label>Confirm Password<input className="input" type="password" required minLength="8" autoComplete="new-password" value={form.confirmPassword || ""} onChange={e => set("confirmPassword", e.target.value)} /></label>}
      <button className="btn primary auth-submit" disabled={busy}>{busy ? "Please wait…" : otpLogin ? "Send Login OTP" : mode === "login" ? "Login" : "Send Email OTP"}</button>
    </form>}

    {stage === "otp" && <form onSubmit={verify} className="auth-form otp-form">
      <div className="otp-email">Code sent to <strong>{form.email}</strong></div>
      <label>6-digit OTP<input className="input otp-input" inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="[0-9]{6}" required autoFocus value={otp} onChange={e => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="••••••" /></label>
      <p className="otp-expiry-note">Use the latest code from your email. OTP validity is controlled by your Supabase email OTP settings.</p>
      <button className="btn primary auth-submit" disabled={busy || otp.length !== 6}>{busy ? "Verifying…" : otpFlow === "login" ? "Verify & Login" : "Verify Email"}</button>
      <button type="button" className="otp-resend" disabled={busy || resendIn > 0} onClick={resend}>{resendIn > 0 ? `Resend OTP in ${resendIn}s` : "Resend OTP"}</button>
    </form>}

    {stage === "done" && <div className="auth-note seller-pending-note">✓ Email verified. Your seller profile is pending admin approval. You can log in after approval.</div>}
    {msg && <div className="auth-message" role="status">{msg}</div>}
    {stage === "form" && role !== "admin" && <p className="auth-switch">{mode === "login" ? "New to ApnaKart?" : "Already have an account?"} <button type="button" onClick={switchMode}>{mode === "login" ? "Create an account" : "Login"}</button></p>}
    {stage === "form" && role === "admin" && <p className="auth-switch">Admin accounts are provisioned by the platform owner. Public admin registration is disabled.</p>}
    {stage === "otp" && <p className="auth-switch"><button type="button" onClick={() => { setStage("form"); setMsg(""); setOtp(""); }}>← Back</button></p>}
    {stage === "done" && <p className="auth-switch"><button type="button" onClick={() => nav("/")}>Back to shopping</button></p>}
    <Link className="auth-back" to="/">← Back to shopping</Link>
  </div></section>;
}
