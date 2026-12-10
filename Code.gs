/**
 * SHAMIKH LABS — Backend v4
 * Google Apps Script + Sheets + Drive + Docs
 * Preserves legacy columns and data. Protected operations require an allowlisted Google identity; deployment is controlled
 * by the Apps Script deployment settings, not by this source file.
 */

const SCRIPT_PROP = PropertiesService.getScriptProperties();
const CONFIG = {
  DASHBOARD_NAME: 'Shamikh_Technical_Knowledge_Dashboard',
  SHEET_RECORDS: 'Records', SHEET_EVIDENCE: 'Evidence', SHEET_ACTIVITY: 'Activity',
  SPREADSHEET_PROP: 'SPREADSHEET_ID', EVIDENCE_FOLDER_PROP: 'EVIDENCE_FOLDER_ID',
  ROOT_FOLDER_PROP: 'SHAMIKH_ROOT_FOLDER_ID',
  ROOT_FOLDER_NAME: 'SHAMIKH LABS', EVIDENCE_FOLDER_NAME: 'Shamikh_Labs_Evidence',
  MAX_FILE_SIZE: 5 * 1024 * 1024, CACHE_SECONDS: 21600,
  DOMAINS: ['Networking','Cybersecurity','AI & Automation','Programming','Operating Systems','Databases','Cloud Computing','Virtualization','General']
};

// Existing columns are retained in their original order. New fields are appended.
const RECORD_HEADERS = [
  'record_id','title','type','domain','description','commands','skill_level','status','created_at',
  'category','summary','theory','procedure','result','lessons','proficiency','tags','updated_at',
  'document_id','document_url','document_folder_id','document_status','document_updated_at',
  'code','code_language','language','domain_id','template_id','keywords','content_json','deleted_at','record_folder_id','markdown_file_id'
];
const EVIDENCE_HEADERS = [
  'evidence_id','record_id','file_name','mime_type','size','sha256','description','file_id','file_url','status','created_at',
  'record_title','name','recordId','url','mimeType','createdAt'
];
const ACTIVITY_HEADERS = [
  'activity_id','action','description','record_id','created_at',
  'record_title','id','recordTitle','detail','createdAt'
];
// Additive Phase 2 tables. Legacy tabs and columns remain authoritative for legacy fields.
const DOMAIN_HEADERS = ['domain_id','name','description','status','created_at','updated_at','drive_folder_id','readme_file_id'];
const TEMPLATE_HEADERS = ['template_id','name','description','record_type','schema_json','status','created_at','updated_at'];
const RELATION_HEADERS = ['relationship_id','source_record_id','target_record_id','relationship_type','directional','created_at','status'];
const RESOURCE_HEADERS = ['resource_id','record_id','drive_file_id','original_name','display_name','mime_type','extension','size','category','description','sha256','created_at','status','domain_id'];
const INDEX_HEADERS = ['entity_type','entity_id','title','summary','tags','keywords','updated_at','status','domain_id'];
const TRASH_HEADERS = ['trash_id','entity_type','entity_id','original_location','snapshot_json','deleted_at','status'];
const OPERATION_HEADERS = ['operation_id','action','entity_type','entity_id','status','error','created_at','updated_at'];

// === Evidence MIME and executable-type policy ===
const ALLOWED_MIMES = [
  'text/html','text/css','text/javascript','text/plain','text/markdown','text/x-python',
  'application/javascript','application/json','application/xml','application/xhtml+xml',
  'application/x-python','application/x-yaml','text/yaml','text/x-yaml',
  'image/png','image/jpeg','image/gif','image/webp','image/svg+xml',
  'application/pdf',
  'application/zip','application/x-zip-compressed',
  'application/octet-stream'
];
const ALLOWED_EXTENSIONS = [
  '.html','.htm','.css','.js','.mjs','.gs','.py','.json','.txt','.md','.markdown',
  '.xml','.yaml','.yml','.ini','.cfg','.conf','.log','.csv',
  '.png','.jpg','.jpeg','.gif','.webp','.svg',
  '.pdf','.zip'
];
const BLOCKED_MIMES = [
  'application/x-msdownload','application/x-executable',
  'application/x-sh','application/x-dosexec','application/vnd.microsoft.portable-executable'
];
const BLOCKED_EXTENSIONS = ['.exe','.dll','.bat','.cmd','.com','.scr','.msi','.sh','.ps1','.vbs','.jar','.app'];

function doGet(e) {
  const p = e && e.parameter ? e.parameter : {};
  const action = String(p.action || '').toLowerCase().trim();
  try {
    let result;
    if (action === 'auth') result = handleAuth_();
    else {
      requireAuthorizedUser_();
      if (action === 'bootstrap') result = handleBootstrap();
      else if (action === 'search') result = handleSearch_(p);
      else if (action === 'trash') result = handleListTrash_();
      else if (action === 'resources') result = {ok:true,resources:readResources_(500)};
      else if (action === 'status') result = handleStatus(p);
      else if (action === 'ping') result = {ok:true,status:'pong',service:'SHAMIKH_LABS_BACKEND',timestamp:nowIso()};
      else if (action === 'categories') {const domains=readDomains_();result={ok:true,categories:domains.filter(x=>x.status==='active').map(x=>x.name),domains:domains};}
      else result = {ok:true,service:'SHAMIKH_LABS_BACKEND',message:'Backend is running.',timestamp:nowIso()};
    }
    return outputResponse(result, p.callback);
  } catch (err) { return outputResponse({ok:false,error:errorMessage(err)}, p.callback); }
}

function doPost(e) {
  let requestId = '';
  try {
    const body = parsePostBody(e);
    requireAuthorizedUser_();
    requestId = String(body.requestId || body.request_id || (e && e.parameter && e.parameter.requestId) || '').trim();
    if (requestId) saveRequestStatus(requestId,{ok:true,status:'processing',requestId:requestId});
    const action = String(body.action || (e && e.parameter && e.parameter.action) || '').toLowerCase().trim();
    const lock = LockService.getScriptLock();
    lock.waitLock(30000);
    let result;
    try {
      switch (action) {
        case 'saverecord': case 'save_record': case 'create_record': result = handleSaveRecord(body); break;
        case 'uploadevidence': case 'upload_evidence': result = handleUploadEvidence(body); break;
        case 'safe_link': result = handleSafeLink(body); break;
        case 'reconcile': case 'reconcile_evidence': result = handleReconcile(body); break;
        case 'savereport': case 'save_report': case 'save_report_todrive': result = handleSaveReportToDrive(body); break;
        case 'savedomain': result = handleSaveDomain_(body); break;
        case 'archivedomain': result = handleSetDomainStatus_(body,'archived'); break;
        case 'restoredomain': result = handleSetDomainStatus_(body,'active'); break;
        case 'savetemplate': result = handleSaveTemplate_(body); break;
        case 'deletetemplate': result = handleDeleteTemplate_(body); break;
        case 'saverelationship': result = handleSaveRelationship_(body); break;
        case 'deletetotrash': result = handleMoveToTrash_(body); break;
        case 'restorefromtrash': result = handleRestoreFromTrash_(body); break;
        case 'updateresource': result = handleUpdateResource_(body); break;
        case 'uploadresources': result = handleUploadResources_(body); break;
        case 'backup': result = handleCreateBackup_(); break;
        case 'validatebackup': result = handleValidateBackup_(body); break;
        case 'ping': result = {ok:true,status:'pong',timestamp:nowIso()}; break;
        default: result = {ok:false,error:'Unknown action: '+action};
      }
    } finally { lock.releaseLock(); }
    if (requestId) {
      if (result && (result.ok||result.partial)) saveRequestStatus(requestId,{ok:true,status:'done',requestId:requestId,result:result});
      else saveRequestStatus(requestId,{ok:false,status:'failed',requestId:requestId,error:result && result.error || 'Operation failed.'});
    }
    return jsonResponse({ok:true,accepted:true,requestId:requestId,result:result});
  } catch (err) {
    const msg = errorMessage(err);
    if (requestId) saveRequestStatus(requestId,{ok:false,status:'failed',requestId:requestId,error:msg});
    return jsonResponse({ok:false,accepted:false,requestId:requestId,error:msg});
  }
}

