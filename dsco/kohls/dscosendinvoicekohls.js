/**
 * @NApiVersion 2.1
 * @NScriptType MapReduceScript
 * @Desc DSCO - Send Invoice JSONs to DSCO
 */
define(['N/log', 'N/file', 'N/https', 'N/search', 'N/record'],
    (log, file, https, search, record) => {
      const CONFIG = {
        API_VERSION: 'v3',
        API_PATH: 'invoice',
        SAVED_SEARCH_ID: '1650',
        jsonFolderId: 20907,
        ARCHIVE_FOLDER_ID: 20908,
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
          const invoiceId = searchResult.id;
          const fileName = `inv_${searchResult.values.tranid}.json`;
  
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
            return false;
          });
  
          if (!fileId) {
            log.error('Invoice file not found', `Missing file: ${fileName}`);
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
          
          log.audit('DSCO Invoice Upload - Response', response);
          
          if (response.code === 200 || response.code === 201) {
            record.submitFields({
              type: record.Type.ITEM_FULFILLMENT,
              id: invoiceId,
              values: {
                custbody_aio_sync_to_invoice: true 
              },
              options: {
                enableSourcing: false,
                ignoreMandatoryFields: true
              }
            });
  
            fileObj.folder = CONFIG.ARCHIVE_FOLDER_ID;
            fileObj.save();
  
            log.audit('Invoice Sent and Archived', `File ${fileName} → invoice ${invoiceId}`);
          } else {
            log.error('Invoice Upload Failed', { invoiceId, fileName, response: response.body });
          }
  
        } catch (error) {
          log.error('map-error', error);
        }
      };
  
      return { getInputData, map };
    });
  