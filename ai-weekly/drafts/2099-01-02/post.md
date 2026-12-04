Three releases this week (hand edit test) that change where my automations can run: a large open-weight model, agents you can re-brief mid-session, and a model built for the device itself.

1) Amazon ships an open-weight 1.1T MoE
Amazon released Ergo, its first open-weight model (1.1T-A55B, Mixture-of-Experts), described as fast and cost-effective.
Another serious self-hosted option, now from a big cloud vendor. I will price it against what I run today before my next build.

2) Gemini API: swap rules mid-chat
The Gemini API now lets you update system instructions and tools mid-conversation, while preserving the prompt cache.
For bots and agents that means changing the brief mid-session instead of restarting the whole chat.

3) Qwen 4 built for on-device
Alibaba's Qwen team released Qwen 4, built for on-device deployment.
Local inference matters when data cannot leave the machine, or when I want an automation that keeps working without an API call.

So what: The pattern is more choice about where a model runs and how much I can change while it runs. I am not switching today - just listing which of my automations need a frontier model, and which would be fine on something smaller and local.

Myth vs reality: Agents do not need a perfect prompt on day one
Myth: an agent needs the perfect system prompt before you start, so most of the work is upfront.
Reality: the brief changes as the work does. Mid-conversation instructions in the Gemini API point the same way. The useful skill is correcting an agent while it runs, not predicting every rule in advance.

If you run AI automations at work, what pushed you to try a smaller or local model - cost, privacy, speed, or something else?

#AI #Automation #MarketingOps #ClaudeCode #ProductOps

Sources:
1) https://charonhub.deeplearning.ai/amazon-launches-open-moe-model-ergo-behind-the-hype-over-anthropics-cryptographic-paper/
2) https://blog.google/innovation-and-ai/technology/developers-tools/gemini-api-mid-conversation-updates/
3) https://huggingface.co/blog/qwen4
