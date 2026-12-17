package com.syntax.videoplayer.player

import android.content.Context
import android.view.GestureDetector
import android.view.MotionEvent
import android.view.ViewConfiguration
import android.widget.FrameLayout
import kotlin.math.abs

class PlaybackGestureLayout(context: Context) : FrameLayout(context) {
    var onSingleTap: ((Float, Float) -> Unit)? = null
    var onDoubleTap: ((Float) -> Unit)? = null
    var onGestureStart: ((Boolean, Boolean) -> Unit)? = null
    var onGestureMove: ((Float, Float) -> Unit)? = null
    var gestureTouchAllowed: ((Float, Float) -> Boolean)? = null

    private val slop = ViewConfiguration.get(context).scaledTouchSlop
    private var startX = 0f
    private var startY = 0f
    private var mode = 0
    private var trackingGesture = false

    var lastTouchY = 0f
        private set

    private val detector = GestureDetector(
        context,
        object : GestureDetector.SimpleOnGestureListener() {
            override fun onDown(e: MotionEvent): Boolean {
                startX = e.x
                startY = e.y
                lastTouchY = e.y
                mode = 0
                return true
            }

            override fun onSingleTapConfirmed(e: MotionEvent): Boolean {
                onSingleTap?.invoke(e.x, e.y)
                return true
            }

            override fun onDoubleTap(e: MotionEvent): Boolean {
                onDoubleTap?.invoke(e.x)
                return true
            }

            override fun onScroll(
                first: MotionEvent?,
                current: MotionEvent,
                distanceX: Float,
                distanceY: Float
            ): Boolean {
                if (mode == 0) {
                    val totalX = current.x - startX
                    val totalY = current.y - startY

                    if (abs(totalX) < slop && abs(totalY) < slop) return false

                    mode = if (abs(totalX) > abs(totalY)) 1 else 2
                    onGestureStart?.invoke(mode == 1, startX < width / 2f)
                }

                if (mode == 1) {
                    onGestureMove?.invoke(distanceX, 0f)
                } else {
                    onGestureMove?.invoke(0f, distanceY)
                }

                return true
            }
        }
    )

    override fun dispatchTouchEvent(event: MotionEvent): Boolean {
        when (event.actionMasked) {
            MotionEvent.ACTION_DOWN -> {
                trackingGesture = gestureTouchAllowed?.invoke(event.x, event.y) ?: true
            }
        }

        if (trackingGesture) {
            detector.onTouchEvent(event)
        }

        val handled = super.dispatchTouchEvent(event)

        if (event.actionMasked == MotionEvent.ACTION_UP ||
            event.actionMasked == MotionEvent.ACTION_CANCEL
        ) {
            trackingGesture = false
        }

        return handled
    }
}
