/**
 * @NApiVersion 2.1
 * @NScriptType ScheduledScript
 */

define(['N/record', 'N/log'], (record, log) => {

  const LOCATION_ID = 263;
  const SALES_ORDER_IDS = [
    2469996, 2470060, 2470061, 2470057, 2469723, 2469709, 2468874, 2468873, 2469270, 2469274,
    2469266, 2469267, 2465348, 2465351, 2468152, 2465354, 2468173, 2468083, 2465330, 2465331,
    2465325, 2463764, 2463759, 2463749, 2461333, 2461334, 2461335, 2461330, 2461329, 2460744,
    2460842, 2460645, 2460646, 2460641, 2460538, 2460437, 2459937, 2459735, 2459730, 2456050,
    2455375, 2455081, 2455085, 2455079, 2455191, 2454660, 2454572, 2453586, 2453584, 2453585,
    2453147, 2433230, 2427649, 2413466, 2402656, 2387808, 2385139, 2359101
  ];
   

  function execute(context) {
      SALES_ORDER_IDS.forEach(id => {
          try {
              let so = record.load({
                  type: record.Type.SALES_ORDER,
                  id: id,
                  isDynamic: false
              });

              const lineCount = so.getLineCount({ sublistId: 'item' });

              for (let i = 0; i < lineCount; i++) {
                  so.setSublistValue({
                      sublistId: 'item',
                      fieldId: 'inventorylocation',
                      line: i,
                      value: LOCATION_ID
                  });

                  log.debug(`SO ${id}`, `Line ${i + 1}: location and inventorylocation set to ${LOCATION_ID}`);
              }

              so.save({ ignoreMandatoryFields: true });
              log.audit('Updated Sales Order', `Sales Order ID ${id} updated successfully.`);
          } catch (e) {
              log.error('Error updating Sales Order', { id, message: e.message });
          }
      });
  }

  return { execute };
});
