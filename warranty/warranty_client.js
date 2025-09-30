/**
 * @NApiVersion 2.1
 * @NScriptType ClientScript
 */
define(['N/currentRecord','N/runtime'], (currentRecord, runtime) => {
  const WARRANTY_RECTYPE_ID        = '962';
  const WARRANTY_SO_NUM_FIELD_ID   = 'custrecord1745'; // TEXT on Warranty to hold SO tranid
  const WARRANTY_OWNER_FIELD_ID    = 'custrecord1746'; // Select (Employee) on Warranty

  const pageInit = () => {};

  const createWarranty = () => {
    try {
      const soRec  = currentRecord.get();
      const soId   = soRec && soRec.id;                               // SO internal ID
      const soNum  = soRec && soRec.getValue({ fieldId: 'tranid' });  // SO number (e.g., "SO12345")
      const ownerId = runtime.getCurrentUser().id;      
      const ownerName = runtime.getCurrentUser().name;               // current user internal ID

      console.log('Warranty Prefill', { soId, soNum, ownerId });

      let href = `/app/common/custom/custrecordentry.nl?rectype=${encodeURIComponent(WARRANTY_RECTYPE_ID)}`;

      // Try native URL prefill
      if (WARRANTY_SO_NUM_FIELD_ID && soNum) {
        href += `&${encodeURIComponent(WARRANTY_SO_NUM_FIELD_ID)}=${encodeURIComponent(soNum)}`;
      }
      if (WARRANTY_OWNER_FIELD_ID && ownerId) {
        href += `&${encodeURIComponent(WARRANTY_OWNER_FIELD_ID)}=${encodeURIComponent(ownerId)}`;
      }

      // Also pass as custom params (fallback for UE below)
      href += `&custparam_soid=${encodeURIComponent(soId||'')}`;
      href += `&custparam_sonum=${encodeURIComponent(soNum||'')}`;
      href += `&custparam_owner=${encodeURIComponent(ownerId||'')}`;

      window.open(href, '_blank');
    } catch (e) {
      console.error('Create Warranty error', e);
      alert('Unable to open the Warranty page.');
    }
  };

  return { pageInit, createWarranty };
});
