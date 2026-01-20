/**
 * RussiaModule.gs
 * Task 3: Fetch CBR Data (Key Rate) via XML.
 */

function fetchCBR_Data() {
  // Using KeyRateXML for precision as it is a specific dataset for Key Rate.
  // We need to request a date range. Let's ask for the last 7 days to ensure we get the latest value.

  const endpoint = 'http://www.cbr.ru/DailyInfoWebServ/DailyInfo.asmx';
  const soapAction = 'http://web.cbr.ru/KeyRateXML';

  // Dates
  const today = new Date();
  const weekAgo = new Date();
  weekAgo.setDate(today.getDate() - 10); // Look back 10 days to be safe

  const formatDate = (d) => {
    return Utilities.formatDate(d, "GMT+3", "yyyy-MM-dd'T'HH:mm:ss");
  };

  const fromDate = formatDate(weekAgo);
  const toDate = formatDate(today);

  // Construct SOAP Payload (1.1)
  // Note: Parameter names are case-sensitive: fromDate (camelCase), ToDate (PascalCase) in some versions of WSDL,
  // but let's stick to the generated WSDL example: fromDate, ToDate.
  const payload = `<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:xsd="http://www.w3.org/2001/XMLSchema" xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
  <soap:Body>
    <KeyRateXML xmlns="http://web.cbr.ru/">
      <fromDate>${fromDate}</fromDate>
      <ToDate>${toDate}</ToDate>
    </KeyRateXML>
  </soap:Body>
</soap:Envelope>`;

  const options = {
    method: 'post',
    contentType: 'text/xml; charset=utf-8',
    payload: payload,
    headers: {
      'SOAPAction': soapAction
    },
    muteHttpExceptions: true
  };

  try {
    const response = UrlFetchApp.fetch(endpoint, options);
    const responseCode = response.getResponseCode();
    const responseText = response.getContentText();

    if (responseCode !== 200) {
      throw new Error(`SOAP Request failed: ${responseCode} - ${responseText}`);
    }

    // Parse XML
    const document = XmlService.parse(responseText);
    const root = document.getRootElement();

    // Namespaces
    const soapNs = XmlService.getNamespace('soap', 'http://schemas.xmlsoap.org/soap/envelope/');
    const cbrNs = XmlService.getNamespace('http://web.cbr.ru/');
    const diffgrNs = XmlService.getNamespace('diffgr', 'urn:schemas-microsoft-com:xml-diffgram-v1');

    // Navigate: Envelope -> Body -> KeyRateXMLResponse -> KeyRateXMLResult
    const body = root.getChild('Body', soapNs);
    if (!body) throw new Error('No SOAP Body found');

    const responseEl = body.getChild('KeyRateXMLResponse', cbrNs);
    if (!responseEl) throw new Error('No KeyRateXMLResponse found');

    const resultEl = responseEl.getChild('KeyRateXMLResult', cbrNs);
    if (!resultEl) throw new Error('No KeyRateXMLResult found');

    // The structure inside KeyRateXMLResult is usually a DiffGram.
    // <KeyRateXMLResult>
    //   <diffgr:diffgram ...>
    //     <KeyRate ...>   <-- Dataset Name? Often just a container or 'KeyRate' directly if schema matches.
    //       <KR ...>      <-- Table Name
    //         <DT>...</DT>
    //         <Rate>...</Rate>
    //       </KR>
    //     </KeyRate>
    //   </diffgr:diffgram>
    // </KeyRateXMLResult>

    // We will search for 'KR' elements recursively or drill down carefully.

    const diffgram = resultEl.getChild('diffgram', diffgrNs);

    let keyRateRows = [];

    if (diffgram) {
       // Inside diffgram, there is a dataset element. We don't know its name exactly (often 'KeyRate'),
       // but its children should be the table rows (KR).
       // Let's iterate over children of diffgram.
       const dataset = diffgram.getChildren()[0]; // First child usually the dataset container
       if (dataset) {
         // The children of the dataset container are the rows.
         // They might be named 'KR' or something else.
         keyRateRows = dataset.getChildren();
       }
    } else {
       // Maybe no diffgram? Just check direct children of result (unlikely for ASMX but possible)
       keyRateRows = resultEl.getChildren();
    }

    let parsedRates = [];

    // Iterate found rows and look for DT and Rate
    keyRateRows.forEach(row => {
      // We look for 'DT' and 'Rate' children. They likely have no namespace or inherit default.
      const dtEl = row.getChild('DT');
      const rateEl = row.getChild('Rate');

      if (dtEl && rateEl) {
         parsedRates.push({
           date: dtEl.getText().split('T')[0],
           rate: parseFloat(rateEl.getText().replace(',', '.'))
         });
      }
    });

    if (parsedRates.length === 0) {
      logToSheet('No Key Rate data found in parsed XML.', 'WARN');
      return;
    }

    // Sort by date to get the latest
    parsedRates.sort((a, b) => new Date(a.date) - new Date(b.date));
    const latest = parsedRates[parsedRates.length - 1];

    logToSheet(`Parsed Key Rate: ${latest.rate}% on ${latest.date}`, 'INFO');

    // Save to Facts_Macro
    const dataToSave = [{
      Date: latest.date,
      Country: 'RUS',
      Entity: 'Sector',
      Indicator: 'KEY_RATE',
      Value: latest.rate
    }];

    saveData(dataToSave);

  } catch (e) {
    logToSheet('Error fetching CBR data: ' + e.toString(), 'ERROR');
  }
}
