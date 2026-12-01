-- =====================================================================
-- Version anglaise des contenus de départ (clients d'Afrique de l'Est,
-- organisations internationales). Modifiable ensuite dans l'admin.
-- Les mises à jour ne touchent que les champs encore vides : une traduction
-- déjà saisie dans l'admin n'est jamais écrasée.
-- =====================================================================

-- Services actifs
UPDATE services SET
  body_en = COALESCE(body_en, '<p>Road transport remains the main link between Goma, the Indian Ocean ports and inland towns. We run full truckloads (FTL), groupage (LTL) for smaller loads, regular convoys and heavy or out-of-gauge cargo.</p><p>We also handle local distribution in and around Goma.</p>'),
  audience_en = COALESCE(audience_en, 'Traders and importers' || char(10) || 'Mining and agricultural companies' || char(10) || 'NGOs and humanitarian agencies' || char(10) || 'Individuals'),
  included_en = COALESCE(included_en, 'Full truckload (FTL) or groupage (LTL)' || char(10) || 'Flatbeds and container carriers' || char(10) || 'Heavy and out-of-gauge loads' || char(10) || 'Local distribution in Goma' || char(10) || 'Shipment tracking by number'),
  steps_en = COALESCE(steps_en, 'You send your quote request' || char(10) || 'We confirm price, date and truck type' || char(10) || 'Pickup at your premises or drop-off at our warehouse' || char(10) || 'Transport, border crossings and tracking' || char(10) || 'Delivery and proof of delivery'),
  documents_en = COALESCE(documents_en, 'Commercial invoice' || char(10) || 'Packing list' || char(10) || 'Consignment note (CMR) prepared by us' || char(10) || 'Customs documents for border crossings')
WHERE slug = 'transport-routier';

UPDATE services SET
  body_en = COALESCE(body_en, '<p>When time matters, we ship your goods by air through Goma International Airport or the regional hubs (Entebbe, Kigali, Nairobi, Addis Ababa), with road pre- and on-carriage.</p><p>We handle express shipments, perishable and sensitive goods, and coordination with airlines.</p>'),
  audience_en = COALESCE(audience_en, 'Companies working to tight deadlines' || char(10) || 'Health and pharmaceutical sector' || char(10) || 'NGOs and agencies' || char(10) || 'Urgent spare parts'),
  included_en = COALESCE(included_en, 'Booking with airlines' || char(10) || 'Air waybill (AWB)' || char(10) || 'Suitable packing if needed' || char(10) || 'Customs clearance on arrival' || char(10) || 'Final delivery'),
  steps_en = COALESCE(steps_en, 'Quote request with weight and dimensions' || char(10) || 'Chargeable weight calculation and booking' || char(10) || 'Drop-off or pickup of the goods' || char(10) || 'Flight and tracking' || char(10) || 'Customs clearance and delivery'),
  documents_en = COALESCE(documents_en, 'Commercial invoice' || char(10) || 'Packing list' || char(10) || 'Safety data sheet for sensitive products' || char(10) || 'Specific permits depending on the goods')
WHERE slug = 'fret-aerien';

UPDATE services SET
  body_en = COALESCE(body_en, '<p>We take charge of your full containers (20 and 40 ft FCL) and groupage cargo (LCL) at the ports of Mombasa, Dar es Salaam and Matadi, then organise on-carriage to Goma or any final destination.</p>'),
  audience_en = COALESCE(audience_en, 'Importers and wholesalers' || char(10) || 'Mining and construction projects' || char(10) || 'NGOs and agencies'),
  included_en = COALESCE(included_en, 'Port reception' || char(10) || 'Port and transit formalities' || char(10) || 'Road on-carriage' || char(10) || 'Empty container return' || char(10) || 'End-to-end tracking'),
  steps_en = COALESCE(steps_en, 'You send us the bill of lading (B/L)' || char(10) || 'We prepare transit and port collection' || char(10) || 'Road transport to destination' || char(10) || 'Customs clearance on entry into the DRC' || char(10) || 'Delivery and container return'),
  documents_en = COALESCE(documents_en, 'Bill of lading (B/L)' || char(10) || 'Commercial invoice' || char(10) || 'Packing list' || char(10) || 'Certificate of origin' || char(10) || 'Required compliance documents')
