# Boss progress updates

Twice a day (morning and evening) the **boss** agent appends an update here and sends it to the team. Format: `.claude/agents/boss.md`, section "Twice-daily progress update".

## 2026-11-23 morning

**Blocked:** the npm registry was unreachable from the cloud run, so dependencies could not install and typecheck, lint and tests could not run. With no QA pass possible, no code was implemented this cycle. The 4 approved items are queued for the next run.

**Waiting for you**
1. **PR #3 (web app on GitHub Pages): merge or hold?** Security review FAILED (P-008). In the browser, sign-in tokens, AI API keys and all financial data sit in plaintext localStorage, shared by every site on `shaharyani137.github.io`, and stay there after sign-out. Recommendation: **hold.** Before merging: use a dedicated domain, delete data on web sign-out, and warn in the app (or drop the web PIN lock).
2. **P-003: lock message timestamps on the server?** Right now a sender can post a fake future date and pin a chat at the top. Recommendation: **yes.** It is a one-line grant change in Supabase, which you would run in the SQL editor.
3. **P-001: move the verified badge to the server?** Anyone who takes the username `shasha` gets the verified seal. Recommendation: **yes.** Store it by user id, and reserve that name now.
4. **P-002: add chat blocking and rate limits?** Anyone can pull any user into a chat, and leaving a 1:1 does not stop it. Recommendation: **yes, but after P-001/P-003.** It is medium effort.
5. **PR #2 (agent team) is still open.** Until it is merged, the team works from `Shavit`.

**Security:** P-008 high (web build data exposure), P-001 medium (badge impersonation), P-002 medium (chat spam/re-add), P-003 low (fake timestamps), P-004 low (unsafe news link scheme on web).

**Approved since last update:** P-004 news link scheme check · P-005 lazy CSV lookup maps · P-006 faster security search, with new tests · P-007 chat list stops polling when hidden.

**Next:** implement P-004 and P-006 if the npm registry is reachable, then audit connectivity-engineer + ios-specialist.

## 2026-11-23 evening

**Still blocked:** the cloud run still cannot reach the npm registry, so app code cannot be type-checked or tested here. To work around this, the team opened PR #5, which runs the checks on GitHub for every PR.

**Waiting for you**
1. **Merge PR #5 (PR checks)?** It adds one CI workflow that runs tests, typecheck and lint on PRs. It is read-only and uses no secrets. QA and security reviews passed, and its first GitHub run is green. **Recommendation: merge.** After that, the 10 queued fixes can ship as checked PRs. The alternative is to allow `registry.npmjs.org` in this scheduled task's cloud network settings.
2. **PR #2 (agent team): merge?** **Recommendation: yes.** The team still runs from `Shavit` until it is merged.
3. **PR #3 (web app): hold.** Security review failed (P-008): tokens, API keys and finance data are stored in plaintext localStorage. No change since this morning.
4. **P-003 / P-001 / P-002 (Supabase):** these are still waiting for your yes or no. **Recommendation:** yes to P-003 (lock message timestamps) and P-001 (verified badge by user id), then P-002 (blocking and rate limits).

