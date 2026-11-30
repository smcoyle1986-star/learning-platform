import { strict as assert } from "node:assert";
import { test } from "node:test";
import { GAME_TOPICS } from "./topics";
import { orderedSuggestedTopics, unsavedSuggestedTopics, visibleSuggestedTopics } from "./suggested-topics";

test("saved topics are excluded and deleted mappings do not hide suggestions", () => {
  const [animals, food, objects] = GAME_TOPICS;
  const lessons = [
    { id: "a", name: "Renamed", cards: animals.cards },
    { id: "b", name: `${food.title} lesson`, cards: [] },
  ];
  const result = unsavedSuggestedTopics([animals, food, objects], lessons, { [objects.id]: "deleted" });
  assert.deepEqual(result.map((topic) => topic.id), [objects.id]);
  assert.deepEqual(unsavedSuggestedTopics([objects], lessons, { [objects.id]: "a" }), []);
  assert.deepEqual(orderedSuggestedTopics([animals, food, objects], lessons, {}).map((topic) => topic.id), [objects.id, animals.id, food.id]);
});

test("carousel wraps without repeating cards when few topics remain", () => {
  const topics = GAME_TOPICS.slice(0, 4);
  assert.deepEqual(visibleSuggestedTopics(topics, 3).map((topic) => topic.id), [topics[3].id, topics[0].id, topics[1].id]);
  assert.equal(visibleSuggestedTopics(topics.slice(0, 2), 1).length, 2);
  assert.deepEqual(visibleSuggestedTopics([], 0), []);
});
