# Visor PEE Los Lagos · MVP 0.1

Visor web estático para GitHub Pages. La planilla Google Sheets se mantiene privada; un Google Apps Script entrega únicamente campos seleccionados para publicación. El KMZ se convierte manualmente a GeoJSON y se reemplaza en `data/intervenciones.geojson`.

## Contenido
- `index.html`: interfaz.
- `css/style.css`: diseño adaptable.
- `js/app.js`: mapa Leaflet, filtros, KPIs y ficha.
- `js/config.js`: URL del endpoint Apps Script.
- `data/demo.json`: datos de demostración derivados del Excel adjunto, con campos acotados.
- `data/intervenciones.geojson`: geometrías válidas convertidas del KMZ adjunto.
- `apps_script/Code.gs`: endpoint JSONP de solo lectura.
- `tools/convert_kmz.py`: conversor KMZ a GeoJSON (Python estándar).

## 1. Probar en Windows
Abre PowerShell en esta carpeta y ejecuta:

```powershell
py -m http.server 8000
```

Abre `http://localhost:8000`. No abras `index.html` directamente como archivo: el navegador bloqueará algunas solicitudes locales.

## 2. Conectar Google Sheets privada
1. Abre tu Google Sheet y copia el ID de la URL: el texto entre `/d/` y `/edit`.
2. Abre `apps_script/Code.gs` en un proyecto de Google Apps Script.
3. Pega el ID en `SPREADSHEET_ID`.
4. Revisa que los nombres de las pestañas sean exactamente `Chiloé`, `Llanquihue`, `Osorno` y `Palena`, y que los encabezados estén en la fila 5 y los registros desde la 6.
5. Ejecuta `testConnection` desde el editor para autorizar el acceso y comprobar cuántos registros entrega.
6. Implementar > Nueva implementación > Aplicación web. Ejecutar como: tu cuenta. Quién tiene acceso: Cualquier usuario.
7. Copia la URL terminada en `/exec`.
8. Pégala en `DATA_ENDPOINT` de `js/config.js`.
9. Guarda, vuelve a cargar el visor y pulsa **Actualizar datos**.

### Advertencia de publicación
Aunque el Google Sheet siga privado, la URL `/exec` será pública. Cualquier persona que la conozca podrá consultar los campos que devuelve el script. El script está limitado deliberadamente a código, fechas, comuna, provincia, superficies, técnica, apoyos y duración. No devuelve nombres de trabajadores, contactos, observaciones libres, datos personales ni información interna. Antes de publicar, valida que estos campos estén autorizados para difusión. No coloques contraseñas ni claves en `config.js`.

## 3. Actualizar el KMZ manualmente
1. Reemplaza el archivo KMZ local por la versión nueva.
2. En PowerShell, desde la carpeta raíz del proyecto ejecuta:

```powershell
py tools/convert_kmz.py "C:\ruta\al\nuevo_archivo.kmz" "data/intervenciones.geojson"
```
3. Comprueba el mensaje de geometrías exportadas y elementos sin coordenadas.
4. Revisa el mapa localmente.
5. Sube el archivo `data/intervenciones.geojson` actualizado a GitHub.

## 4. Publicar en GitHub Pages
1. Crea un repositorio GitHub, por ejemplo `visor-pee-los-lagos`.
2. Sube el contenido de esta carpeta a la raíz del repositorio.
3. En Settings > Pages, selecciona Deploy from a branch, rama `main`, carpeta `/ (root)`.
4. Guarda y espera la URL publicada.

GitHub Pages publica el sitio y sus archivos estáticos. No subas el Excel original, la planilla exportada completa, ni datos personales o documentos internos.

## 5. Alcance y limitaciones del MVP
- Los indicadores de superficie se calculan desde la planilla, no desde las áreas geométricas.
- La vinculación espacial inicial usa el código extraído del nombre del Placemark antes del guion bajo. Los nombres con formatos distintos pueden quedar sin asociación y aparecerán como geometrías sin proyecto.
- Algunos elementos del KMZ pueden no contener coordenadas; el conversor los omite e informa cuántos son.
- La actualización de la planilla es manual desde el botón. El KMZ se actualiza al reemplazar GeoJSON y publicar el cambio en GitHub.
- El mapa base usa OpenStreetMap y requiere conexión a internet.
