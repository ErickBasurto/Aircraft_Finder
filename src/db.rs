use std::env;
use std::fs;
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};

use crate::models::{Aircraft, AircraftInput};

/// Determina la ruta de `aviones.txt` priorizando `--db`, junto al ejecutable y luego el directorio actual.
pub fn resolve_db_path(custom: Option<PathBuf>) -> PathBuf {
    if let Some(path) = custom {
        return path;
    }

    if let Ok(exe_path) = env::current_exe() {
        if let Some(exe_dir) = exe_path.parent() {
            let candidate = exe_dir.join("aviones.txt");
            if candidate.exists() {
                return candidate;
            }
        }
    }

    let cwd_candidate = PathBuf::from("aviones.txt");
    if cwd_candidate.exists() {
        return cwd_candidate;
    }

    if let Ok(exe_path) = env::current_exe() {
        if let Some(exe_dir) = exe_path.parent() {
            let candidate = exe_dir.join("aviones.txt");
            if !candidate.to_string_lossy().contains("target") {
                return candidate;
            }
        }
    }

    cwd_candidate
}

/// Parsea el texto de `aviones.txt` soportando tanto 9 columnas clásicas (v1) como 10–14 columnas (v2).
pub fn parse_aircraft_text(content: &str) -> Result<Vec<Aircraft>, String> {
    let cleaned = content.strip_prefix('\u{FEFF}').unwrap_or(content);
    let mut items = Vec::new();

    for (line_idx, raw_line) in cleaned.lines().enumerate() {
        let line = raw_line.trim();
        if line.is_empty() || line.starts_with('#') {
            continue;
        }

        // Ignora cabecera opcional si alguien añade títulos arriba del archivo.
        if line_idx == 0 && line.to_ascii_lowercase().starts_with("nombre,capacidad,alcance") {
            continue;
        }

        let cols: Vec<&str> = line.split(',').collect();
        if cols.len() < 9 {
            return Err(format!(
                "Línea {} inválida: se esperaban al menos 9 columnas y se encontraron {}.",
                line_idx + 1,
                cols.len()
            ));
        }

        let nombre = cols[0].trim().to_string();
        let capacidad = cols[1]
            .trim()
            .parse::<u32>()
            .map_err(|_| format!("Línea {}: capacidad inválida '{}'.", line_idx + 1, cols[1]))?;
        let alcance = cols[2]
            .trim()
            .parse::<u32>()
            .map_err(|_| format!("Línea {}: alcance inválido '{}'.", line_idx + 1, cols[2]))?;
        let precio = cols[3]
            .trim()
            .parse::<f64>()
            .map_err(|_| format!("Línea {}: precio inválido '{}'.", line_idx + 1, cols[3]))?;
        let tipo = cols[4].trim().to_string();
        let motor = cols[5].trim().to_string();
        let precio_hora = cols[6].trim().parse::<f64>().map_err(|_| {
            format!(
                "Línea {}: precioHora inválido '{}'.",
                line_idx + 1,
                cols[6]
            )
        })?;
        let ala = cols[7].trim().to_string();
        let categoria = cols[8].trim().to_string();

        let velocidad_crucero = parse_opt_u32(cols.get(9).copied());
        let techo_vuelo = parse_opt_u32(cols.get(10).copied());
        let anio = parse_opt_u32(cols.get(11).copied());
        let pais = parse_opt_string(cols.get(12).copied());
        let notas = if cols.len() > 13 {
            let joined = cols[13..].join("; ").trim().to_string();
            if joined.is_empty() {
                None
            } else {
                Some(joined)
            }
        } else {
            None
        };

        items.push(Aircraft {
            id: items.len() + 1,
            nombre,
            capacidad,
            alcance,
            precio,
            tipo,
            motor,
            precio_hora,
            ala,
            categoria,
            velocidad_crucero,
            techo_vuelo,
            anio,
            pais,
            notas,
        });
    }

    Ok(items)
}

