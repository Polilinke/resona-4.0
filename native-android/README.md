# Resona Native for Android

This is the native Android application track for Resona. It is separate from the existing browser/Electron app while the native feature set is built and verified.

## Current foundation

- Kotlin + Jetpack Compose application shell.
- AndroidX Media3 / ExoPlayer playback service with a MediaSession.
- MediaController connection from the app to the playback service.
- Audius search and stream resolution connected to native Media3 playback.
- Official YouTube embedded-player discovery/playback path retained separately.
- LastWave's native parametric EQ DSP ported into `app/src/main/cpp/` with JNI/Kotlin adapters.
- LastWave's 15-band ISO-frequency preset model adapted into `audio/EqualizerPresets.kt`.
- The EQ processor is installed in Media3's decoded-PCM output path for supported mono/stereo PCM formats.

## Playback behaviour and limitations

- Audius tracks are resolved through Audius discovery providers and played as Media3 media items. Actual device/network playback still needs manual verification.
- The YouTube path uses the official embedded player. It is separate from Media3, so native EQ, background audio and lock-screen controls do not apply to YouTube.
- The MediaSession service provides Android's media-session integration and is the foundation for notification/lock-screen controls. Those controls still need end-to-end device testing.
- The current EQ is connected to Media3's PCM processing path, but there is not yet a user-facing EQ screen or persisted EQ settings.
- Native queue controls, crossfade, sleep timer, lyrics, account/library/social sync and the full Resona interface remain to be implemented.

## YouTube playback policy

Resona's YouTube integration uses the YouTube Data API for discovery and the official YouTube IFrame Player for playback. The native app must preserve supported playback methods and applicable developer policies. It will not add unofficial stream extraction, downloads or access-control circumvention.

## Build and test

Open this directory in Android Studio and sync the Gradle project. A Gradle wrapper is not checked in yet; Android Studio can generate one. The GitHub Actions workflow at `.github/workflows/native-android.yml` attempts to build a debug APK. The project has not yet passed a verified build or real-device test.

## Licensing

This native Android module is licensed under GNU GPL-3.0-or-later. See LICENSE and THIRD_PARTY_NOTICES.md. Existing Resona web and desktop components retain their existing licensing status; this directory does not silently relicense them.
