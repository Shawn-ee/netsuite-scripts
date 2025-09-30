/**
 * @NApiVersion 2.1
 * @NScriptType UserEventScript
 */
define([], () => {
    const beforeLoad = (context) => {
        try {
            if (context.type === context.UserEventType.VIEW) {
                const newRec = context.newRecord;
                const subsidiaryId = newRec.getValue({ fieldId: 'subsidiary' });
                if (subsidiaryId === 19) {
                    const form = context.form;
                    const recId = newRec.id;

                    form.addButton({
                        id: 'custpage_print_pdi',
                        label: 'Print TEKO PDI Checklist',
                        functionName: 'printPDI'
                    });
                    form.clientScriptModulePath = 'SuiteScripts/shawn/Teko PDI/tekopdiclient.js';
                }
            }
        } catch (e) {
            log.error('Error in beforeLoad', e);
        }
    };

    return { beforeLoad };
});
