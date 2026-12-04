import type { Session } from '@supabase/supabase-js';
import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import { create } from 'zustand';

import { supabase } from '@/lib/supabase';
import { syncNow } from '@/lib/sync';

import { useStore } from './index';

interface AuthState {
  ready: boolean;
  session: Session | null;
}

export const useAuth = create<AuthState>(() => ({ ready: !supabase, session: null }));

/**
 * Tie local data to the signed-in account. Data created as a guest is kept
 * and uploaded on first sign-in; data from a different account is never mixed in.
 */
function adoptSession(session: Session | null) {
  useAuth.setState({ ready: true, session });
  if (!session) return;
  const store = useStore.getState();
  if (store.ownerId && store.ownerId !== session.user.id) store.clearUserData();
  if (useStore.getState().ownerId !== session.user.id) store.setOwner(session.user.id);
  void syncNow();
}

export function initAuth(): () => void {
  if (!supabase) return () => {};
  const { data } = supabase.auth.onAuthStateChange((event, session) => {
    // Defer: Supabase holds an internal lock while this callback runs.
    setTimeout(() => {
      if (event === 'SIGNED_OUT') useAuth.setState({ ready: true, session: null });
      else if (event === 'TOKEN_REFRESHED') useAuth.setState({ session });
      else adoptSession(session);
    }, 0);
  });
  return () => data.subscription.unsubscribe();
}

type Result = { ok: true; needsCode?: boolean } | { ok: false; message: string };

const fail = (e: unknown): Result => ({
  ok: false,
  message: e instanceof Error ? e.message : 'Something went wrong. Please try again.',
});

const NOT_CONFIGURED: Result = {
  ok: false,
  message: 'Cloud accounts are not available in this build.',
};

export async function signInWithEmail(email: string, password: string): Promise<Result> {
  if (!supabase) return NOT_CONFIGURED;
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  if (error) {
    if (/not confirmed/i.test(error.message)) {
      await supabase.auth.resend({ type: 'signup', email: email.trim() });
      return { ok: true, needsCode: true };
    }
    return fail(error);
  }
  return { ok: true };
}

export async function signUpWithEmail(email: string, password: string): Promise<Result> {
  if (!supabase) return NOT_CONFIGURED;
  const { data, error } = await supabase.auth.signUp({ email: email.trim(), password });
  if (error) return fail(error);
  return { ok: true, needsCode: !data.session };
}

export async function verifyEmailCode(
  email: string,
  code: string,
  type: 'signup' | 'recovery'
): Promise<Result> {
  if (!supabase) return NOT_CONFIGURED;
  const { error } = await supabase.auth.verifyOtp({
    email: email.trim(),
    token: code.trim(),
    type: type === 'signup' ? 'email' : 'recovery',
  });
  return error ? fail(error) : { ok: true };
}

export async function requestPasswordReset(email: string): Promise<Result> {
  if (!supabase) return NOT_CONFIGURED;
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
  return error ? fail(error) : { ok: true, needsCode: true };
}

export async function updatePassword(password: string): Promise<Result> {
  if (!supabase) return NOT_CONFIGURED;
  const { error } = await supabase.auth.updateUser({ password });
  return error ? fail(error) : { ok: true };
}

export async function signInWithApple(): Promise<Result | { ok: false; cancelled: true }> {
  if (!supabase) return NOT_CONFIGURED;
  try {
    const rawNonce = Crypto.randomUUID();
    const hashedNonce = await Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      rawNonce
    );
    const credential = await AppleAuthentication.signInAsync({
      requestedScopes: [AppleAuthentication.AppleAuthenticationScope.EMAIL],
      nonce: hashedNonce,
    });
    if (!credential.identityToken) return { ok: false, message: 'Apple did not return a token.' };
    const { error } = await supabase.auth.signInWithIdToken({
      provider: 'apple',
      token: credential.identityToken,
      nonce: rawNonce,
    });
    return error ? fail(error) : { ok: true };
  } catch (e) {
    if ((e as { code?: string }).code === 'ERR_REQUEST_CANCELED') {
      return { ok: false, cancelled: true };
    }
    return fail(e);
  }
}

/** Number of local changes that have not reached the server yet. */
export function unsyncedCount(): number {
  return useStore.getState().dirtyRecords().length;
}

/**
 * Signs out and removes the account's data from this device (it stays in the
 * cloud). Call syncNow() first and check unsyncedCount() to avoid data loss.
 */
export async function signOut(): Promise<void> {
  if (supabase) await supabase.auth.signOut({ scope: 'local' });
  useStore.getState().clearUserData();
  useAuth.setState({ session: null });
}

/** Permanently deletes the account and everything stored for it, everywhere. */
export async function deleteAccount(): Promise<Result> {
  if (!supabase) return NOT_CONFIGURED;
  const { error } = await supabase.rpc('delete_account');
  if (error) return fail(error);
  await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
  useStore.getState().clearUserData();
  useAuth.setState({ session: null });
  return { ok: true };
}
