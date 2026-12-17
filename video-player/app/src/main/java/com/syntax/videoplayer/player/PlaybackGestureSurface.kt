package com.syntax.videoplayer.player

import android.content.Context
import android.view.GestureDetector
import android.view.MotionEvent
import android.view.ScaleGestureDetector
import android.view.View
import android.view.ViewConfiguration
import kotlin.math.abs

class PlaybackGestureSurface(context: Context) : View(context) {
    var onSingleTap: (() -> Unit)? = null
    var onDoubleTap: ((Float) -> Unit)? = null
    var onGestureStart: ((Boolean, Boolean) -> Unit)? = null
    var onGestureMove: ((Float, Float) -> Unit)? = null
    var onPinchGesture: ((Float, Float, Float, Float, Float) -> Unit)? = null
    var onPinchEnd: (() -> Unit)? = null

    private val slop = ViewConfiguration.get(context).scaledTouchSlop
    private var startX = 0f
    private var startY = 0f
    private var mode = 0
    private var multiTouch = false
    private var previousFocusX = 0f
    private var previousFocusY = 0f
    private var pendingScale = 1f

    private val scaleDetector = ScaleGestureDetector(
        context,
        object : ScaleGestureDetector.SimpleOnScaleGestureListener() {
            override fun onScale(detector: ScaleGestureDetector): Boolean {
                pendingScale *= detector.scaleFactor
                return true
            }
        }
    )

    private val detector = GestureDetector(
        context,
        object : GestureDetector.SimpleOnGestureListener() {
            override fun onDown(e: MotionEvent): Boolean {
                startX = e.x
                startY = e.y
                mode = 0
                return true
            }

            override fun onSingleTapConfirmed(e: MotionEvent): Boolean {
                if (!multiTouch) onSingleTap?.invoke()
                return true
            }

            override fun onDoubleTap(e: MotionEvent): Boolean {
                if (!multiTouch) onDoubleTap?.invoke(e.x)
                return true
            }

            override fun onScroll(
                first: MotionEvent?,
                current: MotionEvent,
                distanceX: Float,
                distanceY: Float
            ): Boolean {
                if (multiTouch) return true

                if (mode == 0) {
                    val dx = current.x - startX
                    val dy = current.y - startY
                    if (abs(dx) < slop && abs(dy) < slop) return false

                    mode = if (abs(dx) > abs(dy)) 1 else 2
                    onGestureStart?.invoke(mode == 1, startX < width / 2f)
                }

                if (mode == 1) onGestureMove?.invoke(current.x - startX, 0f)
                else onGestureMove?.invoke(0f, current.y - startY)

                return true
            }
        }
    )

    init {
        isClickable = true
        isFocusable = true
        setBackgroundColor(android.graphics.Color.TRANSPARENT)
    }

    override fun onTouchEvent(event: MotionEvent): Boolean {
        if (event.pointerCount >= 2 || multiTouch) {
            if (!multiTouch) {
                multiTouch = true
                mode = 3
                previousFocusX = (event.getX(0) + event.getX(1)) / 2f
                previousFocusY = (event.getY(0) + event.getY(1)) / 2f
            }

            pendingScale = 1f
            scaleDetector.onTouchEvent(event)

            if (event.pointerCount >= 2) {
                var focusX = 0f
                var focusY = 0f
                for (i in 0 until event.pointerCount) {
                    focusX += event.getX(i)
                    focusY += event.getY(i)
                }
                focusX /= event.pointerCount
                focusY /= event.pointerCount

                onPinchGesture?.invoke(
                    pendingScale,
                    focusX,
                    focusY,
                    focusX - previousFocusX,
                    focusY - previousFocusY
                )

                previousFocusX = focusX
                previousFocusY = focusY
            }

            if (event.actionMasked == MotionEvent.ACTION_UP ||
                event.actionMasked == MotionEvent.ACTION_CANCEL
            ) {
                multiTouch = false
                onPinchEnd?.invoke()
            }
            return true
        }

        detector.onTouchEvent(event)

        if (event.actionMasked == MotionEvent.ACTION_UP ||
            event.actionMasked == MotionEvent.ACTION_CANCEL
        ) {
            if (multiTouch) {
                multiTouch = false
                onPinchEnd?.invoke()
            }
        }
        return true
    }
}
