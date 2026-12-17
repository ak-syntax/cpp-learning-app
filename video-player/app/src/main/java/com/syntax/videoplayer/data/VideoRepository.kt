package com.syntax.videoplayer.data

import android.content.ContentResolver
import android.content.ContentUris
import android.provider.MediaStore

class VideoRepository(private val resolver: ContentResolver) {

    fun getVideos(): List<VideoItem> {
        val result = mutableListOf<VideoItem>()
        val collection = MediaStore.Video.Media.EXTERNAL_CONTENT_URI

        val projection = arrayOf(
            MediaStore.Video.Media._ID,
            MediaStore.Video.Media.DISPLAY_NAME,
            MediaStore.Video.Media.DURATION,
            MediaStore.Video.Media.SIZE,
            MediaStore.Video.Media.DATE_ADDED
        )

        resolver.query(
            collection,
            projection,
            null,
            null,
            "${MediaStore.Video.Media.DATE_ADDED} DESC"
        )?.use { cursor ->
            val id = cursor.getColumnIndexOrThrow(MediaStore.Video.Media._ID)
            val name = cursor.getColumnIndexOrThrow(MediaStore.Video.Media.DISPLAY_NAME)
            val duration = cursor.getColumnIndexOrThrow(MediaStore.Video.Media.DURATION)
            val size = cursor.getColumnIndexOrThrow(MediaStore.Video.Media.SIZE)
            val date = cursor.getColumnIndexOrThrow(MediaStore.Video.Media.DATE_ADDED)

            while (cursor.moveToNext()) {
                val videoId = cursor.getLong(id)
                result.add(
                    VideoItem(
                        id = videoId,
                        name = cursor.getString(name) ?: "Unknown video",
                        uri = ContentUris.withAppendedId(collection, videoId),
                        durationMs = cursor.getLong(duration),
                        sizeBytes = cursor.getLong(size),
                        dateAdded = cursor.getLong(date)
                    )
                )
            }
        }

        return result
    }
}
