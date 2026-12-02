import { test } from "node:test";
import { strict as assert } from "node:assert";
import { shouldRecordNewWorksheet } from "./worksheet-observation";
test("worksheet creation recording excludes updates, missing consent and other origins",()=>{
 const base={consent:true,origin:"https://staging.example",expectedOrigin:"https://staging.example"};
 assert.equal(shouldRecordNewWorksheet(base),true);
 assert.equal(shouldRecordNewWorksheet({...base,worksheetId:"existing"}),false);
 assert.equal(shouldRecordNewWorksheet({...base,consent:false}),false);
 assert.equal(shouldRecordNewWorksheet({...base,origin:"https://other.example"}),false);
});
