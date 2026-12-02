-- =====================================================================
-- 1. « Devis » devient « Demande de proforma », avec une demande rapide
--    où le client écrit librement ce qu'il veut transporter.
-- 2. Les textes présentent l'entreprise au service de toute la RDC,
--    sans mise en avant de Goma (l'adresse du siège reste dans les coordonnées).
-- Les remplacements ne touchent que les phrases d'origine : un texte déjà
-- modifié dans l'admin reste tel quel.
-- =====================================================================

-- Demandes rapides
ALTER TABLE quotes ADD COLUMN request_type TEXT NOT NULL DEFAULT 'detaillee';
ALTER TABLE quotes ADD COLUMN quantity_text TEXT NULL;
CREATE INDEX idx_quotes_type ON quotes (request_type);

-- Services : partout en RDC
UPDATE services SET summary_fr = REPLACE(summary_fr, 'depuis Goma vers la RDC et la sous-région', 'partout en RDC') WHERE slug = 'transport-routier';
UPDATE services SET summary_en = REPLACE(summary_en, 'from Goma to the DRC and the region', 'everywhere in the DRC') WHERE slug = 'transport-routier';
UPDATE services SET body_fr = REPLACE(REPLACE(body_fr,
    'pour relier Goma aux ports de l''océan Indien et aux villes de l''intérieur', 'pour relier les ports et les villes de toute la RDC'),
    'la distribution locale à Goma et dans les environs', 'la distribution locale dans les villes où nous opérons'),
  body_en = REPLACE(REPLACE(body_en,
    'the main link between Goma, the Indian Ocean ports and inland towns', 'the main link between ports and towns across the DRC'),
    'local distribution in and around Goma', 'local distribution in the towns where we operate'),
  included_fr = REPLACE(included_fr, 'Distribution locale à Goma', 'Distribution locale en ville'),
  included_en = REPLACE(included_en, 'Local distribution in Goma', 'Local distribution in town')
WHERE slug = 'transport-routier';
UPDATE services SET
  summary_fr = REPLACE(summary_fr, 'via l''aéroport de Goma et les hubs d''Entebbe, Kigali, Nairobi et Addis-Abeba', 'vers les aéroports de toute la RDC et via les hubs régionaux'),
  summary_en = REPLACE(summary_en, 'via Goma airport and the Entebbe, Kigali, Nairobi and Addis Ababa hubs', 'to airports across the DRC and via regional hubs'),
  body_fr = REPLACE(body_fr, 'via l''aéroport international de Goma ou les hubs régionaux', 'vers les aéroports de la RDC (Kinshasa, Lubumbashi, Goma, Kisangani…) ou via les hubs régionaux'),
  body_en = REPLACE(body_en, 'through Goma International Airport or the regional hubs', 'to airports across the DRC (Kinshasa, Lubumbashi, Goma, Kisangani…) or through the regional hubs')
WHERE slug = 'fret-aerien';
UPDATE services SET
  body_fr = REPLACE(body_fr, 'jusqu''à Goma ou toute autre destination finale', 'jusqu''à votre destination finale en RDC'),
  body_en = REPLACE(body_en, 'to Goma or any final destination', 'to your final destination in the DRC'),
  lead_time_fr = REPLACE(lead_time_fr, 'jusqu''à Goma selon le corridor', 'jusqu''à destination selon le corridor et la ville'),
  lead_time_en = REPLACE(lead_time_en, 'to Goma depending on the corridor', 'to destination depending on the corridor and town')
WHERE slug = 'fret-maritime';

-- Étapes des services : « demande de devis » devient « demande de proforma »
UPDATE services SET steps_fr = REPLACE(REPLACE(steps_fr, 'demande de devis', 'demande de proforma'), 'Demande de devis', 'Demande de proforma')
WHERE steps_fr LIKE '%emande de devis%';
UPDATE corridors SET lead_time_fr = 'Sur demande de proforma' WHERE lead_time_fr = 'Sur devis';

-- Page « Notre histoire »
UPDATE pages SET
  body_fr = REPLACE(REPLACE(body_fr,
    'basée à Goma, dans le quartier Himbi. Depuis le Nord-Kivu, nous organisons', 'qui organise'),
    'vers toute la RDC et la sous-région des Grands Lacs', 'partout en RDC'),
  body_en = REPLACE(REPLACE(body_en,
    'based in Goma (Himbi). From North Kivu, we move', 'moving'),
    'across the DRC and the Great Lakes region', 'everywhere in the DRC')
WHERE slug = 'a-propos-histoire';

-- FAQ
UPDATE faq SET question_fr = 'Combien de temps pour recevoir une proforma ?' WHERE question_fr = 'Combien de temps pour recevoir un devis ?';
UPDATE faq SET answer_fr = REPLACE(answer_fr, 'Le devis définitif tient compte', 'La proforma définitive tient compte') WHERE answer_fr LIKE '%Le devis définitif%';

-- Article de démonstration « Lancement de notre site web »
UPDATE posts SET
  excerpt_fr = REPLACE(excerpt_fr, 'Demandez un devis', 'Demandez une proforma'),
  body_fr = REPLACE(REPLACE(body_fr, 'demander un devis', 'demander une proforma'), 'Votre demande de devis', 'Votre demande de proforma')
WHERE slug = 'lancement-du-site-web';

-- Pages juridiques
UPDATE pages SET body_fr = REPLACE(REPLACE(REPLACE(REPLACE(body_fr,
    'Demande de devis :', 'Demande de proforma :'),
    'établir des devis', 'établir des proformas'),
    'Demandes de devis et messages', 'Demandes de proforma et messages'),
    'une demande de devis en cours', 'une demande de proforma en cours')
WHERE slug = 'confidentialite';
UPDATE pages SET body_fr = REPLACE(REPLACE(body_fr,
    '<h2>2. Devis et commande</h2>', '<h2>2. Proforma et commande</h2>'),
    'Seul le devis écrit, accepté par le Client, engage les parties. Le devis est valable 15 jours sauf mention contraire.',
    'Seule la facture proforma écrite, acceptée par le Client, engage les parties. Elle est valable 15 jours sauf mention contraire.')
WHERE slug = 'conditions-generales';

-- Départs et bandeau de démonstration : trajets répartis dans tout le pays
UPDATE departures SET origin = 'Matadi', destination = 'Kinshasa' WHERE origin = 'Kampala' AND destination = 'Goma' AND kind_fr = 'Convoi groupage';
UPDATE departures SET origin = 'Lubumbashi', destination = 'Kolwezi' WHERE origin = 'Mombasa' AND destination = 'Goma' AND kind_fr = 'Convoi camion complet';
UPDATE alerts SET
  message_fr = REPLACE(message_fr, 'groupage Kampala-Goma', 'groupage Matadi-Kinshasa'),
  message_en = REPLACE(message_en, 'New Kampala-Goma groupage', 'New Matadi-Kinshasa groupage')
WHERE message_fr LIKE '%Kampala-Goma%';