/// Serializa la lista completa al formato limpio de `aviones.txt`.
pub fn serialize_aircraft_list(list: &[Aircraft]) -> String {
    let mut out = String::new();
    for a in list {
        let precio = format_float(a.precio);
        let precio_hora = format_float(a.precio_hora);
        let has_extended = a.velocidad_crucero.is_some()
            || a.techo_vuelo.is_some()
            || a.anio.is_some()
            || a.pais.is_some()
            || a.notas.is_some();

        if has_extended {
            let vel = a.velocidad_crucero.map(|v| v.to_string()).unwrap_or_default();
            let techo = a.techo_vuelo.map(|v| v.to_string()).unwrap_or_default();
            let anio = a.anio.map(|v| v.to_string()).unwrap_or_default();
            let pais = a.pais.as_deref().unwrap_or("");
            let notas = a.notas.as_deref().unwrap_or("");

            out.push_str(&format!(
                "{},{},{},{},{},{},{},{},{},{},{},{},{},{}\n",
                a.nombre,
                a.capacidad,
                a.alcance,
                precio,
                a.tipo,
                a.motor,
                precio_hora,
                a.ala,
                a.categoria,
                vel,
                techo,
                anio,
                pais,
                notas
            ));
        } else {
            out.push_str(&format!(
                "{},{},{},{},{},{},{},{},{}\n",
                a.nombre,
                a.capacidad,
                a.alcance,
                precio,
                a.tipo,
                a.motor,
                precio_hora,
                a.ala,
                a.categoria
            ));
        }
    }
    out
}

/// Estado en memoria sincronizado con el archivo externo `aviones.txt`.
pub struct DatabaseState {
    pub path: PathBuf,
    pub aircraft: Vec<Aircraft>,
    next_id: usize,
    last_modified: Option<SystemTime>,
}

impl DatabaseState {
    /// Carga inicialmente `aviones.txt` desde disco (o crea uno vacío si no existe).
    pub fn load(path: PathBuf) -> Result<Self, String> {
        let mut state = Self {
            path,
            aircraft: Vec::new(),
            next_id: 1,
            last_modified: None,
        };
        state.force_reload()?;
        Ok(state)
    }

    pub fn force_reload(&mut self) -> Result<(), String> {
        if !self.path.exists() {
            fs::write(&self.path, "")
                .map_err(|e| format!("No se pudo crear {}: {e}", self.path.display()))?;
        }
        let content = fs::read_to_string(&self.path)
            .map_err(|e| format!("No se pudo leer {}: {e}", self.path.display()))?;
        let parsed = parse_aircraft_text(&content)?;
        self.next_id = parsed.len() + 1;
        self.aircraft = parsed;
        self.last_modified = file_mtime(&self.path);
        Ok(())
    }

    /// Recarga automáticamente si `aviones.txt` fue editado externamente en disco.
    pub fn reload_if_changed(&mut self) -> Result<bool, String> {
        let current_mtime = file_mtime(&self.path);
        if current_mtime != self.last_modified {
            self.force_reload()?;
            return Ok(true);
        }
        Ok(false)
    }

    pub fn list(&mut self) -> Result<Vec<Aircraft>, String> {
        self.reload_if_changed()?;
        Ok(self.aircraft.clone())
    }

    pub fn create(&mut self, input: AircraftInput) -> Result<Aircraft, String> {
        self.reload_if_changed()?;
        let new_id = self.next_id;
        let record = input.into_aircraft(new_id)?;
        self.next_id += 1;
        self.aircraft.push(record.clone());
        self.save_atomic()?;
        Ok(record)
    }

    pub fn update(&mut self, id: usize, input: AircraftInput) -> Result<Aircraft, String> {
        self.reload_if_changed()?;
        let idx = self
            .aircraft
            .iter()
            .position(|a| a.id == id)
            .ok_or_else(|| format!("No existe ninguna aeronave con id {id}."))?;
        let updated = input.into_aircraft(id)?;
        self.aircraft[idx] = updated.clone();
        self.save_atomic()?;
        Ok(updated)
    }

    pub fn delete(&mut self, id: usize) -> Result<Aircraft, String> {
        self.reload_if_changed()?;
        let idx = self
            .aircraft
            .iter()
            .position(|a| a.id == id)
            .ok_or_else(|| format!("No existe ninguna aeronave con id {id}."))?;
        let removed = self.aircraft.remove(idx);
        self.save_atomic()?;
        Ok(removed)
    }

