-- =====================================================================
-- Textes de départ des pages juridiques et de la page Outils.
-- TOUS À FAIRE VALIDER PAR UN JURISTE avant publication définitive.
-- =====================================================================

INSERT INTO pages (slug, title_fr, title_en, body_fr, body_en, meta_description_fr, needs_validation) VALUES
('confidentialite', 'Politique de confidentialité', 'Privacy policy',
'<p><strong>Texte de départ à faire valider par un juriste.</strong></p>
<h2>Qui traite vos données</h2>
<p>GLOBAL CARGO TRANSPORT SARL, 25 Av de Goma, c/ne de Goma, Q/Himbi, Nord-Kivu, RDC, RCCM 14-A-00745, est responsable des données collectées sur ce site. Contact : globalcargotransport@gmail.com.</p>
<h2>Données collectées</h2>
<ul>
<li>Demande de devis : nom, organisation, téléphone, e-mail, détails de la marchandise et du trajet, pièce jointe éventuelle.</li>
<li>Formulaire de contact : nom, téléphone, e-mail, message.</li>
<li>Candidature : nom, téléphone, e-mail, lettre, CV.</li>
<li>Lettre d''information : adresse e-mail et langue.</li>
<li>Suivi d''expédition : le numéro saisi. Aucun compte n''est nécessaire.</li>
<li>Journal technique : adresse IP, conservée au plus 2 jours, pour bloquer les abus et les robots.</li>
</ul>
<h2>Pourquoi nous les utilisons</h2>
<p>Pour répondre à vos demandes, établir des devis, exécuter le transport, traiter les candidatures, envoyer la lettre d''information à laquelle vous vous êtes inscrit, et protéger le site contre les abus.</p>
<h2>Durée de conservation</h2>
<p>Demandes de devis et messages : 3 ans après le dernier échange. Candidatures non retenues : 2 ans. Lettre d''information : jusqu''à votre désinscription. Documents liés à une expédition : selon les durées légales applicables aux documents commerciaux et douaniers.</p>
<h2>Qui y a accès</h2>
<p>Uniquement le personnel habilité de GLOBAL CARGO TRANSPORT. Le site est hébergé par Cloudflare, Inc. Nous ne vendons ni ne louons vos données.</p>
<h2>Vos droits</h2>
<p>Vous pouvez demander l''accès, la correction ou la suppression de vos données en écrivant à globalcargotransport@gmail.com. Chaque lettre d''information contient un lien de désinscription.</p>
<h2 id="cookies">Cookies</h2>
<p>Le site n''utilise aucun cookie publicitaire ni de mesure d''audience tierce. Il dépose seulement :</p>
<ul>
<li><code>lang</code> : retient la langue choisie (1 an) ;</li>
<li>un cookie de session réservé au personnel connecté à l''espace d''administration.</li>
</ul>
<p>Votre navigateur garde aussi, sur votre appareil uniquement, le brouillon d''une demande de devis en cours, pour ne rien perdre en cas de coupure.</p>',
NULL, 'Comment GLOBAL CARGO TRANSPORT collecte, utilise et protège vos données personnelles.', 1),

