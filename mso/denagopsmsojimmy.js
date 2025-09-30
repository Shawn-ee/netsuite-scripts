/**
 * @NApiVersion 2.1
 * @NScriptType UserEventScript
 * MSO Denago Powersports Format 1
 */
define([], () => {
    const beforeLoad = (context) => {
        const { type, newRecord, form } = context;

        if (type !== context.UserEventType.VIEW) return;
        const subsidiaryId = newRecord.getValue({ fieldId: 'subsidiary' });
        if (String(subsidiaryId) === '12') {
            form.clientScriptModulePath = './print_mso_denago_powersports_format1_cs.js'; 
            form.addButton({
                id: 'custpage_print_mso_denago_powersports_format1',
                label: 'Print Denago PS MSO - Format 1',
                functionName: `printDenagoPS_MSO_Format1("${newRecord.id}")`
            });
        }
    };

    return { beforeLoad };
});
