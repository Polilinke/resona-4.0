/*
 * Resona Native Android — JNI adapter for the LastWave ParametricEq engine.
 * Copyright (C) 2026 Resona contributors.
 *
 * This file links to GPL-3.0-only LastWave code in ParametricEq.{h,cpp}.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
#include <jni.h>
#include <algorithm>
#include <cstdint>
#include <vector>
#include "ParametricEq.h"

namespace {
lastwave::audio::ParametricEq gEq;
}

extern "C" JNIEXPORT void JNICALL
Java_com_resona_nativeapp_audio_NativeEqualizer_nativeConfigure(
    JNIEnv*, jobject, jdouble sampleRate, jint channels) {
    gEq.configure(sampleRate, channels);
}

extern "C" JNIEXPORT void JNICALL
Java_com_resona_nativeapp_audio_NativeEqualizer_nativePublish(
    JNIEnv* env, jobject, jboolean enabled, jfloat preampDb,
    jintArray typesArray, jfloatArray frequenciesArray, jfloatArray gainsArray,
    jfloatArray qsArray, jbooleanArray enabledArray) {
    if (!typesArray || !frequenciesArray || !gainsArray || !qsArray) {
        lastwave::audio::ParametricEq::publish(false, 0.0F, nullptr, nullptr, nullptr, nullptr, nullptr, 0);
        return;
    }
    const jsize count = std::min({
        env->GetArrayLength(typesArray), env->GetArrayLength(frequenciesArray),
        env->GetArrayLength(gainsArray), env->GetArrayLength(qsArray),
        enabledArray ? env->GetArrayLength(enabledArray) : env->GetArrayLength(typesArray),
        static_cast<jsize>(lastwave::audio::ParametricEq::kMaxFilters)
    });
    std::vector<jint> types(static_cast<std::size_t>(count));
    std::vector<jfloat> frequencies(static_cast<std::size_t>(count));
    std::vector<jfloat> gains(static_cast<std::size_t>(count));
    std::vector<jfloat> qs(static_cast<std::size_t>(count));
    std::vector<jboolean> active(static_cast<std::size_t>(count), JNI_TRUE);
    env->GetIntArrayRegion(typesArray, 0, count, types.data());
    env->GetFloatArrayRegion(frequenciesArray, 0, count, frequencies.data());
    env->GetFloatArrayRegion(gainsArray, 0, count, gains.data());
    env->GetFloatArrayRegion(qsArray, 0, count, qs.data());
    if (enabledArray) env->GetBooleanArrayRegion(enabledArray, 0, count, active.data());
    std::vector<std::int32_t> nativeTypes(types.begin(), types.end());
    std::vector<std::uint8_t> nativeEnabled(static_cast<std::size_t>(count));
    for (jsize i = 0; i < count; ++i) nativeEnabled[static_cast<std::size_t>(i)] = active[static_cast<std::size_t>(i)] == JNI_TRUE ? 1U : 0U;
    lastwave::audio::ParametricEq::publish(
        enabled == JNI_TRUE, preampDb, nativeTypes.data(), frequencies.data(),
        gains.data(), qs.data(), nativeEnabled.data(), static_cast<std::size_t>(count));
}

extern "C" JNIEXPORT jboolean JNICALL
Java_com_resona_nativeapp_audio_NativeEqualizer_nativeProcess(
    JNIEnv* env, jobject, jfloatArray samplesArray, jint frameCount, jint channelCount) {
    if (!samplesArray || frameCount <= 0 || channelCount <= 0 ||
        channelCount > 2 || env->GetArrayLength(samplesArray) < frameCount * channelCount) {
        return JNI_FALSE;
    }
    jboolean copied = JNI_FALSE;
    jfloat* samples = env->GetFloatArrayElements(samplesArray, &copied);
    if (!samples) return JNI_FALSE;
    const bool processed = gEq.process(samples, frameCount, channelCount);
    env->ReleaseFloatArrayElements(samplesArray, samples, 0);
    return processed ? JNI_TRUE : JNI_FALSE;
}
