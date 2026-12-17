package com.syntax.videoplayer.player

import android.content.Context
import android.graphics.Color
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.view.View
import android.widget.LinearLayout
import android.widget.SeekBar
import android.widget.TextView
import androidx.media3.common.Player

class PlaybackTimelineView(context: Context) : LinearLayout(context) {

    private val handler = Handler(Looper.getMainLooper())
    private var player: Player? = null
    private var dragging = false
    private var seekingEnabled = true

    private val currentTime = TextView(context).apply {
        setTextColor(Color.WHITE)
        textSize = 12f
        text = "00:00"
        setPadding(8, 0, 8, 0)
    }

    private val totalTime = TextView(context).apply {
        setTextColor(Color.WHITE)
        textSize = 12f
        text = "00:00"
        setPadding(8, 0, 8, 0)
    }

    private val seekBar = SeekBar(context).apply {
        max = 1000
        progress = 0
        isEnabled = false
    }

    private val updater = object : Runnable {
        override fun run() {
            updateTimeline()
            handler.postDelayed(this, 250)
        }
    }

    init {
        orientation = HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL

        addView(currentTime, LayoutParams(LayoutParams.WRAP_CONTENT, LayoutParams.WRAP_CONTENT))

        addView(seekBar, LayoutParams(0, LayoutParams.WRAP_CONTENT, 1f))

        addView(totalTime, LayoutParams(LayoutParams.WRAP_CONTENT, LayoutParams.WRAP_CONTENT))

        seekBar.setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
            override fun onStartTrackingTouch(bar: SeekBar) {
                dragging = true
            }

            override fun onProgressChanged(bar: SeekBar, progress: Int, fromUser: Boolean) {
                if (fromUser && seekingEnabled) {
                    val duration = player?.duration ?: 0L
                    if (duration > 0) {
                        currentTime.text = formatTime(duration * progress / 1000L)
                    }
                }
            }

            override fun onStopTrackingTouch(bar: SeekBar) {
                if (!seekingEnabled) {
                    dragging = false
                    updateTimeline()
                    return
                }
                val duration = player?.duration ?: 0L
                if (duration > 0) {
                    player?.seekTo(duration * bar.progress / 1000L)
                }
                dragging = false
                updateTimeline()
            }
        })

        handler.post(updater)
    }

    fun setPlayer(value: Player?) {
        player = value
        updateTimeline()
    }

    fun setSeekingEnabled(enabled: Boolean) {
        seekingEnabled = enabled
        updateTimeline()
    }

    private fun updateTimeline() {
        val activePlayer = player ?: return
        val duration = activePlayer.duration
        val position = activePlayer.currentPosition.coerceAtLeast(0L)

        if (duration > 0) {
            totalTime.text = formatTime(duration)
            seekBar.isEnabled = seekingEnabled

            if (!dragging) {
                currentTime.text = formatTime(position)
                seekBar.progress = ((position.toDouble() / duration) * 1000)
                    .toInt().coerceIn(0, 1000)
            }
        } else {
            currentTime.text = formatTime(position)
            totalTime.text = "--:--"
            seekBar.progress = 0
            seekBar.isEnabled = false
        }
    }

    private fun formatTime(milliseconds: Long): String {
        val totalSeconds = (milliseconds / 1000).coerceAtLeast(0)
        val hours = totalSeconds / 3600
        val minutes = (totalSeconds % 3600) / 60
        val seconds = totalSeconds % 60

        return if (hours > 0) {
            "%d:%02d:%02d".format(hours, minutes, seconds)
        } else {
            "%02d:%02d".format(minutes, seconds)
        }
    }

    override fun onDetachedFromWindow() {
        handler.removeCallbacks(updater)
        super.onDetachedFromWindow()
    }
}

