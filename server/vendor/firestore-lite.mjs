import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);
var hr=()=>{};var js={NODE_CLIENT:!1,NODE_ADMIN:!1,SDK_VERSION:"${JSCORE_VERSION}"};var pr=function(t){let e=[],n=0;for(let r=0;r<t.length;r++){let s=t.charCodeAt(r);s<128?e[n++]=s:s<2048?(e[n++]=s>>6|192,e[n++]=s&63|128):(s&64512)===55296&&r+1<t.length&&(t.charCodeAt(r+1)&64512)===56320?(s=65536+((s&1023)<<10)+(t.charCodeAt(++r)&1023),e[n++]=s>>18|240,e[n++]=s>>12&63|128,e[n++]=s>>6&63|128,e[n++]=s&63|128):(e[n++]=s>>12|224,e[n++]=s>>6&63|128,e[n++]=s&63|128)}return e},zs=function(t){let e=[],n=0,r=0;for(;n<t.length;){let s=t[n++];if(s<128)e[r++]=String.fromCharCode(s);else if(s>191&&s<224){let i=t[n++];e[r++]=String.fromCharCode((s&31)<<6|i&63)}else if(s>239&&s<365){let i=t[n++],a=t[n++],p=t[n++],m=((s&7)<<18|(i&63)<<12|(a&63)<<6|p&63)-65536;e[r++]=String.fromCharCode(55296+(m>>10)),e[r++]=String.fromCharCode(56320+(m&1023))}else{let i=t[n++],a=t[n++];e[r++]=String.fromCharCode((s&15)<<12|(i&63)<<6|a&63)}}return e.join("")},mr={byteToCharMap_:null,charToByteMap_:null,byteToCharMapWebSafe_:null,charToByteMapWebSafe_:null,ENCODED_VALS_BASE:"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789",get ENCODED_VALS(){return this.ENCODED_VALS_BASE+"+/="},get ENCODED_VALS_WEBSAFE(){return this.ENCODED_VALS_BASE+"-_."},HAS_NATIVE_SUPPORT:typeof atob=="function",encodeByteArray(t,e){if(!Array.isArray(t))throw Error("encodeByteArray takes an array as a parameter");this.init_();let n=e?this.byteToCharMapWebSafe_:this.byteToCharMap_,r=[];for(let s=0;s<t.length;s+=3){let i=t[s],a=s+1<t.length,p=a?t[s+1]:0,m=s+2<t.length,_=m?t[s+2]:0,w=i>>2,E=(i&3)<<4|p>>4,T=(p&15)<<2|_>>6,L=_&63;m||(L=64,a||(T=64)),r.push(n[w],n[E],n[T],n[L])}return r.join("")},encodeString(t,e){return this.HAS_NATIVE_SUPPORT&&!e?btoa(t):this.encodeByteArray(pr(t),e)},decodeString(t,e){return this.HAS_NATIVE_SUPPORT&&!e?atob(t):zs(this.decodeStringToByteArray(t,e))},decodeStringToByteArray(t,e){this.init_();let n=e?this.charToByteMapWebSafe_:this.charToByteMap_,r=[];for(let s=0;s<t.length;){let i=n[t.charAt(s++)],p=s<t.length?n[t.charAt(s)]:0;++s;let _=s<t.length?n[t.charAt(s)]:64;++s;let E=s<t.length?n[t.charAt(s)]:64;if(++s,i==null||p==null||_==null||E==null)throw new Ht;let T=i<<2|p>>4;if(r.push(T),_!==64){let L=p<<4&240|_>>2;if(r.push(L),E!==64){let V=_<<6&192|E;r.push(V)}}}return r},init_(){if(!this.byteToCharMap_){this.byteToCharMap_={},this.charToByteMap_={},this.byteToCharMapWebSafe_={},this.charToByteMapWebSafe_={};for(let t=0;t<this.ENCODED_VALS.length;t++)this.byteToCharMap_[t]=this.ENCODED_VALS.charAt(t),this.charToByteMap_[this.byteToCharMap_[t]]=t,this.byteToCharMapWebSafe_[t]=this.ENCODED_VALS_WEBSAFE.charAt(t),this.charToByteMapWebSafe_[this.byteToCharMapWebSafe_[t]]=t,t>=this.ENCODED_VALS_BASE.length&&(this.charToByteMap_[this.ENCODED_VALS_WEBSAFE.charAt(t)]=t,this.charToByteMapWebSafe_[this.ENCODED_VALS.charAt(t)]=t)}}},Ht=class extends Error{constructor(){super(...arguments),this.name="DecodeBase64StringError"}},Gs=function(t){let e=pr(t);return mr.encodeByteArray(e,!0)},Me=function(t){return Gs(t).replace(/\./g,"")},gr=function(t){try{return mr.decodeString(t,!0)}catch(e){console.error("base64Decode failed: ",e)}return null};function Hs(){if(typeof self<"u")return self;if(typeof window<"u")return window;if(typeof global<"u")return global;throw new Error("Unable to locate global object.")}var Ws=()=>Hs().__FIREBASE_DEFAULTS__,qs=()=>{if(typeof process>"u"||typeof process.env>"u")return;let t=process.env.__FIREBASE_DEFAULTS__;if(t)return JSON.parse(t)},Ks=()=>{if(typeof document>"u")return;let t;try{t=document.cookie.match(/__FIREBASE_DEFAULTS__=([^;]+)/)}catch{return}let e=t&&gr(t[1]);return e&&JSON.parse(e)},yr=()=>{try{return hr()||Ws()||qs()||Ks()}catch(t){console.info(`Unable to get __FIREBASE_DEFAULTS__ due to: ${t}`);return}},Ys=t=>yr()?.emulatorHosts?.[t],_r=t=>{let e=Ys(t);if(!e)return;let n=e.lastIndexOf(":");if(n<=0||n+1===e.length)throw new Error(`Invalid host ${e} with no separate hostname and port!`);let r=parseInt(e.substring(n+1),10);return e[0]==="["?[e.substring(1,n-1),r]:[e.substring(0,n),r]},Wt=()=>yr()?.config;var ut=class{constructor(){this.reject=()=>{},this.resolve=()=>{},this.promise=new Promise((e,n)=>{this.resolve=e,this.reject=n})}wrapCallback(e){return(n,r)=>{n?this.reject(n):this.resolve(r),typeof e=="function"&&(this.promise.catch(()=>{}),e.length===1?e(n):e(n,r))}}};function br(t,e){if(t.uid)throw new Error('The "uid" field is no longer supported by mockUserToken. Please use "sub" instead for Firebase Auth User ID.');let n={alg:"none",type:"JWT"},r=e||"demo-project",s=t.iat||0,i=t.sub||t.user_id;if(!i)throw new Error("mockUserToken must contain 'sub' or 'user_id' field!");let a={iss:`https://securetoken.google.com/${r}`,aud:r,iat:s,exp:s+3600,auth_time:s,sub:i,user_id:i,firebase:{sign_in_provider:"custom",identities:{}},...t};return[Me(JSON.stringify(n)),Me(JSON.stringify(a)),""].join(".")}function Er(){try{return typeof indexedDB=="object"}catch{return!1}}function wr(){return new Promise((t,e)=>{try{let n=!0,r="validate-browser-context-for-indexeddb-analytics-module",s=self.indexedDB.open(r);s.onsuccess=()=>{s.result.close(),n||self.indexedDB.deleteDatabase(r),t(!0)},s.onupgradeneeded=()=>{n=!1},s.onerror=()=>{e(s.error?.message||"")}}catch(n){e(n)}})}var Qs="FirebaseError",X=class t extends Error{constructor(e,n,r){super(n),this.code=e,this.customData=r,this.name=Qs,Object.setPrototypeOf(this,t.prototype),Error.captureStackTrace&&Error.captureStackTrace(this,Fe.prototype.create)}},Fe=class{constructor(e,n,r){this.service=e,this.serviceName=n,this.errors=r}create(e,...n){let r=n[0]||{},s=`${this.service}/${e}`,i=this.errors[e],a=i?Xs(i,r):"Error",p=`${this.serviceName}: ${a} (${s}).`;return new X(s,p,r)}};function Xs(t,e){try{let n=0,r="";for(;n<t.length;){let s=t.indexOf("{$",n);if(s===-1){r+=t.substring(n);break}let i=t.indexOf("}",s+2);if(i===-1){r+=t.substring(n);break}let a=t.substring(s+2,i),p=e[a];r+=t.substring(n,s)+(p!=null?String(p):`<${a}?>`),n=i+1}return r}catch{return t}}function oe(t,e){if(t===e)return!0;let n=Object.keys(t),r=Object.keys(e);for(let s of n){if(!r.includes(s))return!1;let i=t[s],a=e[s];if(dr(i)&&dr(a)){if(!oe(i,a))return!1}else if(i!==a)return!1}for(let s of r)if(!n.includes(s))return!1;return!0}function dr(t){return t!==null&&typeof t=="object"}var Ga=14400*1e3;function $(t){return t&&t._delegate?t._delegate:t}function qt(t){try{return(t.startsWith("http://")||t.startsWith("https://")?new URL(t).hostname:t).endsWith(".cloudworkstations.dev")}catch{return!1}}async function Tr(t){return(await fetch(t,{credentials:"include"})).ok}js.NODE_CLIENT=!0;var J=class{constructor(e,n,r){this.name=e,this.instanceFactory=n,this.type=r,this.multipleInstances=!1,this.serviceProps={},this.instantiationMode="LAZY",this.onInstanceCreated=null}setInstantiationMode(e){return this.instantiationMode=e,this}setMultipleInstances(e){return this.multipleInstances=e,this}setServiceProps(e){return this.serviceProps=e,this}setInstanceCreatedCallback(e){return this.onInstanceCreated=e,this}};var ae="[DEFAULT]";var Kt=class{constructor(e,n){this.name=e,this.container=n,this.component=null,this.instances=new Map,this.instancesDeferred=new Map,this.instancesOptions=new Map,this.onInitCallbacks=new Map}get(e){let n=this.normalizeInstanceIdentifier(e);if(!this.instancesDeferred.has(n)){let r=new ut;if(this.instancesDeferred.set(n,r),this.isInitialized(n)||this.shouldAutoInitialize())try{let s=this.getOrInitializeService({instanceIdentifier:n});s&&r.resolve(s)}catch{}}return this.instancesDeferred.get(n).promise}getImmediate(e){let n=this.normalizeInstanceIdentifier(e?.identifier),r=e?.optional??!1;if(this.isInitialized(n)||this.shouldAutoInitialize())try{return this.getOrInitializeService({instanceIdentifier:n})}catch(s){if(r)return null;throw s}else{if(r)return null;throw Error(`Service ${this.name} is not available`)}}getComponent(){return this.component}setComponent(e){if(e.name!==this.name)throw Error(`Mismatching Component ${e.name} for Provider ${this.name}.`);if(this.component)throw Error(`Component for ${this.name} has already been provided`);if(this.component=e,!!this.shouldAutoInitialize()){if(Zs(e))try{this.getOrInitializeService({instanceIdentifier:ae})}catch{}for(let[n,r]of this.instancesDeferred.entries()){let s=this.normalizeInstanceIdentifier(n);try{let i=this.getOrInitializeService({instanceIdentifier:s});r.resolve(i)}catch{}}}}clearInstance(e=ae){this.instancesDeferred.delete(e),this.instancesOptions.delete(e),this.instances.delete(e)}async delete(){let e=Array.from(this.instances.values());await Promise.all([...e.filter(n=>"INTERNAL"in n).map(n=>n.INTERNAL.delete()),...e.filter(n=>"_delete"in n).map(n=>n._delete())])}isComponentSet(){return this.component!=null}isInitialized(e=ae){return this.instances.has(e)}getOptions(e=ae){return this.instancesOptions.get(e)||{}}initialize(e={}){let{options:n={}}=e,r=this.normalizeInstanceIdentifier(e.instanceIdentifier);if(this.isInitialized(r))throw Error(`${this.name}(${r}) has already been initialized`);if(!this.isComponentSet())throw Error(`Component ${this.name} has not been registered yet`);let s=this.getOrInitializeService({instanceIdentifier:r,options:n});for(let[i,a]of this.instancesDeferred.entries()){let p=this.normalizeInstanceIdentifier(i);r===p&&a.resolve(s)}return s}onInit(e,n){let r=this.normalizeInstanceIdentifier(n),s=this.onInitCallbacks.get(r)??new Set;s.add(e),this.onInitCallbacks.set(r,s);let i=this.instances.get(r);return i&&e(i,r),()=>{s.delete(e)}}invokeOnInitCallbacks(e,n){let r=this.onInitCallbacks.get(n);if(r)for(let s of r)try{s(e,n)}catch{}}getOrInitializeService({instanceIdentifier:e,options:n={}}){let r=this.instances.get(e);if(!r&&this.component&&(r=this.component.instanceFactory(this.container,{instanceIdentifier:Js(e),options:n}),this.instances.set(e,r),this.instancesOptions.set(e,n),this.invokeOnInitCallbacks(r,e),this.component.onInstanceCreated))try{this.component.onInstanceCreated(this.container,e,r)}catch{}return r||null}normalizeInstanceIdentifier(e=ae){return this.component?this.component.multipleInstances?e:ae:e}shouldAutoInitialize(){return!!this.component&&this.component.instantiationMode!=="EXPLICIT"}};function Js(t){return t===ae?void 0:t}function Zs(t){return t.instantiationMode==="EAGER"}var lt=class{constructor(e){this.name=e,this.providers=new Map}addComponent(e){let n=this.getProvider(e.name);if(n.isComponentSet())throw new Error(`Component ${e.name} has already been registered with ${this.name}`);n.setComponent(e)}addOrOverwriteComponent(e){this.getProvider(e.name).isComponentSet()&&this.providers.delete(e.name),this.addComponent(e)}getProvider(e){if(this.providers.has(e))return this.providers.get(e);let n=new Kt(e,this);return this.providers.set(e,n),n}getProviders(){return Array.from(this.providers.values())}};var ei=[],A;(function(t){t[t.DEBUG=0]="DEBUG",t[t.VERBOSE=1]="VERBOSE",t[t.INFO=2]="INFO",t[t.WARN=3]="WARN",t[t.ERROR=4]="ERROR",t[t.SILENT=5]="SILENT"})(A||(A={}));var ti={debug:A.DEBUG,verbose:A.VERBOSE,info:A.INFO,warn:A.WARN,error:A.ERROR,silent:A.SILENT},ni=A.INFO,ri={[A.DEBUG]:"log",[A.VERBOSE]:"log",[A.INFO]:"info",[A.WARN]:"warn",[A.ERROR]:"error"},si=(t,e,...n)=>{if(e<t.logLevel)return;let r=new Date().toISOString(),s=ri[e];if(s)console[s](`[${r}]  ${t.name}:`,...n);else throw new Error(`Attempted to log a message with an invalid logType (value: ${e})`)},ye=class{constructor(e){this.name=e,this._logLevel=ni,this._logHandler=si,this._userLogHandler=null,ei.push(this)}get logLevel(){return this._logLevel}set logLevel(e){if(!(e in A))throw new TypeError(`Invalid value "${e}" assigned to \`logLevel\``);this._logLevel=e}setLogLevel(e){this._logLevel=typeof e=="string"?ti[e]:e}get logHandler(){return this._logHandler}set logHandler(e){if(typeof e!="function")throw new TypeError("Value assigned to `logHandler` must be a function");this._logHandler=e}get userLogHandler(){return this._userLogHandler}set userLogHandler(e){this._userLogHandler=e}debug(...e){this._userLogHandler&&this._userLogHandler(this,A.DEBUG,...e),this._logHandler(this,A.DEBUG,...e)}log(...e){this._userLogHandler&&this._userLogHandler(this,A.VERBOSE,...e),this._logHandler(this,A.VERBOSE,...e)}info(...e){this._userLogHandler&&this._userLogHandler(this,A.INFO,...e),this._logHandler(this,A.INFO,...e)}warn(...e){this._userLogHandler&&this._userLogHandler(this,A.WARN,...e),this._logHandler(this,A.WARN,...e)}error(...e){this._userLogHandler&&this._userLogHandler(this,A.ERROR,...e),this._logHandler(this,A.ERROR,...e)}};var ii=(t,e)=>e.some(n=>t instanceof n),Ar,Ir;function oi(){return Ar||(Ar=[IDBDatabase,IDBObjectStore,IDBIndex,IDBCursor,IDBTransaction])}function ai(){return Ir||(Ir=[IDBCursor.prototype.advance,IDBCursor.prototype.continue,IDBCursor.prototype.continuePrimaryKey])}var Sr=new WeakMap,Qt=new WeakMap,Nr=new WeakMap,Yt=new WeakMap,Jt=new WeakMap;function ci(t){let e=new Promise((n,r)=>{let s=()=>{t.removeEventListener("success",i),t.removeEventListener("error",a)},i=()=>{n(q(t.result)),s()},a=()=>{r(t.error),s()};t.addEventListener("success",i),t.addEventListener("error",a)});return e.then(n=>{n instanceof IDBCursor&&Sr.set(n,t)}).catch(()=>{}),Jt.set(e,t),e}function ui(t){if(Qt.has(t))return;let e=new Promise((n,r)=>{let s=()=>{t.removeEventListener("complete",i),t.removeEventListener("error",a),t.removeEventListener("abort",a)},i=()=>{n(),s()},a=()=>{r(t.error||new DOMException("AbortError","AbortError")),s()};t.addEventListener("complete",i),t.addEventListener("error",a),t.addEventListener("abort",a)});Qt.set(t,e)}var Xt={get(t,e,n){if(t instanceof IDBTransaction){if(e==="done")return Qt.get(t);if(e==="objectStoreNames")return t.objectStoreNames||Nr.get(t);if(e==="store")return n.objectStoreNames[1]?void 0:n.objectStore(n.objectStoreNames[0])}return q(t[e])},set(t,e,n){return t[e]=n,!0},has(t,e){return t instanceof IDBTransaction&&(e==="done"||e==="store")?!0:e in t}};function xr(t){Xt=t(Xt)}function li(t){return t===IDBDatabase.prototype.transaction&&!("objectStoreNames"in IDBTransaction.prototype)?function(e,...n){let r=t.call(ft(this),e,...n);return Nr.set(r,e.sort?e.sort():[e]),q(r)}:ai().includes(t)?function(...e){return t.apply(ft(this),e),q(Sr.get(this))}:function(...e){return q(t.apply(ft(this),e))}}function fi(t){return typeof t=="function"?li(t):(t instanceof IDBTransaction&&ui(t),ii(t,oi())?new Proxy(t,Xt):t)}function q(t){if(t instanceof IDBRequest)return ci(t);if(Yt.has(t))return Yt.get(t);let e=fi(t);return e!==t&&(Yt.set(t,e),Jt.set(e,t)),e}var ft=t=>Jt.get(t);function Dr(t,e,{blocked:n,upgrade:r,blocking:s,terminated:i}={}){let a=indexedDB.open(t,e),p=q(a);return r&&a.addEventListener("upgradeneeded",m=>{r(q(a.result),m.oldVersion,m.newVersion,q(a.transaction),m)}),n&&a.addEventListener("blocked",m=>n(m.oldVersion,m.newVersion,m)),p.then(m=>{i&&m.addEventListener("close",()=>i()),s&&m.addEventListener("versionchange",_=>s(_.oldVersion,_.newVersion,_))}).catch(()=>{}),p}var hi=["get","getKey","getAll","getAllKeys","count"],di=["put","add","delete","clear"],Zt=new Map;function vr(t,e){if(!(t instanceof IDBDatabase&&!(e in t)&&typeof e=="string"))return;if(Zt.get(e))return Zt.get(e);let n=e.replace(/FromIndex$/,""),r=e!==n,s=di.includes(n);if(!(n in(r?IDBIndex:IDBObjectStore).prototype)||!(s||hi.includes(n)))return;let i=async function(a,...p){let m=this.transaction(a,s?"readwrite":"readonly"),_=m.store;return r&&(_=_.index(p.shift())),(await Promise.all([_[n](...p),s&&m.done]))[0]};return Zt.set(e,i),i}xr(t=>({...t,get:(e,n,r)=>vr(e,n)||t.get(e,n,r),has:(e,n)=>!!vr(e,n)||t.has(e,n)}));var tn=class{constructor(e){this.container=e}getPlatformInfoString(){return this.container.getProviders().map(n=>{if(pi(n)){let r=n.getImmediate();return`${r.library}/${r.version}`}else return null}).filter(n=>n).join(" ")}};function pi(t){return t.getComponent()?.type==="VERSION"}var nn="@firebase/app",Or="0.16.7";var ee=new ye("@firebase/app"),mi="@firebase/app-compat",gi="@firebase/analytics-compat",yi="@firebase/analytics",_i="@firebase/app-check-compat",bi="@firebase/app-check",Ei="@firebase/auth",wi="@firebase/auth-compat",Ti="@firebase/crashlytics",Ai="@firebase/database",Ii="@firebase/data-connect",Si="@firebase/database-compat",Ni="@firebase/functions",xi="@firebase/functions-compat",vi="@firebase/installations",Di="@firebase/installations-compat",Oi="@firebase/messaging",Vi="@firebase/messaging-compat",Ri="@firebase/performance",Pi="@firebase/performance-compat",Ci="@firebase/remote-config",Li="@firebase/remote-config-compat",ki="@firebase/storage",Mi="@firebase/storage-compat",Fi="@firebase/firestore",Bi="@firebase/ai",Ui="@firebase/firestore-compat",$i="firebase",ji="13.4.0";var rn="[DEFAULT]",zi={[nn]:"fire-core",[mi]:"fire-core-compat",[yi]:"fire-analytics",[gi]:"fire-analytics-compat",[bi]:"fire-app-check",[_i]:"fire-app-check-compat",[Ei]:"fire-auth",[wi]:"fire-auth-compat",[Ti]:"fire-cls",[Ai]:"fire-rtdb",[Ii]:"fire-data-connect",[Si]:"fire-rtdb-compat",[Ni]:"fire-fn",[xi]:"fire-fn-compat",[vi]:"fire-iid",[Di]:"fire-iid-compat",[Oi]:"fire-fcm",[Vi]:"fire-fcm-compat",[Ri]:"fire-perf",[Pi]:"fire-perf-compat",[Ci]:"fire-rc",[Li]:"fire-rc-compat",[ki]:"fire-gcs",[Mi]:"fire-gcs-compat",[Fi]:"fire-fst",[Ui]:"fire-fst-compat",[Bi]:"fire-vertex","fire-js":"fire-js",[$i]:"fire-js-all"};var ht=new Map,Gi=new Map,sn=new Map;function Vr(t,e){try{t.container.addComponent(e)}catch(n){ee.debug(`Component ${e.name} failed to register with FirebaseApp ${t.name}`,n)}}function Be(t){let e=t.name;if(sn.has(e))return ee.debug(`There were multiple attempts to register component ${e}.`),!1;sn.set(e,t);for(let n of ht.values())Vr(n,t);for(let n of Gi.values())Vr(n,t);return!0}function Lr(t,e){let n=t.container.getProvider("heartbeat").getImmediate({optional:!0});return n&&n.triggerHeartbeat(),t.container.getProvider(e)}function kr(t){return t==null?!1:t.settings!==void 0}var Hi={"no-app":"No Firebase App '{$appName}' has been created - call initializeApp() first","bad-app-name":"Illegal App name: '{$appName}'","duplicate-app":"Firebase App named '{$appName}' already exists with different {$mismatchedParam}. Existing: '{$oldValue}'. New: '{$newValue}'.","app-deleted":"Firebase App named '{$appName}' already deleted","server-app-deleted":"Firebase Server App has been deleted","no-options":"Need to provide options, when not being deployed to hosting via source.","invalid-app-argument":"firebase.{$appName}() takes either no argument or a Firebase App instance.","invalid-log-argument":"First argument to `onLog` must be null or a function.","idb-open":"Error thrown when opening IndexedDB. Original error: {$originalErrorMessage}.","idb-get":"Error thrown when reading from IndexedDB. Original error: {$originalErrorMessage}.","idb-set":"Error thrown when writing to IndexedDB. Original error: {$originalErrorMessage}.","idb-delete":"Error thrown when deleting from IndexedDB. Original error: {$originalErrorMessage}.","finalization-registry-not-supported":"FirebaseServerApp deleteOnDeref field defined but the JS runtime does not support FinalizationRegistry.","invalid-server-app-environment":"FirebaseServerApp is not for use in browser environments."},Z=new Fe("app","Firebase",Hi);var on=class{constructor(e,n,r){this._isDeleted=!1,this._options={...e},this._config={...n},this._name=n.name,this._automaticDataCollectionEnabled=n.automaticDataCollectionEnabled,this._container=r,this.container.addComponent(new J("app",()=>this,"PUBLIC"))}get automaticDataCollectionEnabled(){return this.checkDestroyed(),this._automaticDataCollectionEnabled}set automaticDataCollectionEnabled(e){this.checkDestroyed(),this._automaticDataCollectionEnabled=e}get name(){return this.checkDestroyed(),this._name}get options(){return this.checkDestroyed(),this._options}get config(){return this.checkDestroyed(),this._config}get container(){return this._container}get isDeleted(){return this._isDeleted}set isDeleted(e){this._isDeleted=e}checkDestroyed(){if(this.isDeleted)throw Z.create("app-deleted",{appName:this._name})}};var Mr=ji;function Fr(t,e={}){let n=t;typeof e!="object"&&(e={name:e});let r={name:rn,automaticDataCollectionEnabled:!0,...e},s=r.name;if(typeof s!="string"||!s)throw Z.create("bad-app-name",{appName:String(s)});if(n||(n=Wt()),!n)throw Z.create("no-options");let i=ht.get(s);if(i)if(oe(n,i.options)){if(oe(r,i.config))return i;throw Z.create("duplicate-app",{appName:s,mismatchedParam:"config",oldValue:JSON.stringify(i.config),newValue:JSON.stringify(r)})}else throw Z.create("duplicate-app",{appName:s,mismatchedParam:"options",oldValue:JSON.stringify(i.options),newValue:JSON.stringify(n)});let a=new lt(s);for(let m of sn.values())a.addComponent(m);let p=new on(n,r,a);return ht.set(s,p),p}function Br(t=rn){let e=ht.get(t);if(!e&&t===rn&&Wt())return Fr();if(!e)throw Z.create("no-app",{appName:t});return e}function ne(t,e,n){let r=zi[t]??t;n&&(r+=`-${n}`);let s=r.match(/\s|\//),i=e.match(/\s|\//);if(s||i){let a=[`Unable to register library "${r}" with version "${e}":`];s&&a.push(`library name "${r}" contains illegal characters (whitespace or "/")`),s&&i&&a.push("and"),i&&a.push(`version name "${e}" contains illegal characters (whitespace or "/")`),ee.warn(a.join(" "));return}Be(new J(`${r}-version`,()=>({library:r,version:e}),"VERSION"))}var Wi="firebase-heartbeat-database",qi=1,Ue="firebase-heartbeat-store",en=null;function Ur(){return en||(en=Dr(Wi,qi,{upgrade:(t,e)=>{switch(e){case 0:try{t.createObjectStore(Ue)}catch(n){console.warn(n)}}}}).catch(t=>{throw Z.create("idb-open",{originalErrorMessage:t.message})})),en}async function Ki(t){try{let n=(await Ur()).transaction(Ue),r=await n.objectStore(Ue).get($r(t));return await n.done,r}catch(e){if(e instanceof X)ee.warn(e.message);else{let n=Z.create("idb-get",{originalErrorMessage:e?.message});ee.warn(n.message)}}}async function Rr(t,e){try{let r=(await Ur()).transaction(Ue,"readwrite");await r.objectStore(Ue).put(e,$r(t)),await r.done}catch(n){if(n instanceof X)ee.warn(n.message);else{let r=Z.create("idb-set",{originalErrorMessage:n?.message});ee.warn(r.message)}}}function $r(t){return`${t.name}!${t.options.appId}`}var Yi=1024,Qi=30,an=class{constructor(e){this.container=e,this._heartbeatsCache=null;let n=this.container.getProvider("app").getImmediate();this._storage=new cn(n),this._heartbeatsCachePromise=this._storage.read().then(r=>(this._heartbeatsCache=r,r))}async triggerHeartbeat(){try{let n=this.container.getProvider("platform-logger").getImmediate().getPlatformInfoString(),r=Pr();if(this._heartbeatsCache?.heartbeats==null&&(this._heartbeatsCache=await this._heartbeatsCachePromise,this._heartbeatsCache?.heartbeats==null)||this._heartbeatsCache.lastSentHeartbeatDate===r||this._heartbeatsCache.heartbeats.some(s=>s.date===r))return;if(this._heartbeatsCache.heartbeats.push({date:r,agent:n}),this._heartbeatsCache.heartbeats.length>Qi){let s=Ji(this._heartbeatsCache.heartbeats);this._heartbeatsCache.heartbeats.splice(s,1)}return this._storage.overwrite(this._heartbeatsCache)}catch(e){ee.warn(e)}}async getHeartbeatsHeader(){try{if(this._heartbeatsCache===null&&await this._heartbeatsCachePromise,this._heartbeatsCache?.heartbeats==null||this._heartbeatsCache.heartbeats.length===0)return"";let e=Pr(),{heartbeatsToSend:n,unsentEntries:r}=Xi(this._heartbeatsCache.heartbeats),s=Me(JSON.stringify({version:2,heartbeats:n}));return this._heartbeatsCache.lastSentHeartbeatDate=e,r.length>0?(this._heartbeatsCache.heartbeats=r,await this._storage.overwrite(this._heartbeatsCache)):(this._heartbeatsCache.heartbeats=[],this._storage.overwrite(this._heartbeatsCache)),s}catch(e){return ee.warn(e),""}}};function Pr(){return new Date().toISOString().substring(0,10)}function Xi(t,e=Yi){let n=[],r=t.slice();for(let s of t){let i=n.find(a=>a.agent===s.agent);if(i){if(i.dates.push(s.date),Cr(n)>e){i.dates.pop();break}}else if(n.push({agent:s.agent,dates:[s.date]}),Cr(n)>e){n.pop();break}r=r.slice(1)}return{heartbeatsToSend:n,unsentEntries:r}}var cn=class{constructor(e){this.app=e,this._canUseIndexedDBPromise=this.runIndexedDBEnvironmentCheck()}async runIndexedDBEnvironmentCheck(){return Er()?wr().then(()=>!0).catch(()=>!1):!1}async read(){if(await this._canUseIndexedDBPromise){let n=await Ki(this.app);return n?.heartbeats?n:{heartbeats:[]}}else return{heartbeats:[]}}async overwrite(e){if(await this._canUseIndexedDBPromise){let r=await this.read();return Rr(this.app,{lastSentHeartbeatDate:e.lastSentHeartbeatDate??r.lastSentHeartbeatDate,heartbeats:e.heartbeats})}else return}async add(e){if(await this._canUseIndexedDBPromise){let r=await this.read();return Rr(this.app,{lastSentHeartbeatDate:e.lastSentHeartbeatDate??r.lastSentHeartbeatDate,heartbeats:[...r.heartbeats,...e.heartbeats]})}else return}};function Cr(t){return Me(JSON.stringify({version:2,heartbeats:t})).length}function Ji(t){if(t.length===0)return-1;let e=0,n=t[0].date;for(let r=1;r<t.length;r++)t[r].date<n&&(n=t[r].date,e=r);return e}function Zi(t){Be(new J("platform-logger",e=>new tn(e),"PRIVATE")),Be(new J("heartbeat",e=>new an(e),"PRIVATE")),ne(nn,Or,t),ne(nn,Or,"esm2020"),ne("fire-js","")}Zi("");var eo="firebase",to="13.4.0";ne(eo,to,"app");import{randomBytes as ro}from"crypto";import{inspect as so}from"util";var jr=typeof globalThis<"u"?globalThis:typeof window<"u"?window:typeof global<"u"?global:typeof self<"u"?self:{},zr={};var un,no;(function(){var t;function e(l,o){function u(){}u.prototype=o.prototype,l.F=o.prototype,l.prototype=new u,l.prototype.constructor=l,l.D=function(h,f,d){for(var c=Array(arguments.length-2),ie=2;ie<arguments.length;ie++)c[ie-2]=arguments[ie];return o.prototype[f].apply(h,c)}}function n(){this.blockSize=-1}function r(){this.blockSize=-1,this.blockSize=64,this.g=Array(4),this.C=Array(this.blockSize),this.o=this.h=0,this.u()}e(r,n),r.prototype.u=function(){this.g[0]=1732584193,this.g[1]=4023233417,this.g[2]=2562383102,this.g[3]=271733878,this.o=this.h=0};function s(l,o,u){u||(u=0);let h=Array(16);if(typeof o=="string")for(var f=0;f<16;++f)h[f]=o.charCodeAt(u++)|o.charCodeAt(u++)<<8|o.charCodeAt(u++)<<16|o.charCodeAt(u++)<<24;else for(f=0;f<16;++f)h[f]=o[u++]|o[u++]<<8|o[u++]<<16|o[u++]<<24;o=l.g[0],u=l.g[1],f=l.g[2];let d=l.g[3],c;c=o+(d^u&(f^d))+h[0]+3614090360&4294967295,o=u+(c<<7&4294967295|c>>>25),c=d+(f^o&(u^f))+h[1]+3905402710&4294967295,d=o+(c<<12&4294967295|c>>>20),c=f+(u^d&(o^u))+h[2]+606105819&4294967295,f=d+(c<<17&4294967295|c>>>15),c=u+(o^f&(d^o))+h[3]+3250441966&4294967295,u=f+(c<<22&4294967295|c>>>10),c=o+(d^u&(f^d))+h[4]+4118548399&4294967295,o=u+(c<<7&4294967295|c>>>25),c=d+(f^o&(u^f))+h[5]+1200080426&4294967295,d=o+(c<<12&4294967295|c>>>20),c=f+(u^d&(o^u))+h[6]+2821735955&4294967295,f=d+(c<<17&4294967295|c>>>15),c=u+(o^f&(d^o))+h[7]+4249261313&4294967295,u=f+(c<<22&4294967295|c>>>10),c=o+(d^u&(f^d))+h[8]+1770035416&4294967295,o=u+(c<<7&4294967295|c>>>25),c=d+(f^o&(u^f))+h[9]+2336552879&4294967295,d=o+(c<<12&4294967295|c>>>20),c=f+(u^d&(o^u))+h[10]+4294925233&4294967295,f=d+(c<<17&4294967295|c>>>15),c=u+(o^f&(d^o))+h[11]+2304563134&4294967295,u=f+(c<<22&4294967295|c>>>10),c=o+(d^u&(f^d))+h[12]+1804603682&4294967295,o=u+(c<<7&4294967295|c>>>25),c=d+(f^o&(u^f))+h[13]+4254626195&4294967295,d=o+(c<<12&4294967295|c>>>20),c=f+(u^d&(o^u))+h[14]+2792965006&4294967295,f=d+(c<<17&4294967295|c>>>15),c=u+(o^f&(d^o))+h[15]+1236535329&4294967295,u=f+(c<<22&4294967295|c>>>10),c=o+(f^d&(u^f))+h[1]+4129170786&4294967295,o=u+(c<<5&4294967295|c>>>27),c=d+(u^f&(o^u))+h[6]+3225465664&4294967295,d=o+(c<<9&4294967295|c>>>23),c=f+(o^u&(d^o))+h[11]+643717713&4294967295,f=d+(c<<14&4294967295|c>>>18),c=u+(d^o&(f^d))+h[0]+3921069994&4294967295,u=f+(c<<20&4294967295|c>>>12),c=o+(f^d&(u^f))+h[5]+3593408605&4294967295,o=u+(c<<5&4294967295|c>>>27),c=d+(u^f&(o^u))+h[10]+38016083&4294967295,d=o+(c<<9&4294967295|c>>>23),c=f+(o^u&(d^o))+h[15]+3634488961&4294967295,f=d+(c<<14&4294967295|c>>>18),c=u+(d^o&(f^d))+h[4]+3889429448&4294967295,u=f+(c<<20&4294967295|c>>>12),c=o+(f^d&(u^f))+h[9]+568446438&4294967295,o=u+(c<<5&4294967295|c>>>27),c=d+(u^f&(o^u))+h[14]+3275163606&4294967295,d=o+(c<<9&4294967295|c>>>23),c=f+(o^u&(d^o))+h[3]+4107603335&4294967295,f=d+(c<<14&4294967295|c>>>18),c=u+(d^o&(f^d))+h[8]+1163531501&4294967295,u=f+(c<<20&4294967295|c>>>12),c=o+(f^d&(u^f))+h[13]+2850285829&4294967295,o=u+(c<<5&4294967295|c>>>27),c=d+(u^f&(o^u))+h[2]+4243563512&4294967295,d=o+(c<<9&4294967295|c>>>23),c=f+(o^u&(d^o))+h[7]+1735328473&4294967295,f=d+(c<<14&4294967295|c>>>18),c=u+(d^o&(f^d))+h[12]+2368359562&4294967295,u=f+(c<<20&4294967295|c>>>12),c=o+(u^f^d)+h[5]+4294588738&4294967295,o=u+(c<<4&4294967295|c>>>28),c=d+(o^u^f)+h[8]+2272392833&4294967295,d=o+(c<<11&4294967295|c>>>21),c=f+(d^o^u)+h[11]+1839030562&4294967295,f=d+(c<<16&4294967295|c>>>16),c=u+(f^d^o)+h[14]+4259657740&4294967295,u=f+(c<<23&4294967295|c>>>9),c=o+(u^f^d)+h[1]+2763975236&4294967295,o=u+(c<<4&4294967295|c>>>28),c=d+(o^u^f)+h[4]+1272893353&4294967295,d=o+(c<<11&4294967295|c>>>21),c=f+(d^o^u)+h[7]+4139469664&4294967295,f=d+(c<<16&4294967295|c>>>16),c=u+(f^d^o)+h[10]+3200236656&4294967295,u=f+(c<<23&4294967295|c>>>9),c=o+(u^f^d)+h[13]+681279174&4294967295,o=u+(c<<4&4294967295|c>>>28),c=d+(o^u^f)+h[0]+3936430074&4294967295,d=o+(c<<11&4294967295|c>>>21),c=f+(d^o^u)+h[3]+3572445317&4294967295,f=d+(c<<16&4294967295|c>>>16),c=u+(f^d^o)+h[6]+76029189&4294967295,u=f+(c<<23&4294967295|c>>>9),c=o+(u^f^d)+h[9]+3654602809&4294967295,o=u+(c<<4&4294967295|c>>>28),c=d+(o^u^f)+h[12]+3873151461&4294967295,d=o+(c<<11&4294967295|c>>>21),c=f+(d^o^u)+h[15]+530742520&4294967295,f=d+(c<<16&4294967295|c>>>16),c=u+(f^d^o)+h[2]+3299628645&4294967295,u=f+(c<<23&4294967295|c>>>9),c=o+(f^(u|~d))+h[0]+4096336452&4294967295,o=u+(c<<6&4294967295|c>>>26),c=d+(u^(o|~f))+h[7]+1126891415&4294967295,d=o+(c<<10&4294967295|c>>>22),c=f+(o^(d|~u))+h[14]+2878612391&4294967295,f=d+(c<<15&4294967295|c>>>17),c=u+(d^(f|~o))+h[5]+4237533241&4294967295,u=f+(c<<21&4294967295|c>>>11),c=o+(f^(u|~d))+h[12]+1700485571&4294967295,o=u+(c<<6&4294967295|c>>>26),c=d+(u^(o|~f))+h[3]+2399980690&4294967295,d=o+(c<<10&4294967295|c>>>22),c=f+(o^(d|~u))+h[10]+4293915773&4294967295,f=d+(c<<15&4294967295|c>>>17),c=u+(d^(f|~o))+h[1]+2240044497&4294967295,u=f+(c<<21&4294967295|c>>>11),c=o+(f^(u|~d))+h[8]+1873313359&4294967295,o=u+(c<<6&4294967295|c>>>26),c=d+(u^(o|~f))+h[15]+4264355552&4294967295,d=o+(c<<10&4294967295|c>>>22),c=f+(o^(d|~u))+h[6]+2734768916&4294967295,f=d+(c<<15&4294967295|c>>>17),c=u+(d^(f|~o))+h[13]+1309151649&4294967295,u=f+(c<<21&4294967295|c>>>11),c=o+(f^(u|~d))+h[4]+4149444226&4294967295,o=u+(c<<6&4294967295|c>>>26),c=d+(u^(o|~f))+h[11]+3174756917&4294967295,d=o+(c<<10&4294967295|c>>>22),c=f+(o^(d|~u))+h[2]+718787259&4294967295,f=d+(c<<15&4294967295|c>>>17),c=u+(d^(f|~o))+h[9]+3951481745&4294967295,l.g[0]=l.g[0]+o&4294967295,l.g[1]=l.g[1]+(f+(c<<21&4294967295|c>>>11))&4294967295,l.g[2]=l.g[2]+f&4294967295,l.g[3]=l.g[3]+d&4294967295}r.prototype.v=function(l,o){o===void 0&&(o=l.length);let u=o-this.blockSize,h=this.C,f=this.h,d=0;for(;d<o;){if(f==0)for(;d<=u;)s(this,l,d),d+=this.blockSize;if(typeof l=="string"){for(;d<o;)if(h[f++]=l.charCodeAt(d++),f==this.blockSize){s(this,h),f=0;break}}else for(;d<o;)if(h[f++]=l[d++],f==this.blockSize){s(this,h),f=0;break}}this.h=f,this.o+=o},r.prototype.A=function(){var l=Array((this.h<56?this.blockSize:this.blockSize*2)-this.h);l[0]=128;for(var o=1;o<l.length-8;++o)l[o]=0;o=this.o*8;for(var u=l.length-8;u<l.length;++u)l[u]=o&255,o/=256;for(this.v(l),l=Array(16),o=0,u=0;u<4;++u)for(let h=0;h<32;h+=8)l[o++]=this.g[u]>>>h&255;return l};function i(l,o){var u=p;return Object.prototype.hasOwnProperty.call(u,l)?u[l]:u[l]=o(l)}function a(l,o){this.h=o;let u=[],h=!0;for(let f=l.length-1;f>=0;f--){let d=l[f]|0;h&&d==o||(u[f]=d,h=!1)}this.g=u}var p={};function m(l){return-128<=l&&l<128?i(l,function(o){return new a([o|0],o<0?-1:0)}):new a([l|0],l<0?-1:0)}function _(l){if(isNaN(l)||!isFinite(l))return E;if(l<0)return x(_(-l));let o=[],u=1;for(let h=0;l>=u;h++)o[h]=l/u|0,u*=4294967296;return new a(o,0)}function w(l,o){if(l.length==0)throw Error("number format error: empty string");if(o=o||10,o<2||36<o)throw Error("radix out of range: "+o);if(l.charAt(0)=="-")return x(w(l.substring(1),o));if(l.indexOf("-")>=0)throw Error('number format error: interior "-" character');let u=_(Math.pow(o,8)),h=E;for(let d=0;d<l.length;d+=8){var f=Math.min(8,l.length-d);let c=parseInt(l.substring(d,d+f),o);f<8?(f=_(Math.pow(o,f)),h=h.j(f).add(_(c))):(h=h.j(u),h=h.add(_(c)))}return h}var E=m(0),T=m(1),L=m(16777216);t=a.prototype,t.m=function(){if(k(this))return-x(this).m();let l=0,o=1;for(let u=0;u<this.g.length;u++){let h=this.i(u);l+=(h>=0?h:4294967296+h)*o,o*=4294967296}return l},t.toString=function(l){if(l=l||10,l<2||36<l)throw Error("radix out of range: "+l);if(V(this))return"0";if(k(this))return"-"+x(this).toString(l);let o=_(Math.pow(l,6));var u=this;let h="";for(;;){let f=ct(u,o).g;u=ot(u,f.j(o));let d=((u.g.length>0?u.g[0]:u.h)>>>0).toString(l);if(u=f,V(u))return d+h;for(;d.length<6;)d="0"+d;h=d+h}},t.i=function(l){return l<0?0:l<this.g.length?this.g[l]:this.h};function V(l){if(l.h!=0)return!1;for(let o=0;o<l.g.length;o++)if(l.g[o]!=0)return!1;return!0}function k(l){return l.h==-1}t.l=function(l){return l=ot(this,l),k(l)?-1:V(l)?0:1};function x(l){let o=l.g.length,u=[];for(let h=0;h<o;h++)u[h]=~l.g[h];return new a(u,~l.h).add(T)}t.abs=function(){return k(this)?x(this):this},t.add=function(l){let o=Math.max(this.g.length,l.g.length),u=[],h=0;for(let f=0;f<=o;f++){let d=h+(this.i(f)&65535)+(l.i(f)&65535),c=(d>>>16)+(this.i(f)>>>16)+(l.i(f)>>>16);h=c>>>16,d&=65535,c&=65535,u[f]=c<<16|d}return new a(u,u[u.length-1]&-2147483648?-1:0)};function ot(l,o){return l.add(x(o))}t.j=function(l){if(V(this)||V(l))return E;if(k(this))return k(l)?x(this).j(x(l)):x(x(this).j(l));if(k(l))return x(this.j(x(l)));if(this.l(L)<0&&l.l(L)<0)return _(this.m()*l.m());let o=this.g.length+l.g.length,u=[];for(var h=0;h<2*o;h++)u[h]=0;for(h=0;h<this.g.length;h++)for(let f=0;f<l.g.length;f++){let d=this.i(h)>>>16,c=this.i(h)&65535,ie=l.i(f)>>>16,fr=l.i(f)&65535;u[2*h+2*f]+=c*fr,at(u,2*h+2*f),u[2*h+2*f+1]+=d*fr,at(u,2*h+2*f+1),u[2*h+2*f+1]+=c*ie,at(u,2*h+2*f+1),u[2*h+2*f+2]+=d*ie,at(u,2*h+2*f+2)}for(l=0;l<o;l++)u[l]=u[2*l+1]<<16|u[2*l];for(l=o;l<2*o;l++)u[l]=0;return new a(u,0)};function at(l,o){for(;(l[o]&65535)!=l[o];)l[o+1]+=l[o]>>>16,l[o]&=65535,o++}function ke(l,o){this.g=l,this.h=o}function ct(l,o){if(V(o))throw Error("division by zero");if(V(l))return new ke(E,E);if(k(l))return o=ct(x(l),o),new ke(x(o.g),x(o.h));if(k(o))return o=ct(l,x(o)),new ke(x(o.g),o.h);if(l.g.length>30){if(k(l)||k(o))throw Error("slowDivide_ only works with positive integers.");for(var u=T,h=o;h.l(l)<=0;)u=lr(u),h=lr(h);var f=ge(u,1),d=ge(h,1);for(h=ge(h,2),u=ge(u,2);!V(h);){var c=d.add(h);c.l(l)<=0&&(f=f.add(u),d=c),h=ge(h,1),u=ge(u,1)}return o=ot(l,f.j(o)),new ke(f,o)}for(f=E;l.l(o)>=0;){for(u=Math.max(1,Math.floor(l.m()/o.m())),h=Math.ceil(Math.log(u)/Math.LN2),h=h<=48?1:Math.pow(2,h-48),d=_(u),c=d.j(o);k(c)||c.l(l)>0;)u-=h,d=_(u),c=d.j(o);V(d)&&(d=T),f=f.add(d),l=ot(l,c)}return new ke(f,l)}t.B=function(l){return ct(this,l).h},t.and=function(l){let o=Math.max(this.g.length,l.g.length),u=[];for(let h=0;h<o;h++)u[h]=this.i(h)&l.i(h);return new a(u,this.h&l.h)},t.or=function(l){let o=Math.max(this.g.length,l.g.length),u=[];for(let h=0;h<o;h++)u[h]=this.i(h)|l.i(h);return new a(u,this.h|l.h)},t.xor=function(l){let o=Math.max(this.g.length,l.g.length),u=[];for(let h=0;h<o;h++)u[h]=this.i(h)^l.i(h);return new a(u,this.h^l.h)};function lr(l){let o=l.g.length+1,u=[];for(let h=0;h<o;h++)u[h]=l.i(h)<<1|l.i(h-1)>>>31;return new a(u,l.h)}function ge(l,o){let u=o>>5;o%=32;let h=l.g.length-u,f=[];for(let d=0;d<h;d++)f[d]=o>0?l.i(d+u)>>>o|l.i(d+u+1)<<32-o:l.i(d+u);return new a(f,l.h)}r.prototype.digest=r.prototype.A,r.prototype.reset=r.prototype.u,r.prototype.update=r.prototype.v,no=zr.Md5=r,a.prototype.add=a.prototype.add,a.prototype.multiply=a.prototype.j,a.prototype.modulo=a.prototype.B,a.prototype.compare=a.prototype.l,a.prototype.toNumber=a.prototype.m,a.prototype.toString=a.prototype.toString,a.prototype.getBits=a.prototype.i,a.fromNumber=_,a.fromString=w,un=zr.Integer=a}).apply(typeof jr<"u"?jr:typeof self<"u"?self:typeof window<"u"?window:{});function v(t,e,n,r){if(n==="a"&&!r)throw new TypeError("Private accessor was defined without a getter");if(typeof e=="function"?t!==e||!r:!e.has(t))throw new TypeError("Cannot read private member from an object whose class did not declare it");return n==="m"?r:n==="a"?r.call(t):r?r.value:e.get(t)}var P=class{constructor(e){this.uid=e}isAuthenticated(){return this.uid!=null}toKey(){return this.isAuthenticated()?"uid:"+this.uid:"anonymous-user"}isEqual(e){return e.uid===this.uid}};P.UNAUTHENTICATED=new P(null);P.GOOGLE_CREDENTIALS=new P("google-credentials-uid");P.FIRST_PARTY=new P("first-party-uid");P.MOCK_USER=new P("mock-user");var io="13.3.0";var Ce=io;function is(t){Ce=t}function oo(t){return so(t,{depth:100})}var ue=new ye("@firebase/firestore");function os(t){ue.setLogLevel(t)}function le(t,...e){if(ue.logLevel<=A.DEBUG){let n=e.map(Gn);ue.debug(`Firestore (${Ce}): ${t}`,...n)}}function Ze(t,...e){if(ue.logLevel<=A.ERROR){let n=e.map(Gn);ue.error(`Firestore (${Ce}): ${t}`,...n)}}function as(t,...e){if(ue.logLevel<=A.WARN){let n=e.map(Gn);ue.warn(`Firestore (${Ce}): ${t}`,...n)}}function Gn(t){if(typeof t=="string")return t;try{return oo(t)}catch{return t}}function S(t,e,n){let r="Unexpected state";typeof e=="string"?r=e:n=e,cs(t,r,n)}function cs(t,e,n){let r=`FIRESTORE (${Ce}) INTERNAL ASSERTION FAILED: ${e} (ID: ${t.toString(16)})`;if(n!==void 0)try{let s=JSON.stringify(n);r+=" CONTEXT: "+s}catch{r+=" CONTEXT: "+n}throw Ze(r),new Error(r)}function B(t,e,n,r){let s="Unexpected state";typeof n=="string"?s=n:r=n,t||cs(e,s,r)}function us(t,e){return t}var g={OK:"ok",CANCELLED:"cancelled",UNKNOWN:"unknown",INVALID_ARGUMENT:"invalid-argument",DEADLINE_EXCEEDED:"deadline-exceeded",NOT_FOUND:"not-found",ALREADY_EXISTS:"already-exists",PERMISSION_DENIED:"permission-denied",UNAUTHENTICATED:"unauthenticated",RESOURCE_EXHAUSTED:"resource-exhausted",FAILED_PRECONDITION:"failed-precondition",ABORTED:"aborted",OUT_OF_RANGE:"out-of-range",UNIMPLEMENTED:"unimplemented",INTERNAL:"internal",UNAVAILABLE:"unavailable",DATA_LOSS:"data-loss"},b=class extends X{constructor(e,n){super(e,n),this.code=e,this.message=n,this.toString=()=>`${this.name}: [code=${this.code}]: ${this.message}`}};var yt=class{constructor(e,n){this.user=n,this.type="OAuth",this.headers=new Map,this.headers.set("Authorization",`Bearer ${e}`)}},dn=class{getToken(){return Promise.resolve(null)}invalidateToken(){}start(e,n){e.enqueueRetryable(()=>n(P.UNAUTHENTICATED))}shutdown(){}},pn=class{constructor(e){this.token=e,this.changeListener=null}getToken(){return Promise.resolve(this.token)}invalidateToken(){}start(e,n){this.changeListener=n,e.enqueueRetryable(()=>n(this.token.user))}shutdown(){this.changeListener=null}},_t=class{constructor(e){this.auth=null,e.onInit(n=>{this.auth=n})}getToken(){return this.auth?this.auth.getToken().then(e=>e?(B(typeof e.accessToken=="string",42297,{tokenData:e}),new yt(e.accessToken,new P(this.auth.getUid()))):null):Promise.resolve(null)}invalidateToken(){}start(e,n){}shutdown(){}},mn=class{constructor(e,n,r){this.sessionIndex=e,this.iamToken=n,this.authTokenFactory=r,this.type="FirstParty",this.user=P.FIRST_PARTY,this._headers=new Map}getAuthToken(){return this.authTokenFactory?this.authTokenFactory():null}get headers(){this._headers.set("X-Goog-AuthUser",this.sessionIndex);let e=this.getAuthToken();return e&&this._headers.set("Authorization",e),this.iamToken&&this._headers.set("X-Goog-Iam-Authorization-Token",this.iamToken),this._headers}},gn=class{constructor(e,n,r){this.sessionIndex=e,this.iamToken=n,this.authTokenFactory=r}getToken(){return Promise.resolve(new mn(this.sessionIndex,this.iamToken,this.authTokenFactory))}start(e,n){e.enqueueRetryable(()=>n(P.FIRST_PARTY))}shutdown(){}invalidateToken(){}},bt=class{constructor(e){this.value=e,this.type="AppCheck",this.headers=new Map,e&&e.length>0&&this.headers.set("x-firebase-appcheck",this.value)}},Et=class{constructor(e,n){this.appCheckProvider=n,this.appCheck=null,this.serverAppAppCheckToken=null,kr(e)&&e.settings.appCheckToken&&(this.serverAppAppCheckToken=e.settings.appCheckToken),n.onInit(r=>{this.appCheck=r})}getToken(){return this.serverAppAppCheckToken?Promise.resolve(new bt(this.serverAppAppCheckToken)):this.appCheck?this.appCheck.getToken().then(e=>e?(B(typeof e.token=="string",3470,{tokenResult:e}),new bt(e.token)):null):Promise.resolve(null)}invalidateToken(){}start(e,n){}shutdown(){}};function ao(t){if(!t)return new dn;switch(t.type){case"firstParty":return new gn(t.sessionIndex||"0",t.iamToken||null,t.authTokenFactory||null);case"provider":return t.client;default:throw new b(g.INVALID_ARGUMENT,"makeAuthCredentialsProvider failed due to invalid credential type")}}var yn=class{constructor(e,n,r,s,i,a,p,m,_,w,E,T,L){this.databaseId=e,this.appId=n,this.persistenceKey=r,this.host=s,this.ssl=i,this.forceLongPolling=a,this.autoDetectLongPolling=p,this.longPollingOptions=m,this.useFetchStreams=_,this.isUsingEmulator=w,this.apiKey=E,this._customHeaders=T,this.grpcFlowControlWindow=L}},_n="(default)",wt=class t{constructor(e,n){this.projectId=e,this.database=n||_n}static empty(){return new t("","")}get isDefaultDatabase(){return this.database===_n}isEqual(e){return e instanceof t&&e.projectId===this.projectId&&e.database===this.database}};function ls(t,e){if(!Object.prototype.hasOwnProperty.apply(t.options,["projectId"]))throw new b(g.INVALID_ARGUMENT,'"projectId" not provided in firebase.initializeApp.');return new wt(t.options.projectId,e)}function co(t){return ro(t)}var bn=class{static newId(){let e="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789",n=Math.floor(256/e.length)*e.length,r="",s=20;for(;r.length<s;){let i=co(40);for(let a=0;a<i.length;++a)r.length<s&&i[a]<n&&(r+=e.charAt(i[a]%e.length))}return r}};function Y(t,e){return t<e?-1:t>e?1:0}function Hn(t,e){let n=Math.min(t.length,e.length);for(let r=0;r<n;r++){let s=t.charAt(r),i=e.charAt(r);if(s!==i)return ln(s)===ln(i)?Y(s,i):ln(s)?1:-1}return Y(t.length,e.length)}var uo=55296,lo=57343;function ln(t){let e=t.charCodeAt(0);return e>=uo&&e<=lo}function fs(t,e,n){return t.length!==e.length?!1:t.every((r,s)=>n(r,e[s]))}var Gr="__name__",Tt=class t{constructor(e,n,r){n===void 0?n=0:n>e.length&&S(637,{offset:n,range:e.length}),r===void 0?r=e.length-n:r>e.length-n&&S(1746,{length:r,range:e.length-n}),this.segments=e,this.offset=n,this.len=r}get length(){return this.len}isEqual(e){return t.comparator(this,e)===0}child(e){let n=this.segments.slice(this.offset,this.limit());return e instanceof t?e.forEach(r=>{n.push(r)}):n.push(e),this.construct(n)}limit(){return this.offset+this.length}popFirst(e){return e=e===void 0?1:e,this.construct(this.segments,this.offset+e,this.length-e)}popLast(){return this.construct(this.segments,this.offset,this.length-1)}firstSegment(){return this.segments[this.offset]}lastSegment(){return this.get(this.length-1)}get(e){return this.segments[this.offset+e]}isEmpty(){return this.length===0}isPrefixOf(e){if(e.length<this.length)return!1;for(let n=0;n<this.length;n++)if(this.get(n)!==e.get(n))return!1;return!0}isImmediateParentOf(e){if(this.length+1!==e.length)return!1;for(let n=0;n<this.length;n++)if(this.get(n)!==e.get(n))return!1;return!0}forEach(e){for(let n=this.offset,r=this.limit();n<r;n++)e(this.segments[n])}toArray(){return this.segments.slice(this.offset,this.limit())}static comparator(e,n){let r=Math.min(e.length,n.length);for(let s=0;s<r;s++){let i=t.compareSegments(e.get(s),n.get(s));if(i!==0)return i}return Y(e.length,n.length)}static compareSegments(e,n){let r=t.isNumericId(e),s=t.isNumericId(n);return r&&!s?-1:!r&&s?1:r&&s?t.extractNumericId(e).compare(t.extractNumericId(n)):Hn(e,n)}static isNumericId(e){return e.startsWith("__id")&&e.endsWith("__")}static extractNumericId(e){return un.fromString(e.substring(4,e.length-2))}},R=class t extends Tt{construct(e,n,r){return new t(e,n,r)}canonicalString(){return this.toArray().join("/")}toString(){return this.canonicalString()}toStringWithLeadingSlash(){return`/${this.canonicalString()}`}toUriEncodedString(){return this.toArray().map(encodeURIComponent).join("/")}static fromString(...e){let n=[];for(let r of e){if(r.indexOf("//")>=0)throw new b(g.INVALID_ARGUMENT,`Invalid segment (${r}). Paths must not contain // in them.`);n.push(...r.split("/").filter(s=>s.length>0))}return new t(n)}static emptyPath(){return new t([])}},fo=/^[_a-zA-Z][_a-zA-Z0-9]*$/,ze=class _e extends Tt{construct(e,n,r){return new _e(e,n,r)}static isValidIdentifier(e){return fo.test(e)}canonicalString(){return this.toArray().map(e=>(e=e.replace(/\\/g,"\\\\").replace(/`/g,"\\`"),_e.isValidIdentifier(e)||(e="`"+e+"`"),e)).join(".")}toString(){return this.canonicalString()}isKeyField(){return this.length===1&&this.get(0)===Gr}static keyField(){return new _e([Gr])}static fromServerFormat(e){let n=[],r="",s=0,i=()=>{if(r.length===0)throw new b(g.INVALID_ARGUMENT,`Invalid field path (${e}). Paths must not be empty, begin with '.', end with '.', or contain '..'`);n.push(r),r=""},a=!1;for(;s<e.length;){let p=e[s];if(p==="\\"){if(s+1===e.length)throw new b(g.INVALID_ARGUMENT,"Path has trailing escape character: "+e);let m=e[s+1];if(!(m==="\\"||m==="."||m==="`"))throw new b(g.INVALID_ARGUMENT,"Path has invalid escape sequence: "+e);r+=m,s+=2}else p==="`"?(a=!a,s++):p==="."&&!a?(i(),s++):(r+=p,s++)}if(i(),a)throw new b(g.INVALID_ARGUMENT,"Unterminated ` in path: "+e);return new _e(n)}static emptyPath(){return new _e([])}};var j=class t{constructor(e){this.path=e}static fromPath(e){return new t(R.fromString(e))}static fromName(e){return new t(R.fromString(e).popFirst(5))}static empty(){return new t(R.emptyPath())}get collectionGroup(){return this.path.popLast().lastSegment()}hasCollectionId(e){return this.path.length>=2&&this.path.get(this.path.length-2)===e}getCollectionGroup(){return this.path.get(this.path.length-2)}getCollectionPath(){return this.path.popLast()}isEqual(e){return e!==null&&R.comparator(this.path,e.path)===0}toString(){return this.path.toString()}static comparator(e,n){return R.comparator(e.path,n.path)}static isDocumentKey(e){return e.length%2===0}static fromSegments(e){return new t(new R(e.slice()))}};function ho(t,e,n){if(!n)throw new b(g.INVALID_ARGUMENT,`Function ${t}() cannot be called with an empty ${e}.`)}function po(t,e,n,r){if(e===!0&&r===!0)throw new b(g.INVALID_ARGUMENT,`${t} and ${n} cannot be used together.`)}function Hr(t){if(!j.isDocumentKey(t))throw new b(g.INVALID_ARGUMENT,`Invalid document reference. Document references must have an even number of segments, but ${t} has ${t.length}.`)}function hs(t){return typeof t=="object"&&t!==null&&(Object.getPrototypeOf(t)===Object.prototype||Object.getPrototypeOf(t)===null)}function Wn(t){if(t===void 0)return"undefined";if(t===null)return"null";if(typeof t=="string")return t.length>20&&(t=`${t.substring(0,20)}...`),JSON.stringify(t);if(typeof t=="number"||typeof t=="boolean")return""+t;if(typeof t=="object"){if(t instanceof Array)return"an array";{let e=mo(t);return e?`a custom ${e} object`:"an object"}}else return typeof t=="function"?"a function":S(12329,{type:typeof t})}function mo(t){return t.constructor?t.constructor.name:null}function et(t,e){if("_delegate"in t&&(t=t._delegate),!(t instanceof e)){if(e.name===t.constructor.name)throw new b(g.INVALID_ARGUMENT,"Type does not match the expected instance. Did you pass a reference from a different Firestore SDK?");{let n=Wn(t);throw new b(g.INVALID_ARGUMENT,`Expected type '${e.name}', but it was: ${n}`)}}return t}function go(t,e){return t.timeoutSeconds===e.timeoutSeconds}function ds(t){let e={};return t.timeoutSeconds!==void 0&&(e.timeoutSeconds=t.timeoutSeconds),e}var dt=null;function yo(){return 268435456+Math.round(2147483648*Math.random())}function _o(){return dt===null?dt=yo():dt++,"0x"+dt.toString(16)}var fn="RestConnection",Le={};Le.BatchGetDocuments="batchGet";Le.Commit="commit";Le.RunQuery="runQuery";Le.RunAggregationQuery="runAggregationQuery";Le.ExecutePipeline="executePipeline";var bo="v1";function Eo(){return"gl-js/ fire/"+Ce}var En=class{get shouldResourcePathBeIncludedInRequest(){return!1}constructor(e){this.databaseInfo=e,this.databaseId=e.databaseId;let n=e.ssl?"https":"http",r=encodeURIComponent(this.databaseId.projectId),s=encodeURIComponent(this.databaseId.database);this.baseUrl=n+"://"+e.host,this.databasePath=`projects/${r}/databases/${s}`,this.requestParams=this.databaseId.database===_n?`project_id=${r}`:`project_id=${r}&database_id=${s}`}invokeRPC(e,n,r,s,i){let a=_o(),p=this.makeUrl(e,n.toUriEncodedString());le(fn,`Sending RPC '${e}' ${a}:`,p,r);let m={"google-cloud-resource-prefix":this.databasePath,"x-goog-request-params":this.requestParams};this.modifyHeadersForRequest(m,s,i);let{host:_}=new URL(p),w=qt(_);return this.performRPCRequest(e,p,m,r,w).then(E=>(le(fn,`Received RPC '${e}' ${a}: `,E),E),E=>{throw as(fn,`RPC '${e}' ${a} failed with error: `,E,"url: ",p,"request:",r),E})}invokeStreamingRPC(e,n,r,s,i,a){return this.invokeRPC(e,n,r,s,i)}modifyHeadersForRequest(e,n,r){if(e["X-Goog-Api-Client"]=Eo(),e["Content-Type"]="text/plain",this.databaseInfo.appId&&(e["X-Firebase-GMPID"]=this.databaseInfo.appId),n&&n.headers.forEach((s,i)=>e[i]=s),r&&r.headers.forEach((s,i)=>e[i]=s),this.databaseInfo._customHeaders)for(let s of Object.keys(this.databaseInfo._customHeaders))e[s]=this.databaseInfo._customHeaders[s]}makeUrl(e,n){let r=Le[e],s=`${this.baseUrl}/${bo}/${n}:${r}`;return this.databaseInfo.apiKey&&(s=`${s}?key=${encodeURIComponent(this.databaseInfo.apiKey)}`),s}terminate(){}};var Wr;(function(t){t[t.OK=0]="OK",t[t.CANCELLED=1]="CANCELLED",t[t.UNKNOWN=2]="UNKNOWN",t[t.INVALID_ARGUMENT=3]="INVALID_ARGUMENT",t[t.DEADLINE_EXCEEDED=4]="DEADLINE_EXCEEDED",t[t.NOT_FOUND=5]="NOT_FOUND",t[t.ALREADY_EXISTS=6]="ALREADY_EXISTS",t[t.PERMISSION_DENIED=7]="PERMISSION_DENIED",t[t.UNAUTHENTICATED=16]="UNAUTHENTICATED",t[t.RESOURCE_EXHAUSTED=8]="RESOURCE_EXHAUSTED",t[t.FAILED_PRECONDITION=9]="FAILED_PRECONDITION",t[t.ABORTED=10]="ABORTED",t[t.OUT_OF_RANGE=11]="OUT_OF_RANGE",t[t.UNIMPLEMENTED=12]="UNIMPLEMENTED",t[t.INTERNAL=13]="INTERNAL",t[t.UNAVAILABLE=14]="UNAVAILABLE",t[t.DATA_LOSS=15]="DATA_LOSS"})(Wr||(Wr={}));function ps(t){switch(t){case g.OK:return S(64938);case g.CANCELLED:case g.UNKNOWN:case g.DEADLINE_EXCEEDED:case g.RESOURCE_EXHAUSTED:case g.INTERNAL:case g.UNAVAILABLE:case g.UNAUTHENTICATED:return!1;case g.INVALID_ARGUMENT:case g.NOT_FOUND:case g.ALREADY_EXISTS:case g.PERMISSION_DENIED:case g.FAILED_PRECONDITION:case g.ABORTED:case g.OUT_OF_RANGE:case g.UNIMPLEMENTED:case g.DATA_LOSS:return!0;default:return S(15467,{code:t})}}function qr(t){if(t===void 0)return Ze("RPC_ERROR","HTTP error has no status"),g.UNKNOWN;switch(t){case 200:return g.OK;case 400:return g.FAILED_PRECONDITION;case 401:return g.UNAUTHENTICATED;case 403:return g.PERMISSION_DENIED;case 404:return g.NOT_FOUND;case 409:return g.ABORTED;case 416:return g.OUT_OF_RANGE;case 429:return g.RESOURCE_EXHAUSTED;case 499:return g.CANCELLED;case 500:return g.UNKNOWN;case 501:return g.UNIMPLEMENTED;case 503:return g.UNAVAILABLE;case 504:return g.DEADLINE_EXCEEDED;default:return t>=200&&t<300?g.OK:t>=400&&t<500?g.FAILED_PRECONDITION:t>=500&&t<600?g.INTERNAL:g.UNKNOWN}}var wn=class extends En{openStream(e,n){throw new Error("Not supported by FetchConnection")}async performRPCRequest(e,n,r,s,i){let a=JSON.stringify(s),p;try{let m={method:"POST",headers:r,body:a};i&&(m.credentials="include"),p=await fetch(n,m)}catch(m){let _=m,w=_?.message,E=_?.cause?String(_.cause):void 0,T=(w&&E?`${w} (${E})`:w??E)??_?.statusText??String(m);throw new b(qr(_?.status),`Request failed with error: ${T}`)}if(!p.ok){let m=await p.json();Array.isArray(m)&&(m=m[0]);let _=m?.error?.message;throw new b(qr(p.status),`Request failed with error: ${_??p.statusText}`)}return p.json()}};function wo(t){return new wn(t)}function To(t){return Buffer.from(t,"base64").toString("binary")}function Ao(t){return Buffer.from(t,"binary").toString("base64")}var z=class t{constructor(e){this.binaryString=e}static fromBase64String(e){let n=To(e);return new t(n)}static fromUint8Array(e){let n=Io(e);return new t(n)}[Symbol.iterator](){let e=0;return{next:()=>e<this.binaryString.length?{value:this.binaryString.charCodeAt(e++),done:!1}:{value:void 0,done:!0}}}toBase64(){return Ao(this.binaryString)}toUint8Array(){return So(this.binaryString)}approximateByteSize(){return this.binaryString.length*2}compareTo(e){return Y(this.binaryString,e.binaryString)}isEqual(e){return this.binaryString===e.binaryString}};z.EMPTY_BYTE_STRING=new z("");function Io(t){let e="";for(let n=0;n<t.length;++n)e+=String.fromCharCode(t[n]);return e}function So(t){let e=new Uint8Array(t.length);for(let n=0;n<t.length;n++)e[n]=t.charCodeAt(n);return e}function Ge(t){let e=0;for(let n in t)Object.prototype.hasOwnProperty.call(t,n)&&e++;return e}function tt(t,e){for(let n in t)Object.prototype.hasOwnProperty.call(t,n)&&e(n,t[n])}function No(t){for(let e in t)if(Object.prototype.hasOwnProperty.call(t,e))return!1;return!0}var N=class t{constructor(){this.exponent=0,this.mantHi=0n,this.mantLo=0n,this.buffer4x64B=new Array(4).fill(0n),this.buffer6x32A=new Array(6).fill(0n),this.buffer6x32B=new Array(6).fill(0n),this.buffer6x32C=new Array(6).fill(0n),this.buffer12x32=new Array(12).fill(0n)}static parseDecimal(e,n){let r=new t;return r.parse(e,n),r}parse(e,n){n+=e.length-1,this.exponent=0,this.mantHi=0n,this.mantLo=0n;let r=this.buffer6x32C,s=this.parseMantissa(e,r);if(s==0&&this.isEmpty(r)||(n+=s,n<t.MIN_EXP10))return;if(n>t.MAX_EXP10){this.exponent=Number(t.EXPONENT_OF_INFINITY);return}let i=this.findBinaryExponent(n,r);this.findBinaryMantissa(n,i,r)}parseMantissa(e,n){for(let i=0;i<6;i++)n[i]=0n;let r=0;for(;r<e.length&&e[r]==0;)r+=1;if(r==e.length)return 0;let s=-r;if(e.length-r>t.MAX_MANTISSA_LENGTH){let i=e[t.MAX_MANTISSA_LENGTH]>=5,a=new Array(t.MAX_MANTISSA_LENGTH).fill(0);for(let p=0;p<t.MAX_MANTISSA_LENGTH;p++)a[p]=e[p+r];i&&(s+=this.addCarry(a)),e=a,r=0}for(let i=e.length-1;i>=r;i--)n[0]|=BigInt(e[i])<<32n,this.divBuffBy10(n);return s}divBuffBy10(e){let n=e.length;for(let r=0;r<n;r++){let s=e[r]%10n;e[r]=e[r]/10n,r+1<n&&(e[r+1]+=s<<32n)}}isEmpty(e){for(let n=0;n<e.length;n++)if(e[n]!=0n)return!1;return!0}addCarry(e){for(let n=e.length-1;n>=0;n--)if(e[n]==9)e[n]=0;else return e[n]=e[n]+1,0;return e[0]=1,1}findBinaryExponent(e,n){let r=n[0]<<31n|n[1]>>1n,s=Number(r)/t.TWO_POW_63_DIV_10;return Math.floor(Number(e)*t.LOG2_10+this.log2(s))}log2(e){return t.LOG2_E*Math.log(e)}findBinaryMantissa(e,n,r){let s=this.buffer4x64B;this.powerOfTwo(-n,s);let i=this.buffer12x32;this.multUnpacked6x32byPacked(r,s,i),this.multBuffBy10(i),BigInt(s[0])!=BigInt(-e)&&this.multBuffBy10(i),n+=this.normalizeMant(i),n+=t.EXPONENT_BIAS,!(n<=0)&&(n+=this.roundUp(i),BigInt(n)>=t.EXPONENT_OF_INFINITY?this.exponent=Number(t.EXPONENT_OF_INFINITY):(this.exponent=Number(n),this.mantHi=(i[0]<<32n)+i[1]&0xffffffffffffffffn,this.mantLo=(i[2]<<32n)+i[3]&0xffffffffffffffffn))}powerOfTwo(e,n){if(e==0){this.array_copy(t.POS_POWERS_OF_2[0],n);return}let r=t.POS_POWERS_OF_2;e<0&&(e=-e,r=t.NEG_POWERS_OF_2);let s=t.POW_2_31,i=32,a=!0;for(;e>0;)e>=s&&(a?(this.array_copy(r[i],n),a=!1):this.multPacked3x64_AndAdjustExponent(n,r[i],n),e-=s),i-=1,s=s*.5}array_copy(e,n){for(let r=0;r<n.length;r++)n[r]=e[r]}multPacked3x64_AndAdjustExponent(e,n,r){this.multPacked3x64_simply(e,n,this.buffer12x32);let s=this.correctPossibleUnderflow(this.buffer12x32);this.pack_6x32_to_3x64(this.buffer12x32,r),r[0]=e[0]+n[0]+BigInt(s)}multPacked3x64_simply(e,n,r){for(let s=0;s<r.length;s++)r[s]=0n;this.unpack_3x64_to_6x32(e,this.buffer6x32A),this.unpack_3x64_to_6x32(n,this.buffer6x32B);for(let s=5;s>=0;s--)for(let i=5;i>=0;i--){let a=this.buffer6x32A[s]*this.buffer6x32B[i];r[i+s+1]=r[i+s+1]+(a&t.LOWER_32_BITS)&0xffffffffffffffffn,r[i+s]=r[i+s]+(a>>32n)&0xffffffffffffffffn}for(let s=11;s>=1;s--)r[s-1]=r[s-1]+(r[s]>>32n)&0xffffffffffffffffn,r[s]&=t.LOWER_32_BITS}correctPossibleUnderflow(e){let n=0;for(;this.isLessThanOne(e);)this.multBuffBy10(e),n-=1;return n}isLessThanOne(e){if(e[0]<0x19999999n)return!0;if(e[0]>0x19999999n)return!1;for(let n=1;n<e.length;n++){if(e[n]<0x99999999n)return!0;if(e[n]>0x99999999n)return!1}return!1}multUnpacked6x32byPacked(e,n,r){for(let a=0;a<r.length;a++)r[a]=0n;let s=this.buffer6x32B;this.unpack_3x64_to_6x32(n,s);let i=e.length;for(let a=i-1;a>=0;a--)for(let p=i-1;p>=0;p--){let m=e[a]*s[p];r[p+a+1]=r[p+a+1]+(m&t.LOWER_32_BITS)&0xffffffffffffffffn,r[p+a]=r[p+a]+(m>>32n)&0xffffffffffffffffn}for(let a=11;a>=1;a--)r[a-1]=r[a-1]+(r[a]>>32n)&0xffffffffffffffffn,r[a]&=t.LOWER_32_BITS}multBuffBy10(e){let n=e.length-1;e[0]&=t.LOWER_32_BITS,e[n]*=10n;for(let r=n-1;r>=0;r--)e[r]=e[r]*10n+(e[r+1]>>32n)&0xffffffffffffffffn,e[r+1]&=t.LOWER_32_BITS}normalizeMant(e){let n=31-t.clz64(e[0]);return n!=0&&this.divBuffByPower2(e,n),n}roundUp(e){return this.addToBuff(e,5,100n),this.addToBuff(e,4,0x80000000n),(e[0]&t.HIGHER_32_BITS<<1n)!=0n?(this.divBuffByPower2(e,1),1):0}pack_6x32_to_3x64(e,n){n[1]=(e[0]<<32n)+e[1],n[2]=(e[2]<<32n)+e[3],n[3]=(e[4]<<32n)+e[5]}unpack_3x64_to_6x32(e,n){n[0]=e[1]>>32n,n[1]=e[1]&t.LOWER_32_BITS,n[2]=e[2]>>32n,n[3]=e[2]&t.LOWER_32_BITS,n[4]=e[3]>>32n,n[5]=e[3]&t.LOWER_32_BITS}divBuffByPower2(e,n){let r=e.length-1,s=BigInt(32-Math.abs(n));if(n>0){let i=BigInt(n);for(let a=r+1-1;a>=1;a--)e[a]=e[a]>>i|e[a-1]<<s&t.LOWER_32_BITS;e[0]=e[0]>>i}else if(n<0){let i=BigInt(-n);e[0]=(e[0]<<i|e[1]>>s)&0xffffffffffffffffn;for(let a=1;a<r;a++)e[a]=(e[a]<<i&t.LOWER_32_BITS|e[a+1]>>s)&0xffffffffffffffffn;e[r]=e[r]<<i&t.LOWER_32_BITS}}addToBuff(e,n,r){let s=n;e[s]=e[s]+r&0xffffffffffffffffn;for(let i=s+1-1;i>=1&&(e[i]&t.HIGHER_32_BITS)!=0n;i--)e[i]&=t.LOWER_32_BITS,e[i-1]+=1n}static clz64(e){let n=Number(e>>32n);return n==0?32+Math.clz32(Number(BigInt.asUintN(32,e))):Math.clz32(n)}};N.MAX_MANTISSA_LENGTH=59;N.MAX_EXP10=646456993;N.MIN_EXP10=-646457032;N.TWO_POW_63_DIV_10=0xccccccccccccd00;N.HIGH_BIT=0x8000000000000000n;N.POW_2_31=2147483648;N.LOWER_32_BITS=0x00000000ffffffffn;N.HIGHER_32_BITS=0xffffffff00000000n;N.LOG2_10=Math.log(10)/Math.log(2);N.LOG2_E=1/Math.log(2);N.EXPONENT_BIAS=2147483647;N.EXPONENT_OF_INFINITY=0xffffffffn;N.POS_POWERS_OF_2=[[1n,0x1999999999999999n,0x9999999999999999n,0x999999999999999an],[1n,0x3333333333333333n,0x3333333333333333n,0x3333333333333334n],[1n,0x6666666666666666n,0x6666666666666666n,0x6666666666666667n],[2n,0x28f5c28f5c28f5c2n,0x8f5c28f5c28f5c28n,0xf5c28f5c28f5c290n],[3n,0x4189374bc6a7ef9dn,0xb22d0e5604189374n,0xbc6a7ef9db22d0e6n],[5n,0xa7c5ac471b478423n,0x0fcf80dc33721d53n,0xcddd6e04c0592104n],[10n,0x6df37f675ef6eadfn,0x5ab9a2072d44268dn,0x97df837e6748956en],[20n,0x2f394219248446ban,0xa23d2ec729af3d61n,0x0607aa0167dd94cbn],[39n,0x571cbec554b60dbbn,0xd5f64baf0506840dn,0x451db70d5904029bn],[78n,0x1da48ce468e7c702n,0x6520247d3556476dn,0x1469caf6db224cfan],[155n,0x2252f0e5b39769dcn,0x9ae2eea30ca3ade0n,0xeeaa3c08dfe84e30n],[309n,0x2e055c9a3f6ba793n,0x16583a816eb60a59n,0x22c4b0826cf1ebf7n],[617n,0x52bb45e9cf23f17fn,0x7688c07606e50364n,0xb34479aa9d449a57n],[1234n,0x1abc81c8ff5f846cn,0x8f5e3c9853e38c97n,0x45060097f3bf9296n],[2467n,0x1bec53b510daa7b4n,0x48369ed77dbb0eb1n,0x3b05587b2187b41en],[4933n,0x1e75063a5ba91326n,0x8abfb8e460016ae3n,0x28008702d29e8a3cn],[9865n,0x243c5d8bb5c5fa55n,0x40c6d248c5881915n,0x4c0fd99fd5befc22n],[19729n,0x334a5570c3f4ef3cn,0xa13c36c43f979c90n,0xda7ac473555fb7a8n],[39457n,0x66c304445dd98f3bn,0xa8c293a20e47a41bn,0x4c5b03dc12604964n],[78914n,0x293ffbf5fb028cc4n,0x89d3e5ff44238406n,0x369a339e1bfe8c9bn],[157827n,0x427792fbb68e5d20n,0x7b297cd9fc154b62n,0xf09142114aa9a20cn],[315653n,0xac92bc65ad5c08fcn,0x00beeb115a566c19n,0x4ba882d8a4622437n],[631306n,0x745581440f92e80en,0x4da822cf7f896f41n,0x509d598678164ecdn],[1262612n,0x34dd99b4c69523a5n,0x64bc2e8f0d8b1044n,0xb03b1c96da5dd349n],[2525223n,0x6d2bbea9d6d25a08n,0xa0a4606a88e96b70n,0x182063bbc2fe8520n],[5050446n,0x2e8e47d63bfdd6e3n,0x2b55fa8976eaa3e9n,0x1a6b9d3086412a73n],[10100891n,0x54aa68efa1d719dfn,0xd8505806612c5c8fn,0xad068837fee8b43an],[20201782n,0x1c00464ccb7bae77n,0x9e3877784c77982cn,0xd94af3b61717404fn],[40403563n,0x1ea099c8be2b6cd0n,0x8bfb6d539fa50466n,0x6d3bc37e69a84218n],[80807125n,0x24a457f466ce8d18n,0xf2c8f3b81bc6bb59n,0xa78c757692e02d49n],[161614249n,0x347256677aba6b53n,0x3fbf90d30611a67cn,0x1e039d87e0bdb32bn],[323228497n,0x6b727daf0fd3432an,0x71f71121f9e4200fn,0x8fcd9942d486c10cn],[646456994n,0x2d18e84484d91f78n,0x4079bfe7829dec6fn,0x21551643e365abc6n]];N.NEG_POWERS_OF_2=[[1n,0x1999999999999999n,0x9999999999999999n,0x999999999999999an],[0n,0x8000000000000000n,0x0000000000000000n,0x0000000000000000n],[0n,0x4000000000000000n,0x0000000000000000n,0x0000000000000001n],[-1n,0xa000000000000000n,0x0000000000000000n,0x0000000000000000n],[-2n,0x6400000000000000n,0x0000000000000000n,0x0000000000000000n],[-4n,0x2710000000000000n,0x0000000000000000n,0x0000000000000001n],[-9n,0x3b9aca0000000000n,0x0000000000000000n,0x0000000000000001n],[-19n,0x8ac7230489e80000n,0x0000000000000000n,0x0000000000000000n],[-38n,0x4b3b4ca85a86c47an,0x098a224000000000n,0x0000000000000001n],[-77n,0xdd15fe86affad912n,0x49ef0eb713f39eben,0xaa987b6e6fd2a002n],[-154n,0xbeeefb584aff8603n,0xaafb550ffacfd8fan,0x5ca47e4f88d45371n],[-308n,0x8e679c2f5e44ff8fn,0x570f09eaa7ea7648n,0x5961db50c6d2b888n],[-616n,0x4f371b3399fc2ab0n,0x8170041c9feb05aan,0xc7c343447c75bcf6n],[-1233n,0xf51e928179013fd3n,0xde4bd12cde4d985cn,0x4a573ca6f94bff14n],[-2466n,0xeab388127bccaff7n,0x1667639142b9fbaen,0x775ec9995e1039fbn],[-4932n,0xd72cb2a95c7ef6ccn,0xe81bf1e825ba7515n,0xc2feb521d6cb5dcdn],[-9864n,0xb4dc1be6604502dcn,0xd491079b8eef6535n,0x578d3965d24de84dn],[-19728n,0x7fc6447bee60ea43n,0x2548da5c8b125b27n,0x5f42d1142f41d349n],[-39456n,0x3fc65180f88af8fbn,0x6a6915f383349413n,0x063c3708b6ceb291n],[-78913n,0x9ee0197c8dcd55bfn,0x2b2b9b942c38f4a2n,0x0f8ba634e9c706aen],[-157826n,0x629963a25b8b2d79n,0xd00b9d2286f70876n,0xe97004700c3644fcn],[-315652n,0x25f9cc308ceef4f3n,0x40f19543911a4546n,0xa2cd389452cfc366n],[-631305n,0x385597b0d47e76b8n,0x1b9f67e103bf2329n,0xc3119848595985f7n],[-1262611n,0x7bf795d276c12f66n,0x66a61d62a446659an,0xa1a4d73bebf093d5n],[-2525222n,0x3c07d96ab1ed7799n,0xcb7355c22cc05ac0n,0x4ffc0ab73b1f6a49n],[-5050445n,0x8cc4cd8c3edefb9an,0x6c8ff86a90a97e0cn,0x166cfddbf98b71bfn],[-10100890n,0x4d67d81cc88e1228n,0x1d7cfb06666b79b3n,0x7b916728aaa4e70dn],[-20201781n,0xea0c55494e7a552dn,0xb88cb9484bb86c61n,0x8d44893c610bb7dfn],[-40403562n,0xd5fa8c821ec0c24an,0xa80e46e764e0f8b0n,0xa7276bfa432fac7en],[-80807124n,0xb2dae307426f6791n,0xc970b82f58b12918n,0x0472592f7f39190en],[-161614248n,0x7cf51edd8a15f1c9n,0x656dab3498f8e697n,0x12daa2a80e53c807n],[-323228496n,0x3cfe609ab5883c50n,0xbec8b5d22b198871n,0xe18477703b4622b4n],[-646456993n,0x9152447b9d7cda9an,0x3b4d3f6110d77aadn,0xfa81bad1c394adb4n]];var y,Ee,Tn,pt,mt,nt,G=class{constructor(e,n,r,s){this.negative=e,this.biasedExponent=n,this.mantHi=r,this.mantLo=s}exponent(){return this.biasedExponent-N.EXPONENT_BIAS}isZero(){return this.biasedExponent===0&&this.mantHi===0n&&this.mantLo===0n}isInfinite(){return this.biasedExponent===v(y,y,"f",Ee)&&this.mantHi===0n&&this.mantLo===0n}isNaN(){return this.biasedExponent===v(y,y,"f",Ee)&&!(this.mantHi===0n&&this.mantLo===0n)}compareTo(e){if(this.isNaN())return e.isNaN()?0:1;if(e.isNaN())return-1;let n,r;if(this.negative){if(!e.negative)return-1;n=1,r=-1}else{if(e.negative)return 1;n=-1,r=1}return this.biasedExponent<e.biasedExponent?n:this.biasedExponent>e.biasedExponent?r:this.mantHi<e.mantHi?n:this.mantHi>e.mantHi?r:this.mantLo<e.mantLo?n:this.mantLo>e.mantLo?r:0}debug(){return(this.negative?"+":"-")+v(y,y,"m",Tn).call(y,this.mantHi)+v(y,y,"m",Tn).call(y,this.mantLo)+"*2^"+this.exponent()}static fromNumber(e){if(isNaN(e))return y.NaN;if(!isFinite(e))return e<0?y.negativeInfinity:y.positiveInfinity;if(e===0)return Math.sign(1/e)>0?y.positiveZero:y.negativeZero;let n=new DataView(new ArrayBuffer(8));n.setFloat64(0,e);let r=n.getBigUint64(0),s=BigInt.asUintN(64,r<<12n),i=Number(r>>52n)&2047;if(i===0){let a=N.clz64(s);s=a<63?s<<BigInt(a+1):0n,i=-a}return new y(e<0,v(y,y,"m",nt).call(y,i-1023),s,0n)}static fromString(e){if(e==="NaN")return y.NaN;if(e==="-Infinity")return y.negativeInfinity;if(e==="Infinity"||e==="+Infinity")return y.positiveInfinity;let n=new Array(e.length).fill(0),r=0,s=0,i=0,a=!1;for(e[r]==="-"?(a=!0,r++):e[r]==="+"&&r++;v(y,y,"m",pt).call(y,e,r);)n[s++]=v(y,y,"m",mt).call(y,e,r++);if(e[r]==="."){let m=++r;for(;v(y,y,"m",pt).call(y,e,r);)n[s++]=v(y,y,"m",mt).call(y,e,r++);i=m-r}if(e[r]==="e"||e[r]==="E"){let m=0;r++;let _=1;e[r]==="-"?(_=-1,r++):e[r]==="+"&&r++;let w=r;for(;v(y,y,"m",pt).call(y,e,r);)if(m=m*10+v(y,y,"m",mt).call(y,e,r++),r-w>9)throw new Error("Exponent too large "+e);if(r===w)throw new Error("Invalid number "+e);i+=m*_}if(s===0||r!==e.length)throw new Error("Invalid number "+e);let p=N.parseDecimal(n.slice(0,s),i);return new y(a,p.exponent,p.mantHi,p.mantLo)}};y=G,Tn=function(e){return e.toString(16).padStart(16,"0")},pt=function(e,n){let r=e.codePointAt(n);return r!==void 0&&r>=48&&r<=57},mt=function(e,n){return e.codePointAt(n)-48},nt=function(e){return e+N.EXPONENT_BIAS};Ee={value:Number(N.EXPONENT_OF_INFINITY)};G.positiveZero=new y(!1,0,0n,0n);G.negativeZero=new y(!0,0,0n,0n);G.NaN=new y(!1,v(y,y,"f",Ee),1n<<63n,0n);G.negativeInfinity=new y(!0,v(y,y,"f",Ee),0n,0n);G.positiveInfinity=new y(!1,v(y,y,"f",Ee),0n,0n);new y(!0,v(y,y,"m",nt).call(y,63),0n,0n);new y(!1,v(y,y,"m",nt).call(y,0),0n,0n);new y(!0,v(y,y,"m",nt).call(y,0),0n,0n);function ms(t){return t==null}function At(t){return t===0&&1/t===-1/0}function xo(t){return typeof t=="number"&&Number.isInteger(t)&&!At(t)&&t<=Number.MAX_SAFE_INTEGER&&t>=Number.MIN_SAFE_INTEGER}var vo=new RegExp(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.(\d+))?Z$/);function He(t){if(B(!!t,39018),typeof t=="string"){let e=0,n=vo.exec(t);if(B(!!n,46558,{timestamp:t}),n[1]){let i=n[1];i=(i+"000000000").substr(0,9),e=Number(i)}let r=new Date(t);return{seconds:Math.floor(r.getTime()/1e3),nanos:e}}else{let e=M(t.seconds),n=M(t.nanos);return{seconds:e,nanos:n}}}function M(t){return typeof t=="number"?t:typeof t=="string"?Number(t):0}function It(t){return typeof t=="string"?z.fromBase64String(t):z.fromUint8Array(t)}function F(t,e){let n={typeString:t};return e&&(n.value=e),n}function rt(t,e){if(!hs(t))throw new b(g.INVALID_ARGUMENT,"JSON must be an object");let n;for(let r in e)if(e[r]){let s=e[r].typeString,i="value"in e[r]?{value:e[r].value}:void 0,a=e[r].optional;if(!(r in t)){if(a)continue;n=`JSON missing required field: '${r}'`;break}let p=t[r];if(s&&typeof p!==s){n=`JSON field '${r}' must be a ${s}.`;break}else if(i!==void 0&&p!==i.value){n=`Expected '${r}' field to equal '${i.value}'`;break}}if(n)throw new b(g.INVALID_ARGUMENT,n);return!0}var Kr=-62135596800,Yr=1e6,O=class t{static now(){return t.fromMillis(Date.now())}static fromDate(e){return t.fromMillis(e.getTime())}static fromMillis(e){let n=Math.floor(e/1e3),r=Math.floor((e-n*1e3)*Yr);return new t(n,r)}static fromInstant(e){if(!e||typeof e.epochNanoseconds!="bigint")throw new b(g.INVALID_ARGUMENT,"Invalid Temporal.Instant object provided.");return t._fromEpochNanoseconds(e.epochNanoseconds)}static _fromEpochNanoseconds(e){let n,r;if(e>=0n)n=Number(e/1000000000n),r=Number(e%1000000000n);else{let s=e%1000000000n;s===0n?(n=Number(e/1000000000n),r=0):(n=Number(e/1000000000n-1n),r=Number(s+1000000000n))}return new t(n,r)}constructor(e,n){if(this.seconds=e,this.nanoseconds=n,n<0)throw new b(g.INVALID_ARGUMENT,"Timestamp nanoseconds out of range: "+n);if(n>=1e9)throw new b(g.INVALID_ARGUMENT,"Timestamp nanoseconds out of range: "+n);if(e<Kr)throw new b(g.INVALID_ARGUMENT,"Timestamp seconds out of range: "+e);if(e>=253402300800)throw new b(g.INVALID_ARGUMENT,"Timestamp seconds out of range: "+e)}toDate(){return new Date(this.toMillis())}toMillis(){return this.seconds*1e3+this.nanoseconds/Yr}toInstant(){if(typeof Temporal>"u"||!Temporal.Instant)throw new b(g.FAILED_PRECONDITION,"The Temporal object is not available in the current environment.");let e=BigInt(this.seconds)*1000000000n+BigInt(this.nanoseconds);return Temporal.Instant.fromEpochNanoseconds(e)}_compareTo(e){return this.seconds===e.seconds?Y(this.nanoseconds,e.nanoseconds):Y(this.seconds,e.seconds)}isEqual(e){return e.seconds===this.seconds&&e.nanoseconds===this.nanoseconds}toString(){return"Timestamp(seconds="+this.seconds+", nanoseconds="+this.nanoseconds+")"}toJSON(){return{type:t._jsonSchemaVersion,seconds:this.seconds,nanoseconds:this.nanoseconds}}static fromJSON(e){if(rt(e,t._jsonSchema))return new t(e.seconds,e.nanoseconds)}valueOf(){let e=this.seconds-Kr,n=String(e).padStart(12,"0"),r=String(this.nanoseconds).padStart(9,"0");return n+"."+r}};O._jsonSchemaVersion="firestore/timestamp/1.0";O._jsonSchema={type:F("string",O._jsonSchemaVersion),seconds:F("number"),nanoseconds:F("number")};var Do="server_timestamp",Oo="__type__",Vo="__previous_value__",Ro="__local_write_time__";function Po(t){return(t?.mapValue?.fields||{})[Oo]?.stringValue===Do}function gs(t){let e=t.mapValue.fields[Vo];return Po(e)?gs(e):e}function An(t){let e=He(t.mapValue.fields[Ro].timestampValue);return new O(e.seconds,e.nanos)}var ys="__type__",_s="__vector__",bs="value",Co="server_timestamp",Es="__min__",qn="__max__",re="__regex__",St="pattern",Nt="options",We="__oid__",st="__int__",we="__decimal128__",ce="__request_timestamp__",xt="seconds",vt="increment",$t="__binary__";var I;(function(t){t.REGEX="regexValue",t.BSON_OBJECT_ID="bsonObjectIdValue",t.INT32="int32Value",t.DECIMAL128="decimal128Value",t.BSON_TIMESTAMP="bsonTimestampValue",t.BSON_BINARY="bsonBinaryValue",t.MIN_KEY="minKeyValue",t.MAX_KEY="maxKeyValue",t.INTERNAL_MAX="maxValue",t.VECTOR="vectorValue",t.SERVER_TIMESTAMP="serverTimestampValue",t.REGULAR_MAP="regularMapValue"})(I||(I={}));var Qr={[_s]:I.VECTOR,[qn]:I.INTERNAL_MAX,[Co]:I.SERVER_TIMESTAMP},ws={[re]:I.REGEX,[We]:I.BSON_OBJECT_ID,[st]:I.INT32,[we]:I.DECIMAL128,[ce]:I.BSON_TIMESTAMP,[$t]:I.BSON_BINARY,[Es]:I.MIN_KEY,[qn]:I.MAX_KEY};new Set(Object.values(ws));function In(t){if("nullValue"in t)return 0;if("booleanValue"in t)return 2;if("integerValue"in t||"doubleValue"in t)return 3;if("timestampValue"in t)return 4;if("stringValue"in t)return 7;if("bytesValue"in t)return 8;if("referenceValue"in t)return 9;if("geoPointValue"in t)return 11;if("arrayValue"in t)return 13;if("mapValue"in t)switch(Ho(t)){case I.SERVER_TIMESTAMP:return 6;case I.INTERNAL_MAX:return 9007199254740991;case I.VECTOR:return 14;case I.REGEX:return 12;case I.BSON_OBJECT_ID:return 10;case I.INT32:case I.DECIMAL128:return 3;case I.BSON_TIMESTAMP:return 5;case I.BSON_BINARY:return 8;case I.MIN_KEY:return 1;case I.MAX_KEY:return 16;default:return 15}else return S(28295,{value:t})}function Kn(t,e,n){if(t===e)return!0;let r=In(t),s=In(e);if(r!==s)return!1;switch(r){case 0:case 9007199254740991:case 16:case 1:return!0;case 2:return t.booleanValue===e.booleanValue;case 6:return An(t).isEqual(An(e));case 4:return Lo(t,e);case 7:return t.stringValue===e.stringValue;case 8:return Mo(t,e);case 9:return t.referenceValue===e.referenceValue;case 11:return ko(t,e);case 3:return Fo(t,e,n);case 13:return fs(t.arrayValue.values||[],e.arrayValue.values||[],(i,a)=>Kn(i,a,n));case 14:case 15:return Bo(t,e,n);case 5:return $o(t,e)===0;case 12:return zo(t,e)===0;case 10:return Go(t,e)===0;default:return S(52216,{left:t})}}function Lo(t,e){if(typeof t.timestampValue=="string"&&typeof e.timestampValue=="string"&&t.timestampValue.length===e.timestampValue.length)return t.timestampValue===e.timestampValue;let n=He(t.timestampValue),r=He(e.timestampValue);return n.seconds===r.seconds&&n.nanos===r.nanos}function ko(t,e){return M(t.geoPointValue.latitude)===M(e.geoPointValue.latitude)&&M(t.geoPointValue.longitude)===M(e.geoPointValue.longitude)}function Mo(t,e){return jo(t,e)===0}function Fo(t,e,n){if(Te(t)&&Te(e))return Ts(t,e)===0;if("integerValue"in t&&"integerValue"in e||Dt(t)&&Dt(e))return qe(t)===qe(e);let r,s;if("doubleValue"in t&&"doubleValue"in e)r=M(t.doubleValue),s=M(e.doubleValue);else return!1;return r===s?n?.semanticsEqual?!0:At(r)===At(s):(n===void 0?!0:n.nanEqual)?isNaN(r)&&isNaN(s):!1}function Bo(t,e,n){let r=t.mapValue.fields||{},s=e.mapValue.fields||{};if(Ge(r)!==Ge(s))return!1;for(let i in r)if(r.hasOwnProperty(i)&&(s[i]===void 0||!Kn(r[i],s[i],n)))return!1;return!0}function qe(t){let e;return Dt(t)?e=t.mapValue.fields[st].integerValue:e=t.integerValue||t.doubleValue,M(e)}function Uo(t){return t.mapValue.fields[we].stringValue}function Xr(t,e){if(Te(t)||Te(e))return Ts(t,e);let n=qe(t),r=qe(e);return isNaN(n)?isNaN(r)?0:-1:isNaN(r)?1:Y(n,r)}function Ts(t,e){let n=Jr(t),r=Jr(e);return n.isZero()&&r.isZero()?0:n.isNaN()?r.isNaN()?0:-1:r.isNaN()?1:n.compareTo(r)}function Jr(t){return Te(t)?G.fromString(Uo(t)):G.fromNumber(qe(t))}function $o(t,e){let n=t.mapValue.fields?.[ce].mapValue?.fields?.[xt],r=e.mapValue.fields?.[ce].mapValue?.fields?.[xt],s=t.mapValue.fields?.[ce].mapValue?.fields?.[vt],i=e.mapValue.fields?.[ce].mapValue?.fields?.[vt],a=Xr(n,r);return a!==0?a:Xr(s,i)}function Zr(t){if("bytesValue"in t)return{subtype:0,bytes:It(t.bytesValue)};let r=t.mapValue?.fields?.[$t]?.bytesValue;if(!r)throw new Error("Received incorrect value for BsonBinaryData");let s=It(r).toUint8Array();if(s.length===0)throw new Error("Received empty bytesValue for BsonBinaryData");let i=s[0],a=s.slice(1);return{subtype:i,bytes:z.fromUint8Array(a)}}function jo(t,e){let n=Zr(t),r=Zr(e);return n.subtype!==r.subtype?n.subtype<r.subtype?-1:1:n.bytes.compareTo(r.bytes)}function zo(t,e){let n=t.mapValue.fields,r=n?.[re]?.mapValue?.fields?.[St]?.stringValue??"",s=n?.[re]?.mapValue?.fields?.[Nt]?.stringValue??"",i=e.mapValue.fields,a=i?.[re]?.mapValue?.fields?.[St]?.stringValue??"",p=i?.[re]?.mapValue?.fields?.[Nt]?.stringValue??"",m=Hn(r,a);return m!==0?m:Y(s,p)}function Go(t,e){let n=t.mapValue.fields?.[We]?.stringValue??"",r=e.mapValue.fields?.[We]?.stringValue??"";return Hn(n,r)}function Te(t){if(!t.mapValue?.fields)return!1;let e=t.mapValue.fields;return Ge(e)===1&&e[we]&&!!e[we].stringValue}function Dt(t){if(!t.mapValue?.fields)return!1;let e=t.mapValue.fields;return Ge(e)===1&&e[st]?.integerValue!==void 0}function hn(t){return!!t&&"mapValue"in t}function Ho(t){if(!t.mapValue?.fields)return I.REGULAR_MAP;let e=t.mapValue.fields,n=e[ys]?.stringValue;if(n&&Qr[n])return Qr[n];if(Ge(e)===1){let r=Object.keys(e);return ws[r[0]]??I.REGULAR_MAP}return I.REGULAR_MAP}function $e(t){if(t.geoPointValue)return{geoPointValue:{...t.geoPointValue}};if(t.timestampValue&&typeof t.timestampValue=="object")return{timestampValue:{...t.timestampValue}};if(t.mapValue){let e={mapValue:{fields:{}}};return tt(t.mapValue.fields,(n,r)=>e.mapValue.fields[n]=$e(r)),e}else if(t.arrayValue){let e={arrayValue:{values:[]}};for(let n=0;n<(t.arrayValue.values||[]).length;++n)e.arrayValue.values[n]=$e(t.arrayValue.values[n]);return e}else return{...t}}var D=class t{static fromTimestamp(e){return new t(e)}static min(){return new t(new O(0,0))}static max(){return new t(new O(253402300799,999999999))}constructor(e){this.timestamp=e}compareTo(e){return this.timestamp._compareTo(e.timestamp)}isEqual(e){return this.timestamp.isEqual(e.timestamp)}toMicroseconds(){return this.timestamp.seconds*1e6+this.timestamp.nanoseconds/1e3}toString(){return"SnapshotVersion("+this.timestamp.toString()+")"}toTimestamp(){return this.timestamp}};var Sn=class t{constructor(e,n){this.comparator=e,this.root=n||K.EMPTY}insert(e,n){return new t(this.comparator,this.root.insert(e,n,this.comparator).copy(null,null,K.BLACK,null,null))}remove(e){return new t(this.comparator,this.root.remove(e,this.comparator).copy(null,null,K.BLACK,null,null))}get(e){let n=this.root;for(;!n.isEmpty();){let r=this.comparator(e,n.key);if(r===0)return n.value;r<0?n=n.left:r>0&&(n=n.right)}return null}indexOf(e){let n=0,r=this.root;for(;!r.isEmpty();){let s=this.comparator(e,r.key);if(s===0)return n+r.left.size;s<0?r=r.left:(n+=r.left.size+1,r=r.right)}return-1}isEmpty(){return this.root.isEmpty()}get size(){return this.root.size}minKey(){return this.root.minKey()}maxKey(){return this.root.maxKey()}inorderTraversal(e){return this.root.inorderTraversal(e)}forEach(e){this.inorderTraversal((n,r)=>(e(n,r),!1))}toString(){let e=[];return this.inorderTraversal((n,r)=>(e.push(`${n}:${r}`),!1)),`{${e.join(", ")}}`}reverseTraversal(e){return this.root.reverseTraversal(e)}getIterator(){return new be(this.root,null,this.comparator,!1)}getIteratorFrom(e){return new be(this.root,e,this.comparator,!1)}getReverseIterator(){return new be(this.root,null,this.comparator,!0)}getReverseIteratorFrom(e){return new be(this.root,e,this.comparator,!0)}},be=class{constructor(e,n,r,s){this.isReverse=s,this.nodeStack=[];let i=1;for(;!e.isEmpty();)if(i=n?r(e.key,n):1,n&&s&&(i*=-1),i<0)this.isReverse?e=e.left:e=e.right;else if(i===0){this.nodeStack.push(e);break}else this.nodeStack.push(e),this.isReverse?e=e.right:e=e.left}getNext(){let e=this.nodeStack.pop(),n={key:e.key,value:e.value};if(this.isReverse)for(e=e.left;!e.isEmpty();)this.nodeStack.push(e),e=e.right;else for(e=e.right;!e.isEmpty();)this.nodeStack.push(e),e=e.left;return n}hasNext(){return this.nodeStack.length>0}peek(){if(this.nodeStack.length===0)return null;let e=this.nodeStack[this.nodeStack.length-1];return{key:e.key,value:e.value}}},K=class t{constructor(e,n,r,s,i){this.key=e,this.value=n,this.color=r??t.RED,this.left=s??t.EMPTY,this.right=i??t.EMPTY,this.size=this.left.size+1+this.right.size}copy(e,n,r,s,i){return new t(e??this.key,n??this.value,r??this.color,s??this.left,i??this.right)}isEmpty(){return!1}inorderTraversal(e){return this.left.inorderTraversal(e)||e(this.key,this.value)||this.right.inorderTraversal(e)}reverseTraversal(e){return this.right.reverseTraversal(e)||e(this.key,this.value)||this.left.reverseTraversal(e)}min(){return this.left.isEmpty()?this:this.left.min()}minKey(){return this.min().key}maxKey(){return this.right.isEmpty()?this.key:this.right.maxKey()}insert(e,n,r){let s=this,i=r(e,s.key);return i<0?s=s.copy(null,null,null,s.left.insert(e,n,r),null):i===0?s=s.copy(null,n,null,null,null):s=s.copy(null,null,null,null,s.right.insert(e,n,r)),s.fixUp()}removeMin(){if(this.left.isEmpty())return t.EMPTY;let e=this;return!e.left.isRed()&&!e.left.left.isRed()&&(e=e.moveRedLeft()),e=e.copy(null,null,null,e.left.removeMin(),null),e.fixUp()}remove(e,n){let r,s=this;if(n(e,s.key)<0)!s.left.isEmpty()&&!s.left.isRed()&&!s.left.left.isRed()&&(s=s.moveRedLeft()),s=s.copy(null,null,null,s.left.remove(e,n),null);else{if(s.left.isRed()&&(s=s.rotateRight()),!s.right.isEmpty()&&!s.right.isRed()&&!s.right.left.isRed()&&(s=s.moveRedRight()),n(e,s.key)===0){if(s.right.isEmpty())return t.EMPTY;r=s.right.min(),s=s.copy(r.key,r.value,null,null,s.right.removeMin())}s=s.copy(null,null,null,null,s.right.remove(e,n))}return s.fixUp()}isRed(){return this.color}fixUp(){let e=this;return e.right.isRed()&&!e.left.isRed()&&(e=e.rotateLeft()),e.left.isRed()&&e.left.left.isRed()&&(e=e.rotateRight()),e.left.isRed()&&e.right.isRed()&&(e=e.colorFlip()),e}moveRedLeft(){let e=this.colorFlip();return e.right.left.isRed()&&(e=e.copy(null,null,null,null,e.right.rotateRight()),e=e.rotateLeft(),e=e.colorFlip()),e}moveRedRight(){let e=this.colorFlip();return e.left.left.isRed()&&(e=e.rotateRight(),e=e.colorFlip()),e}rotateLeft(){let e=this.copy(null,null,t.RED,null,this.right.left);return this.right.copy(null,null,this.color,e,null)}rotateRight(){let e=this.copy(null,null,t.RED,this.left.right,null);return this.left.copy(null,null,this.color,null,e)}colorFlip(){let e=this.left.copy(null,null,!this.left.color,null,null),n=this.right.copy(null,null,!this.right.color,null,null);return this.copy(null,null,!this.color,e,n)}checkMaxDepth(){let e=this.check();return Math.pow(2,e)<=this.size+1}check(){if(this.isRed()&&this.left.isRed())throw S(43730,{key:this.key,value:this.value});if(this.right.isRed())throw S(14113,{key:this.key,value:this.value});let e=this.left.check();if(e!==this.right.check())throw S(27949);return e+(this.isRed()?0:1)}};K.EMPTY=null;K.RED=!0;K.BLACK=!1;var Nn=class{constructor(){this.size=0}get key(){throw S(57766)}get value(){throw S(16141)}get color(){throw S(16727)}get left(){throw S(29726)}get right(){throw S(36894)}copy(e,n,r,s,i){return this}insert(e,n,r){return new K(e,n)}remove(e,n){return this}isEmpty(){return!0}inorderTraversal(e){return!1}reverseTraversal(e){return!1}minKey(){return null}maxKey(){return null}isRed(){return!1}checkMaxDepth(){return!0}check(){return 0}};K.EMPTY=new Nn;var xn=class t{constructor(e){this.comparator=e,this.data=new Sn(this.comparator)}has(e){return this.data.get(e)!==null}first(){return this.data.minKey()}last(){return this.data.maxKey()}get size(){return this.data.size}indexOf(e){return this.data.indexOf(e)}forEach(e){this.data.inorderTraversal((n,r)=>(e(n),!1))}forEachInRange(e,n){let r=this.data.getIteratorFrom(e[0]);for(;r.hasNext();){let s=r.getNext();if(this.comparator(s.key,e[1])>=0)return;n(s.key)}}forEachWhile(e,n){let r;for(n!==void 0?r=this.data.getIteratorFrom(n):r=this.data.getIterator();r.hasNext();){let s=r.getNext();if(!e(s.key))return}}firstAfterOrEqual(e){let n=this.data.getIteratorFrom(e);return n.hasNext()?n.getNext().key:null}getIterator(){return new Ot(this.data.getIterator())}getIteratorFrom(e){return new Ot(this.data.getIteratorFrom(e))}add(e){return this.copy(this.data.remove(e).insert(e,!0))}delete(e){return this.has(e)?this.copy(this.data.remove(e)):this}isEmpty(){return this.data.isEmpty()}unionWith(e){let n=this;return n.size<e.size&&(n=e,e=this),e.forEach(r=>{n=n.add(r)}),n}isEqual(e){if(!(e instanceof t)||this.size!==e.size)return!1;let n=this.data.getIterator(),r=e.data.getIterator();for(;n.hasNext();){let s=n.getNext().key,i=r.getNext().key;if(this.comparator(s,i)!==0)return!1}return!0}toArray(){let e=[];return this.forEach(n=>{e.push(n)}),e}toString(){let e=[];return this.forEach(n=>e.push(n)),"SortedSet("+e.toString()+")"}copy(e){let n=new t(this.comparator);return n.data=e,n}},Ot=class{constructor(e){this.iter=e}getNext(){return this.iter.getNext().key}hasNext(){return this.iter.hasNext()}};var Ae=class t{constructor(e){this.fields=e,e.sort(ze.comparator)}static empty(){return new t([])}unionWith(e){let n=new xn(ze.comparator);for(let r of this.fields)n=n.add(r);for(let r of e)n=n.add(r);return new t(n.toArray())}covers(e){for(let n of this.fields)if(n.isPrefixOf(e))return!0;return!1}isEqual(e){return fs(this.fields,e.fields,(n,r)=>n.isEqual(r))}};var U=class t{constructor(e){this.value=e}static empty(){return new t({mapValue:{}})}field(e){if(e.isEmpty())return this.value;{let n=this.value;for(let r=0;r<e.length-1;++r)if(n=(n.mapValue.fields||{})[e.get(r)],!hn(n))return null;return n=(n.mapValue.fields||{})[e.lastSegment()],n||null}}set(e,n){let r=this.getFieldsMap(e.popLast());r[e.lastSegment()]=$e(n)}setAll(e){let n=ze.emptyPath(),r={},s=[];e.forEach((a,p)=>{if(!n.isImmediateParentOf(p)){let m=this.getFieldsMap(n);this.applyChanges(m,r,s),r={},s=[],n=p.popLast()}a?r[p.lastSegment()]=$e(a):s.push(p.lastSegment())});let i=this.getFieldsMap(n);this.applyChanges(i,r,s)}delete(e){let n=this.field(e.popLast());hn(n)&&n.mapValue.fields&&delete n.mapValue.fields[e.lastSegment()]}isEqual(e){return Kn(this.value,e.value)}getFieldsMap(e){let n=this.value;n.mapValue.fields||(n.mapValue={fields:{}});for(let r=0;r<e.length;++r){let s=n.mapValue.fields[e.get(r)];(!hn(s)||!s.mapValue.fields)&&(s={mapValue:{fields:{}}},n.mapValue.fields[e.get(r)]=s),n=s}return n.mapValue.fields}applyChanges(e,n,r){tt(n,(s,i)=>e[s]=i);for(let s of r)delete e[s]}clone(){return new t($e(this.value))}};var Vt=class t{constructor(e,n,r,s,i,a,p){this.key=e,this.documentType=n,this.version=r,this.readTime=s,this.createTime=i,this.data=a,this.documentState=p}static newInvalidDocument(e){return new t(e,0,D.min(),D.min(),D.min(),U.empty(),0)}static newFoundDocument(e,n,r,s){return new t(e,1,n,D.min(),r,s,0)}static newNoDocument(e,n){return new t(e,2,n,D.min(),D.min(),U.empty(),0)}static newUnknownDocument(e,n){return new t(e,3,n,D.min(),D.min(),U.empty(),2)}convertToFoundDocument(e,n){return this.createTime.isEqual(D.min())&&(this.documentType===2||this.documentType===0)&&(this.createTime=e),this.version=e,this.documentType=1,this.data=n,this.documentState=0,this}convertToNoDocument(e){return this.version=e,this.documentType=2,this.data=U.empty(),this.documentState=0,this}convertToUnknownDocument(e){return this.version=e,this.documentType=3,this.data=U.empty(),this.documentState=2,this}setHasCommittedMutations(){return this.documentState=2,this}setHasLocalMutations(){return this.documentState=1,this.version=D.min(),this}setReadTime(e){return this.readTime=e,this}get hasLocalMutations(){return this.documentState===1}get hasCommittedMutations(){return this.documentState===2}get hasPendingWrites(){return this.hasLocalMutations||this.hasCommittedMutations}isValidDocument(){return this.documentType!==0}isFoundDocument(){return this.documentType===1}isNoDocument(){return this.documentType===2}isUnknownDocument(){return this.documentType===3}isEqual(e){return e instanceof t&&this.key.isEqual(e.key)&&this.version.isEqual(e.version)&&this.documentType===e.documentType&&this.documentState===e.documentState&&this.data.isEqual(e.data)}mutableCopy(){return new t(this.key,this.documentType,this.version,this.readTime,this.createTime,this.data.clone(),this.documentState)}toString(){return`Document(${this.key}, ${this.version}, ${JSON.stringify(this.data.value)}, {createTime: ${this.createTime}}), {documentType: ${this.documentType}}), {documentState: ${this.documentState}})`}};var vn=class{constructor(e,n=null,r=[],s=[],i=null,a="F",p=null,m=null){this.path=e,this.collectionGroup=n,this.explicitOrderBy=r,this.filters=s,this.limit=i,this.limitType=a,this.startAt=p,this.endAt=m,this.memoizedNormalizedOrderBy=null,this.memoizedTarget=null,this.memoizedAggregateTarget=null,this.startAt,this.endAt}};function Wo(t){return new vn(t)}function As(t,e){if(t.useProto3Json){if(isNaN(e))return{doubleValue:"NaN"};if(e===1/0)return{doubleValue:"Infinity"};if(e===-1/0)return{doubleValue:"-Infinity"}}return{doubleValue:At(e)?"-0":e}}function Rt(t){return{integerValue:""+t}}function qo(t,e,n){return xo(e)?Rt(e):As(t,e)}var Ie=class{constructor(){this._=void 0}},Dn=class extends Ie{},On=class extends Ie{constructor(e){super(),this.elements=e}},Vn=class extends Ie{constructor(e){super(),this.elements=e}},Ke=class extends Ie{constructor(e,n){super(),this.serializer=e,this.operand=n}},Rn=class extends Ke{},Pn=class extends Ke{},Cn=class extends Ke{};var H=class t{constructor(e,n){this.updateTime=e,this.exists=n}static none(){return new t}static exists(e){return new t(void 0,e)}static updateTime(e){return new t(e)}get isNone(){return this.updateTime===void 0&&this.exists===void 0}isEqual(e){return this.exists===e.exists&&(this.updateTime?!!e.updateTime&&this.updateTime.isEqual(e.updateTime):!e.updateTime)}},Se=class{},Pt=class extends Se{constructor(e,n,r,s=[]){super(),this.key=e,this.value=n,this.precondition=r,this.fieldTransforms=s,this.type=0}getFieldMask(){return null}},Ye=class extends Se{constructor(e,n,r,s,i=[]){super(),this.key=e,this.data=n,this.fieldMask=r,this.precondition=s,this.fieldTransforms=i,this.type=1}getFieldMask(){return this.fieldMask}},Ne=class extends Se{constructor(e,n){super(),this.key=e,this.precondition=n,this.type=2,this.fieldTransforms=[]}getFieldMask(){return null}},Qe=class extends Se{constructor(e,n){super(),this.key=e,this.precondition=n,this.type=3,this.fieldTransforms=[]}getFieldMask(){return null}};var Tc=(()=>{let t={};return t.asc="ASCENDING",t.desc="DESCENDING",t})(),Ac=(()=>{let t={};return t["<"]="LESS_THAN",t["<="]="LESS_THAN_OR_EQUAL",t[">"]="GREATER_THAN",t[">="]="GREATER_THAN_OR_EQUAL",t["=="]="EQUAL",t["!="]="NOT_EQUAL",t["array-contains"]="ARRAY_CONTAINS",t.in="IN",t["not-in"]="NOT_IN",t["array-contains-any"]="ARRAY_CONTAINS_ANY",t})(),Ic=(()=>{let t={};return t.and="AND",t.or="OR",t})();var Ln=class{constructor(e,n){this.databaseId=e,this.useProto3Json=n}};function gt(t,e){if(t.useProto3Json){let r=new Date(e.seconds*1e3).toISOString().replace(/\.\d*/,"").replace("Z",""),s=("000000000"+e.nanoseconds).slice(-9);return`${r}.${s}Z`}else return{seconds:""+e.seconds,nanos:e.nanoseconds}}function Ko(t){let e=He(t);return new O(e.seconds,e.nanos)}function Is(t,e){return t.useProto3Json?e.toBase64():e.toUint8Array()}function Yo(t,e){return gt(t,e.toTimestamp())}function kn(t){return B(!!t,49232),D.fromTimestamp(Ko(t))}function Ss(t,e){return Mn(t,e).canonicalString()}function Mn(t,e){let n=Xo(t).child("documents");return e===void 0?n:n.child(e)}function Qo(t){let e=R.fromString(t);return B(xs(e),10190,{key:e.toString()}),e}function Ct(t,e){return Ss(t.databaseId,e.path)}function Ns(t,e){let n=Qo(e);if(n.get(1)!==t.databaseId.projectId)throw new b(g.INVALID_ARGUMENT,"Tried to deserialize key from different project: "+n.get(1)+" vs "+t.databaseId.projectId);if(n.get(3)!==t.databaseId.database)throw new b(g.INVALID_ARGUMENT,"Tried to deserialize key from different database: "+n.get(3)+" vs "+t.databaseId.database);return new j(Jo(n))}function Xo(t){return new R(["projects",t.projectId,"databases",t.database])}function Jo(t){return B(t.length>4&&t.get(4)==="documents",29091,{key:t.toString()}),t.popFirst(5)}function es(t,e,n){return{name:Ct(t,e),fields:n.value.mapValue.fields}}function Zo(t,e){B(!!e.found,43571),e.found.name,e.found.updateTime;let n=Ns(t,e.found.name),r=kn(e.found.updateTime),s=e.found.createTime?kn(e.found.createTime):D.min(),i=new U({mapValue:{fields:e.found.fields}});return Vt.newFoundDocument(n,r,s,i)}function ea(t,e){B(!!e.missing,3894),B(!!e.readTime,22933);let n=Ns(t,e.missing),r=kn(e.readTime);return Vt.newNoDocument(n,r)}function ta(t,e){return"found"in e?Zo(t,e):"missing"in e?ea(t,e):S(7234,{result:e})}function na(t,e){let n;if(e instanceof Pt)n={update:es(t,e.key,e.value)};else if(e instanceof Ne)n={delete:Ct(t,e.key)};else if(e instanceof Ye)n={update:es(t,e.key,e.data),updateMask:ia(e.fieldMask)};else if(e instanceof Qe)n={verify:Ct(t,e.key)};else return S(16599,{mutationType:e.type});return e.fieldTransforms.length>0&&(n.updateTransforms=e.fieldTransforms.map(r=>sa(t,r))),e.precondition.isNone||(n.currentDocument=ra(t,e.precondition)),n}function ra(t,e){return e.updateTime!==void 0?{updateTime:Yo(t,e.updateTime)}:e.exists!==void 0?{exists:e.exists}:S(27497)}function sa(t,e){let n=e.transform;if(n instanceof Dn)return{fieldPath:e.field.canonicalString(),setToServerValue:"REQUEST_TIME"};if(n instanceof On)return{fieldPath:e.field.canonicalString(),appendMissingElements:{values:n.elements}};if(n instanceof Vn)return{fieldPath:e.field.canonicalString(),removeAllFromArray:{values:n.elements}};if(n instanceof Rn)return{fieldPath:e.field.canonicalString(),increment:n.operand};if(n instanceof Pn)return{fieldPath:e.field.canonicalString(),minimum:n.operand};if(n instanceof Cn)return{fieldPath:e.field.canonicalString(),maximum:n.operand};throw S(20930,{transform:e.transform})}function ia(t){let e=[];return t.fields.forEach(n=>e.push(n.canonicalString())),{fieldPaths:e}}function xs(t){return t.length>=4&&t.get(0)==="projects"&&t.get(2)==="databases"}function vs(t){return!!t&&typeof t._toProto=="function"&&t._protoValueType==="ProtoValue"}function Yn(t){return new Ln(t,!0)}var Fn=class{},Bn=class extends Fn{constructor(e,n,r,s){super(),this.authCredentials=e,this.appCheckCredentials=n,this.connection=r,this.serializer=s,this.terminated=!1}verifyInitialized(){if(this.terminated)throw new b(g.FAILED_PRECONDITION,"The client has already been terminated.")}invokeRPC(e,n,r,s){return this.verifyInitialized(),Promise.all([this.authCredentials.getToken(),this.appCheckCredentials.getToken()]).then(([i,a])=>this.connection.invokeRPC(e,Mn(n,r),s,i,a)).catch(i=>{throw i.name==="FirebaseError"?(i.code===g.UNAUTHENTICATED&&(this.authCredentials.invalidateToken(),this.appCheckCredentials.invalidateToken()),i):new b(g.UNKNOWN,i.toString())})}invokeStreamingRPC(e,n,r,s,i){return this.verifyInitialized(),Promise.all([this.authCredentials.getToken(),this.appCheckCredentials.getToken()]).then(([a,p])=>this.connection.invokeStreamingRPC(e,Mn(n,r),s,a,p,i)).catch(a=>{throw a.name==="FirebaseError"?(a.code===g.UNAUTHENTICATED&&(this.authCredentials.invalidateToken(),this.appCheckCredentials.invalidateToken()),a):new b(g.UNKNOWN,a.toString())})}terminate(){this.terminated=!0,this.connection.terminate()}};function oa(t,e,n,r){return new Bn(t,e,n,r)}async function Qn(t,e){let n=us(t),r={writes:e.map(s=>na(n.serializer,s))};await n.invokeRPC("Commit",n.serializer.databaseId,R.emptyPath(),r)}async function Xn(t,e){let n=us(t),r={documents:e.map(p=>Ct(n.serializer,p))},s=await n.invokeStreamingRPC("BatchGetDocuments",n.serializer.databaseId,R.emptyPath(),r,e.length),i=new Map;s.forEach(p=>{let m=ta(n.serializer,p);i.set(m.key.toString(),m)});let a=[];return e.forEach(p=>{let m=i.get(p.toString());B(!!m,55234,{key:p}),a.push(m)}),a}var Ds="ComponentProvider",je=new Map;function jt(t){if(t._terminated)throw new b(g.FAILED_PRECONDITION,"The client has already been terminated.");if(!je.has(t)){le(Ds,"Initializing Datastore");let e=ca(t._databaseId,t.app.options.appId||"",t._persistenceKey,t.app.options.apiKey,t._freezeSettings()),n=wo(e),r=Yn(t._databaseId),s=oa(t._authCredentials,t._appCheckCredentials,n,r);je.set(t,s)}return je.get(t)}function aa(t){let e=je.get(t);e&&(le(Ds,"Removing Datastore"),je.delete(t),e.terminate())}function ca(t,e,n,r,s){return new yn(t,e,n,s.host,s.ssl,s.experimentalForceLongPolling,s.experimentalAutoDetectLongPolling,ds(s.experimentalLongPollingOptions),s.useFetchStreams,s.isUsingEmulator,r,s._customHeaders,s.grpcFlowControlWindow)}var ua=-1,la=40*1024*1024;var ts=1*1024*1024;var Os="firestore.googleapis.com",ns=!0,rs=5,ss=30,fa=!0,Lt=class{constructor(e){if(e.host===void 0){if(e.ssl!==void 0)throw new b(g.INVALID_ARGUMENT,"Can't provide ssl option if host option is not set");this.host=Os,this.ssl=ns}else this.host=e.host,this.ssl=e.ssl??ns;if(this.isUsingEmulator=e.emulatorOptions!==void 0,this.credentials=e.credentials,this.ignoreUndefinedProperties=!!e.ignoreUndefinedProperties,this.localCache=e.localCache,e._customHeaders&&(this._customHeaders={...e._customHeaders}),e.cacheSizeBytes===void 0)this.cacheSizeBytes=la;else{if(e.cacheSizeBytes!==ua&&e.cacheSizeBytes<ts)throw new b(g.INVALID_ARGUMENT,`cacheSizeBytes must be at least ${ts}`);this.cacheSizeBytes=e.cacheSizeBytes}if(po("experimentalForceLongPolling",e.experimentalForceLongPolling,"experimentalAutoDetectLongPolling",e.experimentalAutoDetectLongPolling),this.experimentalForceLongPolling=!!e.experimentalForceLongPolling,this.experimentalForceLongPolling?this.experimentalAutoDetectLongPolling=!1:e.experimentalAutoDetectLongPolling===void 0?this.experimentalAutoDetectLongPolling=fa:this.experimentalAutoDetectLongPolling=!!e.experimentalAutoDetectLongPolling,this.experimentalLongPollingOptions=ds(e.experimentalLongPollingOptions??{}),da(this.experimentalLongPollingOptions),this.useFetchStreams=!!e.useFetchStreams,e.grpcFlowControlWindow!==void 0){if(typeof e.grpcFlowControlWindow!="number"||e.grpcFlowControlWindow<=0||e.grpcFlowControlWindow>2147483647||!Number.isInteger(e.grpcFlowControlWindow))throw new b(g.INVALID_ARGUMENT,"grpcFlowControlWindow must be a positive integer and cannot exceed 2147483647");this.grpcFlowControlWindow=e.grpcFlowControlWindow}}isEqual(e){return this.host===e.host&&this.ssl===e.ssl&&this.credentials===e.credentials&&this.cacheSizeBytes===e.cacheSizeBytes&&this.experimentalForceLongPolling===e.experimentalForceLongPolling&&this.experimentalAutoDetectLongPolling===e.experimentalAutoDetectLongPolling&&go(this.experimentalLongPollingOptions,e.experimentalLongPollingOptions)&&this.ignoreUndefinedProperties===e.ignoreUndefinedProperties&&this.useFetchStreams===e.useFetchStreams&&this.grpcFlowControlWindow===e.grpcFlowControlWindow&&ha(this._customHeaders,e._customHeaders)}};function ha(t,e){if(t===e)return!0;if(!t||!e)return!1;let n=Object.keys(t),r=Object.keys(e);if(n.length!==r.length)return!1;for(let s of n)if(t[s]!==e[s])return!1;return!0}function da(t){if(t.timeoutSeconds!==void 0){if(isNaN(t.timeoutSeconds))throw new b(g.INVALID_ARGUMENT,`invalid long polling timeout: ${t.timeoutSeconds} (must not be NaN)`);if(t.timeoutSeconds<rs)throw new b(g.INVALID_ARGUMENT,`invalid long polling timeout: ${t.timeoutSeconds} (minimum allowed value is ${rs})`);if(t.timeoutSeconds>ss)throw new b(g.INVALID_ARGUMENT,`invalid long polling timeout: ${t.timeoutSeconds} (maximum allowed value is ${ss})`)}}var se=class{constructor(e,n,r,s){this._authCredentials=e,this._appCheckCredentials=n,this._databaseId=r,this._app=s,this.type="firestore-lite",this._persistenceKey="(lite)",this._settings=new Lt({}),this._settingsFrozen=!1,this._emulatorOptions={},this._terminateTask="notTerminated"}get app(){if(!this._app)throw new b(g.FAILED_PRECONDITION,"Firestore was not initialized using the Firebase SDK. 'app' is not available");return this._app}get _initialized(){return this._settingsFrozen}get _terminated(){return this._terminateTask!=="notTerminated"}_setSettings(e){if(this._settingsFrozen)throw new b(g.FAILED_PRECONDITION,"Firestore has already been started and its settings can no longer be changed. You can only modify settings before calling any other methods on a Firestore object.");this._settings=new Lt(e),this._emulatorOptions=e.emulatorOptions||{},e.credentials!==void 0&&(this._authCredentials=ao(e.credentials))}_getSettings(){return this._settings}_getEmulatorOptions(){return this._emulatorOptions}_freezeSettings(){return this._settingsFrozen=!0,this._settings}_delete(){return this._terminateTask==="notTerminated"&&(this._terminateTask=this._terminate()),this._terminateTask}async _restart(){this._terminateTask==="notTerminated"?await this._terminate():this._terminateTask="notTerminated"}toJSON(){return{app:this._app,databaseId:this._databaseId,settings:this._settings}}_terminate(){return aa(this),Promise.resolve()}};function Vs(t,e){let n=typeof t=="object"?t:Br(),r=typeof t=="string"?t:e||"(default)",s=Lr(n,"firestore/lite").getImmediate({identifier:r});if(!s._initialized){let i=_r("firestore");i&&Jn(s,...i)}return s}function Jn(t,e,n,r={}){t=et(t,se);let s=qt(e),i=t._getSettings(),a={...i,emulatorOptions:t._getEmulatorOptions()},p=`${e}:${n}`;s&&Tr(`https://${p}`),i.host!==Os&&i.host!==p&&as("Host has been set in both settings() and connectFirestoreEmulator(), emulator host will be used.");let m={...i,host:p,ssl:s,emulatorOptions:r};if(!oe(m,a)&&(t._setSettings(m),r.mockUserToken)){let _,w;if(typeof r.mockUserToken=="string")_=r.mockUserToken,w=P.MOCK_USER;else{_=br(r.mockUserToken,t._app?.options.projectId);let E=r.mockUserToken.sub||r.mockUserToken.user_id;if(!E)throw new b(g.INVALID_ARGUMENT,"mockUserToken must contain 'sub' or 'user_id' field!");w=new P(E)}t._authCredentials=new pn(new yt(_,w))}}var kt=class t{constructor(e,n,r){this.converter=n,this._query=r,this.type="query",this.firestore=e}withConverter(e){return new t(this.firestore,e,this._query)}},C=class t{constructor(e,n,r){this.converter=n,this._key=r,this.type="document",this.firestore=e}get _path(){return this._key.path}get id(){return this._key.path.lastSegment()}get path(){return this._key.path.canonicalString()}get parent(){return new xe(this.firestore,this.converter,this._key.path.popLast())}withConverter(e){return new t(this.firestore,e,this._key)}toJSON(){return{type:t._jsonSchemaVersion,referencePath:this._key.toString()}}static fromJSON(e,n,r){if(rt(n,t._jsonSchema))return new t(e,r||null,new j(R.fromString(n.referencePath)))}};C._jsonSchemaVersion="firestore/documentReference/1.0";C._jsonSchema={type:F("string",C._jsonSchemaVersion),referencePath:F("string")};var xe=class t extends kt{constructor(e,n,r){super(e,n,Wo(r)),this._path=r,this.type="collection"}get id(){return this._query.path.lastSegment()}get path(){return this._query.path.canonicalString()}get parent(){let e=this._path.popLast();return e.isEmpty()?null:new C(this.firestore,null,new j(e))}withConverter(e){return new t(this.firestore,e,this._path)}};function Rs(t,e,...n){if(t=$(t),arguments.length===1&&(e=bn.newId()),ho("doc","path",e),t instanceof se){let r=R.fromString(e,...n);return Hr(r),new C(t,null,new j(r))}else{if(!(t instanceof C)&&!(t instanceof xe))throw new b(g.INVALID_ARGUMENT,"Expected first argument to doc() to be a CollectionReference, a DocumentReference or FirebaseFirestore");let r=t._path.child(R.fromString(e,...n));return Hr(r),new C(t.firestore,t instanceof xe?t.converter:null,new j(r))}}var W=class t{constructor(e,n=0){if(this.subtype=n,!Number.isInteger(n)||n<0||n>255)throw new b(g.INVALID_ARGUMENT,"The subtype for Bytes must be a value in the inclusive [0, 255] range.");this._byteString=e}static fromBase64String(e,n=0){try{return new t(z.fromBase64String(e),n)}catch(r){throw new b(g.INVALID_ARGUMENT,"Failed to construct data from Base64 string: "+r)}}static fromUint8Array(e,n=0){return new t(z.fromUint8Array(e),n)}toBase64(){return this._byteString.toBase64()}toUint8Array(){return this._byteString.toUint8Array()}get data(){return this.toUint8Array()}toString(){return"Bytes(base64: "+this.toBase64()+", subtype: "+this.subtype+")"}isEqual(e){return this.subtype===e.subtype&&this._byteString.isEqual(e._byteString)}toJSON(){let e={type:t._jsonSchemaVersion,bytes:this.toBase64()};return this.subtype!==0&&(e.subtype=this.subtype),e}static fromJSON(e){if(rt(e,t._jsonSchema)){let n=e.subtype??0;return t.fromBase64String(e.bytes,n)}}};W._jsonSchemaVersion="firestore/bytes/1.0";W._jsonSchema={type:F("string",W._jsonSchemaVersion),bytes:F("string"),subtype:{...F("number"),optional:!0}};var fe=class{constructor(...e){for(let n=0;n<e.length;++n)if(e[n].length===0)throw new b(g.INVALID_ARGUMENT,"Invalid field name at argument $(i + 1). Field names must not be empty.");this._internalPath=new ze(e)}isEqual(e){return this._internalPath.isEqual(e._internalPath)}};var ve=class{constructor(e){this.value=e}isEqual(e){return this.value===e.value}};var De=class{constructor(e,n){if(this.seconds=e,this.increment=n,!Number.isInteger(e)||e<0||e>4294967295)throw new Error("BsonTimestamp 'seconds' must be in the range of a 32-bit unsigned integer (0-4294967295).");if(!Number.isInteger(n)||n<0||n>4294967295)throw new Error("BsonTimestamp 'increment' must be in the range of a 32-bit unsigned integer (0-4294967295).")}isEqual(e){return this.seconds===e.seconds&&this.increment===e.increment}};var Oe=class{constructor(e){this.stringValue=e,this.value=G.fromString(e)}isEqual(e){return this.value.isZero()&&e.value.isZero()?!0:this.value.compareTo(e.value)===0}toJSON(){return{__decimal128__:{stringValue:this.stringValue}}}};var Ve=class{constructor(e){this._methodName=e}};var te=class t{constructor(e,n){if(!isFinite(e)||e<-90||e>90)throw new b(g.INVALID_ARGUMENT,"Latitude must be a number between -90 and 90, but was: "+e);if(!isFinite(n)||n<-180||n>180)throw new b(g.INVALID_ARGUMENT,"Longitude must be a number between -180 and 180, but was: "+n);this._lat=e,this._long=n}get latitude(){return this._lat}get longitude(){return this._long}isEqual(e){return this._lat===e._lat&&this._long===e._long}_compareTo(e){return Y(this._lat,e._lat)||Y(this._long,e._long)}toJSON(){return{latitude:this._lat,longitude:this._long,type:t._jsonSchemaVersion}}static fromJSON(e){if(rt(e,t._jsonSchema))return new t(e.latitude,e.longitude)}};te._jsonSchemaVersion="firestore/geoPoint/1.0";te._jsonSchema={type:F("string",te._jsonSchemaVersion),latitude:F("number"),longitude:F("number")};var Re=class{constructor(e){this.value=e}isEqual(e){return this.value===e.value}};var he=class t{constructor(){this.type="MaxKey"}static instance(){return t.MAX_KEY_VALUE_INSTANCE||(t.MAX_KEY_VALUE_INSTANCE=new t),t.MAX_KEY_VALUE_INSTANCE}};he.MAX_KEY_VALUE_INSTANCE=null;var de=class t{constructor(){this.type="MinKey"}static instance(){return t.MIN_KEY_VALUE_INSTANCE||(t.MIN_KEY_VALUE_INSTANCE=new t),t.MIN_KEY_VALUE_INSTANCE}};de.MIN_KEY_VALUE_INSTANCE=null;var Pe=class{constructor(e,n){this.pattern=e,this.options=n}isEqual(e){return this.pattern===e.pattern&&this.options===e.options}};function pa(t,e){if(t.length!==e.length)return!1;for(let n=0;n<t.length;++n)if(t[n]!==e[n])return!1;return!0}var Q=class t{constructor(e){this._values=(e||[]).map(n=>n)}toArray(){return this._values.map(e=>e)}isEqual(e){return pa(this._values,e._values)}toJSON(){return{type:t._jsonSchemaVersion,vectorValues:this._values}}static fromJSON(e){if(rt(e,t._jsonSchema)){if(Array.isArray(e.vectorValues)&&e.vectorValues.every(n=>typeof n=="number"))return new t(e.vectorValues);throw new b(g.INVALID_ARGUMENT,"Expected 'vectorValues' field to be a number array")}}};Q._jsonSchemaVersion="firestore/vectorValue/1.0";Q._jsonSchema={type:F("string",Q._jsonSchemaVersion),vectorValues:F("object")};var ma=/^__.*__$/,Un=class{constructor(e,n,r){this.data=e,this.fieldMask=n,this.fieldTransforms=r}toMutation(e,n){return this.fieldMask!==null?new Ye(e,this.data,this.fieldMask,n,this.fieldTransforms):new Pt(e,this.data,n,this.fieldTransforms)}},Mt=class{constructor(e,n,r){this.data=e,this.fieldMask=n,this.fieldTransforms=r}toMutation(e,n){return new Ye(e,this.data,this.fieldMask,n,this.fieldTransforms)}};function Ps(t){switch(t){case 0:case 2:case 1:return!0;case 3:case 4:return!1;default:throw S(40011,{dataSource:t})}}var $n=class t{constructor(e,n,r,s,i,a){this.settings=e,this.databaseId=n,this.serializer=r,this.ignoreUndefinedProperties=s,i===void 0&&this.validatePath(),this.fieldTransforms=i||[],this.fieldMask=a||[]}get path(){return this.settings.path}get dataSource(){return this.settings.dataSource}contextWith(e){return new t({...this.settings,...e},this.databaseId,this.serializer,this.ignoreUndefinedProperties,this.fieldTransforms,this.fieldMask)}childContextForField(e){let n=this.path?.child(e),r=this.contextWith({path:n,arrayElement:!1});return r.validatePathSegment(e),r}childContextForFieldPath(e){let n=this.path?.child(e),r=this.contextWith({path:n,arrayElement:!1});return r.validatePath(),r}childContextForArray(e){return this.contextWith({path:void 0,arrayElement:!0})}createError(e){return Bt(e,this.settings.methodName,this.settings.hasConverter||!1,this.path,this.settings.targetDoc)}contains(e){return this.fieldMask.find(n=>e.isPrefixOf(n))!==void 0||this.fieldTransforms.find(n=>e.isPrefixOf(n.field))!==void 0}validatePath(){if(this.path)for(let e=0;e<this.path.length;e++)this.validatePathSegment(this.path.get(e))}validatePathSegment(e){if(e.length===0)throw this.createError("Document fields must not be empty");if(Ps(this.dataSource)&&ma.test(e))throw this.createError('Document fields cannot begin and end with "__"')}},jn=class{constructor(e,n,r){this.databaseId=e,this.ignoreUndefinedProperties=n,this.serializer=r||Yn(e)}createContext(e,n,r,s=!1){return new $n({dataSource:e,methodName:n,targetDoc:r,path:ze.emptyPath(),arrayElement:!1,hasConverter:s},this.databaseId,this.serializer,this.ignoreUndefinedProperties)}};function Zn(t){let e=t._freezeSettings(),n=Yn(t._databaseId);return new jn(t._databaseId,!!e.ignoreUndefinedProperties,n)}function er(t,e,n,r,s,i={}){let a=t.createContext(i.merge||i.mergeFields?2:0,e,n,s);rr("Data must be an object, but it was:",a,r);let p=Cs(r,a),m,_;if(i.merge)m=new Ae(a.fieldMask),_=a.fieldTransforms;else if(i.mergeFields){let w=[];for(let E of i.mergeFields){let T=Xe(e,E,n);if(!a.contains(T))throw new b(g.INVALID_ARGUMENT,`Field '${T}' is specified in your field mask but missing from your input data.`);Fs(w,T)||w.push(T)}m=new Ae(w),_=a.fieldTransforms.filter(E=>m.covers(E.field))}else m=null,_=a.fieldTransforms;return new Un(new U(p),m,_)}var Ft=class t extends Ve{_toFieldTransform(e){if(e.dataSource===2)e.fieldMask.push(e.path);else throw e.dataSource===1?e.createError(`${this._methodName}() can only appear at the top level of your update data`):e.createError(`${this._methodName}() cannot be used with set() unless you pass {merge:true}`);return null}isEqual(e){return e instanceof t}};function tr(t,e,n,r){let s=t.createContext(1,e,n);rr("Data must be an object, but it was:",s,r);let i=[],a=U.empty();tt(r,(m,_)=>{let w=Ms(e,m,n);_=$(_);let E=s.childContextForFieldPath(w);if(_ instanceof Ft)i.push(w);else{let T=zt(_,E);T!=null&&(i.push(w),a.set(w,T))}});let p=new Ae(i);return new Mt(a,p,s.fieldTransforms)}function nr(t,e,n,r,s,i){let a=t.createContext(1,e,n),p=[Xe(e,r,n)],m=[s];if(i.length%2!==0)throw new b(g.INVALID_ARGUMENT,`Function ${e}() needs to be called with an even number of arguments that alternate between field names and values.`);for(let T=0;T<i.length;T+=2)p.push(Xe(e,i[T])),m.push(i[T+1]);let _=[],w=U.empty();for(let T=p.length-1;T>=0;--T)if(!Fs(_,p[T])){let L=p[T],V=m[T];V=$(V);let k=a.childContextForFieldPath(L);if(V instanceof Ft)_.push(L);else{let x=zt(V,k);x!=null&&(_.push(L),w.set(L,x))}}let E=new Ae(_);return new Mt(w,E,a.fieldTransforms)}function zt(t,e,n){if(t=$(t),ks(t))return rr("Unsupported field value:",e,t),Cs(t,e);if(t instanceof Ve)return ya(t,e),null;if(t===void 0&&e.ignoreUndefinedProperties)return null;if(e.path&&e.fieldMask.push(e.path),t instanceof Array){if(e.settings.arrayElement&&e.dataSource!==4)throw e.createError("Nested arrays are not supported");return ga(t,e)}else return _a(t,e)}function Cs(t,e){let n={};return No(t)?e.path&&e.path.length>0&&e.fieldMask.push(e.path):tt(t,(r,s)=>{let i=zt(s,e.childContextForField(r));i!=null&&(n[r]=i)}),{mapValue:{fields:n}}}function ga(t,e){let n=[],r=0;for(let s of t){let i=zt(s,e.childContextForArray(r));i==null&&(i={nullValue:"NULL_VALUE"}),n.push(i),r++}return{arrayValue:{values:n}}}function ya(t,e){if(!Ps(e.dataSource))throw e.createError(`${t._methodName}() can only be used with update() and set()`);if(!e.path)throw e.createError(`${t._methodName}() is not currently supported inside arrays`);let n=t._toFieldTransform(e);n&&e.fieldTransforms.push(n)}function _a(t,e,n){if(t=$(t),t===null)return{nullValue:"NULL_VALUE"};if(typeof t=="number")return qo(e.serializer,t);if(typeof t=="boolean")return{booleanValue:t};if(typeof t=="string")return{stringValue:t};if(t instanceof Date){let r=O.fromDate(t);return{timestampValue:gt(e.serializer,r)}}else if(t instanceof O){let r=new O(t.seconds,Math.floor(t.nanoseconds/1e3)*1e3);return{timestampValue:gt(e.serializer,r)}}else if(Ls(t)){let r=O.fromInstant(t),s=new O(r.seconds,Math.floor(r.nanoseconds/1e3)*1e3);return{timestampValue:gt(e.serializer,s)}}else{if(t instanceof te)return{geoPointValue:{latitude:t.latitude,longitude:t.longitude}};if(t instanceof W)return t.subtype===0?{bytesValue:Is(e.serializer,t._byteString)}:xa(e.serializer,t);if(t instanceof C){let r=e.databaseId,s=t.firestore._databaseId;if(!s.isEqual(r))throw e.createError(`Document reference is for database ${s.projectId}/${s.database} but should be for database ${r.projectId}/${r.database}`);return{referenceValue:Ss(t.firestore._databaseId||e.databaseId,t._key.path)}}else{if(t instanceof Q)return ba(t,e);if(t instanceof Pe)return Ea(t);if(t instanceof ve)return Aa(t);if(t instanceof Re)return Ia(t);if(t instanceof Oe)return Sa(t);if(t instanceof De)return Na(t);if(t instanceof de)return wa();if(t instanceof he)return Ta();if(vs(t))return t._toProto(e.serializer);throw e.createError(`Unsupported field value: ${Wn(t)}`)}}}function Ls(t){if(typeof t!="object"||t===null)return!1;if(typeof Temporal<"u"&&typeof Temporal.Instant=="function"){let n=Temporal.Instant;if(t instanceof n)return!0}let e=t;return e[Symbol.toStringTag]==="Temporal.Instant"&&typeof e.epochNanoseconds=="bigint"}function ba(t,e){let n=t instanceof Q?t.toArray():t;return{mapValue:{fields:{[ys]:{stringValue:_s},[bs]:{arrayValue:{values:n.map(s=>{if(typeof s!="number")throw e.createError("VectorValues must only contain numeric values.");return As(e.serializer,s)})}}}}}}function Ea(t){return{mapValue:{fields:{[re]:{mapValue:{fields:{[St]:{stringValue:t.pattern},[Nt]:{stringValue:t.options}}}}}}}}function wa(){return{mapValue:{fields:{[Es]:{nullValue:"NULL_VALUE"}}}}}function Ta(){return{mapValue:{fields:{[qn]:{nullValue:"NULL_VALUE"}}}}}function Aa(t){return{mapValue:{fields:{[We]:{stringValue:t.value}}}}}function Ia(t){return{mapValue:{fields:{[st]:Rt(t.value)}}}}function Sa(t){return{mapValue:{fields:{[we]:{stringValue:t.stringValue}}}}}function Na(t){return{mapValue:{fields:{[ce]:{mapValue:{fields:{[xt]:Rt(t.seconds),[vt]:Rt(t.increment)}}}}}}}function xa(t,e){let n=e.toUint8Array(),r=new Uint8Array(n.length+1);return r[0]=e.subtype,r.set(n,1),{mapValue:{fields:{[$t]:{bytesValue:Is(t,z.fromUint8Array(r))}}}}}function ks(t){return typeof t=="object"&&t!==null&&!(t instanceof Array)&&!(t instanceof Date)&&!(t instanceof O)&&!(t instanceof te)&&!(t instanceof W)&&!(t instanceof C)&&!(t instanceof Ve)&&!(t instanceof Q)&&!(t instanceof de)&&!(t instanceof he)&&!(t instanceof Re)&&!(t instanceof Oe)&&!(t instanceof Pe)&&!(t instanceof ve)&&!(t instanceof De)&&!Ls(t)&&!vs(t)}function rr(t,e,n){if(!ks(n)||!hs(n)){let r=Wn(n);throw r==="an object"?e.createError(t+" a custom object"):e.createError(t+" "+r)}}function Xe(t,e,n){if(e=$(e),e instanceof fe)return e._internalPath;if(typeof e=="string")return Ms(t,e);throw Bt("Field path arguments must be of type string or ",t,!1,void 0,n)}var va=new RegExp("[~\\*/\\[\\]]");function Ms(t,e,n){if(e.search(va)>=0)throw Bt(`Invalid field path (${e}). Paths must not contain '~', '*', '/', '[', or ']'`,t,!1,void 0,n);try{return new fe(...e.split("."))._internalPath}catch{throw Bt(`Invalid field path (${e}). Paths must not be empty, begin with '.', end with '.', or contain '..'`,t,!1,void 0,n)}}function Bt(t,e,n,r,s){let i=r&&!r.isEmpty(),a=s!==void 0,p=`Function ${e}() called with invalid data`;n&&(p+=" (via `toFirestore()`)"),p+=". ";let m="";return(i||a)&&(m+=" (found",i&&(m+=` in field ${r}`),a&&(m+=` in document ${s}`),m+=")"),new b(g.INVALID_ARGUMENT,p+t+m)}function Fs(t,e){return t.some(n=>n.isEqual(e))}var pe=class{constructor(e,n,r,s,i){this._firestore=e,this._userDataWriter=n,this._key=r,this._document=s,this._converter=i}get id(){return this._key.path.lastSegment()}get ref(){return new C(this._firestore,this._converter,this._key)}exists(){return this._document!==null}data(){if(this._document)if(this._converter){let e=new Ut(this._firestore,this._userDataWriter,this._key,this._document,null);return this._converter.fromFirestore(e)}else return this._userDataWriter.convertValue(this._document.data.value);else return}_fieldsProto(){return this._document?.data.clone().value.mapValue.fields??void 0}get(e){if(this._document){let n=this._document.data.field(Xe("DocumentSnapshot.get",e));if(n!==null)return this._userDataWriter.convertValue(n)}}},Ut=class extends pe{data(){return super.data()}};var zn=class{convertValue(e,n="none"){switch(In(e)){case 0:return null;case 2:return e.booleanValue;case 3:if("mapValue"in e){if(Dt(e))return this.convertToInt32Value(e.mapValue);if(Te(e))return this.convertToDecimal128Value(e.mapValue)}return M(e.integerValue||e.doubleValue);case 4:return this.convertTimestamp(e.timestampValue);case 6:return this.convertServerTimestamp(e,n);case 7:return e.stringValue;case 8:return"bytesValue"in e?this.convertBytes(It(e.bytesValue)):this.convertToBytesWithSubtype(e.mapValue);case 9:return this.convertReference(e.referenceValue);case 11:return this.convertGeoPoint(e.geoPointValue);case 13:return this.convertArray(e.arrayValue,n);case 15:return this.convertObject(e.mapValue,n);case 14:return this.convertVectorValue(e.mapValue);case 12:return this.convertToRegexValue(e.mapValue);case 10:return this.convertToBsonObjectId(e.mapValue);case 5:return this.convertToBsonTimestamp(e.mapValue);case 16:return he.instance();case 1:return de.instance();default:throw S(62114,{value:e})}}convertObject(e,n){return this.convertObjectMap(e.fields,n)}convertObjectMap(e,n="none"){let r={};return tt(e,(s,i)=>{r[s]=this.convertValue(i,n)}),r}convertVectorValue(e){let n=e.fields?.[bs].arrayValue?.values?.map(r=>M(r.doubleValue));return new Q(n)}convertToBsonObjectId(e){let n=e.fields?.[We]?.stringValue??"";return new ve(n)}convertToBytesWithSubtype(e){let r=e.fields?.[$t]?.bytesValue;if(!r)throw new Error("Received incorrect bytesValue for Bytes with subtype");let s=It(r).toUint8Array();if(s.length===0)throw new Error("Received empty bytesValue for Bytes with subtype");let i=s[0],a=s.slice(1);return new W(z.fromUint8Array(a),i)}convertToBsonTimestamp(e){let n=e.fields?.[ce],r=Number(n?.mapValue?.fields?.[xt]?.integerValue),s=Number(n?.mapValue?.fields?.[vt]?.integerValue);return new De(r,s)}convertToRegexValue(e){let n=e.fields?.[re]?.mapValue?.fields?.[St]?.stringValue??"",r=e.fields?.[re]?.mapValue?.fields?.[Nt]?.stringValue??"";return new Pe(n,r)}convertToInt32Value(e){let n=Number(e.fields?.[st]?.integerValue);return new Re(n)}convertToDecimal128Value(e){let n=e.fields?.[we]?.stringValue??"";return new Oe(n)}convertGeoPoint(e){return new te(M(e.latitude),M(e.longitude))}convertArray(e,n){return(e.values||[]).map(r=>this.convertValue(r,n))}convertServerTimestamp(e,n){switch(n){case"previous":let r=gs(e);return r==null?null:this.convertValue(r,n);case"estimate":return this.convertTimestamp(An(e));default:return null}}convertTimestamp(e){let n=He(e);return new O(n.seconds,n.nanos)}convertDocumentKey(e,n){let r=R.fromString(e);B(xs(r),9688,{name:e});let s=new wt(r.get(1),r.get(3)),i=new j(r.popFirst(5));return s.isEqual(n)||Ze(`A document reference to ${i} refers to a different database (${s.projectId}/${s.database}), which is not supported. It will be treated as a reference in the current database (${n.projectId}/${n.database}) instead.`),i}};function sr(t,e,n){let r;return t?n&&(n.merge||n.mergeFields)?r=t.toFirestore(e,n):r=t.toFirestore(e):r=e,r}var Je=class extends zn{constructor(e){super(),this.firestore=e}convertBytes(e){return new W(e)}convertReference(e){let n=this.convertDocumentKey(e,this.firestore._databaseId);return new C(this.firestore,null,n)}};function Bs(t){t=et(t,C);let e=jt(t.firestore),n=new Je(t.firestore);return Xn(e,[t._key]).then(r=>{B(r.length===1,15618);let s=r[0];return new pe(t.firestore,n,t._key,s.isFoundDocument()?s:null,t.converter)})}var Us="4.20.0";var it=class{constructor(){this.promise=new Promise((e,n)=>{this.resolve=e,this.reject=n})}};var Da="ExponentialBackoff",Oa=1e3,Va=1.5,Ra=60*1e3,Gt=class{constructor(e,n,r=Oa,s=Va,i=Ra){this.queue=e,this.timerId=n,this.initialDelayMs=r,this.backoffFactor=s,this.maxDelayMs=i,this.currentBaseMs=0,this.timerPromise=null,this.lastAttemptTime=Date.now(),this.reset()}reset(){this.currentBaseMs=0}resetToMax(){this.currentBaseMs=this.maxDelayMs}backoffAndRun(e){this.cancel();let n=Math.floor(this.currentBaseMs+this.jitterDelayMs()),r=Math.max(0,Date.now()-this.lastAttemptTime),s=Math.max(0,n-r);s>0&&le(Da,`Backing off for ${s} ms (base delay: ${this.currentBaseMs} ms, delay with jitter: ${n} ms, last attempt: ${r} ms ago)`),this.timerPromise=this.queue.enqueueAfterDelay(this.timerId,s,()=>(this.lastAttemptTime=Date.now(),e())),this.currentBaseMs*=this.backoffFactor,this.currentBaseMs<this.initialDelayMs&&(this.currentBaseMs=this.initialDelayMs),this.currentBaseMs>this.maxDelayMs&&(this.currentBaseMs=this.maxDelayMs)}skipBackoff(){this.timerPromise!==null&&(this.timerPromise.skipDelay(),this.timerPromise=null)}cancel(){this.timerPromise!==null&&(this.timerPromise.cancel(),this.timerPromise=null)}jitterDelayMs(){return(Math.random()-.5)*this.currentBaseMs}};function Pa(t){return t.name==="IndexedDbTransactionError"}function Ca(){is(`${Mr}_lite`),Be(new J("firestore/lite",(t,{instanceIdentifier:e,options:n})=>{let r=t.getProvider("app").getImmediate(),s=new se(new _t(t.getProvider("auth-internal")),new Et(r,t.getProvider("app-check-internal")),ls(r,e),r);return n&&s._setSettings(n),s},"PUBLIC").setMultipleInstances(!0)),ne("firestore-lite",Us,"node"),ne("firestore-lite",Us,"esm2020")}var ir=class{constructor(e,n){this._firestore=e,this._commitHandler=n,this._mutations=[],this._committed=!1,this._dataReader=Zn(e)}set(e,n,r){this._verifyNotCommitted();let s=me(e,this._firestore),i=sr(s.converter,n,r),a=er(this._dataReader,"WriteBatch.set",s._key,i,s.converter!==null,r);return this._mutations.push(a.toMutation(s._key,H.none())),this}update(e,n,r,...s){this._verifyNotCommitted();let i=me(e,this._firestore);n=$(n);let a;return typeof n=="string"||n instanceof fe?a=nr(this._dataReader,"WriteBatch.update",i._key,n,r,s):a=tr(this._dataReader,"WriteBatch.update",i._key,n),this._mutations.push(a.toMutation(i._key,H.exists(!0))),this}delete(e){this._verifyNotCommitted();let n=me(e,this._firestore);return this._mutations=this._mutations.concat(new Ne(n._key,H.none())),this}commit(){return this._verifyNotCommitted(),this._committed=!0,this._mutations.length>0?this._commitHandler(this._mutations):Promise.resolve()}_verifyNotCommitted(){if(this._committed)throw new b(g.FAILED_PRECONDITION,"A write batch can no longer be used after commit() has been called.")}};function me(t,e){if(t=$(t),t.firestore!==e)throw new b(g.INVALID_ARGUMENT,"Provided document reference is from a different Firestore instance.");return t}function La(t){t=et(t,se);let e=jt(t);return new ir(t,n=>Qn(e,n))}var ka={maxAttempts:5};function Ma(t){if(t.maxAttempts<1)throw new b(g.INVALID_ARGUMENT,"Max attempts must be at least 1")}var Fa=class{constructor(e){this.datastore=e,this.readVersions=new Map,this.mutations=[],this.committed=!1,this.lastTransactionError=null,this.writtenDocs=new Set}async lookup(e){if(this.ensureCommitNotCalled(),this.mutations.length>0)throw this.lastTransactionError=new b(g.INVALID_ARGUMENT,"Firestore transactions require all reads to be executed before all writes."),this.lastTransactionError;let n=await Xn(this.datastore,e);return n.forEach(r=>this.recordVersion(r)),n}set(e,n){this.write(n.toMutation(e,this.precondition(e))),this.writtenDocs.add(e.toString())}update(e,n){try{this.write(n.toMutation(e,this.preconditionForUpdate(e)))}catch(r){this.lastTransactionError=r}this.writtenDocs.add(e.toString())}delete(e){this.write(new Ne(e,this.precondition(e))),this.writtenDocs.add(e.toString())}async commit(){if(this.ensureCommitNotCalled(),this.lastTransactionError)throw this.lastTransactionError;let e=this.readVersions;this.mutations.forEach(n=>{e.delete(n.key.toString())}),e.forEach((n,r)=>{let s=j.fromPath(r);this.mutations.push(new Qe(s,this.precondition(s)))}),await Qn(this.datastore,this.mutations),this.committed=!0}recordVersion(e){let n;if(e.isFoundDocument())n=e.version;else if(e.isNoDocument())n=D.min();else throw S(50498,{documentName:e.constructor.name});let r=this.readVersions.get(e.key.toString());if(r){if(!n.isEqual(r))throw new b(g.ABORTED,"Document version changed between two reads.")}else this.readVersions.set(e.key.toString(),n)}precondition(e){let n=this.readVersions.get(e.toString());return!this.writtenDocs.has(e.toString())&&n?n.isEqual(D.min())?H.exists(!1):H.updateTime(n):H.none()}preconditionForUpdate(e){let n=this.readVersions.get(e.toString());if(!this.writtenDocs.has(e.toString())&&n){if(n.isEqual(D.min()))throw new b(g.INVALID_ARGUMENT,"Can't update a document that doesn't exist.");return H.updateTime(n)}else return H.exists(!0)}write(e){this.ensureCommitNotCalled(),this.mutations.push(e)}ensureCommitNotCalled(){}};var or=class{constructor(e,n,r,s,i){this.asyncQueue=e,this.datastore=n,this.options=r,this.updateFunction=s,this.deferred=i,this.attemptsRemaining=r.maxAttempts,this.backoff=new Gt(this.asyncQueue,"transaction_retry")}run(){this.attemptsRemaining-=1,this.runWithBackOff()}runWithBackOff(){this.backoff.backoffAndRun(async()=>{let e=new Fa(this.datastore),n=this.tryRunUpdateFunction(e);n&&n.then(r=>{this.asyncQueue.enqueueAndForget(()=>e.commit().then(()=>{this.deferred.resolve(r)}).catch(s=>{this.handleTransactionError(s)}))}).catch(r=>{this.handleTransactionError(r)})})}tryRunUpdateFunction(e){try{let n=this.updateFunction(e);return ms(n)||!n.catch||!n.then?(this.deferred.reject(Error("Transaction callback must return a Promise")),null):n}catch(n){return this.deferred.reject(n),null}}handleTransactionError(e){this.attemptsRemaining>0&&this.isRetryableTransactionError(e)?(this.attemptsRemaining-=1,this.asyncQueue.enqueueAndForget(()=>(this.runWithBackOff(),Promise.resolve()))):this.deferred.reject(e)}isRetryableTransactionError(e){if(e?.name==="FirebaseError"){let n=e.code;return n==="aborted"||n==="failed-precondition"||n==="already-exists"||!ps(n)}return!1}};var ar=class t{constructor(e,n,r,s,i){this.asyncQueue=e,this.timerId=n,this.targetTimeMs=r,this.op=s,this.removalCallback=i,this.deferred=new it,this.then=this.deferred.promise.then.bind(this.deferred.promise),this.deferred.promise.catch(a=>{})}get promise(){return this.deferred.promise}static createAndSchedule(e,n,r,s,i){let a=Date.now()+r,p=new t(e,n,a,s,i);return p.start(r),p}start(e){this.timerHandle=setTimeout(()=>this.handleDelayElapsed(),e)}skipDelay(){return this.handleDelayElapsed()}cancel(e){this.timerHandle!==null&&(this.clearTimeout(),this.deferred.reject(new b(g.CANCELLED,"Operation cancelled"+(e?": "+e:""))))}handleDelayElapsed(){this.asyncQueue.enqueueAndForget(()=>this.timerHandle!==null?(this.clearTimeout(),this.op().then(e=>this.deferred.resolve(e))):Promise.resolve())}clearTimeout(){this.timerHandle!==null&&(this.removalCallback(this),clearTimeout(this.timerHandle),this.timerHandle=null)}};var Ba="AsyncQueue",cr=class{constructor(e=Promise.resolve()){this.retryableOps=[],this._isShuttingDown=!1,this.delayedOperations=[],this.failure=null,this.operationInProgress=!1,this.skipNonRestrictedTasks=!1,this.timerIdsToSkip=[],this.backoff=new Gt(this,"async_queue_retry"),this.visibilityHandler=()=>{this.backoff.skipBackoff()},this.tail=e}get isShuttingDown(){return this._isShuttingDown}enqueueAndForget(e){this.enqueue(e)}enqueueAndForgetEvenWhileRestricted(e){this.verifyNotFailed(),this.enqueueInternal(e)}enterRestrictedMode(e){this._isShuttingDown||(this._isShuttingDown=!0,this.skipNonRestrictedTasks=e||!1)}enqueue(e){if(this.verifyNotFailed(),this._isShuttingDown)return new Promise(()=>{});let n=new it;return this.enqueueInternal(()=>this._isShuttingDown&&this.skipNonRestrictedTasks?Promise.resolve():(e().then(n.resolve,n.reject),n.promise)).then(()=>n.promise)}enqueueRetryable(e){this.enqueueAndForget(()=>(this.retryableOps.push(e),this.retryNextOp()))}async retryNextOp(){if(this.retryableOps.length!==0){try{await this.retryableOps[0](),this.retryableOps.shift(),this.backoff.reset()}catch(e){if(Pa(e))le(Ba,"Operation failed with retryable error: "+e);else throw e}this.retryableOps.length>0&&this.backoff.backoffAndRun(()=>this.retryNextOp())}}enqueueInternal(e){let n=this.tail.then(()=>(this.operationInProgress=!0,e().catch(r=>{this.failure=r,this.operationInProgress=!1;let s=$s(r);throw Ze("INTERNAL UNHANDLED ERROR: ",s),r}).then(r=>(this.operationInProgress=!1,r))));return this.tail=n,n}enqueueAfterDelay(e,n,r){this.verifyNotFailed(),this.timerIdsToSkip.indexOf(e)>-1&&(n=0);let s=ar.createAndSchedule(this,e,n,r,i=>this.removeDelayedOperation(i));return this.delayedOperations.push(s),s}verifyNotFailed(){this.failure&&S(47125,{messageOrStack:$s(this.failure)})}verifyOperationInProgress(){}async drain(){let e;do e=this.tail,await e;while(e!==this.tail)}containsDelayedOperation(e){for(let n of this.delayedOperations)if(n.timerId===e)return!0;return!1}runAllDelayedOperationsUntil(e){return this.drain().then(()=>{this.delayedOperations.sort((n,r)=>n.targetTimeMs-r.targetTimeMs);for(let n of this.delayedOperations)if(n.skipDelay(),e!=="all"&&n.timerId===e)break;return this.drain()})}skipDelaysForTimerId(e){this.timerIdsToSkip.push(e)}removeDelayedOperation(e){let n=this.delayedOperations.indexOf(e);this.delayedOperations.splice(n,1)}};function Ua(){return new cr}function $s(t){let e=t.message||"";return t.stack&&(t.stack.includes(t.message)?e=t.stack:e=t.message+`
`+t.stack),e}var ur=class{constructor(e,n){this._firestore=e,this._transaction=n,this._dataReader=Zn(e)}get(e){let n=me(e,this._firestore),r=new Je(this._firestore);return this._transaction.lookup([n._key]).then(s=>{if(!s||s.length!==1)return S(24041);let i=s[0];if(i.isFoundDocument())return new pe(this._firestore,r,i.key,i,n.converter);if(i.isNoDocument())return new pe(this._firestore,r,n._key,null,n.converter);throw S(18433,{doc:i})})}set(e,n,r){let s=me(e,this._firestore),i=sr(s.converter,n,r),a=er(this._dataReader,"Transaction.set",s._key,i,s.converter!==null,r);return this._transaction.set(s._key,a),this}update(e,n,r,...s){let i=me(e,this._firestore);n=$(n);let a;return typeof n=="string"||n instanceof fe?a=nr(this._dataReader,"Transaction.update",i._key,n,r,s):a=tr(this._dataReader,"Transaction.update",i._key,n),this._transaction.update(i._key,a),this}delete(e){let n=me(e,this._firestore);return this._transaction.delete(n._key),this}};function $a(t,e,n){t=et(t,se);let r=jt(t),s={...ka,...n};Ma(s);let i=new it;return new or(Ua(),r,s,a=>e(new ur(t,a)),i).run(),i.promise}Ca();export{W as Bytes,Jn as connectFirestoreEmulator,Rs as doc,Bs as getDoc,Vs as getFirestore,Fr as initializeApp,$a as runTransaction,os as setLogLevel,La as writeBatch};
/*! Bundled license information:

@firebase/util/dist/postinstall.mjs:
  (**
   * @license
   * Copyright 2025 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)

@firebase/util/dist/node-esm/index.node.esm.js:
@firebase/util/dist/node-esm/index.node.esm.js:
@firebase/util/dist/node-esm/index.node.esm.js:
@firebase/util/dist/node-esm/index.node.esm.js:
@firebase/util/dist/node-esm/index.node.esm.js:
@firebase/util/dist/node-esm/index.node.esm.js:
@firebase/util/dist/node-esm/index.node.esm.js:
@firebase/util/dist/node-esm/index.node.esm.js:
@firebase/util/dist/node-esm/index.node.esm.js:
@firebase/util/dist/node-esm/index.node.esm.js:
@firebase/logger/dist/esm/index.esm.js:
@firebase/firestore/dist/lite/common-CSR6T0h6.node.mjs:
@firebase/firestore/dist/lite/common-CSR6T0h6.node.mjs:
  (**
   * @license
   * Copyright 2017 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)

@firebase/util/dist/node-esm/index.node.esm.js:
@firebase/util/dist/node-esm/index.node.esm.js:
@firebase/firestore/dist/lite/common-CSR6T0h6.node.mjs:
@firebase/firestore/dist/lite/common-CSR6T0h6.node.mjs:
@firebase/firestore/dist/lite/common-CSR6T0h6.node.mjs:
@firebase/firestore/dist/lite/index.node.mjs:
@firebase/firestore/dist/lite/index.node.mjs:
  (**
   * @license
   * Copyright 2022 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)

@firebase/util/dist/node-esm/index.node.esm.js:
  (**
   * @license
   * Copyright 2017 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2021 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)

@firebase/util/dist/node-esm/index.node.esm.js:
@firebase/component/dist/esm/index.esm.js:
@firebase/app/dist/esm/index.esm.js:
@firebase/app/dist/esm/index.esm.js:
@firebase/app/dist/esm/index.esm.js:
  (**
   * @license
   * Copyright 2019 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)

@firebase/util/dist/node-esm/index.node.esm.js:
firebase/app/dist/index.mjs:
@firebase/firestore/dist/lite/common-CSR6T0h6.node.mjs:
@firebase/firestore/dist/lite/common-CSR6T0h6.node.mjs:
@firebase/firestore/dist/lite/common-CSR6T0h6.node.mjs:
@firebase/firestore/dist/lite/common-CSR6T0h6.node.mjs:
@firebase/firestore/dist/lite/common-CSR6T0h6.node.mjs:
  (**
   * @license
   * Copyright 2020 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)

@firebase/util/dist/node-esm/index.node.esm.js:
  (**
   * @license
   * Copyright 2021 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2025 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)

@firebase/app/dist/esm/index.esm.js:
  (**
   * @license
   * Copyright 2019 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2023 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)

@firebase/app/dist/esm/index.esm.js:
  (**
   * @license
   * Copyright 2021 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2019 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2026 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)

@firebase/webchannel-wrapper/dist/bloom-blob/esm/bloom_blob_es2018.js:
  (** @license
  Copyright The Closure Library Authors.
  SPDX-License-Identifier: Apache-2.0
  *)
  (** @license
  
   Copyright The Closure Library Authors.
   SPDX-License-Identifier: Apache-2.0
  *)

@firebase/firestore/dist/lite/common-CSR6T0h6.node.mjs:
  (**
   * @license
   * Copyright 2017 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2020 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)

@firebase/firestore/dist/lite/common-CSR6T0h6.node.mjs:
  (**
   * @license
   * Copyright 2023 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2020 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2017 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)

@firebase/firestore/dist/lite/common-CSR6T0h6.node.mjs:
  (**
   * Copyright 2021 M.Vokhmentsev
   *
   * @license
   * Copyright 2025 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2025 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2017 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)

@firebase/firestore/dist/lite/common-CSR6T0h6.node.mjs:
  (**
   * @license
   * Copyright 2020 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2025 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2017 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)

@firebase/firestore/dist/lite/common-CSR6T0h6.node.mjs:
  (**
   * @license
   * Copyright 2017 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2020 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2019 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)

@firebase/firestore/dist/lite/common-CSR6T0h6.node.mjs:
  (**
   * @license
   * Copyright 2020 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2018 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2017 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)

@firebase/firestore/dist/lite/common-CSR6T0h6.node.mjs:
  (**
   * @license
   * Copyright 2020 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2017 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)

@firebase/firestore/dist/lite/common-CSR6T0h6.node.mjs:
  (**
   * @license
   * Copyright 2020 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2018 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)

@firebase/firestore/dist/lite/common-CSR6T0h6.node.mjs:
  (**
   * @license
   * Copyright 2025 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2020 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2017 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2024 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)

@firebase/firestore/dist/lite/index.node.mjs:
  (**
   * @license
   * Copyright 2017 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2020 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2023 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)

@firebase/firestore/dist/lite/index.node.mjs:
  (**
   * @license
   * Copyright 2020 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2022 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2017 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2019 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
*/
