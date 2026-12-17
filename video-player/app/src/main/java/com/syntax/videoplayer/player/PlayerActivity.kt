package com.syntax.videoplayer.player

import android.app.Activity
import android.content.pm.ActivityInfo
import android.content.Intent
import android.net.Uri
import android.app.AlertDialog
import android.media.AudioManager
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import androidx.media3.common.MediaItem
import androidx.media3.common.Player
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.ui.AspectRatioFrameLayout
import androidx.media3.ui.PlayerView
import kotlin.math.roundToInt

class PlayerActivity : Activity() {
    private var player: ExoPlayer? = null
    private lateinit var playerView: PlayerView
    private lateinit var root: FrameLayout
    private lateinit var gestureSurface: PlaybackGestureSurface
    private lateinit var pinchZoomController: PinchZoomController
    private lateinit var feedback: TextView
    private lateinit var lockButton: PlayerIconView
    private lateinit var aspectButton: PlayerIconView
    private lateinit var playButton: PlayerIconView
    private lateinit var previousButton: PlayerIconView
    private lateinit var nextButton: PlayerIconView
    private lateinit var titleView: TextView
    private lateinit var topBar: LinearLayout
    private lateinit var playbackTimeline: PlaybackTimelineView
    private lateinit var bottomControls: LinearLayout
    private lateinit var timelineRow: LinearLayout
    private lateinit var controlsRow: LinearLayout
    private lateinit var toolRow: LinearLayout
    private lateinit var rotationButton: PlayerIconView
    private lateinit var speedButton: PlayerIconView
    private lateinit var audioController: AudioTrackController
    private lateinit var subtitleController: SubtitleController
    private lateinit var speedController: PlaybackSpeedController
    private lateinit var rotationController: VideoRotationController
    private var seekStartPosition = 0L

    private var playlistUris = arrayListOf<String>()
    private var playlistTitles = arrayListOf<String>()
    private var playlistIndex = 0

    private var locked = false
    private var controlsVisible = true
    private var aspectIndex = 0
    private var gestureLeftSide = false
    private var brightnessDelta = 0f
    private var volumeDelta = 0f
    private var startVolume = 0
    private var startBrightness = 0.5f

    private val controlHandler = Handler(Looper.getMainLooper())
    private val autoHideControls = Runnable { hideControls() }
    private val autoHideLockButton = Runnable {
        if (locked && ::lockButton.isInitialized) lockButton.visibility = View.GONE
    }

    private val audioManager by lazy {
        getSystemService(AUDIO_SERVICE) as AudioManager
    }

    private val aspectModes = intArrayOf(
        AspectRatioFrameLayout.RESIZE_MODE_FIT,
        AspectRatioFrameLayout.RESIZE_MODE_ZOOM,
        AspectRatioFrameLayout.RESIZE_MODE_FILL
    )

    private val aspectNames = arrayOf("FIT", "ZOOM", "FILL")

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        enterImmersiveMode()

        playlistUris = intent.getStringArrayListExtra(EXTRA_PLAYLIST_URIS) ?: arrayListOf()
        playlistTitles = intent.getStringArrayListExtra(EXTRA_PLAYLIST_TITLES) ?: arrayListOf()
        playlistIndex = intent.getIntExtra(EXTRA_PLAYLIST_INDEX, 0)

        val uri = intent.getStringExtra(EXTRA_VIDEO_URI)
        if (uri.isNullOrBlank()) {
            finish()
            return
        }

        root = FrameLayout(this).apply {
            setBackgroundColor(0xFF000000.toInt())
        }

        playerView = PlayerView(this).apply {
            useController = false
            resizeMode = aspectModes[aspectIndex]
        }

        root.addView(playerView, FrameLayout.LayoutParams(-1, -1))
        rotationController = VideoRotationController(this)
        pinchZoomController = PinchZoomController(playerView)

