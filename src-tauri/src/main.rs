#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    let args: Vec<String> = std::env::args().skip(1).collect();
    if args.first().map(|a| a.starts_with('-')).unwrap_or(false) {
        atolye_lib::attach_console();
        if let Some(code) = atolye_lib::run_cli(&args) {
            std::process::exit(code);
        }
    }
    atolye_lib::run();
}
