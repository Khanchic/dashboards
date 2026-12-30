The most useful AI task right now is a boring one: know what runs on your work machines, and what you would do without it.

1) Anthropic removes hidden device check
Anthropic removed a Claude Desktop feature that silently scanned users' devices. One of its engineers had confirmed it.
Hacker News users shared a way to check whether it ran. If Claude Desktop is on a work machine, I would check it and tell the security team.

2) OpenAI details 3 agentic coding modes
Persistent Mode, Skydive and Dots are three new ways to work with coding agents. Latent Space covered best practices with OpenAI's developer experience lead.
There is also an open-source Go alternative to Skydive, about 30 MB. I would try it on one small task first.

3) Dev sentiment on Anthropic hits a low
Latent Space puts developer sentiment toward Anthropic at a new low. Gergely Orosz uninstalled Claude Desktop, and three of the top four Hacker News stories were about the company.
For me it is a vendor risk signal: if automation depends on one model, have a fallback.

So what: I build with Claude Code, so this applies to me too. I would make two lists: which AI tools run on work machines, and which workflows stop if one vendor is out. Then I would write a fallback for the most important one. Dull work, but easier before a problem than after.

Myth vs reality: A working agent can be left alone
Myth: once an agent works, you can stop watching it.
Reality: pages change, inputs change, and an agent can finish a task and still get it wrong. Google DeepMind shared an early assessment of an agent that monitors other AI agents in real time. In a small setup I would start simpler: narrow access, a log of every action, and a human check before anything goes live.

If your main AI tool were gone tomorrow, which workflow would stop first, and what is your fallback?

#AI #AIAgents #Automation #MarketingOps #ProductOps

Sources:
1) https://reddit.com/r/ClaudeAI/comments/1ywd1n6/so_umber_finch_is_gone_but_what_is_glistening
2) https://latent.space/p/openai-agentic-modes
3) https://osano.ai/words/anthropic-is-evil
