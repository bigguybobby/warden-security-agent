import { graph } from "./agent.js";
import { HumanMessage, AIMessage } from "@langchain/core/messages";
import http from "node:http";

const PORT = process.env.PORT || 3001;

// Simple HTTP server exposing the LangGraph agent
const server = http.createServer(async (req, res) => {
  // CORS
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    res.writeHead(200);
    res.end();
    return;
  }

  if (req.method === "GET" && req.url === "/health") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ status: "ok", agent: "SecurityGuard", version: "1.0.0" }));
    return;
  }

  if (req.method === "GET" && req.url === "/info") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({
      name: "SecurityGuard",
      description: "DeFi Security Agent — checks audit status, security scores, and contract safety using AuditVault on-chain registry",
      version: "1.0.0",
      tools: [
        { name: "check_audit_status", description: "Check if a contract has been audited" },
        { name: "get_audit_report", description: "Get detailed audit report with findings" },
        { name: "get_auditor_profile", description: "Look up auditor reputation" },
        { name: "get_registry_stats", description: "Get AuditVault statistics" },
        { name: "check_contract_code", description: "Basic bytecode security analysis" },
      ],
    }));
    return;
  }

  if (req.method === "POST" && (req.url === "/invoke" || req.url === "/chat")) {
    let body = "";
    req.on("data", (chunk) => { body += chunk; });
    req.on("end", async () => {
      try {
        const { message, messages: inputMsgs } = JSON.parse(body);

        // Support both single message and message array
        const humanMessages = inputMsgs
          ? inputMsgs.map((m: { role: string; content: string }) => new HumanMessage(m.content))
          : [new HumanMessage(message || "What can you do?")];

        const result = await graph.invoke({
          messages: humanMessages,
        });

        const lastMsg = result.messages[result.messages.length - 1] as AIMessage;

        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({
          response: lastMsg.content,
          messages: result.messages.map((m: { _getType: () => string; content: unknown }) => ({
            role: m._getType(),
            content: m.content,
          })),
        }));
      } catch (e: unknown) {
        res.writeHead(500, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: (e as Error).message }));
      }
    });
    return;
  }

  res.writeHead(404, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ error: "Not found. Use POST /invoke or GET /health" }));
});

server.listen(PORT, () => {
  console.log(`🔐 SecurityGuard Agent API running on port ${PORT}`);
  console.log(`   POST /invoke — chat with the agent`);
  console.log(`   GET  /health — health check`);
  console.log(`   GET  /info   — agent capabilities`);
});
