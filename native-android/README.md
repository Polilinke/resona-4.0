# Resona Native for Android

This is the native Android application track for Resona. It is separate from the existing browser/Electron app while the native feature set is built and verified.

## Current foundation

- Kotlin + Jetpack Compose application shell.
- AndroidX Media3 / ExoPlayer playback host.
- MediaSessionService for Android media-session integration, notifications, lock-screen controls, Bluetooth controls and audio focus.
- Provider-independent boundary: providers supply authorised playable MediaItems; the player service does not know how a provider resolves a track.
- LastWave's native parametric EQ DSP has been ported into `app/src/main/cpp/` with a JNI/Kotlin adapter. It supports up to 20 biquad filters, preamp, mono/stereo float processing and 16/24/32-bit PCM processing in the underlying DSP.
- LastWave's 15-band ISO-frequency preset model and built-in listening presets have been adapted into `audio/EqualizerPresets.kt`.
- The EQ is now installed into the native Media3 decoded-PCM output path through a custom AudioProcessor; YouTube's official embedded WebView player remains separate and is not affected by this native EQ.

## YouTube playback policy

Resona's current YouTube integration uses the YouTube Data API for discovery and the official YouTube IFrame Player for playback. The native app must preserve supported playback methods and applicable developer policies. It will not add unofficial stream extraction, downloads or access-control circumvention. Native playback improvements will first target sources that provide authorised direct audio streams, while YouTube remains on its supported playback path.

## Planned integration sequence

1. Connect the native app to Resona's existing search and track metadata.
2. Add the supported YouTube playback surface and keep the current web player as fallback.
3. Add Audius and other authorised direct-stream providers to Media3.
4. Port provider-independent queue, playback state, persistence and lyrics models.
5. Add audio effects, crossfade, sleep timer and native background behaviour where the source permits it.
6. Add library/account/social sync against the existing Resona backend.
7. Continue porting compatible LastWave components with their original notices and dependency licences; the parametric EQ DSP and preset model are the first completed source ports.

## Build

Open this directory in Android Studio and sync the Gradle project. A Gradle wrapper is not checked in yet; Android Studio can generate one. Build and device verification are still required before release. The EQ is connected to the Media3 native playback pipeline for supported decoded PCM streams. It does not affect the separate official YouTube embedded-player path.

## Licensing

This native Android module is licensed under GNU GPL-3.0-or-later. See LICENSE and THIRD_PARTY_NOTICES.md. Existing Resona web and desktop components retain their existing licensing status; this directory does not silently relicense them.
