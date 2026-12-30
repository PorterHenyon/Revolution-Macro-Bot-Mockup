set search_path = careers;

-- Applications for Support Staff and BSS Helpers moved to Google Forms. Edited wording is left alone.
update faqs set answer = 'Yes. Support Staff and BSS Helpers have separate forms, so fill in one for each.'
  where answer = 'Yes, you can apply to each open listing once. A withdrawn application can be submitted again while the listing is open.';
update faqs set answer = 'For Support Staff, if nobody contacts you within 2 weeks, your application was not successful. BSS Helpers has no set time.'
  where answer = 'No response time is promised unless a listing states one.';
update faqs set answer = 'There is no status page for the Google Forms. If you are picked, the team contacts you on Discord. If you applied through a listing on this site instead, sign in and open My applications.'
  where answer = 'Sign in and open My applications to see its status and any messages.';
update pages set body = replace(body, E'Discord username and portfolio links are optional.\n\n', E'Discord username and portfolio links are optional.\n\nGoogle Forms\nSupport Staff and BSS Helper applications are filled in on Google Forms, not on this site. They ask for things like your Discord username and user ID and your time zone, and the Support Staff form also asks your age. Google stores those answers, and withdrawing or deleting an account here does not remove them.\n\n')
  where slug = 'applicant-privacy' and body not like '%Google Forms%';
