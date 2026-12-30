/**
 * Core Type Definitions for kite-agent-task-scheduler
 * Compatible with KiteAI x402 Protocol Specifications (eip155:2368)
 */

export interface X402PaymentRequirement {
  scheme: "x402";
  network: "kite-testnet" | "kite-mainnet";
  chainId: number; // 2368 for Kite Testnet
  payee: string;
  amount: bigint;
  tokenAddress: string;
  nonce: string;
  expiry: number;
}

export interface X402Receipt {
  receiptId: string;
  payer: string;
  payee: string;
  amount: bigint;
  signature: string;
  timestamp: number;
  blockNumber?: number;
}

export interface AgentConfig {
  agentId: string;
  accountAddress: string;
  rpcEndpoint: string;
  settlementThreshold: bigint;
  timeoutMs: number;
}

export type ExecutionStatus = "PENDING" | "VERIFIED" | "FAILED";

export const EXECUTION_STATUSES: readonly ExecutionStatus[] = [
  "PENDING",
  "VERIFIED",
  "FAILED",
];

export function isExecutionStatus(value: unknown): value is ExecutionStatus {
  return (
    typeof value === "string" &&
    (EXECUTION_STATUSES as readonly string[]).includes(value)
  );
}

export interface ExecutionRecord {
  id: string;
  status: ExecutionStatus;
  timestamp: number;
  payloadDigest: string;
  receipt?: X402Receipt;
}

const SUPPORTED_CHAIN_IDS: readonly number[] = [2368];

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export function isValidX402PaymentRequirement(
  value: unknown,
): value is X402PaymentRequirement {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const req = value as Partial<X402PaymentRequirement>;
  return (
    req.scheme === "x402" &&
    (req.network === "kite-testnet" || req.network === "kite-mainnet") &&
    isFiniteNumber(req.chainId) &&
    SUPPORTED_CHAIN_IDS.includes(req.chainId as number) &&
    isNonEmptyString(req.payee) &&
    typeof req.amount === "bigint" &&
    req.amount > 0n &&
    isNonEmptyString(req.tokenAddress) &&
    isNonEmptyString(req.nonce) &&
    isFiniteNumber(req.expiry) &&
    (req.expiry as number) > 0
  );
}

export function isAgentConfig(value: unknown): value is AgentConfig {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const config = value as Partial<AgentConfig>;
  return (
    isNonEmptyString(config.agentId) &&
    isNonEmptyString(config.accountAddress) &&
    isNonEmptyString(config.rpcEndpoint) &&
    typeof config.settlementThreshold === "bigint" &&
    config.settlementThreshold >= 0n &&
    isFiniteNumber(config.timeoutMs) &&
    (config.timeoutMs as number) > 0
  );
}

export function isExecutionRecord(value: unknown): value is ExecutionRecord {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const record = value as Partial<ExecutionRecord>;
  if (
    !isNonEmptyString(record.id) ||
    !isExecutionStatus(record.status) ||
    !isFiniteNumber(record.timestamp) ||
    !isNonEmptyString(record.payloadDigest)
  ) {
    return false;
  }
  if (record.receipt !== undefined) {
    if (typeof record.receipt !== "object" || record.receipt === null) {
      return false;
    }
    const receipt = record.receipt as Partial<X402Receipt>;
    if (
      !isNonEmptyString(receipt.receiptId) ||
      !isNonEmptyString(receipt.payer) ||
      !isNonEmptyString(receipt.payee) ||
      typeof receipt.amount !== "bigint" ||
      receipt.amount <= 0n ||
      !isNonEmptyString(receipt.signature) ||
      !isFiniteNumber(receipt.timestamp)
    ) {
      return false;
    }
  }
  return true;
}
