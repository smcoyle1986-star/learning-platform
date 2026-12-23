import test from 'node:test';
import assert from 'node:assert/strict';
import { addPendingWithdrawal, pendingWithdrawalOwners, removePendingWithdrawal } from './learning-withdrawal';

test('failed withdrawal retries remain isolated across guest and account switches', () => {
 const a='00000000-0000-4000-8000-000000000111', b='00000000-0000-4000-8000-000000000222';
 let queue=addPendingWithdrawal(null,a);queue=addPendingWithdrawal(queue,null);queue=addPendingWithdrawal(queue,b);queue=addPendingWithdrawal(queue,a);
 assert.deepEqual(pendingWithdrawalOwners(queue),[a,null,b]);
 queue=removePendingWithdrawal(queue,b);assert.deepEqual(pendingWithdrawalOwners(queue),[a,null]);
 assert.deepEqual(pendingWithdrawalOwners(JSON.stringify({owner:a})),[a]);
 assert.deepEqual(pendingWithdrawalOwners('["not-an-account"]'),[]);
});
