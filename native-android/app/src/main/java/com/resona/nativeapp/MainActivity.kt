package com.resona.nativeapp

import android.annotation.SuppressLint
import android.content.ComponentName
import android.os.Bundle
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ArrowBack
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.session.MediaController
import androidx.media3.session.SessionToken
import com.google.common.util.concurrent.ListenableFuture
import com.resona.nativeapp.data.AudiusRepository
import com.resona.nativeapp.data.AudiusTrack
import com.resona.nativeapp.data.YouTubeSearchRepository
import com.resona.nativeapp.data.YouTubeTrack
import com.resona.nativeapp.playback.ResonaPlaybackService
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {
    private var controllerFuture: ListenableFuture<MediaController>? = null
    private var mediaController by mutableStateOf<MediaController?>(null)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent { ResonaNativeApp(mediaController) }
    }

    override fun onStart() {
        super.onStart()
        val token = SessionToken(this, ComponentName(this, ResonaPlaybackService::class.java))
        val future = MediaController.Builder(this, token).buildAsync()
        controllerFuture = future
        future.addListener(
            { runCatching { future.get() }.onSuccess { mediaController = it } },
            ContextCompat.getMainExecutor(this)
        )
    }

    override fun onStop() {
        mediaController = null
        controllerFuture?.let(MediaController::releaseFuture)
        controllerFuture = null
        super.onStop()
    }
}

