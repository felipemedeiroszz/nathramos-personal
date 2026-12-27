import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {loadTs} from "./load-ts.mjs";
const a=randomUUID(), b=randomUUID();
const files=new Map();
const store={
 async list(folder,{offset,limit}){
   return {data:[...files.keys()].filter(k=>k.startsWith(folder+"/")).slice(offset,offset+limit).map(k=>({id:k,name:k.split("/").pop()}))};
 },
 async upload(key,value){files.set(key,value);return {}},
 async download(key){return {data:new Blob([files.get(key)])}},
 async move(from,to){files.set(to,files.get(from));files.delete(from);return {}}
};
class AccessError extends Error {}
const service=loadTs("src/services/PrivateEbooks.ts",{
 "server-only":{},
 "@/lib/auth/platform":{AccessError},
 "@/lib/supabase/server":{createServiceClientSSR:async()=>({storage:{from:()=>store}})}
});
const pdf=(text)=>new File([text],"sample.pdf",{type:"application/pdf"});
test("PDF privado mantém bytes e título, isola destinatário e recusa link revogado",async()=>{
 const text="%PDF-1.4\nQA\n%%EOF";
 const book=await service.grantPdf(a,"Diário / Ação",pdf(text));
 assert.deepEqual(await service.privateBooks(a),[book]);
 assert.deepEqual(await service.privateBooks(b),[]);
 await assert.rejects(service.downloadPdf(b,book.id),AccessError);
 assert.equal(await (await service.downloadPdf(a,book.id)).text(),text);
 await service.revokePdf(a,book.id);
 await assert.rejects(service.downloadPdf(a,book.id),AccessError);
});
test("PDF privado rejeita formato incorreto e excesso de tamanho",async()=>{
 await assert.rejects(service.grantPdf(a,"QA",pdf("hello")),AccessError);
 await assert.rejects(service.grantPdf(a,"QA",pdf("%PDF-"+" ".repeat(4000000)+"%%EOF")),AccessError);
});
