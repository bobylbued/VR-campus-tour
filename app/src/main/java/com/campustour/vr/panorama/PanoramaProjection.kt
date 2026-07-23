package com.campustour.vr.panorama

import kotlin.math.cos
import kotlin.math.sin
import kotlin.math.tan

object PanoramaProjection {
    private const val FOV_DEGREES = 90f

    fun projectToScreen(
        hotspotYawDegrees: Float,
        hotspotPitchDegrees: Float,
        cameraYawDegrees: Float,
        cameraPitchDegrees: Float,
        viewWidth: Int,
        viewHeight: Int
    ): Pair<Float, Float>? {
        val yawDiff = normalizeAngle(hotspotYawDegrees - cameraYawDegrees)
        val pitchDiff = hotspotPitchDegrees - cameraPitchDegrees

        if (kotlin.math.abs(yawDiff) > FOV_DEGREES / 2f + 5f ||
            kotlin.math.abs(pitchDiff) > FOV_DEGREES / 2f + 5f
        ) {
            return null
        }

        val yawRad = Math.toRadians(yawDiff.toDouble()).toFloat()
        val pitchRad = Math.toRadians(pitchDiff.toDouble()).toFloat()
        val fovRad = Math.toRadians(FOV_DEGREES.toDouble()).toFloat()
        val aspect = viewWidth.toFloat() / viewHeight.toFloat()

        val x = tan(yawRad) / tan(fovRad / 2f) * aspect
        val y = -tan(pitchRad) / tan(fovRad / 2f)

        val screenX = (x + 1f) / 2f * viewWidth
        val screenY = (y + 1f) / 2f * viewHeight

        if (screenX < 0 || screenY < 0 || screenX > viewWidth || screenY > viewHeight) {
            return null
        }

        return screenX to screenY
    }

    fun isNearCenter(
        hotspotYawDegrees: Float,
        hotspotPitchDegrees: Float,
        cameraYawDegrees: Float,
        cameraPitchDegrees: Float,
        thresholdDegrees: Float = 8f
    ): Boolean {
        val yawDiff = normalizeAngle(hotspotYawDegrees - cameraYawDegrees)
        val pitchDiff = hotspotPitchDegrees - cameraPitchDegrees
        return kotlin.math.abs(yawDiff) <= thresholdDegrees &&
            kotlin.math.abs(pitchDiff) <= thresholdDegrees
    }

    private fun normalizeAngle(angle: Float): Float {
        var normalized = angle % 360f
        if (normalized > 180f) normalized -= 360f
        if (normalized < -180f) normalized += 360f
        return normalized
    }
}

data class CameraOrientation(
    val yawDegrees: Float = 0f,
    val pitchDegrees: Float = 0f
) {
    fun withTouchDelta(deltaX: Float, deltaY: Float, touchSensitivity: Float = 0.15f): CameraOrientation {
        return copy(
            yawDegrees = yawDegrees - deltaX * touchSensitivity,
            pitchDegrees = (pitchDegrees + deltaY * touchSensitivity).coerceIn(-85f, 85f)
        )
    }

    fun withGyroDelta(deltaYaw: Float, deltaPitch: Float, sensitivity: Float): CameraOrientation {
        return copy(
            yawDegrees = yawDegrees + deltaYaw * sensitivity,
            pitchDegrees = (pitchDegrees + deltaPitch * sensitivity).coerceIn(-85f, 85f)
        )
    }
}
