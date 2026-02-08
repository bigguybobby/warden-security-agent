import { StateGraph, MessagesAnnotation, END } from "@langchain/langgraph";
import { ChatOpenAI } from "@langchain/openai";
import { SystemMessage, HumanMessage, AIMessage, ToolMessage } from "@langchain/core/messages";
import { allTools, checkAuditStatus, getAuditReport, getAuditorProfile, getRegistryStats, checkContractCode } from "./tools.js";

const SYSTEM_PROMPT = `You are SecurityGuard, a DeFi Security Agent powered by AuditVault.

Your capabilities:
1. **Check Audit Status** — verify if any smart contract has been audited, get its security score
2. **Get Audit Reports** — retrieve detailed audit reports including findings and severity
3. **Auditor Profiles** — look up auditor reputation, track record, and verification status
4. **Registry Stats** — get overall AuditVault statistics
5. **Contract Code Analysis** — basic bytecode security checks (selfdestruct, delegatecall, etc.)

You help users:
- Verify the security of smart contracts before interacting with them
- Check if a DeFi protocol has been properly audited
- Review audit findings and their resolution status
- Assess auditor credibility and reputation
- Perform basic bytecode security checks

Always be clear about the limitations of on-chain data. If a contract isn't in AuditVault, it doesn't mean it hasn't been audited elsewhere — it just means there's no on-chain record in this registry.

Be concise but thorough. Use emojis to make security information scannable.`;

const model = new ChatOpenAI({
  model: "gpt-4o-mini",
  temperature: 0,
}).bindTools(allTools);

// Tool execution
const toolMap: Record<string, typeof allTools[number]> = {
  check_audit_status: checkAuditStatus,
  get_audit_report: getAuditReport,
  get_auditor_profile: getAuditorProfile,
  get_registry_stats: getRegistryStats,
  check_contract_code: checkContractCode,
};

async function callModel(state: typeof MessagesAnnotation.State) {
  const messages = [new SystemMessage(SYSTEM_PROMPT), ...state.messages];
  const response = await model.invoke(messages);
  return { messages: [response] };
}

async function callTools(state: typeof MessagesAnnotation.State) {
  const lastMessage = state.messages[state.messages.length - 1] as AIMessage;
  const toolCalls = lastMessage.tool_calls || [];

  const results = await Promise.all(
    toolCalls.map(async (tc) => {
      const toolFn = toolMap[tc.name];
      if (!toolFn) {
        return new ToolMessage({ content: `Unknown tool: ${tc.name}`, tool_call_id: tc.id! });
      }
      try {
        const result = await (toolFn as { invoke: (args: unknown) => Promise<string> }).invoke(tc.args);
        return new ToolMessage({ content: result, tool_call_id: tc.id! });
      } catch (e: unknown) {
        return new ToolMessage({ content: `Error: ${(e as Error).message}`, tool_call_id: tc.id! });
      }
    })
  );

  return { messages: results };
}

function shouldContinue(state: typeof MessagesAnnotation.State): "tools" | typeof END {
  const lastMessage = state.messages[state.messages.length - 1] as AIMessage;
  if (lastMessage.tool_calls && lastMessage.tool_calls.length > 0) {
    return "tools";
  }
  return END;
}

// Build the graph
const graph = new StateGraph(MessagesAnnotation)
  .addNode("agent", callModel)
  .addNode("tools", callTools)
  .addEdge("__start__", "agent")
  .addConditionalEdges("agent", shouldContinue, { tools: "tools", [END]: END })
  .addEdge("tools", "agent")
  .compile();

export { graph };

// CLI interface for testing
async function main() {
  const query = process.argv[2] || "Check the audit status of 0x932d47Dc16429aF18a471C3929a06e389664e755";
  console.log(`\n🔐 SecurityGuard Agent\n> ${query}\n`);

  const result = await graph.invoke({
    messages: [new HumanMessage(query)],
  });

  const lastMsg = result.messages[result.messages.length - 1];
  console.log((lastMsg as AIMessage).content);
}

main().catch(console.error);
