/**
 * @NApiVersion 2.1
 * @NScriptType ScheduledScript
 */

define(['N/record', 'N/search', 'N/log'], (record, search, log) => {

    const LOCATION_ID = 266;
    const TARGET_ITEM_IDS = new Set(['11941', '11939']); 
    const preferredbin = 5912
  
    function execute(context) {
        try {
          const putawayRecord = record.create({
            type: record.Type.BIN_WORKSHEET,
            isDynamic: true
          });
      
          putawayRecord.setValue({
            fieldId: 'location',
            value: LOCATION_ID
          });
      
          for (const itemId of TARGET_ITEM_IDS) {
            const quantity = getAvailableQuantity(itemId, LOCATION_ID);
            if (quantity === 0) {
              log.debug('NO_QUANTITY', `No quantity available for item ${itemId}`);
              continue;
            }
      
            const vinList = getAvailableSerials(itemId, LOCATION_ID, quantity);
            if (vinList.length < quantity) {
              log.warning('INSUFFICIENT_VINS', `Item ${itemId} needs ${quantity}, but only ${vinList.length} available`);
              continue;
            }
      
            putawayRecord.selectNewLine({ sublistId: 'item' });
            putawayRecord.setCurrentSublistValue({ sublistId: 'item', fieldId: 'item', value: itemId });
            putawayRecord.setCurrentSublistValue({ sublistId: 'item', fieldId: 'quantity', value: quantity });
      
            const inventoryDetail = putawayRecord.getCurrentSublistSubrecord({
              sublistId: 'item',
              fieldId: 'inventorydetail'
            });
      
            for (let j = 0; j < quantity; j++) {
              inventoryDetail.selectNewLine({ sublistId: 'inventoryassignment' });
              inventoryDetail.setCurrentSublistValue({
                sublistId: 'inventoryassignment',
                fieldId: 'binnumber',
                value: preferredbin
              });
              inventoryDetail.setCurrentSublistValue({
                sublistId: 'inventoryassignment',
                fieldId: 'inventorynumber',
                value: vinList[j]
              });
              inventoryDetail.setCurrentSublistValue({
                sublistId: 'inventoryassignment',
                fieldId: 'quantity',
                value: 1
              });
              inventoryDetail.commitLine({ sublistId: 'inventoryassignment' });
            }
      
            putawayRecord.commitLine({ sublistId: 'item' });
          }
      
          const newId = putawayRecord.save();
          log.audit('SUCCESS', `Created new Bin Putaway Worksheet with ID ${newId}`);
      
        } catch (e) {
          log.error('SCRIPT_ERROR', e.toString());
        }
      }
      
    
    function getAvailableSerials(itemId, locationId, requiredQty) {
      const serials = [];
      const serialSearch = search.create({
        type: 'inventorynumber',
        filters: [
          ['item', 'is', itemId],
          'AND',
          ['location', 'anyof', locationId],
          'AND',
          ['quantityavailable', 'greaterthan', 0]
        ],
        columns: ['inventorynumber']
      });
  
      const results = serialSearch.run().getRange({ start: 0, end: requiredQty });
      for (let i = 0; i < results.length; i++) {
        serials.push(results[i].getValue({ name: 'inventorynumber' }));
      }
  
      return serials;
    }
  
    function getAvailableQuantity(itemId, locationId) {
      const invSearch = search.create({
        type: 'inventorybalance',
        filters: [
          ['item', 'is', itemId],
          'AND',
          ['location', 'anyof', locationId]
        ],
        columns: ['available']
      });
  
      const result = invSearch.run().getRange({ start: 0, end: 1 });
      if (result.length > 0) {
        return parseInt(result[0].getValue({ name: 'available' })) || 0;
      }
      return 0;
    }
  
    return { execute };
  });
  