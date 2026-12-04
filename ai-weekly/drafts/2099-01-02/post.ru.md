На этой неделе выйдет три релиза, которые изменят то, где может работать моя автоматизация: большая модель с открытым весом, агенты, которых вы можете повторно проинструктировать в середине сеанса, и управляемые агенты Claude внутри AWS.

1) Amazon ships an open-weight 1.1T MoE
Amazon released Ergo, its first open-weight model (1.1T-A55B, Mixture-of-Experts), described as fast and cost-effective.
Another serious self-hosted option, now from a big cloud vendor. I will price it against what I run today before my next build.

2) Gemini API: правила обмена в середине чата
API Gemini теперь позволяет обновлять системные инструкции и инструменты во время разговора, сохраняя при этом кэш подсказок.
Для ботов и агентов это означает изменение краткого сеанса в середине сеанса вместо перезапуска всего чата.

3) Claude agents land on Bedrock
Anthropic's Python SDK v2.16.0 adds support for Claude Managed Agents on Amazon Bedrock, plus an option to run session tool calls concurrently.
For teams whose data already lives in AWS, that puts managed agents inside the cloud account they already use.

И что: шаблон, который я вижу, заключается в большем выборе того, где работает модель и сколько я могу изменить во время ее работы. Сегодня я ничего не переключаю. Я перечисляю, какие из моих средств автоматизации действительно нуждаются в передовой модели и где на самом деле должна работать каждая из них.

Myth vs reality: Agents do not need a perfect prompt on day one
Myth: an agent needs the perfect system prompt before you start, so most of the work is upfront.
Reality: the brief changes as the work does. Mid-conversation instructions in the Gemini API point the same way. The useful skill is correcting an agent while it runs, not predicting every rule in advance.

Если вы используете на работе средства автоматизации искусственного интеллекта, что решает, где они будут работать: стоимость, конфиденциальность, скорость или облако, которое вы уже используете?

#AI #Automation #MarketingOps #ClaudeCode #ProductOps

Источники:
1) https://aboutamazon.com/amazon-ergo
2) https://blog.google/innovation-and-ai/technology/developers-tools/gemini-api-mid-conversation-updates/
3) https://github.com/anthropics/anthropic-sdk-python/releases/tag/v2.16.0
