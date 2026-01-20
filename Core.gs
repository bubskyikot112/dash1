/**
 * Core.gs
 * Contains the core architecture: Menu, Logging, and Data Saving.
 */

// 1. Menu Creation
function onOpen() {
  const ui = SpreadsheetApp.getUi();
  ui.createMenu('EAEU Monitor')
    .addItem('Настройки', 'showSettings')
    .addItem('Загрузить: ЦБ РФ', 'fetchCBR_Data')
    .addItem('Загрузить: Курсы Валют', 'fetchRates')
    .addToUi();
}

// 2. Settings Placeholder
function showSettings() {
  Browser.msgBox('Under Construction', 'Этот раздел находится в разработке.', Browser.Buttons.OK);
}

// 3. Logging Function
/**
 * Logs a message to the "Logs" sheet.
 * @param {string} msg - The message to log.
 * @param {string} type - The type of log (e.g., 'INFO', 'ERROR').
 */
function logToSheet(msg, type) {
  const sheet = ensureSheet('Logs');
  const timestamp = new Date();
  sheet.appendRow([timestamp, type, msg]);
}

// 4. Data Saving Function
/**
 * Saves an array of data objects to the "Facts_Macro" sheet.
 * @param {Array<Object>} dataArray - Array of objects {Date, Country, Entity, Indicator, Value}.
 */
function saveData(dataArray) {
  if (!dataArray || dataArray.length === 0) {
    logToSheet('No data to save.', 'WARN');
    return;
  }

  const sheet = ensureSheet('Facts_Macro');

  // Prepare rows for appending
  // Order: Date, Country, Entity, Indicator, Value
  const rows = dataArray.map(item => {
    return [
      item.Date,      // Passed as String as per requirements
      item.Country,
      item.Entity,
      item.Indicator,
      item.Value
    ];
  });

  // Append data
  // Using appendRow for each might be slow for large sets, but fine for small iterations.
  // For efficiency with arrays, we use getRange + setValues if possible, or multiple appendRows.
  // appendRow only takes a 1D array.
  // To append a batch, we find the last row.

  const lastRow = sheet.getLastRow();
  const range = sheet.getRange(lastRow + 1, 1, rows.length, 5); // 5 columns
  range.setValues(rows);

  logToSheet(`Saved ${rows.length} rows to Facts_Macro.`, 'INFO');
}

// 5. Helper: Ensure Sheet Exists
/**
 * Checks if a sheet exists, creates it if not.
 * @param {string} sheetName - Name of the sheet.
 * @returns {GoogleAppsScript.Spreadsheet.Sheet} The sheet object.
 */
function ensureSheet(sheetName) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(sheetName);

  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
    // Add headers based on sheet name
    if (sheetName === 'Logs') {
      sheet.appendRow(['Timestamp', 'Type', 'Message']);
    } else if (sheetName === 'Facts_Macro') {
      sheet.appendRow(['Date', 'Country', 'Entity', 'Indicator', 'Value']);
    } else if (sheetName === 'Exchange_Rates') {
      sheet.appendRow(['Date', 'Target_Currency', 'Rate_vs_USD']);
    }
  }
  return sheet;
}
