/**
 * Modules de l'admin et rôles autorisés.
 * Chaque page vérifie le rôle CÔTÉ SERVEUR (requireRole) : masquer un lien
 * dans le menu ne suffit jamais.
 *
 * Rôles : super_admin (tout), operations, commercial, editeur.
 */
export const MODULES = [
  // [clé, libellé, icône, chemin, rôles (super_admin a toujours accès), groupe]
  ['dashboard', 'Tableau de bord', 'home', '/admin', ['operations', 'commercial', 'editeur'], 'Pilotage'],
  ['devis', 'Demandes de proforma', 'calculator', '/admin/devis', ['commercial'], 'Clients'],
  ['messages', 'Messages', 'mail', '/admin/messages', ['commercial'], 'Clients'],
  ['expeditions', 'Expéditions', 'truck', '/admin/expeditions', ['operations'], 'Opérations'],
  ['departs', 'Départs programmés', 'calendar', '/admin/departs', ['operations'], 'Opérations'],
  ['corridors', 'Corridors', 'route', '/admin/corridors', ['operations'], 'Opérations'],
  ['tarifs', 'Grille tarifaire', 'customs', '/admin/tarifs', ['commercial'], 'Opérations'],
  ['alertes', 'Bandeau d\'alerte', 'alert', '/admin/alertes', ['operations', 'editeur'], 'Opérations'],
  ['actualites', 'Actualités', 'file', '/admin/actualites', ['editeur'], 'Contenus'],
  ['evenements', 'Événements', 'calendar', '/admin/evenements', ['editeur'], 'Contenus'],
  ['services', 'Services', 'parcel', '/admin/services', ['editeur'], 'Contenus'],
  ['pages', 'Pages et contenus', 'file', '/admin/pages', ['editeur'], 'Contenus'],
  ['medias', 'Médiathèque', 'eye', '/admin/medias', ['editeur'], 'Contenus'],
  ['carrieres', 'Carrières', 'users', '/admin/carrieres', ['editeur'], 'Contenus'],
  ['temoignages', 'Témoignages', 'quote', '/admin/temoignages', ['editeur'], 'Contenus'],
  ['partenaires', 'Partenaires', 'handshake', '/admin/partenaires', ['editeur'], 'Contenus'],
  ['newsletter', 'Lettre d\'information', 'mail', '/admin/newsletter', ['editeur', 'commercial'], 'Contenus'],
  ['parametres', 'Paramètres', 'customs', '/admin/parametres', [], 'Administration'],
  ['utilisateurs', 'Utilisateurs', 'users', '/admin/utilisateurs', [], 'Administration'],
  ['corbeille', 'Corbeille', 'close', '/admin/corbeille', ['editeur', 'operations', 'commercial'], 'Administration'],
  ['journal', 'Journal d\'activité', 'eye', '/admin/journal', [], 'Administration'],
  ['sauvegarde', 'Sauvegarde', 'download', '/admin/sauvegarde', [], 'Administration'],
];

export const moduleByKey = Object.fromEntries(MODULES.map((m) => [m[0], m]));

/** L'utilisateur a-t-il accès à ce module ? */
export function can(user, key) {
  if (!user) return false;
  if (user.role === 'super_admin') return true;
  const m = moduleByKey[key];
  return Boolean(m && m[4].includes(user.role));
}
