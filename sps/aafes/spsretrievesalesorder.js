/**
 * @NApiVersion 2.1
 * @NScriptType ScheduledScript
 * @NModuleScope SameAccount
 */

define(['N/https', 'N/log', 'N/file', 'N/encode', 'SuiteScripts/shawn/SPS/auth/gettoken'], 
  (https, log, file, encode, getTokenLib) => {
      function execute(context) {
          let savedFileNames = [];
          try {
              const ACCESS_TOKEN = getTokenLib.getToken();
              const BASE_URL = 'https://api.spscommerce.com/transactions/v5';
              const DIRECTORY_PATH = 'data/out/Aafes/';
              const FULL_URL = `${BASE_URL}/${DIRECTORY_PATH}`;
              const listResponse = https.get({
                  url: FULL_URL,
                  headers: {
                      'Authorization': `Bearer ${ACCESS_TOKEN}`,
                      'Accept': 'application/json'
                  }
              });
              const filesJson = JSON.parse(listResponse.body);
  
              if (!filesJson || !filesJson.results || filesJson.results.length === 0) {
                  log.audit('No Files', '✅ No files found in the SPS directory.');
                  return;
              }
  
              for (let fileEntry of filesJson.results) {
                  const fileUrl = fileEntry.url;
                  const path = fileEntry.path;
                  let fileName = path.split('/').pop();

                  if (!fileName.toLowerCase().endsWith('.xml')) {
                      const nameWithoutExt = fileName.includes('.') ? fileName.substring(0, fileName.lastIndexOf('.')) : fileName;
                      fileName = nameWithoutExt + '.xml';
                  }
  
                  const fileContentResponse = https.get({
                      url: fileUrl,
                      headers: {
                          'Authorization': `Bearer ${ACCESS_TOKEN}`,
                          'Accept': '*/*'
                      }
                  });
  
                  const decodedContent = encode.convert({
                      string: fileContentResponse.body,
                      inputEncoding: encode.Encoding.BASE_64,
                      outputEncoding: encode.Encoding.UTF_8
                  });
  
                  const fileObj = file.create({
                      name: fileName,
                      fileType: file.Type.XMLDOC,
                      contents: decodedContent,
                      folder: 11199, 
                      encoding: file.Encoding.UTF_8
                  });
  
                  const fileId = fileObj.save();
                  log.audit('File Saved', `${fileName} → File ID: ${fileId}`);
                  savedFileNames.push(`${fileName} → saved as File ID: ${fileId}`);

                  const deleteResponse = https.delete({
                      url: fileUrl,
                      headers: {
                          'Authorization': `Bearer ${ACCESS_TOKEN}`,
                          'Accept': '*/*'
                      }
                  });
                  log.audit('Deleted from SPS', `Deleted ${fileName}, response code: ${deleteResponse.code}`);
              }
          } catch (error) {
              log.error('Error during file sync', error);
          }
      }
  
      return { execute };
  });
  