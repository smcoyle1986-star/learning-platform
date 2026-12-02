import { test } from "node:test";
import { strict as assert } from "node:assert";
import { demographicMatches } from "./demographics";
test("demographic filters match declared values and never infer unknowns",()=>{
 assert.equal(demographicMatches({country:"Australia",role:"Teacher"},"australia","teacher"),true);
 assert.equal(demographicMatches({country:null,role:"Teacher"},"Australia",""),false);
 assert.equal(demographicMatches({country:null,role:null},"",""),true);
});
