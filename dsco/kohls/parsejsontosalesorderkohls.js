/**
 * @NApiVersion 2.1
 * @NScriptType ScheduledScript
 */

define(['N/file', 'N/log', 'N/record', 'N/search'], (file, log, record, search) => {

    const SOURCE_FOLDER_ID = 14134;
    const ARCHIVE_FOLDER_ID = 14253;
    const CUSTOMER_ID = 574054;

    function execute(context) {
        try {
            const files = getJsonFiles(SOURCE_FOLDER_ID);
            files.forEach(fileObj => {
                try {
                    const order = JSON.parse(fileObj.getContents());

                    const poNumber = order.poNumber;
                    const existingOrder = findExistingSalesOrder(poNumber);
                    if (existingOrder) {
                        log.audit('Sales Order Exists', `PO# ${poNumber} → ID: ${existingOrder}`);
                        return;
                    }

                    const salesOrder = record.create({ type: record.Type.SALES_ORDER, isDynamic: true });
                    salesOrder.setValue({ fieldId: 'entity', value: CUSTOMER_ID });
                    salesOrder.removeSubrecord({ fieldId: 'shippingaddress' });   
                    salesOrder.setValue({ fieldId: 'shipaddresslist', value: null });

                    const shipping = order.shipping
                    const shipAddr = salesOrder.getSubrecord({ fieldId: 'shippingaddress' });
                    
                    shipAddr.setValue({ fieldId: 'country', value: shipping.country });
                    shipAddr.setValue({ fieldId: 'state', value: shipping.state });
                    shipAddr.setValue({ fieldId: 'attention', value: shipping.name });
                    shipAddr.setValue({ fieldId: 'addr1', value: shipping.address1 });
                    shipAddr.setValue({ fieldId: 'addr2', value: shipping.address2 });
                    shipAddr.setValue({ fieldId: 'city', value: shipping.city });
                    shipAddr.setValue({ fieldId: 'zip', value: shipping.postal });
                    

                    salesOrder.setValue({ fieldId: 'otherrefnum', value: poNumber }); 
                    salesOrder.setValue({ fieldId: 'shipmethod', value: 4 });
                    salesOrder.setValue({ fieldId: 'custbody_aio_account', value: 38 });   

                    let lineItemAdded = false;
                    order.lineItems.forEach(line => {
                        try {
                            const itemId = line.upc ? getItemInternalIdByUPC(line.upc) : null ||getItemInternalIdBySku(line.sku);             

                            if (!itemId) throw new Error(`Item not found for SKU ${line.sku}`);

                            salesOrder.selectNewLine({ sublistId: 'item' });
                            salesOrder.setCurrentSublistValue({ sublistId: 'item', fieldId: 'item', value: itemId });
                            salesOrder.setCurrentSublistValue({ sublistId: 'item', fieldId: 'quantity', value: line.quantity });
                            salesOrder.setCurrentSublistValue({ sublistId: 'item', fieldId: 'rate', value: line.expectedCost });
                            salesOrder.setCurrentSublistValue({ sublistId: 'item', fieldId: 'description', value: line.title });
                            salesOrder.setCurrentSublistValue({ sublistId: 'item', fieldId: 'location', value: 266 });
                            salesOrder.commitLine({ sublistId: 'item' });
                            lineItemAdded = true;
                        } catch (e) {
                            log.error('Line Item Error', e);
                        }
                    });

                    if (!lineItemAdded) throw new Error('No valid items – sales order not created.');

                    const soId = salesOrder.save();
                    record.attach({
                        record: { type: 'file', id: fileObj.id },
                        to: { type: record.Type.SALES_ORDER, id: soId }
                    });
                    log.audit('Sales Order Created', `PO# ${poNumber} → SO ID: ${soId}`);
                    //archive
                    fileObj.folder = ARCHIVE_FOLDER_ID;
                    fileObj.save();
                } catch (e) {
                    log.error(`Error processing file ${fileObj.name}`, e);
                }
            });
        } catch (err) {
            log.error('Execution Failed', err);
        }
    }

    function getJsonFiles(folderId) {
        const files = [];
        const fileSearch = search.create({
            type: 'file',
            filters: [['folder', 'anyof', folderId], 'and', ['filetype', 'is', 'JSON']],
            columns: ['internalid']
        });

        const results = fileSearch.run().getRange({ start: 0, end: 100 });
        results.forEach(res => {
            files.push(file.load({ id: res.getValue({ name: 'internalid' }) }));
        });
        return files;
    }

    function getItemInternalId(sku) {
        const itemSearch = search.create({
            type: search.Type.ITEM,
            filters: [['itemid', 'is', sku], 'and', ['isinactive', 'is', 'F']],
            columns: ['internalid']
        });
        const results = itemSearch.run().getRange({ start: 0, end: 1 });
        return results.length ? results[0].getValue({ name: 'internalid' }) : null;
    }

    function findExistingSalesOrder(poNumber) {
        const soSearch = search.create({
            type: search.Type.SALES_ORDER,
            filters: [['otherrefnum', 'equalto', poNumber], 'and', ['entity', 'is', CUSTOMER_ID]],
            columns: ['internalid']
        });
        const result = soSearch.run().getRange({ start: 0, end: 1 });
        log.debug('po number',poNumber);
        log.debug('Existing SO Check', result);
        return result.length ? result[0].getValue({ name: 'internalid' }) : null;
    }

    function getItemInternalIdByUPC(upc) {
        if (!upc) return null;
        const itemSearch = search.create({
            type: search.Type.ITEM,
            filters: [
                ['upccode', 'is', upc],        // GS1 UPC field
                'and',
                ['isinactive', 'is', 'F']
            ],
            columns: ['internalid']
        });
        const res = itemSearch.run().getRange({ start: 0, end: 1 });
        return res.length ? res[0].getValue({ name: 'internalid' }) : null;
    }
    

    return { execute };
});
