// Prevents an extra console window on Windows in release.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::fs;
use tauri_plugin_dialog::DialogExt;

/// Save exported audio to a user-chosen path via the native save dialog.
/// Returns the saved path, or `None` if the user cancelled. Called from the web app's platform
/// layer as `invoke('swara_save_audio', { filename, bytes })`.
#[tauri::command]
fn swara_save_audio(
    app: tauri::AppHandle,
    filename: String,
    bytes: Vec<u8>,
) -> Result<Option<String>, String> {
    let ext = filename.rsplit('.').next().unwrap_or("bin").to_string();
    let kind = match ext.as_str() {
        "mp4" | "webm" => "Video",
        "png" | "gif" => "Image",
        "mid" => "MIDI",
        _ => "Audio",
    };
    let chosen = app
        .dialog()
        .file()
        .set_file_name(&filename)
        .add_filter(kind, &[ext.as_str()])
        .blocking_save_file();

    match chosen {
        Some(path) => {
            let p = path.into_path().map_err(|e| e.to_string())?;
            fs::write(&p, &bytes).map_err(|e| e.to_string())?;
            Ok(Some(p.to_string_lossy().to_string()))
        }
        None => Ok(None),
    }
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![swara_save_audio])
        .run(tauri::generate_context!())
        .expect("error while running Swara");
}
