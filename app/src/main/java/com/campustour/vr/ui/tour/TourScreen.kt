package com.campustour.vr.ui.tour

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.Navigation
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import com.campustour.vr.R
import com.campustour.vr.data.model.HotspotKind
import com.campustour.vr.data.model.ScreenHotspot
import com.campustour.vr.data.model.ViewMode
import com.campustour.vr.panorama.CameraOrientation
import com.campustour.vr.panorama.PanoramaProjection
import com.campustour.vr.panorama.PanoramaView
import com.campustour.vr.ui.settings.SettingsViewModel
import kotlinx.coroutines.delay

@Composable
fun TourScreen(
    viewMode: ViewMode,
    tourViewModel: TourViewModel,
    settingsViewModel: SettingsViewModel,
    onBack: () -> Unit
) {
    val uiState by tourViewModel.uiState.collectAsState()
    val settings by settingsViewModel.settings.collectAsState()
    val density = LocalDensity.current

    BoxWithConstraints(modifier = Modifier.fillMaxSize()) {
        val viewportWidth = if (viewMode == ViewMode.VR) maxWidth / 2 else maxWidth

        LaunchedEffect(viewportWidth, maxHeight) {
            tourViewModel.updateViewport(
                width = with(density) { viewportWidth.roundToPx() },
                height = with(density) { maxHeight.roundToPx() }
            )
        }

        if (uiState.isLoading) {
            Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                CircularProgressIndicator()
                Text(
                    modifier = Modifier.padding(top = 64.dp),
                    text = stringResource(R.string.loading_tour)
                )
            }
            return@BoxWithConstraints
        }

        PanoramaView(
            modifier = Modifier.fillMaxSize(),
            panoramaSource = uiState.currentLocation?.panoramaUrl,
            viewMode = viewMode,
            gyroSensitivity = settings.gyroSensitivity,
            onOrientationChanged = tourViewModel::updateCamera
        )

        HotspotOverlay(
            hotspots = uiState.screenHotspots,
            viewMode = viewMode,
            dwellTargetId = uiState.dwellTargetId,
            dwellProgress = uiState.dwellProgress,
            onHotspotTap = tourViewModel::onHotspotTapped
        )

        if (viewMode == ViewMode.VR) {
            VrCrosshair(
                modifier = Modifier.align(Alignment.Center),
                dwellProgress = if (uiState.dwellTargetId != null) uiState.dwellProgress else 0f
            )
            VrDwellHandler(
                hotspots = uiState.screenHotspots,
                camera = uiState.camera,
                dwellSeconds = settings.dwellTimeSeconds,
                onDwellProgress = tourViewModel::updateDwell,
                onDwellComplete = tourViewModel::triggerDwellSelection
            )
        }

        TourHud(
            locationName = uiState.currentLocation?.name.orEmpty(),
            viewMode = viewMode,
            onBack = onBack
        )

        uiState.activeInfoHotspot?.let { hotspot ->
            AlertDialog(
                onDismissRequest = tourViewModel::dismissInfo,
                title = { Text(hotspot.infoTitle.orEmpty()) },
                text = { Text(hotspot.infoDescription.orEmpty()) },
                confirmButton = {
                    Text(
                        modifier = Modifier
                            .padding(8.dp)
                            .clickable { tourViewModel.dismissInfo() },
                        text = stringResource(R.string.close)
                    )
                }
            )
        }
    }
}

@Composable
private fun HotspotOverlay(
    hotspots: List<ScreenHotspot>,
    viewMode: ViewMode,
    dwellTargetId: String?,
    dwellProgress: Float,
    onHotspotTap: (ScreenHotspot) -> Unit
) {
    val density = LocalDensity.current
    val hotspotSizePx = with(density) { 48.dp.toPx() }

    Box(modifier = Modifier.fillMaxSize()) {
        hotspots.forEach { hotspot ->
            HotspotButton(
                hotspot = hotspot,
                selected = dwellTargetId == hotspot.id,
                progress = if (dwellTargetId == hotspot.id) dwellProgress else 0f,
                onClick = { if (viewMode == ViewMode.NON_VR) onHotspotTap(hotspot) },
                modifier = Modifier.offset {
                    IntOffset(
                        (hotspot.x - hotspotSizePx / 2f).toInt(),
                        (hotspot.y - hotspotSizePx / 2f).toInt()
                    )
                }
            )
        }
    }
}

