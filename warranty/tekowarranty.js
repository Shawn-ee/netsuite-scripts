/**
 * @NApiVersion 2.1
 * @NScriptType UserEventScript
 */
define([], () => {
    const beforeLoad = (context) => {
        if (context.type !== context.UserEventType.VIEW) return;

        const form = context.form;
        const rec = context.newRecord;
        const subsidiaryId = rec.getValue({ fieldId: 'subsidiary' });
        if (subsidiaryId !== '19') {
            form.addButton({
                id: 'custpage_create_warranty',
                label: 'Create Warranty',
                functionName: 'createWarranty'
            });

            form.clientScriptModulePath = './warranty_client.js';
        }
    };
    return { beforeLoad };
});
