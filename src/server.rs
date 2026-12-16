use std::io::Read;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::Duration;

use serde::Serialize;
use tiny_http::{Header, Method, Request, Response, Server, StatusCode};

use crate::db::DatabaseState;
use crate::models::{display_version, AircraftInput, AircraftListResponse, AppMeta};

const INDEX_HTML: &str = include_str!("../web/index.html");
const STYLES_CSS: &str = include_str!("../web/styles.css");
const APP_JS: &str = include_str!("../web/app.js");

pub struct RunningServer {
    pub port: u16,
    server: Arc<Server>,
    db: Arc<Mutex<DatabaseState>>,
    shutdown: Arc<AtomicBool>,
}

#[derive(Serialize)]
struct ErrorBody {
    error: String,
}

#[derive(Serialize)]
struct HealthBody {
    status: &'static str,
    version: String,
}

impl RunningServer {
    /// Enlaza un puerto local en `127.0.0.1` (con respaldo automático a puerto efímero si está ocupado).
    pub fn bind(preferred_port: Option<u16>, db: DatabaseState) -> Result<Self, String> {
        let server = match preferred_port {
            Some(port) => Server::http(("127.0.0.1", port))
                .map_err(|e| format!("No se pudo iniciar en 127.0.0.1:{port}: {e}"))?,
            None => Server::http(("127.0.0.1", 8765))
                .or_else(|_| Server::http(("127.0.0.1", 0)))
                .map_err(|e| format!("No se pudo enlazar puerto local en 127.0.0.1: {e}"))?,
        };

        let port = server
            .server_addr()
            .to_ip()
            .map(|addr| addr.port())
            .ok_or_else(|| "No se pudo determinar el puerto asignado.".to_string())?;

        Ok(Self {
            port,
            server: Arc::new(server),
            db: Arc::new(Mutex::new(db)),
            shutdown: Arc::new(AtomicBool::new(false)),
        })
    }

    #[cfg(test)]
    pub fn shutdown_handle(&self) -> Arc<AtomicBool> {
        Arc::clone(&self.shutdown)
    }

    /// Ejecuta el pool de hilos HTTP hasta que se active la bandera de cierre.
    pub fn run(&self) {
        let workers = 4;
        let mut handles = Vec::with_capacity(workers);

        for _ in 0..workers {
            let server = Arc::clone(&self.server);
            let db = Arc::clone(&self.db);
            let shutdown = Arc::clone(&self.shutdown);
            let port = self.port;

            handles.push(thread::spawn(move || {
                while !shutdown.load(Ordering::Relaxed) {
                    match server.recv_timeout(Duration::from_millis(200)) {
                        Ok(Some(request)) => handle_request(request, &db, &shutdown, port),
                        Ok(None) => {}
                        Err(_) => break,
                    }
                }
            }));
        }

        for handle in handles {
            let _ = handle.join();
        }
    }
}

