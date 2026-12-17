package com.syntax.videoplayer.player

import android.app.Activity
import android.content.pm.ActivityInfo

class VideoRotationController(private val activity: Activity) {
    private val orientations = intArrayOf(
        ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE,
        ActivityInfo.SCREEN_ORIENTATION_PORTRAIT,
        ActivityInfo.SCREEN_ORIENTATION_REVERSE_LANDSCAPE,
        ActivityInfo.SCREEN_ORIENTATION_REVERSE_PORTRAIT
    )

    private var orientationIndex = 0

    var rotationDegrees: Int = 0
        private set

    init {
        activity.requestedOrientation = orientations[orientationIndex]
    }

    fun rotateClockwise(): Int {
        orientationIndex = (orientationIndex + 1) % orientations.size
        rotationDegrees = (rotationDegrees + 90) % 360
        activity.requestedOrientation = orientations[orientationIndex]
        return rotationDegrees
    }

    fun reset() {
        orientationIndex = 0
        rotationDegrees = 0
        activity.requestedOrientation = orientations[orientationIndex]
    }
}
