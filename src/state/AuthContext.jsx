import React, { createContext, useContext, useEffect, useState } from "react";
import { supabase, isSupabaseConfigured } from "../lib/supabase.js";

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  async function loadProfile(user) {
    if (!user || !supabase) { setProfile(null); return null; }
    const { data, error } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
    if (error) throw error;
    setProfile(data || null);
    return data || null;
  }

  useEffect(() => {
    if (!supabase) { setLoading(false); return; }
    let alive = true;
    supabase.auth.getSession().then(async ({ data, error }) => {
      if (error) console.error("Session restore failed:", error);
      if (!alive) return;
      setSession(data.session);
      try { await loadProfile(data.session?.user); } catch (e) { console.error(e); }
      if (alive) setLoading(false);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      // Avoid Supabase calls inside the auth callback; it can deadlock token refresh.
      setTimeout(() => { if (next?.user) loadProfile(next.user).catch(console.error); else setProfile(null); }, 0);
      setLoading(false);
    });
    return () => { alive = false; subscription.unsubscribe(); };
  }, []);

  async function signUp(fields) {
    if (!supabase) throw new Error("Supabase is not configured. Copy .env.example to .env and add your project URL and anon key.");
    const { data, error } = await supabase.auth.signUp({
      email: fields.email.trim().toLowerCase(),
      password: fields.password,
      options: { data: {
        full_name: fields.fullName,
        role: fields.role,
        business_name: fields.businessName || "",
        business_address: fields.businessAddress || "",
        phone: fields.phone || ""
      } }
    });
    if (error) throw error;
    if (!data.user) throw new Error("We could not start registration. Please try again.");
    if (Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      throw new Error("An account with this email may already exist. Try logging in or use another email address.");
    }
    if (data.session) {
      // Email confirmation must be enabled in Supabase. A session here means the project
      // may have confirmation disabled, so do not pretend an OTP was verified.
      await supabase.auth.signOut();
      throw new Error("Email OTP confirmation is not enabled. Enable Confirm email in Supabase Authentication settings and try again.");
    }
    return data;
  }

  async function verifySignupOtp(email, token) {
    if (!supabase) throw new Error("Supabase is not configured.");
    const { data, error } = await supabase.auth.verifyOtp({ email: email.trim().toLowerCase(), token: token.trim(), type: "signup" });
    if (error) throw error;
    setSession(data.session);
    await loadProfile(data.user);
    return data;
  }

  async function resendSignupOtp(email) {
    if (!supabase) throw new Error("Supabase is not configured.");
    const { error } = await supabase.auth.resend({ type: "signup", email: email.trim().toLowerCase() });
    if (error) throw error;
  }

  // Shared checks after any successful authentication (password or email OTP).
  async function validateAccount(user, role) {
    const { data: pr, error: profileError } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
    if (profileError) { await supabase.auth.signOut(); throw profileError; }
    if (!pr || pr.role !== role) { await supabase.auth.signOut(); throw new Error("This account does not have the selected role."); }
    if (pr.account_status !== "active") { await supabase.auth.signOut(); throw new Error("Your account is not active. Please contact ApnaKart support."); }
    if (role === "seller") {
      const { data: seller, error: sellerError } = await supabase.from("sellers").select("approval_status").eq("id", user.id).maybeSingle();
      if (sellerError) { await supabase.auth.signOut(); throw sellerError; }
      if (seller?.approval_status !== "approved") {
        await supabase.auth.signOut();
        throw new Error(seller?.approval_status === "rejected" ? "Your seller application was rejected. Please contact support." : "Your seller account is pending admin approval.");
      }
    }
    setProfile(pr);
    return pr;
  }

  async function signIn(email, password, role) {
    if (!supabase) throw new Error("Supabase is not configured. Add credentials in .env.");
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    if (error) {
      if (/not confirmed/i.test(error.message || "")) {
        const e = new Error("Your email is not verified yet. We are sending a new verification code."); e.notConfirmed = true; throw e;
      }
      throw error;
    }
    await validateAccount(data.user, role);
    return data;
  }

  // Passwordless login: Supabase emails a 6-digit code (needs {{ .Token }} in the Magic Link email template).
  async function sendLoginOtp(email) {
    if (!supabase) throw new Error("Supabase is not configured.");
    const { error } = await supabase.auth.signInWithOtp({ email: email.trim().toLowerCase(), options: { shouldCreateUser: false } });
    if (error) throw error;
  }

  async function verifyLoginOtp(email, token, role) {
    if (!supabase) throw new Error("Supabase is not configured.");
    const { data, error } = await supabase.auth.verifyOtp({ email: email.trim().toLowerCase(), token: token.trim(), type: "email" });
    if (error) throw error;
    await validateAccount(data.user, role);
    setSession(data.session);
    return data;
  }

  async function signOut() {
    if (supabase) await supabase.auth.signOut();
    setSession(null); setProfile(null);
  }

  return <AuthContext.Provider value={{ session, user: session?.user, profile, loading,
    configured: isSupabaseConfigured, signUp, verifySignupOtp, resendSignupOtp, signIn, sendLoginOtp, verifyLoginOtp, signOut,
    refreshProfile: () => loadProfile(session?.user) }}>{children}</AuthContext.Provider>;
}
