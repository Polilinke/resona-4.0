# Resona Native for Android

This is the native Android application track for Resona. It is separate from the existing browser/Electron app while the native feature set is built and verified.

## Current foundation

- Kotlin + Jetpack Compose application shell.
- AndroidX Media3 / ExoPlayer playback host.
- MediaSessionService for Android media-session integration, notifications, lock-screen controls, Bluetooth controls and audio focus.
- Provider-independent boundary: providers supply authorised playable MediaItems; the player service does not know how a provider resolves a track.

## YouTube playback policy

Resona's current YouTube integration uses the YouTube Data API for discovery and the official YouTube IFrame Player for playback. The native app must preserve supported playback methods and applicable developer policies. It will not add unofficial stream extraction, downloads or access-control circumvention. Native playback improvements will first target sources that provide authorised direct audio streams, while YouTube remains on its supported playback path.

## Planned integration sequence

1. Connect the native app to Resona's existing search and track metadata.
2. Add the supported YouTube playback surface and keep the current web player as fallback.
3. Add Audius and other authorised direct-stream providers to Media3.
4. Port provider-independent queue, playback state, persistence and lyrics models.
5. Add audio effects, crossfade, sleep timer and native background behaviour where the source permits it.
6. Add library/account/social sync against the existing Resona backend.
7. Bring over compatible LastWave components only with their original notices and dependency licences.

## Build

Open this directory in Android Studio and sync the Gradle project. A Gradle wrapper is not checked in yet; Android Studio can generate one. Build and device verification are still required before release.

## Licensing

This native Android module is licensed under GNU GPL-3.0-or-later. See LICENSE and THIRD_PARTY_NOTICES.md. Existing Resona web and desktop components retain their existing licensing status; this directory does not silently relicense them.
