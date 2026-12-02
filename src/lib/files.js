/**
 * Fichiers envoyés par les visiteurs (pièce jointe de proforma, CV).
 * Stockés dans un bucket R2 PRIVÉ : ils ne sont jamais servis publiquement,
 * seul l'admin pourra les télécharger (étape 4).
 */

export const MAX_UPLOAD = 5 * 1024 * 1024; // 5 Mo

/** Le stockage de fichiers est-il configuré ? (binding R2 « FILES ») */
export const filesEnabled = (env) => Boolean(env.FILES);

/**
 * Type réel du fichier, lu dans ses premiers octets : on ne fait jamais confiance
 * à l'extension ni au type annoncé par le navigateur.
 */
export function sniffType(bytes) {
  const b = new Uint8Array(bytes.slice(0, 12));
  const ascii = (from, to) => String.fromCharCode(...b.slice(from, to));
  if (ascii(0, 5) === '%PDF-') return { mime: 'application/pdf', ext: 'pdf' };
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { mime: 'image/jpeg', ext: 'jpg' };
  if (b[0] === 0x89 && ascii(1, 4) === 'PNG') return { mime: 'image/png', ext: 'png' };
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return { mime: 'image/webp', ext: 'webp' };
  return null;
}

/**
 * Contrôle un fichier envoyé. Renvoie { ok, error, file, type, bytes }.
 * error : 'too_big', 'bad_type' ou '' si aucun fichier n'a été choisi.
 */
export async function checkUpload(file, allowed) {
  if (!file || typeof file === 'string' || !file.size) return { ok: false, error: '' };
  if (file.size > MAX_UPLOAD) return { ok: false, error: 'too_big' };
  const bytes = await file.arrayBuffer();
  const type = sniffType(bytes);
  if (!type || !allowed.includes(type.ext)) return { ok: false, error: 'bad_type' };
  return { ok: true, error: '', file, type, bytes };
}

/**
 * Enregistre dans R2 sous un nom aléatoire. Renvoie la clé de stockage.
 * opts.inline : fichier affiché dans le navigateur (images publiques) plutôt que téléchargé.
 */
export async function storeUpload(env, folder, checked, opts = {}) {
  const id = [...crypto.getRandomValues(new Uint8Array(16))].map((x) => x.toString(16).padStart(2, '0')).join('');
  const key = `${folder}/${id}.${checked.type.ext}`;
  await env.FILES.put(key, checked.bytes, {
    httpMetadata: { contentType: checked.type.mime, contentDisposition: opts.inline ? 'inline' : 'attachment' },
    customMetadata: { originalName: String(checked.file.name || '').slice(0, 200) },
  });
  return key;
}
