/**
 * @NApiVersion 2.1
 * @NScriptType ScheduledScript
 */


define(['N/file', 'N/log', 'N/xml', 'N/record', 'N/search'], (file, log, xml, record, search) => {

    const SOURCE_FOLDER_ID = 11199;  
    const ARCHIVE_FOLDER_ID = 11196; 
    const CUSTOMER_ID = 244;        

    function execute(context) {
        try {
            const files = getXmlFiles(SOURCE_FOLDER_ID);
            files.forEach(fileObj => {
                try {
                    const xmlContent = fileObj.getContents();
                    const xmlDoc = xml.Parser.fromString({ text: xmlContent });

                    const poNumber = getText(xmlDoc, '//PurchaseOrderNumber');


                    const salesOrderSearch = search.create({
                        type: search.Type.SALES_ORDER,
                        filters: [
                            ['entity', 'is', CUSTOMER_ID],
                        ],
                        columns: ['internalid', 'otherrefnum']
                    });
                    
                    const results = salesOrderSearch.run().getRange({ start: 0, end: 100 });
                    
                    let found = false;
                    
                    results.forEach(result => {
                        const foundPoNumber = result.getValue({ name: 'otherrefnum' });
                    
                        if (foundPoNumber === poNumber) {
                            log.audit('Sales Order Already Exists', `PO# ${poNumber} → Internal ID: ${result.getValue({ name: 'internalid' })}`);
                            found = true;
                        }
                    });
                    
                    if (found) {
                        return; // Match found, no need to continue
                    } 
                    const salesOrder = record.create({ type: record.Type.SALES_ORDER, isDynamic: true });
                    salesOrder.setValue({ fieldId: 'entity', value: CUSTOMER_ID });
                    salesOrder.removeSubrecord({ fieldId: 'shippingaddress' });   
                    salesOrder.setValue({ fieldId: 'shipaddresslist', value: null });
                    
                    const purchaseorderDate = parseToDateObject(getText(xmlDoc, '//PurchaseOrderDate'));
                    const cancelafterdate = parseToDateObject(getText(xmlDoc, "//Dates[DateTimeQualifier='001']/Date"));
                    const deliveryrequesteddate = parseToDateObject(getText(xmlDoc, "//Dates[DateTimeQualifier='002']/Date"));
                    const requestshipdate = parseToDateObject(getText(xmlDoc, "//Dates[DateTimeQualifier='010']/Date"));

                    const stAddressNode = xml.XPath.select({ node: xmlDoc, xpath: "//Address[AddressTypeCode='ST']" });
                    const stNode = stAddressNode[0]


                    // 2. Clear existing shipaddresslist selection (important)
                    const shipSub = salesOrder.getSubrecord({ fieldId: 'shippingaddress' });
                    
                    // 5) populate fields
                    shipSub.setValue({ fieldId: 'country',    value: getText(stNode, 'Country') });
                    shipSub.setValue({ fieldId: 'state',      value: getText(stNode, 'State') });
                    shipSub.setValue({ fieldId: 'attention', value: getText(stNode, 'AddressName') });
                    shipSub.setValue({ fieldId: 'addr1',      value: getText(stNode, 'Address1') });
                    shipSub.setValue({ fieldId: 'addr2',      value: getText(stNode, 'Address2') });
                    shipSub.setValue({ fieldId: 'city',       value: getText(stNode, 'City') });
                    shipSub.setValue({ fieldId: 'zip',        value: getText(stNode, 'PostalCode') });

                    //line item

                    const orderLines = xml.XPath.select({ node: xmlDoc, xpath: '//LineItem' });
                    let lineItemAdded = false;
                    salesOrder.setValue({ fieldId: 'otherrefnum', value: poNumber });
                    salesOrder.setValue({ fieldId: 'shipmethod', value: 2 });

                    orderLines.forEach(line => {
                        try {
                            const quantity = parseInt(getText(line, 'OrderLine/OrderQty'));
                            const rate = getText(line, 'OrderLine/PurchasePrice');
                            const itemSKU = getText(line, 'OrderLine/VendorPartNumber');
                            const itemId = getItemInternalId(itemSKU);
                            
                            if (purchaseorderDate) salesOrder.setValue({ fieldId: 'trandate', value: purchaseorderDate });
                            if (cancelafterdate) salesOrder.setValue({ fieldId: 'custbodycancelafterdate', value: cancelafterdate });
                            if (deliveryrequesteddate) salesOrder.setValue({ fieldId: 'custbodydeliveryrequesteddate', value: deliveryrequesteddate });
                            if (requestshipdate) salesOrder.setValue({ fieldId: 'custbodyrequestshipdate', value: requestshipdate });

                            if (!itemId) throw new Error(`Item not found for SKU ${itemSKU}`);

                            salesOrder.selectNewLine({ sublistId: 'item' });
                            salesOrder.setCurrentSublistValue({
                                sublistId: 'item',
                                fieldId: 'item',
                                value: itemId
                            });
                            salesOrder.setCurrentSublistValue({ sublistId: 'item', fieldId: 'quantity', value: quantity });
                            salesOrder.setCurrentSublistValue({ sublistId: 'item', fieldId: 'rate', value: rate });
                            salesOrder.setCurrentSublistValue({ sublistId: 'item', fieldId: 'taxable', value: false });
                            salesOrder.commitLine({ sublistId: 'item' });
                            lineItemAdded = true;
                        } catch (e) {
                            log.error('Error processing line item', e);
                        }
                    });

                    if (!lineItemAdded) throw new Error('No valid line item added — skipping sales order.');

                    //discount allowchargecode

                    const chargeLines = xml.XPath.select({ node: xmlDoc, xpath: '//Header/ChargesAllowances' });

                    chargeLines.forEach(charge => {
                        try {
                            const code = getText(charge, 'AllowChrgCode');
                            const percent = parseFloat(getText(charge, 'AllowChrgPercent'));
                            const chargeItemId = getItemInternalId(code);

                            if (!chargeItemId) throw new Error(`Discount item not found for code: ${code}`);
                            log.debug('Adding Charge Allowance', { code, percent, chargeItemId });
                            salesOrder.selectNewLine({ sublistId: 'item' });
                            salesOrder.setCurrentSublistValue({ sublistId: 'item', fieldId: 'item', value: chargeItemId });
                            // salesOrder.setCurrentSublistValue({ sublistId: 'item', fieldId: 'quantity', value: 1 });
                            // salesOrder.setCurrentSublistValue({ sublistId: 'item', fieldId: 'rate', value: `-${percent}%` });
                            salesOrder.commitLine({ sublistId: 'item' });
                        } catch (e) {
                            log.error('Error processing charge allowance line', e);
                            return;
                        }
                    });
                    const soId = salesOrder.save();
                    record.attach({
                        record: {
                            type: 'file',
                            id: fileObj.id
                        },
                        to: {
                            type: record.Type.SALES_ORDER,
                            id: soId
                        }
                    });

                    log.debug('Attached XML to Sales Order', `File ID ${fileObj.id} → SO ID ${soId}`);

                    log.audit('Sales Order Created', `PO# ${poNumber} → SO ID: ${soId}`);

                    fileObj.folder = ARCHIVE_FOLDER_ID;
                    fileObj.save();
                    log.debug('Moved to archive', fileObj.name);
                } catch (e) {
                    log.error(`Error processing file ${fileObj.name}`, e);
                }
            });

        } catch (err) {
            log.error('Fatal Error', err);
        }
    }

    function getXmlFiles(folderId) {
        const results = [];
        const fileSearch = search.create({
            type: 'file',
            filters: [['folder', 'anyof', folderId], 'and', ['filetype', 'is', 'XMLDOC']],
            columns: ['internalid']
        });

        const fileResults = fileSearch.run().getRange({ start: 0, end: 100 });
        fileResults.forEach(res => {
            const fileId = res.getValue({ name: 'internalid' });
            results.push(file.load({ id: fileId }));
        });

        return results;
    }

    function getText(contextNode, xpath) {
        const nodes = xml.XPath.select({ node: contextNode, xpath });
        const value = nodes.length ? nodes[0].textContent.trim() : '';
  
        return value;
    }
    

    function parseToDateObject(dateStr) {
        if (!dateStr || !/\d{4}-\d{2}-\d{2}/.test(dateStr)) return null;
        const parts = dateStr.split('-');
        return new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
    }

    function getItemInternalId(sku) {
        const itemSearch = search.create({
            type: search.Type.ITEM,
            filters: [['itemid', 'contains', sku], 'and', ['isinactive', 'is', 'F']],
            columns: ['internalid']
        });
        const result = itemSearch.run().getRange({ start: 0, end: 1 });
        return result.length ? result[0].getValue({ name: 'internalid' }) : null;
    }

    function logAddressNode(addressNode) {
        const fieldsToLog = ['AddressTypeCode', 'AddressName', 'Address1', 'Address2', 'City', 'State', 'PostalCode', 'Country'];
    
        let addressData = {};
    
        fieldsToLog.forEach(tag => {
            addressData[tag] = getText(addressNode, tag);
        });
    }
    

    return { execute };
});
