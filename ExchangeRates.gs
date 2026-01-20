/**
 * ExchangeRates.gs
 * Task 2: Fetch Exchange Rates (USD base) for EAEU countries.
 */

function fetchRates() {
  const sourceUrl = 'https://www.cbr-xml-daily.ru/daily_json.js';

  try {
    const response = UrlFetchApp.fetch(sourceUrl);
    const json = JSON.parse(response.getContentText());

    // JSON structure from cbr-xml-daily.ru:
    // {
    //   "Date": "2024-03-01T11:30:00+03:00",
    //   "Valute": {
    //     "USD": { "Value": 90.1234, "Nominal": 1 },
    //     "KZT": { "Value": 20.4567, "Nominal": 100 },
    //     ...
    //   }
    // }
    // Rates are in RUB. e.g. USD Value = 90 RUB.

    // We need USD -> Currency (how many Currency units for 1 USD) OR Currency -> USD?
    // Usually "Rate USD/KZT" means how many KZT for 1 USD.
    // Logic:
    // 1 USD = X RUB
    // 1 KZT = Y RUB / Nominal
    // 1 USD = X RUB = X / (Y/Nominal) KZT.

    const valute = json.Valute;
    if (!valute || !valute.USD) {
      throw new Error('USD data not found in response');
    }

    const rubPerUsd = valute.USD.Value / valute.USD.Nominal;

    // Target currencies
    const targets = ['RUB', 'KZT', 'BYN', 'KGS', 'AMD'];
    const results = [];

    // Date string from JSON (or use current date)
    const dateStr = json.Date.split('T')[0]; // "2024-03-01"

    targets.forEach(currency => {
      let rate = 0;

      if (currency === 'RUB') {
        // USD -> RUB is just rubPerUsd
        rate = rubPerUsd;
      } else {
        if (valute[currency]) {
          const rubPerTarget = valute[currency].Value / valute[currency].Nominal;
          // USD -> Target = (RUB/USD) / (RUB/Target) ??? No.
          // 1 USD = rubPerUsd RUB.
          // 1 Target = rubPerTarget RUB.
          // X Target = 1 USD => X * rubPerTarget = rubPerUsd => X = rubPerUsd / rubPerTarget.
          rate = rubPerUsd / rubPerTarget;
        } else {
          logToSheet(`Currency ${currency} not found in source.`, 'WARN');
          return;
        }
      }

      results.push({
        date: dateStr,
        currency: currency,
        rate: rate
      });
    });

    // Save to Exchange_Rates sheet
    const sheet = ensureSheet('Exchange_Rates');
    const rows = results.map(r => [r.date, r.currency, r.rate]);

    if (rows.length > 0) {
      const lastRow = sheet.getLastRow();
      sheet.getRange(lastRow + 1, 1, rows.length, 3).setValues(rows);
      logToSheet(`Saved ${rows.length} exchange rates.`, 'INFO');
    }

  } catch (e) {
    logToSheet('Error fetching rates: ' + e.toString(), 'ERROR');
  }
}