function jsonResponse(obj) { return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON); }
function outputResponse(obj, callback) {
  if (callback) {
    const cb = String(callback).trim();
    if (!/^[A-Za-z_$][0-9A-Za-z_$]*(\.[A-Za-z_$][0-9A-Za-z_$]*)*$/.test(cb)) return jsonResponse({ok:false,error:'Invalid JSONP callback.'});
    return ContentService.createTextOutput(cb+'('+JSON.stringify(obj)+');').setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return jsonResponse(obj);
}
function parsePostBody(e) {
  if (!e) return {};
  if (e.parameter && e.parameter.payload) { try { return JSON.parse(e.parameter.payload); } catch (_) { throw new Error('Invalid JSON in payload.'); } }
  if (e.postData && e.postData.contents) {
    const raw = e.postData.contents;
    try { return JSON.parse(raw); } catch (_) {
      const m = raw.match(/(?:^|&)payload=([^&]*)/);
      if (m) { try { return JSON.parse(decodeURIComponent(m[1].replace(/\+/g,' '))); } catch (_) { throw new Error('Invalid form payload.'); } }
    }
  }
  return e.parameter || {};
}
function errorMessage(e) { return e && e.message ? String(e.message) : String(e); }
function nowIso() { return new Date().toISOString(); }
function toIso(v) { return v instanceof Date ? v.toISOString() : String(v || ''); }
function parseTags(v) {
  if (Array.isArray(v)) return v;
  if (!v) return [];
  try { const a=JSON.parse(String(v)); if (Array.isArray(a)) return a; } catch (_) {}
  return String(v).split(',').map(x=>x.trim()).filter(Boolean);
}
function saveRequestStatus(id,obj) { if (!id) return; try { CacheService.getScriptCache().put('SL_STATUS_'+id,JSON.stringify(obj),CONFIG.CACHE_SECONDS); } catch(e) { console.error(errorMessage(e)); } }
function handleStatus(p) {
  const id=String(p.requestId||p.request_id||'').trim();
  if (!id) return {ok:false,status:'failed',error:'requestId is required.'};
  const s=CacheService.getScriptCache().get('SL_STATUS_'+id);
  if (!s) return {ok:true,status:'processing',requestId:id};
  try { return JSON.parse(s); } catch (_) { return {ok:false,status:'failed',requestId:id,error:'Could not read request status.'}; }
}

// Spreadsheet helpers
function getSpreadsheet() {
  let id=SCRIPT_PROP.getProperty(CONFIG.SPREADSHEET_PROP);
  if (id) { try { return SpreadsheetApp.openById(id); } catch(e) { console.error('Stored spreadsheet unavailable: '+errorMessage(e)); } }
  const active=SpreadsheetApp.getActiveSpreadsheet();
  const ss=active || SpreadsheetApp.create(CONFIG.DASHBOARD_NAME);
  SCRIPT_PROP.setProperty(CONFIG.SPREADSHEET_PROP,ss.getId());
  return ss;
}
function getOrCreateSheet(name,required) {
  const ss=getSpreadsheet(); let sh=ss.getSheetByName(name);
  if (!sh) {
    const sheets=ss.getSheets();
    if (name===CONFIG.SHEET_RECORDS && sheets.length===1 && sheets[0].getName()==='Sheet1' && sheets[0].getLastRow()===0) { sh=sheets[0]; sh.setName(name); }
    else sh=ss.insertSheet(name);
  }
  ensureHeaders(sh,required); return sh;
}
function ensureHeaders(sh,required) {
  const n=sh.getLastColumn();
  if (!sh.getLastRow() || !n) { sh.getRange(1,1,1,required.length).setValues([required]); sh.setFrozenRows(1); sh.getRange(1,1,1,required.length).setFontWeight('bold').setBackground('#17243b').setFontColor('#ffffff'); return; }
  const old=sh.getRange(1,1,1,n).getValues()[0].map(x=>String(x||'').trim());
  const missing=required.filter(h=>old.indexOf(h)===-1);
  if (missing.length) sh.getRange(1,n+1,1,missing.length).setValues([missing]);
  sh.setFrozenRows(1);
}
function getHeaders(sh) { return sh.getLastColumn()?sh.getRange(1,1,1,sh.getLastColumn()).getValues()[0].map(x=>String(x||'').trim()):[]; }
function getRecordsSheet(){return getOrCreateSheet(CONFIG.SHEET_RECORDS,RECORD_HEADERS);}
function getEvidenceSheet(){return getOrCreateSheet(CONFIG.SHEET_EVIDENCE,EVIDENCE_HEADERS);}
function getActivitySheet(){return getOrCreateSheet(CONFIG.SHEET_ACTIVITY,ACTIVITY_HEADERS);}
function getDomainsSheet_(){return getOrCreateSheet('SL_Domains',DOMAIN_HEADERS);}
function getTemplatesSheet_(){return getOrCreateSheet('SL_Templates',TEMPLATE_HEADERS);}
function getRelationshipsSheet_(){return getOrCreateSheet('SL_Relationships',RELATION_HEADERS);}
function getResourcesSheet_(){return getOrCreateSheet('SL_Resources',RESOURCE_HEADERS);}
function getIndexSheet_(){return getOrCreateSheet('SL_SearchIndex',INDEX_HEADERS);}
function getTrashSheet_(){return getOrCreateSheet('SL_Trash',TRASH_HEADERS);}
function getOperationsSheet_(){return getOrCreateSheet('SL_Operations',OPERATION_HEADERS);}

// Google identity is the authentication provider. All protected operations fail closed.
function configureAuthorizedUser(email){const value=normalizeAuthorizedEmail_(email);if(!isValidAuthorizationEmail_(value))throw new Error('Provide the authorized Google account email.');SCRIPT_PROP.setProperty('AUTHORIZED_EMAIL',value);return{ok:true,authorizedEmail:value};}
function normalizeAuthorizedEmail_(email){return String(email||'').trim().toLowerCase();}
function isValidAuthorizationEmail_(email){return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);}
function sanitizeIdentityException_(err){const type=err&&err.name?String(err.name):'Error';let message=errorMessage(err);message=message.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,'[email redacted]').replace(/[\r\n\t]+/g,' ').slice(0,240);return{type:type,message:message};}
function readActiveGoogleIdentity_(){try{const email=normalizeAuthorizedEmail_(Session.getActiveUser().getEmail());return email?{email:email,status:'available'}:{email:'',status:'blank'};}catch(err){const detail=sanitizeIdentityException_(err);try{console.error('AUTH_IDENTITY_LOOKUP_FAILED '+JSON.stringify(detail));}catch(_){}return{email:'',status:'lookup_error',errorType:detail.type};}}
function evaluateAuthorization_(allowed,identity){const email=normalizeAuthorizedEmail_(allowed),caller=normalizeAuthorizedEmail_(identity&&identity.email),identityStatus=identity&&identity.status||'blank';if(!caller)return{authenticated:false,email:'',configurationRequired:!email,identityStatus:identityStatus,errorCode:identityStatus==='lookup_error'?'IDENTITY_LOOKUP_FAILED':'IDENTITY_UNAVAILABLE',error:identityStatus==='lookup_error'?'Google could not read the active-user identity. Reauthorize the requested email scope and confirm the deployment executes as the accessing user.':'Google returned no active-user email. Confirm the accessing account session and deployment execution mode.'};if(!email)return{authenticated:false,email:caller,configurationRequired:true,identityStatus:'available',errorCode:'AUTHORIZED_ACCOUNT_NOT_CONFIGURED',error:'The authorized Google account is not configured. The script owner must run configureAuthorizedUser(email).'};if(caller!==email)return{authenticated:false,email:caller,configurationRequired:false,identityStatus:'available',errorCode:'ACCOUNT_NOT_AUTHORIZED',error:'This Google account is not authorized.'};return{authenticated:true,email:caller,configurationRequired:false,identityStatus:'available',errorCode:'AUTHORIZED',error:''};}
function requireAuthorizedUser_(){const allowed=normalizeAuthorizedEmail_(SCRIPT_PROP.getProperty('AUTHORIZED_EMAIL')),identity=readActiveGoogleIdentity_(),decision=evaluateAuthorization_(allowed,identity);if(!decision.authenticated)throw new Error(decision.error);return decision.email;}
function handleAuth_(){const allowed=normalizeAuthorizedEmail_(SCRIPT_PROP.getProperty('AUTHORIZED_EMAIL')),identity=readActiveGoogleIdentity_(),decision=evaluateAuthorization_(allowed,identity),error=decision.errorCode==='IDENTITY_LOOKUP_FAILED'?'Google could not read the active-user identity (Session error: '+String(identity.errorType||'Error')+'). Check the Apps Script execution log for AUTH_IDENTITY_LOOKUP_FAILED.':decision.error;return{ok:true,authenticated:decision.authenticated,email:decision.email,provider:'Google',configurationRequired:decision.configurationRequired,identityStatus:decision.identityStatus,errorCode:decision.errorCode,error:error};}
function parseJsonObject_(value){try{const x=JSON.parse(String(value||'{}'));return x&&typeof x==='object'&&!Array.isArray(x)?x:{}}catch(_){return{}}}
function makeStableId_(prefix){return prefix+'-'+Utilities.getUuid().replace(/-/g,'').toUpperCase();}
function findRowById_(sheet,id,key){const h=getHeaders(sheet),col=h.indexOf(key),last=sheet.getLastRow();if(col<0||last<2)return 0;const vals=sheet.getRange(2,col+1,last-1,1).getValues();for(let i=0;i<vals.length;i++)if(String(vals[i][0])===String(id))return i+2;return 0;}
function ensureInitialDomains_(){const sh=getDomainsSheet_();if(sh.getLastRow()>1)return;const t=nowIso();CONFIG.DOMAINS.forEach(name=>appendObjectRow(sh,getHeaders(sh),{domain_id:makeStableId_('DOM'),name:name,description:'',status:'active',created_at:t,updated_at:t}));}
function readDomains_(){const sh=getDomainsSheet_();const h=getHeaders(sh),last=sh.getLastRow();if(last<2)return[];return sh.getRange(2,1,last-1,h.length).getValues().map(r=>({id:String(hv(r,h,'domain_id')),name:String(hv(r,h,'name')),description:String(hv(r,h,'description')),status:String(hv(r,h,'status')||'active'),createdAt:String(hv(r,h,'created_at')),updatedAt:String(hv(r,h,'updated_at')),driveFolderId:String(hv(r,h,'drive_folder_id'))})).filter(x=>x.id&&x.name);}
function resolveDomain_(id,name){assertPrivateFolder_(getRootFolder());const list=readDomains_();let d=id?list.find(x=>x.id===id):null;if(!d&&name)d=list.find(x=>x.name.toLowerCase()===String(name).toLowerCase());if(d)return d;const sh=getDomainsSheet_(),t=nowIso(),domainId=makeStableId_('DOM'),n=String(name||'General').trim()||'General';appendObjectRow(sh,getHeaders(sh),{domain_id:domainId,name:n,description:'Imported from legacy category',status:'active',created_at:t,updated_at:t});const folder=getOrCreateChild(getOrCreateChild(getRootFolder(),'Domains'),n);const row=sh.getLastRow();updateObjectRow(sh,row,getHeaders(sh),{drive_folder_id:folder.getId()});return{id:domainId,name:n,description:'Imported from legacy category',status:'active',driveFolderId:folder.getId()};}
function handleSaveDomain_(body){const x=body.domain||body,name=String(x.name||'').trim();if(!name||name.length>120)return{ok:false,error:'Domain name is required (maximum 120 characters).'};const sh=getDomainsSheet_(),h=getHeaders(sh),id=String(x.id||x.domain_id||'').trim(),row=id?findRowById_(sh,id,'domain_id'):0,now=nowIso();const existing=readDomains_().find(d=>d.name.toLowerCase()===name.toLowerCase()&&d.id!==id);if(existing)return{ok:false,error:'A domain with this name already exists.'};const domainId=row?id:makeStableId_('DOM'),driveId=row?String(hv(sh.getRange(row,1,1,h.length).getValues()[0],h,'drive_folder_id')||''):'';const values={domain_id:domainId,name:name,description:String(x.description||''),status:row?String(hv(sh.getRange(row,1,1,h.length).getValues()[0],h,'status')||'active'):'active',created_at:row?String(hv(sh.getRange(row,1,1,h.length).getValues()[0],h,'created_at')||now):now,updated_at:now,drive_folder_id:driveId};if(row)updateObjectRow(sh,row,h,values);else appendObjectRow(sh,h,values);const folder=driveId?DriveApp.getFolderById(driveId):getOrCreateChild(getOrCreateChild(getRootFolder(),'Domains'),name);updateObjectRow(sh,row||sh.getLastRow(),h,{drive_folder_id:folder.getId()});indexEntity_('domain',domainId,name,values.description,[],[],values.status);updateDomainReadme_(domainId);logActivity(row?'Updated Domain':'Created Domain',name,domainId,name);return{ok:true,domain:Object.assign({},values,{id:domainId,driveFolderId:folder.getId()})};}
function handleSetDomainStatus_(body,status){const id=String(body.id||body.domainId||'').trim(),sh=getDomainsSheet_(),row=findRowById_(sh,id,'domain_id');if(!row)return{ok:false,error:'Domain not found.'};const h=getHeaders(sh),v=sh.getRange(row,1,1,h.length).getValues()[0];updateObjectRow(sh,row,h,{status:status,updated_at:nowIso()});indexEntity_('domain',id,String(hv(v,h,'name')),String(hv(v,h,'description')),[],[],status);updateDomainReadme_(id);logActivity(status==='archived'?'Archived Domain':'Restored Domain',id,id,'');return{ok:true,id:id,status:status};}
function readTemplates_(){const sh=getTemplatesSheet_(),h=getHeaders(sh),last=sh.getLastRow();if(last<2)return[];return sh.getRange(2,1,last-1,h.length).getValues().map(r=>({id:String(hv(r,h,'template_id')),name:String(hv(r,h,'name')),description:String(hv(r,h,'description')),recordType:String(hv(r,h,'record_type')),schema:parseJsonObject_(hv(r,h,'schema_json')),status:String(hv(r,h,'status')||'active'),createdAt:String(hv(r,h,'created_at')),updatedAt:String(hv(r,h,'updated_at'))})).filter(x=>x.id&&x.name);}
function validateTemplateSchema_(schema){if(!schema||typeof schema!=='object'||!Array.isArray(schema.fields))return'Template schema must include a fields array.';const allowed=['text','textarea','number','date','url','boolean','select','code'],seen={};for(const f of schema.fields){if(!f||typeof f!=='object')return'Each template field must be an object.';const key=String(f.key||'').trim(),label=String(f.label||'').trim(),type=String(f.type||'text');if(!/^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(key)||!label)return'Each field needs a valid key and label.';if(seen[key.toLowerCase()])return'Duplicate template field key: '+key;seen[key.toLowerCase()]=true;if(allowed.indexOf(type)<0)return'Unsupported field type for '+label+'.';if(f.required!==undefined&&typeof f.required!=='boolean')return'The required property must be true or false for '+label+'.';if(type==='select'){if(!Array.isArray(f.options)||!f.options.length)return'Select field '+label+' needs at least one option.';const opts={};for(const o of f.options){const option=String(o||'').trim();if(!option)return'Select options cannot be empty.';if(opts[option.toLowerCase()])return'Select options must be unique for '+label+'.';opts[option.toLowerCase()]=true;}}else if(f.options!==undefined)return'Only select fields may define options.';}return'';}
function handleSaveTemplate_(body){const x=body.template||body,name=String(x.name||'').trim();if(!name)return{ok:false,error:'Template name is required.'};const schema=x.schema||{},schemaError=validateTemplateSchema_(schema);if(schemaError)return{ok:false,error:schemaError};const sh=getTemplatesSheet_(),h=getHeaders(sh),id=String(x.id||x.templateId||''),row=id?findRowById_(sh,id,'template_id'):0,now=nowIso(),templateId=row?id:makeStableId_('TPL'),values={template_id:templateId,name:name,description:String(x.description||''),record_type:String(x.recordType||'custom'),schema_json:JSON.stringify(schema),status:String(x.status||'active'),created_at:row?String(hv(sh.getRange(row,1,1,h.length).getValues()[0],h,'created_at')||now):now,updated_at:now};if(row)updateObjectRow(sh,row,h,values);else appendObjectRow(sh,h,values);indexEntity_('template',templateId,name,values.description,[],[],values.status);logActivity(row?'Updated Template':'Created Template',name,templateId,name);return{ok:true,template:{id:templateId,name:name,description:values.description,recordType:values.record_type,schema:schema,status:values.status}};}
function handleDeleteTemplate_(body){const id=String(body.id||body.templateId||'').trim(),records=getRecordsSheet(),h=getHeaders(records),last=records.getLastRow();if(!id)return{ok:false,error:'Template ID is required.'};if(last>1){const values=records.getRange(2,1,last-1,h.length).getValues();if(values.some(r=>String(hv(r,h,'template_id'))===id&&String(hv(r,h,'status'))!=='Trash'))return{ok:false,error:'This template is used by active records. Reassign or move those records to Trash before deleting the template.'};}return handleMoveToTrash_({entityType:'template',id:id});}
function handleSaveRelationship_(body){const x=body.relationship||body,source=String(x.sourceRecordId||''),target=String(x.targetRecordId||''),type=String(x.type||'Related to');if(!source||!target||source===target||!findRecordRow(source)||!findRecordRow(target))return{ok:false,error:'Choose two different existing records.'};const sh=getRelationshipsSheet_(),h=getHeaders(sh),id=makeStableId_('REL'),values={relationship_id:id,source_record_id:source,target_record_id:target,relationship_type:type,directional:x.directional===true,created_at:nowIso(),status:'active'};appendObjectRow(sh,h,values);refreshRecordMarkdown_(source);refreshRecordMarkdown_(target);logActivity('Created Relationship',type,id,source);return{ok:true,relationship:values};}
function handleSearch_(p){const q=String(p.q||'').trim().toLowerCase(),page=Math.max(1,parseInt(p.page||'1',10)||1),size=Math.min(100,Math.max(1,parseInt(p.pageSize||'25',10)||25)),type=String(p.type||'').toLowerCase(),domainId=String(p.domainId||'');const sh=getIndexSheet_(),h=getHeaders(sh),last=sh.getLastRow(),all=last<2?[]:sh.getRange(2,1,last-1,h.length).getValues().map(r=>({type:String(hv(r,h,'entity_type')),id:String(hv(r,h,'entity_id')),title:String(hv(r,h,'title')),summary:String(hv(r,h,'summary')),tags:String(hv(r,h,'tags')),keywords:String(hv(r,h,'keywords')),updatedAt:String(hv(r,h,'updated_at')),status:String(hv(r,h,'status')),domainId:String(hv(r,h,'domain_id'))}));const hits=all.filter(x=>(!type||x.type===type)&&(!domainId||x.domainId===domainId)&&(!q||[x.id,x.title,x.summary,x.tags,x.keywords].join(' ').toLowerCase().includes(q))).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)),results=hits.slice((page-1)*size,page*size).map(x=>Object.assign({},x,{url:entityUrl_(x.type,x.id)}));return{ok:true,query:q,page:page,pageSize:size,total:hits.length,results:results};}
function entityUrl_(type,id){try{if(type==='record'){const sh=getRecordsSheet(),row=findRecordRow(id),h=getHeaders(sh);return row?String(hv(sh.getRange(row,1,1,h.length).getValues()[0],h,'document_url')||''):'';}if(type==='resource'){const sh=getResourcesSheet_(),row=findRowById_(sh,id,'resource_id'),h=getHeaders(sh);return row?'https://drive.google.com/open?id='+encodeURIComponent(String(hv(sh.getRange(row,1,1,h.length).getValues()[0],h,'drive_file_id')||'')):'';}if(type==='domain'){const d=readDomains_().find(x=>x.id===id);return d&&d.driveFolderId?'https://drive.google.com/drive/folders/'+encodeURIComponent(d.driveFolderId):'';}}catch(_){}return'';}
function indexRecord_(record){const sh=getIndexSheet_(),h=getHeaders(sh);let row=findRowById_(sh,record.id,'entity_id');const values={entity_type:'record',entity_id:record.id,title:record.title,summary:record.summary||'',tags:JSON.stringify(record.tags||[]),keywords:JSON.stringify(record.keywords||[]),updated_at:record.updatedAt||nowIso(),status:record.status||'active',domain_id:record.domainId||''};if(row)updateObjectRow(sh,row,h,values);else appendObjectRow(sh,h,values);}
function indexEntity_(type,id,title,summary,tags,keywords,status,domainId){const sh=getIndexSheet_(),h=getHeaders(sh),row=findRowById_(sh,id,'entity_id'),values={entity_type:type,entity_id:id,title:title||'',summary:summary||'',tags:JSON.stringify(tags||[]),keywords:JSON.stringify(keywords||[]),updated_at:nowIso(),status:status||'active',domain_id:domainId||''};if(row)updateObjectRow(sh,row,h,values);else appendObjectRow(sh,h,values);}
function rebuildSearchIndex_(){const sh=getIndexSheet_(),h=getHeaders(sh);if(sh.getLastRow()>1)sh.getRange(2,1,sh.getLastRow()-1,h.length).clearContent();readDomains_().forEach(d=>indexEntity_('domain',d.id,d.name,d.description,[],[],d.status));readRecords(100000).forEach(indexRecord_);const rs=getResourcesSheet_(),rh=getHeaders(rs),n=rs.getLastRow();if(n>1)rs.getRange(2,1,n-1,rh.length).getValues().forEach(r=>indexEntity_('resource',String(hv(r,rh,'resource_id')),String(hv(r,rh,'display_name')||hv(r,rh,'original_name')),String(hv(r,rh,'description')),[],[],String(hv(r,rh,'status'))));readTemplates_().forEach(t=>indexEntity_('template',t.id,t.name,t.description,[],[],t.status));return{ok:true,indexed:Math.max(0,sh.getLastRow()-1)};}
function updateGeneratedBlock_(current,generated){const start='<!-- AUTO-GENERATED:START -->',end='<!-- AUTO-GENERATED:END -->',block=start+'\n'+generated+'\n'+end;if(!current)return block;const a=current.indexOf(start),b=current.indexOf(end);if(a<0||b<a)throw new Error('README markers are missing or malformed; manual content was preserved.');return current.slice(0,a)+block+current.slice(b+end.length);}
function upsertMarkdown_(fileId,folder,name,content){if(fileId){const f=DriveApp.getFileById(fileId),old=f.getBlob().getDataAsString('UTF-8'),next=updateGeneratedBlock_(old,content);f.setContent(next);return f.getId();}const matches=folder.getFilesByName(name);if(matches.hasNext()){const f=matches.next();if(matches.hasNext())throw new Error('Multiple README.md files exist in this folder; refusing to choose or overwrite.');f.setContent(updateGeneratedBlock_(f.getBlob().getDataAsString('UTF-8'),content));return f.getId();}const file=folder.createFile(Utilities.newBlob(updateGeneratedBlock_('',content),'text/markdown',name));return file.getId();}
function updateDomainReadme_(domainId){const domains=readDomains_(),d=domains.find(x=>x.id===domainId);if(!d)return;const sh=getDomainsSheet_(),h=getHeaders(sh),row=findRowById_(sh,domainId,'domain_id'),domainFolder=DriveApp.getFolderById(d.driveFolderId||getOrCreateChild(getOrCreateChild(getRootFolder(),'Domains'),d.name).getId());const records=readRecords(100000).filter(r=>r.domainId===domainId);const generated='## Domain metadata\n\n- Internal ID: `'+d.id+'`\n- Status: '+d.status+'\n- Updated: '+nowIso()+'\n\n## Knowledge Index\n\n'+(records.map(r=>'- ['+r.title+'](https://drive.google.com/open?id='+encodeURIComponent(r.documentId||'')+') — `'+r.id+'`').join('\n')||'No active records yet.');const scaffold='# '+d.name+'\n\n'+(d.description||'## About This Domain\n\nDescribe the domain scope and the knowledge this workspace should collect here.\n\n## Learning Guide\n\nAdd an editable learning path, core topics, practical experiences, important concepts, key notes, skills progress, and related resources.');const content=scaffold+'\n\n<!-- AUTO-GENERATED:START -->\n'+generated+'\n<!-- AUTO-GENERATED:END -->';const id=upsertMarkdown_(d.readmeFileId,domainFolder,'README.md',content);updateObjectRow(sh,row,h,{readme_file_id:id,drive_folder_id:domainFolder.getId()});updateRootReadme_();}
function updateRootReadme_(){const root=getRootFolder(),id=SCRIPT_PROP.getProperty('ROOT_README_FILE_ID')||'',domains=readDomains_(),records=readRecords(100000),content='# SHAMIKH LABS\n\nPersonal technical knowledge and engineering workspace.\n\n## Workspace statistics\n\n- Domains: '+domains.length+'\n- Records indexed: '+records.length+'\n- Generated: '+nowIso()+'\n\n## Domains\n\n'+domains.map(d=>'- ['+d.name+'](https://drive.google.com/drive/folders/'+encodeURIComponent(d.driveFolderId||'')+') — '+d.status).join('\n');const next=upsertMarkdown_(id,root,'README.md',content);SCRIPT_PROP.setProperty('ROOT_README_FILE_ID',next);}
function refreshRecordMarkdown_(recordId){const sh=getRecordsSheet(),h=getHeaders(sh),row=findRecordRow(recordId);if(!row)return;const raw=sh.getRange(row,1,1,h.length).getValues()[0],r=readRecords(100000).find(x=>x.id===recordId);if(!r)return;const folderId=String(hv(raw,h,'record_folder_id')||getRecordFolder(r.type,r.domainId,r.id).getId()),folder=DriveApp.getFolderById(folderId);const links=[];const resources=getResourcesSheet_(),rh=getHeaders(resources),n=resources.getLastRow();if(n>1)resources.getRange(2,1,n-1,rh.length).getValues().forEach(x=>{if(String(hv(x,rh,'record_id'))===recordId&&String(hv(x,rh,'status'))==='active')links.push('- ['+String(hv(x,rh,'display_name')||hv(x,rh,'original_name'))+'](https://drive.google.com/open?id='+encodeURIComponent(String(hv(x,rh,'drive_file_id')))+') — '+String(hv(x,rh,'category')));});const rel=getRelationshipsSheet_(),relh=getHeaders(rel),rn=rel.getLastRow(),related=[];if(rn>1)rel.getRange(2,1,rn-1,relh.length).getValues().forEach(x=>{if(hv(x,relh,'source_record_id')===recordId||hv(x,relh,'target_record_id')===recordId)related.push('- `'+hv(x,relh,'relationship_type')+'` `'+hv(x,relh,'source_record_id')+'` → `'+hv(x,relh,'target_record_id')+'`');});const content='# '+r.title+'\n\n- Record ID: `'+r.id+'`\n- Domain ID: `'+r.domainId+'`\n- Template ID: `'+r.templateId+'`\n- Status: '+r.status+'\n- Created: '+r.createdAt+'\n- Updated: '+r.updatedAt+'\n\n## Summary\n\n'+(r.summary||'')+'\n\n## Tags and keywords\n\n'+(r.tags||[]).concat(r.keywords||[]).join(', ')+'\n\n## Content\n\n'+Object.keys(r.content||{}).map(k=>'### '+k+'\n\n'+String(r.content[k]||'')).join('\n\n')+'\n\n## Resources\n\n'+(links.join('\n')||'None')+'\n\n## Related records\n\n'+(related.join('\n')||'None')+'\n';const id=upsertMarkdown_(String(hv(raw,h,'markdown_file_id')||''),folder,'README.md',content);updateObjectRow(sh,row,h,{markdown_file_id:id,record_folder_id:folder.getId()});}
function hv(row,headers,key){const i=headers.indexOf(key);return i<0?'':row[i];}
function setv(row,headers,key,value){const i=headers.indexOf(key);if(i>=0)row[i]=value;}
function appendObjectRow(sh,headers,obj){const row=new Array(headers.length).fill('');Object.keys(obj).forEach(k=>setv(row,headers,k,obj[k]));sh.appendRow(row);}
function updateObjectRow(sh,rowNo,headers,obj){const row=sh.getRange(rowNo,1,1,headers.length).getValues()[0];Object.keys(obj).forEach(k=>setv(row,headers,k,obj[k]));sh.getRange(rowNo,1,1,headers.length).setValues([row]);}

