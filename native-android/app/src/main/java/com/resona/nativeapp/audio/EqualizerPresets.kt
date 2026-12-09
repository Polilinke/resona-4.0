/*
 * Adapted from LastWave-Native:
 * https://github.com/Clash-Projects/LastWave-Native
 * Copyright (C) 2026 LastWave Authors.
 * SPDX-License-Identifier: GPL-3.0-only
 *
 * Resona Native Android distribution is GPL-3.0-or-later.
 */
package com.resona.nativeapp.audio

import kotlin.math.ln

val EQ_BAND_FREQS_HZ = intArrayOf(
    25, 40, 63, 100, 160, 250, 400, 630, 1000, 1600, 2500, 4000, 6300, 10000, 16000
)
const val EQ_MAX_GAIN_DB = 12f
const val MAX_USER_EQ_PRESETS = 20
const val MAX_EQ_PRESET_NAME_LENGTH = 30

data class EqPreset(val name: String, val gainsDb: List<Float>)

object EqualizerPresets {
    const val CUSTOM_NAME = "Custom"
    val FLAT = EqPreset("Default", List(EQ_BAND_FREQS_HZ.size) { 0f })
    val STUDIO_MASTER = EqPreset(
        "Studio Master",
        listOf(2.6f, 2.8f, 2.2f, 0.6f, -1.8f, -2.6f, -1.2f, 0f, 1.2f, 2.4f, 3.6f, 4f, 4.2f, 4.5f, 4.8f)
    )

    private val referenceFrequencies = listOf(31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000)
    private fun referenceCurve(name: String, gains: List<Float>) = EqPreset(
        name,
        EQ_BAND_FREQS_HZ.map { hz ->
            when {
                hz <= referenceFrequencies.first() -> gains.first()
                hz >= referenceFrequencies.last() -> gains.last()
                else -> {
                    val upper = referenceFrequencies.indexOfFirst { it >= hz }
                    val lower = upper - 1
                    val fraction = ln(hz.toDouble() / referenceFrequencies[lower]) /
                        ln(referenceFrequencies[upper].toDouble() / referenceFrequencies[lower])
                    (gains[lower] + (gains[upper] - gains[lower]) * fraction).toFloat()
                }
            }
        }
    )

    val ALL = listOf(
        FLAT,
        STUDIO_MASTER,
        referenceCurve("Sub Bass", listOf(9.4f, 8.5f, 4.5f, 1.5f, 0f, 0f, 0f, 0f, 0f, 0f)),
        referenceCurve("Bass Heavy", listOf(7f, 6f, 5f, 3f, 1f, 0f, -1f, -1f, 0f, 0f)),
        referenceCurve("Hardstyle", listOf(6.6f, 12f, 0.6f, -12f, 0.3f, 6.5f, -1.1f, -4.5f, -7.7f, -10f)),
        EqPreset("Acoustic", listOf(3f, 2.5f, 2f, 1.5f, 0.5f, 1f, 1.5f, 2f, 2f, 1.5f, 1f, 1f, 1f, 1.5f, 1.5f)),
        EqPreset("Vocal Clarity", listOf(-1.5f, -1f, -0.5f, 0f, 0.5f, 1f, 2f, 3f, 3.5f, 3f, 2.5f, 2f, 1.5f, 1.5f, 1f)),
        EqPreset("Classical", listOf(3f, 2.5f, 2f, 1.5f, 0.5f, 0f, 0f, 0f, 0.5f, 1f, 1.5f, 2f, 2.5f, 3f, 3f)),
        EqPreset("Jazz", listOf(2.5f, 2f, 1.5f, 1f, 0f, -0.5f, 0f, 0.5f, 1f, 1.5f, 2f, 2f, 2.5f, 2.5f, 2.5f)),
        EqPreset("Rock", listOf(4f, 3.5f, 3f, 1.5f, 0f, -1f, -1f, -0.5f, 0.5f, 1.5f, 2.5f, 3f, 3.5f, 4f, 4f)),
        EqPreset("Pop", listOf(-1f, -0.5f, 0f, 1f, 1.5f, 2f, 2f, 1.5f, 1f, 0.5f, 0.5f, 1f, 1.5f, 2f, 2.5f)),
        EqPreset("Treble Air", listOf(0f, 0f, 0f, -0.5f, -0.5f, -0.5f, 0f, 0.5f, 1f, 1.5f, 2f, 3f, 3.5f, 4.5f, 5f)),
        EqPreset("Deep Bass Clean", listOf(5f, 4.5f, 3.5f, 2.5f, 1f, 0f, -0.5f, -0.5f, 0f, 0f, 0f, 0f, 0.5f, 0.5f, 0.5f)),
        EqPreset("Electronic", listOf(4.5f, 4f, 3f, 2f, 0.5f, -0.5f, 0f, 1f, 2f, 2.5f, 2.5f, 2.5f, 3f, 3.5f, 4f)),
        EqPreset("R&B", listOf(5f, 4.5f, 3.5f, 2f, 1f, -0.5f, -1f, -0.5f, 0.5f, 1.5f, 2f, 2.5f, 3f, 3f, 3f))
    )

    fun byName(name: String): EqPreset? = ALL.firstOrNull { it.name.equals(name, ignoreCase = true) }
}

data class EqualizerSettings(
    val enabled: Boolean = false,
    val presetName: String = EqualizerPresets.FLAT.name,
    val gainsDb: List<Float> = EqualizerPresets.FLAT.gainsDb,
    val userPresets: List<EqPreset> = emptyList()
) {
    fun isUserPreset(name: String) = userPresets.any { it.name.equals(name, ignoreCase = true) }
}

fun cleanEqPresetName(name: String) = name.replace(Regex("[\\t\\r\\n]"), " ").trim()

fun eqPresetNameProblem(name: String, settings: EqualizerSettings, renaming: String? = null): String? {
    val clean = cleanEqPresetName(name)
    return when {
        clean.isEmpty() -> "Enter a name"
        clean.length > MAX_EQ_PRESET_NAME_LENGTH -> "Keep it under $MAX_EQ_PRESET_NAME_LENGTH characters"
        clean.equals(EqualizerPresets.CUSTOM_NAME, ignoreCase = true) ||
            EqualizerPresets.byName(clean) != null -> "That name belongs to a built-in preset"
        settings.userPresets.any {
            it.name.equals(clean, ignoreCase = true) && !it.name.equals(renaming, ignoreCase = true)
        } -> "You already have a preset with that name"
        else -> null
    }
}
