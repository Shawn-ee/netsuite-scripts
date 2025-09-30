/**
 * @NApiVersion 2.1
 * @NScriptType MapReduceScript
 * @Desc SPS - Send ASN (Advanced Shipping Notice) XMLs to SPS
 */
define(['N/log', 'N/file', 'N/https', 'N/search', 'N/record', 'SuiteScripts/shawn/SPS/auth/gettoken'],
    (log, file, https, search, record, getTokenLib) => {
      const CONFIG = {
        API_VERSION: 'v5',
        SPS_PATH: 'data/testin/Dunhams/Shipment/',
        SAVED_SEARCH_ID: '1512',
        XML_FOLDER_ID: 3419,
        ARCHIVE_FOLDER_ID: 5553
      };
  
      const getInputData = () => {
        try {
          return search.load({ id: CONFIG.SAVED_SEARCH_ID });
        } catch (error) {
          log.error('getInputData-error', error);
          return [];
        }
      };
  
      const map = (context) => {
        try {
          const searchResult = JSON.parse(context.value);
          const fulfillmentId = searchResult.id;
          const fileName = `SH${searchResult.values.tranid}.xml`;
  
          const fileSearch = search.create({
            type: 'file',
            filters: [
              ['name', 'is', fileName],
              'AND',
              ['folder', 'anyof', CONFIG.XML_FOLDER_ID]
            ],
            columns: ['internalid']
          });
  
          let fileId;
          fileSearch.run().each((fileResult) => {
            fileId = fileResult.getValue({ name: 'internalid' });
            return false; // only expect one match
          });
  
          if (!fileId) {
            log.error('ASN file not found', `Missing file: ${fileName}`);
            return;
          }
  
          const ACCESS_TOKEN = getTokenLib.getToken();
          const fileObj = file.load({ id: fileId });
  
          const response = https.post({
            url: `https://api.spscommerce.com/transactions/v5/${CONFIG.SPS_PATH}${fileName}`,
            headers: {
              'Authorization': `Bearer ${ACCESS_TOKEN}`,
              'Content-Type': 'application/octet-stream'
            },
            body: fileObj.getContents()
          });

          log.debug('SPS Response', response);

          if (response.code === 200 || response.code === 201) {
            record.submitFields({
              type: record.Type.ITEM_FULFILLMENT,
              id: fulfillmentId,
              values: {
                custbody19: 'ASN Sent Successfully'
              },
              options: {
                enableSourcing: false,
                ignoreMandatoryFields: true
              }
            });
  
            fileObj.folder = CONFIG.ARCHIVE_FOLDER_ID;
            fileObj.save();
  
            log.audit('ASN Sent and Archived', `File ${fileName} → fulfillment ${fulfillmentId}`);
          } else {
            log.error('ASN Upload Failed', { fulfillmentId, fileName, response: response.body });
          }
  
        } catch (error) {
          log.error('map-error', error);
        }
      };
  
      return { getInputData, map };
    });
  