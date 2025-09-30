/**
 * @NApiVersion 2.1
 * @NScriptType ScheduledScript
 */
define(['N/record', 'N/log'], function(record, log) {
    function execute(context) {
        const salesOrderIds = [
            1867073, 1867074, 1867080, 1867076, 1867071, 1867070, 1866628, 1866627, 1866630, 1866637,
            1867072, 1860879, 1867077, 1866638, 1866629, 1866624, 1867078, 1867079, 1866643, 1867068,
            1866626, 1866623, 1866639, 1866641, 1866644, 1867069, 1928564, 1928558, 1928549, 1928553,
            1928555, 1928559, 1928550, 1928567, 1928565, 1928560, 1928557, 1928561, 1928562, 1928548,
            1928571, 1928563, 1928572, 1928569, 1928554, 1928570, 1928568, 1928566, 1928556, 1928573,
            1928551
        ];
          
      salesOrderIds.forEach((id) => {
        try {
          let so = record.load({ type: record.Type.SALES_ORDER, id: id, isDynamic: true });
          const lineCount = so.getLineCount({ sublistId: 'item' });
  
          for (let i = 0; i < lineCount; i++) {
            so.selectLine({ sublistId: 'item', line: i });
            so.setCurrentSublistValue({ sublistId: 'item', fieldId: 'isclosed', value: true });
            so.commitLine({ sublistId: 'item' });
          }
  
          so.save();
          log.debug('Closed SO', `Sales Order ${id} closed successfully`);
        } catch (e) {
          log.error('Error Closing SO', `ID: ${id} | Error: ${e.message}`);
        }
      });
    }
  
    return { execute };
  });
  