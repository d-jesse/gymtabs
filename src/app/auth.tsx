import * as AppleAuthentication from 'expo-apple-authentication';
import { router, Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, Pressable, useColorScheme, View } from 'react-native';

import { Button, Field, HeaderButton, Page, Txt } from '@/components/kit';
import { APP_NAME } from '@/lib/config';
import { space, useTheme } from '@/lib/theme';
import {
  requestPasswordReset,
  signInWithApple,
  signInWithEmail,
  signUpWithEmail,
  updatePassword,
  useAuth,
  verifyEmailCode,
} from '@/store/auth';

type Mode = 'signin' | 'signup' | 'confirm' | 'forgot' | 'reset';

const MIN_PASSWORD = 8;

export default function AuthScreen() {
  const t = useTheme();
  const scheme = useColorScheme();
  const session = useAuth((s) => s.session);
  const [mode, setMode] = useState<Mode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [appleAvailable, setAppleAvailable] = useState(false);
  // While resetting a password the recovery code signs the user in before
  // the new password is saved, so don't close the sheet on that session.
  const [holdOpen, setHoldOpen] = useState(false);

  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    AppleAuthentication.isAvailableAsync().then(setAppleAvailable).catch(() => {});
  }, []);

  useEffect(() => {
    if (session && !holdOpen) router.back();
  }, [session, holdOpen]);

  const emailOk = /^\S+@\S+\.\S+$/.test(email.trim());
  const passwordOk = password.length >= MIN_PASSWORD;

  function go(next: Mode) {
    setError(null);
    setCode('');
    if (next !== 'confirm') setPassword('');
    setMode(next);
  }

  async function run(action: () => Promise<void>) {
    setError(null);
    setBusy(true);
    try {
      await action();
    } finally {
      setBusy(false);
    }
  }

  const submit = () =>
    run(async () => {
      if (mode === 'signin') {
        const r = await signInWithEmail(email, password);
        if (!r.ok) setError(friendly(r.message));
        else if (r.needsCode) setMode('confirm');
      } else if (mode === 'signup') {
        const r = await signUpWithEmail(email, password);
        if (!r.ok) setError(friendly(r.message));
        else if (r.needsCode) setMode('confirm');
      } else if (mode === 'confirm') {
        const r = await verifyEmailCode(email, code, 'signup');
        if (!r.ok) setError(friendly(r.message));
      } else if (mode === 'forgot') {
        const r = await requestPasswordReset(email);
        if (!r.ok) setError(friendly(r.message));
        else go('reset');
      } else {
        setHoldOpen(true);
        const verified = await verifyEmailCode(email, code, 'recovery');
        if (!verified.ok) {
          setHoldOpen(false);
          setError(friendly(verified.message));
          return;
        }
        const updated = await updatePassword(password);
        if (!updated.ok) setError(friendly(updated.message));
        setHoldOpen(false);
      }
    });

  const apple = () =>
    run(async () => {
      const r = await signInWithApple();
      if (!r.ok && 'message' in r) setError(friendly(r.message));
    });

  const titles: Record<Mode, [string, string]> = {
    signin: ['Welcome back', 'Sign in to sync your workouts across devices.'],
    signup: [
      'Create your account',
      'Back up your workouts and pick up where you left off on any device. Anything you’ve already logged comes with you.',
    ],
    confirm: ['Check your email', `We sent a 6-digit code to ${email.trim()}. Enter it to finish creating your account.`],
    forgot: ['Reset your password', 'Enter your email and we’ll send you a 6-digit reset code.'],
    reset: ['Choose a new password', `Enter the 6-digit code we sent to ${email.trim()} and your new password.`],
  };

  const canSubmit =
    mode === 'signin'
      ? emailOk && password.length > 0
      : mode === 'signup'
        ? emailOk && passwordOk
        : mode === 'confirm'
          ? code.trim().length >= 6
          : mode === 'forgot'
            ? emailOk
            : code.trim().length >= 6 && passwordOk;

  const submitLabel: Record<Mode, string> = {
    signin: 'Sign in',
    signup: 'Create account',
    confirm: 'Verify',
    forgot: 'Send reset code',
    reset: 'Save new password',
  };

  return (
    <Page>
      <Stack.Screen
        options={{
          title: APP_NAME,
          headerLeft: () => <HeaderButton label="Close" onPress={() => router.back()} />,
        }}
      />
      <View style={{ gap: 6, marginBottom: space.sm }}>
        <Txt variant="title">{titles[mode][0]}</Txt>
        <Txt variant="caption" style={{ fontSize: 15, lineHeight: 21 }}>
          {titles[mode][1]}
        </Txt>
      </View>

      {appleAvailable && (mode === 'signin' || mode === 'signup') ? (
        <>
          <AppleAuthentication.AppleAuthenticationButton
            buttonType={
              mode === 'signup'
                ? AppleAuthentication.AppleAuthenticationButtonType.SIGN_UP
                : AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN
            }
            buttonStyle={
              scheme === 'dark'
                ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE
                : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK
            }
            cornerRadius={12}
            style={{ height: 50 }}
            onPress={apple}
          />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
            <View style={{ flex: 1, height: 1, backgroundColor: t.border }} />
            <Txt variant="caption">or use email</Txt>
            <View style={{ flex: 1, height: 1, backgroundColor: t.border }} />
          </View>
        </>
      ) : null}

      {mode === 'signin' || mode === 'signup' || mode === 'forgot' ? (
        <Field
          label="Email"
          value={email}
          onChangeText={setEmail}
          placeholder="you@example.com"
          keyboardType="email-address"
          textContentType="emailAddress"
          autoComplete="email"
          autoCapitalize="none"
          autoCorrect={false}
        />
      ) : null}

      {mode === 'confirm' || mode === 'reset' ? (
        <Field
          label="6-digit code"
          value={code}
          onChangeText={(v) => setCode(v.replace(/\D/g, ''))}
          placeholder="123456"
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoComplete="one-time-code"
          maxLength={8}
          autoFocus
        />
      ) : null}

      {mode === 'signin' || mode === 'signup' || mode === 'reset' ? (
        <Field
          label={mode === 'reset' ? 'New password' : 'Password'}
          value={password}
          onChangeText={setPassword}
          placeholder={mode === 'signin' ? 'Password' : `At least ${MIN_PASSWORD} characters`}
          secureTextEntry
          textContentType={mode === 'signin' ? 'password' : 'newPassword'}
          autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
          autoCapitalize="none"
          autoCorrect={false}
          onSubmitEditing={() => canSubmit && submit()}
          returnKeyType="go"
        />
      ) : null}

      {error ? (
        <Txt color={t.danger} style={{ fontSize: 15 }}>
          {error}
        </Txt>
      ) : null}

      <Button label={submitLabel[mode]} onPress={submit} disabled={!canSubmit} loading={busy} />

      {mode === 'signin' ? (
        <>
          <Button label="Forgot password?" variant="ghost" small onPress={() => go('forgot')} />
          <Button label="New here? Create an account" variant="ghost" small onPress={() => go('signup')} />
        </>
      ) : mode === 'signup' ? (
        <Button label="Already have an account? Sign in" variant="ghost" small onPress={() => go('signin')} />
      ) : (
        <Button label="Back to sign in" variant="ghost" small onPress={() => go('signin')} />
      )}

      {mode === 'signup' || mode === 'signin' ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', marginTop: space.md }}>
          <Txt variant="caption">By continuing you agree to the </Txt>
          <LinkText label="Terms of Use" doc="terms" />
          <Txt variant="caption"> and </Txt>
          <LinkText label="Privacy Policy" doc="privacy" />
          <Txt variant="caption">.</Txt>
        </View>
      ) : null}
    </Page>
  );
}

function LinkText(props: { label: string; doc: 'terms' | 'privacy' }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="link"
      hitSlop={8}
      onPress={() => router.push({ pathname: '/legal/[doc]', params: { doc: props.doc } })}>
      <Txt variant="caption" color={t.accent}>
        {props.label}
      </Txt>
    </Pressable>
  );
}

function friendly(message: string): string {
  if (/invalid login credentials/i.test(message)) return 'That email and password don’t match.';
  if (/already registered/i.test(message)) return 'An account with this email already exists. Try signing in.';
  if (/expired|invalid.*(token|otp)/i.test(message)) return 'That code is wrong or has expired. Request a new one and try again.';
  if (/network|fetch/i.test(message)) return 'Can’t reach the server. Check your connection and try again.';
  if (/rate limit|too many/i.test(message)) return 'Too many attempts. Please wait a minute and try again.';
  return message;
}
