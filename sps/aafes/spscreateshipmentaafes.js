/**
 * @NApiVersion 2.1
 * @NScriptType MapReduceScript
 */

define(['N/log', 'N/record', 'N/file', 'N/search'], (log, record, file, search) => {
    const CONFIG = {
        SAVED_SEARCH_ID: '1610',
        FOLDER_ID: 11200
    };

    const getInputData = () => {
        return search.load({ id: CONFIG.SAVED_SEARCH_ID });
    };
    const createShipmentXml = (order, rec) => {
        try {
            log.debug(`Shipment ${order.tranid}`, 'Generating shipment XML');
            const currentTime = new Date();
            const estimatedDeliveryDate = new Date(new Date(order.ShipDate).getTime() + 5 * 86400000);

            const packageCount = rec.getLineCount({ sublistId: 'package' });
            let trackingNumber = '';
            if (packageCount > 0) {
                trackingNumber = rec.getSublistValue({
                    sublistId: 'package',
                    fieldId: 'packagetrackingnumber',
                    line: 0
                });
            }

            let headerXml = '<Header>';
            const shipmentHeaderElements = {
                ShipmentIdentification: order.tranid || '',
                TradingPartnerId: 31,
                TsetPurposeCode: '00',
                ShipDate: order.ShipDate || '',
                ShipNoticeDate: order.ShipNoticeDate || '',
                ShipNoticeTime: currentTime.toTimeString().split(' ')[0],
                ASNStructureCode: '0001',
                BillOfLadingNumber: order.tranid || '',
                CarrierProNumber: trackingNumber || '',
                AppointmentNumber: order.AppointmentNumber || '',
                CurrentScheduledDeliveryDate: estimatedDeliveryDate.toISOString().split('T')[0],
                CurrentScheduledDeliveryTime: estimatedDeliveryDate.toTimeString().split(' ')[0],
            };

            headerXml += '<ShipmentHeader>';
            Object.entries(shipmentHeaderElements).forEach(([tag, value]) => {
                if (value) headerXml += `<${tag}>${value}</${tag}>`;
            });
            headerXml += '</ShipmentHeader>';
            headerXml += `<FOBRelatedInstruction><FOBPayCode>PP</FOBPayCode></FOBRelatedInstruction>`;
            headerXml += `
                <Dates>
                    <DateTimeQualifier>002</DateTimeQualifier>
                    <Date>${estimatedDeliveryDate.toISOString().split('T')[0]}</Date>
                </Dates>`;
            headerXml += `
                <Address>
                    <AddressTypeCode>SF</AddressTypeCode>
                    <AddressName>Golabs Inc Carrollton Warehouse</AddressName>
                    <Address1>2201 Luna Rd</Address1>
                    <Address2>Unit 102</Address2>
                    <City>Carrollton</City>
                    <State>TX</State>
                    <PostalCode>75006</PostalCode>
                    <Country>US</Country>
                </Address>`;

            headerXml += `
                <Address>
                    <AddressTypeCode>ST</AddressTypeCode>
                    <AddressName>${order.shipTo.AddressName}</AddressName>
                    <Address1>${order.shipTo.Address1}</Address1>
                    <Address2>${order.shipTo.Address2}</Address2>
                    <City>${order.shipTo.City}</City>
                    <State>${order.shipTo.State}</State>
                    <PostalCode>${order.shipTo.PostalCode}</PostalCode>
                    <Country>${order.shipTo.Country}</Country>
                </Address>`;
            headerXml += `
                <Address>
                    <AddressTypeCode>BY</AddressTypeCode>
                    <AddressName>${order.shipTo.AddressName}</AddressName>
                    <Address1>${order.shipTo.Address1}</Address1>
                    <Address2>${order.shipTo.Address2}</Address2>
                    <City>${order.shipTo.City}</City>
                    <State>${order.shipTo.State}</State>
                    <PostalCode>${order.shipTo.PostalCode}</PostalCode>
                    <Country>${order.shipTo.Country}</Country>
                </Address>`;
            headerXml += `
                <CarrierInformation>
                    <StatusCode>CL</StatusCode>
                    <CarrierRouting>Fedex Home Delivery</CarrierRouting>
                    <CarrierTransMethodCode>M</CarrierTransMethodCode>
                    <TrackingNumber>${order.TrackingNumber}</TrackingNumber>
                </CarrierInformation>`;
    
            headerXml += `
                <QuantityAndWeight>
                    <PackingMedium>CTN</PackingMedium>
                    <PackingMaterial>25</PackingMaterial>
                    <LadingQuantity>1</LadingQuantity>
                    <WeightQualifier>G</WeightQualifier>
                    <WeightUOM>LB</WeightUOM>
                    <Weight>${order.Weight}</Weight>
                </QuantityAndWeight>`;


    
            headerXml += '</Header>';
    
            let orderLevelXml = '<OrderLevel><OrderHeader>';
    
            const orderHeaderElements = {
                TradingPartnerId: 31,
                ReleaseNumber: order.ReleaseNumber || '',
                PurchaseOrderNumber: order.PurchaseOrderNumber || '',
                PurchaseOrderDate: order.PurchaseOrderDate || '',
                Department: order.Department || '',
                Vendor: order.Vendor || '',
                CustomerOrderNumber: order.PurchaseOrderNumber || ''
            };
    
            Object.entries(orderHeaderElements).forEach(([tag, value]) => {
                if (value) orderLevelXml += `<${tag}>${value}</${tag}>`;
            });
            orderLevelXml += '</OrderHeader>';
            orderLevelXml += '<PackLevel>';
            orderLevelXml += `<Pack>`;
            orderLevelXml += `<PackLevelType>P</PackLevelType>`;
            orderLevelXml += `<ShippingSerialID>${getUpcCodeFromItemId(rec.getSublistValue({ sublistId: 'item', fieldId: 'item', line: 0 }))}</ShippingSerialID>`;
            orderLevelXml += `<CarrierPackageID>${getUpcCodeFromItemId(rec.getSublistValue({ sublistId: 'item', fieldId: 'item', line: 0 }))}</CarrierPackageID>`;
            orderLevelXml += `</Pack>`;

            // Begin nesting ItemLevel(s) inside Pack
            const items = rec.getLineCount({ sublistId: 'item' });
            for (let i = 0; i < items; i++) {
                orderLevelXml += '<ItemLevel><ShipmentLine>';
                const itemId = rec.getSublistValue({ sublistId: 'item', fieldId: 'item', line: i });
                let upcCode = '';
                if (itemId) {
                    try {
                        const itemType = search.lookupFields({
                            type: search.Type.ITEM,
                            id: itemId,
                            columns: ['recordtype']
                        }).recordtype;
            
                        const itemRec = record.load({
                            type: itemType,
                            id: itemId
                        });
                        upcCode = itemRec.getValue({ fieldId: 'upccode' }) || '';
                    } catch (e) {
                        log.error('Error loading item record for UPC', e);
                    }
                }

                const itemElements = {
                    Item: rec.getSublistValue({ sublistId: 'item', fieldId: 'displayname', line: i }),
                    LineSequenceNumber: rec.getSublistValue({ sublistId: 'item', fieldId: 'custcol_aio_linesequencenumber', line: i }),
                    BuyerPartNumber: rec.getSublistValue({ sublistId: 'item', fieldId: 'custcol_aio_buyerpartnumber', line: i }),
                    VendorPartNumber: rec.getSublistValue({ sublistId: 'item', fieldId: 'custcol_aio_vendorpartnumber', line: i }),
                    ConsumerPackageCode: upcCode,
                    OrderQty: rec.getSublistValue({ sublistId: 'item', fieldId: 'quantity', line: i }),
                    OrderQtyUOM: rec.getSublistValue({ sublistId: 'item', fieldId: 'custcol_aio_unit_of_measure', line: i }) || 'EA',
                    ShipQty: rec.getSublistValue({ sublistId: 'item', fieldId: 'quantity', line: i }),
                    ShipQtyUOM: rec.getSublistValue({ sublistId: 'item', fieldId: 'custcol_aio_unit_of_measure', line: i }) || 'EA'
                };

                Object.entries(itemElements).forEach(([tag, value]) => {
                    if (value) orderLevelXml += `<${tag}>${value}</${tag}>`;
                });

                orderLevelXml += '</ShipmentLine></ItemLevel>';
            }

            orderLevelXml += '</PackLevel>';
            orderLevelXml += '</OrderLevel>';
    
            const summaryXml = `
                <Summary>
                    <TotalLineItemNumber>${items}</TotalLineItemNumber>
                </Summary>`; 
    
            return `<?xml version="1.0" encoding="UTF-8"?>
    <Shipment>
    ${headerXml}
    ${orderLevelXml}
    ${summaryXml}
    </Shipment>`;
        } catch (error) {
            log.error(`createShipmentXml ${order.tranid}`, { error: error.message });
            return false;
        }
    };
    
    const map = (context) => {
        const result = JSON.parse(context.value);
        const fulfillmentId = result.id;
        try {
            const rec = record.load({ type: record.Type.ITEM_FULFILLMENT, id: fulfillmentId });
            const customerName = rec.getText({ fieldId: 'entity' });
            const status = rec.getValue({ fieldId: 'shipstatus' });
            const alreadyCreated = rec.getValue({ fieldId: 'custbody20' });

            if (alreadyCreated || status !== 'C' || !customerName?.toLowerCase().includes('aafes')) {
                log.audit('Skipping fulfillment', { tranid: rec.getValue('tranid'), reason: 'Not AAFES or already processed or not shipped' });
                return;
            }

            const packageCount = rec.getLineCount({ sublistId: 'package' });
            let trackingNumber = '';

            
            // if (packageCount > 0) {
            //     trackingNumber = rec.getSublistValue({
            //         sublistId: 'package',
            //         fieldId: 'packagetrackingnumber',
            //         line: 0
            //     });
            // }
            // log.debug('packageTracking Number', trackingNumber);

            const salesOrderId = rec.getValue({ fieldId: 'createdfrom' });
            const so = record.load({ type: record.Type.SALES_ORDER, id: salesOrderId });
            const purchaseOrderNumber = so.getValue({ fieldId: 'otherrefnum' });

            if (packageCount > 0) {
                trackingNumber = rec.getSublistValue({
                    sublistId: 'package',
                    fieldId: 'packagetrackingnumber',
                    line: 0
                });
            }

            // Assuming `rec` is the item fulfillment record loaded via record.load
            const shippingAddress = rec.getSubrecord({ fieldId: 'shippingaddress' });

            const addressData = {
                Address1: shippingAddress.getValue({ fieldId: 'addr1' }),
                Address2: shippingAddress.getValue({ fieldId: 'addr2' }),
                City: shippingAddress.getValue({ fieldId: 'city' }),
                State: shippingAddress.getValue({ fieldId: 'state' }),
                PostalCode: shippingAddress.getValue({ fieldId: 'zip' }),
                Country: shippingAddress.getValue({ fieldId: 'country' }),
            };
            
            const order = {
                tranid: rec.getValue({ fieldId: 'tranid' }),
                ShipDate: rec.getValue({ fieldId: 'shippeddate' }).toISOString().split('T')[0],
                ShipNoticeDate: new Date().toISOString().split('T')[0],
                TrackingNumber: trackingNumber,
                Weight: rec.getValue({ fieldId: 'custbody_order_total_gross_weight'}),
                PurchaseOrderNumber: purchaseOrderNumber,
                PurchaseOrderDate: so.getValue({ fieldId: 'createddate' }).toISOString().split('T')[0],

                shipTo: {
                    AddressTypeCode: 'ST',
                    AddressName: customerName,
                    Address1: addressData.Address1,
                    Address2: addressData.Address2,
                    City: addressData.City,
                    State: addressData.State,
                    PostalCode: addressData.PostalCode,
                    Country: addressData.Country
                },
            };

            const xmlContent = createShipmentXml(order, rec);
            if (xmlContent) {
                const fileObj = file.create({
                    name: `${order.tranid}.xml`,
                    fileType: file.Type.XMLDOC,
                    contents: xmlContent,
                    folder: CONFIG.FOLDER_ID
                });
                const fileId = fileObj.save();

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

                log.audit(`Shipment ${order.tranid}`, `XML saved and attached with ID ${fileId}`);
            }
        } catch (e) {
            log.error('Map Error', { error: e.message, stack: e.stack });
        }
    };

    const getUpcCodeFromItemId = (itemId) => {
        try {
            const itemType = search.lookupFields({
                type: search.Type.ITEM,
                id: itemId,
                columns: ['recordtype']
            }).recordtype;
    
            const itemRec = record.load({
                type: itemType,
                id: itemId
            });
    
            return itemRec.getValue({ fieldId: 'upccode' }) || '';
        } catch (e) {
            log.error('getUpcCodeFromItemId Error', { itemId, message: e.message });
            return '';
        }
    };
    
    return { getInputData, map };
});
