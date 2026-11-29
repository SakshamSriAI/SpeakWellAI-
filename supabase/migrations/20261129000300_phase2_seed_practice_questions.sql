-- Phase 2: Initial curated practice questions seed (idempotent)

insert into public.practice_questions (id, category, difficulty, question_text, language, is_active)
values
  (
    'a1000000-0000-4000-8000-000000000001',
    'technical_interview',
    'beginner',
    'Walk me through a project you built in college. What problem did it solve and what was your specific contribution?',
    'en-IN',
    true
  ),
  (
    'a1000000-0000-4000-8000-000000000002',
    'technical_interview',
    'intermediate',
    'Explain the difference between a REST API and a database query, and describe how you debugged a slow endpoint or bug recently.',
    'en-IN',
    true
  ),
  (
    'a1000000-0000-4000-8000-000000000003',
    'hr_interview',
    'beginner',
    'Tell me about yourself, your educational background, and why you are interested in this role.',
    'en-IN',
    true
  ),
  (
    'a1000000-0000-4000-8000-000000000004',
    'hr_interview',
    'intermediate',
    'Describe a time you had a disagreement in a college team or internship. How did you handle it constructively?',
    'en-IN',
    true
  ),
  (
    'a1000000-0000-4000-8000-000000000005',
    'college_viva',
    'beginner',
    'Summarize the objective, architecture, and real-world use case of your final-year project in two minutes.',
    'en-IN',
    true
  ),
  (
    'a1000000-0000-4000-8000-000000000006',
    'college_viva',
    'intermediate',
    'Why did you choose this technology stack over alternatives, and what are its main limitations?',
    'en-IN',
    true
  ),
  (
    'a1000000-0000-4000-8000-000000000007',
    'presentation',
    'intermediate',
    'Present a two-minute pitch for a product or campus initiative to a panel of non-technical stakeholders.',
    'en-IN',
    true
  ),
  (
    'a1000000-0000-4000-8000-000000000008',
    'presentation',
    'advanced',
    'Your live demo fails mid-presentation. Explain the key takeaway clearly and keep the audience engaged without slides.',
    'en-IN',
    true
  ),
  (
    'a1000000-0000-4000-8000-000000000009',
    'workplace_communication',
    'beginner',
    'Give a concise daily stand-up update covering what you completed yesterday, what you are working on today, and any blockers.',
    'en-IN',
    true
  ),
  (
    'a1000000-0000-4000-8000-000000000010',
    'workplace_communication',
    'intermediate',
    'You need two extra days to finish a feature before a sprint deadline. Explain the delay and propose a plan to your manager.',
    'en-IN',
    true
  ),
  (
    'a1000000-0000-4000-8000-000000000011',
    'everyday_conversation',
    'beginner',
    'Introduce yourself to a new colleague or classmate over lunch and ask about their work or interests naturally.',
    'en-IN',
    true
  ),
  (
    'a1000000-0000-4000-8000-000000000012',
    'everyday_conversation',
    'intermediate',
    'Apne hometown aur wahan ke favorite local food ya culture ke baare mein naturally baat kijiye, jaise aap ek naye dost ko bata rahe ho.',
    'hinglish',
    true
  )
on conflict (id) do nothing;
