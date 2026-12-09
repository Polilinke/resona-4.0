package com.resona.nativeapp

import android.annotation.SuppressLint
import android.os.Bundle
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ArrowBack
import androidx.compose.material.icons.rounded.GraphicEq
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
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import com.resona.nativeapp.data.YouTubeSearchRepository
import com.resona.nativeapp.data.YouTubeTrack
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent { ResonaNativeApp() }
    }
}

@Composable
private fun ResonaNativeApp() {
    val cyan = Color(0xFF65E6E0)
    var query by remember { mutableStateOf("") }
    var tracks by remember { mutableStateOf<List<YouTubeTrack>>(emptyList()) }
    var selected by remember { mutableStateOf<YouTubeTrack?>(null) }
    var loading by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    val scope = rememberCoroutineScope()

    MaterialTheme {
        Surface(modifier = Modifier.fillMaxSize(), color = Color(0xFF050A12)) {
            Column(
                modifier = Modifier.fillMaxSize().background(
                    Brush.verticalGradient(listOf(Color(0xFF10212A), Color(0xFF050A12), Color(0xFF080D18)))
                ).padding(horizontal = 20.dp, vertical = 22.dp),
                verticalArrangement = Arrangement.spacedBy(16.dp)
            ) {
                Column(verticalArrangement = Arrangement.spacedBy(5.dp)) {
                    Text("RESONA", color = cyan, style = MaterialTheme.typography.labelLarge, letterSpacing = 5.sp)
                    Text("Your music, your space.", color = Color.White, style = MaterialTheme.typography.headlineMedium)
                    Text("Native Android preview", color = Color(0xFF9EAFBE), style = MaterialTheme.typography.bodySmall)
                }

                if (selected != null) {
                    TextButton(onClick = { selected = null }) {
                        Icon(Icons.Rounded.ArrowBack, contentDescription = null)
                        Text("  Back to results")
                    }
                    Text(selected!!.title, color = Color.White, style = MaterialTheme.typography.titleLarge)
                    Text(selected!!.artist, color = Color(0xFF9EAFBE), style = MaterialTheme.typography.bodyMedium)
                    YouTubeEmbed(videoId = selected!!.videoId)
                    Text(
                        "Playback is provided by the official YouTube embedded player. Background audio and native audio effects are not available on this YouTube path.",
                        color = Color(0xFF9EAFBE), style = MaterialTheme.typography.bodySmall
                    )
                } else {
                    OutlinedTextField(
                        value = query,
                        onValueChange = { query = it },
                        modifier = Modifier.fillMaxWidth(),
                        singleLine = true,
                        label = { Text("Search YouTube music") },
                        shape = RoundedCornerShape(18.dp)
                    )
                    Button(
                        onClick = {
                            scope.launch {
                                loading = true
                                error = null
                                try {
                                    tracks = YouTubeSearchRepository.search(query)
                                } catch (failure: Exception) {
                                    error = failure.message ?: "Search is temporarily unavailable."
                                } finally {
                                    loading = false
                                }
                            }
                        },
                        enabled = !loading && query.trim().length >= 3,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text(if (loading) "Searching…" else "Search")
                    }
                    if (loading) CircularProgressIndicator(color = cyan)
                    error?.let { Text(it, color = Color(0xFFFF9B9B)) }
                    LazyColumn(verticalArrangement = Arrangement.spacedBy(9.dp)) {
                        items(tracks, key = { it.videoId }) { track ->
                            Card(
                                modifier = Modifier.fillMaxWidth().clickable { selected = track },
                                colors = CardDefaults.cardColors(containerColor = Color(0xFF14212D)),
                                shape = RoundedCornerShape(16.dp)
                            ) {
                                Column(Modifier.padding(15.dp)) {
                                    Text(track.title, color = Color.White, style = MaterialTheme.typography.titleMedium)
                                    Spacer(Modifier.height(4.dp))
                                    Text(track.artist, color = Color(0xFF9EAFBE), style = MaterialTheme.typography.bodySmall)
                                }
                            }
                        }
                    }
                }
            }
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