        gestureSurface = PlaybackGestureSurface(this).apply {
            onPinchGesture = { factor, focusX, focusY, panX, panY ->
                if (!locked) {
                    pinchZoomController.update(factor, focusX, focusY, panX, panY)
                    showFeedback("Zoom ${"%.1f".format(playerView.scaleX)}x")
                }
            }
            onPinchEnd = {
                if (!locked) scheduleAutoHide()
            }
            onSingleTap = {
                if (!locked) {
                    if (controlsVisible) hideControls()
                    else showControls(true)
                }
            }
            onDoubleTap = { x ->
                if (!locked) {
                    showControls(true)
                    val current = player?.currentPosition ?: 0L
                    val offset = if (x < root.width / 2f) -10_000L else 10_000L
                    val duration = player?.duration?.takeIf { it > 0 } ?: Long.MAX_VALUE
                    player?.seekTo((current + offset).coerceIn(0L, duration))
                    showFeedback(if (offset < 0) "−10 seconds" else "+10 seconds")
                }
            }
            onGestureStart = { horizontal, leftSide ->
                if (!locked) {
                    gestureLeftSide = leftSide
                    startVolume = audioManager.getStreamVolume(AudioManager.STREAM_MUSIC)
                    startBrightness = window.attributes.screenBrightness
                        .takeIf { it >= 0f } ?: 0.5f
                    volumeDelta = 0f
                    brightnessDelta = 0f
                    seekStartPosition = player?.currentPosition ?: 0L
                    showControls(true)
                    showFeedback(
                        if (horizontal) "Seeking"
                        else if (leftSide) "Brightness" else "Volume"
                    )
                }
            }
            onGestureMove = { dx, dy ->
                if (!locked) {
                    if (dx != 0f) {
                        val duration = player?.duration?.takeIf { it > 0 } ?: 0L
                        if (duration > 0 && root.width > 0) {
                            val offset = (dx / root.width * duration * 0.15f).roundToInt().toLong()
                            player?.seekTo((seekStartPosition + offset).coerceIn(0L, duration))
                            showFeedback(formatTime(player?.currentPosition ?: 0L))
                        }
                    } else if (dy != 0f && root.height > 0) {
                        if (gestureLeftSide) {
                            brightnessDelta = -dy / root.height
                            val value = (startBrightness + brightnessDelta * 1.5f)
                                .coerceIn(0.02f, 1f)
                            val attributes = window.attributes
                            attributes.screenBrightness = value
                            window.attributes = attributes
                            showFeedback("Brightness ${(value * 100).roundToInt()}%")
                        } else {
                            volumeDelta = -dy / root.height
                            val max = audioManager.getStreamMaxVolume(AudioManager.STREAM_MUSIC)
                            val value = (startVolume + volumeDelta * max * 1.5f)
                                .roundToInt().coerceIn(0, max)
                            audioManager.setStreamVolume(AudioManager.STREAM_MUSIC, value, 0)
                            showFeedback(
                                "Volume ${(value * 100f / max.coerceAtLeast(1)).roundToInt()}%"
                            )
                        }
                    }
                    scheduleAutoHide()
                }
            }
        }
        root.addView(gestureSurface, FrameLayout.LayoutParams(-1, -1))

        buildOverlay()
        setContentView(root)

        player = ExoPlayer.Builder(this).build().also { exoPlayer ->
            playerView.player = exoPlayer
            audioController = AudioTrackController(this, exoPlayer)
            subtitleController = SubtitleController(this, exoPlayer)
            speedController = PlaybackSpeedController(exoPlayer)
            playbackTimeline.setPlayer(exoPlayer)

            if (playlistUris.isNotEmpty()) {
                playlistIndex = playlistIndex.coerceIn(0, playlistUris.lastIndex)
                exoPlayer.setMediaItem(MediaItem.fromUri(playlistUris[playlistIndex]))
                titleView.text = playlistTitles.getOrNull(playlistIndex) ?: "Now playing"
        resetVideoProperties()
            } else {
                exoPlayer.setMediaItem(MediaItem.fromUri(uri))
                titleView.text = intent.getStringExtra(EXTRA_VIDEO_TITLE) ?: "Now playing"
            }

            exoPlayer.addListener(object : Player.Listener {
                override fun onIsPlayingChanged(isPlaying: Boolean) {
                    updatePlayIcon(isPlaying)

                    if (isPlaying) {
                        scheduleAutoHide()
                    } else {
                        showControls(false)
                    }
                }
            })

            exoPlayer.prepare()
            exoPlayer.playWhenReady = true
            updatePlayIcon(exoPlayer.isPlaying)
        }

