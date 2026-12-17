package com.syntax.videoplayer.player

import android.content.Context
import android.content.res.ColorStateList
import android.graphics.Color
import android.widget.ImageView
import com.syntax.videoplayer.R

class PlayerIconView(
    context: Context,
    private var currentIcon: Icon
) : ImageView(context) {

    enum class Icon {
        BACK, PREVIOUS, PLAY, PAUSE, NEXT, LOCK, UNLOCK,
        FIT, STRETCH, ASPECT, AUDIO, SUBTITLES, SPEED, ROTATE
    }

    init {
        scaleType = ScaleType.FIT_CENTER
        imageTintList = ColorStateList.valueOf(Color.WHITE)
        setPadding(dp(9), dp(9), dp(9), dp(9))
        setIcon(currentIcon)
    }

    fun setIcon(value: Icon) {
        currentIcon = value
        contentDescription = value.name.lowercase()
        setImageResource(
            when (value) {
                Icon.BACK -> R.drawable.ic_player_back
                Icon.PREVIOUS -> R.drawable.ic_player_previous
                Icon.PLAY -> R.drawable.ic_player_play
                Icon.PAUSE -> R.drawable.ic_player_pause
                Icon.NEXT -> R.drawable.ic_player_next
                Icon.LOCK -> R.drawable.ic_player_lock
                Icon.UNLOCK -> R.drawable.ic_player_unlock
                Icon.FIT -> R.drawable.ic_player_fit
                Icon.STRETCH -> R.drawable.ic_player_stretch
                Icon.ASPECT -> R.drawable.ic_player_aspect
                Icon.AUDIO -> R.drawable.ic_player_audio
                Icon.SUBTITLES -> R.drawable.ic_player_subtitles
                Icon.SPEED -> R.drawable.ic_player_speed
                Icon.ROTATE -> R.drawable.ic_player_rotate
            }
        )
    }

    private fun dp(value: Int): Int =
        (value * resources.displayMetrics.density).toInt()
}