@Composable
private fun HotspotButton(
    hotspot: ScreenHotspot,
    selected: Boolean,
    progress: Float,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    Surface(
        modifier = modifier
            .size(48.dp)
            .clip(CircleShape)
            .clickable(onClick = onClick),
        color = if (selected) MaterialTheme.colorScheme.primary.copy(alpha = 0.85f)
        else Color.Black.copy(alpha = 0.55f),
        shape = CircleShape
    ) {
        Box(contentAlignment = Alignment.Center) {
            Icon(
                imageVector = when (hotspot.kind) {
                    HotspotKind.NAVIGATION -> Icons.Default.Navigation
                    HotspotKind.INFO -> Icons.Default.Info
                },
                contentDescription = hotspot.label,
                tint = Color.White
            )
            if (progress > 0f) {
                CircularProgressIndicator(
                    modifier = Modifier.fillMaxSize(),
                    progress = { progress },
                    strokeWidth = 3.dp
                )
            }
        }
    }
}

@Composable
private fun VrCrosshair(modifier: Modifier = Modifier, dwellProgress: Float) {
    Box(
        modifier = modifier.size(36.dp),
        contentAlignment = Alignment.Center
    ) {
        Box(
            modifier = Modifier
                .size(8.dp)
                .background(Color.White.copy(alpha = 0.9f), CircleShape)
        )
        if (dwellProgress > 0f) {
            CircularProgressIndicator(
                modifier = Modifier.size(36.dp),
                progress = { dwellProgress },
                color = MaterialTheme.colorScheme.primary
            )
        }
    }
}

@Composable
private fun VrDwellHandler(
    hotspots: List<ScreenHotspot>,
    camera: CameraOrientation,
    dwellSeconds: Float,
    onDwellProgress: (String?, Float) -> Unit,
    onDwellComplete: (ScreenHotspot) -> Unit
) {
    var elapsedMs by remember { mutableLongStateOf(0L) }

    LaunchedEffect(hotspots, camera, dwellSeconds) {
        while (true) {
            delay(50)
            val match = hotspots.firstOrNull { hotspot ->
                PanoramaProjection.isNearCenter(
                    hotspotYawDegrees = hotspot.yawDegrees,
                    hotspotPitchDegrees = hotspot.pitchDegrees,
                    cameraYawDegrees = camera.yawDegrees,
                    cameraPitchDegrees = camera.pitchDegrees
                )
            }

            if (match == null) {
                elapsedMs = 0L
                onDwellProgress(null, 0f)
            } else {
                elapsedMs += 50L
                val progress = (elapsedMs / (dwellSeconds * 1000f)).coerceIn(0f, 1f)
                onDwellProgress(match.id, progress)
                if (progress >= 1f) {
                    onDwellComplete(match)
                    elapsedMs = 0L
                }
            }
        }
    }
}

@Composable
private fun TourHud(
    locationName: String,
    viewMode: ViewMode,
    onBack: () -> Unit
) {
    Box(modifier = Modifier.fillMaxSize()) {
        IconButton(
            modifier = Modifier
                .align(Alignment.TopStart)
                .padding(8.dp),
            onClick = onBack
        ) {
            Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = stringResource(R.string.back))
        }

        Surface(
            modifier = Modifier
                .align(Alignment.TopCenter)
                .padding(top = 12.dp),
            color = Color.Black.copy(alpha = 0.45f),
            shape = MaterialTheme.shapes.medium
        ) {
            Text(
                modifier = Modifier.padding(horizontal = 16.dp, vertical = 8.dp),
                text = locationName,
                color = Color.White
            )
        }

        Text(
            modifier = Modifier
                .align(Alignment.BottomCenter)
                .padding(bottom = 16.dp)
                .background(Color.Black.copy(alpha = 0.45f), MaterialTheme.shapes.small)
                .padding(horizontal = 12.dp, vertical = 6.dp),
            text = if (viewMode == ViewMode.VR) {
                stringResource(R.string.look_to_navigate)
            } else {
                stringResource(R.string.tap_to_navigate)
            },
            color = Color.White
        )
    }
}
