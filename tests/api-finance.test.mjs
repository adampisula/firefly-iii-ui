import assert from "node:assert/strict";
import test from "node:test";
import {
  assertFinancialCompatibility,
  isCompatibilityCurrent,
  normalizeApiBase,
  SUPPORTED_BACKEND_VERSION,
  verifyBackendCompatibility,
} from "../src/lib/api/compatibility.ts";
import { ApiClientError, createApiClient } from "../src/lib/api/client.ts";
import { resolveOperationPath } from "../src/lib/api/operations.ts";

const apiBase = "http://firefly:8080/api/v1";
const identity = "session-a";

function verifiedState(
  checkedAt = Date.now(),
  backend = apiBase,
  session = identity,
) {
  return {
    status: "verified",
    sessionIdentity: session,
    backendApiBase: backend,
    backendVersion: "6.7.9",
    checkedAt,
  };
}

async function withEnvironment(callback) {
  const original = {
    FRONTEND_PUBLIC_URL: process.env.FRONTEND_PUBLIC_URL,
    BACKEND_PUBLIC_URL: process.env.BACKEND_PUBLIC_URL,
    BACKEND_INTERNAL_API_URL: process.env.BACKEND_INTERNAL_API_URL,
  };
  Object.assign(process.env, {
    FRONTEND_PUBLIC_URL: "https://app.example.test",
    BACKEND_PUBLIC_URL: "https://firefly.example.test",
    BACKEND_INTERNAL_API_URL: apiBase,
  });
  try {
    return await callback();
  } finally {
    for (const [key, value] of Object.entries(original)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

test("the exact version gate reads data.version, not api_version", async () => {
  const verified = await verifyBackendCompatibility(
    async () => ({
      data: { version: SUPPORTED_BACKEND_VERSION, api_version: "different" },
    }),
    identity,
    apiBase,
  );
  assert.equal(verified.status, "verified");

  const legacyOnly = await verifyBackendCompatibility(
    async () => ({ data: { api_version: SUPPORTED_BACKEND_VERSION } }),
    identity,
    apiBase,
  );
  assert.equal(legacyOnly.status, "blocked");
  assert.equal(legacyOnly.reason, "unverifiable");

  const mismatch = await verifyBackendCompatibility(
    async () => ({ data: { version: "6.7.8" } }),
    identity,
    apiBase,
  );
  assert.equal(mismatch.status, "blocked");
  assert.equal(mismatch.reason, "mismatch");
});

test("compatibility state is bound to session and API base and expires", () => {
  const current = verifiedState(1000);
  assert.equal(isCompatibilityCurrent(current, identity, apiBase, 2000), true);
  assert.equal(
    isCompatibilityCurrent(current, "session-b", apiBase, 2000),
    false,
  );
  assert.equal(
    isCompatibilityCurrent(current, identity, "http://other:8080/api/v1", 2000),
    false,
  );
  assert.equal(
    isCompatibilityCurrent(current, identity, apiBase, 61_001),
    false,
  );
  assert.throws(
    () => normalizeApiBase("http://firefly:8080/api/v2"),
    /must end in \/api\/v1/,
  );
  assert.throws(
    () => assertFinancialCompatibility(undefined, identity, apiBase),
    /Financial access is blocked/,
  );
});

test("API requests use the fixed server upstream and per-session bearer token", async () => {
  await withEnvironment(async () => {
    let captured;
    const client = createApiClient({
      credentialProvider: { getAccessToken: async () => "private-test-token" },
      sessionIdentity: identity,
      getCompatibilityState: () => verifiedState(),
      fetchImpl: async (url, init) => {
        captured = { url: String(url), init };
        return Response.json({ data: [] });
      },
    });
    const response = await client.request("transactions.search", {
      query: { query: "coffee shop", page: 2 },
    });

    assert.equal(response.status, 200);
    assert.deepEqual(response.data, { data: [] });
    assert.equal(
      captured.url,
      `${apiBase}/search/transactions?query=coffee+shop&page=2`,
    );
    assert.equal(
      captured.init.headers.get("Authorization"),
      "Bearer private-test-token",
    );
    assert.equal(captured.init.cache, "no-store");
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.equal(captured.init.redirect, "error");
  });
});

test("API client refuses financial reads and writes unless the session gate is current", async () => {
  await withEnvironment(async () => {
    let fetchCount = 0;
    const client = createApiClient({
      credentialProvider: { getAccessToken: async () => "private-test-token" },
      sessionIdentity: identity,
      getCompatibilityState: () => undefined,
      fetchImpl: async () => {
        fetchCount += 1;
        return Response.json({ data: [] });
      },
    });

    await assert.rejects(
      client.request("accounts.index"),
      /Financial access is blocked/,
    );
    await assert.rejects(
      client.request("transactions.store", { body: { transactions: [] } }),
      /Financial access is blocked/,
    );
    assert.equal(fetchCount, 0);
  });
});

test("API client decodes empty, plain, array, and binary response bodies", async () => {
  await withEnvironment(async () => {
    const bodies = [
      new Response(null, { status: 204 }),
      new Response("ready", { headers: { "content-type": "text/plain" } }),
      Response.json([{ id: "1" }]),
      new Response(new Uint8Array([1, 2, 3]), {
        headers: { "content-type": "application/octet-stream" },
      }),
    ];
    const client = createApiClient({
      credentialProvider: { getAccessToken: async () => "private-test-token" },
      sessionIdentity: identity,
      getCompatibilityState: () => verifiedState(),
      fetchImpl: async () => bodies.shift(),
    });

    assert.equal((await client.request("accounts.index")).data, null);
    assert.equal((await client.request("accounts.index")).data, "ready");
    assert.deepEqual(await (await client.request("accounts.index")).data, [
      { id: "1" },
    ]);
    const binary = await client.request("accounts.index");
    assert.ok(binary.data instanceof ReadableStream);
  });
});

test("API errors are normalized without copying backend messages or retrying", async () => {
  await withEnvironment(async () => {
    let calls = 0;
    const client = createApiClient({
      credentialProvider: { getAccessToken: async () => "private-test-token" },
      sessionIdentity: identity,
      getCompatibilityState: () => verifiedState(),
      fetchImpl: async () => {
        calls += 1;
        return Response.json(
          { message: "sensitive backend detail" },
          { status: 422 },
        );
      },
    });

    await assert.rejects(client.request("accounts.index"), (error) => {
      assert.ok(error instanceof ApiClientError);
      assert.equal(error.status, 422);
      assert.equal(error.retryable, false);
      assert.doesNotMatch(error.message, /sensitive backend detail/);
      assert.doesNotMatch(error.message, /private-test-token/);
      return true;
    });
    assert.equal(calls, 1);
  });
});

test("transport normalizes common status failures and safe field paths", async () => {
  await withEnvironment(async () => {
    for (const status of [401, 404, 406, 409, 415, 500]) {
      const client = createApiClient({
        credentialProvider: {
          getAccessToken: async () => "private-test-token",
        },
        sessionIdentity: identity,
        getCompatibilityState: () => verifiedState(),
        fetchImpl: async () => new Response("not useful to expose", { status }),
      });
      await assert.rejects(client.request("accounts.index"), (error) => {
        assert.ok(error instanceof ApiClientError);
        assert.equal(error.status, status);
        assert.equal(error.retryable, status === 500);
        assert.doesNotMatch(error.message, /not useful to expose/);
        return true;
      });
    }

    const client = createApiClient({
      credentialProvider: { getAccessToken: async () => "private-test-token" },
      sessionIdentity: identity,
      getCompatibilityState: () => verifiedState(),
      fetchImpl: async () =>
        Response.json(
          {
            message: "untrusted backend copy",
            errors: {
              "transactions.0.amount": ["private detail"],
              "transactions.0.currency_id": ["private detail"],
              "<script>": ["ignored"],
            },
          },
          { status: 422 },
        ),
    });
    await assert.rejects(client.request("accounts.index"), (error) => {
      assert.equal(error.status, 422);
      assert.deepEqual(error.fieldPaths, [
        "transactions.0.amount",
        "transactions.0.currency_id",
      ]);
      assert.doesNotMatch(
        error.message,
        /untrusted backend copy|private detail/,
      );
      return true;
    });
  });
});

test("transport cancellation and timeout are distinguished without write retries", async () => {
  await withEnvironment(async () => {
    const controller = new AbortController();
    controller.abort();
    const cancelled = createApiClient({
      credentialProvider: { getAccessToken: async () => "private-test-token" },
      sessionIdentity: identity,
      getCompatibilityState: () => verifiedState(),
      fetchImpl: async (_url, init) => {
        await new Promise((_, reject) => {
          if (init.signal.aborted) reject(init.signal.reason);
          else
            init.signal.addEventListener(
              "abort",
              () => reject(init.signal.reason),
              {
                once: true,
              },
            );
        });
      },
    });
    await assert.rejects(
      cancelled.request("accounts.index", { signal: controller.signal }),
      (error) => error.code === "request_aborted" && !error.retryable,
    );

    const timedOut = createApiClient({
      credentialProvider: { getAccessToken: async () => "private-test-token" },
      sessionIdentity: identity,
      getCompatibilityState: () => verifiedState(),
      timeoutMs: 5,
      fetchImpl: async (_url, init) =>
        await new Promise((_, reject) =>
          init.signal.addEventListener(
            "abort",
            () => reject(init.signal.reason),
            {
              once: true,
            },
          ),
        ),
    });
    await assert.rejects(
      timedOut.request("transactions.store", { body: { transactions: [] } }),
      (error) => error.code === "upstream_timeout" && !error.retryable,
    );
  });
});

test("operation paths require string IDs and transaction group routes stay explicit", () => {
  assert.equal(
    resolveOperationPath("transactions.show", {
      transactionGroup: "90071992547409931234",
    }),
    "transactions/90071992547409931234",
  );
  assert.throws(
    () => resolveOperationPath("transactions.show", { transactionGroup: 12 }),
    /numeric Firefly ID/,
  );
  assert.throws(
    () =>
      resolveOperationPath("transactions.show", { transactionGroup: "1/2" }),
    /numeric Firefly ID/,
  );
});
