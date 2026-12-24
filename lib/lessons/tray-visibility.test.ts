import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { showsLessonTray } from './tray-visibility';

test('tray appears only on lesson and teaching selection pages', () => {
  for (const path of ['/flashcards','/games','/games/topics','/worksheets','/printables','/lessons','/teacher/community','/creator','/dashboard','/dashboard/resources','/dashboard/classes']) assert.equal(showsLessonTray(path), true, path);
  for (const path of ['/','/free-resources','/upgrade','/login','/signup','/profile','/flashcards/classroom','/games/image-reveal','/games/kaboom']) assert.equal(showsLessonTray(path), false, path);
});
