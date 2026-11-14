-- Vollmacht Center: publish the owner's three digitized standard Vollmacht templates.
--
-- These are the plain-language mandate forms people normally write by hand
-- (Einzelvollmacht Mobilfunk, Energie-/Wasserversorgung, Krankenkasse/Sozialbehörden).
-- The owner digitized them and is the approver: a Vollmacht is the grantor's own
-- declaration, not legal advice, so no external legal review is required. The
-- fixed wording is versioned and immutable; the signable parts are the uppercase
-- placeholder tokens that the customer fills in. Additive only — no table, policy
-- or trigger changes.

insert into public.vollmacht_templates (
  template_key, provider_category, language, version, legal_text, authority_scope,
  review_status, approved_by, approved_at
) values
(
  'vollmacht.mobilfunk.de', 'telecom', 'de', 1,
  $text$EINZELVOLLMACHT FÜR MOBILFUNKANGELEGENHEITEN

Hiermit bevollmächtige ich,

Vollmachtgeber/in:
Vor- und Nachname: {{CUSTOMER_NAME}}
Geburtsdatum: {{CUSTOMER_BIRTH_DATE}}
Anschrift: {{CUSTOMER_ADDRESS}}
Rufnummer / Kundennummer: {{CUSTOMER_NUMBER}}

Herrn/Frau:
Vor- und Nachname: {{REPRESENTATIVE_NAME}}
Organisation: {{REPRESENTATIVE_ORGANIZATION}}
Anschrift: {{REPRESENTATIVE_ADDRESS}}

mich einmalig gegenüber dem Anbieter {{PROVIDER_NAME}} in folgender konkreter Angelegenheit zu vertreten:

{{TASK_DESCRIPTION}}

Erteilte Berechtigung: {{AUTHORITY_SCOPE}}

Diese Vollmacht erlischt automatisch nach Erledigung der oben genannten Angelegenheit, spätestens jedoch am {{EXPIRY_DATE}}.

Ort, Datum: {{SIGNING_DATE}}
Unterschrift des/der Vollmachtgebers/in: ___________________________$text$,
  array['provider_information','defined_existing_contract_change'], 'approved', 'Tarifberater24', now()
),
(
  'vollmacht.energie.de', 'energy', 'de', 1,
  $text$VOLLMACHT FÜR ENERGIE- UND WASSERVERSORGUNG

Hiermit bevollmächtige ich,

Vollmachtgeber/in:
Vor- und Nachname / Firma: {{CUSTOMER_NAME}}
Geburtsdatum: {{CUSTOMER_BIRTH_DATE}}
Anschrift: {{CUSTOMER_ADDRESS}}

Herrn/Frau:
Vor- und Nachname: {{REPRESENTATIVE_NAME}}
Organisation: {{REPRESENTATIVE_ORGANIZATION}}
Anschrift: {{REPRESENTATIVE_ADDRESS}}

mich gegenüber sämtlichen Energie- und Wasserversorgern sowie dem zuständigen Netzbetreiber {{PROVIDER_NAME}} für das Objekt {{PROPERTY_ADDRESS}} zu vertreten.

Die Vollmacht umfasst:
- Anmeldung, Ummeldung und Abmeldung der Zähler (Strom, Gas, Wasser, Fernwärme)
- Übermittlung von Zählerständen und Unterzeichnung von Übergabeprotokollen
- Abschluss, Anpassung und Kündigung von Versorgungsverträgen
- Einholung von Auskünften zu Tarifen, Abschlägen und Jahresabrechnungen

Erteilte Berechtigungen: {{AUTHORITY_SCOPE}}

Zählernummer: {{METER_NUMBER}}
Marktlokations-ID: {{MALO_ID}}

Diese Vollmacht gilt bis auf schriftlichen Widerruf.

Ort, Datum: {{SIGNING_DATE}}
Unterschrift des/der Vollmachtgebers/in: ___________________________$text$,
  array['provider_information','existing_contract_information','defined_existing_contract_change'], 'approved', 'Tarifberater24', now()
),
(
  'vollmacht.sozialbehoerden.de', 'authorities', 'de', 1,
  $text$VOLLMACHT FÜR KRANKENKASSE UND SOZIALBEHÖRDEN

Hiermit bevollmächtige ich,

Vollmachtgeber/in:
Vor- und Nachname: {{CUSTOMER_NAME}}
Geburtsdatum: {{CUSTOMER_BIRTH_DATE}}
Anschrift: {{CUSTOMER_ADDRESS}}
Versichertennummer / Kindergeldnummer: {{INSURANCE_NUMBER}}

Herrn/Frau:
Vor- und Nachname: {{REPRESENTATIVE_NAME}}
Organisation: {{REPRESENTATIVE_ORGANIZATION}}
Anschrift: {{REPRESENTATIVE_ADDRESS}}

mich gegenüber {{PROVIDER_NAME}} in allen leistungs- und versicherungsrechtlichen Angelegenheiten zu vertreten.

Der/Die Bevollmächtigte ist insbesondere befugt:
- Anträge zu stellen, Unterlagen einzureichen und Auskünfte einzuholen
- Bescheide, Bescheinigungen und Korrespondenz entgegenzunehmen
- Widersprüche einzulegen und Erklärungen abzugeben
- Akteneinsicht gemäß § 25 SGB X zu nehmen

Erteilte Berechtigungen: {{AUTHORITY_SCOPE}}

Die Weitergabe dieser Vollmacht an Dritte (Untervollmacht) ist nicht gestattet. Sie gilt bis auf schriftlichen Widerruf.

Ort, Datum: {{SIGNING_DATE}}
Unterschrift des/der Vollmachtgebers/in: ___________________________$text$,
  array['provider_information','existing_contract_information','defined_existing_contract_change'], 'approved', 'Tarifberater24', now()
)
on conflict (template_key, version) do nothing;
