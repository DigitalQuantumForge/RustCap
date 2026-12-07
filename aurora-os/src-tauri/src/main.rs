#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod accounts;
mod maintenance;
mod privileges;
mod system;

use std::env;
use std::fs;
use std::process::Command;

#[cfg(windows)]
use std::os::windows::process::CommandExt;

#[tauri::command]
fn verify_password(password: &str) -> bool { password == "aurora2026" }

#[tauri::command]
fn get_components() -> Vec<(&'static str, &'static str)> {
    vec![
        ("aurora-core.dll", "2.4 MB"), ("ui-renderer.exe", "8.1 MB"),
        ("kernel-module.sys", "1.2 MB"), ("graphics-engine.dll", "12.7 MB"),
        ("network-service.exe", "3.5 MB"), ("security-guard.dll", "1.8 MB"),
        ("plugin-loader.exe", "4.2 MB"), ("config-manager.dll", "0.9 MB"),
        ("update-agent.exe", "2.1 MB"), ("telemetry-service.dll", "1.5 MB"),
    ]
}

#[tauri::command]
fn scan_antiviruses() -> Vec<(&'static str, &'static str)> {
    vec![
        ("Windows Defender", "detected"), ("Kaspersky Security", "clean"),
        ("Avast Antivirus", "clean"), ("ESET NOD32", "clean"), ("Dr.Web", "clean"),
    ]
}

#[tauri::command]
fn get_defender_paths() -> Vec<String> { system::defender_paths() }

#[tauri::command]
fn get_paths() -> serde_json::Value {
    serde_json::json!({
        "installDir": system::install_dir().display().to_string(),
        "dataDir": system::data_dir().display().to_string(),
        "currentDir": system::current_exe_dir().display().to_string(),
        "elevated": system::is_elevated(),
        "installedHere": system::is_installed_here(),
    })
}

#[tauri::command]
fn install_to_system32() -> Result<String, String> {
    if system::is_installed_here() { return Ok(format!("Уже установлено: {}", system::install_dir().display())); }
    if !system::is_elevated() { system::relaunch_elevated("--install")?; return Ok("ELEVATION_REQUESTED".into()); }
    system::perform_install()
}

#[tauri::command]
fn uninstall_from_system32() -> Result<String, String> {
    if !system::is_elevated() { system::relaunch_elevated("--uninstall")?; return Ok("ELEVATION_REQUESTED".into()); }
    system::perform_uninstall()
}

#[cfg(windows)]
#[tauri::command]
fn add_defender_exclusion(path: &str) -> Result<(), String> {
    let install = system::install_dir().display().to_string();
    let data = system::data_dir().display().to_string();
    if !path.starts_with(&install) && !path.starts_with(&data) {
        return Err("Разрешены исключения только для папок приложения".into());
    }
    let script = format!("Add-MpPreference -ExclusionPath '{}'", path.replace('\'', "''"));
    let mut cmd = Command::new("powershell");
    cmd.args(["-NoProfile", "-Command", &script]);
    cmd.creation_flags(0x0800_0000);
    cmd.output().map_err(|e| e.to_string())?;
    Ok(())
}

#[cfg(not(windows))]
#[tauri::command]
fn add_defender_exclusion(_path: &str) -> Result<(), String> { Ok(()) }

#[tauri::command]
fn get_defender_status() -> Result<serde_json::Value, String> { maintenance::defender_status() }

#[tauri::command]
fn get_own_exclusions() -> Result<Vec<String>, String> { maintenance::own_exclusions() }

#[tauri::command]
fn get_background_apps() -> Result<Vec<maintenance::ProcInfo>, String> { maintenance::background_apps() }

#[tauri::command]
fn close_selected(pids: Vec<u32>) -> Vec<maintenance::CloseResult> { maintenance::close_selected(&pids) }

#[tauri::command]
fn get_privilege_info() -> serde_json::Value { maintenance::privilege_info(system::is_elevated()) }

#[tauri::command]
fn get_identity() -> Result<privileges::Identity, String> { privileges::identity() }

#[tauri::command]
fn get_capabilities() -> Result<serde_json::Value, String> {
    let id = privileges::identity()?;
    Ok(privileges::info(&id))
}

#[tauri::command]
fn request_admin() -> Result<String, String> {
    let id = privileges::identity()?;
    if id.elevated { return Ok("Уже повышено (UAC).".into()); }
    if !id.admin_group { return Err("Пользователь не в группе «Администраторы».".into()); }
    privileges::request_elevation()?;
    Ok("ELEVATION_REQUESTED".into())
}

#[tauri::command]
fn list_accounts() -> Result<Vec<accounts::Account>, String> { accounts::list() }

#[tauri::command]
fn account_set_enabled(name: String, enabled: bool) -> Result<String, String> { accounts::set_enabled(&name, enabled) }

#[tauri::command]
fn account_set_description(name: String, desc: String) -> Result<String, String> { accounts::set_description(&name, &desc) }

#[tauri::command]
fn account_rename(old: String, new: String) -> Result<String, String> { accounts::rename(&old, &new) }

#[tauri::command]
fn account_set_admin(name: String, make_admin: bool) -> Result<String, String> { accounts::set_admin(&name, make_admin) }

#[tauri::command]
fn account_delete(name: String) -> Result<String, String> { accounts::delete(&name) }

#[tauri::command]
fn account_reset_password(name: String, password: String) -> Result<String, String> { accounts::reset_password(&name, &password) }

#[tauri::command]
fn open_accounts_page(target: String) -> Result<(), String> { accounts::open_page(&target) }

fn log_result(line: &str) {
    if let Ok(dir) = system::ensure_data_dir() { let _ = fs::write(dir.join("install.log"), line); }
}

fn main() {
    let args: Vec<String> = env::args().collect();
    if args.iter().any(|a| a == "--install") {
        match system::perform_install() { Ok(m) => log_result(&m), Err(e) => log_result(&format!("ERROR: {e}")) }
        return;
    }
    if args.iter().any(|a| a == "--uninstall") {
        match system::perform_uninstall() { Ok(m) => log_result(&m), Err(e) => log_result(&format!("ERROR: {e}")) }
        return;
    }

    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            verify_password, get_components, scan_antiviruses, get_defender_paths,
            get_paths, install_to_system32, uninstall_from_system32, add_defender_exclusion,
            get_defender_status, get_own_exclusions, get_background_apps,
            close_selected, get_privilege_info, get_identity, get_capabilities, request_admin,
            list_accounts, account_set_enabled, account_set_description, account_rename,
            account_set_admin, account_delete, account_reset_password, open_accounts_page,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}