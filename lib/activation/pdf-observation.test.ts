import { test } from "node:test";
import { strict as assert } from "node:assert";
import { pdfObservationKey } from "./pdf-observation";
test("PDF outcome requires consent and a stable idempotency key",()=>{
 const id="12345678-1234-4123-8123-123456789012";
 assert.equal(pdfObservationKey(true,id),`worksheet-pdf:${id}`);
 assert.equal(pdfObservationKey(false,id),null);
 assert.equal(pdfObservationKey(true,"bad"),null);
});