WHERE slug = 'fret-maritime';

UPDATE services SET
  body_en = COALESCE(body_en, '<p>Lake Kivu connects Goma with Bukavu and lakeside towns. We organise loading, crossing and delivery of your goods.</p><p>On the Congo River (Kisangani, Kinshasa), we offer shipping subject to barge availability.</p>'),
  audience_en = COALESCE(audience_en, 'Goma-Bukavu traders' || char(10) || 'Projects in lakeside towns' || char(10) || 'NGOs'),
  included_en = COALESCE(included_en, 'Space booking on the boat' || char(10) || 'Port handling' || char(10) || 'Crossing and unloading' || char(10) || 'Final delivery'),
  steps_en = COALESCE(steps_en, 'Quote request' || char(10) || 'Booking on a scheduled departure' || char(10) || 'Drop-off before the cut-off' || char(10) || 'Crossing' || char(10) || 'Delivery'),
  documents_en = COALESCE(documents_en, 'Packing list' || char(10) || 'ID or company documents')
WHERE slug = 'transport-lacustre-fluvial';

UPDATE services SET
  body_en = COALESCE(body_en, '<p>We prepare and follow up your import, export and transit customs files with customs, compliance inspection and the other border services. We advise you on the documents to gather before shipping, to avoid delays.</p>'),
  audience_en = COALESCE(audience_en, 'Importers and exporters' || char(10) || 'Mining companies' || char(10) || 'NGOs with special regimes' || char(10) || 'Individuals'),
  included_en = COALESCE(included_en, 'Document check before shipping' || char(10) || 'Customs declaration' || char(10) || 'Follow-up with the authorities' || char(10) || 'Advice on customs regimes'),
  steps_en = COALESCE(steps_en, 'You send us your documents' || char(10) || 'We check and complete the file' || char(10) || 'Declaration lodged' || char(10) || 'Follow-up until release' || char(10) || 'Delivery or handover of documents'),
  documents_en = COALESCE(documents_en, 'Commercial invoice' || char(10) || 'Packing list' || char(10) || 'Transport document (B/L, AWB or CMR)' || char(10) || 'Certificate of origin' || char(10) || 'Specific licences or permits depending on the goods')
WHERE slug = 'dedouanement-transit';

UPDATE services SET
  body_en = COALESCE(body_en, '<p>We receive, store and prepare your goods, then deliver them to your customers or sites. Cross-docking lets us reload a shipment quickly without long storage.</p>'),
  audience_en = COALESCE(audience_en, 'Importers and distributors' || char(10) || 'NGOs holding equipment stock' || char(10) || 'Companies awaiting customs clearance'),
  included_en = COALESCE(included_en, 'Receiving and inspection' || char(10) || 'Secure storage' || char(10) || 'Inventory' || char(10) || 'Cross-docking' || char(10) || 'Order picking' || char(10) || 'Last-mile delivery'),
  steps_en = COALESCE(steps_en, 'Quote request with volume and duration' || char(10) || 'Receiving and inspection of the goods' || char(10) || 'Storage and inventory' || char(10) || 'Releases on request' || char(10) || 'Delivery'),
  documents_en = COALESCE(documents_en, 'Packing list' || char(10) || 'Delivery note or entry documents')
WHERE slug = 'entreposage-distribution';

