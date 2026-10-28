package com.architonixlabs.swara.ringtone;

import android.Manifest;
import android.content.ContentValues;
import android.content.Intent;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.provider.Settings;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.File;
import java.io.IOException;
import java.io.OutputStream;

/** Saves an MP3 in shared Ringtones storage and, with explicit user consent, makes it default. */
@CapacitorPlugin(
    name = "Ringtone",
    permissions = {
        @Permission(alias = "legacyStorage", strings = { Manifest.permission.WRITE_EXTERNAL_STORAGE })
    }
)
public class RingtonePlugin extends Plugin {

    @PluginMethod
    public void setRingtone(PluginCall call) {
        continueSetRingtone(call);
    }

    private void continueSetRingtone(PluginCall call) {
        if (needsLegacyStoragePermission()) {
            requestPermissionForAlias("legacyStorage", call, "legacyStoragePermissionResult");
            return;
        }

        if (!Settings.System.canWrite(getContext())) {
            try {
                Intent intent = new Intent(Settings.ACTION_MANAGE_WRITE_SETTINGS);
                intent.setData(Uri.parse("package:" + getContext().getPackageName()));
                startActivityForResult(call, intent, "writeSettingsResult");
            } catch (RuntimeException exception) {
                resolve(call, false);
            }
            return;
        }

        saveAndAssign(call);
    }

    private boolean needsLegacyStoragePermission() {
        return Build.VERSION.SDK_INT <= Build.VERSION_CODES.P &&
            getPermissionState("legacyStorage") != PermissionState.GRANTED;
    }

    @PermissionCallback
    private void legacyStoragePermissionResult(PluginCall call) {
        if (getPermissionState("legacyStorage") == PermissionState.GRANTED) {
            continueSetRingtone(call);
        } else {
            resolve(call, false);
        }
    }

    @ActivityCallback
    private void writeSettingsResult(PluginCall call, ActivityResult result) {
        if (Settings.System.canWrite(getContext())) {
            continueSetRingtone(call);
        } else {
            resolve(call, false);
        }
    }

    private void saveAndAssign(PluginCall call) {
        String data = call.getString("data");
        if (data == null || data.isEmpty()) {
            call.reject("Missing 'data'");
            return;
        }

        try {
            byte[] bytes = Base64.decode(data, Base64.DEFAULT);
            Uri uri = writeRingtone(safeName(call.getString("path")), bytes);
            RingtoneManager.setActualDefaultRingtoneUri(
                getContext(),
                RingtoneManager.TYPE_RINGTONE,
                uri
            );
            resolve(call, true);
        } catch (IllegalArgumentException | IOException | SecurityException exception) {
            call.reject("Ringtone save failed: " + exception.getMessage(), exception);
        }
    }

    private Uri writeRingtone(String name, byte[] bytes) throws IOException {
        ContentValues values = new ContentValues();
        values.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
        values.put(MediaStore.MediaColumns.MIME_TYPE, "audio/mpeg");
        values.put(MediaStore.Audio.Media.IS_RINGTONE, true);
        values.put(MediaStore.Audio.Media.IS_NOTIFICATION, false);
        values.put(MediaStore.Audio.Media.IS_ALARM, false);
        values.put(MediaStore.Audio.Media.IS_MUSIC, false);

        Uri collection;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            values.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_RINGTONES);
            values.put(MediaStore.MediaColumns.IS_PENDING, 1);
            collection = MediaStore.Audio.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY);
        } else {
            File directory = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_RINGTONES);
            if (!directory.exists() && !directory.mkdirs()) {
                throw new IOException("Could not create the Ringtones directory");
            }
            values.put(MediaStore.Audio.Media.DATA, new File(directory, name).getAbsolutePath());
            collection = MediaStore.Audio.Media.EXTERNAL_CONTENT_URI;
        }

        Uri uri = getContext().getContentResolver().insert(collection, values);
        if (uri == null) throw new IOException("Could not create ringtone entry");

        try {
            try (OutputStream output = getContext().getContentResolver().openOutputStream(uri)) {
                if (output == null) throw new IOException("Could not open ringtone entry");
                output.write(bytes);
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                ContentValues ready = new ContentValues();
                ready.put(MediaStore.MediaColumns.IS_PENDING, 0);
                getContext().getContentResolver().update(uri, ready, null, null);
            }
            return uri;
        } catch (IOException | RuntimeException exception) {
            getContext().getContentResolver().delete(uri, null, null);
            throw exception;
        }
    }

    private String safeName(String requested) {
        String name = requested == null ? "swara-ringtone.mp3" : new File(requested).getName();
        name = name.replaceAll("[^A-Za-z0-9._-]", "-");
        if (name.isEmpty()) name = "swara-ringtone.mp3";
        if (!name.toLowerCase().endsWith(".mp3")) name += ".mp3";
        return name;
    }

    private void resolve(PluginCall call, boolean ok) {
        JSObject result = new JSObject();
        result.put("ok", ok);
        call.resolve(result);
    }
}
