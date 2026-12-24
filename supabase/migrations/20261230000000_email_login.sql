-- An email address alone now opens someone's page, on any device. For that the server keeps each
-- link's secret, encrypted with a key that only the app holds (never the database).
alter table public.invitations add column sealed_secret text;

update public.settings set
  email_body_en = replace(email_body_en, 'This link is yours alone, so please keep this email: you’ll need it to come back to your page.',
    'This link is yours alone. To come back later, on any device, just go to the website and enter your email address.'),
  email_body_fr = replace(email_body_fr, 'Ce lien n’appartient qu’à toi. Garde bien cet e-mail : il te servira à revenir sur ta page.',
    'Ce lien n’appartient qu’à toi. Pour revenir plus tard, sur n’importe quel appareil, va simplement sur le site et entre ton adresse e-mail.');
