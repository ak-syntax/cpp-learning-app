package com.syntax.videoplayer

import android.Manifest
import android.content.Intent
import android.app.Activity
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.view.Gravity
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import com.syntax.videoplayer.data.VideoItem
import com.syntax.videoplayer.data.VideoRepository
import com.syntax.videoplayer.player.PlayerActivity

class MainActivity : Activity() {

    private lateinit var list: LinearLayout
    private lateinit var repository: VideoRepository

    private val permission: String
        get() = if (Build.VERSION.SDK_INT >= 33)
            Manifest.permission.READ_MEDIA_VIDEO
        else Manifest.permission.READ_EXTERNAL_STORAGE

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        repository = VideoRepository(contentResolver)

        list = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(20, 28, 20, 20)
            setBackgroundColor(0xFF101010.toInt())
        }

        val title = TextView(this).apply {
            text = "Videos"
            textSize = 27f
            setTextColor(0xFFFFFFFF.toInt())
        }
        list.addView(title)

        val scroll = ScrollView(this)
        scroll.addView(list)
        setContentView(scroll)

        if (checkSelfPermission(permission) == PackageManager.PERMISSION_GRANTED) {
            loadVideos()
        } else {
            requestPermissions(arrayOf(permission), 100)
        }
    }

    private fun loadVideos() {
        list.removeViews(1, list.childCount - 1)

        val videos = try {
            repository.getVideos()
        } catch (e: Exception) {
            showMessage("Unable to scan videos.")
            return
        }

        if (videos.isEmpty()) {
            showMessage("No videos found.")
            return
        }

        val count = TextView(this).apply {
            text = "${videos.size} videos"
            textSize = 13f
            setTextColor(0xFFAAAAAA.toInt())
            setPadding(0, 12, 0, 16)
        }
        list.addView(count)

        videos.forEachIndexed { index, video -> addVideoRow(video, videos, index) }
    }

    private fun addVideoRow(video: VideoItem, videos: List<VideoItem>, index: Int) {
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(14, 15, 14, 15)
            setBackgroundColor(0xFF1C1C1C.toInt())
        }

        val name = TextView(this).apply {
            text = video.name
            textSize = 16f
            maxLines = 2
            setTextColor(0xFFFFFFFF.toInt())
        }

        val details = TextView(this).apply {
            text = "${video.formattedDuration()}  •  ${video.formattedSize()}"
            textSize = 12f
            setTextColor(0xFFAAAAAA.toInt())
            setPadding(0, 7, 0, 0)
        }

        row.addView(name)
        row.addView(details)

        row.isClickable = true
        row.isFocusable = true
        row.setOnClickListener {
            startActivity(
                Intent(this, PlayerActivity::class.java)
                    .putExtra(PlayerActivity.EXTRA_VIDEO_URI, video.uri.toString())
                    .putExtra(PlayerActivity.EXTRA_VIDEO_TITLE, video.name)
                    .putStringArrayListExtra(
                        PlayerActivity.EXTRA_PLAYLIST_URIS,
                        ArrayList(videos.map { it.uri.toString() })
                    )
                    .putStringArrayListExtra(
                        PlayerActivity.EXTRA_PLAYLIST_TITLES,
                        ArrayList(videos.map { it.name })
                    )
                    .putExtra(PlayerActivity.EXTRA_PLAYLIST_INDEX, index)
            )
        }

        val params = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply {
            bottomMargin = 9
        }

        list.addView(row, params)
    }

    private fun showMessage(message: String) {
        val text = TextView(this).apply {
            this.text = message
            textSize = 15f
            gravity = Gravity.CENTER
            setTextColor(0xFFBBBBBB.toInt())
            setPadding(12, 32, 12, 32)
        }
        list.addView(text)
    }

    override fun onRequestPermissionsResult(
        requestCode: Int,
        permissions: Array<out String>,
        grantResults: IntArray
    ) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == 100) {
            if (checkSelfPermission(permission) == PackageManager.PERMISSION_GRANTED) {
                loadVideos()
            } else {
                showMessage("Video permission is required.")
            }
        }
    }
}


