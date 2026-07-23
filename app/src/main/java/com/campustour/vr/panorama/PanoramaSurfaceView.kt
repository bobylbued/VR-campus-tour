package com.campustour.vr.panorama

import android.content.Context
import android.opengl.GLSurfaceView
import android.view.MotionEvent
import android.view.Surface
import android.view.WindowManager

class PanoramaSurfaceView(
    context: Context,
    private val onOrientationChanged: (CameraOrientation) -> Unit
) : GLSurfaceView(context) {

    private val renderer = PanoramaRenderer(context, onOrientationChanged)

    private var lastTouchX = 0f
    private var lastTouchY = 0f
    private var touchEnabled = true

    init {
        setEGLContextClientVersion(2)
        setRenderer(renderer)
        renderMode = RENDERMODE_CONTINUOUSLY
    }

    var camera: CameraOrientation
        get() = renderer.camera
        set(value) {
            renderer.camera = value
        }

    var vrMode: Boolean
        get() = renderer.vrMode
        set(value) {
            renderer.vrMode = value
        }

    var gyroSensitivity: Float
        get() = renderer.gyroSensitivity
        set(value) {
            renderer.gyroSensitivity = value
        }

    fun setTouchEnabled(enabled: Boolean) {
        touchEnabled = enabled
    }

    fun loadPanorama(source: String) {
        queueEvent { renderer.loadPanorama(source) }
    }

    fun loadBitmap(bitmap: android.graphics.Bitmap) {
        queueEvent { renderer.loadBitmap(bitmap) }
    }

    override fun onTouchEvent(event: MotionEvent): Boolean {
        if (!touchEnabled) return false

        when (event.actionMasked) {
            MotionEvent.ACTION_DOWN -> {
                lastTouchX = event.x
                lastTouchY = event.y
            }
            MotionEvent.ACTION_MOVE -> {
                val deltaX = event.x - lastTouchX
                val deltaY = event.y - lastTouchY
                renderer.camera = renderer.camera.withTouchDelta(deltaX, deltaY)
                lastTouchX = event.x
                lastTouchY = event.y
            }
        }
        return true
    }

    fun applyGyroscopeRotation(rotationVector: FloatArray, sensitivity: Float) {
        val rotationMatrix = FloatArray(9)
        android.hardware.SensorManager.getRotationMatrixFromVector(rotationMatrix, rotationVector)

        val adjustedMatrix = FloatArray(9)
        val windowManager = context.getSystemService(Context.WINDOW_SERVICE) as WindowManager
        when (windowManager.defaultDisplay.rotation) {
            Surface.ROTATION_0 ->
                android.hardware.SensorManager.remapCoordinateSystem(
                    rotationMatrix,
                    android.hardware.SensorManager.AXIS_X,
                    android.hardware.SensorManager.AXIS_Z,
                    adjustedMatrix
                )
            Surface.ROTATION_90 ->
                android.hardware.SensorManager.remapCoordinateSystem(
                    rotationMatrix,
                    android.hardware.SensorManager.AXIS_Z,
                    android.hardware.SensorManager.AXIS_MINUS_X,
                    adjustedMatrix
                )
            Surface.ROTATION_180 ->
                android.hardware.SensorManager.remapCoordinateSystem(
                    rotationMatrix,
                    android.hardware.SensorManager.AXIS_MINUS_X,
                    android.hardware.SensorManager.AXIS_MINUS_Z,
                    adjustedMatrix
                )
            else ->
                android.hardware.SensorManager.remapCoordinateSystem(
                    rotationMatrix,
                    android.hardware.SensorManager.AXIS_MINUS_Z,
                    android.hardware.SensorManager.AXIS_X,
                    adjustedMatrix
                )
        }

        val orientation = FloatArray(3)
        android.hardware.SensorManager.getOrientation(adjustedMatrix, orientation)
        val yaw = Math.toDegrees(orientation[0].toDouble()).toFloat()
        val pitch = Math.toDegrees(orientation[1].toDouble()).toFloat()

        renderer.camera = CameraOrientation(yaw, pitch.coerceIn(-85f, 85f))
    }
}
