import { describe, expect, it } from 'vitest';
import { buildChatContext, CHAT_LIMITS } from '@/lib/chatContext';
import { chatBody, LIMITS } from '../../supabase/functions/_shared/input';

const talk = (n: number, length = 10) => Array.from({ length: n }, (_, i) => ({
  id: `m${i}`,
  role: i % 2 ? 'assistant' as const : 'user' as const,
  content: `${i} `.padEnd(length, 'x'),
}));

describe('buildChatContext', () => {
  it('лимиты совпадают с серверными', () => {
    expect(CHAT_LIMITS).toEqual({ messages: LIMITS.messages, message: LIMITS.message, totalMessages: LIMITS.totalMessages });
  });

  it.each([[1, 10], [21, 10], [41, 10], [41, 5000]])('%i сообщений по %i знаков сервер принимает, последнее на месте', (n, length) => {
    const messages = buildChatContext(talk(n, length));
    expect(chatBody.safeParse({ messages }).success).toBe(true);
    expect(messages[0].role).toBe('user');
    expect(messages.at(-1)?.content.startsWith(`${n - 1} `)).toBe(true);
  });

  it('тексты ошибок не отправляет', () => {
    const messages = buildChatContext([...talk(1), { id: 'local-error:1', role: 'assistant', content: '❌ Ошибка' }, { ...talk(1)[0], id: 'x' }]);
    expect(messages.map(m => m.role)).toEqual(['user', 'user']);
  });
});
