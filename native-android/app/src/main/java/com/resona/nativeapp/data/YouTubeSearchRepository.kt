package com.resona.nativeapp.data

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URLEncoder
import java.net.URL

data class YouTubeTrack(
    val videoId: String,
    val title: String,
    val artist: String,
    val thumbnail: String
)

object YouTubeSearchRepository {
    private const val API_BASE = "https://resonalive.vercel.app/api/youtube"

    suspend fun search(query: String): List<YouTubeTrack> = withContext(Dispatchers.IO) {
        require(query.trim().length >= 3) { "Enter at least 3 characters." }
        val encoded = URLEncoder.encode(query.trim(), Charsets.UTF_8.name())
        val connection = (URL("$API_BASE?action=search&q=$encoded").openConnection() as HttpURLConnection).apply {
            requestMethod = "GET"
            connectTimeout = 12_000
            readTimeout = 15_000
            setRequestProperty("Accept", "application/json")
        }
        try {
            val status = connection.responseCode
            val stream = if (status in 200..299) connection.inputStream else connection.errorStream
            val body = stream.bufferedReader().use { it.readText() }
            val json = JSONObject(body)
            if (status !in 200..299) {
                throw IllegalStateException(json.optString("error").ifBlank { "YouTube search failed ($status)." })
            }
            val items = json.optJSONArray("items") ?: return@withContext emptyList()
            buildList {
                for (index in 0 until items.length()) {
                    val item = items.optJSONObject(index) ?: continue
                    val id = item.optString("id")
                    if (id.isBlank() || id == "null") continue
                    add(
                        YouTubeTrack(
                            videoId = id,
                            title = item.optString("title", "Unknown title"),
                            artist = item.optString("artist", "Unknown artist"),
                            thumbnail = item.optString("thumbnail")
                        )
                    )
                }
            }
        } finally {
            connection.disconnect()
        }
    }
}
