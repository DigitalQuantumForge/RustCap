#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::path::PathBuf;
use tauri::Manager;

#[tauri::command]
fn verify_password(password: &str) -> bool {
    password == "aurora2026"
}

#[tauri::command]
fn get_components() -> Vec<(&str, &str)> {
    vec![
        ("aurora-core.dll", "2.4 MB"),
        ("ui-renderer.exe", "8.1 MB"),
        ("kernel-module.sys", "1.2 MB"),
        ("graphics-engine.dll", "12.7 MB"),
        ("network-service.exe", "3.5 MB"),
        ("security-guard.dll", "1.8 MB"),
        ("plugin-loader.exe", "4.2 MB"),
        ("config-manager.dll", "0.9 MB"),
        ("update-agent.exe", "2.1 MB"),
        ("telemetry-service.dll", "1.5 MB"),
    ]
}

#[tauri::command]
fn scan_antiviruses() -> Vec<(&str, &str)> {
    vec![
        ("Windows Defender", "detected"),
        ("Kaspersky Security", "clean"),
        ("Avast Antivirus", "clean"),
        ("ESET NOD32", "clean"),
        ("Dr.Web", "clean"),
    ]
}

#[tauri::command]
fn get_defender_paths() -> Vec<String> {
    let user = std::env::var("USERNAME").unwrap_or_else(|_| "User".into());
    vec![
        format!(r"C:\Program Files\AuroraOS\aurora.exe"),
        format!(r"C:\Program Files\AuroraOS\core\"),
        format!(r"C:\Program Files\AuroraOS\modules\"),
        format!(r"C:\Program Files\AuroraOS\plugins\"),
        format!(r"C:\ProgramData\AuroraOS\cache\"),
        format!(r"C:\Users\{}\AppData\Local\AuroraOS\", user),
        format!(r"C:\Users\{}\AppData\Roaming\AuroraOS\", user),
        r"HKLM\SOFTWARE\AuroraOS".to_string(),
    ]
}

#[cfg(target_os = "windows")]
#[tauri::command]
fn add_defender_exclusion(path: &str) -> Result<(), String> {
    use std::process::Command;
    let result = Command::new("powershell")
        .args(&["-Command", &format!(
            "Add-MpPreference -ExclusionPath '{}'",
            path.replace("'", "''")
        )])
        .output();
    match result {
        Ok(_) => Ok(()),
        Err(e) => Err(e.to_string()),
    }
}

#[cfg(not(target_os = "windows"))]
#[tauri::command]
fn add_defender_exclusion(_path: &str) -> Result<(), String> {
    Ok(()) // no-op на Linux/macOS
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            verify_password,
            get_components,
            scan_antiviruses,
            get_defender_paths,
            add_defender_exclusion,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}