function logActivity(action,description,recordId,title) {
  try { const sh=getActivitySheet(),h=getHeaders(sh),id='ACT-'+Utilities.getUuid().slice(0,8).toUpperCase(),t=nowIso();
    appendObjectRow(sh,h,{activity_id:id,id:id,action:String(action||''),description:String(description||''),detail:String(description||''),record_id:String(recordId||''),record_title:String(title||''),recordTitle:String(title||''),created_at:t,createdAt:t});
  } catch(e) { console.error('Activity log: '+errorMessage(e)); }
}
function getWorkspaceStats_(){const domains=readDomains_(),records=getRecordsSheet(),rh=getHeaders(records),rr=records.getLastRow(),statusCol=rh.indexOf('status'),recordValues=rr>1&&statusCol>=0?records.getRange(2,statusCol+1,rr-1,1).getValues():[],resources=getResourcesSheet_(),uh=getHeaders(resources),ur=resources.getLastRow(),us=uh.indexOf('status'),resourceValues=ur>1&&us>=0?resources.getRange(2,us+1,ur-1,1).getValues():[],trash=getTrashSheet_(),th=getHeaders(trash),tr=trash.getLastRow(),ts=th.indexOf('status'),trashValues=tr>1&&ts>=0?trash.getRange(2,ts+1,tr-1,1).getValues():[],rootId=SCRIPT_PROP.getProperty(CONFIG.ROOT_FOLDER_PROP)||'';let driveStatus='not checked';if(rootId)try{DriveApp.getFolderById(rootId);driveStatus='connected';}catch(_){driveStatus='unavailable';}return{totalRecords:recordValues.filter(x=>String(x[0])!=='Trash').length,totalDomains:domains.filter(x=>x.status==='active').length,totalResources:resourceValues.filter(x=>String(x[0])==='active').length,totalEvidence:Math.max(0,getEvidenceSheet().getLastRow()-1),trashItems:trashValues.filter(x=>String(x[0])==='trashed').length,driveStatus:driveStatus};}
function handleBootstrap(){getRecordsSheet();getEvidenceSheet();getActivitySheet();ensureInitialDomains_();const domains=readDomains_(),templates=readTemplates_();return{ok:true,dashboard:CONFIG.DASHBOARD_NAME,records:readRecords(500),evidence:readEvidence(500),activity:readActivity(200),domains:domains,templates:templates,categories:domains.filter(x=>x.status==='active').map(x=>x.name),stats:getWorkspaceStats_(),timestamp:nowIso()};}

