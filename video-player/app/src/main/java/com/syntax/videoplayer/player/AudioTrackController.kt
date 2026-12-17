package com.syntax.videoplayer.player

import android.app.Activity
import androidx.media3.common.C
import androidx.media3.common.Player
import androidx.media3.ui.TrackSelectionDialogBuilder

class AudioTrackController(
    private val activity: Activity,
    private val player: Player
) {
    fun show() {
        TrackSelectionDialogBuilder(
            activity,
            "Select audio track",
            player,
            C.TRACK_TYPE_AUDIO
        ).build().show()
    }
}
