/**
 * @NApiVersion 2.1
 * @NScriptType MapReduceScript
 */

define(['N/record', 'N/runtime', 'N/search', 'N/https', 'N/log'], 
    (record, runtime, search, https, log) => {
        const AccessLicenseNumber = '4DB4773F183B7452'; 
        const UPS_USERNAME = 'Golabs_Inc'; 
        const UPS_PASSWORD = 'Gotrax@2018'; 
        const UPS_BASE_URL = 'https://onlinetools.ups.com/track/v1/details/';

        const getInputData = () => {
            let orders = [];
            try {
            
                let searchPage = search.load({ id: 'customsearch_so_pb_amz_df_2_2' });
                let { count, fetch } = searchPage.runPaged({ pageSize: 1000 });

                for (let index = 0; index < Math.ceil(count / 1000); index++) {
                    fetch({ index }).data.forEach(el => {
                        orders.push({
                            id: el.id,
                            trackinNumber: el.getValue(el.columns[1]), 
                            soid:el.getValue(el.columns[2])
                        });
                    });
                }
                log.debug('trackin',trackinNumber);
            } catch (error) {
                log.error('Error in getInputData', error);
            }

            log.debug('Filtered Orders Count', orders.length);
            log.debug('Filtered Orders', orders);
            return orders;
        };

        const map = (cxt) => {
            let v = JSON.parse(cxt.value);
            cxt.write(v.id, v);
        };

        const reduce = (cxt) => {
            try {
                let v = JSON.parse(cxt.values[0]); 
                const trackingNumber = v.trackinNumber;

                if (!trackingNumber) {
                    log.error('Missing Tracking Number', `Sales Order ID: ${v.id}`);
                    return;
                }

                // Fetch tracking data from UPS API
                const trackingData = fetchTrackingDataFromUPS(trackingNumber);
                trackinStatus = trackingData.status+" "+trackingData.deliveryDate;

                if (!trackingData) {
                    log.error('Failed to Fetch Tracking Data', `Tracking Number: ${trackingNumber}`);
                    return;
                }

                try {
                    record.submitFields({
                        type: 'itemfulfillment',
                        id: v.id,
                        values: {
                            custbodytracking_status: trackinStatus, 
                            // custbody_ups_delivery_date: trackingData.deliveryDate, 
                        }
                    });
                    record.submitFields({
                        type: 'salesorder',
                        id: v.soid,
                        values: {
                            custbodytracking_status: trackinStatus
                        }
                    });
                    log.audit('Updated fulfillment', `ID: ${v.id}, Tracking Data: ${JSON.stringify(trackingData)}`);
                } catch (updateError) {
                    log.error('Error Updating fulfillment', updateError);
                }
            } catch (error) {
                log.error('Error in Reduce Function', error);
            }
        };

        const fetchTrackingDataFromUPS = (trackingNumber) => {
            try {

                const headers = {
                    'Content-Type': 'application/json',
                    'AccessLicenseNumber': AccessLicenseNumber, 
                    'Username': UPS_USERNAME,
                    'password': UPS_PASSWORD,
                };
        
                const response = https.request({
                    method: https.Method.GET,
                    url: `${UPS_BASE_URL}${trackingNumber}`,
                    headers: headers,
                });
        
                if (response.code === 200) {
                    const data = JSON.parse(response.body);
                    log.debug('UPS API Response', data);
                    
                    // Extract tracking details
                    const shipment = data.trackResponse.shipment[0];
                    const latestActivity = shipment.package[0].activity[0]; // Latest status update
                    const deliveryDateObj = shipment.package[0].deliveryDate.find(d => d.type === 'DEL'); // Delivery date of type 'DEL'
                    
                    return {
                        status: latestActivity.status.description, // Status description
                        deliveryDate: deliveryDateObj ? deliveryDateObj.date : null, // Delivery date if available
                        receivedBy: shipment.package[0].deliveryInformation?.receivedBy || null, // Receiver's name
                        location: shipment.package[0].deliveryInformation?.location || null, // Delivery location
                    };
                    
                } else {
                    log.error('UPS API Error', `Code: ${response.code}, Body: ${response.body}`);
                    return null;
                }
            } catch (error) {
                log.error('Error Fetching UPS Tracking Data', error);
                return null;
            }
        };
        
        /**
         * Encodes a string in Base64
         * @param {string} str - The string to encode
         * @returns {string} - The Base64-encoded string
         */
        const encodeBase64 = (str) => {
            return Buffer.from(str).toString('base64');
        };
        
        
        return { getInputData, map, reduce };
    });
