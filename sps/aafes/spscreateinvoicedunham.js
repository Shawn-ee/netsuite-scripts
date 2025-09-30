/**
 * @NApiVersion 2.1
 * @NScriptType UserEventScript
 * @NModuleScope SameAccount
 */


define(['N/log', 'N/record', 'N/file'], (log, record, file) => {

    const CONFIG = {
        API_VERSION: 'v5',
        INVOICE_PREFIX: 'INV',
        FOLDER_ID: 3420
    };

    const InvoiceProcessor = {
        createInvoiceXml: (invoice, rec) => {
            try {
                log.debug(`Invoice ${invoice.tranid}`, 'Generating invoice XML');
                const currentTime = new Date();

                let headerXml = '<Header>';

                const invoiceHeaderElements = {
                    InvoiceNumber: invoice.tranid,
                    InvoiceDate: invoice.InvoiceDate,
                    BillToName: invoice.BillToName || '',
                    ShipToName: invoice.ShipToName || '',
                    TotalAmount: invoice.TotalAmount || '',
                    Terms: invoice.Terms || '',
                    Currency: invoice.Currency || 'USD'
                };

                headerXml += '<InvoiceHeader>';
                Object.entries(invoiceHeaderElements).forEach(([tag, value]) => {
                    if (value) headerXml += `<${tag}>${value}</${tag}>`;
                });
                headerXml += '</InvoiceHeader>';
                headerXml += '</Header>';

                let lineItemsXml = '<LineItems>';
                const items = rec.getLineCount({ sublistId: 'item' });
                for (let i = 0; i < items; i++) {
                    lineItemsXml += '<ItemLine>';
                    const itemElements = {
                        ItemName: rec.getSublistText({ sublistId: 'item', fieldId: 'item', line: i }),
                        Quantity: rec.getSublistValue({ sublistId: 'item', fieldId: 'quantity', line: i }),
                        Rate: rec.getSublistValue({ sublistId: 'item', fieldId: 'rate', line: i }),
                        Amount: rec.getSublistValue({ sublistId: 'item', fieldId: 'amount', line: i })
                    };
                    Object.entries(itemElements).forEach(([tag, value]) => {
                        if (value) lineItemsXml += `<${tag}>${value}</${tag}>`;
                    });
                    lineItemsXml += '</ItemLine>';
                }
                lineItemsXml += '</LineItems>';

                return `<?xml version="1.0" encoding="UTF-8"?>
                    <Invoice>
                        ${headerXml}
                        ${lineItemsXml}
                    </Invoice>`;
            } catch (error) {
                log.error(`createInvoiceXml ${invoice.tranid}`, { error: error.message });
                return false;
            }
        },

        handleInvoiceNotification: (invoice, rec) => {
            try {
                const alreadyCreated = rec.getValue({ fieldId: 'custbody20' });
                const customerName = rec.getText({ fieldId: 'entity' });

                if (alreadyCreated || !customerName || !customerName.toLowerCase().includes('dunham')) {
                    log.audit('Skipping invoice', { tranid: invoice.tranid, reason: 'Not Dunham or already processed' });
                    return false;
                }

                const xmlContent = InvoiceProcessor.createInvoiceXml(invoice, rec);
                if (xmlContent) {
                    const fileName = `${CONFIG.INVOICE_PREFIX}${invoice.tranid}.xml`;
                    const fileObj = file.create({
                        name: fileName,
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

                    log.audit(`Invoice ${invoice.tranid}`, `XML file saved and attached with ID ${fileId}`);
                    return true;
                }
            } catch (e) {
                log.error(`Invoice ${invoice.tranid}`, { error: e.message, stack: e.stack });
                return false;
            }
        }
    };

    const afterSubmit = (context) => {
        if (context.type !== context.UserEventType.CREATE && context.type !== context.UserEventType.EDIT) return;
        const rec = context.newRecord;

        const invoice = {
            tranid: rec.getValue({ fieldId: 'tranid' }),
            InvoiceDate: rec.getValue({ fieldId: 'trandate' }),
            BillToName: rec.getText({ fieldId: 'billaddress' }),
            ShipToName: rec.getText({ fieldId: 'shipaddress' }),
            TotalAmount: rec.getValue({ fieldId: 'total' }),
            Terms: rec.getText({ fieldId: 'terms' }),
            Currency: rec.getText({ fieldId: 'currency' })
        };

        InvoiceProcessor.handleInvoiceNotification(invoice, rec);
    };

    return { afterSubmit };

});
