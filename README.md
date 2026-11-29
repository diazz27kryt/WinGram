# WinGram

WinGram is an Android-first, local-first messenger prototype with a monochrome Liquid Glass interface.

## Alpha 0.3 — offline mode

- Local demo chats and personal-message UI
- Create local chats and groups (stored on this device only)
- Create channels and publish local posts
- Editable profile and username
- Gift catalogue and local gift history
- NFT-style collection showcase (demo items only; no blockchain or token ownership)
- Dark/light theme and accent color settings
- Local persistence through device browser storage

## Important limitations

This build has **no backend or network messaging**. Messages, channels, contacts, gifts and profile data are local to the current installation. Other people cannot receive messages yet. Gift items and NFT cards are visual demos, not transferable assets or real blockchain NFTs. Calls, push notifications, file transfer, accounts, cloud sync and end-to-end encryption require a later server-backed phase.

## Android APK

GitHub Actions builds a debug APK on every push to `main` and uploads it as the `WinGram-Android-APK` artifact. Open the repository's Actions tab, select the latest **Build WinGram APK** run, and download the artifact.

## Development

```bash
npm install
npm run build
```

The Android project is generated in CI with Capacitor. App ID: `com.wingram.messenger`.
