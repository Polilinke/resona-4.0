package com.resona.nativeapp.data

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URLEncoder
import java.net.URL

data class AudiusTrack(
    val id: String,
    val title: String,
    val artist: String,
    val artwork: String,
    val durationSeconds: Int,
    val permalink: String
)

object AudiusRepository {
    private val apiBases = listOf(
        "https://api.audius.co/v1",
        "https://discoveryprovider.audius.co/v1"
    )
    private const val APP_NAME = "Resona"

    suspend fun search(query: String): List<AudiusTrack> = withContext(Dispatchers.IO) {
        require(query.trim().length >= 2) { "Enter at least 2 characters." }
        val encoded = URLEncoder.encode(query.trim(), Charsets.UTF_8.name())
        val payload = request("/tracks/search?query=$encoded&limit=25&sort_method=relevant")
        val items = payload.optJSONArray("data") ?: return@withContext emptyList()
        buildList {
            for (index in 0 until items.length()) {
                val track = items.optJSONObject(index) ?: continue
                val id = track.optString("id")
                if (id.isBlank() || id == "null") continue
                val user = track.optJSONObject("user")
                val artwork = track.optJSONObject("artwork")
                add(
                    AudiusTrack(
                        id = id,
                        title = track.optString("title", "Untitled track"),
                        artist = user?.optString("name")?.takeIf { !it.isNullOrBlank() }
                            ?: user?.optString("handle")?.takeIf { !it.isNullOrBlank() }
                            ?: "Unknown artist",
                        artwork = artwork?.optString("480x480")?.takeIf { !it.isNullOrBlank() }
                            ?: artwork?.optString("150x150").orEmpty(),
                        durationSeconds = track.optInt("duration", 0),
                        permalink = track.optString("permalink")
                    )
                )
            }
        }
    }

    suspend fun streamUrl(trackId: String): String = withContext(Dispatchers.IO) {
        require(trackId.isNotBlank()) { "This Audius track has no ID." }
        val encoded = URLEncoder.encode(trackId, Charsets.UTF_8.name())
        val path = "/tracks/$encoded/stream"
        var lastError: Exception? = null
        for (base in apiBases) {
            val url = URL("$base$path?app_name=$APP_NAME")
            val connection = (url.openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = 10_000
                readTimeout = 15_000
                instanceFollowRedirects = false
                setRequestProperty("Accept", "audio/*,application/json")
            }
            try {
                val status = connection.responseCode
                val location = connection.getHeaderField("Location")
                if (status in 300..399 && !location.isNullOrBlank()) return@withContext location
                if (status in 200..299) return@withContext url.toString()
                lastError = IllegalStateException("Audius stream request failed ($status).")
            } catch (error: Exception) {
                lastError = error
            } finally {
                connection.disconnect()
            }
        }
        throw lastError ?: IllegalStateException("Audius is temporarily unavailable.")
    }

    private fun request(path: String): JSONObject {
        var lastError: Exception? = null
        for (base in apiBases) {
            val url = URL("$base$path&app_name=$APP_NAME")
            val connection = (url.openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = 10_000
                readTimeout = 15_000
                setRequestProperty("Accept", "application/json")
            }
            try {
                val status = connection.responseCode
                val stream = if (status in 200..299) connection.inputStream else connection.errorStream
                val body = stream.bufferedReader().use { it.readText() }
                if (status !in 200..299) throw IllegalStateException("Audius search failed ($status).")
                val json = JSONObject(body)
                if (json.has("error")) throw IllegalStateException(json.optString("error"))
                return json
            } catch (error: Exception) {
                lastError = error
            } finally {
                connection.disconnect()
            }
        }
        throw lastError ?: IllegalStateException("Audius is temporarily unavailable.")
    }
}
