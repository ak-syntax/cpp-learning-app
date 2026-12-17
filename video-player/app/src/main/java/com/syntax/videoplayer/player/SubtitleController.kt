package com.syntax.videoplayer.player

import android.app.Activity
import android.net.Uri
import android.provider.OpenableColumns
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.MimeTypes
import androidx.media3.common.Player
import androidx.media3.ui.TrackSelectionDialogBuilder

class SubtitleController(
    private val activity: Activity,
    private val player: Player
) {
    fun showEmbeddedSubtitles() {
        TrackSelectionDialogBuilder(
            activity,
            "Select subtitle track",
            player,
            C.TRACK_TYPE_TEXT
        ).build().show()
    }

    fun addExternalSubtitle(uri: Uri): Boolean {
        val current = player.currentMediaItem ?: return false
        val resolver = activity.contentResolver

        val displayName = resolver.query(
            uri,
            arrayOf(OpenableColumns.DISPLAY_NAME),
            null,
            null,
            null
        )?.use { cursor ->
            if (cursor.moveToFirst()) cursor.getString(0) else null
        }

        val extension = (displayName ?: uri.lastPathSegment)
            ?.substringAfterLast('.', "")
            ?.lowercase()

        val providerMime = resolver.getType(uri)?.lowercase()

        val mimeType = when {
            extension == "srt" ||
                providerMime == "application/x-subrip" ||
                providerMime == "application/srt" ->
                MimeTypes.APPLICATION_SUBRIP

            extension == "vtt" ||
                providerMime == "text/vtt" ->
                MimeTypes.TEXT_VTT

            extension == "ass" || extension == "ssa" ||
                providerMime?.contains("ssa") == true ||
                providerMime?.contains("ass") == true ->
                MimeTypes.TEXT_SSA

            extension == "ttml" || extension == "xml" ||
                providerMime?.contains("ttml") == true ->
                MimeTypes.APPLICATION_TTML

            else -> return false
        }

        val subtitles = current.localConfiguration
            ?.subtitleConfigurations.orEmpty()

        if (subtitles.any { it.uri == uri }) return false

        val configuration = MediaItem.SubtitleConfiguration.Builder(uri)
            .setMimeType(mimeType)
            .setLanguage("und")
            .setSelectionFlags(C.SELECTION_FLAG_DEFAULT)
            .build()

        val updated = current.buildUpon()
            .setSubtitleConfigurations(subtitles + configuration)
            .build()

        val position = player.currentPosition
        val wasPlaying = player.playWhenReady
        val playbackSpeed = player.playbackParameters.speed

        player.setMediaItem(updated, position)
        player.prepare()
        player.playWhenReady = wasPlaying
        player.setPlaybackSpeed(playbackSpeed)

        return true
    }
}
