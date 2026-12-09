package com.resona.nativeapp

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.GraphicEq
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.material3.Icon
import androidx.compose.material3.Text

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent { ResonaNativeApp() }
    }
}

@Composable
private fun ResonaNativeApp() {
    val background = Color(0xFF050A12)
    val cyan = Color(0xFF65E6E0)
    MaterialTheme {
        Surface(modifier = Modifier.fillMaxSize(), color = background) {
            Column(
                modifier = Modifier.fillMaxSize().background(
                    Brush.verticalGradient(listOf(Color(0xFF10212A), background, Color(0xFF080D18)))
                ).padding(horizontal = 24.dp, vertical = 28.dp),
                verticalArrangement = Arrangement.SpaceBetween
            ) {
                Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Text("RESONA", color = cyan, style = MaterialTheme.typography.labelLarge, letterSpacing = 5.sp)
                    Text("Music, without limits.", color = Color.White, style = MaterialTheme.typography.headlineLarge)
                    Text("A native Android experience is taking shape.", color = Color(0xFF9EAFBE), style = MaterialTheme.typography.bodyLarge)
                }
                Box(
                    modifier = Modifier.size(220.dp).align(Alignment.CenterHorizontally).background(
                        Brush.radialGradient(listOf(Color(0x5539D7D0), Color(0x222B7C91), Color.Transparent)),
                        RoundedCornerShape(120.dp)
                    ),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(Icons.Rounded.GraphicEq, contentDescription = "Resona audio", tint = cyan, modifier = Modifier.size(92.dp))
                }
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("NATIVE PLAYBACK FOUNDATION", color = cyan, style = MaterialTheme.typography.labelMedium)
                    Text(
                        "Media3 player service and lock-screen session are being integrated first. YouTube will continue using supported playback paths; native audio processing will be added source by source.",
                        color = Color(0xFFB5C2CF), style = MaterialTheme.typography.bodyMedium
                    )
                    Text("Android preview · 0.4.0", color = Color(0xFF647789), style = MaterialTheme.typography.labelSmall)
                }
            }
        }
    }
}