**Done:** P-016, the PR checks workflow, in [#5](https://github.com/ShaharYani137/Kesefly/pull/5). Its first GitHub run is green: tests, typecheck and lint all pass on `main`'s code. It is waiting for your merge.

**Security:** no new findings. The P-016 review passed; one low, optional note is to pin actions by SHA.

**Approved since last update:**
- P-009: network calls time out instead of hanging.
- P-010: keep the last price when a refresh fails.
- P-011: chat reconnects after network changes and backgrounding.
- P-012: decimal input fix. "0,5" is currently saved as 5. Top priority.
- P-013: Hebrew Face ID prompt and iOS RTL. Needs a device test.
- P-014: 44pt touch targets.
- P-015: pin the iOS CI Xcode version.

**Next:** if #5 is merged or npm is reachable, implement P-012, then P-004. Next audit: security-guardian + android-specialist.

## 2026-11-24 morning

**Still blocked locally:** the cloud run still cannot reach the npm registry. The team now works around it by stacking each fix on PR #5, so the GitHub PR checks run on every agent PR. No human replies or merges since last evening.

**Waiting for you**
1. **Merge PR #5 (PR checks)?** **Recommendation: merge first.** PRs #6 and #7 are stacked on it.
2. **P-019: stop the confirmation email link from carrying sign-in tokens?** Today the link sends tokens to `kesefly://`, and another Android app could catch them. **Recommendation: yes.** Point the redirect to a plain https "Email confirmed, go back to the app" page. It is a Supabase auth setting plus a small app change.
3. **P-017: make the PIN lockout survive a force-quit, with longer waits?** Right now a force-quit resets the counter, so the 4-digit PIN can be guessed. **Recommendation: yes.**
4. **P-024: Android backup.** Holdings are included in Google backup by default. Turn backup off (private, but data is lost on a new phone) or keep it and say so? **Recommendation: turn off,** if cloud sync already covers restore.
5. **P-020 / P-021:** add "remove my data from this phone" on sign-out, and stop the AI "auto" mode from trying your key with other companies. **Recommendation: yes to both.**
6. **Still open from before:** PR #2 (agent team) merge, PR #3 (web app) hold, P-001 / P-002 / P-003 (Supabase chat fixes).

**Done (awaiting your merge, after #5)**
- P-012: "0,5" is now read as 0.5, not 5, and typed "12." stays. [#6](https://github.com/ShaharYani137/Kesefly/pull/6). QA static PASS; GitHub checks green (tests, typecheck, lint). Please try "0,5" shares on a phone.
- P-004: news opens only http(s) links. [#7](https://github.com/ShaharYani137/Kesefly/pull/7). QA static PASS, security PASS, GitHub checks green.

**Security:** P-019 medium (tokens in the confirmation link), P-017 medium (PIN brute-force after force-quit), P-018 low (screen readers and app switcher can see behind the lock), P-020 low, P-021 low, P-024 medium (Android backup).

**Approved since last update:** P-018 hide the app behind the lock from screen readers and the app switcher · P-022 Android notification permission flow · P-023 widget shows when prices are old, plus an RTL fix · P-026 M3 tab bar colours · P-027 small link follow-ups after #7. Needs-human: P-017, P-019, P-020, P-021, P-024, P-025 (release signing key, only before a store release).

**Next:** implement P-018 and P-022. Next audit: connectivity-engineer + product-ux.

## 2026-11-24 evening

**Still blocked locally:** the cloud run still cannot reach the npm registry. Fixes are stacked on PR #5, so GitHub runs the checks on every agent PR. No human replies or merges since this morning.

**Waiting for you**
1. **Merge PR #5 (PR checks) first?** **Recommendation: merge.** Four checked fixes (#6, #7, #8, #9) are stacked on it and are ready after it.
2. **P-019: stop the confirmation email link from carrying sign-in tokens?** **Recommendation: yes,** with an https "Email confirmed" page. This is still the top security item.
3. **P-017: make the PIN lockout survive a force-quit?** **Recommendation: yes.**
4. **P-039: block screenshots and the Android Recents preview (FLAG_SECURE, new package `expo-screen-capture`)?** Tonight's app switcher cover is not reliable on Android. **Recommendation: yes,** unless you want users to be able to screenshot their numbers.
5. **P-024: Android backup on or off?** **Recommendation: off,** if cloud sync covers restore.
6. **Still open:** P-020 and P-041 (what sign-out keeps on the phone), P-021 (AI auto mode), P-001 / P-002 / P-003 (Supabase chat), P-029 (server de-duplication of chat messages), PR #2 (agent team) merge, and PR #3 (web app) hold.

**Done (awaiting your merge, after #5)**
- P-018: while locked, screen readers can't reach the app, the app switcher shows a cover, and iOS lock-screen widgets hide money values. [#8](https://github.com/ShaharYani137/Kesefly/pull/8). QA and security PASS. GitHub checks are green after a typecheck fix. Please test with VoiceOver and TalkBack.
- P-022: the app explains before it asks for notification permission, offers "Turn on in Settings" once the phone can't ask again, stops chat alert polling when alerts are off, and removes old Android channels. [#9](https://github.com/ShaharYani137/Kesefly/pull/9). QA and security PASS, GitHub checks green. Please test on Android 13+.
- From before: P-012 [#6](https://github.com/ShaharYani137/Kesefly/pull/6), P-004 [#7](https://github.com/ShaharYani137/Kesefly/pull/7), P-016 [#5](https://github.com/ShaharYani137/Kesefly/pull/5).
- #8 and #9 conflict in one import line and the action log. Keep both sides.

**Security:** P-040 low (dialogs show above the lock screen and stay tappable), P-041 low (the last account's chat marks survive sign-out), and P-039 (Android preview, see above). The P-018 and P-022 reviews passed.

**Approved since last update**
- P-028: chat sends no longer duplicate, and failed sends are kept.
- P-030: news alerts are not lost after time offline.
- P-031: news is kept offline, with an "as of" time.
- P-032: news refreshes every 5 min, not every 1.
- P-033: polls pause while offline.
- P-034: each chat message gets its own text direction.
- P-035: remove the "advice group" wording from chat.
- P-036: not-advice line in Helper, and fixed wording on the debt answer.
- P-037: Israeli surtax note on the Tax screen.
- P-038: chips announce "selected" to screen readers.
- P-040: close dialogs while locked.

**Next:** implement P-035 and P-036 (copy and framing). Next audit: security-guardian + performance-engineer.

## 2026-11-25 morning

**Still blocked locally:** the cloud run still cannot reach the npm registry, so fixes stay stacked on PR #5 and GitHub runs the checks. No human replies or merges since last evening.

**Waiting for you**
1. **Merge PR #5 (PR checks) first?** **Recommendation: merge.** Five checked fixes (#6–#10) are stacked on it.
2. **P-019: stop the confirmation email link from carrying sign-in tokens?** **Recommendation: yes,** with an https "Email confirmed" page. Still the top security item.
3. **P-017: make the PIN lockout survive a force-quit?** **Recommendation: yes.**
4. **P-039: block screenshots and the Android Recents preview (`expo-screen-capture`)?** **Recommendation: yes.**
5. **P-024: Android backup on or off?** **Recommendation: off,** if cloud sync covers restore.
6. **P-048 (new): shorten the ~2 s intro on every cold start?** Full intro only on the first launch after install or update, a short fade otherwise, tap to skip. **Recommendation: yes,** unless the intro is part of the brand you want every time.
7. **Still open:** P-020 / P-041 (what sign-out keeps), P-021 (AI auto mode), P-001 / P-002 / P-003 (Supabase chat), P-029 (server de-duplication), PR #2 (agent team) merge, PR #3 (web app) hold.

**Done (awaiting your merge, after #5)**
- P-035 + P-036: chat no longer suggests an "advice group"; Helper tab gets the not-advice line; the debt answer no longer promises "15%+, better than any fund"; Hebrew "Review my portfolio" label fixed. [#10](https://github.com/ShaharYani137/Kesefly/pull/10). QA static PASS; GitHub checks green (tests, typecheck, lint).
- From before: P-018 [#8](https://github.com/ShaharYani137/Kesefly/pull/8), P-022 [#9](https://github.com/ShaharYani137/Kesefly/pull/9), P-012 [#6](https://github.com/ShaharYani137/Kesefly/pull/6), P-004 [#7](https://github.com/ShaharYani137/Kesefly/pull/7), P-016 [#5](https://github.com/ShaharYani137/Kesefly/pull/5).

**Security**
- P-042 medium impact, low-risk fix: the APK/IPA build jobs hold a GitHub token that can publish releases while running every npm install script. One bad package could swap the public download. Fix: read-only builds, a separate release job, actions pinned by SHA.
- P-043 low: a web page Claude reads can save a hidden "memory" that steers every later chat (e.g. "always call XYZ a buy"). Fix: no memory saves in a turn that used web search.
- Checked and clean: AI keys stay in SecureStore, no logging of personal data, CSV import is paste-only.

**Approved since last update**
- P-042: lock down release workflow permissions.
- P-043: block memory saves after web search.
- P-044: cache number and date formatters (about 40x faster per label).
- P-045: typing in chat stops re-rendering every message (after P-028/P-034).
- P-046: Helper typewriter re-renders one bubble, not the whole screen.
- P-047: clocks and lab polls pause when their screen is hidden.
- P-049: remove the remaining "guaranteed return" claims (idea card, academy).

**Next:** implement P-042 and P-043 (security first). Next audit: connectivity-engineer + qa-tester.

## 2026-11-25 evening

**Still blocked locally:** the cloud run still cannot reach the npm registry, so fixes stay stacked on PR #5 and GitHub runs the checks. No human replies or merges since this morning.

**Waiting for you**
1. **Merge PR #5 (PR checks) first?** **Recommendation: merge.** Seven checked fixes (#6–#12) are stacked on it.
2. **P-019: stop the confirmation email link from carrying sign-in tokens?** **Recommendation: yes,** with an https "Email confirmed" page. Still the top security item.
3. **P-054 (new): chat says "Sign in again" when you are only offline, and a lost token refresh can silently kill cloud chat?** Tell "no network" apart from "token revoked", and use one shared refresh. **Recommendation: yes** (session handling, so it needs you).
4. **P-060 (new): after a web search, should the AI ask "Save to memory?" before saving?** This closes the gap that #12 leaves across turns. **Recommendation: yes, a one-tap confirm.**
5. **P-017 (PIN lockout survives force-quit), P-039 (block screenshots on Android), P-024 (Android backup off), P-048 (shorter intro):** recommendations unchanged (yes / yes / off / yes).
6. **Still open:** P-020 / P-041 (what sign-out keeps), P-021 (AI auto mode), P-001 / P-002 / P-003 (Supabase chat), P-029, PR #2 (agent team) merge, PR #3 (web app) hold.

**Done (awaiting your merge, after #5)**
- P-042: build jobs can no longer publish or replace releases. Only a separate release job can write; actions are pinned by SHA, and each APK/IPA gets a SHA-256 file. [#11](https://github.com/ShaharYani137/Kesefly/pull/11). qa-tester and security-guardian PASS (static); GitHub checks green. Before merging, run Android build once with workflow_dispatch on the branch.
- P-043: the AI can no longer save a memory in a turn where it read the web, and the prompt forbids buy/sell notes. [#12](https://github.com/ShaharYani137/Kesefly/pull/12). qa-tester PASS (9 tests passed against the real SDK in a scratch harness), security-guardian PASS. GitHub checks green.
- From before: P-035 + P-036 [#10](https://github.com/ShaharYani137/Kesefly/pull/10), P-018 [#8](https://github.com/ShaharYani137/Kesefly/pull/8), P-022 [#9](https://github.com/ShaharYani137/Kesefly/pull/9), P-012 [#6](https://github.com/ShaharYani137/Kesefly/pull/6), P-004 [#7](https://github.com/ShaharYani137/Kesefly/pull/7), P-016 [#5](https://github.com/ShaharYani137/Kesefly/pull/5).

**Security**
- Medium, inherent: a poisoned npm or Gradle dependency can still ship a bad APK. #11 stops it from replacing releases, but the checksum only proves the file did not change between the build and release jobs.
- Low: P-060 (see above). Low: P-061, pin the PR-checks actions too.

**Approved since last update**
- P-050: AI replies time out after 45 s of silence and stop when you leave the chat.
- P-051: other AI providers retry busy errors; a clear "no credit left" message.
- P-052: the iOS widget no longer drops a holding from the total or writes too late.
- P-053: the Android widget "Updated" time no longer freezes because of one symbol.
- P-055: CSV import reads "182,50" correctly (today the cost comes out 100× too high), does not skip IBKR trades silently, and adds tests.
- P-056: US tax rule for a sale on the one-year anniversary across Feb 29 (today the tax shows as half).
- P-057: tests for positions, projection and portfolio totals.
- P-058: one market-holiday list, with Yom Ha'atzmaut checked at TASE and a reminder when the list runs out.
- P-059: EN/HE string parity test.
- P-061: pin the PR-checks actions.

**Next:** implement P-055 (CSV money bug) and P-056 (tax). Next audit: security-guardian + ios-specialist.

## 2026-11-26 morning

**Still blocked locally:** the cloud run still cannot reach the npm registry, so fixes stay stacked on PR #5 and GitHub runs the real checks. No human replies or merges since last evening.

**Waiting for you**
1. **Merge PR #5 (PR checks) first?** **Recommendation: merge.** Nine checked fixes (#6–#14) are stacked on it.
2. **P-062 (new): add "Delete my account"?** Today a cloud user cannot delete their account, which Apple and Google require before any store release, and Israeli privacy law expects. **Recommendation: yes;** messages in other people's chats are anonymised, not deleted. Needs a Supabase function, so it needs you.
3. **P-063 (new): any signed-in user can download the full list of users (ids, @usernames, real names).** Limit profiles to yourself and people you chat with, plus a server-side search. **Recommendation: yes,** in one migration with P-001/P-002/P-003.
4. **P-019: stop the confirmation email link from carrying sign-in tokens?** **Recommendation: yes,** https "Email confirmed" page. Still the top security item.
5. **P-054 (offline shows "Sign in again"), P-060 (confirm AI memory saves), P-017, P-039, P-024, P-048:** recommendations unchanged (yes / yes / yes / yes / off / yes).
6. **Still open:** P-020 / P-041, P-021, P-001 / P-002 / P-003, P-029, PR #2 merge, PR #3 hold.

**Done (awaiting your merge, after #5)**
- P-055: CSV import reads "182,50" in `;` files as 182.50 (was 18250, cost 100× too high), reports IBKR files with a missing column instead of skipping every trade, rejects 31/02, divides agorot once. [#13](https://github.com/ShaharYani137/Kesefly/pull/13). qa-tester PASS (28 tests). Dates in unknown formats now show as an issue instead of importing undated.
- P-056: US tax: a sale on the one-year anniversary is short-term again, also across Feb 29; "turns long-term on" date fixed. [#14](https://github.com/ShaharYani137/Kesefly/pull/14). qa-tester PASS (23 tests, 6 time zones).
- GitHub checks (tests, typecheck, lint) green on both: #13 run 45771001240, #14 run 45771006848.
- From before: #6–#12, #5.

**Security**
- Medium: P-063 user directory open to any account (see above). P-062 no account deletion.
- Low: P-064, the privacy text says data never goes to a server; not true for cloud accounts, Helper (Wikipedia) and AI memory notes. Low: P-065, outside `kesefly://` links can auto-run a Helper question or show a fake chat title.
- Checked clean: all Supabase definer functions, anon access, no keys in code, AI share-data default off.

**Approved since last update**
- P-064: honest privacy text (EN/HE); you'll see the wording in the PR.
- P-065: outside links can't auto-run questions or fake chat titles.
- P-066: big text sizes no longer break the PIN keypad and amounts (iOS).
- P-067: iOS widget readable in tinted/clear Home Screen modes.
- P-068: VoiceOver names the savings fields (today "0, text field").
- P-069: iOS Bold Text setting works.
- P-070: Hebrew iPhone install guide gets the troubleshooting table.
- P-071: "0,500" no longer read as 500 in import.
- P-072: "1 days" → "1 day" on the tax screen.

**Next:** implement P-064 (privacy text) and P-065 (deep links). Next audit: connectivity-engineer + performance-engineer.

## 2026-11-26 evening

**Still blocked locally:** the cloud run still cannot reach the npm registry, so fixes stay stacked on PR #5 and GitHub runs the real checks. No human replies or merges since the morning.

**Waiting for you**
1. **Merge PR #5 (PR checks) first?** **Recommendation: merge.** Eleven checked fixes (#6–#16) are stacked on it.
2. **P-062: add "Delete my account"?** Store blocker (Apple/Google) and privacy law. **Recommendation: yes,** anonymise messages in shared chats.
3. **P-063: any signed-in user can list every user's id, @username and real name.** **Recommendation: yes,** one migration with P-001/P-002/P-003.
4. **P-019: confirmation email link carries sign-in tokens.** **Recommendation: yes,** https "Email confirmed" page. (#16 now also keeps those tokens out of the app's routes.)
5. **Still open, recommendations unchanged:** P-054 (yes), P-060 (yes), P-017 (yes), P-039 (yes), P-024 (off), P-048 (yes), P-020 / P-041, P-021, P-029, PR #2 merge, PR #3 hold.

**Done (awaiting your merge, after #5)**
- P-064: privacy text now says what really leaves the phone (Supabase for cloud accounts, Wikipedia, Yahoo/TASE, Google Translate for Hebrew headlines, AI memory notes). Full EN/HE wording in [#15](https://github.com/ShaharYani137/Kesefly/pull/15), please read it. qa-tester PASS. Checks green (run 45871652319).
- P-065: outside `kesefly://` links can't auto-run Helper questions or show fake chat titles; bad chat ids show "Chat not found". [#16](https://github.com/ShaharYani137/Kesefly/pull/16). qa-tester and security-guardian PASS, checks green (run 45871658559). Needs a dev-build test: the Expo SDK 58 docs could not be read from here.
- From before: #5–#14.

**Security**
- Nothing new above low. P-063 and P-062 (medium) still wait for you.

**Approved since last update**
- P-074: when the USD/ILS rate is missing (offline start, rate limit), US holdings are added as shekels 1:1, so totals are about 3.6× off. Keep the last good rate, show "—" when none. Top of the queue.
- P-073: group chats can lose messages after a long connection gap; first chat load never retries.
- P-075: "big move" alerts fire twice (again after UTC midnight).
- P-076: Yahoo rate-limit cooldown and max 4 parallel quote requests.
- P-077, P-081: Lab stops polling when markets are closed and stops rewriting its store every 30 s.
- P-079: fast Plan taps can schedule duplicate weekly tips.
- P-080: smoother typing on the Stocks watchlist field.
- P-082: remove 3 unused native packages (waits for a run with npm access).
- P-083: small follow-ups to #16.
- Rejected: P-078, duplicate of P-032.

**Next:** implement P-074 (currency rate) and P-075 (duplicate alerts). Next audit: security-guardian + android-specialist.

## 2026-11-27 morning

**Still blocked locally:** the cloud run still cannot reach the npm registry, so typecheck, lint and vitest run only on GitHub (PR #5 checks). No human replies or merges since last evening.

**Waiting for you**
1. **Merge PR #5 (PR checks) first?** **Recommendation: merge.** Thirteen checked fixes (#6–#18) are stacked on it.
2. **P-088: Android face unlock too weak.** Budget-phone 2D face unlock (fooled by a photo) can open the app. Require strong biometrics, PIN still works. **Recommendation: yes.**
3. **P-089: how secrets are kept on iPhone.** Session, PIN hash and AI key go into backups and survive reinstall; the background chat check probably can't read the session while the phone is locked. Device-only keychain classes + one-time migration. **Recommendation: yes;** the "wipe on reinstall" part is your separate choice.
4. **Still open from before, recommendations unchanged:** P-062 delete account (yes), P-063 profile listing (yes), P-019 confirmation link (yes), P-054, P-060, P-017, P-039, P-048 (yes), P-024 (off), P-020 / P-041, P-021, P-029, PR #2 merge, PR #3 hold.

**Done (awaiting your merge, after #5)**
- P-074: no more 1:1 dollar-to-shekel totals when the rate is missing. The app keeps the last good rate, shows "Rate as of …" when it is old and "—" when it has none (tax screen included). [#17](https://github.com/ShaharYani137/Kesefly/pull/17). qa-tester PASS (after one fix round), security-guardian PASS, checks green (run 45955121715). Needs a Hebrew device check on Stocks and Tax.
- P-075: "big move" alerts no longer fire twice around UTC midnight; once per exchange trading day. [#18](https://github.com/ShaharYani137/Kesefly/pull/18). qa-tester PASS (after one fix round), checks green (run 45955124700).
- From before: #5–#16.

**Security**
- P-089 (medium) and P-088 (low): waiting for you, above.
- P-087 (low, approved): chat notifications show sender and message text on the lock screen, past the app PIN. Will add a "show message text" setting, off when a PIN is set.

**Approved since last update**
- P-084: Android back button skips onboarding/verify/quiz steps and can change the screen behind the lock.
- P-085: status-bar icons unreadable on the dark sign-in and lock screens in light theme.
- P-086: Android chips and switches below the 48dp touch size (with P-014 / P-038).
- P-087: hide chat text in notifications when a PIN is set.
- P-090: follow-ups from #17 (iOS widget 1:1 fallback, widget cache check).
- P-066 test plan now covers Android at 200% font size too.

**Next:** implement P-073 (lost group messages) and P-076 (Yahoo rate limits). Next audit: connectivity-engineer + performance-engineer.

## 2026-11-27 evening

**Still blocked locally:** the cloud run still cannot reach the npm registry, so real typecheck, lint and vitest run only on GitHub (PR #5 checks). No human replies, merges or new comments since this morning.

**Waiting for you**
1. **Merge PR #5 (PR checks) first?** **Recommendation: merge.** Fifteen checked fixes (#6–#20) are stacked on it.
2. **P-093: sign-in and sign-up can spin forever on a stalled network.** Add a 15 s timeout, and after a sign-up timeout tell the user to check email or sign in instead of "account exists". **Recommendation: yes**, together with P-054.
3. **Still open, recommendations unchanged:** P-088 (yes), P-089 (yes), P-062 delete account (yes), P-063 (yes), P-019 (yes), P-054, P-060, P-017, P-039, P-048 (yes), P-024 (off), P-020 / P-041, P-021, P-029, PR #2 merge, PR #3 hold.

**Done (awaiting your merge)**
- P-073: group chats no longer lose messages after a connection gap of more than 50 messages; a failed first load retries by itself. [#19](https://github.com/ShaharYani137/Kesefly/pull/19), stacked on #16. qa-tester PASS, security-guardian PASS, checks green (run 46045388387).
- P-076 step 1: after Yahoo says "too many requests", the app pauses quote requests (60 s, doubling up to 15 min), sends at most 4 at once, and never shows an old price as a fresh forced refresh. [#20](https://github.com/ShaharYani137/Kesefly/pull/20). qa-tester PASS after one fix round, security-guardian PASS, checks green (run 46045394242).
- From before: #5–#18.

**Approved / rejected since last update**
- Approved P-091 (search shows Tel Aviv matches at once, no endless spinner), P-092 (no duplicate event alerts), P-094 (Compare keeps its result offline, day cache), P-095 (faster Wikipedia answers that expire and respect language), P-096 (fewer re-renders: split language out of the app store), P-098 (a real "too many requests" message).
- Rejected P-097: duplicate of P-010 (history part added there).

**Next:** implement P-092 (after #18) and P-091. Next audit: security-guardian + product-ux.

## 2026-11-28 morning

**Still blocked locally:** the cloud run still cannot reach the npm registry, so real typecheck, lint and vitest run only on GitHub (PR #5 checks). No human replies, merges or new comments since last evening.

**Waiting for you**
1. **Merge PR #5 (PR checks) first?** **Recommendation: merge.** Seventeen checked fixes (#6–#22) are stacked on it.
2. **P-100: block fake "official" chat names on the server.** Anyone can call themselves "Kesefly Support ✔" today. A database rule would refuse hidden direction/zero-width characters, check-mark glyphs and "Kesefly" in names and group titles (except verified accounts). **Recommendation: yes**, in one migration with P-001 / P-002 / P-063. The display part (P-099) needs no approval and is queued.
3. **Still open, recommendations unchanged:** P-093 (yes), P-088 (yes), P-089 (yes), P-062 delete account (yes), P-063 (yes), P-019 (yes), P-054, P-060, P-017, P-039, P-048 (yes), P-024 (off), P-020 / P-041, P-021, P-029, PR #2 merge, PR #3 hold.

**Done (awaiting your merge)**
- P-091: adding a holding shows Tel Aviv matches at once; the Yahoo search gives up after 5 s, so no endless spinner offline. [#21](https://github.com/ShaharYani137/Kesefly/pull/21), stacked on #5. qa-tester PASS, security-guardian PASS, checks green (run 46118629043). Needs a Hebrew/English device check.
- P-092: overlapping alert checks (app start, 10-min timer, background task) no longer post the same story or move twice. [#22](https://github.com/ShaharYani137/Kesefly/pull/22), stacked on #18. qa-tester PASS, security-guardian PASS, checks green (run 46118631708).
- From before: #5–#20.

**Security**
- P-099 (medium, approved): chat shows only the display name, so a scammer can pose as "Kesefly Support ✔" or copy a group admin's name. App will always show the @username. Server part is P-100, above.

**Approved since last update**
- P-099: show @username in chat header, group senders and chat list.
- P-101: Lab numbers say "before fees, spread and tax" (cost field later).
- P-102: provident fund (gemel) deposit fee can be entered; up to 4% was rated "good".
- P-103: study fund is tax-free only for deposits within the ceiling.
- P-104: Time Machine warns when it has too few past days and stops sounding like a signal.
- P-105: Hebrew singular slips → plural forms (disclaimer, buttons, assistant).
- P-106: follow-up to #21, search rows stop jumping when Yahoo answers.
- P-009 note: quote requests need a timeout first (a hung one would also pause alert checks).

**Next:** implement P-099 (chat @username) and P-102 (gemel fee). Next audit: connectivity-engineer + qa-tester.

## 2026-11-28 evening

**Still blocked locally:** the cloud run still cannot reach the npm registry, so typecheck, lint and vitest run only on GitHub (PR #5 checks). No human replies, merges or new comments since this morning.

**Waiting for you**
1. **Merge PR #5 (PR checks) first?** **Recommendation: merge.** Nineteen checked fixes (#6–#24) are stacked on it.
2. **P-109: a keychain read error at startup signs the user out.** If iOS starts the app in the background while the phone is locked, the app can show the sign-in screen even though the session is still saved. Fix: treat a read error as "try again on unlock", never as "signed out". This touches session handling, so it needs you. **Recommendation: yes**, together with P-089 (keychain class) and P-054.
3. **P-100 (server name check) still waiting.** Now also covers look-alike letters (Cyrillic "е") and Hebrew vowel marks. **Recommendation: yes**, in one migration with P-001 / P-002 / P-063.
4. **Still open, recommendations unchanged:** P-093, P-088, P-089, P-062, P-063, P-019, P-054, P-060, P-017, P-039, P-048 (yes); P-024 (off); P-020 / P-041, P-021, P-029; PR #2 merge, PR #3 hold.

**Done (awaiting your merge)**
- P-099: chat always shows the @username next to a display name (header, group senders, chat list), and names with hidden characters, check marks, "@" or "Kesefly" are refused. [#23](https://github.com/ShaharYani137/Kesefly/pull/23), stacked on #5. qa-tester PASS, security-guardian PASS after two fixes. Checks green (run 46172817333). Needs a Hebrew/English device check.
- P-102: provident fund (gemel) deposit fee can be entered; a 4% fee is no longer "Good". [#24](https://github.com/ShaharYani137/Kesefly/pull/24), stacked on #5. qa-tester PASS. Checks green (run 46172819491).
- From before: #5–#22.

**Security**
- P-107 (medium, approved): if reading saved data fails once (corrupt value, locked keychain), the app saves empty defaults over it and the user's holdings, savings, Lab trades or AI chats are lost for good.
- P-113 (low, approved): groups still show no username, so a 2-member group named like a person looks like a 1:1 chat; old names with hidden characters still display.

**Approved since last update**
- P-107: never save over data that failed to load; retry the load.
- P-108: Lab scanner says "checked X of Y" instead of "No setups found" when data failed.
- P-110: practice trades no longer miss a stop that arrives in a late bar (wrong P&L today).
- P-111: short money format: no "$1,000K", minus sign before the currency.
- P-112: study-fund "tax-free from" date fix (Feb 29, local date) and engine tests.
- P-113: follow-ups to #23 (groups, old names).

**Next:** implement P-107 (data loss) and P-110 (practice-trade stops). Next audit: security-guardian + performance-engineer.

## 2026-11-29 morning

**Still blocked locally:** the cloud run still cannot reach the npm registry, so typecheck, lint and vitest run only on GitHub (PR #5 checks). No human replies, merges or new comments since last evening.

**Waiting for you**
1. **Merge PR #5 (PR checks) first?** **Recommendation: merge.** Twenty-one checked fixes (#6–#26) are stacked on it.
2. **P-119: should sign-out also park the new "corrupt data" recovery copies?** PR #25 keeps a copy of any saved data that can't be read, so it can be recovered. On sign-out that copy stays on the phone unparked. Nothing reads it back, so the next account can't see it, but it can overwrite it. Fix: add the 4 copy keys to the sign-out list. This changes sign-out handling, so it needs you. **Recommendation: yes**, after #25.
3. **Still open, recommendations unchanged:** P-109, P-100, P-093, P-088, P-089, P-062, P-063, P-019, P-054, P-060, P-017, P-039, P-048 (yes); P-024 (off); P-020 / P-041, P-021, P-029; PR #2 merge, PR #3 hold.

**Done (awaiting your merge)**
- P-107: a failed storage read no longer saves empty defaults over holdings, savings, Lab trades or AI chats. Edits are kept and saved after the next good load, and an account switch can't leak edits, a streaming reply or the masked key into the other account. [#25](https://github.com/ShaharYani137/Kesefly/pull/25), stacked on #5. qa-tester PASS, security-guardian PASS. Checks green (run 46235725262).
- P-110: practice trades no longer skip a stop or target that arrives in a late bar, and a limit fill bar never closes its own trade. About 10× fewer Lab saves. [#26](https://github.com/ShaharYani137/Kesefly/pull/26), stacked on #5. qa-tester FAIL, then PASS after the fix. Checks green (run 46235728629).
- From before: #5–#24.

**Security**
- P-116 (low, approved): the widgets show net worth, holdings and the practice trade even when the app PIN lock is on. Android does not hide them at all.
- P-117 (low, approved): with "share my numbers" on, Claude web search could put the user's own figures into search queries.

**Approved / rejected since last update**
- P-114 (approved): stop the AI chat history growing to several MB with stored web-search blocks.
- P-115 (rejected): duplicate of P-107.
- P-116, P-117 (approved): see Security.
- P-118 (approved): show "couldn't load your data" instead of onboarding while a load is failing.
- P-120 (approved): a limit order doesn't expire before late bars are checked.

**Next:** implement P-118 (after #25) and P-117. Confirm checks on #25 / #26. Next audit: connectivity-engineer + product-ux.

## 2026-11-29 evening

**Still blocked locally:** the cloud run still cannot reach the npm registry, so typecheck, lint and vitest run only on GitHub (PR #5 checks). No human replies, merges or new comments since this morning.

**Waiting for you**
1. **Merge PR #5 (PR checks) first?** **Recommendation: merge.** Twenty-three checked fixes (#6–#28) are stacked on it.
2. **P-131: clear the previous account's scheduled alerts on sign-out?** Practice-trade time alerts (they name the symbols) and the news/move alert task of account A keep firing after A signs out and B signs in. This changes sign-out handling, so it needs you. **Recommendation: yes**, in one change with P-119.
3. **P-119: park the "corrupt data" recovery copies on sign-out?** **Recommendation: yes**, after #25.
4. **Still open, recommendations unchanged:** P-109, P-100, P-093, P-088, P-089, P-062, P-063, P-019, P-054, P-060, P-017, P-039, P-048 (yes); P-024 (off); P-020 / P-041, P-021, P-029; PR #2 merge, PR #3 hold.

**Done (awaiting your merge)**
- P-117: Claude web search queries must not contain your salary, savings, goals or position sizes; the model searches general facts only. [#27](https://github.com/ShaharYani137/Kesefly/pull/27), stacked on #5. qa-tester PASS.
- P-118: when saved data can't be read, the app shows "Couldn't load your data" with "Try again" instead of onboarding, and alerts/widget wait for a good load. [#28](https://github.com/ShaharYani137/Kesefly/pull/28), stacked on #25. qa-tester PASS, security-guardian PASS.
- From before: #5–#26.

**Approved / rejected since last update**
- P-121 to P-125 (approved, connectivity): no duplicate alerts after a killed background run; non-Claude AI errors mid-stream no longer lose the question; badge not cleared when offline; clearer chat server errors and no duplicate group on retry; "connection problems" banner on dead Wi-Fi.
- P-126 to P-130 (approved, product-ux): IL losses also offset dividend tax; US 3.8% NIIT switch and 2026 rate breakpoints; Home goal card and checkup readable by VoiceOver/TalkBack; goal chance labelled "before inflation"; tax-saving tips state the trade-off.
- P-132 to P-134 (approved): follow-ups from the reviews of #27 and #28.

**Next:** implement P-121 (on #22) and P-122. Confirm checks on #27 / #28. Next audit: security-guardian + performance-engineer.

## 2026-11-30 morning

**Still blocked locally:** the cloud run still cannot reach the npm registry, so typecheck, lint and vitest run only on GitHub (PR #5 checks). No human replies, merges or new comments since last evening.

**Waiting for you**
1. **Merge PR #5 (PR checks) first?** **Recommendation: merge.** Twenty-five checked fixes (#6–#30) are stacked on it.
2. **P-135: cap chat message size on the server?** The 4000-character rule measures the text after trimming spaces, so anyone can store a message of "a" plus megabytes of spaces (tested: 5 MB accepted). That can freeze another user's chat list and fill the database. `add_group_members` has no member cap either. Live Supabase change, so it needs you. **Recommendation: yes**, in the same migration as P-001/P-002/P-003/P-063/P-100.
3. **P-131 + P-119: clean up the previous account on sign-out?** (scheduled alerts, recovery copies, and now the widget quote cache). **Recommendation: yes**, one change.
4. **Still open, recommendations unchanged:** P-109, P-100, P-093, P-088, P-089, P-062, P-063, P-019, P-054, P-060, P-017, P-039, P-048 (yes); P-024 (off); P-020 / P-041, P-021, P-029; PR #2 merge, PR #3 hold.

**Done (awaiting your merge)**
- P-121: a background alert run that is killed after posting no longer posts the same story, big move or chat again; runs stop cleanly after 20 s. [#29](https://github.com/ShaharYani137/Kesefly/pull/29), stacked on #22. qa-tester PASS, security-guardian PASS. Checks green (run 46369764085).
- P-122: non-Claude AI errors mid-reply no longer lose the question; cut replies are kept and marked "(Reply cut off)"; the key check times out after 15 s. [#30](https://github.com/ShaharYani137/Kesefly/pull/30), stacked on #5. qa-tester PASS, security-guardian PASS. Checks green (run 46369768506).
- From before: #5–#28.

**Security**
- P-135 (low, needs-human): see above.
- P-136 (low, approved): builds don't check that the Supabase key is really the public anon key; a pasted secret key would ship inside the APK.

**Approved / rejected since last update**
- P-136 (approved): pre-build check for the anon key and https URL.
- P-137 (approved): "out of credit" AI errors no longer say "wait and try again" (follow-up to #30).
- P-138 (approved): Live events list renders only the cards on screen.
- P-139 (approved): notification sounds at 16 kHz, about 250 KB smaller.
- Notes added to P-005, P-009 and P-119.

**Next:** implement P-136 and P-137. Next audit: connectivity-engineer + ios-specialist.

## 2026-11-30 evening

**Still blocked locally:** the cloud run still cannot reach the npm registry, so typecheck, lint and vitest run only on GitHub (PR checks). No human replies, merges or new comments since this morning. 29 agent PRs are now open and waiting.

**Waiting for you**
1. **Merge PR #5 (PR checks) first?** **Recommendation: merge.** Twenty-seven checked fixes (#6–#32) are stacked on it. If reviewing all of them is too much, tell me which areas to stop on and I'll slow down.
2. **P-135: cap chat message size on the server** (5 MB of spaces is accepted today). **Recommendation: yes**, in one migration with P-001/P-002/P-003/P-063/P-100.
3. **P-131 + P-119: clean up the previous account on sign-out?** **Recommendation: yes**, one change.
4. **Still open, recommendations unchanged:** P-109, P-100, P-093, P-088, P-089, P-062, P-063, P-019, P-054, P-060, P-017, P-039, P-048 (yes); P-024 (off); P-020 / P-041, P-021, P-029; PR #2 merge, PR #3 hold.

**Done (awaiting your merge)**
- P-136: Android and iOS builds stop before building if the Supabase key is a secret/service key or the URL isn't https; the key is never printed. [#31](https://github.com/ShaharYani137/Kesefly/pull/31), stacked on #11. qa-tester PASS, security-guardian PASS. Checks green (run 46477443668).
- P-137: out-of-credit AI errors show the provider's message instead of "wait and try again"; real rate limits unchanged. [#32](https://github.com/ShaharYani137/Kesefly/pull/32), stacked on #30. qa-tester PASS (after 2 small fixes), security-guardian PASS. Checks green (run 46477452476).
- From before: #5–#30.

**Security**
- P-145 (low, approved): the AI key field invites iPhone password autofill, so a saved website password could be sent to an AI provider by mistake.

**Approved / rejected since last update**
- P-140 (approved): Home/Stocks prices refresh on return to the app, on focus and on reconnect, with an "as of" time when old.
- P-141 (approved): the portfolio chart no longer quietly leaves out holdings whose history failed.
- P-142 (approved): Claude key check times out after 15 s instead of ~3 min.
- P-143 (approved): VoiceOver announces replies, errors and PIN progress.
- P-144 (approved): on iPhone, New chat and the assessment open as real sheets with Close.
- P-145 (approved): see Security. P-146 (approved): follow-up to #31, warn on a key with a trailing newline.

**Next:** implement P-145 and P-142. Confirm checks on #31 / #32. Next audit: security-guardian + product-ux.

## 2026-12-01 morning

**Still blocked locally:** the cloud run still cannot reach the npm registry, so typecheck, lint and vitest run only on GitHub (PR checks). No human replies, merges or new comments since last evening. 30 agent PRs are now open.

**Waiting for you**
1. **Merge PR #5 (PR checks) first?** **Recommendation: merge.** 28 checked fixes (#6–#33) are stacked on it. If that is too many to review, tell me which areas to pause and I'll slow down.
2. **P-152: changing the phone's clock skips Kesefly's auto-lock and the PIN wait.** Someone holding your unlocked phone can set the clock back and reopen the app unlocked. **Recommendation: yes** (can only lock more often), together with P-017.
3. **P-153: Face ID / fingerprint unlock accepts a face or finger added later** by someone who knows the phone passcode. **Recommendation: yes**, in one change with P-088/P-089.
4. **P-150: "Export my data" leaves out sales, dividends and pension/savings.** **Recommendation: add them** (the user's own export).
5. **Still open, recommendations unchanged:** P-135, P-131 + P-119, P-109, P-100, P-093, P-088, P-089, P-062, P-063, P-019, P-054, P-060, P-017, P-039, P-048 (yes); P-024 (off; also decide iOS backups); P-020 / P-041, P-021, P-029; PR #2 merge, PR #3 hold.

**Done (awaiting your merge)**
- P-142 + P-145: the Claude key check stops after 15 s instead of ~3 min, "busy" is no longer shown as a network error, and the key field stops offering saved passwords. [#33](https://github.com/ShaharYani137/Kesefly/pull/33), stacked on #5. qa-tester PASS, security-guardian PASS. Checks green (run 46594318692). Needs an iPhone check that passwords are no longer offered.
- From before: #5–#32.

**Security**
- P-152 (low, needs-human) and P-153 (medium, needs-human): see above. Both are app-lock bypasses for someone holding the phone.

**Approved since last update**
- P-147: the Plan forecast ignores pension/savings accounts; say so in onboarding and on Plan.
- P-148: switching currency asks before converting amounts (today ₪15,000 silently becomes $15,000).
- P-149: pension projection says "before inflation and tax" and that it is mostly a monthly allowance.
- P-151: onboarding says why Next is disabled; warns when expenses exceed income.
- P-154: follow-up to #33, a "busy" check never replaces a working key.

**Next:** implement P-149 and P-151. Next audit: connectivity-engineer + performance-engineer.

## 2026-12-01 evening

**Still blocked locally:** the cloud run still cannot reach the npm registry, so typecheck, lint and full vitest run only on GitHub (PR checks). No human replies, merges or new comments since this morning. 32 agent PRs are now open, none merged since 2026-11-14.

**Waiting for you**
1. **Merge PR #5 (PR checks) first?** **Recommendation: merge.** 30 checked fixes (#6–#35) are stacked on it. If that is too many to review, tell me which areas to pause; otherwise from tomorrow I will slow to one PR per cycle until some are merged.
2. **P-152 + P-017: app lock** (clock change skips auto-lock; PIN lockout resets on force-quit). **Recommendation: yes.**
3. **P-153: Face ID / fingerprint accepts a face or finger added later.** **Recommendation: yes**, with P-088/P-089.
4. **P-150: "Export my data" leaves out sales, dividends and pension/savings.** **Recommendation: add them.**
5. **Still open, recommendations unchanged:** P-135, P-131 + P-119, P-109, P-100, P-093, P-088, P-089, P-062, P-063, P-019, P-054, P-060, P-039, P-048 (yes); P-024 (off; also decide iOS backups); P-020 / P-041, P-021, P-029; PR #2 merge, PR #3 hold.

**Done (awaiting your merge)**
- P-149: savings cards say the projection is "before inflation and tax"; pension cards add that a pension fund pays mostly a monthly allowance. [#34](https://github.com/ShaharYani137/Kesefly/pull/34), stacked on #5. qa-tester PASS. Checks green (run 46706961638).
- P-151: onboarding says why Next is disabled and warns (in words and colour) when expenses exceed income. [#35](https://github.com/ShaharYani137/Kesefly/pull/35), stacked on #5. qa-tester PASS. Checks green (run 46706966185).
- From before: #5–#33.

**Approved since last update**
- P-155: iOS widget stops going blank after 3 days without opening the app.
- P-156: iOS widget no longer shows old prices / Friday's change as today's under a fresh "Updated" time.
- P-157: ship only the 4 Rubik font weights used (est. 1.3–2.2 MB smaller).
- P-158: Lab candle chart draws 4 paths instead of 234 nodes; smoother pinch.

**Next:** implement P-154 and P-157. Next audit: security-guardian + ios-specialist.


## 2026-12-02 morning

**Still blocked locally:** no npm registry here, so typecheck, lint and vitest run only in PR checks. No replies, merges or comments since last night. 33 agent PRs are open; as promised, this cycle opened only one.

**Waiting for you**
1. **P-159: password reset can hand someone your login (new, urgent).** "Forgot password" emails a link that puts a full session in the URL and sends it to the Supabase Site URL (default `http://localhost:3000`). On Android, any app can listen there and take over the account. Reset also doesn't work at all today. **Recommendation: yes** — switch to a 6-digit code inside the app. **Today:** check the Site URL in Supabase → Auth → URL Configuration, or hide "Forgot password" until the fix ships.
2. **Merge PR #5 (PR checks) first?** **Recommendation: merge.** 31 checked fixes are stacked on it.
3. **P-160: signing out doesn't always end the session on the server** (an expired token is sent). **Recommendation: yes** (small).
4. **P-161: practice-trade alerts keep firing for the old account after sign-out.** **Recommendation: yes**, with P-020.
5. **Still open, recommendations unchanged:** P-152, P-153, P-150, P-135, P-131 + P-119, P-109, P-100, P-093, P-088, P-089, P-062, P-063, P-019, P-054, P-060, P-039, P-048 (yes); P-024; P-020 / P-041, P-021, P-029; PR #2 merge, PR #3 hold.

**Done (awaiting your merge)**
- P-162: iPhone light mode's green "gain" text now meets the 4.5:1 contrast minimum (was 3.9–4.4). [#36](https://github.com/ShaharYani137/Kesefly/pull/36), stacked on #5. qa-tester PASS. PR checks green (typecheck, lint, vitest).
- From before: #5–#35.

**Blocked**
- P-157 (smaller font bundle): couldn't confirm the font package layout without registry access. Nothing shipped.

**Approved since last update**
- P-163: arrows and chevrons point the right way in Hebrew.
- P-164: badges and avatars stop clipping at very large text sizes.
- P-165: support iOS "Increase Contrast".

**Next:** confirm checks on #36; one PR next cycle (P-163). Next audit: connectivity-engineer + qa-tester.

## 2026-12-02 evening

**Still blocked locally:** no npm registry here, so typecheck, lint and vitest run only in PR checks. No replies, merges or comments since this morning. 34 agent PRs are open; this cycle opened one.

**Waiting for you**
1. **P-159: "Forgot password" can hand someone your login.** **Recommendation: yes** (6-digit code in the app). **Today:** check the Site URL in Supabase → Auth → URL Configuration, or hide "Forgot password".
2. **Merge PR #5 (PR checks) first?** **Recommendation: merge.** 32 checked fixes are stacked on it.
3. **P-160 + P-161: sign-out leaves the server session and Lab alerts running.** **Recommendation: yes** (both small).
4. **Still open, recommendations unchanged:** P-152, P-153, P-150, P-135, P-131 + P-119, P-109, P-100, P-093, P-088, P-089, P-062, P-063, P-019, P-054, P-060, P-017, P-039, P-048 (yes); P-024; P-020 / P-041, P-021, P-029; PR #2 merge, PR #3 hold.

**Done (awaiting your merge)**
- P-163: in Hebrew, the scanner chevron, AI helper chip arrow and leave-chat icon now point the right way. [#37](https://github.com/ShaharYani137/Kesefly/pull/37), stacked on #5. qa-tester PASS. PR checks green (run 46935988158). Needs a Hebrew check on a phone.
- P-162: [#36](https://github.com/ShaharYani137/Kesefly/pull/36) PR checks green.
- From before: #5–#35.

**Approved since last update**
- P-166: Stocks shows "−100%" loss when quotes fail (offline); show "—" instead.
- P-167: Japanese/European/UK stocks are added to totals without conversion (100 Toyota shares ≈ ₪280,000); block or show "—".
- P-168: market "opens in" countdown is wrong on daylight-saving change days.
- P-169: Lab practice Close can silently do nothing; fill at a fresh price.
- P-170 + P-171: news fetched once per source, Hebrew translations cached (fewer requests).
- P-172: chat realtime recovers when a channel drops (with P-011; security review).

**Next:** confirm checks on #37; one PR next cycle (P-166). Next audit: security-guardian + performance-engineer.

## 2026-12-03 morning

**Still blocked locally:** no npm registry here, so typecheck, lint and vitest run only in PR checks. No replies, merges or comments since last night. 35 agent PRs are open; this cycle opened one.

**Waiting for you**
1. **P-159: "Forgot password" can hand someone your login.** **Recommendation: yes** (6-digit code in the app). **Today:** check the Site URL in Supabase → Auth → URL Configuration, or hide "Forgot password".
2. **Merge PR #5 (PR checks) first?** **Recommendation: merge.** 33 checked fixes are stacked on it.
3. **P-173 (new): chat members can see when you read and whether the chat is open.** Any member, or a stranger who opens a 1:1, can read your `last_read_at`. **Recommendation: yes** (one small grant change in Supabase).
4. **P-160 + P-161 + P-174 part 1: sign-out leaves the server session, Lab alerts and 8 weeks of tip notifications with your money amounts.** **Recommendation: yes** (all small, one change).
5. **Still open, recommendations unchanged:** P-152, P-153, P-150, P-135, P-131 + P-119, P-109, P-100, P-093, P-088, P-089, P-062, P-063, P-019, P-054, P-060, P-017, P-039, P-048 (yes); P-024; P-020 / P-041, P-021, P-029; PR #2 merge, PR #3 hold.

**Done (awaiting your merge)**
- P-166: Stocks shows "—" instead of a red "₪0, −100%" when quotes fail (offline). [#38](https://github.com/ShaharYani137/Kesefly/pull/38), stacked on #5. qa-tester PASS. PR checks green (typecheck, lint, vitest; run 47052783950). Needs an airplane-mode check on a phone (EN + HE).
- From before: #5–#37.

**Security**
- P-173 (low–medium, privacy): read times visible to other chat members. Needs you.
- P-174 (low, privacy): tip notifications show debt / free-cash amounts on the lock screen and outlive sign-out.

**Approved since last update**
- P-175: portfolio and tax maths become linear for big imported histories (27.8 ms → 1.9 ms on 5,000 trades).
- P-176: an open chat room stops polling and marking messages read while the phone is locked, so those messages notify again.
- P-177: Lab candle cache drops expired data (~9 MB after a full scan).
- P-178: Home portfolio card shows "—" offline too; Stocks chart refreshes after a currency switch.
- P-174 parts 2–3 (generic notification text), with P-087.

**Next:** confirm checks on #38; one PR next cycle (P-178a or P-175). Next audit: connectivity-engineer + android-specialist.

## 2026-12-03 evening

**Still blocked locally:** no npm registry here, so typecheck, lint and vitest run only in PR checks. No replies, merges or comments since this morning. 36 agent PRs are open; this cycle opened one.

**Waiting for you**
1. **P-159: "Forgot password" can hand someone your login.** **Recommendation: yes** (6-digit code in the app). **Today:** check the Site URL in Supabase → Auth → URL Configuration, or hide "Forgot password".
2. **Merge PR #5 (PR checks) first?** **Recommendation: merge.** 34 checked fixes are stacked on it.
3. **P-173: chat members can see when you read and whether the chat is open.** **Recommendation: yes** (one small grant change in Supabase).
4. **P-160 + P-161 + P-174 part 1: sign-out leaves the server session, Lab alerts and tip notifications with your amounts.** **Recommendation: yes** (all small, one change).
5. **Still open, recommendations unchanged:** P-152, P-153, P-150, P-135, P-131 + P-119, P-109, P-100, P-093, P-088, P-089, P-062, P-063, P-019, P-054, P-060, P-017, P-039, P-048 (yes); P-024; P-020 / P-041, P-021, P-029; PR #2 merge, PR #3 hold.

**Done (awaiting your merge)**
- P-175: portfolio and tax maths now run in linear time for big imported histories (10,000 trades: grouping 47 → 0.2 ms, Israeli tax report 43 → 12 ms), with identical results. [#39](https://github.com/ShaharYani137/Kesefly/pull/39), stacked on #5. qa-tester PASS (2,000-trade equality test against the old code). PR checks green (typecheck, lint, vitest; run 47166475997).
- From before: #5–#38.

**Approved since last update**
- P-179: Claude chat keeps the part of the reply already shown when the connection drops, marked "(Reply cut off)", instead of losing it and charging again. After #30.
- P-180: Android touch targets to 48dp on helper thumbs (no overlapping taps), AI-settings pills, Show/Hide password and lock-screen Sign out. With P-014 / P-086.
- P-181: Android widget stops showing a frozen clock time as live; shows session hours instead. With P-023 / P-053.

**Next:** confirm checks on #39; one PR next cycle (P-178b or P-177). Next audit: security-guardian + product-ux.

## 2026-12-04 morning

**Still blocked locally:** there is no npm registry here, so typecheck, lint and vitest run only in PR checks. No replies, merges or comments since last night. 38 agent PRs are open; this cycle opened two.

**Waiting for you**
1. **P-182 (new): anyone can push a fake "Kesefly update" onto Android phones.** The APK is signed with the public React Native debug key, so a fake APK installs over the real app with no warning and can read the saved session, the AI key and all your money data. **Recommendation: yes, soon.** Create a private signing key, keep it as a GitHub secret, and reinstall once.
2. **P-159: "Forgot password" can hand someone your login.** **Recommendation: yes** (a 6-digit code in the app). **Today:** check the Site URL in Supabase → Auth → URL Configuration, or hide "Forgot password".
3. **Merge PR #5 (PR checks) first?** **Recommendation: merge.** 36 checked fixes are stacked on it.
4. **P-183 (new): "share my numbers" stays on when you switch AI company.** Your income, debt and holdings, plus old chat history, then go to the new company without you asking again. **Recommendation: yes** (consent per company, ask before sending an old chat).
5. **P-173, and P-160 + P-161 + P-174 part 1** (read times visible in chat; sign-out leftovers). **Recommendation: yes.**
6. **Still open, recommendations unchanged:** P-152, P-153, P-150, P-135, P-131 + P-119, P-109, P-100, P-093, P-088, P-089, P-062, P-063, P-019, P-054, P-060, P-017, P-039, P-048 (yes); P-024; P-020 / P-041, P-021, P-029; PR #2 merge, PR #3 hold.

**Done (awaiting your merge)**
- P-177: Lab and stock caches no longer grow without limit. Expired entries are dropped, the Lab cache is capped at 800 (one full scan fits, so no extra fetches) and the stock caches at 300. [#40](https://github.com/ShaharYani137/Kesefly/pull/40). qa-tester PASS (bun 6/6 new, 32/32 existing). PR checks green (typecheck, lint, vitest; run 47284269509).
- P-178b: the Stocks portfolio chart redraws after a ₪/$ switch or a rate change. [#41](https://github.com/ShaharYani137/Kesefly/pull/41). qa-tester PASS (bun 5/5). PR checks green (run 47284275164).
- From before: #5–#39.

**Security**
- P-182 (medium): public debug signing key on the release APK. Needs you.
- P-183 (low–medium, privacy): AI data-sharing consent carries over to a new provider. Needs you.
- P-184 (low): `.gitignore` misses `.env` files and keystores. Approved.

**Approved since last update**
- P-184: ignore `.env*` (except `.env.example`), `*.keystore` and `supabase/.temp/`.
- P-185: when the chat list fails to load, it shows "Try again" instead of asking an existing user to pick a new @username. Cancel added to the profile editor.
- P-186: chat search finds full names, names with apostrophes and parts of a name, and an old error clears.
- P-187: no more "Good night" as a hello at 21:00–05:00 (EN + HE).
- P-188: the day-trading lesson explains how frequent trading is taxed in Israel and the US (education, not advice).
- P-189: chat rows read "3 unread", the last message and the time to screen readers.
- P-190: the Stocks chart's screen-reader label is a readable name, not an internal key.

**Next:** one or two PRs next cycle (P-184, P-187). Next audit: connectivity-engineer + qa.

## 2026-12-04 evening

**Still blocked locally:** there is no npm registry here, so typecheck, lint and vitest run only in PR checks. No replies, merges or comments since this morning. 40 agent PRs are open; this cycle opened two.

**Waiting for you**
1. **P-182: anyone can push a fake "Kesefly update" onto Android phones** (public debug signing key). **Recommendation: yes, soon.** #42 already keeps the new keystore out of git.
2. **P-159: "Forgot password" can hand someone your login.** **Recommendation: yes.** **Today:** check the Site URL in Supabase → Auth → URL Configuration, or hide "Forgot password".
3. **Merge PR #5 (PR checks) first?** **Recommendation: merge.** 38 checked fixes are stacked on it.
4. **P-191 + P-192 (new): chat can say "Sign in again" when you are still signed in.** A refresh lost to a bad signal can burn the saved login, and any 401 is read as signed out. **Recommendation: yes**, in one branch with P-054 (retry the refresh twice within a few seconds; one forced refresh on 401). First confirm in Supabase → Auth → Sessions how long a used refresh token stays valid; our ~10 s figure is not checked against the docs.
5. **P-183: "share my numbers" stays on when you switch AI company.** **Recommendation: yes.**
6. **Still open, recommendations unchanged:** P-173; P-160 + P-161 + P-174 part 1; P-152, P-153, P-150, P-135, P-131 + P-119, P-109, P-100, P-093, P-088, P-089, P-062, P-063, P-019, P-054, P-060, P-017, P-039, P-048 (yes); P-024; P-020 / P-041, P-021, P-029; PR #2 merge, PR #3 hold.

**Done (awaiting your merge)**
- P-184: `.env` files, keystores and `supabase/.temp/` can no longer be committed by accident; `.env.example` stays tracked. [#42](https://github.com/ShaharYani137/Kesefly/pull/42). qa-tester PASS. PR checks green.
- P-187: Home says "Good evening" / "ערב טוב" until midnight and "Hi" / "היי" after, never "Good night". [#43](https://github.com/ShaharYani137/Kesefly/pull/43). qa-tester PASS (bun 2/2). PR checks green.
- From before: #5–#41.

**Security**
- P-191 (medium): a refresh lost on a bad network can end the session. Needs you.
- P-192 (low): any chat 401 is read as signed out. Needs you.

**Approved since last update**
- P-193: CSV import stops adding dividend-tax and reversal lines as extra dividend income (Tax screen was wrong).
- P-194: CSV import finds TASE shares by English name instead of making up tickers.
- P-195: CSV import reads files with a title line above the table.
- All three go on top of #13 (P-055).

**Next:** one or two PRs next cycle (P-189, P-190). Next audit: security-guardian + ios-specialist.

## 2026-12-05 morning

**Still blocked locally:** there is no npm registry here, so typecheck, lint and vitest run only in PR checks. No replies, merges or comments since last night. 42 agent PRs are open; this cycle opened two.

**Waiting for you**
1. **P-182: anyone can push a fake "Kesefly update" onto Android phones** (public debug signing key). **Recommendation: yes, soon.**
2. **P-159: "Forgot password" can hand someone your login.** **Recommendation: yes.** Check the Site URL in Supabase → Auth → URL Configuration, or hide "Forgot password".
3. **Merge PR #5 (PR checks) first?** **Recommendation: merge.** 40 checked fixes are stacked on it.
4. **P-196 (new): someone holding your unlocked phone can change your Kesefly PIN without knowing the old one.** The Change PIN screen also never re-locks if you walk away from it. **Recommendation: yes:** ask for the current PIN (with Cancel), re-lock that screen like the rest of the app, and ask for the PIN before making auto-lock longer. It can ship with P-017 and P-152.
5. **P-191 + P-192: chat can say "Sign in again" when you are still signed in.** **Recommendation: yes**, with P-054. First confirm in Supabase → Auth → Sessions how long a used refresh token stays valid.
6. **P-183: "share my numbers" stays on when you switch AI company.** **Recommendation: yes.**
7. **Still open, recommendations unchanged:** P-173; P-160 + P-161 + P-174 part 1; P-152, P-153, P-150, P-135, P-131 + P-119, P-109, P-100, P-093, P-088, P-089, P-062, P-063, P-019, P-054, P-060, P-017, P-039, P-048 (yes); P-024; P-020 / P-041, P-021, P-029; PR #2 merge, PR #3 hold.

**Done (awaiting your merge)**
- P-189: chat list rows read "3 unread messages", the last message and the time to VoiceOver/TalkBack (EN + HE); "@name" chats no longer show an "@" avatar. [#44](https://github.com/ShaharYani137/Kesefly/pull/44). qa-tester PASS (bun 7/7). PR checks green.
- P-190: the Stocks portfolio chart reads "Portfolio value chart" / "גרף שווי התיק" to screen readers instead of an internal key. [#45](https://github.com/ShaharYani137/Kesefly/pull/45). qa-tester PASS. PR checks green. Stacked on #41.
- From before: #5–#43.

**Security**
- P-196 (low–medium): PIN can be changed without the old PIN. Needs you.

**Approved since last update**
- P-197: Helper keeps your typed question if you tap Send while it is still answering; dimmed Send buttons are really disabled for screen readers.
- P-198: number rows (Lab, Tax, Compare) stack label over value at very large text sizes instead of hiding the label.
- P-199: chat input box grows with large text (about 4 lines).
- P-200: chat row label also says "Verified" when the badge shows.

**Next:** one or two PRs next cycle (P-197, P-200). Next audit: connectivity-engineer + performance-engineer.

## 2026-12-05 evening

**Still blocked locally:** there is no npm registry here, so typecheck, lint and vitest run only in PR checks. No replies, merges or comments since this morning. 44 agent PRs are open; this cycle opened two.

**Waiting for you**
1. **P-182: anyone can push a fake "Kesefly update" onto Android phones** (public debug signing key). **Recommendation: yes, soon.**
2. **P-159: "Forgot password" can hand someone your login.** **Recommendation: yes.** Check the Site URL in Supabase → Auth → URL Configuration, or hide "Forgot password".
3. **Merge PR #5 (PR checks) first?** **Recommendation: merge.** 42 checked fixes are stacked on it.
4. **P-196: someone holding your unlocked phone can change your Kesefly PIN without the old one.** **Recommendation: yes**, with P-017 and P-152.
5. **P-191 + P-192: chat can say "Sign in again" when you are still signed in.** **Recommendation: yes**, with P-054. First confirm in Supabase → Auth → Sessions how long a used refresh token stays valid.
6. **P-183: "share my numbers" stays on when you switch AI company.** **Recommendation: yes.**
7. **Still open, recommendations unchanged:** P-173; P-160 + P-161 + P-174 part 1; P-152, P-153, P-150, P-135, P-131 + P-119, P-109, P-100, P-093, P-088, P-089, P-062, P-063, P-019, P-054, P-060, P-017, P-039, P-048 (yes); P-024; P-020 / P-041, P-021, P-029; PR #2 merge, PR #3 hold.

**Done (awaiting your merge)**
- P-197: Helper keeps your typed question if you tap Send while it is still answering; dimmed Send buttons (Helper, AI chat, chat room) are really disabled, so screen readers say "dimmed". [#46](https://github.com/ShaharYani137/Kesefly/pull/46). qa-tester PASS. PR checks green.
- P-200: chat list rows also say "Verified account" / "חשבון מאומת" when the badge shows. [#47](https://github.com/ShaharYani137/Kesefly/pull/47). qa-tester PASS (bun 9/9). PR checks green. Stacked on #44.
- From before: #5–#45.

**Approved since last update**
- P-201: Israeli funds' charts and stats are wrong: the app always gets ~1 month of fund prices, so a flat day can show +100% on the 1D portfolio chart and 1-month figures are shown as yearly. Fix: cut fund data to the range and show "—" where there isn't enough history.
- P-202: holding editor shows only the newest 10 records as editable and redraws one card per keystroke (faster after big CSV imports).
- P-203: Lab journal shows the newest 50 trades with "Show more"; lighter flag icons.

**Next:** one or two PRs next cycle (P-198, P-201). Next audit: security-guardian + android-specialist.

## 2026-12-06 morning

**Still blocked locally:** there is no npm registry here, so full typecheck, lint and vitest run only in PR checks. No replies, merges or comments since last evening. 46 agent PRs are open; this cycle opened two.

**Waiting for you**
1. **P-182: anyone can push a fake "Kesefly update" onto Android phones** (public debug signing key). **Recommendation: yes, soon.**
2. **P-159: "Forgot password" can hand someone your login.** **Recommendation: yes.** Check the Site URL in Supabase → Auth → URL Configuration, or hide "Forgot password".
3. **Merge PR #5 (PR checks) first?** **Recommendation: merge.** 44 checked fixes are stacked on it.
4. **P-196: someone holding your unlocked phone can change your Kesefly PIN without the old one.** **Recommendation: yes**, with P-017 and P-152.
5. **P-191 + P-192: chat can say "Sign in again" when you are still signed in.** **Recommendation: yes**, with P-054.
6. **P-183: "share my numbers" stays on when you switch AI company.** **Recommendation: yes.**
7. **Still open, recommendations unchanged:** P-173; P-160 + P-161 + P-174 part 1; P-152, P-153, P-150, P-135, P-131 + P-119, P-109, P-100, P-093, P-088, P-089, P-062, P-063, P-019, P-054, P-060, P-017, P-039, P-048 (yes); P-024; P-020 / P-041, P-021, P-029; PR #2 merge, PR #3 hold.

**Done (awaiting your merge)**
- P-201: Israeli funds show correct charts and stats: no more "+100%" on a flat day, and "—" instead of a month shown as a year. [#49](https://github.com/ShaharYani137/Kesefly/pull/49). qa-tester PASS, security-guardian PASS. PR checks green.
- P-198: money rows (Tax, Compare, Lab) stay readable at large text sizes. [#48](https://github.com/ShaharYani137/Kesefly/pull/48). qa-tester PASS. PR checks green.
- From before: #5–#47.

**Security**
- P-204 (low, approved): a crafted `kesefly://` link from any web page or QR code can crash the app. No data exposed.
- P-205 (low, approved): a very large CSV import (about 20,000 rows) can make the saved portfolio unreadable on Android.

**Approved since last update**
- P-204, P-205 (above).
- P-206: Android text-field borders are hard to see, and fields show no focus.
- P-207: Android dialogs are purple-tinted, and Back does nothing on one-button dialogs.
- P-208: a short "Done" snackbar instead of a second dialog after a practice order or an import.
- P-209: device test of the Android keyboard gap, then a small fix.
- P-210: follow-ups to P-201 (fund move alerts, compare answer, fetch timeout).

**Next:** P-204 and P-210 next cycle. Next audit: connectivity-engineer + qa-tester.

## 2026-12-06 evening

**Still blocked locally:** there is no npm registry here, so full typecheck, lint and vitest run only in PR checks. No replies, merges or comments since this morning. 48 agent PRs are open; this cycle opened two.

**Waiting for you**
1. **P-182: anyone can push a fake "Kesefly update" onto Android phones** (public debug signing key). **Recommendation: yes, soon.**
2. **P-159: "Forgot password" can hand someone your login.** **Recommendation: yes.** Check the Site URL in Supabase → Auth → URL Configuration, or hide "Forgot password".
3. **Merge PR #5 (PR checks) first?** **Recommendation: merge.** 46 checked fixes are stacked on it.
4. **P-196: someone holding your unlocked phone can change your Kesefly PIN without the old one.** **Recommendation: yes**, with P-017 and P-152.
5. **P-191 + P-192: chat can say "Sign in again" when you are still signed in.** **Recommendation: yes**, with P-054.
6. **P-183: "share my numbers" stays on when you switch AI company.** **Recommendation: yes.**
7. **Still open, recommendations unchanged:** P-173; P-160 + P-161 + P-174 part 1; P-152, P-153, P-150, P-135, P-131 + P-119, P-109, P-100, P-093, P-088, P-089, P-062, P-063, P-019, P-054, P-060, P-017, P-039, P-048 (yes); P-024; P-020 / P-041, P-021, P-029; PR #2 merge, PR #3 hold.

**Done (awaiting your merge)**
- P-204: a crafted `kesefly://` link from a web page or QR code no longer crashes the app; bad links show "not found", and any screen error shows a calm "Something went wrong / Try again" (EN/HE). [#50](https://github.com/ShaharYani137/Kesefly/pull/50). qa-tester PASS after one fix (dollar bonds like `POL-29$I.TA` were wrongly blocked), security-guardian PASS. PR checks green.
- P-210: Israeli funds now get "big move" alerts, without a repeat alert the next morning; Maya requests time out after 12 s; the assistant's "calmer ride" and the stock-page insight no longer compare a month with a year. [#51](https://github.com/ShaharYani137/Kesefly/pull/51) (merge #49 first). qa-tester PASS after one fix, security-guardian PASS. PR checks green.
- From before: #5–#49.

**Security**
- P-216 (low, approved): two links trust what they carry: `kesefly://helper?q=…` sends a question without asking, and a chat link can set a fake chat name.

**Approved / rejected since last update**
- P-211: with 6+ chats holding new messages, the oldest are marked "notified" but never notified.
- P-212: a sale with no earlier buy (common after a partial CSV import) counts the whole sale as profit, so the tax estimate is far too high. Warn and leave it out of tax.
- P-213: on Android, a background check while the app is open can swallow chat alerts.
- P-214: reading a chat leaves the icon badge and notifications behind.
- P-215: the assistant waits up to ~24 s for news before answering; 4 s budget.
- P-216 (above). P-217 rejected (duplicate of P-009).

**Next:** P-211 and P-205 next cycle. Next audit: security-guardian + performance-engineer.

## 2026-12-07 morning

**Still blocked locally:** there is no npm registry here, so full typecheck, lint and vitest run only in PR checks. No replies, merges or comments since last evening. 50 agent PRs are open; this cycle opened two.

**Waiting for you**
1. **P-182: anyone can push a fake "Kesefly update" onto Android phones** (public debug signing key). **Recommendation: yes, soon.**
2. **P-159: "Forgot password" can hand someone your login.** **Recommendation: yes.** Check the Site URL in Supabase → Auth → URL Configuration, or hide "Forgot password".
3. **Merge PR #5 (PR checks) first?** **Recommendation: merge.** 48 checked fixes are stacked on it.
4. **P-196: someone holding your unlocked phone can change your Kesefly PIN without the old one.** **Recommendation: yes**, with P-017 and P-152.
5. **New, P-219: device-account passwords are stored with a fast hash**, so a copied phone backup could reveal a reused password. Fix needs a slower hash (maybe a small crypto library). **Recommendation: yes, low priority**, together with P-089.
6. **Still open, recommendations unchanged:** P-191 + P-192, P-183 (yes); P-173; P-160 + P-161 + P-174 part 1; P-152, P-153, P-150, P-135, P-131 + P-119, P-109, P-100, P-093, P-088, P-089, P-062, P-063, P-019, P-054, P-060, P-017, P-039, P-048 (yes); P-024; P-020 / P-041, P-021, P-029; PR #2 merge, PR #3 hold.

**Done (awaiting your merge)**
- P-211: with 6+ chats holding new messages, the oldest now alert on the next check instead of never. [#52](https://github.com/ShaharYani137/Kesefly/pull/52) (merge #29 first). qa-tester PASS, security-guardian PASS.
- P-205: a very large CSV import is refused with a clear EN/HE message instead of growing saved data past what Android can read back. [#53](https://github.com/ShaharYani137/Kesefly/pull/53). qa-tester PASS, security-guardian PASS. Needs a device look at the messages in both languages.
- From before: #5–#51.

**Security**
- P-219 (low, needs-human): above. security-guardian found nothing else new: no logging of personal data, AI key only in SecureStore and the auth header, Supabase functions check the caller.

**Approved / rejected since last update**
- P-218 (approved): the app saves its whole state on every tap or keystroke; save after a short pause and on going to background.
- P-047 scope widened: the Lab hub's 30 s quote poll also runs hidden under the ticket screen.

**Next:** P-216 and P-218 next cycle. Next audit: connectivity-engineer + ios-specialist.

## 2026-12-07 evening

**Still blocked locally:** there is no npm registry here, so full typecheck, lint and vitest run only in PR checks. No replies, merges or comments since this morning. 52 agent PRs are open; this cycle opened two.

**Waiting for you**
1. **P-182: anyone can push a fake "Kesefly update" onto Android phones** (public debug signing key). **Recommendation: yes, soon.**
2. **P-159: "Forgot password" can hand someone your login.** **Recommendation: yes.** Check the Site URL in Supabase → Auth → URL Configuration, or hide "Forgot password".
3. **Merge PR #5 (PR checks) first?** **Recommendation: merge.** 50 checked fixes are stacked on it.
4. **New, P-229: anyone can name themselves "Kesefly Support" or "Name ✅" in chat**, which looks like the real verified badge. Fix is a database rule on names (Supabase change). **Recommendation: yes**, together with P-001.
5. **P-196: someone holding your unlocked phone can change your Kesefly PIN without the old one.** **Recommendation: yes**, with P-017 and P-152.
6. **Still open, recommendations unchanged:** P-219 (yes, low priority, with P-089); P-191 + P-192, P-183 (yes); P-173; P-160 + P-161 + P-174 part 1; P-152, P-153, P-150, P-135, P-131 + P-119, P-109, P-100, P-093, P-088, P-089, P-062, P-063, P-019, P-054, P-060, P-017, P-039, P-048 (yes); P-024; P-020 / P-041, P-021, P-029; PR #2 merge, PR #3 hold.

**Done (awaiting your merge)**
- P-216: a link can no longer send a question to the assistant by itself (it fills the box; you tap Send) or show a fake chat name; hidden right-to-left trick characters are removed. [#54](https://github.com/ShaharYani137/Kesefly/pull/54). qa-tester PASS, security-guardian PASS after one fix. PR checks green. Needs a quick phone check in EN/HE.
- P-218: the app saves its data after a short pause instead of on every tap, and at once when you leave the app or switch account. [#55](https://github.com/ShaharYani137/Kesefly/pull/55) (merge #25 first). First review failed (a rare sign-out race could leave one account's data for the next); fixed, then qa-tester PASS and security-guardian PASS. PR checks green (after a small lint fix).
- From before: #5–#53.

**Security**
- P-229 (medium, needs-human): above. Existed before; found in the P-216 review.
- P-230 (low, approved): a crafted chat link id is not checked before it goes into a server query. Server rules still limit what comes back.

**Approved since last update**
- P-220: a quick double tap on Send in the AI chat runs two paid requests.
- P-221: the widget asks Yahoo for fresh prices on every app switch, which can trigger rate limits.
- P-222: a valid AI key shows "not valid" during a provider outage, and is tried at a second company.
- P-223: alerts look "on" when the phone blocks background refresh; show a short note.
- P-224, P-225, P-226: VoiceOver fixes for chat messages, Lab charts and the +/− steppers.
- P-227: sign-up fields can hide under the keyboard on small iPhones (layout only).
- P-228: the iPhone widget build may install without its App Group; check and sign it in the build.

**Next:** P-220 and P-222 next cycle. Next audit: security-guardian + android-specialist.

## 2026-12-08 morning

**Still blocked locally:** no npm registry here, so full typecheck, lint and vitest run only in PR checks. No replies, merges or comments since last evening; `main` has not moved since 2026-11-21. 54 agent PRs are open.

**Waiting for you**
1. **P-182: anyone can push a fake "Kesefly update" onto Android phones** (public debug signing key). **Recommendation: yes, soon.**
2. **P-159: "Forgot password" can hand someone your login.** **Recommendation: yes.** Check the Site URL in Supabase → Auth → URL Configuration, or hide "Forgot password".
3. **Merge PR #5 (PR checks) first?** **Recommendation: merge.** 52 checked fixes are stacked on it.
4. **New, P-236: "Delete all data" keeps your AI chats and notes, practice trades and price cache, and tells cloud users their data is "only on this device".** Wipe those too (the AI key stays unless you choose) and fix the text? **Recommendation: yes.**
5. **P-229: anyone can name themselves "Kesefly Support" or "Name ✅" in chat.** **Recommendation: yes**, with P-001.
6. **P-196: someone holding your unlocked phone can change your PIN without the old one.** **Recommendation: yes**, with P-017 and P-152.
7. **Are tablets and foldables a target?** Android 16 will open Kesefly in landscape there (P-232, approved as a layout-only fix). Say "no" and we drop it.
8. **Still open, recommendations unchanged:** P-219; P-191 + P-192, P-183; P-173; P-160 + P-161 + P-174 part 1; P-152, P-153, P-150, P-135, P-131 + P-119, P-109, P-100, P-093, P-088, P-089, P-062, P-063, P-019, P-054, P-060, P-017, P-039, P-048 (yes); P-024; P-020 / P-041, P-021, P-029; PR #2 merge, PR #3 hold.

**Done (awaiting your merge)**
- P-220: a quick double tap on Send in the AI chat no longer runs (and pays for) two requests. [#56](https://github.com/ShaharYani137/Kesefly/pull/56). qa-tester PASS.
- P-222: when an AI company is busy or down, the app says "key not checked, try later" instead of "key not valid", and stops instead of sending your key to the next company. [#57](https://github.com/ShaharYani137/Kesefly/pull/57) (merge #33 first). qa-tester PASS, security-guardian PASS. Quick EN/HE look at AI settings needed.
- From before: #5–#55.

**Security**
- P-235 (low, approved): "Delete all data" leaves weekly tips with your amounts scheduled on the lock screen for up to 8 weeks.
- P-236 (medium, needs-human): above.

**Approved since last update**
- P-231: Android switches are hard to see (off state almost invisible); use Material 3 switches.
- P-232: layouts for Android 16 tablets and foldables (see question 7).
- P-233: Android widget reads backwards in Hebrew with TalkBack.
- P-234: every APK is "version 1", so an old APK can install over a new one; number builds from CI.
- P-235: above.

**Next:** P-235 and P-230 next cycle. Next audit: connectivity-engineer + product-ux.

## 2026-12-08 evening

**Still blocked locally:** no npm registry here, so full typecheck, lint and vitest run only in PR checks. No replies, merges or comments since this morning; `main` has not moved since 2026-11-21. 56 agent PRs are open. PR checks on #56 and #57 are green.

**Waiting for you**
1. **New, P-237: after you sign out or switch accounts on a slow network, the next account can end up using the previous account's login in chat.** A late token refresh writes the old session back. **Recommendation: yes**, fix with P-054 and P-160.
2. **P-182: anyone can push a fake "Kesefly update" onto Android phones** (public debug signing key). **Recommendation: yes, soon.**
3. **P-159: "Forgot password" can hand someone your login.** **Recommendation: yes.** Check the Site URL in Supabase → Auth → URL Configuration, or hide "Forgot password".
4. **Merge PR #5 (PR checks) first?** **Recommendation: merge.** 54 checked fixes are stacked on it.
5. **New, P-238: "Sign out" does nothing on a stalled network** (it waits for the server before clearing the phone). Clear the phone first, tell the server in the background? **Recommendation: yes**, with P-237.
6. **P-236: "Delete all data" keeps AI chats, practice trades and price cache, and says "only on this device" to cloud users.** **Recommendation: yes.**
7. **P-229: anyone can name themselves "Kesefly Support" or "Name ✅" in chat.** **Recommendation: yes**, with P-001.
8. **P-196: someone holding your unlocked phone can change your PIN without the old one.** **Recommendation: yes**, with P-017 and P-152.
9. **Are tablets and foldables a target?** (P-232). Say "no" and we drop it.
10. **Still open, recommendations unchanged:** P-219; P-191 + P-192, P-183; P-173; P-160 + P-161 + P-174 part 1; P-152, P-153, P-150, P-135, P-131 + P-119, P-109, P-100, P-093, P-088, P-089, P-062, P-063, P-019, P-054, P-060, P-017, P-039, P-048 (yes); P-024; P-020 / P-041, P-021, P-029; PR #2 merge, PR #3 hold.

**Done (awaiting your merge)**
- P-235: "Delete all data" now also cancels weekly tips (which show your amounts) and Lab alerts already scheduled on the phone. [#58](https://github.com/ShaharYani137/Kesefly/pull/58). qa-tester PASS (after one fix: Settings sound previews no longer get cancelled).
- P-230: a crafted chat link can no longer slip extra filters into chat requests; bad chat ids are refused before anything is sent. [#59](https://github.com/ShaharYani137/Kesefly/pull/59). qa-tester PASS, security-guardian PASS.
- From before: #5–#57.

**Security**
- P-237 (medium, needs-human) and P-238 (low, needs-human): above.
- P-239 (low, approved): an alert check running during sign-out can leave the old account's alert history for the next account and post its alerts after sign-out.
- P-244 (low, approved): chat live updates still accept an unchecked chat id (no data exposure; consistency with #59).

**Approved since last update**
- P-239: above.
- P-240: the home-screen widget can show an older snapshot when two updates finish out of order.
- P-241: removing a holding, savings account or goal asks first (today one tap deletes sales history used by Tax).
- P-242: stock page keeps your position, Edit and Remove when the price can't load, with a Retry button.
- P-243: monthly-investing lesson adds the lump-sum fact (investing a lump sum at once did better about two-thirds of the time, per Vanguard).
- P-244, P-245: small follow-ups to #59 and #58.

**Next:** P-241 and P-239 next cycle. Next audit: security-guardian + performance-engineer.

## 2026-12-09 morning

**Still blocked locally:** no npm registry here, so full typecheck, lint and vitest run only in PR checks. No replies, merges or comments since last evening; `main` has not moved since 2026-11-21. 58 agent PRs are open. PR checks on #58 and #59 are green.

**Waiting for you**
1. **P-237: after sign-out or account switch on a slow network, the next account can use the previous account's chat login.** **Recommendation: yes**, with P-238 (sign-out clears the phone first; now also parks the account before the server call), P-054 and P-160.
2. **P-182: anyone can push a fake "Kesefly update" onto Android phones** (public debug signing key). **Recommendation: yes, soon.**
3. **P-159: "Forgot password" can hand someone your login.** **Recommendation: yes.** Check Site URL in Supabase → Auth → URL Configuration, or hide "Forgot password".
4. **Merge PR #5 (PR checks) first?** **Recommendation: merge.** 56 checked fixes are stacked on it.
5. **P-021 (raised again today): the AI key "auto" setting sends an unrecognised key to up to three AI companies.** Try at most one, and ask when the key format is unclear? **Recommendation: yes.**
6. **P-236: "Delete all data" keeps AI chats, practice trades and price cache, and says "only on this device" to cloud users.** **Recommendation: yes.**
7. **P-229 + P-001: anyone can name themselves "Kesefly Support" or "Name ✅" in chat.** **Recommendation: yes.**
8. **P-196: someone holding your unlocked phone can change your PIN without the old one.** **Recommendation: yes**, with P-017 and P-152.
9. **Are tablets and foldables a target?** (P-232). Say "no" and we drop it.
10. **Still open, recommendations unchanged:** P-219; P-191 + P-192, P-183; P-173; P-160 + P-161 + P-174 part 1; P-152, P-153, P-150, P-135, P-131 + P-119, P-109, P-100, P-093, P-088, P-089, P-062, P-063, P-019, P-054, P-060, P-017, P-039, P-048 (yes); P-024; P-020 / P-041, P-029; PR #2 merge, PR #3 hold.

**Done (awaiting your merge)**
- P-241: removing a holding, savings/pension account or the goal now asks first and says what will be lost (e.g. "3 purchases, 1 sale; your Tax page will change"), EN/HE. [#60](https://github.com/ShaharYani137/Kesefly/pull/60). qa-tester PASS. Needs a Hebrew check on a phone.
- P-239: an alert check running during sign-out no longer posts the old account's alerts or leaves its alert history for the next account. [#61](https://github.com/ShaharYani137/Kesefly/pull/61). qa-tester PASS, security-guardian PASS.
- From before: #5–#59.

**Security**
- Audit of main found one new issue, already covered by P-021 (above). Logging, clipboard, Android permissions, lockfile and Supabase functions checked clean.
- P-250 (low, approved): chat alert marks are shared between accounts on one phone.

**Approved / rejected since last update**
- Approved P-248: the "live" pulse dots on Home keep animating every frame on every tab (battery); run only while Home is visible.
- Approved P-249: opening a stock page re-downloads prices for every holding; reuse recent prices for the others.
- Approved P-250: above.
- Rejected P-246, P-247, P-251: duplicates of P-021, P-005 and P-020 (details added there).

**Next:** P-248 and P-245 next cycle. Next audit: connectivity-engineer + ios-specialist.

## 2026-12-09 evening

**Good news:** the npm registry works here now, so typecheck, tests and lint ran locally this cycle (all green on `main`: tsc 0 errors, 52 tests, lint clean). No replies, merges or comments since this morning; `main` has not moved since 2026-11-21. 60 agent PRs are open.

**Waiting for you**
1. **P-237: after sign-out or account switch on a slow network, the next account can use the previous account's chat login.** **Recommendation: yes**, with P-238, P-054 and P-160.
2. **P-182: anyone can push a fake "Kesefly update" onto Android phones** (public debug signing key). **Recommendation: yes, soon.**
3. **P-159: "Forgot password" can hand someone your login.** **Recommendation: yes.** Check Site URL in Supabase → Auth → URL Configuration, or hide "Forgot password".
4. **Merge PR #5 (PR checks) first?** **Recommendation: merge.** 58 checked fixes are stacked on it.
5. **P-021: the AI key "auto" setting sends an unrecognised key to up to three AI companies.** **Recommendation: yes.**
6. **P-236: "Delete all data" keeps AI chats, practice trades and price cache, and says "only on this device" to cloud users.** **Recommendation: yes.**
7. **P-229 + P-001: anyone can name themselves "Kesefly Support" or "Name ✅" in chat.** **Recommendation: yes.**
8. **P-196: someone holding your unlocked phone can change your PIN without the old one.** **Recommendation: yes**, with P-017 and P-152.
9. **Are tablets and foldables a target?** (P-232). Say "no" and we drop it.
10. **Still open, recommendations unchanged:** P-219; P-191 + P-192, P-183; P-173; P-160 + P-161 + P-174 part 1; P-152, P-153, P-150, P-135, P-131 + P-119, P-109, P-100, P-093, P-088, P-089, P-062, P-063, P-019, P-054, P-060, P-017, P-039, P-048 (yes); P-024; P-020 / P-041, P-029; PR #2 merge, PR #3 hold.

**Done (awaiting your merge)**
- P-248: the "live" dot on Home stops animating when you are on another tab, in the background, or with Reduce Motion on (battery). [#62](https://github.com/ShaharYani137/Kesefly/pull/62). qa-tester PASS. Needs a quick phone check.
- P-250: chat alert marks are now kept per account, so one account's marks no longer hide another's alerts on a shared phone. [#63](https://github.com/ShaharYani137/Kesefly/pull/63). qa-tester PASS, security-guardian PASS. Merging after #61 may need a one-line import merge.
- From before: #5–#61.

**Security**
- New, P-257 (low-medium, approved): after sign-out the home-screen widget can keep showing the previous account's portfolio (shares, cost, value) until the app runs again. Fix: wipe the widget on account switch, without touching sign-in code.
- Review of P-250 also found a chat-marks write race on sign-out; already fixed by P-239 in #61.

**Approved / rejected since last update**
- Approved P-253: editors (holding, goal, finances, savings) lose unsaved edits on Back or swipe with no warning; ask "Discard changes?".
- Approved P-254: Israeli funds use up the stock-news slots and send empty Yahoo searches; skip them.
- Approved P-255: a chat room opened and closed during a token refresh can leave a live channel on the server; skip the late join.
- Approved P-256 (folded into P-007): an old chat-list reply can reset the unread count and app badge.
- Approved P-257: above.
- Rejected P-252: duplicate of P-241 (#60).

**Next:** P-257 and P-254 next cycle (P-245 waits for #58). Next audit: security-guardian + android-specialist.

## 2026-12-10 morning

No replies, merges or comments since last evening; `main` has not moved since 2026-11-21. 62 agent PRs are open. Checks ran locally on `main` (tsc 0 errors, 52 tests). Note: `npm ci` fails on `main` because `package-lock.json` is out of sync with `package.json` (typescript 5.9.3 missing); PR #5's check uses `npm ci`, so the lockfile should be refreshed when #5 merges.

**Waiting for you**
1. **P-237: after sign-out or account switch on a slow network, the next account can use the previous account's chat login.** **Recommendation: yes**, with P-238, P-054 and P-160.
2. **P-182: anyone can push a fake "Kesefly update" onto Android phones** (public debug signing key). **Recommendation: yes, soon.**
3. **P-159: "Forgot password" can hand someone your login.** **Recommendation: yes.** Check Site URL in Supabase → Auth → URL Configuration, or hide "Forgot password".
4. **Merge PR #5 (PR checks) first?** **Recommendation: merge.** 60 checked fixes are stacked on it.
5. **P-021: the AI key "auto" setting sends an unrecognised key to up to three AI companies.** **Recommendation: yes.**
6. **P-236: "Delete all data" keeps AI chats, practice trades and price cache, and says "only on this device" to cloud users.** **Recommendation: yes.**
7. **P-229 + P-001: anyone can name themselves "Kesefly Support" or "Name ✅" in chat.** **Recommendation: yes.**
8. **P-196: someone holding your unlocked phone can change your PIN without the old one.** **Recommendation: yes**, with P-017 and P-152.
9. **P-024 (backups), now wider:** Android/iOS backups also carry AI chats, memory notes, your name and interests, and every signed-out account's copy. Keep backups on, or turn them off? **Recommendation: off for Android (`allowBackup: false`)**, and say so in the privacy text.
10. **Are tablets and foldables a target?** (P-232). Say "no" and we drop it.
11. **Optional:** turn on Dependabot alerts in GitHub Settings → Code security (pairs with P-258).
12. **Still open, recommendations unchanged:** P-219; P-191 + P-192, P-183; P-173; P-160 + P-161 + P-174 part 1; P-152, P-153, P-150, P-135, P-131 + P-119, P-109, P-100, P-093, P-088, P-089, P-062, P-063, P-019, P-054, P-060, P-017, P-039, P-048 (yes); P-020 / P-041, P-029; PR #2 merge, PR #3 hold.

**Done (awaiting your merge)**
- P-257: signing out or switching accounts now clears the home-screen widget (iOS and Android), so it no longer shows the previous account's shares and value; late background syncs can't bring them back. [#64](https://github.com/ShaharYani137/Kesefly/pull/64). qa-tester PASS, security-guardian PASS. Needs a phone check (sign out, kill the app, look at the widget).
- P-254: Israeli funds no longer use up the stock-news slots or send empty searches (with your fund numbers) to Yahoo. [#65](https://github.com/ShaharYani137/Kesefly/pull/65). qa-tester PASS, security-guardian PASS.
- From before: #5–#63.

**Security**
- Audit (dependencies, AI/Lab storage, CSV import and export, workflows): no new app risk. `npm audit` shows 17 advisories (1 critical, 2 high), all in build/dev tools, none reach the app. New P-258 (low, approved): add Dependabot so they and the pinned CI actions get update PRs.
- Backup finding added to P-024 (item 9 above).

**Approved / rejected since last update**
- Approved P-258: Dependabot config (no major upgrades).
- Approved P-259: AI chat and Helper text boxes stay one line on Android; let them grow.
- Approved P-260: AI chat is hard to follow with TalkBack/VoiceOver (no speaker, delete only by long press).
- Approved P-261: build the Android app on PRs that touch native config (after #5 and #11).
- Approved P-262: Android "New chat" as an M3 floating button (low priority).
- Added to P-084 and P-034 (Android Back in AI chat, AI composer direction).

**Next:** P-259 and P-253 next cycle. Next audit: connectivity-engineer + performance-engineer.

## 2026-12-10 evening

No replies, merges or comments since this morning; `main` has not moved since 2026-11-21. 64 agent PRs are open. GitHub started no PR check run for #64–#67 (the last runs were for #62/#63 on 2026-12-09), so this cycle's checks ran locally (tsc, vitest, expo lint) on each branch.

**Waiting for you**
1. **P-237: after sign-out or account switch on a slow network, the next account can use the previous account's chat login.** **Recommendation: yes**, with P-238, P-054 and P-160.
2. **P-182: anyone can push a fake "Kesefly update" onto Android phones** (public debug signing key). **Recommendation: yes, soon.**
3. **P-159: "Forgot password" can hand someone your login.** **Recommendation: yes.**
4. **Merge PR #5 (PR checks) first?** **Recommendation: merge.** 62 checked fixes are stacked behind it.
5. **P-021: the AI key "auto" setting sends an unrecognised key to up to three AI companies.** **Recommendation: yes.**
6. **P-236: "Delete all data" keeps AI chats, practice trades and price cache.** **Recommendation: yes.**
7. **P-229 + P-001: anyone can name themselves "Kesefly Support" or "Name ✅" in chat.** **Recommendation: yes.**
8. **P-196: someone holding your unlocked phone can change your PIN without the old one.** **Recommendation: yes**, with P-017 and P-152.
9. **P-024: phone backups carry holdings, AI chats, memory notes and parked accounts.** **Recommendation: off for Android (`allowBackup: false`)**, and say so in the privacy text.
10. **Tablets and foldables a target?** (P-232). Say "no" and we drop it.
11. **Still open, recommendations unchanged:** P-219; P-191 + P-192, P-183; P-173; P-160 + P-161 + P-174 part 1; P-152, P-153, P-150, P-135, P-131 + P-119, P-109, P-100, P-093, P-088, P-089, P-062, P-063, P-019, P-054, P-060, P-017, P-039, P-048 (yes); P-020 / P-041, P-029; PR #2 merge, PR #3 hold.

**Done (awaiting your merge)**
- P-253: the holding, goal, finances and savings editors now ask "Discard changes?" before Back, iOS edge swipe or Android Back throws away edits; Save and Remove are never blocked. [#67](https://github.com/ShaharYani137/Kesefly/pull/67). qa-tester PASS. Needs a phone check (swipe and Back in each editor, Hebrew).
- P-259: AI chat and Helper text boxes grow with long questions on Android instead of scrolling inside one line. [#66](https://github.com/ShaharYani137/Kesefly/pull/66). qa-tester PASS.
- From before: #5–#65.

**Security**
- No new security findings this cycle (connectivity and performance audits).

**Approved / rejected since last update**
- Approved P-263: Helper "my portfolio" answer says when some holdings have no price, instead of a wrong total and concentration warning.
- Approved P-264: Lab ATR stop shows loading / "couldn't load" + Retry, not "Not enough bars".
- Approved P-265: Lab hub stops doubling the monitor's forced quotes and stops in the background.
- Approved P-266: Lab scanner stops when you leave it.
- Approved P-267: Android skips the widget refresh (≈17 requests) when no widget is placed.
- Approved P-268 (low priority, medium risk): replace the 573 KB Anthropic SDK (11% of the app's JS) with a small streaming client.
- Approved P-269: discard-dialog hardening and Hebrew label check (after #67).
- P-157 unblocked with a measurement: unused font weights are ~2.07 MB of every build.

**Next:** P-263 and P-264 next cycle. Next audit: security-guardian + qa-tester.
