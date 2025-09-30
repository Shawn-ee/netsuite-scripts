/**
 * @NApiVersion 2.1
 * @NScriptType UserEventScript
 */
define(['N/record', 'N/log'], (record, log) => {

    const locationid = 120;
    const CUSTOMER_IDS = ["251","346"];
    const SUBSIDIARY_ID = "4";
  
    function beforeSubmit(context) {
      if (![context.UserEventType.CREATE, context.UserEventType.COPY].includes(context.type)) return;
  
      const newRecord = context.newRecord;
      const customerId = newRecord.getValue('entity');
      const subsidiaryId = newRecord.getValue('subsidiary');
  
      log.debug('Sales Order Info', `Customer ID: ${customerId}, Subsidiary ID: ${subsidiaryId}`);
  
      if (!CUSTOMER_IDS.includes(customerId)) {
        log.debug('Skipped', `Customer ${customerId} not in allowed list`);
        return;
      }
  
      if (subsidiaryId !== SUBSIDIARY_ID) {
        log.debug('Skipped', `Subsidiary ${subsidiaryId} does not match`);
        return;
      }
  
      const lineCount = newRecord.getLineCount({ sublistId: 'item' });
      log.debug('Line Count', `Total lines: ${lineCount}`);
  
      for (let i = 0; i < lineCount; i++) {
        newRecord.setSublistValue({
          sublistId: 'item',
          fieldId: 'location',
          line: i,
          value: locationid
        });
          
        newRecord.setSublistValue({
          sublistId: 'item',
          fieldId: 'inventorylocation',
          line: i,
          value: locationid
        });
      
        log.debug('Location Set', `Line ${i + 1}: location & inventorylocation set to ${locationid}`);
      }
  
      log.debug('Success', 'All item line locations updated successfully.');
    }
  
    return { beforeSubmit };
  });
  