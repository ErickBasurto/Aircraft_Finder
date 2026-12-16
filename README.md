# Aircraft Finder `v2.0.0`

**Aircraft Finder** es una aplicación nativa de alto rendimiento para Windows diseñada para explorar, filtrar, comparar y analizar una base de datos completa de aeronaves comerciales, privadas y militares.

---

## De la v1 en C a la v2.0.0 en Rust

Aircraft Finder nació originalmente en mayo de 2025 como un programa de consola en C (`AircraftFinder v1.0.2.c`) enfocado en consultar un archivo de texto plano (`aviones.txt`) mediante menús numéricos secuenciales.

En esta **versión `v2.0.0`**, el proyecto da un salto completo de arquitectura:

- **Núcleo reescrito en Rust**: compilado de forma nativa en un único ejecutable (`AircraftFinder.exe`) sin dependencias externas.
- **Servidor local ultrarrápido (`127.0.0.1`)**: al ejecutar el programa se levanta un servidor HTTP local y se abre automáticamente una interfaz web moderna en **Google Chrome**.
- **Base de datos compatible con la v1**: conserva al 100% las **91 aeronaves originales** y sus 9 parámetros clásicos, enriquecidas ahora con métricas técnicas adicionales (velocidad de crucero, techo de vuelo, año, país y reseña técnica).

---

## Funciones principales de `v2.0.0`

- **Explorar Flota**: búsqueda instantánea (atajo `/`), filtros multicriterio (tipo, propulsión, configuración alar, estado, rangos numéricos y accesos rápidos), cambio en vivo entre unidades **Métricas** (`km`, `km/h`, `m`) y **Aeronáuticas** (`NM`, `kt / Mach`, `ft / FL`), y vista en tarjetas o tabla.
- **Fichas Técnicas Detalladas**: panel completo con telemetría, métricas derivadas (autonomía estimada, costo por pasajero-hora, costo máximo de misión) y percentiles dentro de su categoría.
- **Comparador Lado a Lado**: contrasta hasta **4 aeronaves** simultáneamente con gráfica Radar SVG, barras comparativas, matriz de mejores valores y duelos rápidos preconfigurados.
- **Analítica y Gráficas**: ranking interactivo por parámetro, diagrama de dispersión 2D configurable (por ejemplo, Alcance vs. Velocidad de Crucero) y distribución estructural de la flota.
- **Editor Directo de `aviones.txt`**: agrega, edita, duplica o elimina aeronaves desde la interfaz gráfica escribiendo directamente en `aviones.txt`, o edita el archivo manualmente con cualquier editor de texto y pulsa **Recargar**.

---

## Cómo ejecutar `AircraftFinder.exe`

1. Asegúrate de que `AircraftFinder.exe` y `aviones.txt` estén en la misma carpeta.
2. Haz **doble clic** sobre `AircraftFinder.exe` (o ejecútalo desde PowerShell/CMD):
   - Se iniciará el servidor local en `http://127.0.0.1:8765` (o en un puerto libre si estuviera ocupado).
   - Se abrirá automáticamente la aplicación en **Google Chrome**.
3. Para cerrar la aplicación, usa el botón **Cerrar App** en la esquina superior derecha o presiona `Ctrl + C` en la consola.

### Opciones de línea de comandos

```powershell
.\AircraftFinder.exe --version       # Muestra la versión actual (v2.0.0)
.\AircraftFinder.exe --port 9000     # Inicia en un puerto específico de 127.0.0.1
.\AircraftFinder.exe --db ruta.txt   # Usa un archivo alternativo de aeronaves
.\AircraftFinder.exe --no-browser    # Inicia el servidor sin abrir el navegador
```

---

## Cómo editar `aviones.txt` manualmente

Puedes abrir `aviones.txt` con el Bloc de notas, VS Code o cualquier editor de texto plano (codificación UTF-8, una aeronave por línea).

El motor de lectura admite **dos formatos** de manera simultánea:

1. **Formato clásico de 9 columnas (100% compatible con v1):**
   ```text
   nombre,capacidad,alcance,precio,tipo,motor,precioHora,ala,categoria
   ```
2. **Formato extendido de 14 columnas (v2):**
   ```text
   nombre,capacidad,alcance,precio,tipo,motor,precioHora,ala,categoria,velocidadCrucero,techoVuelo,anio,pais,notas
   ```

### Descripción de campos

| Campo | Tipo | Ejemplo |
| --- | --- | --- |
| `nombre` | Texto | `Airbus A350` |
| `capacidad` | Entero (`0` para drones) | `300` |
| `alcance` | Entero (`km`) | `15000` |
| `precio` | Decimal (millones USD) | `317.0` |
| `tipo` | `Comercial` / `Privado` / `Militar` | `Comercial` |
| `motor` | `Turbofan` / `Reactivo` / `Helice` | `Turbofan` |
| `precioHora` | Decimal (USD por hora de vuelo) | `10000` |
| `ala` | `Fija` / `Delta` / `Variable` / `Tandem` / `Asimetrica` | `Fija` |
| `categoria` | `Servicio` / `Descontinuado` | `Servicio` |
| `velocidadCrucero` *(opcional)* | Entero (`km/h`) | `903` |
| `techoVuelo` *(opcional)* | Entero (`m`) | `13100` |
| `anio` *(opcional)* | Entero | `2015` |
| `pais` *(opcional)* | Texto | `Europa` |
| `notas` *(opcional)* | Texto (evitar comas internas) | `Avion de largo alcance...` |

---

## Compilación desde el código fuente

Requiere [Rust y Cargo](https://www.rust-lang.org/):

```powershell
cargo test
cargo build --release
copy target\release\AircraftFinder.exe .\AircraftFinder.exe
```

*(En equipos Windows sin Visual Studio Build Tools instalado, compila usando el toolchain GNU: `cargo +stable-x86_64-pc-windows-gnu build --release`.)*

---

## Créditos

- **Autor del proyecto:** **Erick Basurto Valdivieso**
- **Coautor de la versión original (v1 en C):** Pablo Torres
- **Desarrollo e ingeniería asistida de la v2.0.0:** **Google Antigravity (v2.10.0)** impulsado por **Gemini 4 Neon**
