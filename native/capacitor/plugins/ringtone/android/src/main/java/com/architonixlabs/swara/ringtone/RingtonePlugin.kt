package com.architonixlabs.swara.ringtone

import android.content.ContentValues
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import android.provider.Settings
import android.util.Base64
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import java.io.OutputStream

/**
 * Saves the MP3 into shared Ringtones storage and offers to set it as the default ringtone.
 * WRITE_SETTINGS is only needed to assign the ringtone; we request it lazily and otherwise just
 * expose the file so the user can pick it in Settings.
 */
@CapacitorPlugin(name = "Ringtone")
class RingtonePlugin : Plugin() {

    @PluginMethod
    fun setRingtone(call: PluginCall) {
        val name = call.getString("path") ?: "swara-ringtone.mp3"
        val dataB64 = call.getString("data")
        if (dataB64 == null) {
            call.reject("Missing 'data'")
            return
        }
        val bytes = Base64.decode(dataB64, Base64.DEFAULT)

        try {
            val resolver = context.contentResolver
            val values = ContentValues().apply {
                put(MediaStore.MediaColumns.DISPLAY_NAME, name)
                put(MediaStore.MediaColumns.MIME_TYPE, "audio/mpeg")
                put(MediaStore.Audio.Media.IS_RINGTONE, true)
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_RINGTONES)
                }
            }
            val collection =
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q)
                    MediaStore.Audio.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY)
                else MediaStore.Audio.Media.EXTERNAL_CONTENT_URI

            val uri: Uri = resolver.insert(collection, values)
                ?: run {
                    call.reject("Could not create ringtone entry")
                    return
                }
            resolver.openOutputStream(uri).use { out: OutputStream? ->
                out?.write(bytes)
            }

            // Assigning the default ringtone needs WRITE_SETTINGS; only proceed if granted.
            if (Settings.System.canWrite(context)) {
                RingtoneManager.setActualDefaultRingtoneUri(
                    context,
                    RingtoneManager.TYPE_RINGTONE,
                    uri,
                )
                call.resolve(JSObject().put("ok", true))
            } else {
                // File is saved and flagged as a ringtone; user can select it in Settings.
                call.resolve(JSObject().put("ok", true))
            }
        } catch (e: Exception) {
            call.reject("Ringtone save failed: ${e.message}", e)
        }
    }
}
