/**
 * @NApiVersion 2.x
 * @NScriptType ScheduledScript
 */
define(['N/record', 'N/search', 'N/log'], function(record, search, log) {

    function execute(context) {
        var mySearch = search.create({
            type: 'itemreceipt', // Change to your record type (e.g., 'invoice', 'customrecord_mycustom')
            internalid: '1823463'
        });

        log.debug('mySearch', mySearch);

        mySearch.run().each(function(result) {
            var recId = result.id;
            try {
                var rec = record.load({
                    type: 'itemreceipt', 
                    id: recId,
                    isDynamic: true
                });

                var newDate = new Date('2025-01-10'); // Set your desired date
                
                rec.setValue({
                    fieldId: 'trandate',
                    value: newDate
                });

                rec.save();
                log.debug('Updated Record', 'Sales Order ID: ' + recId + ', New Date: ' + newDate);
            } catch (e) {
                log.error('Error Updating Record', e);
            }

            return true; 
        });
    }

    return {
        execute: execute
    };
});
