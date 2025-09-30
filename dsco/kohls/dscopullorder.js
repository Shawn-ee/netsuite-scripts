/**
 * @NApiVersion 2.1
 * @NScriptType ScheduledScript
 */

define(['N/https', 'N/file', 'N/search', 'N/log'], (https, file, search, log) => {

    const AUTH_TOKEN = 'Bearer 2f96c998-349e-498d-822e-2301a7bfa724';
    const DEST_FOLDER_ID = 14134;
    const ARCHIVE_FOLDER_ID = 14253;

    function formatDate(dateObj) {
        const year = dateObj.getFullYear();
        const month = ('0' + (dateObj.getMonth() + 1)).slice(-2);
        const day = ('0' + dateObj.getDate()).slice(-2);
        return `${year}-${month}-${day}`;
    }

    function getDynamicApiUrl() {
        const today = new Date();

        const yesterday = new Date(today);
        yesterday.setDate(today.getDate() - 1);

        const tomorrow = new Date(today);
        tomorrow.setDate(today.getDate() + 1);

        const startDate = formatDate(yesterday);
        const endDate = formatDate(tomorrow);

        return `https://api.dsco.io/api/v3/order/page?ordersCreatedSince=${startDate}&until=${endDate}&status=shipment_pending`;
    }

    function execute(context) {
        try {
            const API_URL = getDynamicApiUrl();
            log.audit('DSCO API URL', API_URL);

            const response = https.get({
                url: API_URL,
                headers: {
                    'Authorization': AUTH_TOKEN,
                    'Content-Type': 'application/json'
                }
            });

            if (response.code !== 200) {
                log.error('API Request Failed', response.body);
                return;
            }

            const data = JSON.parse(response.body);
            const orders = data.orders || [];

            for (let order of orders) {
                const orderId = order.poNumber;
                const fileName = `${orderId}.json`;

                const existingFileSearch = search.create({
                    type: search.Type.FOLDER,
                    filters: [
                        ['file.folder', 'anyof', [DEST_FOLDER_ID, ARCHIVE_FOLDER_ID]],
                        'AND',
                        ['file.name', 'is', fileName]
                    ],
                    columns: ['file.internalid']
                });
                
                let fileExists = false;
                
                existingFileSearch.run().each(() => {
                    fileExists = true;
                    return false; // stop after first match
                });
                
                if (fileExists) {
                    log.audit('Duplicate Skipped', fileName);
                    continue;
                }

                const orderFile = file.create({
                    name: fileName,
                    fileType: file.Type.JSON,
                    contents: JSON.stringify(order, null, 2),
                    folder: DEST_FOLDER_ID,
                    encoding: file.Encoding.UTF8
                });

                const fileId = orderFile.save();
                log.audit('Order Saved', `File ID: ${fileId} for Order: ${orderId}`);
            }

        } catch (e) {
            log.error('Scheduled Script Error', e);
        }
    }

    return {
        execute: execute
    };
});
