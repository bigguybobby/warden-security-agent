import { tool } from "@langchain/core/tools";
import { z } from "zod";
import { createPublicClient, http, parseAbi, getAddress, isAddress } from "viem";

const AUDIT_VAULT_ADDRESS = "0x5e1024891C900c757Eb3a60f11A1A6Dcb8341C7F";
const AUDIT_VAULT_ABI = parseAbi([
  "function isAudited(address) view returns (bool)",
  "function getSecurityScore(address) view returns (uint256 avgScore, uint256 auditCount)",
  "function getContractAuditCount(address) view returns (uint256)",
  "function getContractAuditIds(address) view returns (uint256[])",
  "function getReport(uint256) view returns (address contractAddress, uint256 chainId, address auditor, uint256 timestamp, uint8 status, string reportHash, uint256 securityScore, uint256 findingCount, address projectOwner, bool projectVerified)",
  "function getFinding(uint256 reportId, uint256 findingIndex) view returns (uint8 severity, string title, string description, bool acknowledged, bool resolved)",
  "function auditors(address) view returns (string name, string url, uint256 auditsCompleted, uint256 findingsTotal, uint256 criticalFindings, uint256 registeredAt, bool verified, uint256 reputationScore)",
  "function totalAudits() view returns (uint256)",
  "function totalFindings() view returns (uint256)",
]);

const client = createPublicClient({
  transport: http("https://celo-sepolia.drpc.org"),
});

const SEV_LABELS = ["Info", "Low", "Medium", "High", "Critical"];
const STATUS_LABELS = ["Submitted", "Verified", "Disputed", "Resolved"];

// Tool: Check if a contract is audited
export const checkAuditStatus = tool(
  async ({ contractAddress }) => {
    if (!isAddress(contractAddress)) return "Invalid address format.";
    const addr = getAddress(contractAddress);

    const audited = await client.readContract({
      address: AUDIT_VAULT_ADDRESS as `0x${string}`,
      abi: AUDIT_VAULT_ABI,
      functionName: "isAudited",
      args: [addr],
    });

    if (!audited) return `⚠️ Contract ${addr} has NOT been audited. No audit records found in AuditVault.`;

    const [avgScore, auditCount] = await client.readContract({
      address: AUDIT_VAULT_ADDRESS as `0x${string}`,
      abi: AUDIT_VAULT_ABI,
      functionName: "getSecurityScore",
      args: [addr],
    }) as [bigint, bigint];

    return `✅ Contract ${addr} IS audited.\n• Average security score: ${avgScore}/100\n• Number of audits: ${auditCount}\n• Registry: AuditVault on Celo Sepolia`;
  },
  {
    name: "check_audit_status",
    description: "Check if a smart contract has been audited and get its security score from AuditVault on-chain registry",
    schema: z.object({
      contractAddress: z.string().describe("The smart contract address to check (0x...)"),
    }),
  }
);

// Tool: Get audit report details
export const getAuditReport = tool(
  async ({ reportId }) => {
    const data = await client.readContract({
      address: AUDIT_VAULT_ADDRESS as `0x${string}`,
      abi: AUDIT_VAULT_ABI,
      functionName: "getReport",
      args: [BigInt(reportId)],
    }) as [string, bigint, string, bigint, number, string, bigint, bigint, string, boolean];

    const [ca, chainId, auditor, timestamp, status, reportHash, score, findingCount, projectOwner, verified] = data;

    let result = `📄 Audit Report #${reportId}\n`;
    result += `• Contract: ${ca}\n`;
    result += `• Chain ID: ${chainId}\n`;
    result += `• Auditor: ${auditor}\n`;
    result += `• Date: ${new Date(Number(timestamp) * 1000).toISOString()}\n`;
    result += `• Status: ${STATUS_LABELS[status]}\n`;
    result += `• Security Score: ${score}/100\n`;
    result += `• Findings: ${findingCount}\n`;
    result += `• Report Hash: ${reportHash}\n`;
    result += `• Project Verified: ${verified ? "Yes ✅" : "No"}\n`;

    // Get findings
    for (let i = 0; i < Number(findingCount); i++) {
      const finding = await client.readContract({
        address: AUDIT_VAULT_ADDRESS as `0x${string}`,
        abi: AUDIT_VAULT_ABI,
        functionName: "getFinding",
        args: [BigInt(reportId), BigInt(i)],
      }) as [number, string, string, boolean, boolean];
      result += `\n  Finding #${i}: [${SEV_LABELS[finding[0]]}] ${finding[1]}`;
      result += `\n    ${finding[2]}`;
      result += `\n    Acknowledged: ${finding[3] ? "Yes" : "No"} | Resolved: ${finding[4] ? "Yes" : "No"}`;
    }

    return result;
  },
  {
    name: "get_audit_report",
    description: "Get detailed information about a specific audit report including findings",
    schema: z.object({
      reportId: z.number().describe("The audit report ID"),
    }),
  }
);

