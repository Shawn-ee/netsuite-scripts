/**
 * @NApiVersion 2.1
 * @NScriptType MapReduceScript
 * @Desc SPS - Create Invoice for fulfilled orders
 */
define(['N/log', 'N/record', 'N/search', '../aioDebug/core.min', '../aioDebug/common', '../aioDebug/moment', 'N/runtime', 'N/file'],
    (log, record, search, core, common, moment, runtime, file) => {

        const CONFIG = {
            API_VERSION: 'v5',
            INVOICE_PREFIX: 'IN'
        };

        const InvoiceProcessor = {
            createInvoiceXml: (account, invoice, orderData) => {
                const currentTime = moment();
                // Create Header section
                let headerXml = '<Header>';
                // InvoiceHeader
                const invoiceHeaderElements = {
                    TradingPartnerId: orderData.tradingPartnerId,
                    InvoiceNumber: invoice.tranid,
                    InvoiceDate: moment(invoice.trandate).format('YYYY-MM-DD'),
                    PurchaseOrderDate: moment(orderData.poDate).format('YYYY-MM-DD'),
                    PurchaseOrderNumber: orderData.poNo,
                    InvoiceTypeCode: 'DR',
                    TsetPurposeCode: '00',
                    BuyersCurrency: invoice.currency || 'USD',
                    Department: orderData.department || '',
                    Vendor: orderData.vendorId || '',
                    CustomerOrderNumber: orderData.customerOrderNumber || '',
                    BillOfLadingNumber: invoice.custbody_aio_bol_number || '',
                    CarrierProNumber: invoice.custbody_aio_tracking_number || '',
                    ShipDate: moment(invoice.custbody_aio_ship_date).format('YYYY-MM-DD')
                };

                headerXml += '<InvoiceHeader>';
                Object.entries(invoiceHeaderElements).forEach(([tag, value]) => {
                    if (value) headerXml += `<${tag}>${value}</${tag}>`;
                });
                headerXml += '</InvoiceHeader>';

                // PaymentTerms
                if (invoice.custbody_aio_payment_terms) {
                    const terms = JSON.parse(invoice.custbody_aio_payment_terms);
                    headerXml += `
                        <PaymentTerms>
                            <TermsType>${terms.type || ''}</TermsType>
                            <TermsBasisDateCode>${terms.basisDateCode || ''}</TermsBasisDateCode>
                            <TermsDiscountPercentage>${terms.discountPercentage || ''}</TermsDiscountPercentage>
                            <TermsDiscountDate>${terms.discountDate || ''}</TermsDiscountDate>
                            <TermsDiscountDueDays>${terms.discountDueDays || ''}</TermsDiscountDueDays>
                            <TermsNetDueDate>${terms.netDueDate || ''}</TermsNetDueDate>
                            <TermsNetDueDays>${terms.netDueDays || ''}</TermsNetDueDays>
                            <TermsDiscountAmount>${terms.discountAmount || ''}</TermsDiscountAmount>
                            <TermsDescription>${terms.description || ''}</TermsDescription>
                        </PaymentTerms>`;
                }

                // Dates
                headerXml += `
                    <Dates>
                        <DateTimeQualifier>002</DateTimeQualifier>
                        <Date>${moment(invoice.trandate).format('YYYY-MM-DD')}</Date>
                    </Dates>`;

                // Contacts
                if (invoice.custbody_aio_contact_info) {
                    const contact = JSON.parse(invoice.custbody_aio_contact_info);
                    headerXml += `
                        <Contacts>
                            <ContactTypeCode>${contact.type || 'IC'}</ContactTypeCode>
                            <ContactName>${contact.name || ''}</ContactName>
                            <PrimaryPhone>${contact.phone || ''}</PrimaryPhone>
                            <PrimaryFax>${contact.fax || ''}</PrimaryFax>
                            <PrimaryEmail>${contact.email || ''}</PrimaryEmail>
                        </Contacts>`;
                }

                // Bill To Address
                if (invoice.custbody_aio_bill_to_address) {
                    const billToAddress = JSON.parse(invoice.custbody_aio_bill_to_address);
                    headerXml += `
                        <Address>
                            <AddressTypeCode>BT</AddressTypeCode>
                            <LocationCodeQualifier>92</LocationCodeQualifier>
                            <AddressLocationNumber>${billToAddress.locationNumber || ''}</AddressLocationNumber>
                            <AddressName>${billToAddress.name || ''}</AddressName>
                            <AddressAlternateName>${billToAddress.alternateName || ''}</AddressAlternateName>
                            <Address1>${billToAddress.address1 || ''}</Address1>
                            <Address2>${billToAddress.address2 || ''}</Address2>
                            <City>${billToAddress.city || ''}</City>
                            <State>${billToAddress.state || ''}</State>
                            <PostalCode>${billToAddress.postalCode || ''}</PostalCode>
                            <Country>${billToAddress.country || ''}</Country>
                        </Address>`;
                }

                // Remit To Address
                if (invoice.custbody_aio_remit_to_address) {
                    const remitToAddress = JSON.parse(invoice.custbody_aio_remit_to_address);
                    headerXml += `
                        <Address>
                            <AddressTypeCode>RI</AddressTypeCode>
                            <LocationCodeQualifier>92</LocationCodeQualifier>
                            <AddressLocationNumber>${remitToAddress.locationNumber || ''}</AddressLocationNumber>
                            <AddressName>${remitToAddress.name || ''}</AddressName>
                            <AddressAlternateName>${remitToAddress.alternateName || ''}</AddressAlternateName>
                            <Address1>${remitToAddress.address1 || ''}</Address1>
                            <Address2>${remitToAddress.address2 || ''}</Address2>
                            <City>${remitToAddress.city || ''}</City>
                            <State>${remitToAddress.state || ''}</State>
                            <PostalCode>${remitToAddress.postalCode || ''}</PostalCode>
                            <Country>${remitToAddress.country || ''}</Country>
                        </Address>`;
                }

                // Ship To Address
                if (invoice.custbody_aio_ship_to_address) {
                    const shipToAddress = JSON.parse(invoice.custbody_aio_ship_to_address);
                    headerXml += `
                        <Address>
                            <AddressTypeCode>ST</AddressTypeCode>
                            <AddressName>${shipToAddress.name || ''}</AddressName>
                            <AddressAlternateName>${shipToAddress.alternateName || ''}</AddressAlternateName>
                            <Address1>${shipToAddress.address1 || ''}</Address1>
                            <Address2>${shipToAddress.address2 || ''}</Address2>
                            <City>${shipToAddress.city || ''}</City>
                            <State>${shipToAddress.state || ''}</State>
                            <PostalCode>${shipToAddress.postalCode || ''}</PostalCode>
                            <Country>${shipToAddress.country || ''}</Country>
                        </Address>`;
                }

                // References
                if (orderData.references) {
                    headerXml += '<References>';
                    orderData.references.forEach(ref => {
                        headerXml += `
                            <ReferenceQual>${ref.qual}</ReferenceQual>
                            <ReferenceID>${ref.id}</ReferenceID>
                            ${ref.description ? `<Description>${ref.description}</Description>` : ''}`;
                    });
                    headerXml += '</References>';
                }

                // Notes
                if (invoice.custbody_aio_notes) {
                    const notes = JSON.parse(invoice.custbody_aio_notes);
                    headerXml += `
                        <Notes>
                            <NoteCode>${notes.code || 'GEN'}</NoteCode>
                            <Note>${notes.text || ''}</Note>
                        </Notes>`;
                }

                // Taxes
                if (invoice.custbody_aio_tax_info) {
                    const tax = JSON.parse(invoice.custbody_aio_tax_info);
                    headerXml += `
                        <Taxes>
                            <TaxTypeCode>${tax.typeCode || ''}</TaxTypeCode>
                            <TaxAmount>${tax.amount || ''}</TaxAmount>
                            <TaxPercent>${tax.percent || ''}</TaxPercent>
                            <JurisdictionQual>${tax.jurisdictionQual || ''}</JurisdictionQual>
                            <JurisdictionCode>${tax.jurisdictionCode || ''}</JurisdictionCode>
                            <TaxExemptCode>${tax.exemptCode || ''}</TaxExemptCode>
                            <TaxID>${tax.taxId || ''}</TaxID>
                        </Taxes>`;
                }

                // Charges and Allowances
                if (invoice.custbody_aio_charges_allowances) {
                    const charges = JSON.parse(invoice.custbody_aio_charges_allowances);
                    headerXml += `
                        <ChargesAllowances>
                            <AllowChrgIndicator>${charges.indicator || ''}</AllowChrgIndicator>
                            <AllowChrgCode>${charges.code || ''}</AllowChrgCode>
                            <AllowChrgAmt>${charges.amount || ''}</AllowChrgAmt>
                            <AllowChrgPercentQual>${charges.percentQual || ''}</AllowChrgPercentQual>
                            <AllowChrgPercent>${charges.percent || ''}</AllowChrgPercent>
                            <AllowChrgHandlingCode>${charges.handlingCode || ''}</AllowChrgHandlingCode>
                            <AllowChrgHandlingDescription>${charges.handlingDescription || ''}</AllowChrgHandlingDescription>
                        </ChargesAllowances>`;
                }

                // FOB Related Instruction
                if (invoice.custbody_aio_fob_info) {
                    const fob = JSON.parse(invoice.custbody_aio_fob_info);
                    headerXml += `
                        <FOBRelatedInstruction>
                            <FOBPayCode>${fob.payCode || ''}</FOBPayCode>
                            <FOBLocationQualifier>${fob.locationQualifier || ''}</FOBLocationQualifier>
                            <FOBLocationDescription>${fob.locationDescription || ''}</FOBLocationDescription>
                        </FOBRelatedInstruction>`;
                }

                // Carrier Information
                headerXml += `
                    <CarrierInformation>
                        <StatusCode>CL</StatusCode>
                        <CarrierTransMethodCode>${invoice.custbody_aio_transport_method || ''}</CarrierTransMethodCode>
                        <CarrierAlphaCode>${invoice.custbody_aio_carrier_alpha_code || ''}</CarrierAlphaCode>
                        <CarrierRouting>${invoice.custbody_aio_carrier_routing || ''}</CarrierRouting>
                        <EquipmentDescriptionCode>${invoice.custbody_aio_equipment_desc || ''}</EquipmentDescriptionCode>
                        <CarrierEquipmentNumber>${invoice.custbody_aio_carrier_equipment || ''}</CarrierEquipmentNumber>
                    </CarrierInformation>`;

                headerXml += '</Header>';

                // Line Items
                let lineItemXml = '';
                const items = invoice.getLineCount({ sublistId: 'item' });
                for (let i = 0; i < items; i++) {
                    lineItemXml += '<LineItem><InvoiceLine>';
                    const lineElements = {
                        LineSequenceNumber: invoice.getSublistValue({
                            sublistId: 'item',
                            fieldId: 'custcol_aio_linesequencenumber',
                            line: i
                        }),
                        BuyerPartNumber: invoice.getSublistValue({
                            sublistId: 'item',
                            fieldId: 'custcol_aio_buyerpartnumber',
                            line: i
                        }),
                        VendorPartNumber: invoice.getSublistValue({
                            sublistId: 'item',
                            fieldId: 'custcol_aio_vendorpartnumber',
                            line: i
                        }),
                        ConsumerPackageCode: invoice.getSublistValue({
                            sublistId: 'item',
                            fieldId: 'custcol_aio_upc',
                            line: i
                        }),
                        GTIN: invoice.getSublistValue({
                            sublistId: 'item',
                            fieldId: 'custcol_aio_gtin',
                            line: i
                        }),
                        InvoiceQty: invoice.getSublistValue({
                            sublistId: 'item',
                            fieldId: 'quantity',
                            line: i
                        }),
                        InvoiceQtyUOM: invoice.getSublistValue({
                            sublistId: 'item',
                            fieldId: 'custcol_aio_unit_of_measure',
                            line: i
                        }) || 'EA',
                        PurchasePrice: invoice.getSublistValue({
                            sublistId: 'item',
                            fieldId: 'rate',
                            line: i
                        }),
                        ShipQty: invoice.getSublistValue({
                            sublistId: 'item',
                            fieldId: 'quantity',
                            line: i
                        }),
                        ShipQtyUOM: invoice.getSublistValue({
                            sublistId: 'item',
                            fieldId: 'custcol_aio_unit_of_measure',
                            line: i
                        }) || 'EA'
                    };

                    Object.entries(lineElements).forEach(([tag, value]) => {
                        if (value) lineItemXml += `<${tag}>${value}</${tag}>`;
                    });
                    lineItemXml += '</InvoiceLine></LineItem>';
                }

                // Summary
                const summaryXml = `
                    <Summary>
                        <TotalAmount>${invoice.getValue('total') || ''}</TotalAmount>
                        <TotalSalesAmount>${invoice.getValue('subtotal') || ''}</TotalSalesAmount>
                        <TotalTermsDiscountAmount>${invoice.getValue('discounttotal') || ''}</TotalTermsDiscountAmount>
                        <TotalLineItemNumber>${items}</TotalLineItemNumber>
                        <InvoiceAmtDueByTermsDate>${invoice.getValue('amountremaining') || ''}</InvoiceAmtDueByTermsDate>
                    </Summary>`;

                return `<?xml version="1.0" encoding="UTF-8"?>
                    <Invoice>
                        ${headerXml}
                        ${lineItemXml}
                        ${summaryXml}
                    </Invoice>`;
            },

            handleInvoiceCreation: (account, invoice) => {
                try {
                    // Get original order data
                    const orderData = JSON.parse(invoice.getValue('custbody_aio_api_content'));
                    
                    // Create invoice XML
                    const xmlContent = InvoiceProcessor.createInvoiceXml(account, invoice, orderData);
                    
                    // Create file name
                    const fileName = `${CONFIG.INVOICE_PREFIX}${invoice.tranid}.xml`;

                    // Create file
                    const fileId = file.create({
                        name: fileName,
                        fileType: file.Type.XMLDOC,
                        contents: xmlContent,
                        folder: account.info.folder_id
                    }).save();

                    const fileObj = file.load({ id: fileId });
                    const requestBody = fileObj.getContents();

                    // Send to SPS
                    const rsp = core.sps.createTransaction(
                        `transactions/${CONFIG.API_VERSION}/data/in/${fileName}`,
                        account,
                        requestBody
                    );

                    // Update invoice record
                    record.submitFields({
                        type: record.Type.INVOICE,
                        id: invoice.id,
                        values: {
                            custbody_aio_invoice_sent: true,
                            custbody_aio_invoice_response: JSON.stringify(rsp)
                        },
                        options: {
                            enableSourcing: false,
                            ignoreMandatoryFields: true
                        }
                    });

                    log.audit(`Invoice ${invoice.tranid}`, 'Invoice sent successfully');
                    return true;
                } catch (e) {
                    log.error(`Invoice ${invoice.tranid}`, {
                        error: e.message,
                        stack: e.stack
                    });
                    return false;
                }
            }
        };

        const getInputData = () => {
            return search.create({
                type: record.Type.INVOICE,
                filters: [
                    ['mainline', 'is', 'T'],
                    'AND',
                    ['custbody_aio_invoice_sent', 'is', 'F'],
                    'AND',
                    ['custbody_aio_account', 'noneof', '@NONE@']
                ],
                columns: [
                    'tranid',
                    'trandate',
                    'currency',
                    'custbody_aio_bol_number',
                    'custbody_aio_tracking_number',
                    'custbody_aio_ship_date',
                    'custbody_aio_payment_terms',
                    'custbody_aio_contact_info',
                    'custbody_aio_bill_to_address',
                    'custbody_aio_remit_to_address',
                    'custbody_aio_ship_to_address',
                    'custbody_aio_notes',
                    'custbody_aio_tax_info',
                    'custbody_aio_charges_allowances',
                    'custbody_aio_fob_info',
                    'custbody_aio_carrier_alpha_code',
                    'custbody_aio_carrier_routing',
                    'custbody_aio_equipment_desc',
                    'custbody_aio_carrier_equipment',
                    'custbody_aio_transport_method',
                    'custbody_aio_api_content'
                ]
            });
        };

        const map = (context) => {
            const searchResult = JSON.parse(context.value);
            const invoice = record.load({
                type: record.Type.INVOICE,
                id: searchResult.id
            });

            const accountId = invoice.getValue('custbody_aio_account');
            const account = core.sps.getAccountById(accountId);

            if (account && account.info.enable_push_invoice) {
                InvoiceProcessor.handleInvoiceCreation(account, invoice);
            }
        };

        return { getInputData, map };
    });