function readRecords(limit) {
  const sh=getRecordsSheet(),last=sh.getLastRow(); if(last<=1)return[];
  const h=getHeaders(sh),count=Math.min(last-1,limit||500),start=Math.max(2,last-count+1),values=sh.getRange(start,1,count,h.length).getValues();
  return values.map(row=>{
    const rid=String(hv(row,h,'record_id')||hv(row,h,'id')||''),title=String(hv(row,h,'title')||''),category=String(hv(row,h,'category')||hv(row,h,'domain')||''),summary=String(hv(row,h,'summary')||hv(row,h,'description')||''),procedure=String(hv(row,h,'procedure')||hv(row,h,'commands')||''),proficiency=String(hv(row,h,'proficiency')||hv(row,h,'skill_level')||''),created=toIso(hv(row,h,'created_at')||hv(row,h,'createdAt')),updated=toIso(hv(row,h,'updated_at')||hv(row,h,'updatedAt')||created);
    return {id:rid,record_id:rid,type:String(hv(row,h,'type')||''),category:category,domainId:String(hv(row,h,'domain_id')||''),templateId:String(hv(row,h,'template_id')||''),keywords:parseTags(hv(row,h,'keywords')),content:parseJsonObject_(hv(row,h,'content_json')),title:title,summary:summary,theory:String(hv(row,h,'theory')||''),procedure:procedure,result:String(hv(row,h,'result')||''),lessons:String(hv(row,h,'lessons')||''),proficiency:proficiency,tags:parseTags(hv(row,h,'tags')),status:String(hv(row,h,'status')||''),createdAt:created,updatedAt:updated,documentId:String(hv(row,h,'document_id')||''),documentUrl:String(hv(row,h,'document_url')||''),documentStatus:String(hv(row,h,'document_status')||''),code:String(hv(row,h,'code')||''),codeLanguage:String(hv(row,h,'code_language')||''),language:String(hv(row,h,'language')||''),domain:category,description:summary,commands:procedure,skill_level:proficiency,created_at:created,updated_at:updated};
  }).filter(r=>r.id&&r.title&&r.status!=='Trash').reverse();
}
function readEvidence(limit) {
  const sh=getEvidenceSheet(),last=sh.getLastRow();if(last<=1)return[];const h=getHeaders(sh),count=Math.min(last-1,limit||500),start=Math.max(2,last-count+1),values=sh.getRange(start,1,count,h.length).getValues();
  return values.map(row=>{const id=String(hv(row,h,'evidence_id')||hv(row,h,'id')||''),rid=String(hv(row,h,'record_id')||hv(row,h,'recordId')||''),name=String(hv(row,h,'file_name')||hv(row,h,'name')||''),url=String(hv(row,h,'file_url')||hv(row,h,'url')||''),created=toIso(hv(row,h,'created_at')||hv(row,h,'createdAt'));return{id:id,evidence_id:id,name:name,file_name:name,description:String(hv(row,h,'description')||''),recordId:rid,record_id:rid,recordTitle:String(hv(row,h,'record_title')||''),url:url,file_url:url,mimeType:String(hv(row,h,'mime_type')||hv(row,h,'mimeType')||''),size:Number(hv(row,h,'size')||0),file_id:String(hv(row,h,'file_id')||''),sha256:String(hv(row,h,'sha256')||''),status:String(hv(row,h,'status')||''),createdAt:created,created_at:created};}).filter(x=>x.id).reverse();
}
function readResources_(limit){const sh=getResourcesSheet_(),h=getHeaders(sh),last=sh.getLastRow();if(last<2)return[];const count=Math.min(last-1,limit||500),start=Math.max(2,last-count+1);return sh.getRange(start,1,count,h.length).getValues().map(r=>({id:String(hv(r,h,'resource_id')),recordId:String(hv(r,h,'record_id')),driveFileId:String(hv(r,h,'drive_file_id')),name:String(hv(r,h,'display_name')||hv(r,h,'original_name')),originalName:String(hv(r,h,'original_name')),mimeType:String(hv(r,h,'mime_type')),extension:String(hv(r,h,'extension')),size:Number(hv(r,h,'size')||0),category:String(hv(r,h,'category')),description:String(hv(r,h,'description')),sha256:String(hv(r,h,'sha256')),createdAt:String(hv(r,h,'created_at')),status:String(hv(r,h,'status')),url:'https://drive.google.com/open?id='+encodeURIComponent(String(hv(r,h,'drive_file_id')||''))})).filter(x=>x.id&&x.status==='active').reverse();}
function readActivity(limit) {
  const sh=getActivitySheet(),last=sh.getLastRow();if(last<=1)return[];const h=getHeaders(sh),count=Math.min(last-1,limit||200),start=Math.max(2,last-count+1),values=sh.getRange(start,1,count,h.length).getValues();
  return values.map(row=>{const id=String(hv(row,h,'activity_id')||hv(row,h,'id')||''),title=String(hv(row,h,'record_title')||hv(row,h,'recordTitle')||''),detail=String(hv(row,h,'detail')||hv(row,h,'description')||''),created=toIso(hv(row,h,'created_at')||hv(row,h,'createdAt'));return{id:id,activity_id:id,action:String(hv(row,h,'action')||''),recordTitle:title,record_title:title,detail:detail,description:detail,createdAt:created,created_at:created};}).filter(x=>x.id||x.action||x.detail).reverse();
}

