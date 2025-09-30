/**
 * @NApiVersion 2.x
 * @NScriptType ScheduledScript
 */
define(['N/record', 'N/file', 'N/runtime'], function(record, file, runtime) {
    function execute(context) {
        try {
            // Load the CSV file from the File Cabinet
            var fileId = 12345; // Replace with your uploaded file's Internal ID
            var csvFile = file.load({ id: fileId });

            // Read the file contents
            var fileContents = csvFile.getContents();
            var rows = fileContents.split(/\r?\n/); // Split into lines

            // Loop through each row (skip header)
            for (var i = 1; i < rows.length; i++) {
                var columns = rows[i].split(','); // Split columns by comma

                if (columns.length < 3) continue; // Skip empty lines

                var customerId = columns[0].trim(); // Customer Internal ID
                var depositDate = columns[1].trim(); // Deposit Date (YYYY-MM-DD)
                var amount = parseFloat(columns[2].trim()); // Deposit Amount
                var accountId = columns[3].trim(); // Bank Account Internal ID

                // Create a new Customer Deposit record
                var depositRecord = record.create({
                    type: record.Type.CUSTOMER_DEPOSIT,
                    isDynamic: true
                });

                depositRecord.setValue({ fieldId: 'customer', value: customerId });
                depositRecord.setValue({ fieldId: 'trandate', value: depositDate });
                depositRecord.setValue({ fieldId: 'payment', value: amount });
                depositRecord.setValue({ fieldId: 'account', value: accountId });

                var depositId = depositRecord.save();
                log.debug('Customer Deposit Created', 'ID: ' + depositId);
            }
        } catch (e) {
            log.error('Error Processing File', e);
        }
    }
    return { execute: execute };
});
