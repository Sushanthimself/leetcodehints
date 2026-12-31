# LeetCode Hints

![Users](https://img.shields.io/endpoint?url=https%3A%2F%2Fleetcodehints.vercel.app%2Fapi%2Fstats%3Fbadge%3Dusers)
![Live now](https://img.shields.io/endpoint?url=https%3A%2F%2Fleetcodehints.vercel.app%2Fapi%2Fstats%3Fbadge%3Dlive)

A LeetCode coach for Chrome that remembers how you get stuck.

- **Remembers your mistakes.** See which mistakes you repeat and a habit to fix each one. Before a problem with the same trap, it warns you.
- **Brings problems back.** The more help you needed, the sooner a problem returns for review. Old hints are hidden, so it is a real test.
- **Hints that build up.** Open one at a time: a question first, then the idea, then the steps. "Go deeper" explains any hint further.
- **Check my code.** Get a nudge about your own mistake, with the line or an input to try. It never writes the fix.
- **Solution as a last resort**, in the language you are using.
- **Stays out of the way.** A small card you can drag or shrink. It keeps your hints when you switch tabs or refresh.

## Installation

1. Download or clone this repository.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and choose the **`extension`** folder.
4. Open any LeetCode problem and click **Hints** in the corner, or press `Ctrl+B` (`Cmd+B` on Mac).

## How it works

```
extension/   Chrome extension (Manifest V3, plain JavaScript, no build step)
api/         Vercel functions, one file per endpoint
lib/         Shared server code
site/        Website: Next.js, exported as static files (home, privacy policy, admin page)
test/        Unit tests and a stand-in LeetCode page
scripts/     Local server, AI quality tests, packaging
```

**One AI call per problem.** The first time anyone opens a problem, Gemini solves it and writes the whole set of hints in one structured reply. The server checks the result (complete, no code, early hints do not name the technique), then stores it in Redis for everyone. Later visitors use no AI at all.

**The memory stays on the device.** Each code check is sorted into one of 16 mistake types, so the same slip can be counted across different problems. A mistake seen in two of the last ten checked problems becomes a pattern. If a label is wrong, "That's not it" removes it. The logic is in [`extension/src/memory.js`](extension/src/memory.js).

| Help needed to solve it | Comes back after |
|---|---|
| Opened the solution | 2 days |
| 3 or more hints | 3 days |
| 1 or 2 hints | 7 days |
| None | 21 days, or double the last gap when solved again, up to 180 |

**The cache cannot be poisoned.** Each entry is filed under a hash of everything that went into the prompt, so altered input only affects the person who sent it. Page text that differs slightly can share a default set of hints, but only after three networks send the same text within a day.

**Limits without accounts.** The server gives each install a random signed ID. Daily limits apply per install and per network. Every AI call, retries included, counts towards one daily cap (`AI_CALLS_PER_DAY`, 500 by default).

| Endpoint | Purpose |
|---|---|
| `POST /api/register` | Creates an anonymous install ID |
| `POST /api/pack` | All hints for a problem |
| `POST /api/check` | Reviews the user's code |
| `POST /api/solution` | Solution in one language |
| `POST /api/event` | Usage counts and the "live now" signal |
| `POST /api/forget` | Deletes the install's activity |
| `GET /api/stats` | Public totals and README badges |
| `GET /api/admin` | Per-install activity, password protected |
| `POST /api/hint` | Old endpoint for extension versions up to 2.x |

## Running it

```bash
npm install && npm install --prefix site
```

```bash
cp .env.example .env
```

Fill in `.env`, then:

| Command | What it does |
|---|---|
| `npm test` | Unit tests. No network or keys needed |
| `npm run dev:site` | Website on `localhost:3200`, updating as you edit. It uses the API from `npm run dev` |
| `npm run build` | Builds the website into `site/out` |
| `npm run dev` | API and the built website on `localhost:3210`, with data kept in memory |
| `npm run backup` | Saves the database to a private file in `backups/` |
| `npm run backup:check` | Restores the newest backup under a throwaway name, compares it, then cleans up |
| `npm run check:redis` | Confirms your Redis database works, then cleans up after itself |
| `npm run eval:packs` | Writes hints for 10 problems with the real AI and reports faults |
| `npm run eval:mistakes` | Measures whether code checks name the right mistake |
| `npm run package` | Builds the Chrome Web Store zip in `dist/` |

With `npm run dev` running, open `http://localhost:3210/problems/two-sum/?scenario=normal` to see the card on a stand-in page. Other scenarios: `slow`, `error`, `limit`, `correct`, `long`. Add `&light` for the light theme.

## Privacy

Your code is sent only when you press **Check my code**, and we do not store it. Google's Gemini reads it for the review, and on the free tier Google may use it to improve its products, so do not check private code. Your mistake history and review dates never leave your device. There are no accounts, names or emails. "Delete history" in the card also deletes your activity counts from the server. See the [privacy policy](https://leetcodehints.vercel.app/privacy).

## Security

Please report problems privately, as described in [SECURITY.md](SECURITY.md).

## License

MIT. Not affiliated with LeetCode. Some animations are adapted from the [Subframe Motion Library](https://www.subframe.com/motion); credits are in [`extension/NOTICES.txt`](extension/NOTICES.txt).
