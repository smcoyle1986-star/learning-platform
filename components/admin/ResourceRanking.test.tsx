import { test } from "node:test";
import { strict as assert } from "node:assert";
import { renderToStaticMarkup } from "react-dom/server";
import { ResourceRanking } from "./ResourceRanking";
test("ranking exposes labelled controls, comparisons and a bounded first page",()=>{
 const items=Array.from({length:12},(_,i)=>({label:`topic-${i}`,starts:12-i,interactions:1,completions:0,previous:2}));
 const html=renderToStaticMarkup(<ResourceRanking discovery items={items} />);
 assert.match(html,/Search/); assert.match(html,/Sort by/);assert.match(html,/Previous period events/);
 assert.match(html,/Page 1 of 2/); assert.doesNotMatch(html,/topic-11/);
});
