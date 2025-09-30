/**
 * @NApiVersion 2.1
 * @NScriptType UserEventScript
 */
define(['N/record', 'N/log'], function (record, log) {
    const afterSubmit = (context) => {
      const newRecord = context.newRecord;
      const salesOrderId = newRecord.id;
  
      try {
        const location = newRecord.getValue('location');
        if (!location) {
          log.debug('No location set on main record', 'Skipping line update');
          return;
        }
  
        const so = record.load({
          type: record.Type.SALES_ORDER,
          id: salesOrderId,
          isDynamic: true,
        });
  
        const lineCount = so.getLineCount({ sublistId: 'item' });
  
        for (let i = 0; i < lineCount; i++) {
          const lineLocation = so.getSublistValue({
            sublistId: 'item',
            fieldId: 'location',
            line: i,
          });
  
          if (!lineLocation) {
            so.selectLine({ sublistId: 'item', line: i });
            so.setCurrentSublistValue({
              sublistId: 'item',
              fieldId: 'location',
              value: location,
            });
            so.commitLine({ sublistId: 'item' });
          }
        }
  
        so.save();
        log.audit('Location Set', `Applied location ${location} to lines of Sales Order ${salesOrderId}`);
      } catch (e) {
        log.error('Error in afterSubmit', e);
      }
    };
  
    return {
      afterSubmit,
    };
  });
  