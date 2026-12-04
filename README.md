# 😊 Sanity: messaging without doomscrolling

A free, open-source Chrome extension. It keeps the people in your life one click away and hides the feeds that eat your time.

*Keep the connection. Lose the addiction.*

- Free forever
- Open source (MIT)
- No tracking or analytics
- No accounts, no servers, no network requests of its own
- No subscriptions or ads
- Messaging without doomscrolling

> Sanity protects communication, not consumption.

Sanity is an independent project. It is not affiliated with, endorsed by, or connected to Instagram, Meta, TikTok, Google, YouTube, Spotify, WhatsApp, Microsoft, or DuckDuckGo.

## Screenshots

These come from the extension running on mock pages in `tests/fixtures`. No real accounts, names or photos are used.

| Chat: Reel and profile pictures covered, friends' photos visible | YouTube Shorts page |
|---|---|
| ![Chat with a covered Reel and smiley profile pictures](docs/screenshots/chat-covers.png) | ![YouTube Shorts page covered](docs/screenshots/shorts-blocked.png) |

![YouTube home: Shorts covered, normal videos visible](docs/screenshots/youtube-home.png)

Every covered item shows a calm card with a short, kind line. The lines rotate, so there is always something worth reading.

## What it covers

| Where | Visible | Covered |
|---|---|---|
| **Instagram** | Direct messages, text, emoji, story replies (text), photos and videos friends send, one-time photos and videos, voice notes, login pages, notifications and follow requests | Feed, Reels, Explore, Stories, profiles, search. Reels, posts and story thumbnails shared in a chat, hidden by their link as soon as they appear. Profile pictures (a smiley instead). |
| **TikTok** | Messages, sign-in pages | Feed, videos, profiles, search. TikToks shared in chats and search results. |
| **YouTube** | Everything except Shorts: home, videos, search, subscriptions, playlists, comments | `/shorts` pages, Shorts cards, Shorts shelves, the Shorts entry in the sidebar |
| **YouTube Music** | Music playing, the player controls, the song list | Every thumbnail and album picture. The music video picture (the sound keeps playing). |
| **Spotify (web)** | Music playing, the player controls, the song list | Album, playlist and artist pictures, and looping video (Canvas) |
| **WhatsApp (web)** | Chats and text | Reels, posts, YouTube Shorts and TikToks that arrive as links or link previews, hidden as soon as they appear. Profile pictures (a smiley instead). |
| **Google, Bing, DuckDuckGo** | Ordinary results | Results that link to Reels, Shorts, TikToks, posts or stories, or to a blocked website. Explicit searches, explicit results and explicit pictures show the cover. Results and pictures stay hidden until they are checked. On Images pages, a picture that can't be checked is covered too. |
| **Every site** | Everything you don't block | Websites and keywords you add to your block list, adult websites and adult words (when the adult filter is on), and focus websites during a focus session |

Anything Sanity doesn't recognise is covered. A covered item can't be clicked, and there is no "reveal" button.

Sanity is built to leave alone audio, and the photos and videos people send you. It covers those only when they are a shared Reel, Short, TikTok or post.

## Install (step by step)

You don't need to be a developer. You only need Chrome on a computer.

1. Click the green **Code** button at the top of this page and choose **Download ZIP** (or clone with `git clone https://github.com/Kivitas/sanity.git`).
2. Unzip the file. You get a folder with `manifest.json` at its top level. That folder is the extension.
3. In Chrome, type `chrome://extensions` in the address bar and press Enter.
4. Turn on **Developer mode** (switch in the top right).
5. Click **Load unpacked**.
6. Select the folder that contains **`manifest.json`** (the top folder you unzipped or cloned). Click **Select Folder**.
7. Pin Sanity: click the puzzle icon in Chrome's toolbar, then the pin next to Sanity.
8. Open <https://www.instagram.com/direct/inbox/>.

> **Which folder?** The one with `manifest.json` directly inside it. Not a folder inside it, and not the zip file.

