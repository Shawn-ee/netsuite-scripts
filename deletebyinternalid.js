/**
 * @NApiVersion 2.1
 * @NScriptType ScheduledScript
 */
define(['N/record', 'N/log'], (record, log) => {

    const INTERNAL_IDS_TO_DELETE = [
        1889971, 1893823, 1893825, 1893826, 1893827, 1893829, 1893830, 1893831,
        1893832, 1893833, 1893834, 1893835, 1893837, 1893838, 1893839, 1893840,
        1893841, 1893842, 1893148, 1965655, 1971350, 1971351, 1971352, 1971456,
        1971457, 1971458, 1971461, 1971462, 1971463, 1973135, 1973136, 1973137,
        1973138, 1973139, 1973140, 1973141, 1973142, 1973143, 1973144, 1973145,
        1973146, 1973147, 1973148, 1973347, 1973348
    ];
    

    const execute = (context) => {
        let successCount = 0;
        let failCount = 0;

        INTERNAL_IDS_TO_DELETE.forEach(id => {
            try {
                record.delete({
                    type: record.Type.ITEM_FULFILLMENT, // ✅ Corrected type
                    id: id
                });
                log.audit('Deleted Item Fulfillment', `Successfully deleted ID: ${id}`);
                successCount++;
            } catch (e) {
                log.error('Failed to Delete Item Fulfillment', `ID: ${id} - Error: ${e.message}`);
                failCount++;
            }
        });

        log.audit('Summary', `Deleted: ${successCount}, Failed: ${failCount}`);
    };

    return { execute };
});
