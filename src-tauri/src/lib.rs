use serde::Serialize;
use std::fs;
use tauri_plugin_dialog::DialogExt;

#[derive(Serialize)]
struct OpenResult {
    path: String,
    content: String,
}

#[tauri::command]
async fn open_file_dialog(app: tauri::AppHandle) -> Result<OpenResult, String> {
    let path = app
        .dialog()
        .file()
        .add_filter("文本文件", &["txt", "md", "epub"])
        .add_filter("所有文件", &["*"])
        .blocking_pick_file()
        .ok_or("未选择文件")?;

    let path_str = path.to_string();
    let content = fs::read_to_string(&path_str).map_err(|e| e.to_string())?;
    Ok(OpenResult { path: path_str, content })
}

#[tauri::command]
async fn save_file_dialog(app: tauri::AppHandle, default_name: String) -> Result<String, String> {
    let path = app
        .dialog()
        .file()
        .set_file_name(&default_name)
        .add_filter("文本文件", &["txt", "md"])
        .add_filter("所有文件", &["*"])
        .blocking_save_file()
        .ok_or("未选择路径")?;

    Ok(path.to_string())
}

#[tauri::command]
fn write_file(path: String, content: String) -> Result<(), String> {
    fs::write(&path, content.as_bytes()).map_err(|e| e.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            open_file_dialog,
            save_file_dialog,
            write_file
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
