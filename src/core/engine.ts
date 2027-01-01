import crypto from "crypto";
import { AgentConfig, ExecutionRecord, X402Receipt } from "../types";
import { X402PaymentHandler } from "../x402/client";

/**
 * AgentTaskScheduler
 * Distributed Cron-Style Autonomous Task Execution and Settlement Network on Kite
 */
export class AgentTaskScheduler {
  private readonly config: AgentConfig;
  private readonly records: Map<string, ExecutionRecord> = new Map();
  private readonly paymentHandler: X402PaymentHandler;

  constructor(config: AgentConfig, privateKey: string) {
    this.config = config;
    this.paymentHandler = new X402PaymentHandler(privateKey, config.accountAddress);
  }

  public initialize(): void {
    console.log(`[AgentTaskScheduler] Initialized for agent ${this.config.agentId} on Kite Network (chainId: 2368)`);
  }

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

  public getRecord(id: string): ExecutionRecord | undefined {
    return this.records.get(id);
  }

  public getStats(): { totalRecords: number; verifiedCount: number } {
    let verified = 0;
    for (const rec of this.records.values()) {
      if (this.isVerified(rec)) verified++;
    }
    return { totalRecords: this.records.size, verifiedCount: verified };
  }

  private isVerified(record: ExecutionRecord): boolean {
    return record.status === "VERIFIED";
  }

  private computePayloadDigest(payload: Record<string, unknown>): string {
    return crypto.createHash("sha256").update(JSON.stringify(payload)).digest("hex");
  }
}

/**
 * Edge-case assertion: an empty payload must still produce a stable digest
 * (sha256 of the serialized empty object) and a retrievable PENDING record.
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
