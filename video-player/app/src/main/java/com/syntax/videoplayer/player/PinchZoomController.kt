package com.syntax.videoplayer.player

import android.view.View

class PinchZoomController(private val target: View) {
    private var scale = 1f
    private var translationX = 0f
    private var translationY = 0f

    fun update(
        scaleFactor: Float,
        focusX: Float,
        focusY: Float,
        panX: Float,
        panY: Float
    ) {
        if (target.width <= 0 || target.height <= 0) return

        val oldScale = scale
        val newScale = (oldScale * scaleFactor).coerceIn(1f, 5f)
        val ratio = newScale / oldScale

        translationX = focusX + (translationX - focusX) * ratio + panX
        translationY = focusY + (translationY - focusY) * ratio + panY

        scale = newScale

        val maxX = target.width * (scale - 1f)
        val maxY = target.height * (scale - 1f)

        translationX = translationX.coerceIn(-maxX, 0f)
        translationY = translationY.coerceIn(-maxY, 0f)

        target.pivotX = 0f
        target.pivotY = 0f
        target.scaleX = scale
        target.scaleY = scale
        target.translationX = translationX
        target.translationY = translationY
    }

    fun reset() {
        scale = 1f
        translationX = 0f
        translationY = 0f

        target.scaleX = 1f
        target.scaleY = 1f
        target.translationX = 0f
        target.translationY = 0f
    }

    val isZoomed: Boolean
        get() = scale > 1.01f
}
