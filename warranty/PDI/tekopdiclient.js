/**
 * @NApiVersion 2.1
 * @NScriptType ClientScript
 */
define(['N/currentRecord'], (currentRecord) => {

    // This function is called by the UE button
    function printPDI() {
        const rec = currentRecord.get();
        const recId = rec.id;

        if (!recId) {
            alert('No Transfer Order ID found.');
            return;
        }

        // Call Suitelet to generate PDF
        
        const url = url.resolveScript({
            scriptId: 'customscript2210',       // your Suitelet script ID
            deploymentId: 'customdeploy1',   // your Suitelet deploy ID
            params: { toid: recId }
        });
        window.open(url, '_blank');
    }

    // Must return an object with at least one function
    return {
        printPDI,   // for the UE button
        pageInit: () => {}  // dummy entry point to satisfy NetSuite
    };
});