    pub fn raw_text(&mut self) -> Result<String, String> {
        self.reload_if_changed()?;
        fs::read_to_string(&self.path)
            .map_err(|e| format!("No se pudo leer {}: {e}", self.path.display()))
    }

    pub fn last_modified_unix(&self) -> Option<u64> {
        self.last_modified
            .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
            .map(|d| d.as_secs())
    }

    fn save_atomic(&mut self) -> Result<(), String> {
        let serialized = serialize_aircraft_list(&self.aircraft);
        let tmp_path = temp_path_for(&self.path);
        fs::write(&tmp_path, serialized.as_bytes())
            .map_err(|e| format!("Error al escribir archivo temporal: {e}"))?;

        if let Err(err) = replace_file(&tmp_path, &self.path) {
            let _ = fs::remove_file(&tmp_path);
            return Err(err);
        }

        self.last_modified = file_mtime(&self.path);
        Ok(())
    }
}

fn parse_opt_u32(raw: Option<&str>) -> Option<u32> {
    raw.map(str::trim)
        .filter(|s| !s.is_empty())
        .and_then(|s| s.parse::<u32>().ok())
}

fn parse_opt_string(raw: Option<&str>) -> Option<String> {
    raw.map(str::trim)
        .filter(|s| !s.is_empty())
        .map(ToString::to_string)
}

fn format_float(value: f64) -> String {
    let rounded = (value * 100.0).round() / 100.0;
    if (rounded.fract()).abs() < f64::EPSILON {
        format!("{rounded:.1}")
    } else {
        let s = format!("{rounded:.2}");
        if s.ends_with('0') {
            s.trim_end_matches('0').to_string()
        } else {
            s
        }
    }
}

fn file_mtime(path: &Path) -> Option<SystemTime> {
    fs::metadata(path).ok().and_then(|m| m.modified().ok())
}

fn temp_path_for(path: &Path) -> PathBuf {
    let file_name = path
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("aviones.txt");
    path.with_file_name(format!("{file_name}.tmp"))
}

