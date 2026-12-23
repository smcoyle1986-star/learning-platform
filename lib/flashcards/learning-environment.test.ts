import test from 'node:test';
import assert from 'node:assert/strict';
import { learningConfiguredForEnv, learningEnabledForEnv, validLearningEnvironment } from './learning-environment';

test('learning fails closed on mismatched environments and database targets', () => {
 const staging={CLASSENDO_ENV:'staging',NEXT_PUBLIC_CLASSENDO_ENV:'staging',VERCEL_ENV:'preview',NEXT_PUBLIC_SUPABASE_URL:'https://abtlfkrxdxbhgkjgqxiu.supabase.co'};
 const prod={CLASSENDO_ENV:'production',NEXT_PUBLIC_CLASSENDO_ENV:'production',VERCEL_ENV:'production',NEXT_PUBLIC_SUPABASE_URL:'https://tsccyjrniiamnwgrtvpw.supabase.co'};
 assert.equal(validLearningEnvironment(staging),true);assert.equal(validLearningEnvironment(prod),true);
 assert.equal(validLearningEnvironment({...staging,NEXT_PUBLIC_SUPABASE_URL:prod.NEXT_PUBLIC_SUPABASE_URL}),false);
 assert.equal(validLearningEnvironment({...prod,NEXT_PUBLIC_SUPABASE_URL:staging.NEXT_PUBLIC_SUPABASE_URL}),false);
 assert.equal(validLearningEnvironment({...prod,VERCEL_ENV:'preview'}),false);
 assert.equal(validLearningEnvironment({...prod,NEXT_PUBLIC_CLASSENDO_ENV:'staging'}),false);
 assert.equal(validLearningEnvironment({...prod,NEXT_PUBLIC_SUPABASE_URL:prod.NEXT_PUBLIC_SUPABASE_URL+'/other'}),false);
 assert.equal(validLearningEnvironment({CLASSENDO_ENV:'test',NEXT_PUBLIC_CLASSENDO_ENV:'test',NODE_ENV:'development',NEXT_PUBLIC_SUPABASE_URL:'http://127.0.0.1:3199'}),true);
 assert.equal(validLearningEnvironment({CLASSENDO_ENV:'test',NEXT_PUBLIC_CLASSENDO_ENV:'test',NODE_ENV:'production',NEXT_PUBLIC_SUPABASE_URL:'http://127.0.0.1:3199'}),false);
 assert.equal(validLearningEnvironment({}),false);
});

test('collection requires both switches, a valid secret and cleanup configuration', () => {
 const env={CLASSENDO_ENV:'test',NEXT_PUBLIC_CLASSENDO_ENV:'test',NODE_ENV:'development',NEXT_PUBLIC_SUPABASE_URL:'http://127.0.0.1:3199',FLASHCARD_LEARNING_HMAC_SECRET:Buffer.alloc(32,7).toString('base64url'),CRON_SECRET:'synthetic',FLASHCARD_LEARNING_ENABLED:'true',NEXT_PUBLIC_FLASHCARD_LEARNING_ENABLED:'true'};
 assert.equal(learningConfiguredForEnv(env),true);assert.equal(learningEnabledForEnv(env),true);
 assert.equal(learningEnabledForEnv({...env,FLASHCARD_LEARNING_ENABLED:'false'}),false);
 assert.equal(learningEnabledForEnv({...env,NEXT_PUBLIC_FLASHCARD_LEARNING_ENABLED:'false'}),false);
 assert.equal(learningEnabledForEnv({...env,CRON_SECRET:''}),false);
 assert.equal(learningEnabledForEnv({...env,FLASHCARD_LEARNING_HMAC_SECRET:'short'}),false);
 assert.equal(learningEnabledForEnv({...env,NEXT_PUBLIC_SUPABASE_URL:'https://example.invalid'}),false);
});
