/**
 * @NApiVersion 2.1
 * @NScriptType MapReduceScript
 */

define(['N/log', 'N/record', 'N/file', 'N/search'], (log, record, file, search) => {
    const CONFIG = {
        SAVED_SEARCH_ID: '1575',
        FOLDER_ID: 3419
    };

    const getInputData = () => {
        return search.load({ id: CONFIG.SAVED_SEARCH_ID });
    };
    const createShipmentXml = (order, rec) => {
        try {
            log.debug(`Shipment ${order.tranid}`, 'Generating shipment XML');
            const currentTime = new Date();
            const estimatedDeliveryDate = new Date(new Date(order.ShipDate).getTime() + 5 * 86400000);
            let headerXml = '<Header>';

            const shipmentHeaderElements = {
                ShipmentIdentification: order.ShipmentIdentification,
                ShipDate: order.ShipDate,
                ShipNoticeDate: order.ShipNoticeDate,
                ShipNoticeTime: currentTime.toTimeString().split(' ')[0],
                ASNStructureCode: '0001',
                BillOfLadingNumber: order.BillOfLadingNumber || '',
                CarrierProNumber: order.CarrierProNumber || '',
                AppointmentNumber: order.AppointmentNumber || '',
                CurrentScheduledDeliveryDate: estimatedDeliveryDate.toISOString().split('T')[0],
                CurrentScheduledDeliveryTime: estimatedDeliveryDate.toTimeString().split(' ')[0]
            };

            headerXml += '<ShipmentHeader>';
            Object.entries(shipmentHeaderElements).forEach(([tag, value]) => {
                if (value) headerXml += `<${tag}>${value}</${tag}>`;
            });
            headerXml += '</ShipmentHeader>';

            headerXml += `
                <Dates>
                    <DateTimeQualifier>002</DateTimeQualifier>
                    <Date>${estimatedDeliveryDate.toISOString().split('T')[0]}</Date>
                </Dates>`;

            headerXml += `
                <Address>
                    <AddressTypeCode>${order?.shipFrom?.AddressTypeCode || 'SF'}</AddressTypeCode>
                    <AddressName>${order?.shipFrom?.AddressName || 'MASCOT INTERNATIONAL LOGISTICS, INC.'}</AddressName>
                    <Address1>${order?.shipFrom?.Address1 || '1160 W Rincon St'}</Address1>
                    <Address2>${order?.shipFrom?.Address2 || 'Unit 102'}</Address2>
                    <City>${order?.shipFrom?.City || 'Corona'}</City>
                    <State>${order?.shipFrom?.State || 'CA'}</State>
                    <PostalCode>${order?.shipFrom?.PostalCode || '92878'}</PostalCode>
                    <Country>${order?.shipFrom?.Country || 'US'}</Country>
                </Address>`;

            headerXml += `
                <CarrierInformation>
                    <StatusCode>CL</StatusCode>
                    <CarrierTransMethodCode>${order.CarrierTransMethodCode || 'M'}</CarrierTransMethodCode>
                    <CarrierAlphaCode>${order.CarrierAlphaCode || ''}</CarrierAlphaCode>
                    <CarrierRouting>${order.CarrierRouting || ''}</CarrierRouting>
                </CarrierInformation>`;

            headerXml += `
                <QuantityAndWeight>
                    <PackingMedium>${order.PackingMedium || 'ZZ'}</PackingMedium>
                    <PackingMaterial>${order.PackingMaterial || ''}</PackingMaterial>
                    <LadingQuantity>1</LadingQuantity>
                    <WeightQualifier>G</WeightQualifier>
                    <Weight>${order.Weight || ''}</Weight>
                    <WeightUOM>LB</WeightUOM>
                </QuantityAndWeight>`;

            headerXml += '</Header>';

            let orderLevelXml = '<OrderLevel><OrderHeader>';

            const orderHeaderElements = {
                ReleaseNumber: order.ReleaseNumber || '',
                TradingPartnerId: 31,
                PurchaseOrderDate: order.PurchaseOrderDate || '',
                Department: order.Department || '',
                Vendor: order.Vendor || '',
                CustomerOrderNumber: order.PurchaseOrderNumber || ''
            };

            Object.entries(orderHeaderElements).forEach(([tag, value]) => {
                if (value) orderLevelXml += `<${tag}>${value}</${tag}>`;
            });
            orderLevelXml += '</OrderHeader>';

            const items = rec.getLineCount({ sublistId: 'item' });


            orderLevelXml += '<PackLevel><Pack>';
            orderLevelXml += `<PackLevelType>P</PackLevelType>`;
            
            const packLevelElements = {
                ShippingSerialID: order.ShippingSerialID,
                CarrierPackageID: order.CarrierPackageID
            };
            
            for (const [tag, value] of Object.entries(packLevelElements)) {
                if (value !== undefined && value !== null && value !== '') {
                    orderLevelXml += `<${tag}>${value}</${tag}>`;
                }
            }
            orderLevelXml += '</Pack></PackLevel>';                

            for (let i = 0; i < items; i++) {
                orderLevelXml += '<ItemLevel><ShipmentLine>';
                const itemElements = {
                    Item: rec.getSublistValue({ sublistId: 'item', fieldId: 'displayname', line: i }),
                    LineSequenceNumber: rec.getSublistValue({ sublistId: 'item', fieldId: 'custcol_aio_linesequencenumber', line: i }),
                    BuyerPartNumber: rec.getSublistValue({ sublistId: 'item', fieldId: 'custcol_aio_buyerpartnumber', line: i }),
                    VendorPartNumber: rec.getSublistValue({ sublistId: 'item', fieldId: 'custcol_aio_vendorpartnumber', line: i }),
                    ConsumerPackageCode: rec.getSublistValue({ sublistId: 'item', fieldId: 'custcol_aio_upc', line: i }),
                    GTIN: rec.getSublistValue({ sublistId: 'item', fieldId: 'custcol_aio_gtin', line: i }),
                    OrderQty: rec.getSublistValue({ sublistId: 'item', fieldId: 'quantity', line: i }),
                    OrderQtyUOM: rec.getSublistValue({ sublistId: 'item', fieldId: 'custcol_aio_unit_of_measure', line: i }) || 'EA',
                    ShipQty: rec.getSublistValue({ sublistId: 'item', fieldId: 'quantity', line: i }),
                    ShipQtyUOM: rec.getSublistValue({ sublistId: 'item', fieldId: 'custcol_aio_unit_of_measure', line: i }) || 'EA'
                };

                log.debug('Item', itemElements.Item);

                Object.entries(itemElements).forEach(([tag, value]) => {
                    if (value) orderLevelXml += `<${tag}>${value}</${tag}>`;
                });
                orderLevelXml += '</ShipmentLine></ItemLevel>';
            }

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
    }
    const map = (context) => {
        const result = JSON.parse(context.value);
        const fulfillmentId = result.id;
        try {
            const rec = record.load({ type: record.Type.ITEM_FULFILLMENT, id: fulfillmentId });
            const customerName = rec.getText({ fieldId: 'entity' });
            const status = rec.getValue({ fieldId: 'shipstatus' });
            const alreadyCreated = rec.getValue({ fieldId: 'custbody20' });

            if (alreadyCreated || status !== 'C' || !customerName?.toLowerCase().includes('dunham')) {
                log.audit('Skipping fulfillment', { tranid: rec.getValue('tranid'), reason: 'Not Dunham or already processed or not shipped' });
                return;
            }

            const order = {
                tranid: rec.getValue({ fieldId: 'tranid' }),
                ShipDate: rec.getValue({ fieldId: 'shippeddate' }),
                ShipNoticeDate: new Date().toISOString().split('T')[0],
                ShipmentIdentification: rec.getValue({ fieldId: 'custbody_tracking_number' }),
                BillOfLadingNumber: rec.getValue({ fieldId: 'custbody_bol' }),
                CarrierProNumber: rec.getValue({ fieldId: 'custbody_tracking_number' }),
                AppointmentNumber: '',
                PackingMaterial: '',
                Weight: rec.getValue({ fieldId: 'custbody_weight' }),
                ShippingSerialID: '',
                CarrierPackageID: '',
                PurchaseOrderNumber: rec.getValue({ fieldId: 'otherrefnum' }),
                PurchaseOrderDate: rec.getValue({ fieldId: 'createddate' }),
                Department: '',
                Vendor: '',
                ReleaseNumber: '',
                shipFrom: {
                    AddressTypeCode: 'SF',
                    AddressName: 'Mascot International Logistics',
                    Address1: '1160 W Rincon St',
                    Address2: 'Unit 102',
                    City: 'Corona',
                    State: 'CA',
                    PostalCode: '92878',
                    Country: 'US'
                }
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


    return { getInputData, map };
});