For a shorter guide, see [INSTALL.md](INSTALL.md).

### Packed `.crx` file (optional)

`sanity.crx` in this repo is a packed build of version 0.5.0. Chrome blocks `.crx` files from installing outside the Chrome Web Store, so use **Load unpacked** to run Sanity.

> The packed build has its own extension ID, which is different from any earlier packed build. An earlier `.crx` (signed with a key that is not kept in this repo) cannot be updated to this one. To pack a new one:

1. Go to `chrome://extensions`, turn on **Developer mode**, and click **Pack extension**.
2. **Extension root directory:** the folder with `manifest.json`.
3. **Private key file:** leave it empty the first time.
4. Chrome creates a `.crx` and a `.pem` file in the folder above. Keep the `.pem` private. You need it to sign later updates. It is ignored by git. Never upload it.

### Update to a new version

1. Replace the files in your Sanity folder (or `git pull`).
2. Go to `chrome://extensions` and click the reload icon on Sanity.

### Uninstall

`chrome://extensions`, then **Remove** under Sanity.

## Features

- **Start in messages:** opening instagram.com takes you straight to your inbox.
- **Toolbar badge:** blank when on, `II` when paused, `OFF` when off.
- **Shortcut:** Alt+Shift+M opens your Instagram messages (change it at `chrome://extensions/shortcuts`).
- **Turn-off PIN:** turning off needs your PIN. Set it in Settings.
- **Motivational lines:** every cover shows a short, kind line. There are over 170, some from known authors (Marcus Aurelius, Seneca, Epictetus, Kafka and others), and they rotate.
- **Block list:** add websites (`example.com`, subdomains included) and keywords or phrases. Pages on those websites, addresses containing those words, and search results with them are blocked. The list stays on your device.
- **Adult filter:** on by default. Blocks a built-in list of adult websites and adult words, on any site, and in search results. Turn it off in Settings to drop that list. Explicit searches and results on Google, Bing and DuckDuckGo are still judged by meaning, as before.
- **Focus mode:** from the toolbar popup, start a 25 or 50 minute focus. Your focus websites (Settings, with a starting set of common distractions) are blocked until the time ends. Ending early needs your PIN, if you have set one.
- **Settings page:** your own message for the black screen, and toggles for the options above.
- **Today's count:** a small "scrolls skipped today" note, counted on your device only. You can hide or reset it.
- **Light and dark:** the popup and settings follow your system theme.

## Explicit content in search

On Google, Bing and DuckDuckGo, Sanity covers explicit material in three steps:

1. **Lists first, instantly.** Your block list and the built-in adult words check the search, each result's title and snippet, and each result's links. Nothing needs AI for this.
2. **Meaning, where available.** If Chrome's built-in on-device AI is installed, it judges the search, results and pictures by meaning. Nothing leaves your computer, and nothing is stored. Sanity uses the AI only when it's already installed. It never starts a download.
3. **Detection, everywhere else.** On browsers without the on-device AI (other Chromium browsers, Firefox and so on), Sanity uses a plain scoring rule in `content/heuristic.js`. It is not an AI:
   - **Text:** words and phrases that are sexual add points. Access words next to them (free, watch, download, live, and so on) add a little. Words of study or care (education, health, research, recovery and so on) take points away. Separators and leetspeak are read back, so `p.o.r.n` and `p0rn` count. A score of 3 or more is explicit.
   - **Pictures:** skin-coloured pixels are counted on a small copy of the picture. If about half or more of it is skin, the picture is covered. This is rough. It also catches swimwear, some portraits and skin-toned art.

Pictures are checked from the bytes already on the page. Sanity fetches thumbnails only from Google's, Bing's and DuckDuckGo's image hosts, and only to check them.

- Search, results and pictures are covered in every case where Sanity can't decide. It shows the cover rather than guess.
- Both the AI and the detector can be wrong. Expect some misses and some false alarms.
- Only search pages get the search checks. Blocked websites and keywords apply to every site.

## Turning it off

