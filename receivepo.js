/**
 * @NApiVersion 2.1
 * @NScriptType ScheduledScript
 */
define(['N/record', 'N/search', 'N/runtime', 'N/format'], function(record, search, runtime, format) {
    function execute(context) {
        try {
            var PO_ID = 1823462; // Replace with the actual PO ID
            var BATCH_SIZE = 100; // Process 100 lines per item receipt

            var poRecord = record.load({
                type: record.Type.PURCHASE_ORDER,
                id: PO_ID,
                isDynamic: false
            });

            var totalLines = poRecord.getLineCount({ sublistId: 'item' });
            log.debug('Total PO Lines:', totalLines);

            var numReceipts = Math.ceil(totalLines / BATCH_SIZE);
            log.debug('Total Item Receipts Needed:', numReceipts);

            for (var batch = 0; batch < numReceipts; batch++) {
                if (runtime.getCurrentScript().getRemainingUsage() < 500) {
                    log.debug('Governance Limit Reached', 'Rescheduling script...');
                    return;
                }

                // Transform PO into an Item Receipt
                var receipt = record.transform({
                    fromType: record.Type.PURCHASE_ORDER,
                    fromId: PO_ID,
                    toType: record.Type.ITEM_RECEIPT,
                    isDynamic: true
                });

                var depositDate = '2025-01-10'; // Replace with your actual date
                var formattedDate = format.parse({
                    value: depositDate,
                    type: format.Type.DATE
                });

                receipt.setValue({ fieldId: 'trandate', value: formattedDate });

                var startLine = batch * BATCH_SIZE;
                var endLine = Math.min(startLine + BATCH_SIZE, totalLines);
                log.debug('Processing Lines:', 'From ' + startLine + ' to ' + endLine);

                // Process only BATCH_SIZE lines
                var processedLines = 0;
                var totalReceiptLines = receipt.getLineCount({ sublistId: 'item' });

                for (var i = totalReceiptLines - 1; i >= 0; i--) {
                    receipt.selectLine({ sublistId: 'item', line: i });

                    var qtyRemaining = receipt.getCurrentSublistValue({
                        sublistId: 'item',
                        fieldId: 'quantityremaining'
                    });

                    if (processedLines < BATCH_SIZE) {
                        receipt.setCurrentSublistValue({
                            sublistId: 'item',
                            fieldId: 'quantity',
                            value: qtyRemaining
                        });
                        receipt.commitLine({ sublistId: 'item' });
                        processedLines++;
                    } else {
                        receipt.removeLine({ sublistId: 'item', line: i }); // Remove extra lines
                    }
                }

                var receiptId = receipt.save();
                log.audit('Item Receipt Created:', receiptId);
            }

        } catch (e) {
            log.error('Error Processing PO:', e);
        }
    }

    return { execute: execute };
});
