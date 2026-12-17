import assert from "node:assert/strict";
import test from "node:test";

import { withAdminPageRoutes } from "../../tests/e2e/helpers/admin-page-route-lifetime.ts";

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((accept, fail) => {
    resolve = accept;
    reject = fail;
  });
  return { promise, resolve, reject };
}

test("keeps page routes active until the body and its existing cleanup settle", async () => {
  const body = deferred();
  const cleanup = deferred();
  const events = [];
  const page = {
    unrouteAll: async () => {
      events.push("route cleanup");
      await cleanup.promise;
    }
  };
  const running = withAdminPageRoutes(page, async (provided) => {
    assert.equal(provided, page);
    events.push("body");
    await body.promise;
    events.push("existing afterEach");
  });
  assert.deepEqual(events, ["body"]);
  body.resolve();
  await Promise.resolve();
  await Promise.resolve();
  assert.deepEqual(events, ["body", "existing afterEach", "route cleanup"]);
  cleanup.resolve();
  await running;
});

test("preserves an active body error by identity while still cleaning page routes", async () => {
  const activeError = new Error("active route failure");
  let cleaned = false;
  await assert.rejects(
    withAdminPageRoutes(
      {
        unrouteAll: async () => {
          cleaned = true;
        }
      },
      async () => {
        throw activeError;
      }
    ),
    (error) => error === activeError
  );
  assert.equal(cleaned, true);
});

test("propagates cleanup API failures instead of catching unrelated errors", async () => {
  const cleanupError = new Error("unexpected cleanup failure");
  await assert.rejects(
    withAdminPageRoutes(
      {
        unrouteAll: async () => {
          throw cleanupError;
        }
      },
      async () => undefined
    ),
    (error) => error === cleanupError
  );
});

test("uses the post-body API boundary without waiting for a late route callback", async () => {
  const callback = deferred();
  const lateError = new Error("late response disposal");
  const ignored = [];
  let finished = false;
  const running = withAdminPageRoutes(
    {
      unrouteAll: async ({ behavior }) => {
        // Model the documented Page API: only removal with ignoreErrors owns late errors.
        if (behavior === "ignoreErrors") {
          callback.promise.catch((error) => ignored.push(error));
          return;
        }
        await callback.promise;
      }
    },
    async () => undefined
  ).then(() => {
    finished = true;
  });
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
  assert.equal(finished, true, "teardown must not await a response after the test lifetime");
  callback.reject(lateError);
  await running;
  await Promise.resolve();
  assert.deepEqual(ignored, [lateError]);
});
