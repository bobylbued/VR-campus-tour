package com.campustour.vr.panorama

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.opengl.GLES20
import android.opengl.GLSurfaceView
import android.opengl.GLUtils
import android.opengl.Matrix
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.nio.FloatBuffer
import javax.microedition.khronos.egl.EGLConfig
import javax.microedition.khronos.opengles.GL10
import kotlin.math.cos
import kotlin.math.sin

class PanoramaRenderer(
    private val context: Context,
    private val onOrientationChanged: (CameraOrientation) -> Unit
) : GLSurfaceView.Renderer {

    private val projectionMatrix = FloatArray(16)
    private val viewMatrix = FloatArray(16)
    private val mvpMatrix = FloatArray(16)

    private var program = 0
    private var positionHandle = 0
    private var texCoordHandle = 0
    private var mvpHandle = 0
    private var textureHandle = 0
    private var samplerHandle = 0

    private var textureId = 0
    private var pendingBitmap: Bitmap? = null
    private var viewWidth = 1
    private var viewHeight = 1

    var camera = CameraOrientation()
    var vrMode = false
    var gyroSensitivity = 1f

    private val sphereVertices: FloatBuffer
    private val sphereTexCoords: FloatBuffer
    private val indexBuffer: ByteBuffer

    init {
        val (vertices, texCoords, indices) = buildSphere(radius = 50f, stacks = 32, slices = 64)
        sphereVertices = floatBuffer(vertices)
        sphereTexCoords = floatBuffer(texCoords)
        indexBuffer = ByteBuffer.allocateDirect(indices.size).order(ByteOrder.nativeOrder())
        indexBuffer.put(indices)
        indexBuffer.position(0)
    }

    fun loadPanorama(source: String) {
        pendingBitmap = when {
            source.startsWith("asset:///") -> {
                val assetPath = source.removePrefix("asset:///")
                context.assets.open(assetPath).use { BitmapFactory.decodeStream(it) }
            }
            source.startsWith("file:///") -> {
                BitmapFactory.decodeFile(Uri.parse(source).path)
            }
            else -> {
                // Network URLs are pre-fetched by the ViewModel and passed as file/content URIs.
                BitmapFactory.decodeFile(source)
            }
        }
    }

    fun loadBitmap(bitmap: Bitmap) {
        pendingBitmap = bitmap
    }

    override fun onSurfaceCreated(gl: GL10?, config: EGLConfig?) {
        GLES20.glClearColor(0f, 0f, 0f, 1f)
        GLES20.glEnable(GLES20.GL_DEPTH_TEST)
        GLES20.glEnable(GLES20.GL_CULL_FACE)
        GLES20.glCullFace(GLES20.GL_FRONT)

        program = buildProgram(VERTEX_SHADER, FRAGMENT_SHADER)
        positionHandle = GLES20.glGetAttribLocation(program, "aPosition")
        texCoordHandle = GLES20.glGetAttribLocation(program, "aTexCoord")
        mvpHandle = GLES20.glGetUniformLocation(program, "uMvpMatrix")
        samplerHandle = GLES20.glGetUniformLocation(program, "uTexture")
    }

    override fun onSurfaceChanged(gl: GL10?, width: Int, height: Int) {
        viewWidth = width
        viewHeight = height
        GLES20.glViewport(0, 0, width, height)
        val aspect = width.toFloat() / height.toFloat()
        Matrix.perspectiveM(projectionMatrix, 0, 90f, aspect, 0.1f, 200f)
    }

    override fun onDrawFrame(gl: GL10?) {
        pendingBitmap?.let { bitmap ->
            uploadTexture(bitmap)
            bitmap.recycle()
            pendingBitmap = null
        }

        GLES20.glClear(GLES20.GL_COLOR_BUFFER_BIT or GLES20.GL_DEPTH_BUFFER_BIT)

        if (vrMode) {
            val halfWidth = viewWidth / 2
            drawEye(0, halfWidth, -0.03f)
            drawEye(halfWidth, halfWidth, 0.03f)
        } else {
            drawEye(0, viewWidth, 0f)
        }

        onOrientationChanged(camera)
    }

    private fun drawEye(x: Int, width: Int, eyeOffset: Float) {
        GLES20.glViewport(x, 0, width, viewHeight)
        updateViewMatrix(eyeOffset)
        Matrix.multiplyMM(mvpMatrix, 0, projectionMatrix, 0, viewMatrix, 0)

        if (textureId == 0) return

        GLES20.glUseProgram(program)
        GLES20.glUniformMatrix4fv(mvpHandle, 1, false, mvpMatrix, 0)
        GLES20.glActiveTexture(GLES20.GL_TEXTURE0)
        GLES20.glBindTexture(GLES20.GL_TEXTURE_2D, textureId)
        GLES20.glUniform1i(samplerHandle, 0)

        sphereVertices.position(0)
        GLES20.glEnableVertexAttribArray(positionHandle)
        GLES20.glVertexAttribPointer(positionHandle, 3, GLES20.GL_FLOAT, false, 0, sphereVertices)

        sphereTexCoords.position(0)
        GLES20.glEnableVertexAttribArray(texCoordHandle)
        GLES20.glVertexAttribPointer(texCoordHandle, 2, GLES20.GL_FLOAT, false, 0, sphereTexCoords)

        GLES20.glDrawElements(
            GLES20.GL_TRIANGLES,
            indexBuffer.capacity(),
            GLES20.GL_UNSIGNED_BYTE,
            indexBuffer
        )

        GLES20.glDisableVertexAttribArray(positionHandle)
        GLES20.glDisableVertexAttribArray(texCoordHandle)
    }

    private fun updateViewMatrix(eyeOffset: Float) {
        Matrix.setIdentityM(viewMatrix, 0)
        Matrix.rotateM(viewMatrix, 0, -camera.pitchDegrees, 1f, 0f, 0f)
        Matrix.rotateM(viewMatrix, 0, -camera.yawDegrees, 0f, 1f, 0f)
        Matrix.translateM(viewMatrix, 0, eyeOffset * 100f, 0f, 0f)
    }

    private fun uploadTexture(bitmap: Bitmap) {
        if (textureId != 0) {
            GLES20.glDeleteTextures(1, intArrayOf(textureId), 0)
        }
        val ids = IntArray(1)
        GLES20.glGenTextures(1, ids, 0)
        textureId = ids[0]
        GLES20.glBindTexture(GLES20.GL_TEXTURE_2D, textureId)
        GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D, GLES20.GL_TEXTURE_MIN_FILTER, GLES20.GL_LINEAR)
        GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D, GLES20.GL_TEXTURE_MAG_FILTER, GLES20.GL_LINEAR)
        GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D, GLES20.GL_TEXTURE_WRAP_S, GLES20.GL_CLAMP_TO_EDGE)
        GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D, GLES20.GL_TEXTURE_WRAP_T, GLES20.GL_CLAMP_TO_EDGE)
        GLUtils.texImage2D(GLES20.GL_TEXTURE_2D, 0, bitmap, 0)
    }

    private fun buildProgram(vertexSource: String, fragmentSource: String): Int {
        val vertexShader = compileShader(GLES20.GL_VERTEX_SHADER, vertexSource)
        val fragmentShader = compileShader(GLES20.GL_FRAGMENT_SHADER, fragmentSource)
        val program = GLES20.glCreateProgram()
        GLES20.glAttachShader(program, vertexShader)
        GLES20.glAttachShader(program, fragmentShader)
        GLES20.glLinkProgram(program)
        return program
    }

    private fun compileShader(type: Int, source: String): Int {
        val shader = GLES20.glCreateShader(type)
        GLES20.glShaderSource(shader, source)
        GLES20.glCompileShader(shader)
        return shader
    }

    private fun floatBuffer(values: FloatArray): FloatBuffer =
        ByteBuffer.allocateDirect(values.size * 4)
            .order(ByteOrder.nativeOrder())
            .asFloatBuffer()
            .put(values)
            .apply { position(0) }

    private fun buildSphere(
        radius: Float,
        stacks: Int,
        slices: Int
    ): Triple<FloatArray, FloatArray, ByteArray> {
        val vertices = mutableListOf<Float>()
        val texCoords = mutableListOf<Float>()
        val indices = mutableListOf<Byte>()

        for (i in 0..stacks) {
            val stackAngle = Math.PI / 2 - i * Math.PI / stacks
            val xy = radius * cos(stackAngle).toFloat()
            val z = radius * sin(stackAngle).toFloat()

            for (j in 0..slices) {
                val sliceAngle = j * 2 * Math.PI / slices
                val x = xy * cos(sliceAngle).toFloat()
                val y = xy * sin(sliceAngle).toFloat()
                vertices.addAll(listOf(x, y, z))
                texCoords.addAll(listOf(j.toFloat() / slices, i.toFloat() / stacks))
            }
        }

        val stride = slices + 1
        for (i in 0 until stacks) {
            for (j in 0 until slices) {
                val first = (i * stride + j).toByte()
                val second = (first + stride).toByte()
                indices.addAll(listOf(first, (first + 1).toByte(), second))
                indices.addAll(listOf((first + 1).toByte(), (second + 1).toByte(), second))
            }
        }

        return Triple(vertices.toFloatArray(), texCoords.toFloatArray(), indices.toByteArray())
    }

    companion object {
        private const val VERTEX_SHADER = """
            uniform mat4 uMvpMatrix;
            attribute vec4 aPosition;
            attribute vec2 aTexCoord;
            varying vec2 vTexCoord;
            void main() {
                gl_Position = uMvpMatrix * aPosition;
                vTexCoord = aTexCoord;
            }
        """

        private const val FRAGMENT_SHADER = """
            precision mediump float;
            varying vec2 vTexCoord;
            uniform sampler2D uTexture;
            void main() {
                gl_FragColor = texture2D(uTexture, vTexCoord);
            }
        """
    }
}
