# kite-agent-task-scheduler

[![KiteAI Ecosystem](https://img.shields.io/badge/Ecosystem-KiteAI-blue.svg)](https://gokite.ai)
[![Protocol](https://img.shields.io/badge/Protocol-x402-purple.svg)](https://x402.org)
[![Network](https://img.shields.io/badge/Network-Kite_Testnet_(2368)-green.svg)](https://rpc-testnet.gokite.ai)
[![License](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

> Distributed Cron-Style Autonomous Task Execution and Settlement Network on Kite

---

## 🌟 Overview

**`kite-agent-task-scheduler`** is an open-source, production-grade protocol component designed for the **KiteAI** autonomous agent economy. Built directly on top of the **HTTP 402 (x402)** micro-settlement standard and Kite Chain (`eip155:2368`), this module provides seamless, cryptographic payment verification, state synchronization, and verifiable computation for decentralized AI agents.

### 🎯 Key Highlights
* **Native x402 Integration**: Out-of-the-box support for RFC-compliant HTTP 402 payment challenges and instantaneous signed receipt generation.
* **Autonomous Agent Readiness**: Designed for unattended AI worker swarms, orchestrators, and automated DeFi / DePIN pipelines.
* **Tamper-Resistant Verification**: Cryptographically anchored digests ensuring data integrity across high-concurrency RPC invocations.
* **Zero External Bloat**: Clean TypeScript architecture with minimal dependencies, optimized for edge nodes and serverless runtimes.

---

## 🏗️ Architecture

```
[ AI Agent Client / Consumer ]
            |
            | 1. HTTP Request (No Payment)
            v
[ AgentTaskScheduler Gateway ]
            |
            | 2. HTTP 402 Payment Required (WWW-Authenticate: x402 ...)
            v
[ Client signs x402 Receipt (Kite Chain) ]
            |
            | 3. Retry with X-Payment-Receipt: <signature>
            v
[ AgentTaskScheduler Verified Execution & State Anchor ]
```

---

## 📦 Installation

```bash
# Clone the repository
git clone https://github.com/livelycelery/kite-agent-task-scheduler.git
cd kite-agent-task-scheduler

# Install dependencies
npm install
```

---

## 🚀 Quick Start

```typescript
import { AgentTaskScheduler, X402PaymentHandler } from "@livelycelery/kite-agent-task-scheduler";

// 1. Configure the Agent
const config = {
  agentId: "agent-alpha-01",
  accountAddress: "0xYourKiteAddress...",
  rpcEndpoint: "https://rpc-testnet.gokite.ai",
  settlementThreshold: 1000000n,
  timeoutMs: 5000,
};

// 2. Initialize the Engine
const engine = new AgentTaskScheduler(config, process.env.AGENT_PRIVATE_KEY!);
engine.initialize();

// 3. Process an autonomous task
const result = engine.processOperation({
  action: "agent_inference",
  parameters: { model: "deepseek-r1", context_window: 8192 }
});

console.log("Execution Digest:", result.payloadDigest);
```

---

## 🛡️ Input Validation & Defensive Handling

The scheduler validates boundary conditions before any state transition or settlement attempt, so malformed inputs fail fast with descriptive errors instead of corrupting task state:

* **Configuration guards**: `agentId`, `accountAddress`, and `rpcEndpoint` must be non-empty strings; `settlementThreshold` must be a non-negative `bigint`; `timeoutMs` must be a finite positive number. Invalid config throws during construction.
* **Operation guards**: `processOperation` rejects a missing or blank `action` and non-object `parameters` before computing any digest.
* **x402 receipt guards**: `X402PaymentHandler` rejects empty/whitespace `X-Payment-Receipt` headers, malformed signatures, and challenges whose expiry window has already elapsed, returning a clear error rather than a silent pass.
* **Private key guards**: initializing without a well-formed key raises immediately, preventing partially-initialized engines from accepting tasks.

All validation errors are thrown synchronously and are safe to catch at the call site; no public method signatures are changed.

---

## 🧪 Testing

Run the included unit test suite:

```bash
npx ts-node test/engine.test.ts
```

All core state transitions and x402 payment handshakes are fully covered with deterministic assertions, including negative-path tests for the validation guards described above.

---

## 📄 License

This project is licensed under the **MIT License** - see the [LICENSE](LICENSE) file for details. Built with ❤️ for the KiteAI Autonomous Economy.
