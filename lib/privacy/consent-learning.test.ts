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

test('enabling persistent learning requires an informed versioned choice and clears its marker on rejection', () => {
 const originalEnv=process.env.NEXT_PUBLIC_CLASSENDO_ENV, originalFlag=process.env.NEXT_PUBLIC_FLASHCARD_LEARNING_ENABLED;
 const previousWindow=Object.getOwnPropertyDescriptor(globalThis,'window'), previousDocument=Object.getOwnPropertyDescriptor(globalThis,'document'), previousEvent=Object.getOwnPropertyDescriptor(globalThis,'CustomEvent');
 process.env.NEXT_PUBLIC_CLASSENDO_ENV='staging';process.env.NEXT_PUBLIC_FLASHCARD_LEARNING_ENABLED='true';
 const local=new Map<string,string>(), cookies=new Map<string,string>();
 Object.defineProperty(globalThis,'window',{configurable:true,value:{location:{protocol:'https:'},localStorage:{getItem:(key:string)=>local.get(key)??null,setItem:(key:string,value:string)=>local.set(key,value)},dispatchEvent:()=>true}});
 Object.defineProperty(globalThis,'document',{configurable:true,value:{get cookie(){return [...cookies].map(([key,value])=>`${key}=${value}`).join('; ')},set cookie(value:string){const [pair,...attributes]=value.split(';');const [key,entry]=pair.split('=');if(attributes.some(x=>x.trim()==='Max-Age=0'))cookies.delete(key);else cookies.set(key,entry)}}});
 Object.defineProperty(globalThis,'CustomEvent',{configurable:true,value:class { constructor(public type:string,public options:unknown) {} }});
 try {
  local.set('classendo-cookie-consent',JSON.stringify({analytics:true,decidedAt:'2026-01-01',version:1}));assert.equal(hasAnalyticsConsent(),false);
  saveCookieConsent(true);assert.equal(hasAnalyticsConsent(),true);assert.equal(cookies.get('classendo-analytics-consent'),'accepted-v2');
  process.env.NEXT_PUBLIC_FLASHCARD_LEARNING_ENABLED='false';assert.equal(hasAnalyticsConsent(),true);
  process.env.NEXT_PUBLIC_FLASHCARD_LEARNING_ENABLED='true';assert.equal(hasAnalyticsConsent(),true);
  saveCookieConsent(false);assert.equal(hasAnalyticsConsent(),false);assert.equal(cookies.has('classendo-analytics-consent'),false);assert.equal(cookies.get('classendo-analytics-declined'),'yes');
 } finally {
  if(originalEnv===undefined)delete process.env.NEXT_PUBLIC_CLASSENDO_ENV;else process.env.NEXT_PUBLIC_CLASSENDO_ENV=originalEnv;
  if(originalFlag===undefined)delete process.env.NEXT_PUBLIC_FLASHCARD_LEARNING_ENABLED;else process.env.NEXT_PUBLIC_FLASHCARD_LEARNING_ENABLED=originalFlag;
  if(previousWindow)Object.defineProperty(globalThis,'window',previousWindow);else Reflect.deleteProperty(globalThis,'window');
  if(previousDocument)Object.defineProperty(globalThis,'document',previousDocument);else Reflect.deleteProperty(globalThis,'document');
  if(previousEvent)Object.defineProperty(globalThis,'CustomEvent',previousEvent);else Reflect.deleteProperty(globalThis,'CustomEvent');
 }
});
