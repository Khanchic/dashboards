На этой неделе выйдет три релиза, которые изменят то, где может работать моя автоматизация: большая модель с открытым весом, агенты, которых вы можете повторно проинструктировать в середине сеанса, и модель, созданная для самого устройства.

1) Amazon ships an open-weight 1.1T MoE
Amazon released Ergo, its first open-weight model (1.1T-A55B, Mixture-of-Experts), described as fast and cost-effective.
Another serious self-hosted option, now from a big cloud vendor. I will price it against what I run today before my next build.

2) Gemini API: правила обмена в середине чата
API Gemini теперь позволяет обновлять системные инструкции и инструменты во время разговора, сохраняя при этом кэш подсказок.
Для ботов и агентов это означает изменение краткого сеанса в середине сеанса вместо перезапуска всего чата.

3) Qwen 4 built for on-device
Alibaba's Qwen team released Qwen 4, built for on-device deployment.
Local inference matters when data cannot leave the machine, or when I want an automation that keeps working without an API call.

И что: в шаблоне больше выбора относительно того, где работает модель и сколько я могу изменить во время ее работы. Сегодня я не переключаюсь — просто перечисляю, какие из моих средств автоматизации нуждаются в передовой модели, а какие подойдут для чего-то меньшего и локального.

Myth vs reality: Agents do not need a perfect prompt on day one
Myth: an agent needs the perfect system prompt before you start, so most of the work is upfront.
Reality: the brief changes as the work does. Mid-conversation instructions in the Gemini API point the same way. The useful skill is correcting an agent while it runs, not predicting every rule in advance.

Если вы используете автоматизацию искусственного интеллекта на работе, что подтолкнуло вас попробовать меньшую или локальную модель — стоимость, конфиденциальность, скорость или что-то еще?

#AI #Automation #MarketingOps #ClaudeCode #ProductOps

Источники:
1) https://charonhub.deeplearning.ai/amazon-launches-open-moe-model-ergo-behind-the-hype-over-anthropics-cryptographic-paper/
2) https://blog.google/innovation-and-ai/technology/developers-tools/gemini-api-mid-conversation-updates/
3) https://huggingface.co/blog/qwen4