('conditions-generales', 'Conditions générales de transport et de vente', 'General terms of carriage and sale',
'<p><strong>Texte de départ à faire valider par un juriste. Il ne s''applique qu''une fois validé et signé par l''entreprise.</strong></p>
<h2>1. Objet</h2>
<p>Les présentes conditions régissent les prestations de transport, de transit, de dédouanement, d''entreposage et les services associés fournis par GLOBAL CARGO TRANSPORT SARL (« le Transporteur ») à ses clients (« le Client »).</p>
<h2>2. Devis et commande</h2>
<p>Les estimations affichées sur le site sont indicatives et non contractuelles. Seul le devis écrit, accepté par le Client, engage les parties. Le devis est valable 15 jours sauf mention contraire.</p>
<h2>3. Obligations du Client</h2>
<p>Le Client déclare exactement la nature, le poids, le volume et la valeur de la marchandise. Il fournit les documents exigés (facture commerciale, liste de colisage, autorisations). Il garantit que la marchandise n''est ni interdite ni dangereuse sans déclaration préalable. Il assure un emballage adapté au transport.</p>
<h2>4. Délais</h2>
<p>Les délais communiqués sont indicatifs. Ils dépendent notamment des formalités aux frontières, des contrôles, de la météo et de l''état des routes. Un retard ne donne lieu à indemnité que si un délai garanti a été expressément convenu par écrit.</p>
<h2>5. Prix et paiement</h2>
<p>Les prix sont exprimés en dollars américains (USD) sauf mention contraire. Les droits, taxes et frais de douane sont à la charge du Client sauf accord écrit. Le paiement s''effectue par virement sur les comptes publiés sur la page Mentions légales. Le Transporteur ne communique jamais de changement de compte bancaire par simple e-mail.</p>
<h2>6. Responsabilité</h2>
<p>La responsabilité du Transporteur est limitée selon la convention ou la réglementation applicable au mode de transport utilisé. Le Client peut souscrire une assurance ad valorem pour couvrir la valeur réelle de la marchandise.</p>
<h2>7. Réserves et réclamations</h2>
<p>À la livraison, le destinataire vérifie la marchandise et inscrit des réserves précises sur le bon de livraison en cas de manquant ou de dommage. Toute réclamation est confirmée par écrit dans les 48 heures.</p>
<h2>8. Droit de rétention</h2>
<p>Le Transporteur peut retenir la marchandise jusqu''au paiement complet des sommes dues au titre de la prestation.</p>
<h2>9. Litiges</h2>
<p>Les parties recherchent d''abord une solution amiable. À défaut, le litige est porté devant les juridictions compétentes de Goma, République démocratique du Congo.</p>',
NULL, 'Conditions générales de transport et de vente de GLOBAL CARGO TRANSPORT SARL.', 1);

-- Documents courants à l'import et à l'export (page Outils)
INSERT INTO resources (kind, title_fr, title_en, body_fr, sort_order) VALUES
('document_type', 'Connaissement (B/L)', 'Bill of lading (B/L)', 'Émis par la compagnie maritime. Il prouve l''embarquement, décrit la marchandise et sert de titre de propriété : sans l''original (ou sa version électronique), le conteneur ne peut pas être retiré au port.', 1),
('document_type', 'Lettre de transport aérien (LTA / AWB)', 'Air waybill (AWB)', 'Document de l''envoi par avion, émis par la compagnie ou l''agent. Son numéro permet de suivre l''envoi auprès de la compagnie.', 2),
('document_type', 'Lettre de voiture (CMR)', 'Consignment note (CMR)', 'Contrat de transport routier. Signée à l''enlèvement et à la livraison, elle sert de preuve en cas de réserve.', 3),
('document_type', 'Facture commerciale', 'Commercial invoice', 'Établie par le vendeur. Elle indique la description précise, la quantité, la valeur et l''Incoterm. La douane calcule les droits à partir d''elle.', 4),
('document_type', 'Liste de colisage', 'Packing list', 'Détail de chaque colis : contenu, poids brut et net, dimensions, marques. Elle facilite le contrôle et le dédouanement.', 5),
('document_type', 'Certificat d''origine', 'Certificate of origin', 'Atteste le pays de fabrication. Il peut donner droit à des droits réduits dans le cadre des accords régionaux (COMESA, EAC, SADC).', 6),
('document_type', 'Déclaration en douane', 'Customs declaration', 'Document déposé auprès de la douane pour placer la marchandise sous un régime (importation, exportation, transit). Nous la préparons pour vous.', 7);

-- Mention de l'hébergeur (obligatoire dans les mentions légales)
INSERT INTO settings (skey, svalue, label, group_name) VALUES
('host_info', 'Cloudflare, Inc., 101 Townsend St, San Francisco, CA 94107, États-Unis', 'Hébergeur du site', 'legal');
