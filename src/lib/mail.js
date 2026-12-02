/**
 * Envoi d'e-mails via Resend (https://resend.com), appelé en arrière-plan
 * pour ne pas ralentir la réponse au visiteur.
 *
 * Configuration (Cloudflare > Worker > Settings > Variables and Secrets) :
 *   RESEND_API_KEY (secret) : clé API Resend
 *   MAIL_FROM (variable)    : expéditeur sur votre domaine vérifié chez Resend,
 *                             ex. « GLOBAL CARGO TRANSPORT <contact@votredomaine.com> »
 * Sans ces deux réglages, aucun e-mail ne part : les demandes restent
 * enregistrées dans la base et visibles dans l'admin.
 */
import { esc } from './html.js';

export function mailConfigured(env) {
  return Boolean(env.RESEND_API_KEY && env.MAIL_FROM);
}

/** Transforme un texte brut en HTML simple et sûr. */
export function textToHtml(text) {
  return `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#0F2233">${esc(text).replace(/\n/g, '<br>')}</div>`;
}

/**
 * Envoie un e-mail. Renvoie true si l'envoi a été accepté.
 * mail = { to, subject, text, replyTo }
 */
export async function sendMail(env, mail) {
  if (!mailConfigured(env)) {
    if (env.APP_ENV === 'dev') console.log(`[e-mail non envoyé, Resend non configuré] À : ${mail.to} | ${mail.subject}\n${mail.text}`);
    return false;
  }
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: env.MAIL_FROM,
        to: [mail.to],
        subject: mail.subject,
        text: mail.text,
        html: textToHtml(mail.text),
        ...(mail.replyTo ? { reply_to: mail.replyTo } : {}),
      }),
    });
    if (!res.ok) console.error('Resend a refusé l\'e-mail :', res.status, await res.text());
    return res.ok;
  } catch (err) {
    console.error('Envoi d\'e-mail impossible :', err);
    return false;
  }
}

/** Lance l'envoi après la réponse (ctx.waitUntil), sans bloquer le visiteur. */
export function sendLater(c, mail) {
  const p = sendMail(c.env, mail);
  if (c.ctx?.waitUntil) c.ctx.waitUntil(p);
  return p;
}
