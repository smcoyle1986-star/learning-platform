import test from 'node:test';
import assert from 'node:assert/strict';
import { parseLearningFeedback, readBoundedBody, sameOrigin, validPublicFeedback } from './learning-policy';

test('feedback accepts only bounded single-word pairs and never attributes group rejection', () => {
 assert.deepEqual(parseLearningFeedback({decision:'accept',pairs:[{original:'caat',suggested:'cat'}]}),{decision:'accept',pairs:[{original:'caat',suggested:'cat'}]});
 for (const value of [null, {}, {decision:'reject',pairs:[{original:'caat',suggested:'cat'},{original:'doog',suggested:'dog'}]}, {decision:'accept',pairs:[{original:'private phrase',suggested:'cat'}]}, {decision:'accept',pairs:[{original:'CAAT',suggested:'cat'}]}, {decision:'accept',pairs:Array(11).fill({original:'caat',suggested:'cat'})}, {decision:'accept',pairs:[{original:'caat',suggested:'cat'},{original:'caat',suggested:'cat'}]}]) assert.equal(parseLearningFeedback(value),null);
});
test('only actual public catalogue suggestions can be learned', () => {
 assert.equal(validPublicFeedback({original:'caat',suggested:'cat'},['cat','dog']),true);
 assert.equal(validPublicFeedback({original:'colour',suggested:'color'},['color']),false);
 assert.equal(validPublicFeedback({original:'caat',suggested:'cat'},['caat','cat']),false);
 assert.equal(validPublicFeedback({original:'caat',suggested:'cat'},['dog']),false);
 assert.equal(validPublicFeedback({original:'private',suggested:'dog'},['dog']),false);
 const learned=[{original:'cot',suggested:'cat',verdict:'promote' as const}];
 assert.equal(validPublicFeedback({original:'cot',suggested:'cat'},['cat','cut']),false);
 assert.equal(validPublicFeedback({original:'cot',suggested:'cat'},['cat','cut'],learned),true);
 assert.equal(validPublicFeedback({original:'cot',suggested:'cut'},['cat','cut'],learned),false);
});
test('same-origin checks reject forged and malformed origins', () => {
 assert.equal(sameOrigin('https://classendo.example','classendo.example'),true);
 assert.equal(sameOrigin('https://evil.example','classendo.example'),false);
 assert.equal(sameOrigin('https://classendo.example.evil','classendo.example'),false);
 assert.equal(sameOrigin('https://classendo.example/path','classendo.example'),false);
 assert.equal(sameOrigin(null,'classendo.example'),false);
 assert.equal(sameOrigin('http://classendo.example','classendo.example',true),false);
 assert.equal(sameOrigin('https://classendo.example','classendo.example',true),true);
});

test('bounded body reader rejects oversized or invalid UTF-8 input', async () => {
 assert.equal(await readBoundedBody(new Request('http://local', {method:'POST',body:'x'.repeat(9)}),8),null);
 assert.equal(await readBoundedBody(new Request('http://local', {method:'POST',body:'hello'}),8),'hello');
 await assert.rejects(readBoundedBody(new Request('http://local', {method:'POST',body:new Uint8Array([0xff])}),8));
});
