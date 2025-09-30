/**
 * @NApiVersion 2.1
 * @NScriptType ScheduledScript
 */
define(['N/record', 'N/log'], (record, log) => {
    const ITEM_ID = 10; 
    const ADJUSTMENTS = [
        { invoiceId: 1907800, diff: -66.55 },
        { invoiceId: 1908170, diff: -1687.62 },
        { invoiceId: 1908182, diff: -1549.6 },
        { invoiceId: 1908183, diff: -1516.55 },
        { invoiceId: 1907828, diff: -143.43 },
        { invoiceId: 1907743, diff: -66.55 },
        { invoiceId: 1907783, diff: -66.55 },
        { invoiceId: 1907827, diff: -71.73 },
        { invoiceId: 1907837, diff: -12 },
        { invoiceId: 1907840, diff: -143.43 },
        { invoiceId: 1907735, diff: -133.1 },
        { invoiceId: 1907742, diff: -133.1 },
        { invoiceId: 1907736, diff: -743.91 },
        { invoiceId: 1907734, diff: -1394.82 },
        { invoiceId: 1907733, diff: -232.47 },
        { invoiceId: 1907749, diff: -232.47 },
        { invoiceId: 1907747, diff: -929.88 },
        { invoiceId: 1907813, diff: -143.43 },
        { invoiceId: 1907848, diff: -71.73 },
        { invoiceId: 1907737, diff: -133.1 },
        { invoiceId: 1907795, diff: -133.1 },
        { invoiceId: 900803, diff: -38514.92 },
        { invoiceId: 1907746, diff: -2742.62 },
        { invoiceId: 1907758, diff: -246.11 },
        { invoiceId: 1908153, diff: -3214.27 },
        { invoiceId: 1908158, diff: -1855.16 },
        { invoiceId: 1908179, diff: -3659.69 },
        { invoiceId: 1908177, diff: -1699.19 },
        { invoiceId: 1908181, diff: -4720.52 },
        { invoiceId: 1907847, diff: -3849.55 },
        { invoiceId: 900597, diff: -1441.74 },
        { invoiceId: 1907748, diff: -322.69 },
        { invoiceId: 1907761, diff: -266.77 },
        { invoiceId: 1908155, diff: -1771.12 },
        { invoiceId: 1908157, diff: -1263.66 },
        { invoiceId: 1908164, diff: -2150.34 },
        { invoiceId: 1907818, diff: -98.41 },
        { invoiceId: 1908178, diff: -1391.01 },
        { invoiceId: 899797, diff: -2035.13 },
        { invoiceId: 1907729, diff: -2916 },
        { invoiceId: 1907730, diff: -436.5 },
        { invoiceId: 1907731, diff: -2916 },
        { invoiceId: 1907732, diff: -945 },
        { invoiceId: 1907738, diff: -30.67 },
        { invoiceId: 1907727, diff: -2540.9 },
        { invoiceId: 1908148, diff: -50.12 },
        { invoiceId: 1907728, diff: -260.04 },
        { invoiceId: 1908149, diff: -56.19 },
        { invoiceId: 1908150, diff: -86.57 },
        { invoiceId: 1907750, diff: -90.95 },
        { invoiceId: 1907740, diff: -1491.66 },
        { invoiceId: 1908151, diff: -86.57 },
        { invoiceId: 1907757, diff: -2733.75 },
        { invoiceId: 1907756, diff: -820.13 },
        { invoiceId: 1907752, diff: -2797.88 },
        { invoiceId: 1907753, diff: -693.27 },
        { invoiceId: 1907755, diff: -2554.79 },
        { invoiceId: 1907754, diff: -972 },
        { invoiceId: 1907762, diff: -2261.96 },
        { invoiceId: 1907775, diff: -1074.01 },
        { invoiceId: 1908152, diff: -60.75 },
        { invoiceId: 1907777, diff: -2927.61 },
        { invoiceId: 1907778, diff: -678.69 },
        { invoiceId: 1908156, diff: -87.08 },
        { invoiceId: 1907780, diff: -2645.01 },
        { invoiceId: 1907781, diff: -1147.46 },
        { invoiceId: 1907790, diff: -3671.15 },
        { invoiceId: 1907791, diff: -1115.85 },
        { invoiceId: 1908161, diff: -12.15 },
        { invoiceId: 1907792, diff: -2813.43 },
        { invoiceId: 1907796, diff: -765.09 },
        { invoiceId: 1908160, diff: -22.78 },
        { invoiceId: 1907793, diff: -2220.52 },
        { invoiceId: 1907794, diff: -1063.42 },
        { invoiceId: 1908162, diff: -68.74 },
        { invoiceId: 1907804, diff: -1790.98 },
        { invoiceId: 1907803, diff: -1679.58 },
        { invoiceId: 1907805, diff: -2083.08 },
        { invoiceId: 1907802, diff: -2282.77 },
        { invoiceId: 1907801, diff: -924.16 },
        { invoiceId: 1908163, diff: -16.71 },
        { invoiceId: 1907810, diff: -2205.96 },
        { invoiceId: 1907811, diff: -1080 },
        { invoiceId: 1908166, diff: -59.23 },
        { invoiceId: 1907820, diff: -2181.91 },
        { invoiceId: 1907821, diff: -1039.03 },
        { invoiceId: 1907822, diff: -2488.21 },
        { invoiceId: 1907830, diff: -782.96 },
        { invoiceId: 1907831, diff: -2011.31 },
        { invoiceId: 1907829, diff: -1338.28 },
        { invoiceId: 1907834, diff: -2141.85 },
        { invoiceId: 1907835, diff: -1106.65 },
        { invoiceId: 1907838, diff: -2264.85 },
        { invoiceId: 1907839, diff: -1080 },
        { invoiceId: 1907843, diff: -2239.53 },
        { invoiceId: 1907844, diff: -1080 },
        { invoiceId: 1907845, diff: -2502.9 },
        { invoiceId: 1907846, diff: -816.6 },
        { invoiceId: 899800, diff: -307.91 },
        { invoiceId: 1907744, diff: -66.55 },
        { invoiceId: 1907759, diff: -66.55 },
        { invoiceId: 1907808, diff: -66.55 },
        { invoiceId: 1907826, diff: -71.73 },
        { invoiceId: 899086, diff: -598.92 },
        { invoiceId: 1907745, diff: -334.56 },
        { invoiceId: 1907760, diff: -63.41 },
        { invoiceId: 1908154, diff: -377 },
        { invoiceId: 1908159, diff: -28.12 },
        { invoiceId: 1908165, diff: -947.71 },
        { invoiceId: 1907816, diff: -150.03 },
        { invoiceId: 1908180, diff: -340.41 },
        { invoiceId: 1908173, diff: -440.33 },
        { invoiceId: 1908176, diff: -261.22 },
        { invoiceId: 1907807, diff: -66.55 },
        { invoiceId: 1907836, diff: -12 },
        { invoiceId: 1977943, diff: -1120.44 },
        { invoiceId: 1977948, diff: -266.48 },
        { invoiceId: 1977961, diff: -326.24 },
        { invoiceId: 1977944, diff: -6 },
        { invoiceId: 1977939, diff: -9 },
        { invoiceId: 1977942, diff: -71.73 },
        { invoiceId: 1977940, diff: -71.73 },
        { invoiceId: 1977949, diff: -3046.48 },
        { invoiceId: 1977962, diff: -2757.13 },
        { invoiceId: 1977963, diff: -1268.77 },
        { invoiceId: 1977937, diff: -2402.19 },
        { invoiceId: 1977938, diff: -767.15 },
        { invoiceId: 1977950, diff: -2443.46 },
        { invoiceId: 1977951, diff: -852.69 },
        { invoiceId: 1977952, diff: -2449.35 },
        { invoiceId: 1977954, diff: -899.28 },
        { invoiceId: 1977957, diff: -1923.42 },
        { invoiceId: 1977960, diff: -1176.75 },
        { invoiceId: 1977955, diff: -2340 },
        { invoiceId: 1977956, diff: -679.06 },
        { invoiceId: 1977958, diff: -2236.33 },
        { invoiceId: 1977959, diff: -1320.64 },
        { invoiceId: 1977941, diff: -499.77 },
        { invoiceId: 1977947, diff: -451.6 },
        { invoiceId: 1977946, diff: -4.5 },
        { invoiceId: 1977945, diff: -6 },
        { invoiceId: 1977953, diff: -10.5 }
      ];
      

    const execute = (context) => {
        ADJUSTMENTS.forEach(adj => {
            try {
                const invoice = record.load({
                    type: record.Type.INVOICE,
                    id: adj.invoiceId,
                    isDynamic: false
                });

                const lineCount = invoice.getLineCount({ sublistId: 'item' });

                invoice.insertLine({ sublistId: 'item', line: lineCount });

                invoice.setSublistValue({
                    sublistId: 'item',
                    fieldId: 'item',
                    line: lineCount,
                    value: ITEM_ID,
                });

                invoice.setSublistValue({
                    sublistId: 'item',
                    fieldId: 'price',
                    line: lineCount,
                    value: -1, // Custom price level
                });

                invoice.setSublistValue({
                    sublistId: 'item',
                    fieldId: 'amount',
                    line: lineCount,
                    value: adj.diff,
                });

                const savedId = invoice.save();
                log.audit('Invoice Updated', `Invoice ${savedId} adjusted by ${adj.diff}`);
            } catch (e) {
                log.error('Failed to update invoice', `Invoice ID: ${adj.invoiceId}, Error: ${e.message}`);
            }
        });
    };

    return { execute };
});
