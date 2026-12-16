# Aircraft Finder `v2.1.0`

**Aircraft Finder** es una aplicación nativa de alto rendimiento para Windows diseñada para explorar, filtrar, simular misiones, comparar y analizar una base de datos externa de **160 aeronaves** comerciales, privadas, militares y vehículos aéreos no tripulados (drones / UAV).

---

## Evolución del proyecto (v1 → v2.1.0)

Aircraft Finder nació originalmente en mayo de 2025 como un programa de consola en C (`AircraftFinder v1.0.2.c`) enfocado en consultar un archivo de texto plano (`aviones.txt`) mediante menús numéricos secuenciales.

En su arquitectura moderna en **Rust** (`v2.x`), el proyecto ofrece:

- **Núcleo nativo en Rust**: compilado en un único ejecutable (`AircraftFinder.exe`) 100% autocontenido offline sin dependencias externas.
- **Servidor local ultrarrápido (`127.0.0.1`)**: al ejecutar el programa se levanta un servidor HTTP local y se abre automáticamente una interfaz web oscura en **Google Chrome**.
- **Base de datos ampliada y compatible con la v1**: conserva al **100% las 91 aeronaves originales** y sus 9 parámetros clásicos, ampliada en `v2.1.0` a **160 registros** (incluyendo **37 drones / UAV** estratégicos, tácticos, furtivos, navales y eléctricos civiles, además de aeronaves icónicas comerciales, ejecutivas, militares e históricas).

---

## Novedades y funciones principales de `v2.1.0`

- **Planificador de Rutas y Misiones (nuevo en `v2.1.0`)**:
  - Catálogo offline de **24 aeropuertos internacionales** con cálculo geodésico Haversine y rutas icónicas preconfiguradas.
  - Simulación en modo **Pasajeros / Transporte** o **Misión UAV / Dron** (con cálculo de tiempo de *loiter* / permanencia en estación).
  - Evaluación de viabilidad por alcance real con reserva de combustible configurable, número de escalas, tiempo total de misión, costo total, costo por pasajero y puntaje de idoneidad, con perfil SVG de ruta y envío directo del **Top 3 al Comparador**.
- **Sistema de Favoritos Persistentes (nuevo en `v2.1.0`)**:
  - Marca aeronaves con `★` (persistido localmente en el navegador por nombre), filtro rápido `★ Favoritos`, ordenamiento prioritario, exportación directa a CSV de favoritas y botón **Comparar favoritos**.
- **Experiencia Dedicada para Drones / UAV y Búsqueda Inteligente (nuevo en `v2.1.0`)**:
  - Filtro de **Tripulación** (`Todos`, `Tripulados`, `Drones / UAV`), nuevo tipo de propulsión **`Electrico`**, chips rápidos para **Furtivos / Stealth** y **Eléctricos / Solares**, búsqueda multi-palabra insensible a acentos y barra de filtros activos removibles.
  - Siluetas SVG diferenciadas para alas volantes, drones eléctricos y UAV MALE/HALE, y métricas de radio táctico en la ficha técnica.
- **Comparador Lado a Lado Mejorado**:
  - Contrasta hasta **4 aeronaves** simultáneamente con gráfica Radar SVG (escala alternable entre **Flota completa** y **Relativa entre seleccionados**), barras comparativas, matriz de mejores valores y duelos rápidos incluyendo **Drones Estratégicos** y **Drones Furtivos**.
- **Analítica y Gráficas Interactivas**:
  - Ranking configurable ascendente/descendente (incluyendo **Autonomía estimada** y **Costo por 1,000 km**), diagrama de dispersión 2D con presets rápidos y diferenciación visual de drones, y distribuciones clicables por tipo, tripulación, propulsión, ala, estado y países.
- **Editor Directo de `aviones.txt`**:
  - Agrega, edita, duplica o elimina aeronaves desde la interfaz gráfica escribiendo directamente en `aviones.txt`, o edita el archivo manualmente y pulsa **Recargar**.

---

## Cómo ejecutar `AircraftFinder.exe`

1. Asegúrate de que `AircraftFinder.exe` y `aviones.txt` estén en la misma carpeta.
2. Haz **doble clic** sobre `AircraftFinder.exe` (o ejecútalo desde PowerShell/CMD):
   - Se iniciará el servidor local en `http://127.0.0.1:8765` (o en un puerto libre si estuviera ocupado).
   - Se abrirá automáticamente la aplicación en **Google Chrome**.
3. Para cerrar la aplicación, usa el botón **Cerrar App** en la esquina superior derecha o presiona `Ctrl + C` en la consola.

### Opciones de línea de comandos

```powershell
.\AircraftFinder.exe --version       # Muestra la versión actual (v2.1.0)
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
2. **Formato extendido de 14 columnas (v2+):**
   ```text
   nombre,capacidad,alcance,precio,tipo,motor,precioHora,ala,categoria,velocidadCrucero,techoVuelo,anio,pais,notas
   ```

### Descripción de campos

| Campo | Tipo | Ejemplo |
| --- | --- | --- |
| `nombre` | Texto | `Airbus A350` |
| `capacidad` | Entero (`0` para drones / UAV) | `300` |
| `alcance` | Entero (`km`) | `15000` |
| `precio` | Decimal (millones USD) | `317.0` |
| `tipo` | `Comercial` / `Privado` / `Militar` | `Comercial` |
| `motor` | `Turbofan` / `Reactivo` / `Helice` / `Electrico` | `Turbofan` |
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

*(En equipos Windows sin Visual Studio Build Tools instalado, compila usando el toolchain GNU: `cargo +stable-x86_64-pc-windows-gnu test` y `cargo +stable-x86_64-pc-windows-gnu build --release`.)*

---

## Créditos

- **Autor del proyecto:** **Erick Basurto Valdivieso**
- **Coautor de la versión original (v1 en C):** Pablo Torres
- **Desarrollo e ingeniería asistida:** **Google Antigravity (v2.10.0)** impulsado por **Gemini 4 Neon**
