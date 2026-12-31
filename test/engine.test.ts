import assert from "assert";
import { AgentTaskScheduler } from "../src/core/engine";
import { X402PaymentHandler } from "../src/x402/client";
import { X402PaymentRequirement } from "../src/types";
import { OperationRecord } from "../src/types";

/**
 * Builds a deterministic x402 payment requirement for the given payer account.
 *
 * The requirement targets the `kite-testnet` network (chain id 2368) and uses a
 * fixed payee, amount, token address, and nonce so that receipt generation and
 * verification remain reproducible across test runs. The expiry is set to one
 * minute from the current time to keep the requirement valid for the duration
 * of the test suite.
 *
 * @param accountAddress - The payer account address used to scope the requirement.
 * @returns A payment requirement valid for the kite-testnet network with a short expiry window.
 */
function buildRequirement(accountAddress: string): X402PaymentRequirement {
  return {
    scheme: "x402",
    network: "kite-testnet",
    chainId: 2368,
    payee: "0x2222222222222222222222222222222222222222",
    amount: 500000n,
    tokenAddress: "0x0000000000000000000000000000000000000000",
    nonce: "nonce-9988",
    expiry: Date.now() + 60000,
  };
}

/**
 * Builds an x402 payment requirement whose expiry is already in the past.
 *
 * Used to exercise the boundary check that rejects receipts presented against
 * an expired requirement, ensuring verification fails closed on stale payments.
 *
 * @param accountAddress - The payer account address used to scope the requirement.
 * @returns A payment requirement that is expired at the time of creation.
 */
function buildExpiredRequirement(accountAddress: string): X402PaymentRequirement {
  return {
    ...buildRequirement(accountAddress),
    nonce: "nonce-expired",
    expiry: Date.now() - 1000,
  };
}

/**
 * Asserts that an operation record is in the PENDING state and has a generated id.
 *
 * Pending records are produced when an operation is submitted without a valid
 * x402 receipt, so they must remain unverified and carry an `op_`-prefixed id.
 *
 * @param op - The operation record to validate.
 */
function assertPendingOperation(op: OperationRecord): void {
  assert.strictEqual(op.status, "PENDING");
  assert.ok(op.id.startsWith("op_"));
}

/**
 * Asserts that an operation record has transitioned to the VERIFIED state.
 *
 * Verified records are produced when an operation is submitted together with a
 * valid x402 receipt that matches the payment requirement.
 *
 * @param op - The operation record to validate.
 */
function assertVerifiedOperation(op: OperationRecord): void {
  assert.strictEqual(op.status, "VERIFIED");
}

/**
 * Runs the end-to-end test suite for the kite-agent-task-scheduler engine:
 * 1. Submits an unpaid operation and expects a PENDING record.
 * 2. Generates and verifies an x402 receipt for a payment requirement.
 * 3. Confirms a receipt presented against an expired requirement is rejected.
 * 4. Submits a paid operation with the receipt and expects a VERIFIED record.
 * 5. Confirms aggregate stats reflect both records.
 *
 * The suite uses a mock private key and an in-memory engine configuration so
 * that no external RPC or settlement calls are required during execution.
 */
function runTests() {
  console.log("Running test suite for kite-agent-task-scheduler...");

  const config = {
    agentId: "test-agent-001",
    accountAddress: "0x1111111111111111111111111111111111111111",
    rpcEndpoint: "https://rpc-testnet.gokite.ai",
    settlementThreshold: 1000000n,
    timeoutMs: 5000,
  };

  const engine = new AgentTaskScheduler(config, "mock-private-key-12345");
  engine.initialize();

  // Test 1: Operation processing without payment should yield a PENDING record.
  const op = engine.processOperation({ action: "test_inference", query: "kite-protocol" });
  assertPendingOperation(op);

  // Test 2: x402 receipt generation & verification against the requirement.
  const handler = new X402PaymentHandler("test-key", config.accountAddress);
  const requirement = buildRequirement(config.accountAddress);

  const receipt = handler.generateReceipt(requirement);
  assert.strictEqual(receipt.payer, config.accountAddress);
  assert.ok(handler.verifyReceipt(receipt, requirement));

  // Test 3: A receipt must not verify against an expired requirement.
  const expiredRequirement = buildExpiredRequirement(config.accountAddress);
  assert.strictEqual(
    handler.verifyReceipt(receipt, expiredRequirement),
    false,
    "receipt should not verify against an expired payment requirement",
  );

  // Test 4: Verified operation processing with a valid receipt yields a VERIFIED record.
  const verifiedOp = engine.processOperation({ action: "paid_execution" }, receipt);
  assertVerifiedOperation(verifiedOp);

  // Test 5: Aggregate stats should reflect both the pending and verified records.
  const stats = engine.getStats();
  assert.strictEqual(stats.totalRecords, 2);
  assert.strictEqual(stats.verifiedCount, 1);

  console.log("✅ All kite-agent-task-scheduler test assertions passed successfully!");
}

runTests();
