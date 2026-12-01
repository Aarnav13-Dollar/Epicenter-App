# Running the demo

## Start it

```
cd ~/Desktop/Epicenter-Architecture/Epicenter-Architecture
pnpm demo
```

Wait for **READY** (about a minute). Then open **http://localhost:3100** (not 3000).

Leave that window open. Ctrl+C stops the demo. If you need to restart in a hurry, `pnpm demo --quick` skips the build when no code has changed, and is ready in about 35 seconds.

**Never demo from `pnpm dev`.** It compiles each page the first time you open it, so pages that were fast in rehearsal can stall.

What the command does: checks the port, charger and database; builds for production in its own folder (so an open `pnpm dev` can't disturb it); keeps the laptop awake; then opens every demo page as every role. It prints READY only if every page loaded without an error. Otherwise it prints **NOT READY** and the reason.

## Logins

READY prints the logins. The parent and Epicenter admin passwords are read from `.demo-logins.json` on this laptop, which git ignores. Lakshmi, Aniruddh, Saanvi and Dhruv keep your own passwords, which are not stored anywhere.

To have the warm-up open the real demo students too, add their passwords to that file:

```
{ "aniruddh.kulkarni@indusdemo.test": "your password", ... }
```

Without them, warm-up uses test accounts for those roles. Same pages and code, different student.

| Role | Email |
|---|---|
| Counsellor | l.venkataraman@indusdemo.test |
| Student, Grade 11 | aniruddh.kulkarni@indusdemo.test |
| Student, mid-way | saanvi.krishnamurthy@indusdemo.test |
| Student, submitted | dhruv.nambiar@indusdemo.test |
| Parent | parent.kulkarni@indusdemo.test |
| Epicenter admin | epicenter.admin@indusdemo.test |

Use one Chrome profile per role, logged in beforehand. What to show and say: `docs/DEMO_SCRIPT_STAGE15.md`.

## Two minutes before

- [ ] **Charger plugged in, lid open.** On battery this laptop sleeps after one idle minute, and nothing can stop it sleeping with the lid shut.
- [ ] Wi-Fi connected. The database is in Singapore; without internet nothing loads. Have a phone hotspot ready.
- [ ] `pnpm demo` says READY.
- [ ] Chrome extensions off in all four profiles (an ad blocker or password manager can break pages).
- [ ] Notifications off: Focus, Do Not Disturb.
- [ ] Zoom at 100% (Cmd+0) in every window.
- [ ] Close other apps, above all Docker, video calls you aren't using, and any `pnpm dev`.
- [ ] Log in to all four profiles and click through once.

## If something goes wrong

- **An error card appears:** press **Try again**. It reloads that page. Nothing typed elsewhere is lost.
- **A save says it couldn't reach the server:** your text is still there. Press Save again.
- **AI says it is unavailable:** expected on the free Gemini tier (20 requests a day). Everything already generated still shows. Don't press Clean up, Rebuild or Refresh live unless billing is on.
- **"Please sign in again" while the Wi-Fi is down:** it means the connection, not your login. Reconnect and retry.
- **The roadmap draft says "Built from rules":** expected. It appears at once; a tailored version is offered beside it if Gemini answers.
- **The whole thing is stuck:** Ctrl+C, then `pnpm demo --quick`.

## Checking it yourself

With the demo running:

```
cd tests/e2e
npx playwright test demo.spec.ts                               # one walk, about a minute
npx playwright test demo.spec.ts --repeat-each=20 --workers=1  # the soak
```

Uses test accounts only. The demo students are never touched.
