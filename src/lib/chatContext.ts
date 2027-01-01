// Сколько переписки уходит модели. Сервер отклоняет запрос целиком, если больше:
// LIMITS в supabase/functions/_shared/input.ts. Совпадение проверяет chatContext.test.ts.
export const CHAT_LIMITS = { messages: 20, message: 2000, totalMessages: 12000 } as const;

type ChatMessage = { id: string; role: 'user' | 'assistant'; content: string };

// Последние сообщения в пределах лимитов. Тексты ошибок («❌ …») модели не нужны.
// Начинаем с сообщения пользователя: Claude не принимает диалог, начатый ассистентом.
export function buildChatContext(messages: ChatMessage[]): { role: 'user' | 'assistant'; content: string }[] {
  const context: { role: 'user' | 'assistant'; content: string }[] = [];
  let total = 0;

  for (const message of messages.filter(m => !m.id.startsWith('local-error:')).reverse()) {
    const content = message.content.slice(0, CHAT_LIMITS.message);
    total += content.length;
    if (context.length === CHAT_LIMITS.messages || total > CHAT_LIMITS.totalMessages) break;
    context.unshift({ role: message.role, content });
  }

  return context.slice(Math.max(0, context.findIndex(m => m.role === 'user')));
}
