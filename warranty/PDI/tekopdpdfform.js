/**
 * @NApiVersion 2.1
 * @NScriptType Suitelet
 */
define(['N/render', 'N/record', 'N/runtime'], (render, record, runtime) => {

    const escapeXml = (v) => {
        if (v === null || v === undefined) return '';
        return String(v)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&apos;');
    };

    const onRequest = (context) => {
        try {
            const toId = context.request.parameters.toid;
            const toRec = record.load({ type: record.Type.TRANSFER_ORDER, id: toId });

            const tranId = escapeXml(toRec.getValue('tranid'));
            const userObj = runtime.getCurrentUser();
            const userName = escapeXml(userObj.name);

            const today = new Date();
            const formattedDate = (today.getMonth()+1) + '/' + today.getDate() + '/' + today.getFullYear();
            const reportDate = escapeXml(formattedDate);

            let vinData = []; // store objects {vin, itemName}
            const lineCount = toRec.getLineCount({ sublistId: 'item' });

            for (let i = 0; i < lineCount; i++) {
                const itemName = escapeXml(toRec.getSublistText({ sublistId: 'item', fieldId: 'item', line: i }));

                const invDetailSubrec = toRec.getSublistSubrecord({
                    sublistId: 'item',
                    fieldId: 'inventorydetail',
                    line: i
                });

                if (invDetailSubrec) {
                    const invCount = invDetailSubrec.getLineCount({ sublistId: 'inventoryassignment' });
                    for (let j = 0; j < invCount; j++) {
                        const invId = invDetailSubrec.getSublistValue({
                            sublistId: 'inventoryassignment',
                            fieldId: 'issueinventorynumber',
                            line: j
                        });
                        if (invId) {
                            const invRec = record.load({
                                type: record.Type.INVENTORY_NUMBER,
                                id: invId
                            });
                            const vin = invRec.getValue('inventorynumber');
                            if (vin) {
                                vinData.push({
                                    vin: escapeXml(vin),
                                    itemName: itemName
                                });
                            }
                        }
                    }
                }
            }

            log.debug('VINs collected', vinData);

            // Checklist rows
            const rows = [
                ["General Appearance","Body panels free of dents, cracks, or scratches"],
                ["General Appearance","Paint finish uniform"],
                ["General Appearance","Logos/decals applied correctly"],
                ["General Appearance","Seat upholstery free of damage"],
                ["General Appearance","Roof installed securely"],
                ["General Appearance","Floor mats fitted properly"],
                ["Frame & Chassis","Welds smooth and continuous"],
                ["Frame & Chassis","Chassis free from rust/warping"],
                ["Frame & Chassis","Suspension installed correctly"],
                ["Frame & Chassis","Ground clearance matches spec"],
                ["Electrical System","Battery type and rating correct"],
                ["Electrical System","Battery securely mounted"],
                ["Electrical System","Charger functions properly"],
                ["Electrical System","Wiring insulated and routed"],
                ["Electrical System","Main power switch operational"],
                ["Electrical System","Fuses/circuit breakers correct"],
                ["Lighting & Accessories","Headlights, tail lights functional"],
                ["Lighting & Accessories","Horn, reverse buzzer operational"],
                ["Lighting & Accessories","Ambient/custom lighting works"],
                ["Lighting & Accessories","USB/Bluetooth/screen functional"],
                ["Steering & Controls","Steering wheel aligned"],
                ["Steering & Controls","No excessive play in steering"],
                ["Steering & Controls","Accelerator pedal smooth"],
                ["Steering & Controls","Brake pedal responsive"],
                ["Steering & Controls","Parking brake engages properly"],
                ["Braking System","Brake fluid level correct"],
                ["Braking System","Brake pads/shoes normal wear"],
                ["Braking System","Cables/lines secure"],
                ["Drive & Powertrain","Motor securely mounted"],
                ["Drive & Powertrain","Transmission free of leaks"],
                ["Drive & Powertrain","Gear engagement smooth"],
                ["Drive & Powertrain","Top speed matches spec"],
                ["Drive & Powertrain","Acceleration smooth"],
                ["Tires & Wheels","Correct tire size installed"],
                ["Tires & Wheels","Lug nuts torqued"],
                ["Tires & Wheels","Tire pressure correct"],
                ["Tires & Wheels","Wheels free of damage"],
                ["Safety Features","Seat belts functional"],
                ["Safety Features","Windshield secure/no cracks"],
                ["Safety Features","Mirrors adjusted and secure"],
                ["Safety Features","VIN plate affixed"],
                ["Safety Features","Safety decals visible"],
                ["Road Test","Smooth start/acceleration"],
                ["Road Test","No abnormal noises/vibrations"],
                ["Road Test","Steering responsive/stable"],
                ["Road Test","Turning radius matches spec"],
                ["Road Test","Reverse gear functional"],
                ["Final Documentation","Owner’s manual and charger provided"],
                ["Final Documentation","QC inspector sign-off/date"]
            ];

            // Build PDF root
            let pdfXml = `<pdf margin="0px 20px 20px 20px">`;

            vinData.forEach(({ vin, itemName }) => {
                // Checklist page
                pdfXml += `
                <page>
                    <head>
                        <style>
                            body { font-family: Arial, sans-serif; font-size: 11px; }
                            table { width: 100%; border-collapse: collapse; font-size: 11px; }
                            th, td { border: 1px solid #333; padding: 4px; }
                            th { background: #e3e3e3; }
                        </style>
                    </head>
                    <body>
                        <table style="width:100%; border:0; margin-bottom:8px;">
                        <tr>
                            <!-- Title row centered -->
                            <td style="border:0; text-align:center; font-size:22px; font-weight:bold; padding-bottom:6px;">
                            TEKO PDI Checklist
                            </td>
                        </tr>
                        <tr>
                            <!-- Meta info row right aligned -->
                            <td style="border:0; text-align:right; font-size:11px;">
                            <b>Date:</b> ${reportDate} &#160;&#160;
                            <b>Transfer Order:</b> ${tranId} &#160;&#160;
                            <b>Generated By:</b> ${userName} &#160;&#160;
                            <b>Item:</b> ${itemName} &#160;&#160;
                            <b>VIN:</b> ${vin}
                            </td>
                        </tr>
                        </table>


                        <table style="width:100%; border-collapse: collapse; font-size:11px;">
                            <tr>
                                <th style="width:18%;">Section</th>
                                <th style="width:42%;">Inspection Item</th>
                                <th style="width:8%;">Pass</th>
                                <th style="width:8%;">Fail</th>
                                <th style="width:24%;">Notes</th>
                            </tr>`;

                rows.forEach(([section, item]) => {
                    pdfXml += `
                            <tr>
                                <td>${escapeXml(section)}</td>
                                <td>${escapeXml(item)}</td>
                                <td>&#9633;</td>
                                <td>&#9633;</td>
                                <td></td>
                            </tr>`;
                });

                // Barcode + Notes section
                pdfXml += `
                        </table>

                        <br/><br/>
                        <table style="width:100%; border:0; margin-top:20px;">
                        <tr>
                            <td style="border:0; text-align:center; padding-top:8px; width:50%;">
                            <barcode codetype="code128" showtext="true" bar-width="1" bar-height="40" value="${itemName}"/>
                            </td>
                            <td style="border:0; text-align:center; padding-top:8px; width:50%;">
                            <barcode codetype="code128" showtext="true" bar-width="1" bar-height="40" value="${vin}"/>
                            </td>
                        </tr>
                        </table>

                     
                        <br/><br/>
                        <div style="font-size:12px; margin-top:20px;">
                        <b>Inspection Notes:</b>
                        </div>


                    </body>
                </page>

                <!-- Second page for notes -->
                <page>
                    <head><style>body { font-family: Arial; font-size:12px; }</style></head>
                    <body></body>
                </page>`;
            });

            pdfXml += `</pdf>`;

            const renderer = render.create();
            renderer.templateContent = pdfXml;
            const pdfFile = renderer.renderAsPdf();
            context.response.writeFile(pdfFile, true);

        } catch (e) {
            log.error('Error rendering PDI Checklist', e);
            context.response.write('Error: ' + e.message);
        }
    };

    return { onRequest };
});
