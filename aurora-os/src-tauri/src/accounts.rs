use serde::Serialize;
use std::env;
use std::process::Command;

#[cfg(windows)]
use std::os::windows::process::CommandExt;

#[cfg(windows)]
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

fn ps(script: &str) -> Result<String, String> {
    let mut cmd = Command::new("powershell");
    cmd.args(["-NoProfile", "-NonInteractive", "-Command", script]);
    #[cfg(windows)]
    cmd.creation_flags(CREATE_NO_WINDOW);
    let out = cmd.output().map_err(|e| e.to_string())?;
    if !out.status.success() {
        return Err(String::from_utf8_lossy(&out.stderr).trim().to_string());
    }
    Ok(String::from_utf8_lossy(&out.stdout).trim().to_string())
}

fn q(s: &str) -> String {
    s.replace('\'', "''")
}

pub fn protected(name: &str) -> bool {
    let current = env::var("USERNAME").unwrap_or_default();
    const CRITICAL: &[&str] = &[
        "Administrator", "DefaultAccount", "Guest", "WDAGUtilityAccount", "defaultuser0",
    ];
    name.eq_ignore_ascii_case(&current) || CRITICAL.iter().any(|c| c.eq_ignore_ascii_case(name))
}

fn guard(name: &str) -> Result<(), String> {
    if protected(name) {
        return Err(format!("«{name}» — защищённая учётная запись, изменение запрещено."));
    }
    if !crate::system::is_elevated() {
        return Err("Требуются права администратора (UAC). Запросите повышение во вкладке «Права».".into());
    }
    Ok(())
}

#[derive(Debug, Clone, Serialize)]
pub struct Account {
    pub name: String,
    pub enabled: bool,
    pub description: String,
    pub source: String,
    #[serde(rename = "isAdmin")] pub is_admin: bool,
    pub protected: bool,
}

pub fn list() -> Result<Vec<Account>, String> {
    let out = ps(
        "$admins=@((Get-LocalGroupMember -Group 'Administrators' -ErrorAction SilentlyContinue).Name | \
         ForEach-Object { ($_ -split '\\\\')[-1] }); \
         $users=@(Get-LocalUser | Select-Object Name,Enabled,Description,PrincipalSource); \
         [pscustomobject]@{ users=$users; admins=$admins } | ConvertTo-Json -Compress -Depth 4",
    )?;
    let v: serde_json::Value = serde_json::from_str(&out).map_err(|e| e.to_string())?;
    let admins: Vec<String> = v["admins"]
        .as_array()
        .map(|a| a.iter().filter_map(|x| x.as_str().map(String::from)).collect())
        .unwrap_or_default();
    let users = v["users"].as_array().cloned().unwrap_or_default();
    Ok(users
        .iter()
        .map(|u| {
            let name = u["Name"].as_str().unwrap_or("").to_string();
            Account {
                is_admin: admins.iter().any(|a| a.eq_ignore_ascii_case(&name)),
                protected: protected(&name),
                name,
                enabled: u["Enabled"].as_bool().unwrap_or(false),
                description: u["Description"].as_str().unwrap_or("").to_string(),
                source: u["PrincipalSource"].as_str().unwrap_or("Local").to_string(),
            }
        })
        .collect())
}

pub fn set_enabled(name: &str, enabled: bool) -> Result<String, String> {
    guard(name)?;
    let cmd = if enabled { "Enable-LocalUser" } else { "Disable-LocalUser" };
    ps(&format!("{cmd} -Name '{}' -ErrorAction Stop", q(name)))?;
    Ok(format!("{name}: {}", if enabled { "включена" } else { "отключена" }))
}

pub fn set_description(name: &str, desc: &str) -> Result<String, String> {
    guard(name)?;
    ps(&format!("Set-LocalUser -Name '{}' -Description '{}' -ErrorAction Stop", q(name), q(desc)))?;
    Ok(format!("{name}: описание обновлено"))
}

pub fn rename(old: &str, new: &str) -> Result<String, String> {
    guard(old)?;
    if new.trim().is_empty() { return Err("Пустое имя.".into()); }
    ps(&format!("Rename-LocalUser -Name '{}' -NewName '{}' -ErrorAction Stop", q(old), q(new)))?;
    Ok(format!("{old} → {new}"))
}

pub fn set_admin(name: &str, make_admin: bool) -> Result<String, String> {
    guard(name)?;
    let cmd = if make_admin {
        format!("Add-LocalGroupMember -Group 'Administrators' -Member '{}' -ErrorAction Stop", q(name))
    } else {
        format!("Remove-LocalGroupMember -Group 'Administrators' -Member '{}' -ErrorAction Stop", q(name))
    };
    ps(&cmd)?;
    Ok(format!("{name}: {}", if make_admin { "добавлена в администраторы" } else { "убрана из администраторов" }))
}

/// Удаляет только учётную запись. Профиль и файлы сохраняются.
pub fn delete(name: &str) -> Result<String, String> {
    guard(name)?;
    ps(&format!("Remove-LocalUser -Name '{}' -Confirm:$false -ErrorAction Stop", q(name)))?;
    Ok(format!("{name}: учётная запись удалена (профиль сохранён)"))
}

pub fn reset_password(name: &str, password: &str) -> Result<String, String> {
    guard(name)?;
    if password.len() < 8 { return Err("Пароль не короче 8 символов.".into()); }
    ps(&format!(
        "$s=ConvertTo-SecureString '{}' -AsPlainText -Force; \
         Set-LocalUser -Name '{}' -Password $s -ErrorAction Stop",
        q(password), q(name)
    ))?;
    Ok(format!("{name}: пароль сброшен"))
}

pub fn open_page(target: &str) -> Result<(), String> {
    let mut cmd = match target {
        "control" => { let mut c = Command::new("control"); c.args(["/name", "Microsoft.UserAccounts"]); c }
        "netplwiz" => Command::new("netplwiz"),
        _ => { let mut c = Command::new("cmd"); c.args(["/c", "start", "", "ms-settings:otherusers"]); c }
    };
    #[cfg(windows)]
    cmd.creation_flags(CREATE_NO_WINDOW);
    cmd.spawn().map_err(|e| e.to_string())?;
    Ok(())
}