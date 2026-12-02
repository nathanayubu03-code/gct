-- Retrait demandé par l'entreprise : le bandeau d'information et les départs
-- de démonstration ne s'affichent plus sur le site. Rien n'est supprimé :
-- l'équipe peut les réactiver dans l'admin (Bandeau d'alerte, Départs programmés).
UPDATE alerts SET is_active = 0;
UPDATE departures SET is_published = 0;
