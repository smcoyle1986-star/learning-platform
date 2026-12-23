import test from 'node:test';
import assert from 'node:assert/strict';
import { hasAnalyticsConsent, readCookieConsent, saveCookieConsent } from './consent';

test('the local learning experiment requests a fresh informed analytics choice', () => {
 const previous=process.env.NEXT_PUBLIC_CLASSENDO_ENV; process.env.NEXT_PUBLIC_CLASSENDO_ENV='local';
 const values=new Map<string,string>(); let cookie="";
 const oldWindow=globalThis.window;
 Object.defineProperty(globalThis,'window',{configurable:true,value:{localStorage:{getItem:(key:string)=>values.get(key)??null,setItem:(key:string,value:string)=>values.set(key,value)},dispatchEvent:()=>true}});
 const oldDocument=Object.getOwnPropertyDescriptor(globalThis,"document");
 Object.defineProperty(globalThis,"document",{configurable:true,value:{get cookie(){return cookie},set cookie(value:string){cookie=value.includes("Max-Age=0")?"":value.split(";")[0]}}});
 const oldCustomEvent=globalThis.CustomEvent;
 Object.defineProperty(globalThis,'CustomEvent',{configurable:true,value:class { constructor(public type:string,public options:unknown) {} }});
 try {
  values.set('classendo-cookie-consent',JSON.stringify({analytics:true,decidedAt:'2026-01-01',version:1}));
  assert.equal(hasAnalyticsConsent(),false);
  saveCookieConsent(true);assert.equal(hasAnalyticsConsent(),true);assert.equal(JSON.parse(values.get('classendo-cookie-consent')!).version,2);
  saveCookieConsent(false);assert.equal(hasAnalyticsConsent(),false);assert.equal(readCookieConsent()?.analytics,false);
  cookie="";assert.equal(readCookieConsent(),null);assert.equal(hasAnalyticsConsent(),false);
  saveCookieConsent(true);cookie="";assert.equal(readCookieConsent()?.analytics,true);
 } finally {process.env.NEXT_PUBLIC_CLASSENDO_ENV=previous;Object.defineProperty(globalThis,'window',{configurable:true,value:oldWindow});Object.defineProperty(globalThis,'CustomEvent',{configurable:true,value:oldCustomEvent});if(oldDocument)Object.defineProperty(globalThis,"document",oldDocument);else Reflect.deleteProperty(globalThis,"document");}
});
