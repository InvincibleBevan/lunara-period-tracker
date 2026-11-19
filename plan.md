# Lunara secure backup and sync plan

## Product outcome

Extend the existing Expo mobile app with an explicit, optional profile/cycle-data backup. Keep the current local AsyncStorage store and its offline behavior as the default. Do not migrate existing data to a server unless a user with an existing authenticated session opts in. Show clear account, encryption, recovery, sync, conflict, pause, and cloud-deletion states in the Profile screen. In quick setup, make the user's first name a clearly visible editable field used for the private Today greeting; in the lower Today detail card, replace the fertile-window callout with the expected next-period date and days-away estimate.

## Architecture and project structure

- `lib/cycle-data.tsx` remains the source of truth for the complete on-device `CycleData` object (profile, cycle history, daily logs). Add a deliberate replace action for a user-approved restore.
- `lib/secure-backup/crypto.ts` validates and serializes a bounded snapshot, derives a 256-bit key using PBKDF2-HMAC-SHA-256 (600,000 iterations and a fresh 16-byte salt), then encrypts/decrypts it using Expo Crypto AES-256-GCM with a fresh 12-byte nonce and authenticated format/salt metadata. Require a passphrase of at least 12 characters. Limit the serialized snapshot to 4 MiB. Plaintext, passphrase, and derived key remain on-device.
- `lib/secure-backup/api.ts` calls the existing server with its established web-cookie/native-Bearer authentication. It sends only the encrypted payload and revision precondition.
- `lib/secure-backup/sync.tsx` owns account-bound opt-in settings, native SecureStore key remembrance (only by explicit user choice), web tab-memory key handling, secure local sync markers, automatic encrypted uploads after local edits, and explicit restore/keep-this-device conflict resolution. The first successful setup on an empty device may restore only after the user supplies the passphrase; divergent populated local and cloud copies are never automatically merged or overwritten.
- `components/lunara/secure-backup-card.tsx` adds a compact privacy-forward Profile section with account status (no sign-in launcher), consent, setup/unlock, optional native key remembrance, restore/conflict, pause/resume, and confirmed cloud deletion. Pause retains the cloud copy; cloud deletion disables sync and leaves local entries unchanged.
- `server/secure-backup.ts` exposes authenticated GET/PUT/DELETE endpoints. Ownership is determined only from the validated Manus session, never from a client user ID. Validate encrypted format, cryptographic parameter sizes, ciphertext encoding, and size before persistence. Use a revision compare-and-swap and return the latest copy on conflict.
- `server/db.ts`, `drizzle/schema.ts`, and a committed additive migration add one latest encrypted snapshot per existing user, with a cascading foreign key. The database stores only format version, random salt/nonce, ciphertext, revision, and update time—no readable menstrual data or key.
- `constants/oauth.ts`, `server/_core/oauth.ts`, `server/_core/sdk.ts`, and `app/oauth/callback.tsx` retain the starter's authenticated session/callback contracts for existing sessions. The app provides no user-facing Manus sign-in launcher; do not delete existing accounts or cloud data.
- `app/_layout.tsx` nests the backup-sync provider inside the existing cycle-data provider; no new application framework or server listener is introduced. Keep the existing Lunara colors, typography, and restrained card/control language.

## Privacy and failure behavior

Backup stays off until an already-authenticated user enters and confirms a recovery passphrase and accepts a clear consent checkbox; the app provides no Manus sign-in launcher. Never send a passphrase or unencrypted profile/cycle content. Web does not persist the derived key beyond the current tab; native storage of the derived key is optional and explicit. Losing the passphrase prevents restoring a cloud copy. Network/authentication/storage errors leave the local copy usable. Revision mismatch stops writes and asks the user to choose. Pausing and cloud deletion are separate controls; deletion requires confirmation and does not delete local data. Signed-out tracking remains local-only, and existing encrypted cloud copies remain untouched by removal of the login entrypoint.

## Implementation dependencies and serving

Reuse the installed Expo Crypto AES-GCM and random-byte support, `@noble/hashes` for yielding PBKDF2-HMAC-SHA-256, Expo SecureStore, the existing Manus OAuth/session system, Express API, Drizzle/MySQL managed database, and existing Expo Metro/API ports. Do not add an independent authentication provider or a second server. Apply only the additive backup-table migration; the managed development and published deployments share the database.

## Cycle forecast and calendar correction

- In `lib/cycle-utils.ts`, anchor Today forecasts to the latest recorded period start on or before the current local date; future-dated records must not shift the current period estimate. Compute the next-period estimate from that anchor using the configured cycle length and clamp overdue countdowns at zero instead of inheriting a distant future record.
- Add a distinct lower-chance calendar status for days outside the estimated period and fertile window, especially the days leading into the estimated fertile window. Use calm, distinguishable palette colors and explain in calendar copy that these are estimates, not guaranteed safe days or contraception. Never label a cycle-prediction date as medically safe.
- Prevent creating a recorded period for a future calendar date. Preserve recorded period entries, user-edited history, existing routes, and local cycle data.

## Sign-in entrypoint and fertility note update

- Remove the user-facing Manus sign-in action and its launch callback/prompts from the secure-backup Profile card. Keep account/session checks and encrypted backup controls available only to already-authenticated sessions; signed-out tracking remains local-only. Do not delete encrypted cloud copies, accounts, or local cycle data. Replace signed-out instructions with a clear local-only status.
- Add a lower-chance-days note directly under the Today fertile-window indicator and keep the calendar label adjacent to the fertile legend. State plainly that estimated lower-chance days are not guaranteed safe days and are not contraception.
- Remove any user-facing Bevan/`bevansoceity.me` credit if present. A tracked-source search found no such credit; do not alter dependency licenses, platform metadata, or commit history as a substitute.

## Local reminders and app access protection

- Keep the optional first-name field in Quick Setup and its use in the Today greeting. It remains local profile data and is editable during setup.
- Replace the old generic fertile-window reminder preference with independent preferences for the predicted period start, estimated ovulation day, and lower-chance windows, while retaining the existing daily-log preference for compatibility. Use `expo-notifications` to request permission only when the user enables a reminder and schedule/cancel notifications on-device; never send cycle dates or event labels to a remote push service. Use discreet generic lock-screen notification copy. Forecast notifications are estimates, not contraception; call the status “lower chance,” never “safe days.” Rebuild the upcoming schedule when cycle dates, cycle length, or reminder preferences change, and avoid duplicate or past notifications.
- Add an opt-in app lock in Profile using Expo Local Authentication. Use the operating system’s enrolled biometric or device credential/PIN flow; Lunara must not store a custom PIN or biometric data. Store only the enabled preference in SecureStore. Require authentication when reopening after the app leaves the foreground, guard the entire app UI with an opaque lock screen, and leave app access available when the user disables the lock. Show a clear unavailable state on platforms without native authentication.
- Preserve the generated Android application ID. Set the marketing version to `1.0.4` and set a higher Android `versionCode` so the APK can update older installs. Create the native APK from the accepted Manus checkpoint using the project Dashboard build action, not a Sandbox/EAS command.
