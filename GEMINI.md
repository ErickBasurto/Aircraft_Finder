# Reglas permanentes del proyecto — Aircraft Finder

## 1. Versionado semántico automático
Cada vez que el usuario solicite cambios, correcciones o nuevas funcionalidades en este repositorio, **debes incrementar automáticamente el número de versión** siguiendo versionado semántico (`SemVer`) antes de cerrar la entrega:

- **PATCH (`v2.0.1`, `v2.0.2`, ...)**: correcciones de errores, ajustes visuales menores, mejoras de texto o actualizaciones de datos sin nuevas funciones.
- **MINOR (`v2.1.0`, `v2.2.0`, ...)**: nuevas funciones en la interfaz o en el servidor, nuevos endpoints, gráficas o herramientas adicionales compatibles con versiones anteriores.
- **MAJOR (`v3.0.0`, ...)**: rediseños completos o cambios incompatibles en la arquitectura o el formato.

## 2. Checklist obligatorio de sincronización en cada entrega
Siempre que se realice una nueva versión (`vX.Y.Z`):
1. Actualizar el archivo `VERSION` en la raíz con el formato exacto `vX.Y.Z`.
2. Actualizar `version = "X.Y.Z"` en `Cargo.toml`.
3. Verificar que la interfaz web y la salida CLI (`AircraftFinder.exe --version`) muestren automáticamente la nueva versión leída desde `VERSION`.
4. Actualizar `README.md` reflejando la versión actual y los cambios o nuevas funciones si aplica.
5. Compilar `AircraftFinder.exe` en modo release y copiarlo a la raíz del proyecto (`cargo +stable-x86_64-pc-windows-gnu build --release --offline` si no hay compilador MSVC instalado en el equipo, o `cargo build --release`).
6. Ejecutar todas las pruebas unitarias (`cargo test`) y verificar que `AircraftFinder.exe` levanta el servidor local, lee `aviones.txt` correctamente y se detiene sin dejar procesos activos en segundo plano.
7. Hacer commit en Git con **mensajes naturales y humanos en español** (sin prefijos robóticos como `feat:`, `fix:`, `docs:` o `chore:`).
8. Crear el tag anotado correspondiente (`git tag -a vX.Y.Z -m "..."`) y subir tanto la rama `main` como los tags a GitHub (`git push origin main --tags`).

## 3. Preservación de `aviones.txt` y créditos
- `aviones.txt` debe mantenerse en la raíz del proyecto como archivo de texto plano editable por el usuario.
- Se debe conservar siempre la compatibilidad tanto con el formato clásico de 9 columnas (`nombre,capacidad,alcance,precio,tipo,motor,precioHora,ala,categoria`) como con el formato extendido de 14 columnas (`...,velocidadCrucero,techoVuelo,anio,pais,notas`).
- No eliminar ni alterar la sección de créditos (Erick Basurto Valdivieso como autor del proyecto, Pablo Torres como coautor original de la v1, y Google Antigravity v2.10.0 impulsado por Gemini 4 Neon).
