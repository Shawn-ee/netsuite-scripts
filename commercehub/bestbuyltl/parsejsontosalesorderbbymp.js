/**
 * @NApiVersion 2.1
 * @NScriptType ScheduledScript
 */

define(['N/file', 'N/log', 'N/record', 'N/search'], (file, log, record, search) => {

    const SOURCE_FOLDER_ID = 36147;
    const ARCHIVE_FOLDER_ID = 36148;
    const CUSTOMER_ID = 786058;

    function execute(context) {
        try {
          const files = getJsonFiles(SOURCE_FOLDER_ID);
          files.forEach(processOneFile);
        } catch (err) {
          log.error('Execution Failed', err);
        }
      }
      
    function processOneFile(fileObj) {
        try {
            const raw = fileObj.getContents();
            if (!raw || !raw.trim()) throw new Error('Empty file');
    
            // Normalize payload → array of orders
            const payload = JSON.parse(raw);
            const orders = Array.isArray(payload?.orders)
            ? payload.orders
            : Array.isArray(payload)
            ? payload
            : payload
            ? [payload]
            : [];
        
            if (!orders.length) {
            log.audit('No orders in payload', { file: fileObj.name });
            }
        
            let created = 0;
        
            for (const order of orders) {
                try {
                    const poNumber = String(order.order_id || '').trim();
                    log.debug('PO Number', poNumber);
                    if (!poNumber) throw new Error('Missing order_id');
        
                    const existingOrder = findExistingSalesOrder(poNumber);
                    if (existingOrder) {
                        log.audit('Sales Order Exists', `PO# ${poNumber} → ID: ${existingOrder}`);
                        continue; // move on to next order in this file
                    }
        
                    const salesOrder = record.create({ type: record.Type.SALES_ORDER, isDynamic: true });
                    salesOrder.setValue({ fieldId: 'entity', value: CUSTOMER_ID });
        
                    // Do NOT remove the shipping subrecord; just clear the addressbook reference
                    salesOrder.setValue({ fieldId: 'shipaddresslist', value: null });
        
                    // shipping address: orders[].customer.shipping_address
                    const ship = order?.customer?.shipping_address || {};
                    const shipAddr = salesOrder.getSubrecord({ fieldId: 'shippingaddress' });
                    shipAddr.setValue({ fieldId: 'country',   value: ship.country || 'US' });
                    shipAddr.setValue({ fieldId: 'state',     value: ship.state || '' });
                    shipAddr.setValue({ fieldId: 'attention', value: [ship.firstname, ship.lastname].filter(Boolean).join(' ') });
                    shipAddr.setValue({ fieldId: 'addr1',     value: ship.street_1 || '' });
                    if (ship.street_2) {
                        shipAddr.setValue({ fieldId: 'addr2',   value: ship.street_2 });
                    }
                    shipAddr.setValue({ fieldId: 'city',      value: ship.city || '' });
                    shipAddr.setValue({ fieldId: 'zip',       value: ship.zip_code || '' });
        
                    // header fields
                    salesOrder.setValue({ fieldId: 'otherrefnum', value: poNumber });
                    salesOrder.setValue({ fieldId: 'shipmethod',  value: 4 });
                    salesOrder.setValue({ fieldId: 'custbody_aio_account', value: 51 });
        
                    // lines: orders[].order_lines[]
                    const lines = Array.isArray(order.order_lines) ? order.order_lines : [];
                    let lineItemAdded = false;
        
                    for (const line of lines) {
                        try {
                        // Resolve item: prefer UPC, then SKU (offer_sku → product_shop_sku → additional_fields['sku'] → product_sku)
                        let itemId = null;
                        if (line.upc) itemId = getItemInternalIdByUPC(line.upc);
                        if (!itemId) {
                        const sku = (function getSkuFromLine(l) {
                            if (l?.offer_sku) return String(l.offer_sku);
                            if (l?.product_shop_sku) return String(l.product_shop_sku);
                            const af = Array.isArray(l?.order_line_additional_fields) ? l.order_line_additional_fields : [];
                            const skuField = af.find(f => f?.code === 'sku' && f.value);
                            if (skuField) return String(skuField.value);
                            if (l?.product_sku) return String(l.product_sku);
                            return null;
                        })(line);
                        if (sku) itemId = getItemInternalIdBySku(sku);
                        }
        
                        if (!itemId) throw new Error(`Item not found (SKU/UPC missing): line ${line.order_line_id || ''}`);
        
                        const qty  = Number(line.quantity || 0);
                        if (!qty) throw new Error(`Invalid quantity for line ${line.order_line_id || ''}`);
        
                        const rate = Number(line.price_unit ?? line.price ?? 0);
        
                        salesOrder.selectNewLine({ sublistId: 'item' });
                        salesOrder.setCurrentSublistValue({ sublistId: 'item', fieldId: 'item',       value: itemId });
                        salesOrder.setCurrentSublistValue({ sublistId: 'item', fieldId: 'quantity',   value: qty });
                        if (isFinite(rate)) {
                            salesOrder.setCurrentSublistValue({ sublistId: 'item', fieldId: 'rate',     value: rate });
                        }
                        salesOrder.setCurrentSublistValue({ sublistId: 'item', fieldId: 'description', value: line.product_title || '' });
                        salesOrder.setCurrentSublistValue({ sublistId: 'item', fieldId: 'location',    value: 266 });
                        salesOrder.commitLine({ sublistId: 'item' });
                        lineItemAdded = true;
                    } catch (lineErr) {
                        log.error('Line Item Error', lineErr);
                    }
                }
        
                if (!lineItemAdded) throw new Error('No valid items – sales order not created.');
        
                const soId = salesOrder.save();
                record.attach({
                    record: { type: 'file', id: fileObj.id },
                    to:     { type: record.Type.SALES_ORDER, id: soId }
                });
                log.audit('Sales Order Created', `PO# ${poNumber} → SO ID: ${soId}`);
                created++;
            } catch (orderErr) {
                log.error(`Error processing order in file ${fileObj.name}`, orderErr);
            }
        }
        
        // After all orders in this file, archive the file
        fileObj.folder = ARCHIVE_FOLDER_ID;
        fileObj.save();
        log.audit('File archived', { name: fileObj.name, created });
    } catch (e) {
        log.error(`Error processing file ${fileObj && fileObj.name}`, e);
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

    function getItemInternalIdBySku(sku) {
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
                ['upccode', 'is', upc],        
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
