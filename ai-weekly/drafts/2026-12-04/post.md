Three releases this week that change where my automations can run: a large open-weight model, agents you can re-brief mid-session, and managed Claude agents inside AWS.

1) Amazon ships an open-weight 1.1T MoE
Amazon released Ergo, its first open-weight model (1.1T-A55B, Mixture-of-Experts), described as fast and cost-effective.
Another serious self-hosted option, now from a big cloud vendor. I will price it against what I run today before my next build.

2) Gemini API: swap rules mid-chat
The Gemini API now lets you update system instructions and tools mid-conversation, while preserving the prompt cache.
For bots and agents that means changing the brief mid-session instead of restarting the whole chat.

3) Claude agents land on Bedrock
Anthropic's Python SDK v2.16.0 adds support for Claude Managed Agents on Amazon Bedrock, plus an option to run session tool calls concurrently.
For teams whose data already lives in AWS, that puts managed agents inside the cloud account they already use.

So what: The pattern I see is more choice about where a model runs and how much I can change while it runs. I am not switching anything today. I am listing which of my automations really need a frontier model, and where each one should actually run.

Myth vs reality: Agents do not need a perfect prompt on day one
Myth: an agent needs the perfect system prompt before you start, so most of the work is upfront.
Reality: the brief changes as the work does. Mid-conversation instructions in the Gemini API point the same way. The useful skill is correcting an agent while it runs, not predicting every rule in advance.

If you run AI automations at work, what decides where they run - cost, privacy, speed, or the cloud you already use?

#AI #Automation #MarketingOps #ClaudeCode #ProductOps

Sources:
1) https://aboutamazon.com/amazon-ergo
2) https://blog.google/innovation-and-ai/technology/developers-tools/gemini-api-mid-conversation-updates/
3) https://github.com/anthropics/anthropic-sdk-python/releases/tag/v2.16.0
