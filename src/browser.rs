use std::env;
use std::path::PathBuf;
use std::process::Command;

/// Intenta abrir la URL directamente en Google Chrome y usa el navegador del sistema como respaldo.
pub fn open_in_chrome(url: &str) {
    #[cfg(target_os = "windows")]
    {
        if let Some(chrome_path) = find_windows_chrome() {
            if Command::new(chrome_path).arg(url).spawn().is_ok() {
                return;
            }
        }
        if Command::new("cmd")
            .args(["/C", "start", "", "chrome", url])
            .spawn()
            .is_ok()
        {
            return;
        }
        let _ = Command::new("cmd").args(["/C", "start", "", url]).spawn();
    }

    #[cfg(target_os = "macos")]
    {
        if Command::new("open")
            .args(["-a", "Google Chrome", url])
            .spawn()
            .is_err()
        {
            let _ = Command::new("open").arg(url).spawn();
        }
    }

    #[cfg(all(unix, not(target_os = "macos")))]
    {
        for bin in ["google-chrome", "chromium", "chromium-browser", "xdg-open"] {
            if Command::new(bin).arg(url).spawn().is_ok() {
                return;
            }
        }
    }
}

#[cfg(target_os = "windows")]
fn find_windows_chrome() -> Option<PathBuf> {
    let mut candidates = Vec::new();
    for env_key in ["PROGRAMFILES", "PROGRAMFILES(X86)", "LOCALAPPDATA"] {
        if let Ok(base) = env::var(env_key) {
            candidates.push(PathBuf::from(base).join("Google\\Chrome\\Application\\chrome.exe"));
        }
    }
    candidates.into_iter().find(|path| path.exists())
}
