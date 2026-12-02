"""Convierte un KMZ de Google Earth a GeoJSON sin instalar librerías externas.
Uso: python tools/convert_kmz.py archivo.kmz data/intervenciones.geojson"""
import sys, zipfile, xml.etree.ElementTree as ET, json, re
if len(sys.argv) != 3:
    raise SystemExit('Uso: python tools/convert_kmz.py entrada.kmz salida.geojson')
source, target = sys.argv[1], sys.argv[2]
with zipfile.ZipFile(source) as z:
    kml_name = next((n for n in z.namelist() if n.lower().endswith('.kml')), None)
    if not kml_name: raise SystemExit('El KMZ no contiene un archivo KML.')
    root = ET.fromstring(z.read(kml_name))
ns = {'k':'http://www.opengis.net/kml/2.2'}
def coords(text):
    result=[]
    for token in (text or '').strip().split():
        parts=token.split(',')
        if len(parts)>=2: result.append([float(parts[0]),float(parts[1])])
    return result
def ring(el):
    node=el.find('.//k:coordinates',ns)
    return coords(node.text if node is not None else '')
def geometry(pm):
    polygons=[]; lines=[]
    for poly in pm.findall('.//k:Polygon',ns):
        rings=[]; outer=poly.find('k:outerBoundaryIs/k:LinearRing',ns)
        if outer is not None and ring(outer): rings.append(ring(outer))
        for inner in poly.findall('k:innerBoundaryIs/k:LinearRing',ns):
            if ring(inner): rings.append(ring(inner))
        if rings: polygons.append(rings)
    for line in pm.findall('.//k:LineString',ns):
        if ring(line): lines.append(ring(line))
    if len(polygons)==1 and not lines: return {'type':'Polygon','coordinates':polygons[0]}
    if len(polygons)>1 and not lines: return {'type':'MultiPolygon','coordinates':polygons}
    if len(lines)==1 and not polygons: return {'type':'LineString','coordinates':lines[0]}
    geometries=[{'type':'Polygon','coordinates':p} for p in polygons]+[{'type':'LineString','coordinates':l} for l in lines]
    return {'type':'GeometryCollection','geometries':geometries} if geometries else None
features=[]; empty=[]
for pm in root.findall('.//k:Placemark',ns):
    name=pm.findtext('k:name',default='',namespaces=ns).strip() or 'Sin nombre'
    g=geometry(pm)
    if not g: empty.append(name); continue
    match=re.match(r'^(\d+)(?:_|-ID)(.*)?$',name,flags=re.I) or re.match(r'^([^_]+)_(.*)$',name)
    code=match.group(1) if match else name
    features.append({'type':'Feature','properties':{'nombre':name,'codigo':code,'identificador':match.group(2) if match and match.group(2) else ''},'geometry':g})
with open(target,'w',encoding='utf-8') as f: json.dump({'type':'FeatureCollection','features':features},f,ensure_ascii=False,separators=(',',':'))
print(f'Exportadas {len(features)} geometrías. Elementos sin coordenadas omitidos: {len(empty)}')
if empty: print('Sin coordenadas:', ', '.join(empty))
