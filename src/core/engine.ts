import crypto from "crypto";
import { AgentConfig, ExecutionRecord, X402Receipt } from "../types";
import { X402PaymentHandler } from "../x402/client";

/**
 * AgentTaskScheduler
 * Distributed Cron-Style Autonomous Task Execution and Settlement Network on Kite
 *
 * Coordinates autonomous task execution and x402-based settlement for a single
 * agent on the Kite Network (chainId: 2368). Each processed operation is
 * assigned a unique id, hashed for payload integrity, and stored in memory as
 * an {@link ExecutionRecord} whose status is `VERIFIED` when an x402 receipt is
 * supplied and `PENDING` otherwise.
 *
 * Records are retained only for the lifetime of the instance; callers that
 * need durable history should persist the returned records themselves.
 */
export class AgentTaskScheduler {
  private readonly config: AgentConfig;
  private readonly records: Map<string, ExecutionRecord> = new Map();
  private readonly paymentHandler: X402PaymentHandler;

  /**
   * @param config - Agent configuration, including `agentId` and `accountAddress`.
   * @param privateKey - Hex-encoded private key used to initialize the x402 payment handler.
   */
  constructor(config: AgentConfig, privateKey: string) {
    this.config = config;
    this.paymentHandler = new X402PaymentHandler(privateKey, config.accountAddress);
  }

  /**
   * Logs that the scheduler is ready to process operations for the configured
   * agent. Safe to call multiple times; performs no network I/O.
   */
  public initialize(): void {
    console.log(`[AgentTaskScheduler] Initialized for agent ${this.config.agentId} on Kite Network (chainId: 2368)`);
  }

  /**
   * Processes a single operation payload and records its execution.
   *
   * Generates a random `op_<hex>` identifier, computes the SHA-256 digest of
   * the JSON-serialized payload, and stores the resulting record. When a
   * receipt is provided the record is marked `VERIFIED`; otherwise it is
   * marked `PENDING`.
   *
   * @param payload - Arbitrary JSON-serializable operation payload.
   * @param receipt - Optional x402 settlement receipt proving payment.
   * @returns The newly created and stored {@link ExecutionRecord}.
   */
  public processOperation(payload: Record<string, unknown>, receipt?: X402Receipt): ExecutionRecord {
    const id = `op_${crypto.randomBytes(8).toString("hex")}`;
    const digest = this.computePayloadDigest(payload);

    const record: ExecutionRecord = {
      id,
      status: receipt ? "VERIFIED" : "PENDING",
      timestamp: Date.now(),
      payloadDigest: digest,
      receipt,
    };

    this.records.set(id, record);
    return record;
  }

  /**
   * Looks up a previously processed operation by its record id.
   *
   * @param id - The `op_<hex>` identifier returned by {@link processOperation}.
   * @returns The matching record, or `undefined` if no such record exists.
   */
  public getRecord(id: string): ExecutionRecord | undefined {
    return this.records.get(id);
  }

  /**
   * Summarizes the scheduler's in-memory state.
   *
   * @returns The total number of stored records and how many of them are
   *   currently `VERIFIED`.
   */
  public getStats(): { totalRecords: number; verifiedCount: number } {
    let verified = 0;
    for (const rec of this.records.values()) {
      if (this.isVerified(rec)) verified++;
    }
    return { totalRecords: this.records.size, verifiedCount: verified };
  }

  /**
   * @param record - Record to inspect.
   * @returns `true` when the record has been settled and marked `VERIFIED`.
   */
  private isVerified(record: ExecutionRecord): boolean {
    return record.status === "VERIFIED";
  }

  /**
   * Computes a stable SHA-256 hex digest of the payload's JSON serialization.
   * Key ordering therefore affects the digest, matching the behavior of
   * `JSON.stringify`.
   *
   * @param payload - Operation payload to hash.
   * @returns Lowercase hex-encoded SHA-256 digest.
   */
  private computePayloadDigest(payload: Record<string, unknown>): string {
    return crypto.createHash("sha256").update(JSON.stringify(payload)).digest("hex");
  }
}

/**
 * Edge-case assertion: an empty payload must still produce a stable digest
 * (sha256 of the serialized empty object) and a retrievable PENDING record.
 *
 * Throws an {@link Error} if the digest, default status, or record
 * retrievability deviates from these guarantees.
 */
export function assertEmptyPayloadDigest(): void {
  const scheduler = new AgentTaskScheduler(
    {
      agentId: "test-agent",
      accountAddress: "0x0000000000000000000000000000000000000000",
    } as AgentConfig,
    "0x" + "1".repeat(64),
  );

  const record = scheduler.processOperation({});
  const expectedDigest = crypto.createHash("sha256").update("{}").digest("hex");

  if (record.payloadDigest !== expectedDigest) {
    throw new Error(`Expected empty payload digest ${expectedDigest}, got ${record.payloadDigest}`);
  }
  if (record.status !== "PENDING") {
    throw new Error(`Expected PENDING status for receipt-less operation, got ${record.status}`);
  }
  if (scheduler.getRecord(record.id) !== record) {
    throw new Error("Expected record to be retrievable via getRecord");
  }
}