fn replace_file(tmp_path: &Path, target_path: &Path) -> Result<(), String> {
    if fs::rename(tmp_path, target_path).is_ok() {
        return Ok(());
    }
    // En Windows, rename falla si el destino ya existe en ciertos sistemas de archivos.
    fs::copy(tmp_path, target_path).map_err(|e| {
        format!(
            "No se pudo actualizar {} desde archivo temporal: {e}",
            target_path.display()
        )
    })?;
    let _ = fs::remove_file(tmp_path);
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample_input(nombre: &str) -> AircraftInput {
        AircraftInput {
            nombre: nombre.to_string(),
            capacidad: 120,
            alcance: 5000,
            precio: 75.5,
            tipo: "Comercial".to_string(),
            motor: "Turbofan".to_string(),
            precio_hora: 6200.0,
            ala: "Fija".to_string(),
            categoria: "Servicio".to_string(),
            velocidad_crucero: Some(850),
            techo_vuelo: Some(12500),
            anio: Some(2024),
            pais: Some("Mexico".to_string()),
            notas: Some("Aeronave de prueba".to_string()),
        }
    }

    #[test]
    fn parses_classic_9_columns_and_14_columns_with_bom_and_crlf() {
        let text = "\u{FEFF}# Comentario\r\nCessna 172,4,1280,1.0,Privado,Helice,600,Fija,Servicio\r\nConcorde,100,7250,200.0,Comercial,Reactivo,25000,Delta,Descontinuado,2179,18300,1976,Francia / Reino Unido,Supersonico\r\n";
        let list = parse_aircraft_text(text).expect("debería parsear");
        assert_eq!(list.len(), 2);
        assert_eq!(list[0].nombre, "Cessna 172");
        assert_eq!(list[0].velocidad_crucero, None);
        assert_eq!(list[1].nombre, "Concorde");
        assert_eq!(list[1].velocidad_crucero, Some(2179));
        assert_eq!(list[1].pais.as_deref(), Some("Francia / Reino Unido"));
    }

    #[test]
    fn loads_real_aviones_txt_with_160_records_and_preserves_originals() {
        let content = include_str!("../aviones.txt");
        let list = parse_aircraft_text(content).expect("aviones.txt debe parsear sin errores");
        assert_eq!(list.len(), 160);
        assert_eq!(list.iter().filter(|a| a.capacidad == 0).count(), 37);

        let unique_names: std::collections::HashSet<&str> =
            list.iter().map(|a| a.nombre.as_str()).collect();
        assert_eq!(unique_names.len(), 160);

        // Originales preservados
        assert!(list.iter().any(|a| a.nombre == "Blohm & Voss BV 141" && a.ala == "Asimetrica"));
        assert!(list.iter().any(|a| a.nombre == "MQ-9 Reaper" && a.capacidad == 0));
        assert!(list.iter().any(|a| a.nombre == "Airbus A350" && a.alcance == 15000));
        assert!(list.iter().any(|a| a.nombre == "Concorde" && a.ala == "Delta"));
        assert!(list.iter().any(|a| a.nombre == "Boeing X-47B" && a.capacidad == 0));

        // Nuevos drones y aeronaves iconicas
        assert!(list
            .iter()
            .any(|a| a.nombre == "Northrop Grumman RQ-4 Global Hawk" && a.capacidad == 0));
        assert!(list.iter().any(|a| a.nombre == "Baykar Bayraktar TB2" && a.capacidad == 0));
        assert!(list.iter().any(|a| a.nombre == "Airbus Zephyr S" && a.motor == "Electrico"));
        assert!(list.iter().any(|a| a.nombre == "DJI FlyCart 30" && a.capacidad == 0));
        assert!(list.iter().any(|a| a.nombre == "Airbus A380" && a.capacidad == 555));
        assert!(list.iter().any(|a| a.nombre == "Dassault Rafale" && a.ala == "Delta"));
    }

    #[test]
    fn serializes_9_columns_when_no_extended_fields_and_14_when_extended() {
        let classic_line = "Cessna 172,4,1280,1.0,Privado,Helice,600,Fija,Servicio\n";
        let classic = parse_aircraft_text(classic_line).unwrap();
        let classic_out = serialize_aircraft_list(&classic);
        assert_eq!(
            classic_out,
            "Cessna 172,4,1280,1.0,Privado,Helice,600.0,Fija,Servicio\n"
        );
        assert_eq!(classic_out.trim().split(',').count(), 9);

        let ext_line = "Concorde,100,7250,200.0,Comercial,Reactivo,25000,Delta,Descontinuado,2179,18300,1976,Francia / Reino Unido,Supersonico\n";
        let ext = parse_aircraft_text(ext_line).unwrap();
        let ext_out = serialize_aircraft_list(&ext);
        assert_eq!(
            ext_out,
            "Concorde,100,7250,200.0,Comercial,Reactivo,25000.0,Delta,Descontinuado,2179,18300,1976,Francia / Reino Unido,Supersonico\n"
        );
        assert_eq!(ext_out.trim().split(',').count(), 14);
    }

    #[test]
    fn crud_round_trip_on_temp_file() {
        let unique = format!(
            "aircraft_finder_test_{}.txt",
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        );
        let temp_file = env::temp_dir().join(unique);
        fs::write(
            &temp_file,
            "Airbus A320,150,6100,98.5,Comercial,Turbofan,5500,Fija,Servicio\n",
        )
        .unwrap();

        let mut db = DatabaseState::load(temp_file.clone()).unwrap();
        assert_eq!(db.aircraft.len(), 1);

        let created = db.create(sample_input("Jet Azteca, Uno")).unwrap();
        assert_eq!(created.nombre, "Jet Azteca; Uno");
        assert_eq!(db.aircraft.len(), 2);

        let mut edited = sample_input("Jet Azteca V2");
        edited.alcance = 6400;
        let updated = db.update(created.id, edited).unwrap();
        assert_eq!(updated.alcance, 6400);

        let reloaded = DatabaseState::load(temp_file.clone()).unwrap();
        assert_eq!(reloaded.aircraft.len(), 2);
        assert_eq!(reloaded.aircraft[1].nombre, "Jet Azteca V2");

        db.delete(created.id).unwrap();
        assert_eq!(db.aircraft.len(), 1);

        let _ = fs::remove_file(&temp_file);
    }
}
