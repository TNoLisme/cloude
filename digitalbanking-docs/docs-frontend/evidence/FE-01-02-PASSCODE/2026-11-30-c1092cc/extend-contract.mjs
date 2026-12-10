// PC-01: preserve the existing YAML text; serialize only additive definitions.
import fs from "node:fs";
import { createRequire } from "node:module";
const require=createRequire(new URL("../../../../../digitalbanking-frontend/package.json",import.meta.url));
const yaml=require("js-yaml");
const file=new URL("../../../../openapi/digital-banking-v1.yaml",import.meta.url);
let text=fs.readFileSync(file,"utf8").replaceAll("\r\n","\n");
const ref=name=>({$ref:`#/components/schemas/${name}`});
const json=schema=>({"application/json":{schema}});
const object=(properties,required=Object.keys(properties))=>({type:"object",additionalProperties:false,required,properties});
const id={type:"string",format:"uuid"};
const date={type:"string",format:"date-time"};
const string={type:"string"};
const body=schema=>({required:true,content:json(schema)});
const errors=()=>Object.fromEntries([400,401,403,404,409,410,423,429,500,503].map(status=>[String(status),{$ref:`#/components/responses/${({400:"BadRequest",401:"Unauthorized",403:"Forbidden",404:"NotFound",409:"Conflict",410:"Gone",423:"Locked",429:"TooManyRequests",500:"InternalServerError",503:"ServiceUnavailable"})[status]}`} ]));
// Use canonical Problem directly: response component names differ across existing status families.
const responses=(status,schema)=>({[status]:{description:"Kết quả theo DEC-ID-PASSCODE-20261130; no-store",content:json(schema)},...Object.fromEntries(Object.keys(errors()).map(code=>[code,{description:`HTTP ${code}: catalog Problem hiện hành`,content:{"application/problem+json":{schema:ref("Problem")}}}]))});
const operation=(operationId,summary,status,schema,request,publicRoute=false)=>({tags:["Auth"],operationId,summary,
  description:"PC-01 / DEC-ID-PASSCODE-20261130. Runtime requires app.security.passcode.enabled. Device proof never replaces a session; no raw credential is returned in JSON.",
  security:publicRoute?[]:[{sessionCookie:[]},{bearerAuth:[]}],...(request?{requestBody:body(request)}:{}),responses:responses(status,schema)});
const paths={
  "/auth/passcode/device":{get:operation("getPasscodeDevice","Kiểm tra đăng ký passcode của trình duyệt hiện tại","200",ref("PasscodeDeviceContextResponse"),null,true)},
  "/auth/passcode/devices":{get:operation("listPasscodeDevices","Danh sách thiết bị passcode của actor","200",ref("PasscodeDeviceList"))},
  "/auth/passcode/operations":{post:operation("beginPasscodeOperation","Mở thao tác passcode với OTP mới","202",ref("AuthChallengeResponse"),ref("PasscodeOperationRequest"))},
  "/auth/passcode/operations/{challengeId}/complete":{post:{...operation("completePasscodeOperation","Hoàn tất đăng ký/reset/thu hồi passcode","200",ref("PasscodeOperationResult"),ref("PasscodeOperationCompleteRequest")),parameters:[{name:"challengeId",in:"path",required:true,schema:id}]}},
  "/auth/challenges/{challengeId}/method":{post:{...operation("changeStepUpMethod","Fallback PASSCODE sang OTP, giữ binding và budget","202",ref("AuthChallengeResponse"),object({method:{type:"string",const:"OTP"}})),parameters:[{name:"challengeId",in:"path",required:true,schema:id}]}}
};
const schemas={
  PasscodeDeviceContext:object({deviceRef:id,deviceName:string,deviceFingerprint:string,expiresAt:date}),
  PasscodeDeviceContextResponse:object({available:{type:"boolean"},registered:{type:"boolean"},device:{oneOf:[ref("PasscodeDeviceContext"),{type:"null"}]}}),
  PasscodeDeviceSummary:object({deviceRef:id,deviceName:string,expiresAt:date,lastUsedAt:{type:["string","null"],format:"date-time"},current:{type:"boolean"}}),
  PasscodeDeviceList:object({items:{type:"array",items:ref("PasscodeDeviceSummary")},canManage:{type:"boolean"}}),
  PasscodeOperationRequest:{...object({operation:{type:"string",enum:["REGISTER","RESET","REVOKE"]},deviceName:{type:"string",minLength:1,maxLength:100},targetDeviceRef:id},["operation"]),oneOf:[{properties:{operation:{enum:["REGISTER","RESET"]}},required:["deviceName"],not:{required:["targetDeviceRef"]}},{properties:{operation:{const:"REVOKE"}},required:["targetDeviceRef"],not:{required:["deviceName"]}}]},
  PasscodeOperationCompleteRequest:object({otp:{type:"string",pattern:"^[0-9]{6,8}$",writeOnly:true},passcode:{type:"string",pattern:"^[0-9]{6,8}$",writeOnly:true}},["otp"]),
  PasscodeOperationResult:object({status:{type:"string",enum:["REGISTERED","RESET","REVOKED"]},device:{oneOf:[ref("PasscodeDeviceSummary"),{type:"null"}]}})
};
const parsed=yaml.load(text);
// Reuse the actual response schema of password login's 202.
const challengeSchema=parsed.paths["/auth/login"].post.responses["202"].content["application/json"].schema;
for(const item of Object.values(paths)) for(const op of Object.values(item)) if(op.responses?.["202"]) op.responses["202"].content["application/json"].schema=challengeSchema;
const dump=value=>yaml.dump(value,{lineWidth:110,noRefs:true,quotingType:"'",forceQuotes:false});
if(!parsed.paths["/auth/passcode/device"]) text=text.replace(/^paths:\n/m,"paths:\n"+dump(paths).split("\n").filter(Boolean).map(line=>"  "+line).join("\n")+"\n");
if(!parsed.components.schemas.PasscodeDeviceContext) text=text.replace(/^  schemas:\n/m,"  schemas:\n"+dump(schemas).split("\n").filter(Boolean).map(line=>"    "+line).join("\n")+"\n");
text=text.replace("  version: 1.2.0","  version: 1.3.0");
fs.writeFileSync(file,text);
const result=yaml.load(text);
function walk(value){if(!value||typeof value!=="object")return;if(value.$ref?.startsWith("#/")){let node=result;for(const key of value.$ref.slice(2).split("/"))node=node?.[key];if(!node)throw Error("Unresolved ref "+value.$ref);} for(const v of Object.values(value))walk(v);}
walk(result);
console.log(`PASS OpenAPI ${result.info.version}: ${Object.values(result.paths).reduce((n,p)=>n+Object.keys(p).filter(k=>["get","post","put","delete","patch"].includes(k)).length,0)} operations; all local refs resolve`);