        scheduleAutoHide()
    }

    private fun buildOverlay() {
        topBar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(0, 0, 0, 0)
            setBackgroundColor(0x66000000)
        }

        val backButton = PlayerIconView(this, PlayerIconView.Icon.BACK).apply {
            contentDescription = "Back"
            setOnClickListener { finish() }
        }
        topBar.addView(backButton, LinearLayout.LayoutParams(dp(48), dp(48)))

        titleView = TextView(this).apply {
            text = intent.getStringExtra(EXTRA_VIDEO_TITLE) ?: "Now playing"
            textSize = 15f
            maxLines = 1
            setTextColor(-1)
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(12), 0, dp(8), 0)
        }
        topBar.addView(titleView, LinearLayout.LayoutParams(0, dp(48), 1f))
        topBar.addView(makeIconButton(PlayerIconView.Icon.AUDIO, "Audio tracks") {
            if (!locked) audioController.show()
        }, LinearLayout.LayoutParams(dp(44), dp(48)))
        topBar.addView(makeIconButton(PlayerIconView.Icon.SUBTITLES, "Subtitles") {
            if (!locked) showSubtitleOptions()
        }, LinearLayout.LayoutParams(dp(44), dp(48)))

        val topParams = FrameLayout.LayoutParams(-1, -2, Gravity.TOP)
        topParams.topMargin = 0
        root.addView(topBar, topParams)

        aspectButton = makeIconButton(
            PlayerIconView.Icon.ASPECT,
            "Change aspect ratio"
        ) {
            if (!locked) {
                aspectIndex = (aspectIndex + 1) % aspectModes.size
                playerView.resizeMode = aspectModes[aspectIndex]
                val nextAspectIndex = (aspectIndex + 1) % aspectModes.size
                aspectButton.setIcon(
                    when (nextAspectIndex) {
                        0 -> PlayerIconView.Icon.FIT
                        1 -> PlayerIconView.Icon.ASPECT
                        else -> PlayerIconView.Icon.STRETCH
                    }
                )
                aspectButton.contentDescription = "Next aspect ratio: ${aspectNames[nextAspectIndex]}"
                showFeedback("Aspect: ${aspectNames[aspectIndex]}")
                scheduleAutoHide()
            }
        }

        previousButton = makeIconButton(
            PlayerIconView.Icon.PREVIOUS,
            "Previous video"
        ) {
            if (!locked) playPrevious()
        }

        playButton = makeIconButton(
            PlayerIconView.Icon.PAUSE,
            "Pause"
        ) {
            if (!locked) {
                player?.let {
                    if (it.isPlaying) it.pause() else it.play()
                }
            }
        }

        nextButton = makeIconButton(
            PlayerIconView.Icon.NEXT,
            "Next video"
        ) {
            if (!locked) playNext()
        }

        lockButton = makeIconButton(
            PlayerIconView.Icon.UNLOCK,
            "Lock controls"
        ) {
            locked = !locked
            lockButton.setIcon(
                if (locked) PlayerIconView.Icon.LOCK
                else PlayerIconView.Icon.UNLOCK
            )
            lockButton.contentDescription =
                if (locked) "Unlock controls" else "Lock controls"

            previousButton.isEnabled = !locked
            playButton.isEnabled = !locked
            nextButton.isEnabled = !locked
            aspectButton.isEnabled = !locked
            toolRow.visibility = if (locked) View.GONE else View.VISIBLE
            playbackTimeline.setSeekingEnabled(!locked)

            if (locked) {
                controlHandler.removeCallbacks(autoHideControls)
                controlsVisible = true
                topBar.visibility = View.GONE
                timelineRow.visibility = View.GONE
                previousButton.visibility = View.GONE
                playButton.visibility = View.GONE
                nextButton.visibility = View.GONE
                aspectButton.visibility = View.GONE
                toolRow.visibility = View.GONE
                controlsRow.gravity = Gravity.START
                bottomControls.setBackgroundColor(android.graphics.Color.TRANSPARENT)
                bottomControls.setPadding(dp(8), 0, dp(8), dp(8))
                feedback.visibility = View.GONE
                bottomControls.visibility = View.VISIBLE
            } else {
                timelineRow.visibility = View.VISIBLE
                previousButton.visibility = View.VISIBLE
                playButton.visibility = View.VISIBLE
                nextButton.visibility = View.VISIBLE
                aspectButton.visibility = View.VISIBLE
                toolRow.visibility = View.VISIBLE
                controlsRow.gravity = Gravity.CENTER
                bottomControls.setBackgroundColor(0xAA000000.toInt())
                bottomControls.setPadding(dp(12), dp(4), dp(12), dp(10))
                topBar.visibility = View.VISIBLE
                bottomControls.visibility = View.VISIBLE
                showFeedback("Screen unlocked")
                scheduleAutoHide()
            }
        }

        timelineRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            playbackTimeline = PlaybackTimelineView(this@PlayerActivity)
            addView(playbackTimeline, LinearLayout.LayoutParams(-1, -2))
        }

        controlsRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER
            setPadding(0, dp(2), 0, dp(4))

            addView(lockButton, iconLayoutParams())
            addView(View(this@PlayerActivity), LinearLayout.LayoutParams(0, 1, 1f))
            addView(previousButton, iconLayoutParams())
            addView(playButton, iconLayoutParams())
            addView(nextButton, iconLayoutParams())
            addView(View(this@PlayerActivity), LinearLayout.LayoutParams(0, 1, 1f))
            addView(aspectButton, iconLayoutParams())
        }

        toolRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.START or Gravity.CENTER_VERTICAL
            setPadding(dp(8), 0, dp(8), 0)

            speedButton = makeIconButton(PlayerIconView.Icon.SPEED, "Playback speed") {
                if (!locked) showSpeedOptions()
            }
            addView(speedButton, LinearLayout.LayoutParams(dp(44), dp(42)))

            rotationButton = makeIconButton(PlayerIconView.Icon.ROTATE, "Rotate video") {
                if (!locked) {
                    val degrees = rotationController.rotateClockwise()
                    showFeedback("Rotation: ${degrees}°")
                }
            }
            addView(rotationButton, LinearLayout.LayoutParams(dp(44), dp(42)))
        }

        val toolParams = FrameLayout.LayoutParams(-1, dp(42), Gravity.TOP)
        toolParams.topMargin = dp(48)
        root.addView(toolRow, toolParams)

        bottomControls = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setPadding(dp(12), dp(4), dp(12), dp(10))
            setBackgroundColor(0xAA000000.toInt())

            addView(timelineRow, LinearLayout.LayoutParams(-1, -2))
            addView(controlsRow, LinearLayout.LayoutParams(-1, -2))
        }

        root.addView(
            bottomControls,
            FrameLayout.LayoutParams(-1, -2, Gravity.BOTTOM)
        )

        feedback = TextView(this).apply {
            textSize = 16f
            setTextColor(-1)
            setPadding(dp(18), dp(12), dp(18), dp(12))
            setBackgroundColor(0xAA000000.toInt())
            gravity = Gravity.CENTER
            visibility = View.GONE
        }

        root.addView(feedback, FrameLayout.LayoutParams(-2, -2, Gravity.CENTER))
    }

    private fun makeToolButton(label: String, action: () -> Unit): TextView {
        return TextView(this).apply {
            text = label
            textSize = 12f
            setTextColor(-1)
            gravity = Gravity.CENTER
            isClickable = true
            isFocusable = true
            setBackgroundResource(android.R.drawable.list_selector_background)
            setOnClickListener {
                if (!locked) {
                    action()
                    scheduleAutoHide()
                }
            }
        }
    }

    private fun showSubtitleOptions() {
        AlertDialog.Builder(this)
            .setTitle("Subtitles")
            .setItems(arrayOf("Select embedded subtitle", "Load subtitle file")) { _, which ->
                if (which == 0) {
                    subtitleController.showEmbeddedSubtitles()
                } else {
                    val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                        addCategory(Intent.CATEGORY_OPENABLE)
                        type = "*/*"
                        putExtra(Intent.EXTRA_MIME_TYPES, arrayOf(
                            "application/x-subrip",
                            "text/vtt",
                            "text/x-ssa",
                            "application/ttml+xml",
                            "text/plain"
                        ))
                        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION)
                    }
                    startActivityForResult(intent, REQUEST_SUBTITLE)
                }
            }
            .show()
    }

    private fun showSpeedOptions() {
        val speeds = speedController.speeds
        val labels = speeds.map { "${it}×" }.toTypedArray()
        val selected = speeds.indexOf(speedController.currentSpeed()).coerceAtLeast(3)

        AlertDialog.Builder(this)
            .setTitle("Playback speed")
            .setSingleChoiceItems(labels, selected) { dialog, which ->
                val speed = speeds[which]
                speedController.setSpeed(speed)
                showFeedback("Speed: ${speed}×")
                dialog.dismiss()
            }
            .setNegativeButton("Cancel", null)
            .show()
    }

    private fun findToolButton(label: String): TextView? {
        for (index in 0 until toolRow.childCount) {
            val child = toolRow.getChildAt(index)
            if (child is TextView && child.text.toString() == label) return child
        }
        return toolRow.getChildAt(2) as? TextView
    }

    @Deprecated("Deprecated in Android")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode == REQUEST_SUBTITLE && resultCode == RESULT_OK) {
            val uri: Uri = data?.data ?: return
            try {
                contentResolver.takePersistableUriPermission(
                    uri,
                    Intent.FLAG_GRANT_READ_URI_PERMISSION
                )
            } catch (_: SecurityException) {
            }

            if (!subtitleController.addExternalSubtitle(uri)) {
                showFeedback("Unsupported subtitle file")
            } else {
                showFeedback("Subtitle loaded")
            }
        }
    }

    private fun makeIconButton(
        icon: PlayerIconView.Icon,
        description: String,
        action: () -> Unit
    ): PlayerIconView {
        return PlayerIconView(this, icon).apply {
            contentDescription = description
            isClickable = true
            isFocusable = true
            setBackgroundResource(android.R.drawable.list_selector_background)
            setOnClickListener { action() }
        }
    }

    private fun iconLayoutParams() =
        LinearLayout.LayoutParams(dp(54), dp(50))

    private fun playPrevious() {
        if (playlistUris.isEmpty() || playlistIndex <= 0) {
            showFeedback("First video")
            return
        }
        playlistIndex--
        playPlaylistItem()
    }

    private fun playNext() {
        if (playlistUris.isEmpty() || playlistIndex >= playlistUris.lastIndex) {
            showFeedback("Last video")
            return
        }
        playlistIndex++
        playPlaylistItem()
    }

    private fun resetVideoProperties() {
        speedController.setSpeed(1f)
        aspectIndex = 0
        playerView.resizeMode = aspectModes[aspectIndex]
        aspectButton.setIcon(PlayerIconView.Icon.ASPECT)
        aspectButton.contentDescription = "Next aspect ratio: ZOOM"
        pinchZoomController.reset()
    }

    private fun playPlaylistItem() {
        val uri = playlistUris.getOrNull(playlistIndex) ?: return

        titleView.text = playlistTitles.getOrNull(playlistIndex) ?: "Now playing"
        resetVideoProperties()

        player?.let {
            it.setMediaItem(MediaItem.fromUri(uri))
            it.prepare()
            it.play()
        }

        showFeedback(titleView.text.toString())
        scheduleAutoHide()
    }

    private fun updatePlayIcon(isPlaying: Boolean) {
        if (::playButton.isInitialized) {
            playButton.setIcon(
                if (isPlaying) PlayerIconView.Icon.PAUSE
                else PlayerIconView.Icon.PLAY
            )
            playButton.contentDescription = if (isPlaying) "Pause" else "Play"
        }
    }

    private fun showLockButton() {
        if (!locked || !::lockButton.isInitialized) return
        lockButton.visibility = View.VISIBLE
        scheduleLockButtonAutoHide()
    }

    private fun scheduleLockButtonAutoHide() {
        controlHandler.removeCallbacks(autoHideLockButton)
        if (locked) controlHandler.postDelayed(autoHideLockButton, 3000)
    }

    private fun showControls(schedule: Boolean) {
        controlsVisible = true

        if (locked) {
            if (::topBar.isInitialized) topBar.visibility = View.GONE
            if (::toolRow.isInitialized) toolRow.visibility = View.GONE
            if (::timelineRow.isInitialized) timelineRow.visibility = View.GONE
            if (::bottomControls.isInitialized) bottomControls.visibility = View.VISIBLE
            return
        }

        if (::topBar.isInitialized) topBar.visibility = View.VISIBLE

        if (::toolRow.isInitialized) toolRow.visibility = View.VISIBLE
        if (::bottomControls.isInitialized) bottomControls.visibility = View.VISIBLE

        controlHandler.removeCallbacks(autoHideControls)

        if (schedule && !locked && player?.isPlaying == true) {
            controlHandler.postDelayed(autoHideControls, 3000)
        }
    }

    private fun hideControls() {
        if (locked) return

        controlsVisible = false

        if (::topBar.isInitialized) topBar.visibility = View.GONE

        if (::toolRow.isInitialized) toolRow.visibility = View.GONE
        if (::bottomControls.isInitialized) bottomControls.visibility = View.GONE

        controlHandler.removeCallbacks(autoHideControls)
    }

    private fun scheduleAutoHide() {
        controlHandler.removeCallbacks(autoHideControls)

        if (controlsVisible && !locked && player?.isPlaying == true) {
            controlHandler.postDelayed(autoHideControls, 3000)
        }
    }

    private fun formatTime(position: Long): String {
        val seconds = position / 1000
        return "%02d:%02d".format(seconds / 60, seconds % 60)
    }

    private fun showFeedback(message: String) {
        if (!::feedback.isInitialized) return

        feedback.text = message
        feedback.visibility = View.VISIBLE
        feedback.removeCallbacks(hideFeedback)
        feedback.postDelayed(hideFeedback, 850)
    }

    private val hideFeedback = Runnable {
        if (::feedback.isInitialized) feedback.visibility = View.GONE
    }

    private fun dp(value: Int): Int =
        (value * resources.displayMetrics.density).roundToInt()

    private fun enterImmersiveMode() {
        @Suppress("DEPRECATION")
        window.decorView.systemUiVisibility =
            View.SYSTEM_UI_FLAG_FULLSCREEN or
            View.SYSTEM_UI_FLAG_HIDE_NAVIGATION or
            View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY or
            View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN or
            View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION or
            View.SYSTEM_UI_FLAG_LAYOUT_STABLE
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) enterImmersiveMode()
    }

    override fun onStop() {
        super.onStop()

        controlHandler.removeCallbacks(autoHideControls)
        controlHandler.removeCallbacks(hideFeedback)

        if (::playerView.isInitialized) playerView.player = null

        player?.release()
        player = null
    }

    companion object {
        private const val REQUEST_SUBTITLE = 4102
        const val EXTRA_VIDEO_URI = "video_uri"
        const val EXTRA_VIDEO_TITLE = "video_title"
        const val EXTRA_PLAYLIST_URIS = "playlist_uris"
        const val EXTRA_PLAYLIST_TITLES = "playlist_titles"
        const val EXTRA_PLAYLIST_INDEX = "playlist_index"
    }
}































