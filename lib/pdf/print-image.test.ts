import assert from "node:assert/strict";
import test from "node:test";
import { publicV4PrintSource, selectPrintImage } from "./print-image";

const source = { original: "master", variants: [{ url: "480", maxSide: 480 }, { url: "1024", maxSide: 1024 }] };
const original = { width: 1400, height: 1400 };
test("selects by physical size without upscaling", () => {
  assert.equal(selectPrintImage(source, { width: 110, height: 110 }, original, "contain"), "480");
  assert.equal(selectPrintImage(source, { width: 320, height: 320 }, original, "contain"), "1024");
  assert.equal(selectPrintImage(source, { width: 400, height: 400 }, original, "contain"), "master");
  assert.equal(selectPrintImage(source, { width: 0, height: 10 }, original, "contain"), "master");
});
test("cover accounts for cropping", () => {
  assert.equal(selectPrintImage(source, { width: 100, height: 100 }, { width: 1400, height: 700 }, "cover"), "1024");
});
test("signed and foreign sources remain unchanged", () => {
  const url = "https://example.com/storage/v1/object/sign/private/image.png?token=x";
  assert.deepEqual(publicV4PrintSource(url), { original: url, variants: [] });
});
