/**
 * @NApiVersion 2.1
 * @NScriptType ScheduledScript
 * @NModuleScope SameAccount
 *
 * Fetch Mirakl orders with state=SHIPPING and save each page JSON into File Cabinet.
 */

define(['N/https', 'N/file', 'N/log', 'N/runtime'], (https, file, log, runtime) => {

   
    const BASE_URL   = 'https://bestbuyus-prod.mirakl.net';
    const API_PATH   = '/api/orders';
    const API_KEY    = '983515fa-afa8-4be4-91a3-cc6d75276dc0'; 
    const FOLDER_ID  = 36147; 
    const STATE      = 'SHIPPING';
    const MAX_PER    = 100;
  
    const NOW_STAMP = () => {
      const d = new Date();
      const pad = n => String(n).padStart(2, '0');
      return (
        d.getUTCFullYear() +
        pad(d.getUTCMonth() + 1) +
        pad(d.getUTCDate()) + '_' +
        pad(d.getUTCHours()) +
        pad(d.getUTCMinutes()) +
        pad(d.getUTCSeconds())
      );
    };
  
    const buildUrl = (offset) => {
      return `${BASE_URL}${API_PATH}?order_state_codes=${STATE}&max=${MAX_PER}&offset=${offset}`;
    };
  
    const saveJson = (contents, prefix, page, offset) => {
      const name = `${prefix}_${NOW_STAMP()}_p${page}_off${offset}.json`;
      const f = file.create({
        name,
        fileType: file.Type.JSON,
        contents,
        folder: FOLDER_ID
      });
      const id = f.save();
      log.audit('Saved JSON', { name, id, folder: FOLDER_ID });
    };
  
    function execute() {
      let offset = 0;
      let page = 0;
      const headers = {
        'Authorization': API_KEY,
        'Accept': 'application/json'
      };
  
      while (runtime.getCurrentScript().getRemainingUsage() > 200) {
        const url = buildUrl(offset);
        log.audit('Mirakl GET', { url });
  
        const res = https.get({ url, headers });
  
        if (String(res.code) !== '200') {
          saveJson(res.body || '{}', 'mirakl_orders_error', page, offset);
          throw new Error(`HTTP ${res.code} from Mirakl: ${res.body && res.body.substring(0, 500)}`);
        }
  
        saveJson(res.body, 'mirakl_orders', page, offset);
  
        let ordersCount = 0;
        try {
          const obj = JSON.parse(res.body);
          if (obj && Array.isArray(obj.orders)) ordersCount = obj.orders.length;
        } catch (e) {
          log.error('JSON parse error', e);
          break;
        }
  
        if (ordersCount < MAX_PER) {
          log.audit('No more pages', { ordersCount, lastOffset: offset });
          break;
        }
  
        offset += MAX_PER;
        page += 1;
      }
  
      log.audit('Done', { lastOffset: offset });
    }
  
    return { execute };
  });
  