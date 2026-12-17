package com.syntax.videoplayer.player

import androidx.media3.common.Player

class PlaybackSpeedController(private val player: Player) {
    val speeds = listOf(0.25f, 0.5f, 0.75f, 1f, 1.25f, 1.5f, 1.75f, 2f)

    fun setSpeed(speed: Float) {
        require(speed in speeds)
        player.setPlaybackSpeed(speed)
    }

    fun currentSpeed(): Float = player.playbackParameters.speed
}
