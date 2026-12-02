-- =====================================================================
-- Logo officiel de l'entreprise (fourni le 2 décembre 2026) à la place de la
-- reproduction vectorielle. Ne change rien si un autre logo a déjà été
-- envoyé depuis l'admin (Paramètres > Logo).
-- =====================================================================
UPDATE settings SET svalue = 'assets/img/logo-officiel.webp' WHERE skey = 'logo_path' AND svalue IN ('assets/img/logo.svg', '');
UPDATE settings SET svalue = 'assets/img/favicon.png' WHERE skey = 'favicon_path' AND svalue IN ('assets/img/favicon.svg', '');