// Tool: Get auditor profile
export const getAuditorProfile = tool(
  async ({ auditorAddress }) => {
    if (!isAddress(auditorAddress)) return "Invalid address format.";

    const data = await client.readContract({
      address: AUDIT_VAULT_ADDRESS as `0x${string}`,
      abi: AUDIT_VAULT_ABI,
      functionName: "auditors",
      args: [getAddress(auditorAddress)],
    }) as [string, string, bigint, bigint, bigint, bigint, boolean, bigint];

    const [name, url, audits, findings, criticals, registeredAt, verified, rep] = data;

    if (Number(registeredAt) === 0) return `Auditor ${auditorAddress} is not registered in AuditVault.`;

    return `👤 Auditor Profile: ${name}\n• URL: ${url}\n• Audits Completed: ${audits}\n• Total Findings: ${findings}\n• Critical Findings: ${criticals}\n• Verified: ${verified ? "Yes ✅" : "No"}\n• Reputation: ${Number(rep) / 100}%\n• Registered: ${new Date(Number(registeredAt) * 1000).toISOString()}`;
  },
  {
    name: "get_auditor_profile",
    description: "Look up an auditor's profile, reputation score, and audit history",
    schema: z.object({
      auditorAddress: z.string().describe("The auditor's Ethereum address"),
    }),
  }
);

// Tool: Get registry stats
export const getRegistryStats = tool(
  async () => {
    const [totalAudits, totalFindings] = await Promise.all([
      client.readContract({ address: AUDIT_VAULT_ADDRESS as `0x${string}`, abi: AUDIT_VAULT_ABI, functionName: "totalAudits" }),
      client.readContract({ address: AUDIT_VAULT_ADDRESS as `0x${string}`, abi: AUDIT_VAULT_ABI, functionName: "totalFindings" }),
    ]);

    return `📊 AuditVault Registry Stats\n• Total Audits: ${totalAudits}\n• Total Findings: ${totalFindings}\n• Registry: Celo Sepolia (0x5e10...1C7F)`;
  },
  {
    name: "get_registry_stats",
    description: "Get overall statistics from the AuditVault registry",
    schema: z.object({}),
  }
);

// Tool: Check contract bytecode (basic security check)
export const checkContractCode = tool(
  async ({ contractAddress, chainRpc }) => {
    if (!isAddress(contractAddress)) return "Invalid address format.";

    const rpcClient = createPublicClient({ transport: http(chainRpc || "https://celo-sepolia.drpc.org") });
    const code = await rpcClient.getCode({ address: getAddress(contractAddress) as `0x${string}` });

    if (!code || code === "0x") return `⚠️ No bytecode found at ${contractAddress}. This is either an EOA or the contract has been destroyed.`;

    const codeSize = (code.length - 2) / 2; // hex to bytes
    let result = `📝 Contract at ${contractAddress}\n• Bytecode size: ${codeSize} bytes\n`;

    // Basic heuristic checks
    if (code.includes("ff")) result += "• Contains SELFDESTRUCT opcode — ⚠️ contract can be destroyed\n";
    if (code.includes("3b")) result += "• Contains EXTCODESIZE — checks external contracts\n";
    if (code.includes("f2")) result += "• Contains CALLCODE — ⚠️ potentially dangerous\n";
    if (code.includes("f4")) result += "• Contains DELEGATECALL — proxy pattern or upgradeable\n";

    return result;
  },
  {
    name: "check_contract_code",
    description: "Perform basic security checks on a contract's bytecode — detect selfdestruct, delegatecall, etc.",
    schema: z.object({
      contractAddress: z.string().describe("Contract address to check"),
      chainRpc: z.string().optional().describe("RPC URL (default: Celo Sepolia)"),
    }),
  }
);

export const allTools = [checkAuditStatus, getAuditReport, getAuditorProfile, getRegistryStats, checkContractCode];
