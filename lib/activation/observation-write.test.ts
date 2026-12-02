import { test } from "node:test";
import { strict as assert } from "node:assert";
import { writeObservation } from "./observation-write";
test("background observations retry safely and duplicate means success",async()=>{
 let calls=0;
 assert.equal(await writeObservation(async()=>({error:++calls === 1 ? {code:"08006"} : {code:"23505"}})),true);
 assert.equal(calls,2);
});
