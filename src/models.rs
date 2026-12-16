use serde::{Deserialize, Serialize};

pub const APP_VERSION: &str = env!("CARGO_PKG_VERSION");

/// Devuelve la versión oficial con prefijo `v` leída desde el archivo `VERSION`.
pub fn display_version() -> String {
    let raw = include_str!("../VERSION").trim();
    if raw.is_empty() {
        format!("v{APP_VERSION}")
    } else {
        raw.to_string()
    }
}

/// Representa una aeronave almacenada en `aviones.txt` (compatible con 9 y 14 columnas).
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct Aircraft {
    pub id: usize,
    pub nombre: String,
    pub capacidad: u32,
    pub alcance: u32,
    pub precio: f64,
    pub tipo: String,
    pub motor: String,
    #[serde(rename = "precioHora")]
    pub precio_hora: f64,
    pub ala: String,
    pub categoria: String,
    #[serde(rename = "velocidadCrucero")]
    pub velocidad_crucero: Option<u32>,
    #[serde(rename = "techoVuelo")]
    pub techo_vuelo: Option<u32>,
    pub anio: Option<u32>,
    pub pais: Option<String>,
    pub notas: Option<String>,
}

/// Carga útil de entrada para crear o actualizar una aeronave.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AircraftInput {
    pub nombre: String,
    pub capacidad: u32,
    pub alcance: u32,
    pub precio: f64,
    pub tipo: String,
    pub motor: String,
    #[serde(rename = "precioHora")]
    pub precio_hora: f64,
    pub ala: String,
    pub categoria: String,
    #[serde(rename = "velocidadCrucero", default)]
    pub velocidad_crucero: Option<u32>,
    #[serde(rename = "techoVuelo", default)]
    pub techo_vuelo: Option<u32>,
    #[serde(default)]
    pub anio: Option<u32>,
    #[serde(default)]
    pub pais: Option<String>,
    #[serde(default)]
    pub notas: Option<String>,
}

impl AircraftInput {
    /// Valida y sanea los campos antes de persistirlos en `aviones.txt`.
    pub fn into_aircraft(self, id: usize) -> Result<Aircraft, String> {
        let nombre = sanitize_required(&self.nombre, "nombre")?;
        let tipo = sanitize_required(&self.tipo, "tipo")?;
        let motor = sanitize_required(&self.motor, "motor")?;
        let ala = sanitize_required(&self.ala, "ala")?;
        let categoria = sanitize_required(&self.categoria, "categoria")?;

        if !self.precio.is_finite() || self.precio < 0.0 {
            return Err("El precio debe ser un número válido mayor o igual a 0.".to_string());
        }
        if !self.precio_hora.is_finite() || self.precio_hora < 0.0 {
            return Err(
                "El precio por hora debe ser un número válido mayor o igual a 0.".to_string(),
            );
        }

        Ok(Aircraft {
            id,
            nombre,
            capacidad: self.capacidad,
            alcance: self.alcance,
            precio: round_two_decimals(self.precio),
            tipo,
            motor,
            precio_hora: round_two_decimals(self.precio_hora),
            ala,
            categoria,
            velocidad_crucero: self.velocidad_crucero.filter(|&v| v > 0),
            techo_vuelo: self.techo_vuelo.filter(|&v| v > 0),
            anio: self.anio.filter(|&v| v > 0),
            pais: sanitize_optional(self.pais),
            notas: sanitize_optional(self.notas),
        })
    }
}

/// Metadatos de estado del servidor y la base de datos.
#[derive(Debug, Clone, Serialize)]
pub struct AppMeta {
    pub version: String,
    #[serde(rename = "dbPath")]
    pub db_path: String,
    #[serde(rename = "totalAircraft")]
    pub total_aircraft: usize,
    #[serde(rename = "dronesCount")]
    pub drones_count: usize,
    #[serde(rename = "lastModifiedUnix")]
    pub last_modified_unix: Option<u64>,
    pub port: u16,
}

/// Respuesta del listado completo de aeronaves.
#[derive(Debug, Clone, Serialize)]
pub struct AircraftListResponse {
    pub version: String,
    pub total: usize,
    #[serde(rename = "dbPath")]
    pub db_path: String,
    pub aircraft: Vec<Aircraft>,
}

fn sanitize_csv_text(raw: &str) -> String {
    raw.trim()
        .replace('\r', " ")
        .replace('\n', " ")
        .replace(',', ";")
}

fn sanitize_required(raw: &str, field: &str) -> Result<String, String> {
    let cleaned = sanitize_csv_text(raw);
    if cleaned.is_empty() {
        Err(format!("El campo '{field}' es obligatorio."))
    } else {
        Ok(cleaned)
    }
}

fn sanitize_optional(raw: Option<String>) -> Option<String> {
    raw.map(|s| sanitize_csv_text(&s))
        .filter(|s| !s.is_empty())
}

fn round_two_decimals(value: f64) -> f64 {
    (value * 100.0).round() / 100.0
}
