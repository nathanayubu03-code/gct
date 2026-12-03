-- Adresse professionnelle contact@gctrdc.com en adresse principale.
-- L'adresse Gmail reste affichée en second et continue de recevoir les notifications
-- (« Destinataire des notifications » n'est pas modifié).
UPDATE settings SET svalue = 'contact@gctrdc.com', label = 'E-mail principal (professionnel)'
WHERE skey = 'email' AND svalue = 'globalcargotransport@gmail.com';
INSERT OR IGNORE INTO settings (skey, svalue, label, group_name, is_secret)
VALUES ('email_2', 'globalcargotransport@gmail.com', 'E-mail 2 (laisser vide pour le masquer)', 'contact', 0);