-- Articles et événements de démonstration
UPDATE posts SET body_en = COALESCE(body_en, '<p>GLOBAL CARGO TRANSPORT SARL launches its website. You can now request a quote in minutes, track your shipment with its GCT number and see upcoming scheduled departures.</p><p>The site is built for smartphones, even on a slow connection. Your quote request is saved in your browser if the connection drops.</p><p><em>Demo article, to be adapted by the company.</em></p>')
WHERE slug = 'lancement-du-site-web';
UPDATE posts SET body_en = COALESCE(body_en, '<p>Most customs delays come from incomplete or inconsistent documents. Before each shipment, make sure you have:</p><ul><li>the commercial invoice, with an accurate description and value of the goods;</li><li>the packing list, with the weight and dimensions of each package;</li><li>the transport document: bill of lading (B/L) by sea, air waybill (AWB) by air, consignment note (CMR) by road;</li><li>the certificate of origin if required;</li><li>any specific permits depending on the goods.</li></ul><p>Send us your documents before departure: we check them and tell you what is missing.</p><p><em>Demo article, to be validated by the company.</em></p>')
WHERE slug = 'documents-indispensables-dedouanement';
UPDATE posts SET body_en = COALESCE(body_en, '<p>The Central Corridor links the port of Dar es Salaam to Goma through Tanzania and Rwanda. To save time, send us the bill of lading as soon as the goods are loaded and tell us the vessel''s arrival date.</p><p>We organise port collection, transit and entry into the DRC via Gisenyi/Rubavu.</p><p><em>Demo article, to be validated by the company.</em></p>')
WHERE slug = 'conseils-corridor-central';
UPDATE events SET description_en = COALESCE(description_en, '<p>Meet our teams, visit our warehouse and ask your questions about transport and customs clearance. <em>Demo event.</em></p>') WHERE slug = 'journee-portes-ouvertes';
UPDATE events SET description_en = COALESCE(description_en, '<p>Free workshop for traders and importers on how costs and risks are shared. <em>Demo event.</em></p>') WHERE slug = 'atelier-incoterms';
UPDATE jobs SET description_en = COALESCE(description_en, '<p><strong>Duties:</strong> prepare customs files, follow up declarations, liaise with clients and border services.</p><p><strong>Profile:</strong> experience in freight forwarding or customs, fluent French; English and Swahili are an asset.</p><p><em>Demo job offer.</em></p>') WHERE slug = 'agent-de-transit-goma';

-- Pages À propos
UPDATE pages SET body_en = COALESCE(body_en, '<ul><li>Reliability: we keep our commitments.</li><li>Security: we protect the cargo entrusted to us.</li><li>Transparency: our prices, accounts and legal details are public.</li><li>Proximity: we know the ground and we answer quickly.</li></ul>') WHERE slug = 'a-propos-valeurs';
UPDATE pages SET title_en = COALESCE(title_en, 'Privacy policy') WHERE slug = 'confidentialite';

-- Secteurs
UPDATE sectors SET needs_en = COALESCE(needs_en, 'Regular supply, controlled costs, fast customs clearance.'), answer_en = COALESCE(answer_en, 'Groupage, regular convoys from Kampala, Mombasa and Dar es Salaam, built-in customs clearance.') WHERE slug = 'commerce';
UPDATE sectors SET needs_en = COALESCE(needs_en, 'Heavy equipment, urgent parts, hard-to-reach sites.'), answer_en = COALESCE(answer_en, 'Heavy and out-of-gauge loads, air freight for urgent items, convoy planning.') WHERE slug = 'mines';
UPDATE sectors SET needs_en = COALESCE(needs_en, 'Perishable produce, inputs, seasonality.'), answer_en = COALESCE(answer_en, 'Short lead times, warehousing, lake crossings and inland roads.') WHERE slug = 'agriculture';
UPDATE sectors SET needs_en = COALESCE(needs_en, 'Bulk materials, site equipment.'), answer_en = COALESCE(answer_en, 'Full trucks, flatbeds, container carriers, delivery to site.') WHERE slug = 'btp';
UPDATE sectors SET needs_en = COALESCE(needs_en, 'Responsiveness, traceability, special customs regimes.'), answer_en = COALESCE(answer_en, 'Project logistics, tracking by number, carefully prepared customs files.') WHERE slug = 'ong';
UPDATE sectors SET needs_en = COALESCE(needs_en, 'Sensitive products, strict deadlines.'), answer_en = COALESCE(answer_en, 'Air freight, coordination with airlines, fast delivery.') WHERE slug = 'sante';
UPDATE sectors SET needs_en = COALESCE(needs_en, 'Personal shipments, vehicles, household moves.'), answer_en = COALESCE(answer_en, 'Groupage, help with formalities, replies on WhatsApp.') WHERE slug = 'particuliers';

