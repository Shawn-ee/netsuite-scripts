/**
 *@NApiVersion 2.x
 *@NScriptType ScheduledScript
 */
define(["N/https", "N/search", "N/record", "N/log"], function (https, search, record, log) {
  function execute(context) {
    var savedSearchForFraud = search.load({
      id: "1583",
    });

    var resultSet = savedSearchForFraud.run();
    var resultsBatch = resultSet.getRange({
      start: 0,
      end: 1000,
    });

    if (resultsBatch.length === 0) {
      log.audit("No Fraud Orders", "No records returned from saved search.");
      return;
    }
    log.debug("Filtered Orders", resultsBatch);

    savedSearchForFraud.run().each(function (result) {
      try {
        const orderId = result.id;
        const orderNumber = result.getValue("otherrefnum"); // use PO/Check number

        if (!orderNumber) {
          log.error("Missing orderNumber", "Order ID: " + orderId + " has no otherrefnum");
          return true; // skip this result
        }

        log.debug("Processing Order", "NS Order ID: " + orderId + ", Shopify Order #: " + orderNumber);

        closeNSOrder(orderId);
        addCloseTagInShopify(orderNumber);

      } catch (e) {
        log.error("Error processing order", e.message);
      }

      return true;
    });
  }

  function closeNSOrder(id) {
    try {
      var currentRecord = record.load({
        type: record.Type.SALES_ORDER,
        id: id,
      });

      const count = currentRecord.getLineCount({ sublistId: "item" });

      for (var i = 0; i < count; i++) {
        currentRecord.setSublistValue({
          sublistId: "item",
          fieldId: "isclosed",
          line: i,
          value: true,
        });
      }

      currentRecord.setValue({
        fieldId: "custbodysocustom_cancellation_reason",
        value: 6,
      });

      currentRecord.save();
      log.audit("Order Closed", "Sales Order ID " + id + " closed in NetSuite");
    } catch (e) {
      log.error("Error Closing NS Order", "Order ID: " + id + " - " + e.message);
    }
  }

  function addCloseTagInShopify(orderNumber) {
    try {
      var response = https.get({
        url:
          "https://gotrax-dev.myshopify.com/admin/api/2023-01/orders.json?name=" +
          encodeURIComponent(orderNumber) +
          "&status=any",
        headers: {
          "Content-Type": "application/json",
          "X-Shopify-Access-Token": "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",
        },
      });

      var returnData = JSON.parse(response.body);

      if (!returnData.orders || returnData.orders.length === 0) {
        log.error("Shopify Order Not Found", "Order number: " + orderNumber);
        return;
      }

      var orderId = returnData.orders[0].id;
      var tags = returnData.orders[0].tags || "";
      var currentTags = tags.split(",").map(function (t) {
        return t.trim();
      });

      if (currentTags.indexOf("Closed in NS") === -1) {
        currentTags.push("Closed in NS");
      }

      var updatedTags = currentTags.join(", ");

      https.put({
        url:
          "https://gotrax-dev.myshopify.com/admin/api/2023-01/orders/" +
          orderId +
          ".json",
        headers: {
          "Content-Type": "application/json",
          "X-Shopify-Access-Token": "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",
        },
        body: JSON.stringify({
          order: {
            id: orderId,
            tags: updatedTags,
          },
        }),
      });

      log.audit("Shopify Tag Updated", "Order #" + orderNumber + " tagged as 'Closed in NS'");
    } catch (e) {
      log.error("Error Updating Shopify Order", "Order #: " + orderNumber + " - " + e.message);
    }
  }

  return {
    execute: execute,
  };
});
