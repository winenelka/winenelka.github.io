import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { supabase, isConfigured } from '../lib/supabase.js';
import { fetchMyPlan, fetchMyProfile } from '../lib/api.js';

const AuthContext = createContext(null);

/** 8+ chars with at least one letter and one digit. Supabase's default
 *  minimum of 6 is too weak for accounts that hold a phone directory. */
export function passwordIssue(password) {
  if (!password || password.length < 8) return 'tooShort';
  if (!/[A-Za-z؀-ۿ]/.test(password) || !/[0-9]/.test(password)) return 'tooSimple';
  return null;
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [plan, setPlan] = useState(null);
  const [loading, setLoading] = useState(isConfigured);

  const user = session?.user ?? null;

  const refresh = useCallback(async () => {
    if (!isConfigured) { setLoading(false); return; }
    const { data: { session: s } } = await supabase.auth.getSession();
    setSession(s ?? null);
    if (s?.user) {
      try {
        const [p, pl] = await Promise.all([
          fetchMyProfile(s.user.id),
          fetchMyPlan().catch(() => null),
        ]);
        setProfile(p);
        setPlan(pl);
      } catch { setProfile(null); setPlan(null); }
    } else {
      setProfile(null);
      setPlan(null);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!isConfigured) return undefined;
    refresh();
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s ?? null);
      if (!s?.user) { setProfile(null); setPlan(null); return; }
      // Deferred so the auth callback returns fast; the profile row is
      // created by a database trigger and may land a beat later.
      setTimeout(() => { refresh(); }, 0);
    });
    return () => subscription.unsubscribe();
  }, [refresh]);

  const signIn = useCallback(async (email, password) => {
    if (!isConfigured) throw new Error('SUPABASE_NOT_CONFIGURED');
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(), password,
    });
    if (error) throw error;
  }, []);

  const signUp = useCallback(async (email, password, { role = 'client', displayName = '', locale = 'ar' } = {}) => {
    if (!isConfigured) throw new Error('SUPABASE_NOT_CONFIGURED');
    const { data, error } = await supabase.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
      // The trigger only honours 'client' or 'provider'; 'admin' here is
      // ignored server-side.
      options: { data: { role, display_name: displayName.trim(), locale } },
    });
    if (error) throw error;
    return { needsEmailConfirmation: !data.session };
  }, []);

  const signOut = useCallback(async () => {
    if (!isConfigured) return;
    await supabase.auth.signOut();
    setProfile(null);
    setPlan(null);
  }, []);

  const resetPassword = useCallback(async (email) => {
    if (!isConfigured) throw new Error('SUPABASE_NOT_CONFIGURED');
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) throw error;
  }, []);

  const value = useMemo(() => ({
    session, user, profile, plan, loading,
    isProvider: profile?.role === 'provider',
    isAdmin: profile?.role === 'admin',
    signIn, signUp, signOut, resetPassword, refresh,
    setProfile,
  }), [session, user, profile, plan, loading, signIn, signUp, signOut, resetPassword, refresh]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