-- Glossaire, restrictions, documents
UPDATE resources SET body_en = COALESCE(body_en, 'Ocean transport document. It proves the goods were taken on board and serves as a document of title.') WHERE kind = 'glossaire' AND title_fr = 'B/L (connaissement)';
UPDATE resources SET body_en = COALESCE(body_en, 'Air waybill, the document that travels with an air shipment.') WHERE kind = 'glossaire' AND title_fr = 'LTA / AWB';
UPDATE resources SET body_en = COALESCE(body_en, 'International consignment note for road transport.') WHERE kind = 'glossaire' AND title_fr = 'CMR';
UPDATE resources SET body_en = COALESCE(body_en, 'FCL: full container. LCL: groupage, goods sharing a container.') WHERE kind = 'glossaire' AND title_fr = 'FCL / LCL';
UPDATE resources SET body_en = COALESCE(body_en, 'The greater of actual weight and volumetric weight. It is used to calculate the price.') WHERE kind = 'glossaire' AND title_fr = 'Poids taxable';
UPDATE resources SET title_en = COALESCE(title_en, 'Release'), body_en = COALESCE(body_en, 'Customs authorisation to remove the goods once duties are paid.') WHERE kind = 'glossaire' AND title_fr = 'Mainlevée';
UPDATE resources SET body_en = COALESCE(body_en, 'International rule setting who pays what and who bears the risk between seller and buyer.') WHERE kind = 'glossaire' AND title_fr = 'Incoterm';
UPDATE resources SET body_en = COALESCE(body_en, 'Prohibited unless specially authorised by the authorities.') WHERE kind = 'restriction' AND title_fr LIKE 'Armes%';
UPDATE resources SET body_en = COALESCE(body_en, 'Prohibited.') WHERE kind = 'restriction' AND title_fr = 'Stupéfiants';
UPDATE resources SET body_en = COALESCE(body_en, 'Accepted only with a safety data sheet and compliant packaging.') WHERE kind = 'restriction' AND title_fr LIKE 'Matières dangereuses%';
UPDATE resources SET body_en = COALESCE(body_en, 'Health authority approval required.') WHERE kind = 'restriction' AND title_fr = 'Médicaments';
UPDATE resources SET body_en = COALESCE(body_en, 'Traceability documents and permits required.') WHERE kind = 'restriction' AND title_fr = 'Minerais';
UPDATE resources SET body_en = COALESCE(body_en, 'Sanitary or phytosanitary certificates depending on the product.') WHERE kind = 'restriction' AND title_fr = 'Denrées périssables';
UPDATE resources SET body_en = COALESCE(body_en, 'Issued by the shipping line. It proves loading, describes the goods and is a document of title: without the original (or its electronic version), the container cannot be collected at the port.') WHERE kind = 'document_type' AND sort_order = 1;
UPDATE resources SET body_en = COALESCE(body_en, 'Document for an air shipment, issued by the airline or agent. Its number lets you track the shipment with the airline.') WHERE kind = 'document_type' AND sort_order = 2;
UPDATE resources SET body_en = COALESCE(body_en, 'Road transport contract. Signed at pickup and delivery, it serves as evidence if reservations are made.') WHERE kind = 'document_type' AND sort_order = 3;
UPDATE resources SET body_en = COALESCE(body_en, 'Issued by the seller. It gives the exact description, quantity, value and Incoterm. Customs calculates duties from it.') WHERE kind = 'document_type' AND sort_order = 4;
UPDATE resources SET body_en = COALESCE(body_en, 'Details of each package: contents, gross and net weight, dimensions, marks. It speeds up inspection and clearance.') WHERE kind = 'document_type' AND sort_order = 5;
UPDATE resources SET body_en = COALESCE(body_en, 'Certifies the country of manufacture. It may give access to reduced duties under regional agreements (COMESA, EAC, SADC).') WHERE kind = 'document_type' AND sort_order = 6;
UPDATE resources SET body_en = COALESCE(body_en, 'Document lodged with customs to place goods under a regime (import, export, transit). We prepare it for you.') WHERE kind = 'document_type' AND sort_order = 7;
