# 🔐 SecurityGuard — DeFi Security Agent for Warden Protocol

> AI-powered DeFi security agent that checks audit status, security scores, and contract safety using on-chain data from AuditVault.

Built for the **Warden Agent Builder Incentive Programme** ($1M pool)

## What It Does

SecurityGuard is a LangGraph-powered AI agent that helps users verify the security of smart contracts before interacting with them:

1. **Check Audit Status** — verify if any contract has been audited on-chain
2. **Get Audit Reports** — retrieve detailed reports including findings and severity
3. **Auditor Profiles** — look up auditor reputation and track record
4. **Registry Stats** — get overall AuditVault statistics
5. **Contract Code Analysis** — basic bytecode security checks

## Architecture

```
User Query → LangGraph Agent → Tool Selection → On-Chain Data (AuditVault) → Response
                                    ↓
                              5 specialized tools:
                              - check_audit_status
                              - get_audit_report
                              - get_auditor_profile
                              - get_registry_stats
                              - check_contract_code
```

## Tech Stack

- **LangGraph** (TypeScript) — agent orchestration
- **LangChain** — tool definitions and LLM integration
- **viem** — on-chain data reading from AuditVault
- **AuditVault** — on-chain audit registry (`0x5e10...1C7F` on Celo Sepolia)

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | `/invoke` | Chat with the agent |
| POST | `/chat` | Alias for /invoke |
| GET | `/health` | Health check |
| GET | `/info` | Agent capabilities |

### Example Request

```bash
curl -X POST http://localhost:3001/invoke \
  -H "Content-Type: application/json" \
  -d '{"message": "Is contract 0x932d47Dc16429aF18a471C3929a06e389664e755 audited?"}'
```

## Running

```bash
npm install
export OPENAI_API_KEY=your_key
npx tsc && node dist/server.js
```

## CLI Mode

```bash
npx tsc && node dist/agent.js "Check audit status of 0x932d..."
```

## Data Sources

- **AuditVault** on Celo Sepolia — 37/37 tests, 100% coverage, Slither clean
- Real-time on-chain data via viem
- Bytecode analysis for basic security patterns

## Warden Integration

This agent is designed to be published on the Warden Agent Hub:
1. Deploy to LangGraph Cloud or self-host
2. Register via Warden Studio with API URL
3. Available to 13M+ Warden users

## Related Projects

| Project | Description | Tests |
|---------|-------------|-------|
| [AuditVault](https://github.com/bigguybobby/audit-vault) | On-chain audit registry | 37/37 |
| [TokenGuard](https://github.com/bigguybobby/token-guard) | Compliance-ready ERC20 | 52/52 |
| [ScrollSentinel](https://github.com/bigguybobby/scroll-sentinel) | Security monitoring | 18/18 |

## License

MIT
