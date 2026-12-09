package com.resona.nativeapp.audio

/**
 * Native parametric EQ adapter.
 *
 * The DSP implementation is ported from LastWave-Native and remains GPL-covered.
 * Configure it for the actual PCM format before processing audio buffers.
 */
class NativeEqualizer {
    companion object {
        init {
            System.loadLibrary("resona_audio")
        }

        const val PEAKING = 0
        const val LOW_SHELF = 1
        const val HIGH_SHELF = 2
        const val LOW_PASS = 3
        const val HIGH_PASS = 4

        val DEFAULT_FREQUENCIES_HZ = floatArrayOf(
            25f, 40f, 63f, 100f, 160f, 250f, 400f, 630f, 1000f, 1600f,
            2500f, 4000f, 6300f, 10000f, 16000f
        )
    }

    private external fun nativeConfigure(sampleRate: Double, channels: Int)
    private external fun nativePublish(
        enabled: Boolean,
        preampDb: Float,
        types: IntArray,
        frequenciesHz: FloatArray,
        gainsDb: FloatArray,
        qs: FloatArray,
        filterEnabled: BooleanArray
    ): Unit
    private external fun nativeProcess(samples: FloatArray, frameCount: Int, channelCount: Int): Boolean

    fun configure(sampleRate: Double, channels: Int) {
        require(sampleRate >= 8000.0) { "Sample rate must be at least 8 kHz" }
        require(channels in 1..2) { "The current DSP port supports mono or stereo PCM" }
        nativeConfigure(sampleRate, channels)
    }

    fun setPeakingBands(
        enabled: Boolean,
        gainsDb: FloatArray,
        frequenciesHz: FloatArray = DEFAULT_FREQUENCIES_HZ,
        preampDb: Float = 0f
    ) {
        require(gainsDb.size == frequenciesHz.size) { "Each EQ band needs one frequency and gain" }
        val safeGains = gainsDb.copyOf()
        val types = IntArray(safeGains.size) { PEAKING }
        val qs = FloatArray(safeGains.size) { 1.0f }
        val active = BooleanArray(safeGains.size) { true }
        nativePublish(enabled, preampDb, types, frequenciesHz.copyOf(), safeGains, qs, active)
    }

    fun processInterleaved(samples: FloatArray, channels: Int = 2): Boolean {
        require(channels in 1..2)
        require(samples.size % channels == 0)
        return nativeProcess(samples, samples.size / channels, channels)
    }
}
