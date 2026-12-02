/**
 * Endpoint JSONP de solo lectura para el visor público PEE.
 * IMPORTANTE: este endpoint será accesible públicamente al desplegarlo como
 * aplicación web para "Cualquier usuario". Solo devuelve los campos incluidos abajo.
 */
const CONFIG = {
  SPREADSHEET_ID: 'PEGA_AQUI_EL_ID_DE_TU_GOOGLE_SHEET',
  HEADER_ROW: 5,
  FIRST_DATA_ROW: 6,
  TABS: [
    { name: 'Chiloé', provincia: 'Chiloé' },
    { name: 'Llanquihue', provincia: 'Llanquihue' },
    { name: 'Osorno', provincia: 'Osorno' },
    { name: 'Palena', provincia: 'Palena' }
  ]
};

function doGet(e) {
  const callback = (e && e.parameter && e.parameter.callback) || '';
  if (!/^[A-Za-z_$][\w.$]*$/.test(callback)) {
    return ContentService.createTextOutput(JSON.stringify({ error: 'Se requiere callback JSONP válido.' }))
      .setMimeType(ContentService.MimeType.JSON);
  }
  const payload = { updatedAt: new Date().toISOString(), records: readPublicRecords_() };
  return ContentService.createTextOutput(callback + '(' + JSON.stringify(payload) + ');')
    .setMimeType(ContentService.MimeType.JAVASCRIPT);
}

function readPublicRecords_() {
  if (CONFIG.SPREADSHEET_ID.indexOf('PEGA_AQUI') === 0) throw new Error('Configura SPREADSHEET_ID en Code.gs');
  const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  const output = [];
  CONFIG.TABS.forEach(tab => {
    const sh = ss.getSheetByName(tab.name);
    if (!sh) return;
    const lastRow = sh.getLastRow();
    if (lastRow < CONFIG.FIRST_DATA_ROW) return;
    // Columnas de la plantilla: B código, C fecha inicio, D fecha término,
    // E comuna, F m², G ha, H técnica, K apoyo municipal, L apoyo DEPRIF, M duración.
    const values = sh.getRange(CONFIG.FIRST_DATA_ROW, 1, lastRow - CONFIG.FIRST_DATA_ROW + 1, 13).getValues();
    values.forEach(row => {
      if (row[1] === '' || row[1] === null) return;
      output.push({
        codigo: String(row[1]).replace(/\.0$/, ''),
        fechaInicio: dateText_(row[2]),
        fechaTermino: dateText_(row[3]),
        comuna: safeText_(row[4]),
        provincia: tab.provincia,
        superficieM2: numberOrZero_(row[5]),
        superficieHa: numberOrZero_(row[6]),
        tecnica: safeText_(row[7]),
        apoyoMunicipal: safeText_(row[10]),
        apoyoDeprif: safeText_(row[11]),
        duracionDias: safeText_(row[12])
      });
    });
  });
  return output;
}
function safeText_(v) { return v === null || v === undefined ? '' : String(v).trim(); }
function numberOrZero_(v) { const n = Number(v); return Number.isFinite(n) ? n : 0; }
function dateText_(v) {
  if (!v) return '';
  return v instanceof Date ? Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd') : String(v);
}

// Ejecuta esta función desde el editor para autorizar y verificar la conexión.
function testConnection() {
  const records = readPublicRecords_();
  Logger.log('Registros públicos disponibles: ' + records.length);
  return records.length;
}
