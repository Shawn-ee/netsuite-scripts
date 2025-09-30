/**
 * @NApiVersion 2.1
 * @NScriptType MapReduceScript
 */

define(['N/log', 'N/record', 'N/file', 'N/search'], (log, record, file, search) => {
    const CONFIG = {
        SAVED_SEARCH_ID: '1634', 
        FOLDER_ID: 20905 
    };

    const getInputData = () => {
        return search.load({ id: CONFIG.SAVED_SEARCH_ID });
    };

    const map = (context) => {
        try {
            const result = JSON.parse(context.value);
            const rec = record.load({ type: result.recordType, id: result.id });


            const salesOrderId = rec.getValue({ fieldId: 'createdfrom' });
            log.debug('salesOrderId', salesOrderId);
            let poNumber = '';
            let trackingNumber = '';
            let shipCarrier = '';
            let shipMethod = '';

            if (salesOrderId) {
                try {
                    const soRec = record.load({ type: record.Type.SALES_ORDER, id: salesOrderId });
                    poNumber = soRec.getValue({ fieldId: 'otherrefnum' });
                    trackingNumber = soRec.getValue({ fieldId: 'linkedtrackingnumbers' }); 
                    shipCarrier = 'UPS';
                    shipMethod = 'Ground';
                } catch (err) {
                    log.error('Failed to load Sales Order', { salesOrderId, message: err.message });
                }
            }

            const shippingAddress = rec.getSubrecord({ fieldId: 'shippingaddress' });

            const addressData = {
                Name: shippingAddress.getValue({ fieldId: 'attention' }),
                Address1: shippingAddress.getValue({ fieldId: 'addr1' }),
                Address2: shippingAddress.getValue({ fieldId: 'addr2' }),
                City: shippingAddress.getValue({ fieldId: 'city' }),
                State: shippingAddress.getValue({ fieldId: 'state' }),
                PostalCode: shippingAddress.getValue({ fieldId: 'zip' }),
                Country: shippingAddress.getValue({ fieldId: 'country' }),
            };


            const order = {
                tranid: rec.getValue({ fieldId: 'tranid' }),
                poNumber: poNumber,
                trackingNumber: trackingNumber,
                shipCarrier: shipCarrier,
                shipMethod: shipMethod,
                shipDate: new Date(rec.getValue({ fieldId: 'shippeddate' })).toISOString(),

                shipFrom: {
                    name: 'Gotrax Plano Warehouse',
                    address1: '3900 W Plano Pkwy ',
                    city: 'Plano',
                    region: 'TX',
                    postal: '75075',
                    country: 'US'
                },

                shipTo: {
                    name: addressData.Name,
                    address1: addressData.Address1,
                    city: addressData.City,
                    region: addressData.State,
                    postal: addressData.PostalCode,
                    country: addressData.Country
                }
            };

            const itemCount = rec.getLineCount({ sublistId: 'item' });
            const lineItems = [];

            for (let i = 0; i < itemCount; i++) {
                lineItems.push({
                    sku: rec.getSublistValue({ sublistId: 'item', fieldId: 'displayname', line: i }),
                    quantity: rec.getSublistValue({ sublistId: 'item', fieldId: 'quantity', line: i }),
                    lineNumber: i + 1,
                    title: rec.getSublistText({ sublistId: 'item', fieldId: 'description', line: i })
                });
            }

            const shipmentJson = {
                poNumber: order.poNumber || '',
                shipments: [
                    {
                        trackingNumber: order.trackingNumber || '',
                        shipCarrier: order.shipCarrier || '',
                        shipMethod: order.shipMethod || '',
                        shipDate: order.shipDate,
                        lineItems: lineItems,
                        shipFrom: order.shipFrom,
                        shipTo: order.shipTo
                    }
                ]
            };

            const jsonContent = JSON.stringify(shipmentJson, null, 2);

            if (jsonContent) {
                const fileObj = file.create({
                    name: `${order.tranid}.json`,
                    fileType: file.Type.PLAINTEXT,
                    contents: jsonContent,
                    folder: CONFIG.FOLDER_ID
                });

                const fileId = fileObj.save();

                log.audit(`Shipment ${order.tranid}`, `JSON file created successfully`);

                record.attach({
                    record: { type: 'file', id: fileId },
                    to: { type: rec.type, id: rec.id }
                });

                record.submitFields({
                    type: rec.type,
                    id: rec.id,
                    values: { custbody20: true },
                    options: { enableSourcing: false, ignoreMandatoryFields: true }
                });

                log.audit(`Shipment ${order.tranid}`, `JSON saved and attached with ID ${fileId}`);
            }
        } catch (e) {
            log.error('Map Error', { message: e.message, stack: e.stack });
        }
    };

    return { getInputData, map };
});