@Composable
private fun ResonaNativeApp(controller: MediaController?) {
    val cyan = Color(0xFF65E6E0)
    var query by remember { mutableStateOf("") }
    var source by remember { mutableStateOf("Audius") }
    var youtubeTracks by remember { mutableStateOf<List<YouTubeTrack>>(emptyList()) }
    var audiusTracks by remember { mutableStateOf<List<AudiusTrack>>(emptyList()) }
    var selectedYouTube by remember { mutableStateOf<YouTubeTrack?>(null) }
    var selectedAudius by remember { mutableStateOf<AudiusTrack?>(null) }
    var loading by remember { mutableStateOf(false) }
    var playing by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    val scope = rememberCoroutineScope()

    MaterialTheme {
        Surface(modifier = Modifier.fillMaxSize(), color = Color(0xFF050A12)) {
            Column(
                modifier = Modifier.fillMaxSize().background(
                    Brush.verticalGradient(listOf(Color(0xFF10212A), Color(0xFF050A12), Color(0xFF080D18)))
                ).padding(horizontal = 20.dp, vertical = 22.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                Column(verticalArrangement = Arrangement.spacedBy(5.dp)) {
                    Text("RESONA", color = cyan, style = MaterialTheme.typography.labelLarge, letterSpacing = 5.sp)
                    Text("Your music, your space.", color = Color.White, style = MaterialTheme.typography.headlineMedium)
                    Text("Native Android preview", color = Color(0xFF9EAFBE), style = MaterialTheme.typography.bodySmall)
                }

                when {
                    selectedAudius != null -> {
                        TextButton(onClick = { selectedAudius = null; error = null }) {
                            Icon(Icons.Rounded.ArrowBack, contentDescription = null)
                            Text("  Back to results")
                        }
                        Text(selectedAudius!!.title, color = Color.White, style = MaterialTheme.typography.titleLarge)
                        Text(selectedAudius!!.artist, color = Color(0xFF9EAFBE))
                        Button(
                            enabled = controller != null && !loading,
                            onClick = {
                                val track = selectedAudius!!
                                scope.launch {
                                    loading = true
                                    error = null
                                    try {
                                        val stream = AudiusRepository.streamUrl(track.id)
                                        val metadata = MediaMetadata.Builder()
                                            .setTitle(track.title)
                                            .setArtist(track.artist)
                                            .build()
                                        controller?.setMediaItem(
                                            MediaItem.Builder().setUri(stream).setMediaMetadata(metadata).build()
                                        )
                                        controller?.prepare()
                                        controller?.play()
                                        playing = true
                                    } catch (failure: Exception) {
                                        error = failure.message ?: "Unable to start this Audius track."
                                    } finally {
                                        loading = false
                                    }
                                }
                            },
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text(if (loading) "Preparing…" else "Play on this device")
                        }
                        if (controller == null) Text("Connecting to the Android playback service…", color = Color(0xFF9EAFBE))
                        if (playing) Text("Playing through native Media3. Background and lock-screen controls are handled by Android.", color = cyan)
                        error?.let { Text(it, color = Color(0xFFFF9B9B)) }
                    }
                    selectedYouTube != null -> {
                        TextButton(onClick = { selectedYouTube = null }) {
                            Icon(Icons.Rounded.ArrowBack, contentDescription = null)
                            Text("  Back to results")
                        }
                        Text(selectedYouTube!!.title, color = Color.White, style = MaterialTheme.typography.titleLarge)
                        Text(selectedYouTube!!.artist, color = Color(0xFF9EAFBE))
                        YouTubeEmbed(videoId = selectedYouTube!!.videoId)
                        Text(
                            "Official YouTube embedded playback. Native background playback and the Resona EQ do not apply to this source.",
                            color = Color(0xFF9EAFBE), style = MaterialTheme.typography.bodySmall
                        )
                    }
                    else -> {
                        RowSourcePicker(source = source, onSelect = { source = it; error = null })
                        OutlinedTextField(
                            value = query,
                            onValueChange = { query = it },
                            modifier = Modifier.fillMaxWidth(),
                            singleLine = true,
                            label = { Text("Search $source") },
                            shape = RoundedCornerShape(18.dp)
                        )
                        Button(
                            onClick = {
                                scope.launch {
                                    loading = true
                                    error = null
                                    try {
                                        if (source == "Audius") {
                                            audiusTracks = AudiusRepository.search(query)
                                        } else {
                                            youtubeTracks = YouTubeSearchRepository.search(query)
                                        }
                                    } catch (failure: Exception) {
                                        error = failure.message ?: "Search is temporarily unavailable."
                                    } finally {
                                        loading = false
                                    }
                                }
                            },
                            enabled = !loading && query.trim().length >= 2,
                            modifier = Modifier.fillMaxWidth()
                        ) { Text(if (loading) "Searching…" else "Search") }
                        if (loading) CircularProgressIndicator(color = cyan)
                        error?.let { Text(it, color = Color(0xFFFF9B9B)) }
                        LazyColumn(verticalArrangement = Arrangement.spacedBy(9.dp)) {
                            if (source == "Audius") {
                                items(audiusTracks, key = { it.id }) { track ->
                                    TrackCard(track.title, track.artist) { selectedAudius = track }
                                }
                            } else {
                                items(youtubeTracks, key = { it.videoId }) { track ->
                                    TrackCard(track.title, track.artist) { selectedYouTube = track }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun RowSourcePicker(source: String, onSelect: (String) -> Unit) {
    androidx.compose.foundation.layout.Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        listOf("Audius", "YouTube").forEach { option ->
            TextButton(onClick = { onSelect(option) }) {
                Text(option, color = if (source == option) Color(0xFF65E6E0) else Color(0xFF9EAFBE))
            }
        }
    }
}

@Composable
private fun TrackCard(title: String, artist: String, onClick: () -> Unit) {
    Card(
        modifier = Modifier.fillMaxWidth().clickable(onClick = onClick),
        colors = CardDefaults.cardColors(containerColor = Color(0xFF14212D)),
        shape = RoundedCornerShape(16.dp)
    ) {
        Column(Modifier.padding(15.dp)) {
            Text(title, color = Color.White, style = MaterialTheme.typography.titleMedium)
            Spacer(Modifier.height(4.dp))
            Text(artist, color = Color(0xFF9EAFBE), style = MaterialTheme.typography.bodySmall)
        }
    }
}

@SuppressLint("SetJavaScriptEnabled")
@Composable
private fun YouTubeEmbed(videoId: String) {
    AndroidView(
        modifier = Modifier.fillMaxWidth().height(235.dp),
        factory = { context ->
            WebView(context).apply {
                settings.javaScriptEnabled = true
                settings.domStorageEnabled = true
                settings.mediaPlaybackRequiresUserGesture = true
                webChromeClient = WebChromeClient()
                webViewClient = WebViewClient()
                setBackgroundColor(android.graphics.Color.BLACK)
                loadUrl("https://www.youtube.com/embed/$videoId?playsinline=1&rel=0")
            }
        },
        update = { view ->
            val url = "https://www.youtube.com/embed/$videoId?playsinline=1&rel=0"
            if (view.url != url) view.loadUrl(url)
        }
    )
}
