/**
 * @NApiVersion 2.1
 * @NScriptType UserEventScript
 */
define(['N/search','N/log'], (search, log) => {

    const beforeLoad = (ctx) => {
      if (ctx.type !== ctx.UserEventType.CREATE) return;
  
      const rec = ctx.newRecord;
      const p = (ctx.request && ctx.request.parameters) || {};
  
      // Your Warranty field IDs:
      const SONUM_FID  = 'custrecord1745'; // Text field to store SO number (tranid)
      const OWNER_FID  = 'custrecord1746'; // Employee select (use 'owner' if you want the standard Owner)
  
      // 1) Set Owner (from param) if empty
      try {
        if (p.custparam_owner && !rec.getValue({ fieldId: OWNER_FID })) {
          const ownerVal = isNaN(p.custparam_owner) ? p.custparam_owner : parseInt(p.custparam_owner, 10);
          rec.setValue({ fieldId: OWNER_FID, value: ownerVal });
        }
      } catch (e) {
        log.error('Set owner failed', e);
      }
  
      // 2) Ensure SO number is set
      try {
        if (!rec.getValue({ fieldId: SONUM_FID })) {
          let soNum = p.custparam_sonum || null;
  
          // Fallback: look up tranid via SO internal ID if provided
          if (!soNum && p.custparam_soid) {
            try {
              const res = search.lookupFields({
                type: 'salesorder',
                id: p.custparam_soid,
                columns: ['tranid']
              });
              soNum = res && res.tranid ? res.tranid : null;
            } catch (lookupErr) {
              log.error('lookupFields salesorder.tranid failed', lookupErr);
            }
          }
  
          if (soNum) {
            rec.setValue({ fieldId: SONUM_FID, value: soNum });
          }
        }
      } catch (e) {
        log.error('Set SO number failed', e);
      }
    };
  
    return { beforeLoad };
  });
  