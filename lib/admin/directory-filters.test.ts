import { test } from "node:test";
import { strict as assert } from "node:assert";
import { directoryFilters } from "./directory-filters";
test("directory uses only supported database filters and sort orders",()=>{
 assert.deepEqual(directoryFilters({provider:"google",segment:"observed_core",sort:"oldest"}),{provider:"google",segment:"observed_core",sort:"oldest"});
 assert.deepEqual(directoryFilters({provider:"bad",segment:"paid",sort:"invalid"}),{provider:"all",segment:"all",sort:"newest"});
});
