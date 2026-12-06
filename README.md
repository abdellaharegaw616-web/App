# Salafi Durus App (ደርስ — የሸይኽ አቡ ዘር ሐሰን አል-ኮምቦልቻ ሐፊዘሑ'ሏህ ትምህርቶች)

Offline-first React Native (Expo) application for the lessons (**Derse**) of **Sheikh Abu Zer Hassen Al-Kombolcha (hafizahullah)** from `https://t.me/Abuzarehassenlmam`.

## Features
- **Offline-first local storage**: Bundled `src/data/derse/catalog.json`, `AsyncStorage` JSON persistence for bookmarks, favorites, resume position, completed status, personal notes, and imported audio mappings.
- **Amharic default UI + English switch**: Ethiopic rendering with `Noto Sans Ethiopic` and automatic RTL alignment for Arabic text.
- **Audio player (`expo-audio`)**: Background playback, seek bar, `±15s` skip, `0.75x–2x` speed, sleep timer, and per-lesson resume position.
- **Offline downloads (`expo-file-system`)**: Per-lesson and per-series downloads to `FileSystem.documentDirectory/derse/<series>/...`, pause/resume, delete, and storage-used display.
- **Telegram fallback & local audio import**: When a lesson has no direct `audioUrl`, view lesson notes, open in Telegram (`tg://resolve?...`), open the embedded post (`?embed=1`) in `react-native-webview`, or attach a local audio file via `expo-document-picker`.

## Re-running the Telegram Fetch Script
```bash
node scripts/fetch-telegram-channel.js
```
This script:
1. Fetches `https://t.me/s/Abuzarehassenlmam` and paginates backwards with `?before=<postId>` using polite delays (`>= 1.1s`) and retry/backoff.
2. Parses posts, cleans UTF-8 Amharic/Arabic titles, and groups lessons into series.
3. Writes `src/data/derse/catalog.json` and `scripts/fetch-report.md`.

## Adding Lessons Manually
You can add lessons in two ways:
1. **In the app**: Tap **Add Lesson Manually / በእጅ ደርስ ጨምር** on the Home tab, enter the series name, lesson title, optional Telegram Post ID, and notes. Then attach a local audio file from your device using **Import audio**.
2. **In `src/data/derse/catalog.json`**: Add a lesson object under a series in `series[].lessons` following the schema:
   ```json
   {
     "id": "Abuzarehassenlmam-101",
     "postId": 101,
     "title": "Lesson Title",
     "date": "2025-05-01T10:00:00+00:00",
     "mediaType": "audio",
     "durationSec": null,
     "sizeBytes": null,
     "audioUrl": null,
     "telegramUrl": "https://t.me/Abuzarehassenlmam/101",
     "embedUrl": "https://t.me/Abuzarehassenlmam/101?embed=1",
     "textNotes": ""
   }
   ```

## Known Limitations
- **Telegram public web preview disabled**: `https://t.me/s/Abuzarehassenlmam` currently redirects to `https://t.me/Abuzarehassenlmam` because public web preview is disabled on the channel. As a result, `catalog.json` ships with `0` scraped posts (`previewStatus: "unavailable"`) rather than inventing data. See `scripts/fetch-report.md` for details.
- **No Telegram Bot / API keys**: Per offline-first and zero-credential rules, the app never uses Telegram Bot tokens or MTProto APIs. If the channel enables public web preview in the future, tapping **Refresh catalog** or re-running `scripts/fetch-telegram-channel.js` will automatically populate lessons.

## Running Tests & Type-Check
```bash
npm test
npx tsc --noEmit
```

## Developer
- **Name**: Abdellah
- **Role**: Software Engineering — Full-Stack & AI-Integrated Developer
- **Email**: abdellaj636@gmail.com
- **Telegram**: [@AB65EL](https://t.me/AB65EL)
- **Phone**: 0945801156
