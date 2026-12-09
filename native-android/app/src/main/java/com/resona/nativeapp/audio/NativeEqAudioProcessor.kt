package com.resona.nativeapp.audio

import androidx.media3.common.util.UnstableApi
import androidx.media3.common.C
import androidx.media3.common.audio.AudioProcessor
import androidx.media3.common.audio.BaseAudioProcessor
import java.nio.ByteBuffer
import java.nio.ByteOrder

/**
 * Media3 adapter that routes decoded PCM through LastWave's native parametric EQ.
 * The processor deliberately leaves compressed/unsupported and multichannel
 * formats untouched rather than downmixing them silently.
 */
@OptIn(UnstableApi::class)
class NativeEqAudioProcessor private constructor() : BaseAudioProcessor() {
    private val engine = NativeEqualizer()
    private var enabled = false
    private var gains = FloatArray(EQ_BAND_FREQS_HZ.size)
    private var preampDb = 0f

    companion object {
        val shared = NativeEqAudioProcessor()
    }

    fun update(enabled: Boolean, gainsDb: FloatArray, preampDb: Float = 0f) {
        require(gainsDb.size == EQ_BAND_FREQS_HZ.size)
        this.enabled = enabled
        this.gains = gainsDb.copyOf().map { it.coerceIn(-EQ_MAX_GAIN_DB, EQ_MAX_GAIN_DB) }.toFloatArray()
        this.preampDb = preampDb.coerceIn(-12f, 12f)
        engine.setPeakingBands(this.enabled, this.gains, preampDb = this.preampDb)
    }

    override fun onConfigure(inputAudioFormat: AudioProcessor.AudioFormat): AudioProcessor.AudioFormat {
        val supportedEncoding = inputAudioFormat.encoding == C.ENCODING_PCM_16BIT ||
            inputAudioFormat.encoding == C.ENCODING_PCM_FLOAT
        if (!supportedEncoding || inputAudioFormat.channelCount !in 1..2) {
            return AudioProcessor.AudioFormat.NOT_SET
        }
        engine.configure(inputAudioFormat.sampleRate.toDouble(), inputAudioFormat.channelCount)
        engine.setPeakingBands(enabled, gains, preampDb = preampDb)
        return inputAudioFormat
    }

    override fun queueInput(inputBuffer: ByteBuffer) {
        val byteCount = inputBuffer.remaining()
        if (byteCount == 0) return
        val channels = inputAudioFormat.channelCount
        val encoding = inputAudioFormat.encoding
        val nativeInput = inputBuffer.duplicate().order(ByteOrder.nativeOrder())

        if (encoding == C.ENCODING_PCM_FLOAT) {
            val count = byteCount / Float.SIZE_BYTES
            val samples = FloatArray(count)
            nativeInput.asFloatBuffer().get(samples)
            engine.processInterleaved(samples, channels)
            val output = replaceOutputBuffer(byteCount).order(ByteOrder.nativeOrder())
            samples.forEach(output::putFloat)
            output.flip()
        } else {
            val count = byteCount / Short.SIZE_BYTES
            val samples = FloatArray(count)
            val shorts = nativeInput.asShortBuffer()
            for (i in 0 until count) samples[i] = shorts.get().toFloat() / 32768f
            engine.processInterleaved(samples, channels)
            val output = replaceOutputBuffer(byteCount).order(ByteOrder.nativeOrder())
            samples.forEach { sample ->
                val value = (sample * 32768f).toInt().coerceIn(Short.MIN_VALUE.toInt(), Short.MAX_VALUE.toInt())
                output.putShort(value.toShort())
            }
            output.flip()
        }
        inputBuffer.position(inputBuffer.limit())
    }
}