fn handle_request(
    mut request: Request,
    db: &Arc<Mutex<DatabaseState>>,
    shutdown: &Arc<AtomicBool>,
    port: u16,
) {
    let method = request.method().clone();
    let full_url = request.url().to_string();
    let path = full_url.split('?').next().unwrap_or("/");

    match (&method, path) {
        (Method::Get, "/") | (Method::Get, "/index.html") => {
            respond_text(request, 200, "text/html; charset=utf-8", INDEX_HTML);
        }
        (Method::Get, "/styles.css") => {
            respond_text(request, 200, "text/css; charset=utf-8", STYLES_CSS);
        }
        (Method::Get, "/app.js") => {
            respond_text(
                request,
                200,
                "application/javascript; charset=utf-8",
                APP_JS,
            );
        }
        (Method::Get, "/api/health") => {
            respond_json(
                request,
                200,
                &HealthBody {
                    status: "ok",
                    version: display_version(),
                },
            );
        }
        (Method::Get, "/api/meta") => {
            let mut guard = match db.lock() {
                Ok(g) => g,
                Err(_) => {
                    respond_error(request, 500, "Error interno al acceder a la base de datos.");
                    return;
                }
            };
            let _ = guard.reload_if_changed();
            let drones_count = guard.aircraft.iter().filter(|a| a.capacidad == 0).count();
            let meta = AppMeta {
                version: display_version(),
                db_path: guard.path.display().to_string(),
                total_aircraft: guard.aircraft.len(),
                drones_count,
                last_modified_unix: guard.last_modified_unix(),
                port,
            };
            respond_json(request, 200, &meta);
        }
        (Method::Get, "/api/aircraft") => {
            let mut guard = match db.lock() {
                Ok(g) => g,
                Err(_) => {
                    respond_error(request, 500, "Error interno al acceder a la base de datos.");
                    return;
                }
            };
            match guard.list() {
                Ok(aircraft) => {
                    let payload = AircraftListResponse {
                        version: display_version(),
                        total: aircraft.len(),
                        db_path: guard.path.display().to_string(),
                        aircraft,
                    };
                    respond_json(request, 200, &payload);
                }
                Err(e) => respond_error(request, 500, &e),
            }
        }
        (Method::Post, "/api/aircraft") => {
            let input: AircraftInput = match read_json_body(&mut request) {
                Ok(v) => v,
                Err(e) => {
                    respond_error(request, 400, &e);
                    return;
                }
            };
            let mut guard = match db.lock() {
                Ok(g) => g,
                Err(_) => {
                    respond_error(request, 500, "Error interno al acceder a la base de datos.");
                    return;
                }
            };
            match guard.create(input) {
                Ok(created) => respond_json(request, 201, &created),
                Err(e) => respond_error(request, 400, &e),
            }
        }
        (Method::Put, p) if p.starts_with("/api/aircraft/") => {
            let id = match parse_id_segment(p) {
                Ok(id) => id,
                Err(e) => {
                    respond_error(request, 400, &e);
                    return;
                }
            };
            let input: AircraftInput = match read_json_body(&mut request) {
                Ok(v) => v,
                Err(e) => {
                    respond_error(request, 400, &e);
                    return;
                }
            };
            let mut guard = match db.lock() {
                Ok(g) => g,
                Err(_) => {
                    respond_error(request, 500, "Error interno al acceder a la base de datos.");
                    return;
                }
            };
            match guard.update(id, input) {
                Ok(updated) => respond_json(request, 200, &updated),
                Err(e) => respond_error(request, 404, &e),
            }
        }
        (Method::Delete, p) if p.starts_with("/api/aircraft/") => {
            let id = match parse_id_segment(p) {
                Ok(id) => id,
                Err(e) => {
                    respond_error(request, 400, &e);
                    return;
                }
            };
            let mut guard = match db.lock() {
                Ok(g) => g,
                Err(_) => {
                    respond_error(request, 500, "Error interno al acceder a la base de datos.");
                    return;
                }
            };
            match guard.delete(id) {
                Ok(removed) => respond_json(request, 200, &removed),
                Err(e) => respond_error(request, 404, &e),
            }
        }
        (Method::Post, "/api/reload") => {
            let mut guard = match db.lock() {
                Ok(g) => g,
                Err(_) => {
                    respond_error(request, 500, "Error interno al acceder a la base de datos.");
                    return;
                }
            };
            match guard.force_reload() {
                Ok(()) => {
                    let payload = AircraftListResponse {
                        version: display_version(),
                        total: guard.aircraft.len(),
                        db_path: guard.path.display().to_string(),
                        aircraft: guard.aircraft.clone(),
                    };
                    respond_json(request, 200, &payload);
                }
                Err(e) => respond_error(request, 500, &e),
            }
        }
        (Method::Get, "/api/raw") => {
            let mut guard = match db.lock() {
                Ok(g) => g,
                Err(_) => {
                    respond_error(request, 500, "Error interno al acceder a la base de datos.");
                    return;
                }
            };
            match guard.raw_text() {
                Ok(raw) => respond_text(request, 200, "text/plain; charset=utf-8", &raw),
                Err(e) => respond_error(request, 500, &e),
            }
        }
        (Method::Post, "/api/shutdown") => {
            shutdown.store(true, Ordering::SeqCst);
            respond_json(
                request,
                200,
                &HealthBody {
                    status: "shutting_down",
                    version: display_version(),
                },
            );
        }
        _ => respond_error(request, 404, "Ruta no encontrada."),
    }
}

fn parse_id_segment(path: &str) -> Result<usize, String> {
    let raw = path.trim_start_matches("/api/aircraft/");
    raw.parse::<usize>()
        .map_err(|_| format!("Identificador de aeronave inválido: '{raw}'."))
}

