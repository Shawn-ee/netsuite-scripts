/**
 * @NApiVersion 2.1
 * @NScriptType MapReduceScript
 * @Desc DSCO - Send Shipment JSONs to DSCO
 */
define(['N/log', 'N/file', 'N/https', 'N/search', 'N/record'],
    (log, file, https, search, record, getTokenLib) => {
      const CONFIG = {
        API_VERSION: 'v3',
        API_PATH: 'order/singleShipment',
        SAVED_SEARCH_ID: '1612',
        jsonFolderId: 20905,
        ARCHIVE_FOLDER_ID: 20906,
        AUTH_TOKEN: '2f96c998-349e-498d-822e-2301a7bfa724'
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
          const fileName = `${searchResult.values.tranid}.json`;
  
          const fileSearch = search.create({
            type: 'file',
            filters: [
              ['name', 'is', fileName],
              'AND',
              ['folder', 'anyof', CONFIG.jsonFolderId]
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
  
          const fileObj = file.load({ id: fileId });
  
          const response = https.post({
            url: `https://api.dsco.io/api/v3/${CONFIG.API_PATH}`,
            headers: {
              Authorization: 'Bearer ' + CONFIG.AUTH_TOKEN,
              'Content-Type': 'application/octet-stream'
            },
            body: fileObj.getContents()
          });

          log.debug('DSCO Response', response);

          if (response.code === 200 || response.code === 201) {
            record.submitFields({
              type: record.Type.ITEM_FULFILLMENT,
              id: fulfillmentId,
              values: {
                custbody19: 'ASN Sent Successfully',
                custbody_aio_sync_to_platform: true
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
  