import test from 'node:test';
import assert from 'node:assert/strict';
import { LocalLearningStore } from './search-learning';
import { applyLearnedReview, buildSearchReview } from './search-review';

test('learning requires three independent actors and ignores duplicate votes', () => {
 const store = new LocalLearningStore();
 assert.equal(store.record('one', 'cot', 'cat', 'accept'), true);
 assert.equal(store.record('one', 'cot', 'cat', 'accept'), false);
 store.record('two', 'cot', 'cat', 'accept'); assert.deepEqual(store.snapshot(), []);
 store.record('three', 'cot', 'cat', 'accept');
 assert.deepEqual(store.snapshot(), [{original:'cot', suggested:'cat', verdict:'promote'}]);
 const words=['cat','cut'];
 assert.deepEqual(buildSearchReview(['cot'], words).suggestions, []);
 assert.deepEqual(applyLearnedReview(['cot'], words, buildSearchReview(['cot'],words), store.snapshot()).correctedTerms,['cat']);
 assert.deepEqual(applyLearnedReview(['cot'], [...words,'cot'], buildSearchReview(['cot'],[...words,'cot']), store.snapshot()).correctedTerms,['cot']);
});

test('repeated rejection suppresses a tentative suggestion; mixed feedback does not', () => {
 const store = new LocalLearningStore(); for (const actor of ['a','b','c']) store.record(actor,'caat','cat','reject');
 const words=['cat']; const result=applyLearnedReview(['caat'],words,buildSearchReview(['caat'],words),store.snapshot());
 assert.deepEqual(result.suggestions,[]); assert.deepEqual(result.correctedTerms,['caat']);
 store.record('d','caat','cat','accept'); assert.deepEqual(store.snapshot(),[]);
});

test('learning limits and expiry bound collection', () => {
 let now=100_000; const store=new LocalLearningStore(()=>now);
 assert.equal(store.record('a','full phrase','cat','accept'),false);
 for(let i=0;i<25;i++) store.record('limited','caat','cat','accept');
 assert.equal(store.record('limited','catt','cat','accept'),false);
 for(const id of ['a','b','c']) store.record(id,'caat','cat','accept');
 assert.equal(store.snapshot().length,1); now+=31*86_400_000; assert.deepEqual(store.snapshot(),[]);
});
