/**
 * @NApiVersion 2.1
 * @NScriptType MapReduceScript
 */

define(['N/log', 'N/record', 'N/file', 'N/search'], (log, record, file, search) => {
    const CONFIG = {
        SAVED_SEARCH_ID: '1638', 
        FOLDER_ID: 20907
    };

    const getInputData = () => {
        return search.load({ id: CONFIG.SAVED_SEARCH_ID });
    };

    const map = (context) => {
        try {
            const result = JSON.parse(context.value);
            const rec = record.load({ type: result.recordType, id: result.id });

            // Get Sales Order information
            const salesOrderId = rec.getValue({ fieldId: 'createdfrom' });
            log.debug('salesOrderId', salesOrderId);
            let poNumber = '';
            let totalAmount = 0;

            const soRec = record.load({ type: record.Type.SALES_ORDER, id: salesOrderId });
            poNumber = soRec.getValue({ fieldId: 'otherrefnum' });
            totalAmount = soRec.getValue({ fieldId: 'total' });
            const soLineData = {};
            const soLineCount = soRec.getLineCount({ sublistId: 'item' });
            for (let i = 0; i < soLineCount; i++) {
                const itemId = soRec.getSublistValue({ sublistId: 'item', fieldId: 'item', line: i });
                const rate = soRec.getSublistValue({ sublistId: 'item', fieldId: 'rate', line: i });
                log.debug('Rate Info', `Line ${i} - Item ID: ${itemId}, Rate: ${rate}`);
                soLineData[itemId] = rate;
            }
    
    

            // Process line items
            const itemCount = rec.getLineCount({ sublistId: 'item' });
            const lineItems = [];

            for (let i = 0; i < itemCount; i++) {
                const quantity = rec.getSublistValue({ sublistId: 'item', fieldId: 'quantity', line: i });
                const itemId = rec.getSublistValue({ sublistId: 'item', fieldId: 'item', line: i });
                const rate = soLineData[itemId] || 0;
                
                lineItems.push({
                    sku: rec.getSublistValue({ sublistId: 'item', fieldId: 'item_display', line: i }) || 
                         rec.getSublistValue({ sublistId: 'item', fieldId: 'displayname', line: i }),
                    quantity: quantity,
                    lineNumber: i + 1,
                    unitPrice: rate,
                    title: rec.getSublistText({ sublistId: 'item', fieldId: 'item', line: i }) ||
                           rec.getSublistText({ sublistId: 'item', fieldId: 'description', line: i })
                });
            }

            // Create invoice JSON structure
            const invoiceJson = {
                invoiceId: rec.getValue({ fieldId: 'tranid' }),
                poNumber: poNumber || '',
                totalAmount: totalAmount,
                lineItems: lineItems
            };

            const jsonContent = JSON.stringify(invoiceJson, null, 2);

            // Save JSON file to NetSuite
            if (jsonContent) {
                const fileObj = file.create({
                    name: `inv_${rec.getValue({ fieldId: 'tranid' })}.json`,
                    fileType: file.Type.PLAINTEXT,
                    contents: jsonContent,
                    folder: CONFIG.FOLDER_ID
                });

                const fileId = fileObj.save();
                log.audit(`Invoice ${rec.getValue({ fieldId: 'tranid' })}`, `JSON file created successfully`);

                // Attach file to invoice record
                record.attach({
                    record: { type: 'file', id: fileId },
                    to: { type: rec.type, id: rec.id }
                });

                // Mark invoice as processed
                record.submitFields({
                    type: rec.type,
                    id: rec.id,
                    values: { custbody21: true },
                    options: { enableSourcing: false, ignoreMandatoryFields: true }
                });

                log.audit(`Invoice ${rec.getValue({ fieldId: 'tranid' })}`, `JSON saved and attached with ID ${fileId}`);
            }
        } catch (e) {
            log.error('Map Error', { message: e.message, stack: e.stack });
        }
    };

    return { getInputData, map };
});