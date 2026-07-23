package com.campustour.vr.panorama

import android.content.Context
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.viewinterop.AndroidView

@Composable
fun PanoramaView(
    panoramaSource: String?,
    viewMode: com.campustour.vr.data.model.ViewMode,
    gyroSensitivity: Float,
    onOrientationChanged: (CameraOrientation) -> Unit,
    modifier: Modifier = Modifier
) {
    val context = androidx.compose.ui.platform.LocalContext.current
    val panoramaView = remember {
        PanoramaSurfaceView(context, onOrientationChanged).apply {
            this.gyroSensitivity = gyroSensitivity
        }
    }

    DisposableEffect(viewMode, gyroSensitivity) {
        panoramaView.vrMode = viewMode == com.campustour.vr.data.model.ViewMode.VR
        panoramaView.gyroSensitivity = gyroSensitivity
        panoramaView.setTouchEnabled(viewMode == com.campustour.vr.data.model.ViewMode.NON_VR)

        val sensorManager = context.getSystemService(Context.SENSOR_SERVICE) as SensorManager
        val rotationSensor = sensorManager.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR)
        val useGyro = viewMode == com.campustour.vr.data.model.ViewMode.VR
        val listener = object : SensorEventListener {
            override fun onSensorChanged(event: SensorEvent) {
                if (useGyro) {
                    panoramaView.applyGyroscopeRotation(event.values, gyroSensitivity)
                }
            }

            override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) = Unit
        }

        if (useGyro) {
            rotationSensor?.let {
                sensorManager.registerListener(
                    listener,
                    it,
                    SensorManager.SENSOR_DELAY_GAME
                )
            }
        }

        onDispose {
            sensorManager.unregisterListener(listener)
        }
    }

    DisposableEffect(panoramaSource) {
        panoramaSource?.let { panoramaView.loadPanorama(it) }
        onDispose { }
    }

    AndroidView(
        modifier = modifier,
        factory = { panoramaView }
    )
}
