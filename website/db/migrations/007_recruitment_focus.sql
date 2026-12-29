set search_path = careers;

-- The rank structure is for staff only, so questions that describe it leave the public FAQ.
-- They stay under Admin > Content, and wording someone has edited is left alone.
update faqs set public_visibility = false where question in (
  'What is the difference between Head of Operations and Head of Staff?',
  'What does an Admin do?',
  'How do I become a Moderator?',
  'What is a Trial Mod?',
  'How do developers join?',
  'Who handles partnerships?');
update faqs set question = 'How do I contact the team?', answer = 'Use the Contact page. Only the people who handle your question can read it. For Bee Swarm or macro problems, use BSS help.'
  where question = 'How do I contact the appropriate department?' and answer = 'Use the Contact page and choose the department. Your message is only visible to authorized people for that department.';
update pages set body = replace(body, 'reduced motion and a table alternative to the organization chart.', 'and reduced motion.') where slug = 'accessibility';
