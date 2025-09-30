/**
 * @NApiVersion 2.1
 * @NScriptType ClientScript
 */
define([], () => {
    function fieldChanged(context) {
      if (context.fieldId === 'custrecord1758') {
        var rec = context.currentRecord;
  
        var dealerId = rec.getValue({ fieldId: 'custrecord1758' });
  
        rec.setValue({
          fieldId: 'custrecord_dealer_internal_id', // this is your display/target field
          value: dealerId ? dealerId.toString() : ''
        });
      }
    }
  
    return { fieldChanged };
  });
  