/**
 * @NApiVersion 2.1
 * @NModuleScope SameAccount
 */

define(['N/https', 'N/log'], (https, log) => {

    /**
     * Retrieves a new access token using the refresh token grant.
     * @returns {string} access token
     */
    function getToken() {
        try {
            const CLIENT_ID = '8tzbuk2LDsYdddj4OTEcYerBTUOXdedQ';
            const CLIENT_SECRET = 'tLgB70BUcsKGUQXokjk721aEQhrL8W6zSqDL-64cmSyf6ttfysw5mv2RdJfXAp_J';
            const REFRESH_TOKEN = '6GkDKmIm96S76lJ31vAkf3uxsghx9T5bDeNUduaXMR7UE';
            const TOKEN_URL = 'https://auth.spscommerce.com/oauth/token';

            const requestBody = JSON.stringify({
                grant_type: 'refresh_token',
                client_id: CLIENT_ID,
                client_secret: CLIENT_SECRET,
                refresh_token: REFRESH_TOKEN
            });

            const response = https.post({
                url: TOKEN_URL,
                body: requestBody,
                headers: {
                    'Content-Type': 'application/json'
                }
            });

            log.debug('SPS Auth Raw Response', response.body);

            const json = JSON.parse(response.body);
            if (!json.access_token) {
                throw new Error('Access token not found in response');
            }

            return json.access_token;
        } catch (e) {
            log.error('getToken() Error', e);
            throw e;
        }
    }

    return {
        getToken
    };
});
