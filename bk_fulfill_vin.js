/**
 * Amazon Vendor Created Item Fulfillment
 * @NApiVersion 2.1
 * @NScriptType UserEventScript
 * @NModuleScope SameAccount
 * @NAmdConfig /SuiteScripts/Tools/Config/config.json
 */


define(['N/record', 'N/search'],
    function (record, search) {
        function afterSubmit(context) {
            if (context.type === context.UserEventType.CREATE) {
            // if ((context.type === context.UserEventType.CREATE) || (context.type === context.UserEventType.EDIT)){
                try {
                    const vintofulfill = context.newRecord;
                    let po = vintofulfill.getValue("custrecord_c_item_fulfillment_po");
                    let shipStatus= vintofulfill.getValue("custrecord_c_item_fulfillment_status");
                    let flag = vintofulfill.getValue("custrecord_c_item_fulfillment_flag");
                    let customerId = vintofulfill.getValue("custrecord_c_item_fulfillment_customer");
                    createItemFulfillment(po,shipStatus,flag,customerId);
                } catch (e) {
                    log.error("error", e);
                }
            }
        }

        function createItemFulfillment(po, shipStatus, flag, customerId) {
            search.create({
                type: "salesorder",
                filters: [
                    ["type", "anyof", "SalesOrd"],
                    "AND",
                    ["customer.internalidnumber", "equalto", customerId],
                    "AND",
                    ["mainline", "is", "T"],
                    "AND",
                    ["numbertext", "is", po]
                ],
                columns: [
                    search.createColumn({ name: "internalid", label: "Internal ID" }),
                    search.createColumn({ name: "tranid", label: "Document Number" }),
                    search.createColumn({ name: "location", label: "Location" })
                ]
            }).run().each(function (result) {
                let soId = result.id;
                let locationId = result.getValue({ name: "location", label: "Location" });
                log.debug("soId", soId);
        
                // Transform Sales Order into Item Fulfillment
                let itemFillmentRec = record.transform({
                    fromType: record.Type.SALES_ORDER,
                    fromId: soId,
                    toType: record.Type.ITEM_FULFILLMENT
                });
        
                // Set the shipping status based on input
                switch (shipStatus) {
                    case "Picked":
                        shipStatus = "A";
                        break;
                    case "Packed":
                        shipStatus = "B";
                        break;
                    case "Shipped":
                        shipStatus = "C";
                        break;
                    default:
                        break;
                }
                itemFillmentRec.setValue("shipstatus", shipStatus);
        
                // Loop through each line item and assign inventory details
                let lineCount = itemFillmentRec.getLineCount({ sublistId: 'item' });
                for (let i = 0; i < lineCount; i++) {
                    let skuId = itemFillmentRec.getSublistValue({
                        sublistId: 'item',
                        fieldId: 'item',
                        line: i
                    });
        
                    // Access the inventory detail subrecord
                    let itemFillDetail = itemFillmentRec.getSublistSubrecord({
                        sublistId: 'item',
                        line: i,
                        fieldId: 'inventorydetail'
                    });
        
                    // Check if the flag is 'Random'
                    if (flag === "Random") {
                        // Call the function to get a random serial/lot number
                        itemFillDetail.setSublistValue({
                            sublistId: 'inventoryassignment',
                            line: i,
                            fieldId: 'issueinventorynumber',
                            value: getRandomInventoryNumber(skuId, locationId)
                        });
                    } else {        
                        // Log and assign the VIN/Serial as string
                        log.debug('flag', flag);
        
                        itemFillDetail.setSublistValue({
                            sublistId: 'inventoryassignment',
                            line: i,
                            fieldId: 'issueinventorynumber',
                            value: getInventoryNumberBySerial(flag,skuId,locationId)
                        });
                    }
        
                    // Set the status of the item to 'Good'
                    itemFillDetail.setSublistValue({
                        sublistId: 'inventoryassignment',
                        line: i,
                        fieldId: 'status',
                        value: 1 // 'Good' status
                    });
                }
        
                // Save the Item Fulfillment record
                let ifId = itemFillmentRec.save();
                log.debug("success", ifId);
            });
        }
        

        /**
         * 查询随机的SERIAL/LOT NUMBER
         * @param {*} skuId 
         * @param {*} locationId 
         * @returns 
         */


        function getInventoryNumberBySerial(serialNumber, skuId, locationId) {
            let inventoryNumberId = null; // Default to null if not found
        
            try {
                let searchResult = search.create({
                    type: "inventorynumber",
                    filters: [
                        ["inventorynumber", "is", serialNumber], // Match by serial/lot number
                        "AND", ["item", "anyof", skuId], // Ensure it belongs to the item
                        "AND", ["location", "anyof", locationId], // Ensure it's available in the location
                        "AND", ["quantityavailable", "greaterthan", "0"] // Ensure quantity is available
                    ],
                    columns: [
                        search.createColumn({ name: "internalid" }), // Fetch internal ID
                        search.createColumn({ name: "inventorynumber" }) // Fetch VIN/Serial (for logging)
                    ]
                });
        
                // Run the search and get the first matching result
                searchResult.run().each(function (result) {
                    inventoryNumberId = result.getValue({ name: "internalid" }); // Get internal ID
                    log.debug("Found Inventory Number", result.getValue({ name: "inventorynumber" }));
                    return false; // Stop after the first match
                });
        
                if (!inventoryNumberId) {
                    log.error("Inventory Number Not Found", `Serial: ${serialNumber} not found for item ${skuId} in location ${locationId}`);
                }
            } catch (e) {
                log.error("Search Error", `Error searching for serial number ${serialNumber}: ${e.message}`);
            }
        
            return inventoryNumberId;
        }


        function getRandomInventoryNumber(skuId,locationId){
            let inventoryNumberId="";
            search.create({
                type: "inventorynumber",
                filters:
                [
                   ["item","anyof",skuId], 
                   "AND", 
                   ["location","anyof",locationId], 
                   "AND", 
                   ["quantityavailable","greaterthan","0"]
                ],
                columns:
                [
                   search.createColumn({name: "inventorynumber", label: "Number"}),
                   search.createColumn({name: "item", label: "Item"}),
                   search.createColumn({name: "location", label: "Location"}),
                   search.createColumn({name: "quantityonhand", label: "On Hand"}),
                   search.createColumn({name: "quantityavailable", label: "Available"}),
                   search.createColumn({name: "isonhand", label: "Is On Hand"})
                ]
             }).run().each(function(result){
                inventoryNumberId=result.id;
             });
             log.debug("inventoryNumberId",inventoryNumberId);
             return inventoryNumberId;
        }
        
        
    });