-- =====================================================================
-- GLOBAL CARGO TRANSPORT SARL : données initiales et de démonstration
-- À importer APRÈS install.sql.
-- Les valeurs non confirmées par l'entreprise portent is_confirmed = 0 :
-- l'admin les signale comme « valeur de démonstration ».
-- =====================================================================

-- ---------------------------------------------------------------------
-- Rôles
-- ---------------------------------------------------------------------
INSERT INTO roles (id, slug, name, description) VALUES
(1, 'super_admin', 'Super administrateur', 'Accès total'),
(2, 'operations',  'Responsable des opérations', 'Expéditions, départs, corridors'),
(3, 'commercial',  'Commercial', 'Devis, messages, clients'),
(4, 'editeur',     'Éditeur', 'Actualités, événements, galerie, pages');

-- ---------------------------------------------------------------------
-- Paramètres (données réelles de l'entreprise)
-- ---------------------------------------------------------------------
INSERT INTO settings (skey, svalue, label, group_name, is_secret) VALUES
('site_name',       'GLOBAL CARGO TRANSPORT SARL', 'Nom officiel', 'identite', 0),
('site_short_name', 'GLOBAL CARGO TRANSPORT', 'Nom court', 'identite', 0),
('slogan',          'WE CAN CARRY THE WORLD', 'Slogan', 'identite', 0),
('logo_path',       'assets/img/logo.svg', 'Logo', 'identite', 0),
('favicon_path',    'assets/img/favicon.svg', 'Favicon', 'identite', 0),
('og_image',        'assets/img/og-default.jpg', 'Image de partage par défaut', 'identite', 0),
('address',         '25 Av de Goma, c/ne de Goma, Q/Himbi, Nord-Kivu, RDC', 'Adresse', 'contact', 0),
('city',            'Goma', 'Ville', 'contact', 0),
('email',           'globalcargotransport@gmail.com', 'E-mail principal', 'contact', 0),
('phone_1',         '+243810750453', 'Téléphone 1 (principal)', 'contact', 0),
('phone_2',         '+243991712645', 'Téléphone 2', 'contact', 0),
('phone_3',         '+243853108731', 'Téléphone 3', 'contact', 0),
('whatsapp',        '+243810750453', 'Numéro WhatsApp', 'contact', 0),
('hours_fr',        'Lun-Ven 8h00-17h00, Sam 8h00-13h00', 'Horaires (FR)', 'contact', 0),
('hours_en',        'Mon-Fri 8:00am-5:00pm, Sat 8:00am-1:00pm', 'Horaires (EN)', 'contact', 0),
('hours_sw',        'Jumatatu-Ijumaa 8:00-17:00, Jumamosi 8:00-13:00', 'Horaires (SW)', 'contact', 0),
('hours_confirmed', '0', 'Horaires confirmés', 'contact', 0),
('rccm',            '14-A-00745', 'RCCM', 'legal', 0),
('id_nat',          '19-G4701-N75993T', 'ID. Nat', 'legal', 0),
('tax_number',      'A1613177R', 'N° Impôt', 'legal', 0),
('bank_1_name',     'Access Bank', 'Banque 1', 'banque', 0),
('bank_1_account',  '00021-00200-21005897701-58', 'Compte banque 1', 'banque', 0),
('bank_2_name',     'TMB', 'Banque 2', 'banque', 0),
('bank_2_account',  '00017-1272-2354109-0034', 'Compte banque 2', 'banque', 0),
('social_facebook', '', 'Facebook', 'reseaux', 0),
('social_linkedin', '', 'LinkedIn', 'reseaux', 0),
('social_instagram','', 'Instagram', 'reseaux', 0),
('social_x',        '', 'X (Twitter)', 'reseaux', 0),
('social_youtube',  '', 'YouTube', 'reseaux', 0),
('social_tiktok',   '', 'TikTok', 'reseaux', 0),
('map_lat',         '-1.6720', 'Latitude carte', 'carte', 0),
('map_lng',         '29.2150', 'Longitude carte', 'carte', 0),
('map_zoom',        '15', 'Zoom carte', 'carte', 0),
('mail_from',       'globalcargotransport@gmail.com', 'Adresse d''expédition', 'email', 0),
('mail_to',         'globalcargotransport@gmail.com', 'Destinataire des notifications', 'email', 0),
('resend_enabled',  '0', 'Envoi des accusés de réception (Resend)', 'email', 0),
('languages_active','fr,en,sw', 'Langues actives', 'general', 0),
('maintenance_mode','0', 'Mode maintenance', 'general', 0),
('hero_image',      '', 'Image du hero (WebP)', 'accueil', 0),
('hero_video',      '', 'Vidéo du hero (MP4 léger)', 'accueil', 0),
('show_unconfirmed_figures', '1', 'Afficher les chiffres non confirmés', 'accueil', 0),
('tariff_estimate_enabled', '0', 'Afficher l''estimation tarifaire', 'tarifs', 0),
('usd_cdf_rate',    '2850', 'Taux USD vers CDF', 'tarifs', 0),
('vol_coef_air',    '6000', 'Diviseur volumétrique aérien (cm³/kg)', 'tarifs', 0),
('vol_coef_road',   '333', 'Équivalence routière (kg par m³)', 'tarifs', 0),
('vol_coef_sea',    '1000', 'Équivalence maritime (kg par m³)', 'tarifs', 0),
('last_backup_at',  '', 'Dernière sauvegarde', 'systeme', 0);

-- ---------------------------------------------------------------------
-- Services : 6 actifs, les autres désactivés en attendant confirmation
-- Lignes des champs audience/included/steps/documents séparées par ' || char(10) || '
-- ---------------------------------------------------------------------
INSERT INTO services (id, slug, mode, icon, title_fr, title_en, title_sw, summary_fr, summary_en, body_fr, audience_fr, included_fr, steps_fr, documents_fr, lead_time_fr, lead_time_en, sort_order, is_active, show_on_home) VALUES
(1, 'transport-routier', 'road', 'truck', 'Transport routier', 'Road freight', 'Usafirishaji kwa barabara',
 'Camion complet, groupage, convois réguliers et charges lourdes depuis Goma vers la RDC et la sous-région.',
 'Full truckloads, groupage, regular convoys and heavy loads from Goma to the DRC and the region.',
 '<p>Le transport routier reste le premier mode pour relier Goma aux ports de l''océan Indien et aux villes de l''intérieur. Nous organisons des camions complets (FTL), du groupage (LTL) pour les petites cargaisons, des convois réguliers et le transport de charges lourdes ou hors gabarit.</p><p>Nous assurons aussi la distribution locale à Goma et dans les environs.</p>',
 'Commerçants et importateurs' || char(10) || 'Entreprises minières et agricoles' || char(10) || 'ONG et agences humanitaires' || char(10) || 'Particuliers',
 'Camion complet (FTL) ou groupage (LTL)' || char(10) || 'Plateaux et porte-conteneurs' || char(10) || 'Charges lourdes et hors gabarit' || char(10) || 'Distribution locale à Goma' || char(10) || 'Suivi de l''expédition par numéro',
 'Vous envoyez votre demande de devis' || char(10) || 'Nous confirmons le prix, la date et le type de camion' || char(10) || 'Enlèvement chez vous ou dépôt à notre entrepôt' || char(10) || 'Transport, passage des frontières et suivi' || char(10) || 'Livraison et confirmation de réception',
 'Facture commerciale' || char(10) || 'Liste de colisage' || char(10) || 'Lettre de voiture (CMR) préparée par nos soins' || char(10) || 'Documents douaniers si passage de frontière',
 'Mombasa-Goma : environ 7 à 12 jours. Dar es Salaam-Goma : environ 8 à 14 jours. Selon frontières et saison.',
 'Mombasa-Goma: about 7 to 12 days. Dar es Salaam-Goma: about 8 to 14 days. Depends on borders and season.',
 10, 1, 1),
(2, 'fret-aerien', 'air', 'plane', 'Fret aérien', 'Air freight', 'Usafirishaji kwa ndege',
 'Envois express et marchandises sensibles via l''aéroport de Goma et les hubs d''Entebbe, Kigali, Nairobi et Addis-Abeba.',
 'Express and sensitive shipments via Goma airport and the Entebbe, Kigali, Nairobi and Addis Ababa hubs.',
 '<p>Quand le délai compte, nous organisons vos expéditions par avion via l''aéroport international de Goma ou les hubs régionaux (Entebbe, Kigali, Nairobi, Addis-Abeba), avec pré et post-acheminement par la route.</p><p>Nous prenons en charge les envois express, les marchandises périssables et sensibles, et la coordination avec les compagnies aériennes.</p>',
 'Entreprises pressées' || char(10) || 'Secteur santé et pharmaceutique' || char(10) || 'ONG et agences' || char(10) || 'Pièces détachées urgentes',
 'Réservation auprès des compagnies' || char(10) || 'Lettre de transport aérien (LTA/AWB)' || char(10) || 'Emballage adapté si besoin' || char(10) || 'Dédouanement à l''arrivée' || char(10) || 'Livraison finale',
 'Demande de devis avec poids et dimensions' || char(10) || 'Calcul du poids taxable et réservation' || char(10) || 'Dépôt ou enlèvement de la marchandise' || char(10) || 'Vol et suivi' || char(10) || 'Dédouanement et livraison',
 'Facture commerciale' || char(10) || 'Liste de colisage' || char(10) || 'Fiche de données de sécurité pour les produits sensibles' || char(10) || 'Autorisations spécifiques selon la marchandise',
 'Environ 2 à 6 jours selon l''origine et les correspondances.',
 'About 2 to 6 days depending on origin and connections.',
 20, 1, 1),
(3, 'fret-maritime', 'sea', 'ship', 'Fret maritime', 'Sea freight', 'Usafirishaji kwa meli',
 'Conteneurs complets et groupage depuis les ports de Mombasa, Dar es Salaam et Matadi, jusqu''à destination finale.',
 'Full containers and groupage from Mombasa, Dar es Salaam and Matadi ports to final destination.',
 '<p>Nous prenons en charge vos conteneurs complets (FCL 20 et 40 pieds) et vos marchandises en groupage (LCL) aux ports de Mombasa, Dar es Salaam et Matadi, puis nous organisons le post-acheminement jusqu''à Goma ou toute autre destination finale.</p>',
 'Importateurs et grossistes' || char(10) || 'Projets miniers et BTP' || char(10) || 'ONG et agences',
 'Réception au port' || char(10) || 'Formalités portuaires et de transit' || char(10) || 'Post-acheminement par route' || char(10) || 'Restitution du conteneur vide' || char(10) || 'Suivi de bout en bout',
 'Vous nous transmettez le connaissement (B/L)' || char(10) || 'Nous préparons le transit et l''enlèvement au port' || char(10) || 'Transport routier jusqu''à destination' || char(10) || 'Dédouanement à l''entrée en RDC' || char(10) || 'Livraison et restitution du conteneur',
 'Connaissement (B/L)' || char(10) || 'Facture commerciale' || char(10) || 'Liste de colisage' || char(10) || 'Certificat d''origine' || char(10) || 'Documents de conformité exigés',
 'Après arrivée au port : environ 10 à 20 jours jusqu''à Goma selon le corridor.',
 'After port arrival: about 10 to 20 days to Goma depending on the corridor.',
 30, 1, 1),
(4, 'transport-lacustre-fluvial', 'lake', 'boat', 'Transport lacustre et fluvial', 'Lake and river transport', 'Usafirishaji kwa ziwa na mto',
 'Traversées sur le lac Kivu entre Goma, Bukavu et les localités riveraines, et acheminement sur le fleuve Congo selon disponibilité.',
 'Lake Kivu crossings between Goma, Bukavu and lakeside towns, and Congo River shipping subject to availability.',
 '<p>Le lac Kivu relie Goma à Bukavu et aux localités riveraines. Nous organisons le chargement, la traversée et la livraison de vos marchandises.</p><p>Sur le fleuve Congo (Kisangani, Kinshasa), nous proposons l''acheminement selon la disponibilité des barges.</p>',
 'Commerçants Goma-Bukavu' || char(10) || 'Projets dans les localités riveraines' || char(10) || 'ONG',
 'Réservation de place sur le bateau' || char(10) || 'Manutention au port' || char(10) || 'Traversée et déchargement' || char(10) || 'Livraison finale',
 'Demande de devis' || char(10) || 'Réservation sur un départ programmé' || char(10) || 'Dépôt avant la date limite' || char(10) || 'Traversée' || char(10) || 'Livraison',
 'Liste de colisage' || char(10) || 'Pièce d''identité ou documents de la société',
 'Goma-Bukavu : en général dans la journée selon le départ.',
 'Goma-Bukavu: usually same day depending on departure.',
 40, 1, 1),
(5, 'dedouanement-transit', 'customs', 'customs', 'Dédouanement et transit', 'Customs clearance and forwarding', 'Uondoaji wa forodha',
 'Formalités à l''import, à l''export et en transit, préparation et suivi des dossiers auprès des services compétents.',
 'Import, export and transit formalities, file preparation and follow-up with the relevant authorities.',
 '<p>Nous préparons et suivons vos dossiers de dédouanement à l''import, à l''export et en transit auprès de la douane, du contrôle de conformité et des autres services présents aux frontières. Nous vous conseillons sur les documents à réunir avant l''expédition pour éviter les blocages.</p>',
 'Importateurs et exportateurs' || char(10) || 'Entreprises minières' || char(10) || 'ONG avec régimes particuliers' || char(10) || 'Particuliers',
 'Vérification des documents avant expédition' || char(10) || 'Déclaration en douane' || char(10) || 'Suivi auprès des services compétents' || char(10) || 'Conseil sur les régimes douaniers',
 'Vous nous envoyez vos documents' || char(10) || 'Nous vérifions et complétons le dossier' || char(10) || 'Dépôt de la déclaration' || char(10) || 'Suivi jusqu''à la mainlevée' || char(10) || 'Livraison ou remise des documents',
 'Facture commerciale' || char(10) || 'Liste de colisage' || char(10) || 'Titre de transport (B/L, LTA ou CMR)' || char(10) || 'Certificat d''origine' || char(10) || 'Licences ou autorisations spécifiques selon la marchandise',
 'Variable selon le dossier : quelques jours si le dossier est complet.',
 'Varies by file: a few days when documents are complete.',
 50, 1, 1),
(6, 'entreposage-distribution', 'warehouse', 'warehouse', 'Entreposage et distribution', 'Warehousing and distribution', 'Uhifadhi na usambazaji',
 'Stockage sécurisé, réception, inventaire, préparation de commandes et livraison du dernier kilomètre.',
 'Secure storage, receiving, inventory, order picking and last-mile delivery.',
 '<p>Nous recevons, stockons et préparons vos marchandises, puis nous les livrons à vos clients ou à vos sites. Le cross-docking permet de recharger rapidement une cargaison sans stockage long.</p>',
 'Importateurs et distributeurs' || char(10) || 'ONG avec stocks de matériel' || char(10) || 'Entreprises en attente de dédouanement',
 'Réception et contrôle' || char(10) || 'Stockage sécurisé' || char(10) || 'Inventaire' || char(10) || 'Cross-docking' || char(10) || 'Préparation de commandes' || char(10) || 'Livraison du dernier kilomètre',
 'Demande de devis avec volume et durée' || char(10) || 'Réception et contrôle de la marchandise' || char(10) || 'Stockage et inventaire' || char(10) || 'Sorties sur demande' || char(10) || 'Livraison',
 'Liste de colisage' || char(10) || 'Bon de livraison ou documents d''entrée',
 'Selon vos besoins.', 'As required.',
 60, 1, 1),
(7, 'transport-ferroviaire-intermodal', 'rail', 'train', 'Transport ferroviaire et intermodal', 'Rail and intermodal transport', 'Usafirishaji kwa reli',
 'Combinaisons rail et route sur les corridors où c''est pertinent.', 'Rail and road combinations where relevant.',
 '<p>Service à confirmer par l''entreprise avant activation.</p>', NULL, NULL, NULL, NULL, NULL, NULL, 70, 0, 1),
(8, 'groupage-consolidation', 'road', 'parcel', 'Groupage et consolidation', 'Groupage and consolidation', 'Ujumuishaji wa mizigo',
 'Regroupement des petites cargaisons de plusieurs clients pour réduire les coûts.', 'Combining small shipments from several clients to cut costs.',
 '<p>Service à confirmer par l''entreprise avant activation.</p>', NULL, NULL, NULL, NULL, NULL, NULL, 80, 0, 0),
(9, 'logistique-projets-humanitaire', 'other', 'container', 'Logistique de projets et humanitaire', 'Project and humanitarian logistics', 'Usafirishaji wa miradi',
 'Cargaisons pour ONG et agences, matériel de projets miniers et de BTP, planification et escorte.', 'Cargo for NGOs and agencies, mining and construction equipment, planning and escort.',
 '<p>Service à confirmer par l''entreprise avant activation.</p>', NULL, NULL, NULL, NULL, NULL, NULL, 90, 0, 0),
(10, 'demenagement', 'other', 'moving', 'Déménagement', 'Removals', 'Kuhama',
 'Déménagement de particuliers, de bureaux et d''expatriés, avec emballage et inventaire.', 'Household, office and expatriate moves with packing and inventory.',
 '<p>Service à confirmer par l''entreprise avant activation.</p>', NULL, NULL, NULL, NULL, NULL, NULL, 100, 0, 1),
(11, 'transport-vehicules', 'road', 'car', 'Transport de véhicules', 'Vehicle transport', 'Usafirishaji wa magari',
 'Acheminement de véhicules depuis les ports et les pays voisins.', 'Vehicle shipping from ports and neighbouring countries.',
 '<p>Service à confirmer par l''entreprise avant activation.</p>', NULL, NULL, NULL, NULL, NULL, NULL, 110, 0, 0),
(12, 'messagerie-colis', 'road', 'parcel', 'Messagerie et colis', 'Courier and parcels', 'Vifurushi',
 'Envoi de petits colis et de documents.', 'Small parcels and documents.',
 '<p>Service à confirmer par l''entreprise avant activation.</p>', NULL, NULL, NULL, NULL, NULL, NULL, 120, 0, 0),
(13, 'assurance-marchandises', 'other', 'shield', 'Assurance des marchandises', 'Cargo insurance', 'Bima ya mizigo',
 'Assurance ad valorem en partenariat avec un assureur agréé.', 'Ad valorem cover with a licensed insurer.',
 '<p>Service à confirmer par l''entreprise avant activation : nom de l''assureur partenaire requis.</p>', NULL, NULL, NULL, NULL, NULL, NULL, 130, 0, 0),
(14, 'location-camions', 'road', 'truck', 'Location de camions avec chauffeur', 'Truck hire with driver', 'Kukodisha malori',
 'Camions avec chauffeur pour vos opérations ponctuelles ou régulières.', 'Trucks with drivers for one-off or regular operations.',
 '<p>Service à confirmer par l''entreprise avant activation.</p>', NULL, NULL, NULL, NULL, NULL, NULL, 140, 0, 0),
(15, 'conseil-organisation', 'other', 'route', 'Conseil et organisation de transport', 'Transport consulting', 'Ushauri wa usafirishaji',
 'Choix du mode, optimisation des coûts et planification de vos opérations.', 'Mode selection, cost optimisation and planning.',
 '<p>Service à confirmer par l''entreprise avant activation.</p>', NULL, NULL, NULL, NULL, NULL, NULL, 150, 0, 0);

INSERT INTO service_faq (service_id, question_fr, question_en, answer_fr, answer_en, sort_order) VALUES
(1, 'Puis-je envoyer moins d''un camion complet ?', 'Can I ship less than a full truck?', 'Oui. Le groupage (LTL) permet de partager un camion avec d''autres clients. Vous payez selon le poids ou le volume de votre marchandise.', 'Yes. Groupage (LTL) lets you share a truck with other clients. You pay according to weight or volume.', 1),
(1, 'Comment suivre mon camion ?', 'How do I track my truck?', 'Chaque expédition reçoit un numéro GCT. Saisissez-le sur la page Suivi pour voir les étapes.', 'Each shipment gets a GCT number. Enter it on the Tracking page to see each step.', 2),
(2, 'Comment est calculé le prix d''un envoi aérien ?', 'How is air freight priced?', 'Le prix dépend du poids taxable : le plus grand entre le poids réel et le poids volumétrique (L × l × H en cm / 6000).', 'Price depends on chargeable weight: the greater of actual weight and volumetric weight (L × W × H in cm / 6000).', 1),
(3, 'Quelle différence entre FCL et LCL ?', 'What is the difference between FCL and LCL?', 'FCL : vous louez un conteneur entier. LCL : votre marchandise partage un conteneur avec d''autres, vous payez au mètre cube.', 'FCL: you book a whole container. LCL: your goods share a container, you pay per cubic metre.', 1),
(5, 'Quels documents préparer avant l''expédition ?', 'Which documents should I prepare?', 'Au minimum la facture commerciale, la liste de colisage et le titre de transport. Envoyez-nous vos documents avant le départ, nous les vérifions gratuitement.', 'At minimum the commercial invoice, packing list and transport document. Send them before departure and we check them for free.', 1);

-- ---------------------------------------------------------------------
-- Pages éditables (textes de départ à faire valider)
-- ---------------------------------------------------------------------
INSERT INTO pages (slug, title_fr, title_en, body_fr, body_en, needs_validation) VALUES
('a-propos-histoire', 'Notre histoire', 'Our story',
 '<p>GLOBAL CARGO TRANSPORT SARL est une entreprise de transport et de transit basée à Goma, dans le quartier Himbi. Depuis le Nord-Kivu, nous organisons l''acheminement des marchandises par la route, l''air, la mer, le lac et le fleuve, vers toute la RDC et la sous-région des Grands Lacs.</p><p>[Texte de départ à compléter par l''entreprise : année de création, étapes clés, fondateurs.]</p>',
 '<p>GLOBAL CARGO TRANSPORT SARL is a transport and freight forwarding company based in Goma (Himbi). From North Kivu, we move goods by road, air, sea, lake and river across the DRC and the Great Lakes region.</p>', 1),
('a-propos-mission', 'Mission', 'Mission',
 '<p>Acheminer les marchandises de nos clients en sécurité, dans les délais annoncés, avec des formalités maîtrisées et une information claire à chaque étape.</p>',
 '<p>Deliver our clients'' goods safely, on time, with formalities under control and clear information at every step.</p>', 1),
('a-propos-vision', 'Vision', 'Vision',
 '<p>Devenir le partenaire logistique de référence à l''est de la RDC pour relier la région aux marchés d''Afrique de l''Est et du monde.</p>',
 '<p>Become the reference logistics partner in eastern DRC, linking the region to East African and world markets.</p>', 1),
('a-propos-valeurs', 'Valeurs', 'Values',
 '<ul><li>Fiabilité : nous tenons nos engagements.</li><li>Sécurité : nous protégeons le fret qui nous est confié.</li><li>Transparence : nos prix, nos comptes et nos mentions légales sont publics.</li><li>Proximité : nous connaissons le terrain et nous répondons vite.</li></ul>',
 NULL, 1),
('mot-du-gerant', 'Mot du gérant', 'A word from the manager',
 '<p>[Texte du gérant à fournir par l''entreprise.]</p>', NULL, 1),
('agrements', 'Agréments et autorisations', 'Licences and authorisations',
 '<p>[Liste à fournir par l''entreprise : agrément de commissionnaire en douane, autorisations de transport, police d''assurance. Ne rien publier sans document justificatif.]</p>', NULL, 1),
('engagements', 'Qualité, sécurité et environnement', 'Quality, safety and environment',
 '<p>[Engagements à rédiger avec l''entreprise : entretien des véhicules, formation des chauffeurs, sécurisation du fret, réduction de la consommation de carburant.]</p>', NULL, 1);

-- ---------------------------------------------------------------------
-- Chiffres clés : valeurs de démonstration à confirmer
-- ---------------------------------------------------------------------
INSERT INTO key_figures (label_fr, label_en, label_sw, value, suffix, icon, sort_order, is_confirmed) VALUES
('années d''expérience', 'years of experience', 'miaka ya uzoefu', 10, '+', 'clock', 1, 0),
('tonnes transportées', 'tonnes shipped', 'tani zilizosafirishwa', 5000, '+', 'container', 2, 0),
('clients servis', 'clients served', 'wateja', 300, '+', 'users', 3, 0),
('corridors couverts', 'corridors covered', 'njia', 6, '', 'route', 4, 0);

-- ---------------------------------------------------------------------
-- Secteurs servis
-- ---------------------------------------------------------------------
INSERT INTO sectors (slug, icon, name_fr, name_en, needs_fr, answer_fr, sort_order) VALUES
('commerce', 'store', 'Commerce et import-export', 'Trade and import-export', 'Approvisionnement régulier, coûts maîtrisés, dédouanement rapide.', 'Groupage, convois réguliers depuis Kampala, Mombasa et Dar es Salaam, dédouanement intégré.', 1),
('mines', 'pickaxe', 'Mines', 'Mining', 'Équipements lourds, pièces urgentes, sites difficiles d''accès.', 'Charges lourdes et hors gabarit, fret aérien pour l''urgent, planification des convois.', 2),
('agriculture', 'leaf', 'Agriculture et agro-industrie', 'Agriculture and agribusiness', 'Produits périssables, intrants, saisonnalité.', 'Délais courts, entreposage, traversées lacustres et routes intérieures.', 3),
('btp', 'helmet', 'BTP et énergie', 'Construction and energy', 'Matériaux en volume, équipements de chantier.', 'Camions complets, plateaux, porte-conteneurs, livraison sur site.', 4),
('ong', 'heart', 'ONG et agences humanitaires', 'NGOs and humanitarian agencies', 'Réactivité, traçabilité, régimes douaniers particuliers.', 'Logistique de projets, suivi par numéro, dossiers douaniers préparés avec soin.', 5),
('sante', 'medical', 'Santé et produits pharmaceutiques', 'Health and pharmaceuticals', 'Produits sensibles, respect des délais.', 'Fret aérien, coordination avec les compagnies, livraison rapide.', 6),
('particuliers', 'home', 'Particuliers et diaspora', 'Individuals and diaspora', 'Envois personnels, véhicules, déménagements.', 'Groupage, accompagnement sur les formalités, réponse par WhatsApp.', 7);

-- ---------------------------------------------------------------------
-- Flotte : exemple à remplacer par la flotte réelle
-- ---------------------------------------------------------------------
INSERT INTO fleet (type_fr, type_en, capacity, quantity, sort_order, is_confirmed) VALUES
('Camion semi-remorque', 'Semi-trailer truck', '30 t', NULL, 1, 0),
('Porte-conteneurs', 'Container carrier', '20'' / 40''', NULL, 2, 0),
('Camion plateau', 'Flatbed truck', '10-20 t', NULL, 3, 0),
('Camionnette de livraison', 'Delivery van', '1-3 t', NULL, 4, 0);

-- ---------------------------------------------------------------------
-- Corridors (carte SVG schématique, viewBox 0 0 800 500)
-- ---------------------------------------------------------------------
INSERT INTO corridors (id, slug, name_fr, name_en, zone, modes, border_posts, lead_time_fr, lead_time_en, remarks_fr, remarks_en, line_style, sort_order) VALUES
(1, 'corridor-nord', 'Corridor Nord', 'Northern Corridor', 'nord', 'road,sea', 'Malaba/Busia (Kenya-Ouganda), Bunagana ou Kasindi/Mpondwe (Ouganda-RDC)',
 '7 à 12 jours Mombasa-Goma', '7 to 12 days Mombasa-Goma',
 'Accès au port de Mombasa via Nairobi et Kampala. Entrée en RDC par Bunagana vers Goma ou par Kasindi vers Beni et Butembo.', 'Mombasa port via Nairobi and Kampala. Entry into DRC via Bunagana to Goma or Kasindi to Beni and Butembo.', 'solid', 1),
(2, 'corridor-central', 'Corridor Central', 'Central Corridor', 'central', 'road,sea', 'Rusumo (Tanzanie-Rwanda), Grande et Petite Barrière (Rwanda-RDC)',
 '8 à 14 jours Dar es Salaam-Goma', '8 to 14 days Dar es Salaam-Goma',
 'Port de Dar es Salaam, traversée de la Tanzanie et du Rwanda via Kigali puis Gisenyi/Rubavu.', 'Dar es Salaam port, across Tanzania and Rwanda via Kigali then Gisenyi/Rubavu.', 'solid', 2),
(3, 'axe-lacustre', 'Axe lacustre du lac Kivu', 'Lake Kivu route', 'lacustre', 'lake', NULL,
 'Dans la journée', 'Same day',
 'Traversées entre Goma, Bukavu et les localités riveraines.', 'Crossings between Goma, Bukavu and lakeside towns.', 'water', 3),
(4, 'axe-grand-nord', 'Axe Goma-Butembo-Beni-Bunia', 'Goma-Butembo-Beni-Bunia route', 'interieur', 'road', NULL,
 '2 à 5 jours selon l''état de la route', '2 to 5 days depending on road conditions',
 'Axe intérieur du Grand Nord. Conditions de sécurité et état de la route à vérifier avant chaque départ.', 'Inland route. Security and road conditions checked before each departure.', 'solid', 4),
(5, 'axe-kisangani', 'Axe Beni-Kisangani', 'Beni-Kisangani route', 'interieur', 'road,river', NULL,
 'Sur devis', 'On quotation',
 'Connexion vers la province de la Tshopo, puis le fleuve Congo.', 'Link to Tshopo province and the Congo River.', 'solid', 5),
(6, 'connexion-ouest', 'Connexion Ouest : Matadi, Kinshasa, Kisangani', 'Western link: Matadi, Kinshasa, Kisangani', 'ouest', 'sea,river,air', NULL,
 'Sur devis', 'On quotation',
 'Port de Matadi, Kinshasa, puis fleuve Congo vers Kisangani selon disponibilité.', 'Matadi port, Kinshasa, then Congo River to Kisangani subject to availability.', 'dashed', 6),
(7, 'connexion-sud', 'Connexion Sud : Lubumbashi', 'Southern link: Lubumbashi', 'sud', 'air,road', NULL,
 'Sur devis', 'On quotation',
 'Liaison avec le Haut-Katanga par voie aérienne ou en connexion avec nos partenaires.', 'Link with Haut-Katanga by air or through partners.', 'dashed', 7);

INSERT INTO corridor_points (corridor_id, name, country, x, y, is_border, is_hub, sort_order) VALUES
(1, 'Mombasa', 'KE', 770, 280, 0, 1, 1),
(1, 'Nairobi', 'KE', 700, 215, 0, 1, 2),
(1, 'Malaba', 'KE', 650, 160, 1, 0, 3),
(1, 'Kampala', 'UG', 600, 150, 0, 1, 4),
(1, 'Bunagana', 'UG', 530, 205, 1, 0, 5),
(1, 'Goma', 'CD', 480, 250, 0, 1, 6),
(2, 'Dar es Salaam', 'TZ', 750, 430, 0, 1, 1),
(2, 'Rusumo', 'TZ', 620, 330, 1, 0, 2),
(2, 'Kigali', 'RW', 580, 290, 0, 1, 3),
(2, 'Gisenyi/Rubavu', 'RW', 515, 262, 1, 1, 4),
(2, 'Goma', 'CD', 480, 250, 0, 1, 5),
(3, 'Goma', 'CD', 480, 250, 0, 1, 1),
(3, 'Bukavu', 'CD', 470, 330, 0, 1, 2),
(4, 'Goma', 'CD', 480, 250, 0, 1, 1),
(4, 'Butembo', 'CD', 485, 165, 0, 1, 2),
(4, 'Beni', 'CD', 495, 125, 0, 1, 3),
(4, 'Bunia', 'CD', 520, 70, 0, 1, 4),
(5, 'Beni', 'CD', 495, 125, 0, 1, 1),
(5, 'Kisangani', 'CD', 330, 150, 0, 1, 2),
(6, 'Matadi', 'CD', 40, 330, 0, 1, 1),
(6, 'Kinshasa', 'CD', 100, 305, 0, 1, 2),
(6, 'Kisangani', 'CD', 330, 150, 0, 1, 3),
(7, 'Goma', 'CD', 480, 250, 0, 1, 1),
(7, 'Lubumbashi', 'CD', 420, 470, 0, 1, 2);

-- ---------------------------------------------------------------------
-- Actualités
-- ---------------------------------------------------------------------
INSERT INTO post_categories (id, slug, name_fr, name_en, sort_order) VALUES
(1, 'entreprise', 'Entreprise', 'Company', 1),
(2, 'operations', 'Opérations', 'Operations', 2),
(3, 'reglementation-douane', 'Réglementation et douane', 'Regulations and customs', 3),
(4, 'corridors-frontieres', 'Corridors et frontières', 'Corridors and borders', 4),
(5, 'recrutement', 'Recrutement', 'Recruitment', 5);

INSERT INTO posts (category_id, slug, title_fr, title_en, excerpt_fr, excerpt_en, body_fr, status, published_at) VALUES
(1, 'lancement-du-site-web', 'Lancement de notre site web', 'Our website is live',
 'Demandez un devis, suivez vos expéditions et consultez nos prochains départs en ligne, depuis votre téléphone.',
 'Request a quote, track shipments and see upcoming departures online, from your phone.',
 '<p>GLOBAL CARGO TRANSPORT SARL met en ligne son site web. Vous pouvez désormais demander un devis en quelques minutes, suivre votre expédition avec son numéro GCT et consulter les prochains départs programmés.</p><p>Le site est conçu pour fonctionner sur smartphone, même avec une connexion lente. Votre demande de devis est sauvegardée dans votre navigateur si la connexion coupe.</p><p><em>Article de démonstration à adapter par l''entreprise.</em></p>',
 'publie', datetime('now','+2 hours','-2 days')),
(3, 'documents-indispensables-dedouanement', 'Les documents indispensables pour un dédouanement sans blocage', 'Key documents for smooth customs clearance',
 'Facture commerciale, liste de colisage, titre de transport : ce qu''il faut préparer avant que votre marchandise ne parte.',
 'Commercial invoice, packing list, transport document: what to prepare before your goods leave.',
 '<p>La majorité des retards en douane vient de documents incomplets ou incohérents. Avant chaque expédition, vérifiez que vous disposez de :</p><ul><li>la facture commerciale, avec la description précise et la valeur de la marchandise ;</li><li>la liste de colisage, avec le poids et les dimensions de chaque colis ;</li><li>le titre de transport : connaissement (B/L) pour la mer, lettre de transport aérien (LTA) pour l''avion, lettre de voiture (CMR) pour la route ;</li><li>le certificat d''origine si demandé ;</li><li>les autorisations spécifiques selon la nature de la marchandise.</li></ul><p>Envoyez-nous vos documents avant le départ : nous les vérifions et nous vous signalons ce qui manque.</p><p><em>Article de démonstration à faire valider par l''entreprise.</em></p>',
 'publie', datetime('now','+2 hours','-9 days')),
(4, 'conseils-corridor-central', 'Corridor Central : bien préparer un envoi depuis Dar es Salaam', 'Central Corridor: preparing a shipment from Dar es Salaam',
 'Délais, passages de frontière et bonnes pratiques pour vos marchandises qui arrivent par Dar es Salaam.',
 'Lead times, border crossings and good practice for goods arriving via Dar es Salaam.',
 '<p>Le Corridor Central relie le port de Dar es Salaam à Goma en traversant la Tanzanie et le Rwanda. Pour gagner du temps, transmettez le connaissement dès l''embarquement et prévenez-nous de la date d''arrivée du navire.</p><p>Nous organisons l''enlèvement au port, le transit et l''entrée en RDC par Gisenyi/Rubavu.</p><p><em>Article de démonstration à faire valider par l''entreprise.</em></p>',
 'publie', datetime('now','+2 hours','-20 days'));

-- ---------------------------------------------------------------------
-- Événements : un à venir, un passé
-- ---------------------------------------------------------------------
INSERT INTO events (slug, title_fr, title_en, description_fr, starts_at, ends_at, location, lat, lng, status, is_featured) VALUES
('journee-portes-ouvertes', 'Journée portes ouvertes à Goma', 'Open day in Goma',
 '<p>Venez rencontrer nos équipes, visiter notre entrepôt et poser vos questions sur le transport et le dédouanement. <em>Événement de démonstration.</em></p>',
 datetime('now','+2 hours','start of day','+21 days','+9 hours'), datetime('now','+2 hours','start of day','+21 days','+15 hours'),
 'Siège de GLOBAL CARGO TRANSPORT, Q/Himbi, Goma', -1.672000, 29.215000, 'publie', 1),
('atelier-incoterms', 'Atelier : comprendre les Incoterms 2020', 'Workshop: understanding Incoterms 2020',
 '<p>Atelier gratuit pour les commerçants et importateurs sur la répartition des frais et des risques. <em>Événement de démonstration.</em></p>',
 datetime('now','+2 hours','start of day','-30 days','+10 hours'), datetime('now','+2 hours','start of day','-30 days','+12 hours'),
 'Goma', NULL, NULL, 'publie', 0);

-- ---------------------------------------------------------------------
-- Départs programmés (dates relatives à l'installation)
-- ---------------------------------------------------------------------
INSERT INTO departures (mode, kind_fr, kind_en, origin, destination, departure_at, cutoff_at, capacity_status, notes_fr) VALUES
('road', 'Convoi groupage', 'Groupage convoy', 'Kampala', 'Goma', datetime('now','+2 hours','start of day','+5 days','+6 hours'), datetime('now','+2 hours','start of day','+3 days','+17 hours'), 'disponible', 'Départ de démonstration'),
('lake', 'Traversée lac Kivu', 'Lake Kivu crossing', 'Goma', 'Bukavu', datetime('now','+2 hours','start of day','+8 days','+7 hours'), datetime('now','+2 hours','start of day','+7 days','+16 hours'), 'presque_complet', 'Départ de démonstration'),
('road', 'Convoi camion complet', 'Full truck convoy', 'Mombasa', 'Goma', datetime('now','+2 hours','start of day','+14 days','+6 hours'), datetime('now','+2 hours','start of day','+10 days','+17 hours'), 'disponible', 'Départ de démonstration');

-- ---------------------------------------------------------------------
-- Expéditions de test (numéros réservés aux essais)
-- ---------------------------------------------------------------------
INSERT INTO counters (name, year, value) VALUES ('shipment', CAST(strftime('%Y','now','+2 hours') AS INTEGER), 2), ('quote', CAST(strftime('%Y','now','+2 hours') AS INTEGER), 0);

INSERT INTO shipments (id, tracking_number, client_name, client_contact, client_phone, mode, origin, destination, goods_description, packages_count, weight_kg, volume_m3, current_status, estimated_delivery, internal_notes) VALUES
(1, 'GCT-' || strftime('%Y','now','+2 hours') || '-000001', 'Client test A', 'Contact test', '+243000000000', 'road', 'Mombasa (Kenya)', 'Goma (RDC)', 'Matériaux de construction', 120, 18500, 32.5, 'en_transit', date('now','+2 hours','+4 days'), 'Expédition de démonstration'),
(2, 'GCT-' || strftime('%Y','now','+2 hours') || '-000002', 'Client test B', 'Contact test', '+243000000000', 'lake', 'Goma (RDC)', 'Bukavu (RDC)', 'Produits alimentaires', 40, 2200, 6.0, 'livree', date('now','+2 hours','-3 days'), 'Expédition de démonstration');

INSERT INTO shipment_events (shipment_id, status, event_at, location, public_comment, internal_note) VALUES
(1, 'enregistree', datetime('now','+2 hours','-9 days'), 'Mombasa', 'Expédition enregistrée.', NULL),
(1, 'collectee', datetime('now','+2 hours','-8 days'), 'Port de Mombasa', 'Marchandise enlevée au port.', 'Conteneur MSKU test'),
(1, 'en_transit', datetime('now','+2 hours','-6 days'), 'Nairobi', 'Camion en route vers Kampala.', NULL),
(1, 'a_la_frontiere', datetime('now','+2 hours','-2 days'), 'Bunagana', 'Arrivée au poste frontalier.', NULL),
(1, 'en_transit', datetime('now','+2 hours','-1 days'), 'Rutshuru', 'Frontière franchie, en route vers Goma.', NULL),
(2, 'enregistree', datetime('now','+2 hours','-6 days'), 'Goma', 'Expédition enregistrée.', NULL),
(2, 'en_entrepot', datetime('now','+2 hours','-5 days'), 'Entrepôt Goma', 'Marchandise reçue en entrepôt.', NULL),
(2, 'en_transit', datetime('now','+2 hours','-4 days'), 'Lac Kivu', 'Traversée en cours.', NULL),
(2, 'livree', datetime('now','+2 hours','-3 days'), 'Bukavu', 'Livrée et réceptionnée.', 'Bon signé par le destinataire');

UPDATE shipments SET delivered_at = datetime('now','+2 hours','-3 days') WHERE id = 2;

-- ---------------------------------------------------------------------
-- Carrières
-- ---------------------------------------------------------------------
INSERT INTO jobs (slug, title_fr, title_en, location, contract_type, deadline, description_fr, is_published) VALUES
('agent-de-transit-goma', 'Agent de transit et de dédouanement', 'Customs and forwarding agent', 'Goma', 'CDI', date('now','+2 hours','+30 days'),
 '<p><strong>Missions :</strong> préparer les dossiers douaniers, suivre les déclarations, assurer le lien avec les clients et les services aux frontières.</p><p><strong>Profil :</strong> expérience en transit ou en douane, maîtrise du français, l''anglais et le swahili sont un atout.</p><p><em>Offre de démonstration.</em></p>', 1);

-- ---------------------------------------------------------------------
-- FAQ générale
-- ---------------------------------------------------------------------
INSERT INTO faq (theme, question_fr, question_en, answer_fr, answer_en, sort_order) VALUES
('devis', 'Combien de temps pour recevoir un devis ?', 'How long does a quote take?', 'Nous répondons en général dans la journée ouvrable, par la voie que vous avez choisie (appel, WhatsApp ou e-mail).', 'We usually reply within one business day by your preferred channel.', 1),
('devis', 'L''estimation affichée sur le site est-elle le prix final ?', 'Is the online estimate the final price?', 'Non. L''estimation est indicative. Le devis définitif tient compte de la nature exacte de la marchandise, des frais de frontière et des dates.', 'No. It is indicative. The final quote depends on the exact goods, border costs and dates.', 2),
('delais', 'Les délais annoncés sont-ils garantis ?', 'Are lead times guaranteed?', 'Les délais sont indicatifs. Ils dépendent des frontières, de la météo, de l''état des routes et des contrôles. Nous vous informons de tout retard.', 'Lead times are indicative and depend on borders, weather, roads and inspections. We inform you of any delay.', 1),
('douane', 'Pouvez-vous dédouaner une marchandise transportée par un autre transporteur ?', 'Can you clear goods carried by another carrier?', 'Oui, le dédouanement est un service à part entière. Contactez-nous avec vos documents.', 'Yes, customs clearance is a stand-alone service. Contact us with your documents.', 1),
('assurance', 'Ma marchandise est-elle assurée ?', 'Are my goods insured?', 'Une assurance ad valorem peut être souscrite sur demande. Sans assurance, la responsabilité du transporteur est limitée selon nos conditions générales.', 'Ad valorem insurance is available on request. Without it, carrier liability is limited under our terms.', 1),
('paiement', 'Comment payer ?', 'How do I pay?', 'Par virement sur nos comptes Access Bank ou TMB publiés sur la page Mentions légales. Confirmez toujours les coordonnées bancaires par téléphone avant de payer.', 'By bank transfer to our Access Bank or TMB accounts listed on the Legal page. Always confirm bank details by phone first.', 1),
('suivi', 'Où trouver mon numéro de suivi ?', 'Where is my tracking number?', 'Il vous est communiqué à l''enregistrement de l''expédition, au format GCT-AAAA-NNNNNN.', 'It is given when your shipment is registered, in the format GCT-YYYY-NNNNNN.', 1),
('litiges', 'Que faire si ma marchandise arrive endommagée ?', 'What if my goods arrive damaged?', 'Notez des réserves précises sur le bon de livraison, prenez des photos et contactez-nous sous 48 heures.', 'Write precise reservations on the delivery note, take photos and contact us within 48 hours.', 1);

-- ---------------------------------------------------------------------
-- Ressources : glossaire et restrictions (à faire valider)
-- ---------------------------------------------------------------------
INSERT INTO resources (kind, title_fr, title_en, body_fr, level, sort_order) VALUES
('glossaire', 'B/L (connaissement)', 'B/L (bill of lading)', 'Titre de transport maritime. Il prouve la prise en charge de la marchandise et sert de titre de propriété.', NULL, 1),
('glossaire', 'LTA / AWB', 'AWB (air waybill)', 'Lettre de transport aérien, document qui accompagne l''envoi par avion.', NULL, 2),
('glossaire', 'CMR', 'CMR', 'Lettre de voiture internationale pour le transport routier.', NULL, 3),
('glossaire', 'FCL / LCL', 'FCL / LCL', 'FCL : conteneur complet. LCL : groupage, marchandise qui partage un conteneur.', NULL, 4),
('glossaire', 'Poids taxable', 'Chargeable weight', 'Le plus grand entre le poids réel et le poids volumétrique. C''est lui qui sert au calcul du prix.', NULL, 5),
('glossaire', 'Mainlevée', 'Release', 'Autorisation de la douane d''enlever la marchandise après paiement des droits.', NULL, 6),
('glossaire', 'Incoterm', 'Incoterm', 'Règle internationale qui fixe qui paie quoi et qui porte le risque entre vendeur et acheteur.', NULL, 7),
('restriction', 'Armes, munitions et explosifs', 'Weapons, ammunition and explosives', 'Interdits sauf autorisation spéciale des autorités.', 'interdit', 1),
('restriction', 'Stupéfiants', 'Narcotics', 'Interdits.', 'interdit', 2),
('restriction', 'Matières dangereuses (classes ADR/IATA)', 'Dangerous goods', 'Acceptées seulement avec fiche de données de sécurité et emballage conforme.', 'restreint', 3),
('restriction', 'Médicaments', 'Medicines', 'Autorisation de l''autorité sanitaire requise.', 'restreint', 4),
('restriction', 'Minerais', 'Minerals', 'Documents de traçabilité et autorisations requis.', 'restreint', 5),
('restriction', 'Denrées périssables', 'Perishables', 'Certificats sanitaires ou phytosanitaires selon le produit.', 'restreint', 6);

-- ---------------------------------------------------------------------
-- Grille tarifaire indicative : valeurs de démonstration, estimation masquée par défaut
-- ---------------------------------------------------------------------
INSERT INTO tariffs (mode, origin, destination, price_per_kg, price_per_m3, minimum_charge, currency, is_confirmed) VALUES
('road', 'Kampala', 'Goma', 0.150, 45.00, 50.00, 'USD', 0),
('road', 'Mombasa', 'Goma', 0.200, 60.00, 80.00, 'USD', 0),
('lake', 'Goma', 'Bukavu', 0.060, 20.00, 15.00, 'USD', 0),
('air', 'Nairobi', 'Goma', 3.500, NULL, 60.00, 'USD', 0);

-- ---------------------------------------------------------------------
-- Albums de la galerie (vides en attendant les photos réelles)
-- ---------------------------------------------------------------------
INSERT INTO albums (slug, title_fr, title_en, sort_order) VALUES
('flotte', 'Notre flotte', 'Our fleet', 1),
('entrepots', 'Entrepôts', 'Warehouses', 2),
('operations', 'Opérations', 'Operations', 3),
('evenements', 'Événements', 'Events', 4);

-- ---------------------------------------------------------------------
-- Bandeau d'alerte de démonstration (désactivé)
-- ---------------------------------------------------------------------
INSERT INTO alerts (message_fr, message_en, level, starts_at, ends_at, is_active) VALUES
('Nouveau départ groupage Kampala-Goma : dépôt des marchandises jusqu''à la date limite indiquée sur la page Départs.', 'New Kampala-Goma groupage departure: drop off goods before the cut-off shown on the Departures page.', 'info', datetime('now','+2 hours'), datetime('now','+2 hours','+30 days'), 1);
