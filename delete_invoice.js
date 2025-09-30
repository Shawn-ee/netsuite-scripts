/**
 * @NApiVersion 2.x
 * @NScriptType ScheduledScript
 */
define(['N/search', 'N/record', 'N/log'], function(search, record, log) {

    function execute(context) {
        try {
            // Load the saved search that lists the invoices to delete
            var savedSearchId = 'customsearch_invoices_to_delete'; // Replace with your saved search ID
            var invoiceSearch = search.load({ id: savedSearchId });

            // Iterate over the results of the saved search
            invoiceSearch.run().each(function(result) {
                var invoiceId = result.id; // Get the internal ID of the invoice

                try {
                    // Delete the invoice
                    record.delete({
                        type: record.Type.INVOICE,
                        id: invoiceId
                    });
                    log.audit('Invoice Deleted', 'Invoice ID: ' + invoiceId);
                } catch (deleteError) {
                    log.error('Error Deleting Invoice', 'Invoice ID: ' + invoiceId + ', Error: ' + deleteError.message);
                }

                return true; 
            });

        } catch (error) {
            log.error('Script Error', error.message);
        }
    }

    return {
        execute: execute
    };
});