Turning Sanity on is instant. Pausing for 10 minutes or turning off takes a 30-second wait first.

Turning off also needs your **PIN**. Set it under Settings. It's a commitment, not a lock: anyone with access to this browser can still remove the extension.

## What it can't do

- It works in Chrome on a computer, and should work in other Chromium browsers (Edge, Brave). Those are not tested yet. It does nothing in phone apps. See the roadmap.
- It doesn't block notifications from your browser or operating system.
- You can always disable it from `chrome://extensions`. It's a commitment tool, not a lock.
- Websites change their layout often. When a cover stops working, Sanity fails safe where it can, and it may need an update. Please report it (see below).
- Covered items are found by their link, by their layout, and by some words such as "story". Those checks are less certain than link detection.
- WhatsApp: a forwarded video file can't be recognised as a Reel, so it isn't covered. A Reel or Short sent as a link is covered.
- Explicit content on other websites is not judged by meaning. Adult websites and words, and your block list, apply everywhere.
- Stories: Instagram stories are covered. WhatsApp status updates are not covered yet.

## Privacy

- Sanity never reads, stores or sends your messages, your searches, or your browsing history.
- It looks at link addresses, element types and element sizes on the pages you open, so it can decide what to cover. Nothing is sent anywhere.
- The only things saved are your settings (on/off, pause time, your message, your count, your PIN as a hash), in Chrome's own extension storage.
- Permissions: `storage` and `alarms` (to end a pause or a focus session on time), `declarativeNetRequest` (to block your websites and keywords, and the adult filter), plus access to the sites listed above.
- Optional: **access to all sites**. Settings asks for it only if you click the button, so that a blocked page can show Sanity's calm cover. Without it, Chrome's own blocked page appears. Sanity reads nothing on those pages.
- No remote code, no servers, no analytics.

## How it works

- `manifest.json` lists the sites and the scripts.
- `content/blocker.css` holds the covers and hides pages until Sanity has decided (on Instagram and TikTok).
- `content/quotes.js` has the motivational lines.
- `content/core.js` is the shared engine: the cover screen, the covers, the link rules that spot Reels, Shorts, TikToks, posts and stories, and the page checks.
- `content/sites/*.js` has one small file per site. Each one says what is allowed, what is covered, and how.
- `content/ai-bridge.js` runs in the page so it can reach Chrome's built-in AI. It is the only file that does.
- `content/heuristic.js` is the detector used where there is no on-device AI: a scoring rule for text and a skin-tone check for pictures.
- `blocklists/lists.js` holds the built-in adult websites and words, and the helpers that match them against your lists.
- `popup/` is the toolbar window. `pages/` is the settings page. `background.js` turns your lists and focus sessions into block rules, updates the badge, and ends pauses and focus sessions on time. `pages/blocked.*` is Sanity's blocked page, shown when you allow access to all sites.

## Roadmap

- [ ] **Android and iOS versions** (coming)
- [ ] Test and support Edge, Brave and Firefox
- [ ] WhatsApp status updates
- [ ] Tune the detector with feedback from real use
- [ ] Recognising forwarded Reel and Short video files in WhatsApp
- [ ] More search engines and country domains
- [ ] Notice when a site changes and a cover stops working

## Tests

The tests load the extension in Chromium and run it against mock pages in `tests/fixtures`. The mock pages are **not** the real sites.

```bash
npm install
npm test
```

`npm test` also runs `tests/heuristic.js`, labelled cases for the detector without AI and the adult host check. Add a case there whenever you change a word list.

Passing tests show the logic works. They do not prove that the selectors still match the live site. Checking the live site by hand is still needed. See [CONTRIBUTING.md](CONTRIBUTING.md).

To regenerate the screenshots above: `npm run screenshots`.

## Contributing

Bug reports and fixes for layout changes are the most useful contributions. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Links

- Repository: https://github.com/Kivitas/sanity
- Author: https://github.com/kivitas

## License

[MIT](LICENSE). Copyright (c) 2026 kivitas.

Made by kivitas.
