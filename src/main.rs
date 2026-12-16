mod browser;
mod db;
mod models;
mod server;

use std::env;
use std::path::PathBuf;
use std::process;

use db::{resolve_db_path, DatabaseState};
use models::display_version;
use server::RunningServer;

struct CliOptions {
    port: Option<u16>,
    no_browser: bool,
    db_path: Option<PathBuf>,
    show_version: bool,
    show_help: bool,
}

fn parse_args() -> Result<CliOptions, String> {
    let mut opts = CliOptions {
        port: None,
        no_browser: false,
        db_path: None,
        show_version: false,
        show_help: false,
    };

    let mut args = env::args().skip(1);
    while let Some(arg) = args.next() {
        match arg.as_str() {
            "--version" | "-V" => opts.show_version = true,
            "--help" | "-h" => opts.show_help = true,
            "--no-browser" => opts.no_browser = true,
            "--port" | "-p" => {
                let val = args
                    .next()
                    .ok_or_else(|| "Falta el número de puerto después de --port.".to_string())?;
                let parsed = val
                    .parse::<u16>()
                    .map_err(|_| format!("Puerto inválido: '{val}'."))?;
                opts.port = Some(parsed);
            }
            "--db" => {
                let val = args
                    .next()
                    .ok_or_else(|| "Falta la ruta del archivo después de --db.".to_string())?;
                opts.db_path = Some(PathBuf::from(val));
            }
            other => {
                return Err(format!(
                    "Argumento desconocido '{other}'. Usa --help para ver las opciones."
                ));
            }
        }
    }
    Ok(opts)
}

fn print_help(version: &str) {
    println!(
        "Aircraft Finder {version}\n\
         Uso: AircraftFinder.exe [OPCIONES]\n\n\
         Opciones:\n\
           -p, --port <PUERTO>   Puerto local en 127.0.0.1 (por defecto 8765 o libre)\n\
               --db <RUTA>       Ruta alternativa al archivo aviones.txt\n\
               --no-browser      Inicia el servidor sin abrir Google Chrome\n\
           -V, --version         Muestra la versión actual\n\
           -h, --help            Muestra esta ayuda"
    );
}

fn main() {
    let version = display_version();
    let opts = match parse_args() {
        Ok(o) => o,
        Err(err) => {
            eprintln!("Error: {err}");
            process::exit(1);
        }
    };

    if opts.show_version {
        println!("Aircraft Finder {version}");
        return;
    }

    if opts.show_help {
        print_help(&version);
        return;
    }

    let db_path = resolve_db_path(opts.db_path);
    let db = match DatabaseState::load(db_path.clone()) {
        Ok(state) => state,
        Err(err) => {
            eprintln!("Error cargando base de datos ({}): {err}", db_path.display());
            process::exit(1);
        }
    };

    let total = db.aircraft.len();
    let drones = db.aircraft.iter().filter(|a| a.capacidad == 0).count();
    let server = match RunningServer::bind(opts.port, db) {
        Ok(srv) => srv,
        Err(err) => {
            eprintln!("Error iniciando servidor local: {err}");
            process::exit(1);
        }
    };

    let url = format!("http://127.0.0.1:{}", server.port);

    println!("============================================================");
    println!("  Aircraft Finder {version}  —  Centro de Control Aeronáutico");
    println!("============================================================");
    println!("  Base de datos : {}", db_path.display());
    println!("  Aeronaves     : {total} registros cargados ({drones} drones / UAV)");
    println!("  Servidor local: {url}");
    println!("  Cierre        : Ctrl+C en consola o botón 'Cerrar App'");
    println!("============================================================");

    if !opts.no_browser {
        browser::open_in_chrome(&url);
    }

    server.run();
    println!("Servidor local detenido correctamente.");
}