fn read_json_body<T: serde::de::DeserializeOwned>(request: &mut Request) -> Result<T, String> {
    let mut body = String::new();
    request
        .as_reader()
        .take(1024 * 1024)
        .read_to_string(&mut body)
        .map_err(|e| format!("Error leyendo cuerpo de la petición: {e}"))?;
    serde_json::from_str(&body).map_err(|e| format!("JSON inválido: {e}"))
}

fn respond_text(request: Request, code: u16, content_type: &str, body: &str) {
    let mut response = Response::from_string(body).with_status_code(StatusCode(code));
    if let Ok(h) = Header::from_bytes("Content-Type", content_type) {
        response = response.with_header(h);
    }
    if let Ok(h) = Header::from_bytes("Cache-Control", "no-store") {
        response = response.with_header(h);
    }
    let _ = request.respond(response);
}

fn respond_json<T: Serialize>(request: Request, code: u16, data: &T) {
    match serde_json::to_string(data) {
        Ok(json) => respond_text(request, code, "application/json; charset=utf-8", &json),
        Err(e) => respond_error(request, 500, &format!("Error serializando JSON: {e}")),
    }
}

fn respond_error(request: Request, code: u16, message: &str) {
    let body = serde_json::to_string(&ErrorBody {
        error: message.to_string(),
    })
    .unwrap_or_else(|_| "{\"error\":\"Error interno\"}".to_string());
    respond_text(request, code, "application/json; charset=utf-8", &body);
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::{Read, Write};
    use std::net::TcpStream;
    use std::time::{SystemTime, UNIX_EPOCH};

    fn http_exchange(port: u16, raw_req: &str) -> String {
        let mut stream = TcpStream::connect(("127.0.0.1", port)).expect("debería conectar");
        stream.write_all(raw_req.as_bytes()).unwrap();
        let mut resp = String::new();
        stream.read_to_string(&mut resp).unwrap();
        resp
    }

    #[test]
    fn http_server_serves_health_aircraft_and_crud_then_shuts_down() {
        let unique = format!(
            "aircraft_finder_http_{}.txt",
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        );
        let temp_file = std::env::temp_dir().join(unique);
        std::fs::write(&temp_file, include_str!("../aviones.txt")).unwrap();

        let db = DatabaseState::load(temp_file.clone()).unwrap();
        let server = RunningServer::bind(Some(0), db).unwrap();
        let port = server.port;
        let shutdown = server.shutdown_handle();

        let handle = thread::spawn(move || {
            server.run();
        });

        let health = http_exchange(
            port,
            "GET /api/health HTTP/1.1\r\nHost: 127.0.0.1\r\nConnection: close\r\n\r\n",
        );
        assert!(health.contains("200 OK"));
        assert!(health.contains("v2.1.0"));

        let meta = http_exchange(
            port,
            "GET /api/meta HTTP/1.1\r\nHost: 127.0.0.1\r\nConnection: close\r\n\r\n",
        );
        assert!(meta.contains("200 OK"));
        assert!(meta.contains("\"totalAircraft\":160"));
        assert!(meta.contains("\"dronesCount\":37"));

        let list = http_exchange(
            port,
            "GET /api/aircraft HTTP/1.1\r\nHost: 127.0.0.1\r\nConnection: close\r\n\r\n",
        );
        assert!(list.contains("\"total\":160"));
        assert!(list.contains("Airbus A350"));
        assert!(list.contains("Northrop Grumman RQ-4 Global Hawk"));

        let payload = r#"{"nombre":"Prueba Jet","capacidad":8,"alcance":3500,"precio":12.5,"tipo":"Privado","motor":"Reactivo","precioHora":3200,"ala":"Fija","categoria":"Servicio","velocidadCrucero":820,"techoVuelo":13000,"anio":2025,"pais":"Mexico","notas":"Registro de prueba"}"#;
        let post_req = format!(
            "POST /api/aircraft HTTP/1.1\r\nHost: 127.0.0.1\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
            payload.len(),
            payload
        );
        let created = http_exchange(port, &post_req);
        assert!(created.contains("201 Created"));
        assert!(created.contains("Prueba Jet"));

        let shut = http_exchange(
            port,
            "POST /api/shutdown HTTP/1.1\r\nHost: 127.0.0.1\r\nContent-Length: 0\r\nConnection: close\r\n\r\n",
        );
        assert!(shut.contains("shutting_down"));
        assert!(shutdown.load(Ordering::Relaxed));

        handle.join().unwrap();
        let _ = std::fs::remove_file(&temp_file);
    }
}
