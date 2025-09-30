/**
 * @NApiVersion 2.1
 * @NScriptType ScheduledScript
 */
define(['N/search', 'N/record'], function (search, record) {

    const MAX_SIZE = 100;
    function execute(context) {
        let getData = (id, count) => {
            let soList = [], maxCount = 4000;
            search.load({ id }).run().each(el => {
                let so_id = el.getValue(el.columns[0])
                let so = soList.find(s => s.so_id == so_id)
                if (!so) {
                    soList.push({ so_id })
                    count++;
                }
                if (count >= MAX_SIZE) return false;
                return --maxCount;
            });
            return soList;
        }
        try {
            let soList = [];
            [
                'customsearch_autofulfill_wm_gt_mp_wfs',
                'customsearch_autofulfill_wm_hb_mp_wfs',
                'customsearch_autofulfill_wm_gt_mp_wfs_2',
                'customsearch_autofulfill_wm_hb_mp_wfs_2'
            ].forEach(searchId => {
                if(soList.length <= MAX_SIZE) {
                    soList = soList.concat(getData(searchId, soList.length))
                } 
            })
            soList = soList.slice(0, MAX_SIZE)
            log.debug('soList', soList)
            soList.forEach(so => {
                try {
                    let rec = record.transform({
                        fromType: record.Type.SALES_ORDER,
                        fromId: so.so_id,
                        toType: record.Type.ITEM_FULFILLMENT,
                        defaultValues: { inventorylocation: 121 }
                    });
                    rec.setValue('shipstatus', 'C');
                    let inventoryObj = {}
                    for (let i = 0; i < rec.getLineCount('item'); i++) {
                        let itemId = rec.getSublistValue("item", "item", i);
                        let quantity = rec.getSublistValue('item', 'quantityremaining', i);
                        let location = rec.getSublistValue("item", "location", i);
                        var lineId = rec.getSublistValue("item", "line", i);
                        rec.setSublistValue('item', 'quantity', i, quantity)
                        try {
                            let itemObj = search.lookupFields({
                                type: 'item',
                                id: itemId,
                                columns: [
                                    'isserialitem'
                                ]
                            })
                            if (itemObj.isserialitem) {
                                let maxCount = quantity
                                search.create({
                                    type: 'inventorynumber',  // 查询的类型是批次号
                                    filters: [
                                        ['location', 'anyof', location],
                                        'AND',
                                        ['item', 'anyof', itemId],
                                        'AND',
                                        ['quantityonhand', 'greaterthan', '0']
                                    ],
                                    columns: [
                                        'inventorynumber',
                                        'item',
                                        'quantityonhand',
                                        'location'
                                    ]
                                }).run().each(el => {
                                    let v = {
                                        id: el.id,
                                        name: el.getValue('inventorynumber'),
                                        item: el.getValue('item'),
                                        quantityonhand: el.getValue('quantityonhand')
                                    }
                                    if (!inventoryObj[lineId]) inventoryObj[lineId] = []
                                    inventoryObj[lineId].push(v)
                                    return --maxCount
                                })
                            }
                        } catch (e) {
                        }
                    }
                    if (Object.keys(inventoryObj).length) {
                        for (let line in inventoryObj) {
                            let index = rec.findSublistLineWithValue('item', 'line', line);
                            let objSubRecord = rec.getSublistSubrecord('item', 'inventorydetail', index);
                            inventoryObj[line].forEach((item, i) => {
                                objSubRecord.setSublistValue('inventoryassignment', 'issueinventorynumber', i, item.id)
                                objSubRecord.setSublistValue('inventoryassignment', 'inventorystatus', i, 1)
                                objSubRecord.setSublistValue('inventoryassignment', 'quantity', i, 1)

                            })
                        }
                    }

                    let full_id = rec.save();

                    log.audit(so.so_id +' || Item Fulfillment Created', 'ID: ' + full_id);
                    let invoice_rec = record.transform({
                        fromType: record.Type.SALES_ORDER,
                        fromId: so.so_id,
                        toType: record.Type.INVOICE
                    });
                    //读取销售订单上的税填充到发票上
                    try {
                        let so_rec = record.load({
                            type: record.Type.SALES_ORDER,
                            id: so.so_id,
                        });
                        for (let i = 0; i < invoice_rec.getLineCount("item"); i++) {
                            let line = invoice_rec.getSublistValue("item", "line", i);
                            let index = so_rec.findSublistLineWithValue("item", "line", line);
                            if (index == -1) continue;
                            let item_tax = so_rec.getSublistValue("item", "tax1amt", index);
                            invoice_rec.setSublistValue("item", "tax1amt", i, item_tax);
                        }
                    } catch (e1) {
                        log.error("税设置失败! error: " + JSON.stringify(e1));
                    }
                    let invoice_id = invoice_rec.save();
                    log.audit(so.so_id +' || Invoice Created', 'ID: ' + invoice_id);
                } catch (error) {
                    log.error('err', error)
                }
            })
        } catch (e) {
            log.error('Error Creating Item Fulfillment', e.message);
        }
    }

    return {
        execute: execute
    };
});
