/**
 * Tiny Telegram Bot API client. Every call returns Telegram's JSON reply plus
 * `http` (the status code); it never throws.
 */

const TG_API_ = 'https://api.telegram.org/bot';

function getUpdates_(token, offset) {
  return tg_(token, 'getUpdates', { offset: offset || 0, timeout: 0, limit: 100, allowed_updates: ['message', 'callback_query'] });
}

function tg_(token, method, payload) {
  let res;
  try {
    res = UrlFetchApp.fetch(TG_API_ + token + '/' + method, {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify(payload || {}),
      muteHttpExceptions: true,
    });
  } catch (err) {
    return { ok: false, http: 0, description: 'Network error: ' + (err && err.message ? err.message : err) };
  }
  const code = res.getResponseCode();
  let body;
  try {
    body = JSON.parse(res.getContentText());
  } catch (e) {
    body = { ok: false, description: 'Unexpected reply from Telegram (HTTP ' + code + ')' };
  }
  body.http = code;
  return body;
}

function tgSend_(token, chatId, text, keyboard) {
  const p = { chat_id: chatId, text: text, parse_mode: 'HTML', disable_web_page_preview: true };
  if (keyboard) p.reply_markup = keyboard;
  return tg_(token, 'sendMessage', p);
}

function tgEdit_(token, chatId, messageId, text, keyboard) {
  return tg_(token, 'editMessageText', {
    chat_id: chatId,
    message_id: messageId,
    text: text,
    parse_mode: 'HTML',
    disable_web_page_preview: true,
    reply_markup: keyboard || { inline_keyboard: [] },
  });
}

function tgAnswer_(token, callbackId, text) {
  return tg_(token, 'answerCallbackQuery', { callback_query_id: callbackId, text: text || '' });
}

/** '' (ok) | 'token' | 'blocked' | 'rate' | 'conflict' | 'bad' | 'retry' */
function tgErrorKind_(r) {
  if (r.ok) return '';
  const d = String(r.description || '');
  if (r.http === 401 || r.http === 404) return 'token';
  if (r.http === 403 || /chat not found|bot was blocked|user is deactivated|bot can't initiate/i.test(d)) return 'blocked';
  if (r.http === 429) return 'rate';
  if (r.http === 409) return 'conflict';
  if (r.http === 400) return 'bad';
  return 'retry';
}

/** Telegram's error text, shortened for a cell. */
function tgShortError_(r) {
  const d = String(r.description || 'Unknown error').replace(/^(Bad Request|Forbidden|Unauthorized|Conflict): /, '');
  return clip_(d, 90);
}
