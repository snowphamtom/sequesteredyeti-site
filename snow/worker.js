// SNOW Web Worker — runs indexing and scoring off the main thread using /snow/mind.js.
import { buildIndex, queryIndex, serializeIndex, deserializeIndex } from "/snow/mind.js";

let activeIndex = null;

self.onmessage = function (ev) {
  const msg = ev.data || {};
  try {
    if (msg.type === "build") {
      activeIndex = buildIndex(msg.passages || []);
      self.postMessage({ id: msg.id, ok: true, count: activeIndex.count, serialized: serializeIndex(activeIndex) });
    } else if (msg.type === "restore") {
      activeIndex = deserializeIndex(msg.serialized);
      self.postMessage({ id: msg.id, ok: Boolean(activeIndex), count: activeIndex ? activeIndex.count : 0 });
    } else if (msg.type === "query") {
      const result = queryIndex(activeIndex, msg.question || "", msg.options || {});
      self.postMessage({ id: msg.id, ok: true, result });
    }
  } catch (err) {
    self.postMessage({ id: msg.id, ok: false, error: String(err) });
  }
};
