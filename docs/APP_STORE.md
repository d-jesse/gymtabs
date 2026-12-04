# App Store submission checklist

What Apple reviews for, how GymTabs already handles it, and what is still on you.

## Already handled in the app

| Guideline | What Apple wants | How GymTabs handles it |
| --- | --- | --- |
| 5.1.1(v) Account sign-in | Don't force login for features that don't need it | Every tracking feature works as a guest. An account is only needed for backup/sync. |
| 5.1.1(v) Account deletion | Apps that create accounts must let users delete them in-app | Settings → Delete account. Calls `delete_account()`, which removes the auth user and cascades to all rows. |
| 4.8 Login services | — | Sign in with Apple is offered alongside email. (Email-only apps don't strictly need it; having it avoids the question.) |
| 5.1.1(i) Privacy policy | Policy linked in App Store Connect **and** reachable in-app | Settings → Privacy Policy, linked again on the sign-in screen. Hosted copy in `docs/privacy.md`. |
| 5.1.2 Data use | No tracking without consent | No analytics, ads or tracking SDKs. Privacy manifest declares `NSPrivacyTracking: false`. |
| 4.5.4 / 5.1.1(iv) Notifications | Ask in context, never required | Permission is requested the first time a rest timer starts. App works fully if declined; toggle in Settings. |
| 1.4.1 Health claims | No medical claims | Logging only. Disclaimer in Settings and Terms. No HealthKit, so no health-data entitlements to justify. |
| 2.1 Completeness | No placeholder content, no crashes | Custom icon and splash, real empty states, no "coming soon" screens. |
| 2.5 Privacy manifest | Required-reason APIs declared | `ios.privacyManifests` in `app.json` (UserDefaults `CA92.1`). |
| Export compliance | Encryption declaration | `usesNonExemptEncryption: false` (HTTPS only), so no questionnaire per build. |
| 2.4.1 iPad | iPad apps must work on iPad | `supportsTablet: false` — iPhone-only, so no iPad screenshots or layout review. |

## You need to do

### Accounts and money
- [ ] Enroll in the Apple Developer Program ($99/year) with the Apple ID you'll ship under.
- [ ] Create an Expo account (free) for EAS builds.

### Before the first build
- [ ] **Pick the final name.** "GymTabs" is a working title — check it's free on the App Store, then update `name` in `app.json` and `APP_NAME` in `src/lib/config.ts`.
- [ ] **Bundle ID.** `com.djesse.gymtabs` in `app.json` is permanent once you ship. Change it now if you want something else.
- [ ] **Support email.** Replace `support@example.com` in `src/lib/config.ts` with an inbox you read, then run `npm run docs`. Apple rejects apps whose support contact doesn't work.
- [ ] **Supabase.** Follow "Turn on accounts and sync" in the README. Use a paid plan or keep an eye on the free tier — free projects pause after a week of inactivity, and a paused backend during review is a rejection.
- [ ] **Host the privacy policy.** Simplest: make the repo public (or copy `docs/` to a public repo) and enable GitHub Pages from `/docs`. Put that URL in App Store Connect.
- [ ] **Delete the unused starter files** (see the note at the bottom of this file).

### Known gap to close
- [ ] **Sign in with Apple token revocation.** Apple expects apps that offer Sign in with Apple to revoke the user's Apple token when the account is deleted. `delete_account()` deletes the Supabase user and all data but does not call Apple's revoke endpoint. Reviewers don't always check this, but it is in the rules. Fix: a Supabase Edge Function that calls `https://appleid.apple.com/auth/revoke` with your Sign in with Apple key before deleting the user.

### App Store Connect
- [ ] Create the app record (iOS, bundle ID above, category **Health & Fitness**).
- [ ] **Age rating:** answer "None" to everything → 4+.
- [ ] **App Privacy ("nutrition label"):** Data collected — *Email Address*, *User ID*, *Fitness* — each **linked to the user**, **not used for tracking**, purpose **App Functionality**. Nothing else.
- [ ] **Screenshots:** 6.9" iPhone (1320 × 2868) at minimum. Take them from a TestFlight build.
- [ ] Description, keywords, support URL, privacy policy URL.
- [ ] **Review notes — demo account.** Create a test account in the app, log a few workouts into it, and give Apple the email + password. Add a line like: *"All features work without an account via guest mode. The demo account shows cloud sync. Account deletion is under Settings → Delete account."*

### Test on a real phone before submitting
- [ ] Sign up with email, confirm with the code, sign out, sign back in.
- [ ] Forgot-password flow end to end.
- [ ] Sign in with Apple (needs a dev or TestFlight build, not Expo Go).
- [ ] Log a workout as a guest, then create an account — the guest data should upload.
- [ ] Sign in on a second device and confirm the data appears.
- [ ] Start a rest timer, lock the phone, confirm the notification fires.
- [ ] Airplane mode: log a workout, reconnect, confirm it syncs.
- [ ] Delete account, then confirm the user and rows are gone in the Supabase dashboard.
- [ ] Run through with Dynamic Type at a large size and with VoiceOver on.

## Common rejection reasons to avoid
- Backend down or demo credentials wrong during review.
- Screenshots that show features the build doesn't have.
- Mentioning Android or other platforms in the description.
- A privacy label that doesn't match what the app actually sends.

## Unused starter files

The Expo project template left some example files behind that the app doesn't use. They should
be removed before release (`src/app/explore.tsx` is reachable as a stray screen via deep link):

```bash
rm -rf src/app/explore.tsx src/components/themed-text.tsx src/components/themed-view.tsx \
  src/components/animated-icon.tsx src/components/animated-icon.web.tsx \
  src/components/animated-icon.module.css src/components/hint-row.tsx \
  src/components/app-tabs.tsx src/components/app-tabs.web.tsx src/components/web-badge.tsx \
  src/components/external-link.tsx src/components/ui src/hooks src/constants src/global.css \
  scripts/reset-project.js assets/expo.icon assets/images/expo-badge.png \
  assets/images/expo-badge-white.png assets/images/expo-logo.png assets/images/logo-glow.png \
  assets/images/react-logo.png assets/images/react-logo@2x.png assets/images/react-logo@3x.png \
  assets/images/tutorial-web.png assets/images/tabIcons
```

After that, `npm run typecheck` and `npm run lint` are clean.