// Drive structure and per-record Docs
function getRootFolder() {
  const stored=SCRIPT_PROP.getProperty(CONFIG.ROOT_FOLDER_PROP);
  if(stored){try{return DriveApp.getFolderById(stored);}catch(e){SCRIPT_PROP.deleteProperty(CONFIG.ROOT_FOLDER_PROP);}}
  const it=DriveApp.getFoldersByName(CONFIG.ROOT_FOLDER_NAME);const root=it.hasNext()?it.next():DriveApp.createFolder(CONFIG.ROOT_FOLDER_NAME);
  SCRIPT_PROP.setProperty(CONFIG.ROOT_FOLDER_PROP,root.getId());return root;
}
function assertPrivateFolder_(folder){const access=folder.getSharingAccess();if(access!==DriveApp.Access.PRIVATE)throw new Error('Storage folder is not private (effective sharing: '+String(access)+'). Change Drive permissions before writing private workspace content.');return folder;}
function getOrCreateChild(parent,name){assertPrivateFolder_(parent);const safe=safeFolderName(name),it=parent.getFoldersByName(safe),folder=it.hasNext()?it.next():parent.createFolder(safe);return assertPrivateFolder_(folder);}
function safeFolderName(s){return String(s||'General').replace(/[\\/:*?"<>|#%{}~&]/g,'_').trim().slice(0,80)||'General';}
function getRecordFolder(type,domainId,recordId,title){const root=assertPrivateFolder_(getRootFolder()),domains=assertPrivateFolder_(getOrCreateChild(root,'Domains')),domain=readDomains_().find(x=>x.id===domainId),domainFolder=assertPrivateFolder_(domain&&domain.driveFolderId?DriveApp.getFolderById(domain.driveFolderId):getOrCreateChild(domains,domain?domain.name:(domainId||'DOM-LEGACY'))),folderName=(recordId||makeStableId_('REC'))+(title?' - '+safeFolderName(title):''),recordFolder=assertPrivateFolder_(getOrCreateChild(domainFolder,folderName));['Documentation','Code','Evidence','References'].forEach(n=>getOrCreateChild(recordFolder,n));return recordFolder;}
function getOrCreateEvidenceFolder(){
  const stored=SCRIPT_PROP.getProperty(CONFIG.EVIDENCE_FOLDER_PROP);if(stored){try{return DriveApp.getFolderById(stored);}catch(e){SCRIPT_PROP.deleteProperty(CONFIG.EVIDENCE_FOLDER_PROP);}}
  const root=assertPrivateFolder_(getRootFolder()),folder=assertPrivateFolder_(getOrCreateChild(root,'04_Evidence_Library'));SCRIPT_PROP.setProperty(CONFIG.EVIDENCE_FOLDER_PROP,folder.getId());return folder;
}

// === NEW: Reports folder (05_Reports) ===
function getOrCreateReportsFolder_() {
  const root = getRootFolder();
  return assertPrivateFolder_(getOrCreateChild(assertPrivateFolder_(root), '05_Reports'));
}

function findRecordRow(id){const sh=getRecordsSheet(),h=getHeaders(sh),col=h.indexOf('record_id'),legacy=h.indexOf('id'),last=sh.getLastRow();if(last<=1)return 0;const values=sh.getRange(2,1,last-1,h.length).getValues();for(let i=0;i<values.length;i++)if(String((col>=0&&values[i][col])||(legacy>=0&&values[i][legacy])||'')===id)return i+2;return 0;}
function sanitizeRecordId(v){return String(v||'').replace(/[^\x20-\x7E]/g,'').replace(/^[^A-Za-z0-9_-]+|[^A-Za-z0-9_-]+$/g,'').trim();}
function isValidRecordId(v){return /^[A-Za-z0-9_-]{4,64}$/.test(v);}
function nextSequentialRecordId_(year,ids){let max=0;for(const id of ids||[]){const m=String(id||'').match(new RegExp('^REC-'+String(year)+'-(\\d{3,})$'));if(m)max=Math.max(max,parseInt(m[1],10)||0);}return 'REC-'+year+'-'+String(max+1).padStart(3,'0');}
function generateRecordId(){const year=Utilities.formatDate(new Date(),Session.getScriptTimeZone()||'GMT','yyyy'),sh=getRecordsSheet(),h=getHeaders(sh),last=sh.getLastRow(),col=h.indexOf('record_id'),ids=last>1&&col>=0?sh.getRange(2,col+1,last-1,1).getValues().map(r=>r[0]):[];return nextSequentialRecordId_(year,ids);}
function getRecordTitle(id){const row=findRecordRow(id);if(!row)return'';const sh=getRecordsSheet(),h=getHeaders(sh),i=h.indexOf('title');return i<0?'':String(sh.getRange(row,i+1).getValue()||'');}
function detectArabic(s){return /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(String(s||''));}

// === NEW: build dashboard deep-link URL ===
function buildDashboardRecordUrl_(recordId, recordType) {
  const base = ScriptApp.getService().getUrl();
  const type = String(recordType || '').toLowerCase().trim();
  const params = '?recordId=' + encodeURIComponent(String(recordId || ''))
               + (type ? '&page=' + encodeURIComponent(type) : '');
  return base + params;
}

function appendTextSection(body,heading,value,rtl){
  if(!String(value||'').trim())return;
  const h=body.appendParagraph(heading);h.setHeading(DocumentApp.ParagraphHeading.HEADING2);h.setSpacingBefore(14).setSpacingAfter(5);
  String(value).split(/\r?\n/).forEach(line=>{const p=body.appendParagraph(line||' ');p.setSpacingAfter(4);p.setAlignment(rtl||detectArabic(line)?DocumentApp.HorizontalAlignment.RIGHT:DocumentApp.HorizontalAlignment.LEFT);try{p.setLeftToRight(!(rtl||detectArabic(line)));}catch(_){} });
}
function highlightCodeText(text){
  // Apply restrained syntax colors to common tokens after inserting the exact code text.
  const rules=[[/\/\/.*$|#.*$/gm,'#7f9b83'],[/\b(const|let|var|function|return|if|else|for|while|class|new|try|catch|throw|import|from|async|await|public|private|static|void|int|string|bool|def|print|SELECT|FROM|WHERE|INSERT|UPDATE|DELETE)\b/g,'#8aaeff'],[/("[^"\n]*"|'[^'\n]*')/g,'#d6a875'],[/\b\d+(?:\.\d+)?\b/g,'#c49bff']];
  rules.forEach(rule=>{let m;const re=new RegExp(rule[0].source,rule[0].flags);while((m=re.exec(text))!==null){try{text.setForegroundColor(m.index,m.index+m[0].length-1,rule[1]);}catch(_){}if(!m[0].length)re.lastIndex++;}});
}
function buildRecordDocument(docId,record,recordId,folderId){
  const doc=DocumentApp.openById(docId),body=doc.getBody();body.clear();
  const title=body.appendParagraph(record.title);title.setHeading(DocumentApp.ParagraphHeading.TITLE);title.setAlignment(detectArabic(record.title)?DocumentApp.HorizontalAlignment.RIGHT:DocumentApp.HorizontalAlignment.LEFT);try{title.setLeftToRight(!detectArabic(record.title));}catch(_){}
  const meta=body.appendParagraph('SHAMIKH LABS  |  '+recordId+'  |  '+String(record.type||'').toUpperCase());meta.setFontSize(9).setForegroundColor('#64748b');
  if(record.category){const p=body.appendParagraph('Domain: '+record.category);p.setFontSize(10).setForegroundColor('#64748b');}
  body.appendParagraph(' ');

  // === NEW: SHAMIKH LABS — Dashboard Reference ===
  const refHeading = body.appendParagraph('SHAMIKH LABS — Dashboard Reference');
  refHeading.setHeading(DocumentApp.ParagraphHeading.HEADING2);
  refHeading.setSpacingBefore(6).setSpacingAfter(4);
  const refLines = [
    'Record ID: ' + recordId,
    'Record Type: ' + String(record.type || '').toLowerCase(),
    'Domain: ' + (record.category || 'General')
  ];
  refLines.forEach(line => {
    const p = body.appendParagraph(line);
    p.setFontSize(10).setForegroundColor('#334155').setSpacingAfter(2);
  });
  const linkPara = body.appendParagraph('Open Original Record ↗');
  linkPara.setFontSize(11).setSpacingAfter(4);
  try {
    const linkText = linkPara.editAsText();
    linkText.setLinkUrl(buildDashboardRecordUrl_(recordId, record.type));
    linkText.setForegroundColor('#1a5cff');
    linkText.setUnderline(true);
  } catch (_) {}
  body.appendParagraph(' ');
  // === END reference ===

  appendTextSection(body,'Summary',record.summary,false);
  appendTextSection(body,'Theory / Explanation',record.theory,false);
  appendTextSection(body,'Practical Procedure',record.procedure,false);
  appendTextSection(body,'Actual Result',record.result,false);
  appendTextSection(body,'Problems / Lessons Learned',record.lessons,false);
  appendTextSection(body,'Proficiency',record.proficiency,false);
  appendTextSection(body,'Tags',(record.tags||[]).join(', '),false);
  if(record.code){
    const h=body.appendParagraph('Code / Configuration');h.setHeading(DocumentApp.ParagraphHeading.HEADING2);h.setSpacingBefore(14);
    const lang=body.appendParagraph('Language: '+(record.codeLanguage||'Plain text'));lang.setFontSize(9).setForegroundColor('#64748b');
    const table=body.appendTable([[String(record.code)]]);const cell=table.getCell(0,0);cell.setBackgroundColor('#101827');cell.setPaddingTop(10).setPaddingBottom(10).setPaddingLeft(12).setPaddingRight(12);
    const tx=cell.editAsText();tx.setFontFamily('Consolas').setFontSize(9).setForegroundColor('#d7e4f5');highlightCodeText(tx);
  }
  const footer=body.appendParagraph('Record ID: '+recordId+'\nLast updated: '+nowIso());footer.setFontSize(8).setForegroundColor('#8793a8').setSpacingBefore(18);
  doc.saveAndClose();
  try{DriveApp.getFileById(docId).moveTo(DriveApp.getFolderById(folderId));}catch(e){console.warn('Document move warning: '+errorMessage(e));}
}
function createOrUpdateRecordDocument(record,recordId,rowNo,headers,sh){
  const docIdIndex=headers.indexOf('document_id'),urlIndex=headers.indexOf('document_url'),folderIndex=headers.indexOf('document_folder_id');
  let docId=docIdIndex>=0?String(sh.getRange(rowNo,docIdIndex+1).getValue()||''):'';
  const savedFolderId=String(sh.getRange(rowNo,headers.indexOf('record_folder_id')+1).getValue()||'');
  const folder=savedFolderId?assertPrivateFolder_(DriveApp.getFolderById(savedFolderId)):getRecordFolder(record.type,record.domainId,record.id,record.title);
  let doc;
  if(docId){try{doc=DocumentApp.openById(docId);}catch(e){docId='';}}
  if(!doc){
    doc=DocumentApp.create('['+recordId+'] '+record.title);
    docId=doc.getId();
    // Persist the ID immediately so a retry updates this same document
    // even if a later formatting or Drive operation fails.
    updateObjectRow(sh,rowNo,headers,{document_id:docId,document_folder_id:folder.getId(),record_folder_id:folder.getId(),document_status:'creating'});
  }
  buildRecordDocument(docId,record,recordId,folder.getId());
  const url=DocumentApp.openById(docId).getUrl();
  return {document_id:docId,document_url:url,document_folder_id:folder.getId(),record_folder_id:folder.getId(),document_status:'ready',document_updated_at:nowIso()};
}

function moveRecordFiles_(recordId,folderId){const report={moved:0,errors:[]};if(!folderId)return report;const folder=DriveApp.getFolderById(folderId),sources=[{sheet:getResourcesSheet_(),key:'record_id',file:'drive_file_id'},{sheet:getEvidenceSheet(),key:'record_id',file:'file_id'}];sources.forEach(s=>{const h=getHeaders(s.sheet),last=s.sheet.getLastRow();if(last>1)s.sheet.getRange(2,1,last-1,h.length).getValues().forEach((r,i)=>{if(String(hv(r,h,s.key)||'')!==recordId)return;const id=String(hv(r,h,s.file)||'');if(!id)return;try{DriveApp.getFileById(id).moveTo(folder);report.moved++;}catch(e){report.errors.push({row:i+2,fileId:id,error:errorMessage(e)});}});});return report;}
function validateTemplateContent_(templateId,content){if(!templateId)return{ok:true};const template=readTemplates_().find(t=>t.id===templateId&&t.status==='active');if(!template)return{ok:false,error:'The selected template is missing or archived.'};for(const f of template.schema.fields||[]){const value=content[f.key];if(f.required&&(value===undefined||value===null||String(value).trim()===''))return{ok:false,error:'Required template field: '+f.label};if(value===undefined||value===null||value==='')continue;if(f.type==='number'&&!isFinite(Number(value)))return{ok:false,error:'Field '+f.label+' must be a number.'};if(f.type==='url'&&!/^https?:\/\//i.test(String(value)))return{ok:false,error:'Field '+f.label+' must be an http(s) URL.'};if(f.type==='select'&&Array.isArray(f.options)&&f.options.indexOf(String(value))<0)return{ok:false,error:'Choose a listed option for '+f.label+'.'};}return{ok:true};}
function handleSaveRecord(body){
  const r=body.record||body,title=String(r.title||'').trim();if(!title)return{ok:false,error:'Title is required.'};
  const sh=getRecordsSheet(),h=getHeaders(sh);let id=sanitizeRecordId(r.id||r.record_id||r.recordId||''),row=id&&isValidRecordId(id)?findRecordRow(id):0;
  if(!row)id=generateRecordId();
  const oldCreated=row?(sh.getRange(row,h.indexOf('created_at')+1).getValue()||''):'';
  const created=oldCreated||nowIso(),updated=nowIso(),requestedCategory=String(r.category||r.domain||'General').trim()||'General',domain=resolveDomain_(r.domainId||r.domain_id,requestedCategory),category=domain.name;
  const tags=Array.isArray(r.tags)?r.tags:parseTags(r.tags);
  const keywords=Array.isArray(r.keywords)?r.keywords:parseTags(r.keywords),content=r.content&&typeof r.content==='object'?r.content:{},templateId=String(r.templateId||r.template_id||''),templateCheck=validateTemplateContent_(templateId,content);if(!templateCheck.ok)return{ok:false,error:templateCheck.error};
  const record={id:id,type:String(r.type||'knowledge'),category:category,domainId:domain.id,templateId:templateId,keywords:keywords,content:content,summary:String(r.summary||r.description||''),title:title,theory:String(r.theory||''),procedure:String(r.procedure||r.commands||''),result:String(r.result||''),lessons:String(r.lessons||''),proficiency:String(r.proficiency||r.skill_level||''),tags:tags,status:String(r.status||'Draft'),code:String(r.code||''),codeLanguage:String(r.codeLanguage||r.code_language||''),language:String(r.language||'')};
  const values={record_id:id,id:id,title:title,type:record.type,category:category,domain:category,domain_id:domain.id,template_id:record.templateId,keywords:JSON.stringify(keywords),content_json:JSON.stringify(content),summary:record.summary,description:record.summary,theory:record.theory,procedure:record.procedure,commands:record.procedure,result:record.result,lessons:record.lessons,proficiency:record.proficiency,skill_level:record.proficiency,tags:JSON.stringify(tags),status:record.status,created_at:created,updated_at:updated,code:record.code,code_language:record.codeLanguage,language:record.language};
  if(row)updateObjectRow(sh,row,h,values);else{appendObjectRow(sh,h,values);row=sh.getLastRow();}
  // The sheet row is saved first. If Docs fails, preserve the record and expose an explicit retryable state.
  try{
    const docMeta=createOrUpdateRecordDocument(record,id,row,h,sh);updateObjectRow(sh,row,h,docMeta);const movedFiles=moveRecordFiles_(id,docMeta.record_folder_id);record.updatedAt=updated;indexRecord_(record);refreshRecordMarkdown_(id);updateDomainReadme_(domain.id);
    logActivity(row&&oldCreated?'Updated Record':'Created Record',title,id,title);
    return{ok:true,partial:movedFiles.errors.length>0,warning:movedFiles.errors.length?'Record saved, but some linked files could not be moved. Check Drive permissions and retry.':'',status:oldCreated?'updated':'created',record_id:id,id:id,record:Object.assign({},record,{id:id,record_id:id,createdAt:toIso(created),updatedAt:updated,documentId:docMeta.document_id,documentUrl:docMeta.document_url,documentStatus:'ready'})};
  }catch(e){
    updateObjectRow(sh,row,h,{document_status:'failed',document_updated_at:nowIso()});
    logActivity('Document Creation Failed',errorMessage(e),id,title);
    return{ok:false,partial:true,record_saved:true,record_id:id,error:'The record was saved in Sheets, but its Google Docs document could not be created/updated: '+errorMessage(e)+'. Save the record again to retry without creating a duplicate record.'};
  }
}

function handleUploadEvidence(body){
  const f=body.file||body;let rid=sanitizeRecordId(body.recordId||body.record_id||f.recordId||f.record_id||'');
  if(rid&&!isValidRecordId(rid))return{ok:false,error:'Invalid Record ID format.'};if(rid&&!findRecordRow(rid))return{ok:false,error:'Record not found.'};
  const name=String(f.name||f.fileName||f.file_name||f.filename||'').trim();let raw=String(f.base64||f.file_base64||f.fileBase64||f.content||'').trim();if(!name||!raw)return{ok:false,error:'Filename and file content are required.'};
  const comma=raw.indexOf(',');if(raw.indexOf('data:')===0&&comma>=0)raw=raw.slice(comma+1);

  // === MIME / extension policy (allowlist) ===
  const mime=String(f.mimeType||f.mime_type||'application/octet-stream').trim();
  const lowerMime = mime.toLowerCase();
  const lowerName = name.toLowerCase();
  const ext = lowerName.includes('.') ? lowerName.slice(lowerName.lastIndexOf('.')) : '';
  if (BLOCKED_MIMES.indexOf(lowerMime) >= 0 || BLOCKED_EXTENSIONS.indexOf(ext) >= 0) {
    return { ok: false, error: 'This file type is not allowed for security reasons.' };
  }
  // Unknown extensions are accepted as inert downloads; executable types remain blocked.
  // === end policy ===

  let bytes;try{bytes=Utilities.base64Decode(raw);}catch(e){return{ok:false,error:'Invalid Base64 file content.'};}if(!bytes||!bytes.length)return{ok:false,error:'The uploaded file is empty.'};if(bytes.length>CONFIG.MAX_FILE_SIZE)return{ok:false,error:'Maximum allowed file size is 5 MB.'};
  const digest=Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,bytes),hash=digest.map(b=>('0'+(b<0?b+256:b).toString(16)).slice(-2)).join('');
  const sh=getEvidenceSheet(),h=getHeaders(sh),last=sh.getLastRow();if(last>1){const rows=sh.getRange(2,1,last-1,h.length).getValues();for(let i=0;i<rows.length;i++)if(String(hv(rows[i],h,'sha256')||'').toLowerCase()===hash&&String(hv(rows[i],h,'record_id')||'')===rid)return{ok:true,duplicate:true,status:'duplicate',id:String(hv(rows[i],h,'evidence_id')||''),url:String(hv(rows[i],h,'file_url')||''),recordId:rid,name:name};}
  const safe=name.replace(/[\\/:*?"<>|\r\n]/g,'_').slice(0,150)||'evidence_file',recordRow=rid?findRecordRow(rid):0,recordSheet=rid?getRecordsSheet():null,recordHeaders=rid?getHeaders(recordSheet):[],recordValues=rid?recordSheet.getRange(recordRow,1,1,recordHeaders.length).getValues()[0]:[],folderId=rid?String(hv(recordValues,recordHeaders,'record_folder_id')||''):'';
  const folder=assertPrivateFolder_(folderId?DriveApp.getFolderById(folderId):getOrCreateEvidenceFolder()),file=folder.createFile(Utilities.newBlob(bytes,mime,safe));let isPrivate=true;
  try{file.setSharing(DriveApp.Access.PRIVATE,DriveApp.Permission.VIEW);}catch(e){isPrivate=false;try{file.setTrashed(true);}catch(cleanup){console.error('Could not clean up file after privacy enforcement failed: '+errorMessage(cleanup));}return{ok:false,error:'Could not verify private Drive permissions; the upload was stopped. Check folder sharing and try again.'};}
  const id='EV-'+Utilities.getUuid().slice(0,8).toUpperCase(),created=nowIso(),title=rid?getRecordTitle(rid):'';
  appendObjectRow(sh,h,{evidence_id:id,id:id,record_id:rid,recordId:rid,record_title:title,file_name:safe,name:safe,mime_type:mime,mimeType:mime,size:bytes.length,sha256:hash,description:String(body.description||f.description||''),file_id:file.getId(),file_url:file.getUrl(),url:file.getUrl(),status:'uploaded',created_at:created,createdAt:created});
  const resourceSheet=getResourcesSheet_(),resourceHeaders=getHeaders(resourceSheet),category=String(body.category||'Evidence'),resourceId=makeStableId_('RES');appendObjectRow(resourceSheet,resourceHeaders,{resource_id:resourceId,record_id:rid,drive_file_id:file.getId(),original_name:safe,display_name:String(body.displayName||safe),mime_type:mime,extension:ext,size:bytes.length,category:category,description:String(body.description||f.description||''),sha256:hash,created_at:created,status:'active',domain_id:rid?String(hv(recordValues,recordHeaders,'domain_id')||''):''});
  indexEntity_('resource',resourceId,String(body.displayName||safe),String(body.description||f.description||''),[],[], 'active',rid?String(hv(recordValues,recordHeaders,'domain_id')||''):'');
  if(rid)refreshRecordMarkdown_(rid);
  logActivity('Uploaded Evidence',safe,rid,title);
  return{ok:true,duplicate:false,status:'uploaded',id:id,resourceId:resourceId,evidence_id:id,name:safe,file_name:safe,description:String(body.description||f.description||''),recordId:rid,record_id:rid,recordTitle:title,url:file.getUrl(),file_url:file.getUrl(),file_id:file.getId(),mimeType:mime,size:bytes.length,sha256:hash,private:isPrivate,createdAt:created};
}
function handleUploadResources_(body){const files=Array.isArray(body.files)?body.files:[];if(!files.length)return{ok:false,error:'Select at least one file.'};if(files.length>10)return{ok:false,error:'Upload at most 10 files per batch.'};const results=[];let failed=0;files.forEach(f=>{try{const r=handleUploadEvidence({file:f,recordId:body.recordId||'',description:body.description||f.description||'',category:body.category||'General File',displayName:f.displayName||f.name});results.push(r);if(!r.ok)failed++;}catch(e){failed++;results.push({ok:false,error:errorMessage(e),name:f.name||''});}});return{ok:failed===0,partial:failed>0&&failed<files.length,failed:failed,uploaded:results.filter(x=>x.ok&&!x.duplicate).length,results:results,error:failed===results.length?'No files were uploaded.':''};}
function handleUpdateResource_(body){const x=body.resource||body,id=String(x.id||x.resourceId||''),sh=getResourcesSheet_(),h=getHeaders(sh),row=findRowById_(sh,id,'resource_id');if(!row)return{ok:false,error:'Resource not found.'};const v=sh.getRange(row,1,1,h.length).getValues()[0],values={display_name:String(x.displayName||hv(v,h,'display_name')||''),description:String(x.description!==undefined?x.description:hv(v,h,'description')||''),category:String(x.category||hv(v,h,'category')||'General File'),status:String(x.status||hv(v,h,'status')||'active')};updateObjectRow(sh,row,h,values);const recordId=String(hv(v,h,'record_id')||'');if(recordId)refreshRecordMarkdown_(recordId);logActivity('Updated Resource',values.display_name,id,recordId);return{ok:true,id:id,resource:values};}
function handleMoveToTrash_(body){const type=String(body.entityType||'record').toLowerCase(),id=String(body.id||'').trim(),trash=getTrashSheet_(),th=getHeaders(trash),trashId=makeStableId_('TRS'),now=nowIso();if(!id)return{ok:false,error:'Entity ID is required.'};let entitySheet,key,row,snapshot,location='';if(type==='record'){entitySheet=getRecordsSheet();key='record_id';row=findRecordRow(id);if(!row)return{ok:false,error:'Record not found.'};const h=getHeaders(entitySheet);snapshot=entitySheet.getRange(row,1,1,h.length).getValues()[0];location=String(hv(snapshot,h,'domain_id')||'');updateObjectRow(entitySheet,row,h,{status:'Trash',deleted_at:now});const ix=getIndexSheet_(),ir=findRowById_(ix,id,'entity_id');if(ir)updateObjectRow(ix,ir,getHeaders(ix),{status:'Trash',updated_at:now});}
else if(type==='resource'){entitySheet=getResourcesSheet_();key='resource_id';row=findRowById_(entitySheet,id,key);if(!row)return{ok:false,error:'Resource not found.'};const h=getHeaders(entitySheet);snapshot=entitySheet.getRange(row,1,1,h.length).getValues()[0];location=String(hv(snapshot,h,'record_id')||'');updateObjectRow(entitySheet,row,h,{status:'trash'});indexEntity_('resource',id,String(hv(snapshot,h,'display_name')||hv(snapshot,h,'original_name')),String(hv(snapshot,h,'description')),[],[],'trash',String(hv(snapshot,h,'domain_id')));}
else if(type==='domain'){entitySheet=getDomainsSheet_();key='domain_id';row=findRowById_(entitySheet,id,key);if(!row)return{ok:false,error:'Domain not found.'};const h=getHeaders(entitySheet);snapshot=entitySheet.getRange(row,1,1,h.length).getValues()[0];location=String(hv(snapshot,h,'drive_folder_id')||'');updateObjectRow(entitySheet,row,h,{status:'archived',updated_at:now});}
else if(type==='template'){entitySheet=getTemplatesSheet_();key='template_id';row=findRowById_(entitySheet,id,key);if(!row)return{ok:false,error:'Template not found.'};const h=getHeaders(entitySheet);snapshot=entitySheet.getRange(row,1,1,h.length).getValues()[0];updateObjectRow(entitySheet,row,h,{status:'archived',updated_at:now});}
else return{ok:false,error:'Unsupported entity type.'};appendObjectRow(trash,th,{trash_id:trashId,entity_type:type,entity_id:id,original_location:location,snapshot_json:JSON.stringify({headers:getHeaders(entitySheet),row:snapshot}),deleted_at:now,status:'trashed'});if(type==='record')refreshRecordMarkdown_(id);logActivity('Moved to Trash',type, id,id);return{ok:true,trashId:trashId,entityType:type,id:id,deletedAt:now};}
function handleListTrash_(){const sh=getTrashSheet_(),h=getHeaders(sh),last=sh.getLastRow();if(last<2)return{ok:true,items:[]};const items=sh.getRange(2,1,last-1,h.length).getValues().map(r=>({trashId:String(hv(r,h,'trash_id')),entityType:String(hv(r,h,'entity_type')),id:String(hv(r,h,'entity_id')),originalLocation:String(hv(r,h,'original_location')),deletedAt:String(hv(r,h,'deleted_at')),status:String(hv(r,h,'status'))})).filter(x=>x.status==='trashed');return{ok:true,items:items};}
function handleRestoreFromTrash_(body){const trashId=String(body.trashId||body.id||''),trash=getTrashSheet_(),th=getHeaders(trash),tr=findRowById_(trash,trashId,'trash_id');if(!tr)return{ok:false,error:'Trash item not found.'};const rec=trash.getRange(tr,1,1,th.length).getValues()[0];if(hv(rec,th,'status')!=='trashed')return{ok:false,error:'This item is no longer in Trash.'};const snap=parseJsonObject_(hv(rec,th,'snapshot_json')),type=String(hv(rec,th,'entity_type')),id=String(hv(rec,th,'entity_id'));let sheet,key,status;if(type==='record'){sheet=getRecordsSheet();key='record_id';status='record';}else if(type==='resource'){sheet=getResourcesSheet_();key='resource_id';status='resource';}else if(type==='domain'){sheet=getDomainsSheet_();key='domain_id';status='domain';}else if(type==='template'){sheet=getTemplatesSheet_();key='template_id';status='template';}else return{ok:false,error:'Unsupported trash item type.'};const row=findRowById_(sheet,id,key);if(!row)return{ok:false,error:'Original entity is missing; recovery snapshot remains in Trash.'};const h=getHeaders(sheet),old=(snap.headers||[]).reduce((o,k,i)=>(o[k]=(snap.row||[])[i],o),{}),restoreStatus=String(old.status||'active');updateObjectRow(sheet,row,h,{status:restoreStatus,deleted_at:''});if(status==='resource'){const current=sheet.getRange(row,1,1,h.length).getValues()[0];indexEntity_('resource',id,String(hv(current,h,'display_name')||hv(current,h,'original_name')),String(hv(current,h,'description')),[],[],restoreStatus,String(hv(current,h,'domain_id')));}updateObjectRow(trash,tr,th,{status:'restored'});if(status==='record'){const r=readRecords(500).find(x=>x.id===id);if(r)indexRecord_(r);refreshRecordMarkdown_(id);}if(status==='domain')updateDomainReadme_(id);logActivity('Restored from Trash',type,id,id);return{ok:true,id:id,entityType:type,status:restoreStatus};}
function handleSafeLink(body){const rid=sanitizeRecordId(body.recordId||body.record_id||'');if(!isValidRecordId(rid))return{ok:false,error:'Invalid Record ID format.'};const sh=getEvidenceSheet(),h=getHeaders(sh),last=sh.getLastRow();let count=0,repaired=0;if(last>1){const rows=sh.getRange(2,1,last-1,h.length).getValues();rows.forEach((row,i)=>{if(String(hv(row,h,'record_id')||'')!==rid)return;count++;const fid=String(hv(row,h,'file_id')||''),url=String(hv(row,h,'file_url')||'');if(fid&&!url)try{const u=DriveApp.getFileById(fid).getUrl();updateObjectRow(sh,i+2,h,{file_url:u,url:u});repaired++;}catch(_){}});}return{ok:true,record_id:rid,linked_count:count,repaired:repaired};}
function handleReconcile(body){const filter=sanitizeRecordId(body.recordId||body.record_id||'');if(filter&&!isValidRecordId(filter))return{ok:false,error:'Invalid Record ID format.'};const sh=getEvidenceSheet(),h=getHeaders(sh),last=sh.getLastRow();let checked=0,repaired=0;if(last>1){const rows=sh.getRange(2,1,last-1,h.length).getValues();rows.forEach((row,i)=>{const rid=String(hv(row,h,'record_id')||'');if(filter&&rid!==filter)return;checked++;const fid=String(hv(row,h,'file_id')||''),url=String(hv(row,h,'file_url')||'');if(fid&&!url)try{const u=DriveApp.getFileById(fid).getUrl();updateObjectRow(sh,i+2,h,{file_url:u,url:u});repaired++;}catch(_){}});}return{ok:true,checked:checked,repaired_urls:repaired,summary:'Checked '+checked+' item(s), repaired '+repaired+' link(s).'};}

// === NEW: Save report HTML to Drive (05_Reports) ===
function handleSaveReportToDrive(body) {
  const html = String(body.html || body.reportHtml || '').trim();
  if (!html) return { ok: false, error: 'Report HTML is empty.' };
  if (html.length > 4 * 1024 * 1024) {
    return { ok: false, error: 'Report is too large to save (max ~4 MB).' };
  }
  const rawTitle = String(body.title || 'SHAMIKH_LABS_Report');
  const safeTitle = rawTitle.replace(/[\\/:*?"<>|\r\n]/g, '_').slice(0, 80) || 'SHAMIKH_LABS_Report';
  const ts = Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'GMT', 'yyyy-MM-dd_HHmmss');
  const fileName = safeTitle + '_' + ts + '.html';
  const folder = getOrCreateReportsFolder_();
  const blob = Utilities.newBlob(html, 'text/html', fileName);
  const file = folder.createFile(blob);
  const url = file.getUrl();
  logActivity('Saved Report to Drive', fileName, '', safeTitle);
  return { ok: true, file_id: file.getId(), file_url: url, name: fileName, size: html.length };
}

function initializeShamikhLabs(){const ss=getSpreadsheet();getRecordsSheet();getEvidenceSheet();getActivitySheet();getDomainsSheet_();getTemplatesSheet_();getRelationshipsSheet_();getResourcesSheet_();getIndexSheet_();getTrashSheet_();getOperationsSheet_();ensureInitialDomains_();getRootFolder();getOrCreateEvidenceFolder();getOrCreateReportsFolder_();getOrCreateChild(getRootFolder(),'Backups');readDomains_().forEach(d=>{const folder=getOrCreateChild(getOrCreateChild(getRootFolder(),'Domains'),d.id);const row=findRowById_(getDomainsSheet_(),d.id,'domain_id');updateObjectRow(getDomainsSheet_(),row,getHeaders(getDomainsSheet_()),{drive_folder_id:folder.getId()});});const indexed=rebuildSearchIndex_();updateRootReadme_();return{ok:true,message:'Additive workspace schema initialized. Legacy records/files were not moved or deleted.',spreadsheetId:ss.getId(),spreadsheetUrl:ss.getUrl(),indexed:indexed.indexed,timestamp:nowIso()};}

function handleCreateBackup_(){const ss=getSpreadsheet(),tables={};ss.getSheets().forEach(s=>tables[s.getName()]=s.getDataRange().getValues());const metadata={format:'SHAMIKH_LABS_BACKUP_V1',createdAt:nowIso(),spreadsheetId:ss.getId(),tables:tables};const blobs=[Utilities.newBlob(JSON.stringify(metadata,null,2),'application/json','metadata.json')],items=[],ids={};function addFile(id){id=String(id||'');if(!id||ids[id])return;ids[id]=true;const f=DriveApp.getFileById(id),safe=f.getName().replace(/[\\/:*?"<>|]/g,'_').slice(0,100)||'file',b=f.getBlob().setName(id+'_'+safe),bytes=b.getBytes();items.push({id:id,name:b.getName(),size:bytes.length,sha256:digestHex_(bytes)});blobs.push(b);}const records=getRecordsSheet(),rh=getHeaders(records),rn=records.getLastRow();if(rn>1)records.getRange(2,1,rn-1,rh.length).getValues().forEach(r=>{addFile(hv(r,rh,'document_id'));addFile(hv(r,rh,'markdown_file_id'));});const ev=getEvidenceSheet(),eh=getHeaders(ev),en=ev.getLastRow();if(en>1)ev.getRange(2,1,en-1,eh.length).getValues().forEach(r=>addFile(hv(r,eh,'file_id')));const ds=getDomainsSheet_(),dh=getHeaders(ds),dn=ds.getLastRow();if(dn>1)ds.getRange(2,1,dn-1,dh.length).getValues().forEach(r=>addFile(hv(r,dh,'readme_file_id')));const rs=getResourcesSheet_(),sh=getHeaders(rs),sn=rs.getLastRow();if(sn>1)rs.getRange(2,1,sn-1,sh.length).getValues().forEach(r=>addFile(hv(r,sh,'drive_file_id')));addFile(SCRIPT_PROP.getProperty('ROOT_README_FILE_ID'));const total=blobs.reduce((n,b)=>n+b.getBytes().length,0);if(total>35*1024*1024)throw new Error('Backup exceeds the safe 35 MiB archive limit. Use smaller batches; no backup was written.');const manifest={format:'SHAMIKH_LABS_BACKUP_MANIFEST_V1',createdAt:nowIso(),spreadsheetId:ss.getId(),fileCount:items.length,files:items,metadataIncluded:true};blobs.push(Utilities.newBlob(JSON.stringify(manifest,null,2),'application/json','manifest.json'));const zip=Utilities.zip(blobs,'SHAMIKH_LABS_Backup_'+Utilities.formatDate(new Date(),Session.getScriptTimeZone()||'GMT','yyyyMMdd_HHmmss')+'.zip');const folder=getOrCreateChild(getRootFolder(),'Backups'),saved=folder.createFile(zip);logActivity('Created Backup','Primary Drive ZIP; '+items.length+' files and metadata.',saved.getId(),saved.getName());return{ok:true,destination:'primary_drive',fileId:saved.getId(),url:saved.getUrl(),name:saved.getName(),size:saved.getSize(),fileCount:items.length,manifestSummary:{format:manifest.format,fileCount:manifest.fileCount,metadataIncluded:true},otherDestinations:{localZip:'not available in Apps Script web app flow',secondaryDrive:'OAuth authorization not configured'}};}
function digestHex_(bytes){return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,bytes).map(b=>('0'+(b<0?b+256:b).toString(16)).slice(-2)).join('');}
function handleValidateBackup_(body){const id=String(body.fileId||body.backupFileId||'').trim();if(!id)return{ok:false,error:'Backup file ID is required.'};const blobs=Utilities.unzip(DriveApp.getFileById(id).getBlob()),files={};blobs.forEach(b=>files[b.getName()]=b);if(!files['manifest.json']||!files['metadata.json'])return{ok:false,error:'Backup is missing its manifest or metadata.'};const manifest=JSON.parse(files['manifest.json'].getDataAsString('UTF-8')),metadata=JSON.parse(files['metadata.json'].getDataAsString('UTF-8'));if(manifest.format!=='SHAMIKH_LABS_BACKUP_MANIFEST_V1'||metadata.format!=='SHAMIKH_LABS_BACKUP_V1')return{ok:false,error:'Unsupported backup format.'};const failures=[];manifest.files.forEach(x=>{const b=files[x.name];if(!b)failures.push('Missing file: '+x.name);else if(digestHex_(b.getBytes())!==x.sha256)failures.push('Checksum mismatch: '+x.name);});return{ok:failures.length===0,valid:failures.length===0,metadataTableCount:Object.keys(metadata.tables||{}).length,resourceFileCount:manifest.fileCount,failures:failures,applied:false,message:'Validation only. No existing data was overwritten.'};}
function auditAndSecureLegacySharing(){const sh=getEvidenceSheet(),h=getHeaders(sh),last=sh.getLastRow(),report={checked:0,secured:0,errors:[]};if(last>1)sh.getRange(2,1,last-1,h.length).getValues().forEach((r,i)=>{const id=String(hv(r,h,'file_id')||'');if(!id)return;report.checked++;try{DriveApp.getFileById(id).setSharing(DriveApp.Access.PRIVATE,DriveApp.Permission.VIEW);report.secured++;}catch(e){report.errors.push({row:i+2,fileId:id,error:errorMessage(e)});}});logActivity('Audited Drive Sharing','Checked '+report.checked+' evidence files; set private '+report.secured+'.','','');return report;}
function migrateLegacyRecords(){if(SCRIPT_PROP.getProperty('MIGRATION_COMPLETE_AT'))return{ok:true,complete:true,alreadyComplete:true,backupFileId:SCRIPT_PROP.getProperty('MIGRATION_BACKUP_ID')};const sh=getRecordsSheet(),h=getHeaders(sh),last=sh.getLastRow();if(last<2)return{ok:true,complete:true,processed:0};let start=parseInt(SCRIPT_PROP.getProperty('MIGRATION_NEXT_ROW')||'2',10);if(start<2||start>last)start=2;if(!SCRIPT_PROP.getProperty('MIGRATION_BACKUP_ID')){const backup=handleCreateBackup_();SCRIPT_PROP.setProperty('MIGRATION_BACKUP_ID',backup.fileId);}getDomainsSheet_();getResourcesSheet_();getRelationshipsSheet_();getTemplatesSheet_();getIndexSheet_();ensureInitialDomains_();const end=Math.min(last,start+9),rows=sh.getRange(start,1,end-start+1,h.length).getValues(),errors=[],domains={},report={startedAt:nowIso(),startRow:start,endRow:end,processed:rows.length,records:[],errors:[]};let moved=0;rows.forEach((r,i)=>{const row=start+i;try{let id=String(hv(r,h,'record_id')||hv(r,h,'id')||'');if(!id)id=generateRecordId();const category=String(hv(r,h,'category')||hv(r,h,'domain')||'General'),domain=resolveDomain_(String(hv(r,h,'domain_id')||''),category),folder=getRecordFolder(String(hv(r,h,'type')||'knowledge'),domain.id,id),docId=String(hv(r,h,'document_id')||'');updateObjectRow(sh,row,h,{record_id:id,id:id,domain_id:domain.id,record_folder_id:folder.getId()});if(docId)DriveApp.getFileById(docId).moveTo(folder);const evidence=getEvidenceSheet(),eh=getHeaders(evidence),en=evidence.getLastRow();if(en>1)evidence.getRange(2,1,en-1,eh.length).getValues().forEach((er,ei)=>{if(String(hv(er,eh,'record_id')||hv(er,eh,'recordId')||'')!==id)return;const fid=String(hv(er,eh,'file_id')||'');if(fid){const f=DriveApp.getFileById(fid);f.moveTo(folder);f.setSharing(DriveApp.Access.PRIVATE,DriveApp.Permission.VIEW);moved++;}});const record={id:id,title:String(hv(r,h,'title')||''),summary:String(hv(r,h,'summary')||hv(r,h,'description')||''),tags:parseTags(hv(r,h,'tags')),keywords:parseTags(hv(r,h,'keywords')),updatedAt:nowIso(),status:String(hv(r,h,'status')||'active'),domainId:domain.id};indexRecord_(record);refreshRecordMarkdown_(id);domains[domain.id]=true;report.records.push({row:row,id:id,domainId:domain.id,documentId:docId,preservedRecordId:true,preservedDocumentId:!!docId});}catch(e){errors.push({row:row,error:errorMessage(e)});}});report.errors=errors;report.completedAt=nowIso();Object.keys(domains).forEach(id=>{try{updateDomainReadme_(id);}catch(e){errors.push({domainId:id,error:errorMessage(e)});}});const next=errors.length?start:end+1,complete=!errors.length&&next>last;SCRIPT_PROP.setProperty('MIGRATION_NEXT_ROW',complete?'2':String(next));if(complete)SCRIPT_PROP.setProperty('MIGRATION_COMPLETE_AT',nowIso());report.complete=complete;report.nextRow=complete?null:next;report.backupFileId=SCRIPT_PROP.getProperty('MIGRATION_BACKUP_ID');const reportFolder=getOrCreateChild(getRootFolder(),'Migration Reports');reportFolder.createFile(Utilities.newBlob(JSON.stringify(report,null,2),'application/json','migration_'+start+'_'+end+'.json'));return{ok:errors.length===0,partial:errors.length>0&&moved>0,processed:rows.length,nextRow:report.nextRow,complete:complete,errors:errors,backupFileId:report.backupFileId,preservedRecordIds:true,preservedDocumentIds:true,filesMoved:moved};}

// Authorize Google Docs service
function authorizeGoogleDocs() {
  const doc = DocumentApp.create('SHAMIKH_LABS_AUTH_TEST');
  const id = doc.getId();
  doc.getBody().appendParagraph('Authorization test');
  doc.saveAndClose();
  DriveApp.getFileById(id).setTrashed(true);
  return {
    ok: true,
    message: 'Google Docs authorization completed.'
  };
}

// Retry document creation for an existing record without creating a new record
function retryRecordDocumentByTitle(title) {
  const sh = getRecordsSheet();
  const headers = getHeaders(sh);
  const titleCol = headers.indexOf('title');
  const last = sh.getLastRow();

  if (titleCol < 0 || last < 2) {
    throw new Error('No records found.');
  }

  for (let row = 2; row <= last; row++) {
    const currentTitle = String(
      sh.getRange(row, titleCol + 1).getValue() || ''
    ).trim();

    if (currentTitle !== title.trim()) continue;

    const values = sh.getRange(row, 1, 1, headers.length).getValues()[0];
    const id = String(hv(values, headers, 'record_id') || '');

    const record = {
      id: id,
      type: String(hv(values, headers, 'type') || 'knowledge'),
      title: currentTitle,
      category: String(hv(values, headers, 'category') || 'General'),
      summary: String(hv(values, headers, 'summary') || ''),
      theory: String(hv(values, headers, 'theory') || ''),
      procedure: String(hv(values, headers, 'procedure') || ''),
      result: String(hv(values, headers, 'result') || ''),
      lessons: String(hv(values, headers, 'lessons') || ''),
      proficiency: String(hv(values, headers, 'proficiency') || ''),
      tags: parseTags(hv(values, headers, 'tags')),
      code: String(hv(values, headers, 'code') || ''),
      codeLanguage: String(hv(values, headers, 'code_language') || '')
    };

    const meta = createOrUpdateRecordDocument(
      record, id, row, headers, sh
    );

    updateObjectRow(sh, row, headers, meta);
    logActivity('Document Created', 'Document created or updated successfully.', id, currentTitle);

    return {
      ok: true,
      record_id: id,
      document_url: meta.document_url,
      document_status: meta.document_status
    };
  }

  throw new Error('Record not found: ' + title);
}
