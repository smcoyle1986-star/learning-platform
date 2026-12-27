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

test("public V4 policy retains originals when 480px is insufficient", () => {
  const previous = process.env.NEXT_PUBLIC_SUPABASE_URL;
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://synthetic.supabase.co";
  try {
    const url = "https://synthetic.supabase.co/storage/v1/object/public/vocab-images/test.png";
    const source = publicV4PrintSource(url);
    assert.deepEqual(source.variants.map(v => v.maxSide), [480]);
    assert.equal(selectPrintImage(source, { width: 320, height: 320 }, original, "contain"), url);
    assert.notEqual(selectPrintImage(source, { width: 110, height: 110 }, original, "contain"), url);
  } finally {
    if (previous === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_SUPABASE_URL = previous;
  }
});
