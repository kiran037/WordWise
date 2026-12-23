/* ==========================================================================
   WordWise — Curated Vocabulary Dataset (112 Unique English Words)
   Categories:
     1. Daily English
     2. Academic English
     3. Professional English
     4. Advanced Vocabulary
     5. Personality and Emotions
     6. Communication
     7. Commonly Confused Words
   ========================================================================== */

(function (WW) {
  "use strict";

  WW.CATEGORIES = [
    "Daily English",
    "Academic English",
    "Professional English",
    "Advanced Vocabulary",
    "Personality and Emotions",
    "Communication",
    "Commonly Confused Words"
  ];

  WW.DIFFICULTIES = ["Easy", "Medium", "Hard"];

  WW.WORDS = [
    // ========================================================================
    // 1. Daily English (16 words)
    // ========================================================================
    {
      id: 1,
      word: "Abundant",
      pronunciation: "/əˈbʌn.dənt/",
      partOfSpeech: "Adjective",
      meaning: "Existing or available in large quantities; plentiful.",
      explanation: "Used when there is more than enough of something good or useful, such as food, sunshine, or opportunities.",
      example: "The orchard produced an abundant harvest of apples this autumn.",
      difficulty: "Easy",
      category: "Daily English"
    },
    {
      id: 2,
      word: "Benevolent",
      pronunciation: "/bəˈnev.ə.lənt/",
      partOfSpeech: "Adjective",
      meaning: "Well-meaning, kind, and genuinely helpful to others.",
      explanation: "Describes a person, action, or organization motivated by goodwill and a desire to do good.",
      example: "A benevolent neighbor brought warm soup when our family was unwell.",
      difficulty: "Medium",
      category: "Daily English"
    },
    {
      id: 3,
      word: "Candid",
      pronunciation: "/ˈkæn.dɪd/",
      partOfSpeech: "Adjective",
      meaning: "Truthful, straightforward, and frank in expression.",
      explanation: "Used when someone speaks honestly without hiding uncomfortable facts, or for unposed photographs.",
      example: "Thank you for your candid advice about my study schedule.",
      difficulty: "Easy",
      category: "Daily English"
    },
    {
      id: 4,
      word: "Diligent",
      pronunciation: "/ˈdɪl.ɪ.dʒənt/",
      partOfSpeech: "Adjective",
      meaning: "Showing careful, steady, and persistent effort in work or study.",
      explanation: "Describes someone who pays attention to detail and keeps working consistently until a task is complete.",
      example: "Her diligent preparation helped her pass every semester exam with confidence.",
      difficulty: "Easy",
      category: "Daily English"
    },
    {
      id: 5,
      word: "Flexible",
      pronunciation: "/ˈflek.sə.bəl/",
      partOfSpeech: "Adjective",
      meaning: "Able to adapt easily to new conditions or bend without breaking.",
      explanation: "Can describe physical bending, open-minded thinking, or schedules that can be adjusted smoothly.",
      example: "Our study group chose a flexible schedule so everyone could attend.",
      difficulty: "Easy",
      category: "Daily English"
    },
    {
      id: 6,
      word: "Gratitude",
      pronunciation: "/ˈɡræt.ɪ.tjuːd/",
      partOfSpeech: "Noun",
      meaning: "The quality of being thankful and ready to show appreciation.",
      explanation: "A warm feeling of thankfulness for kindness, help, or positive moments in everyday life.",
      example: "She expressed sincere gratitude to her mentors after graduation.",
      difficulty: "Easy",
      category: "Daily English"
    },
    {
      id: 7,
      word: "Humble",
      pronunciation: "/ˈhʌm.bəl/",
      partOfSpeech: "Adjective",
      meaning: "Having a modest view of one's own importance; not arrogant.",
      explanation: "Used for people who stay grounded and polite even after achieving impressive success.",
      example: "Despite winning the national prize, he remained humble and approachable.",
      difficulty: "Easy",
      category: "Daily English"
    },
    {
      id: 8,
      word: "Inevitably",
      pronunciation: "/ɪˈnev.ɪ.tə.bli/",
      partOfSpeech: "Adverb",
      meaning: "As is certain to happen; unavoidably.",
      explanation: "Used to describe an outcome that will definitely occur regardless of small delays or efforts.",
      example: "Rushing through the final chapter inevitably leads to careless mistakes.",
      difficulty: "Medium",
      category: "Daily English"
    },
    {
      id: 9,
      word: "Leisure",
      pronunciation: "/ˈleʒ.ər/",
      partOfSpeech: "Noun",
      meaning: "Free time when one is not working or studying.",
      explanation: "Refers to relaxed hours spent on hobbies, reading, travel, or spending time with loved ones.",
      example: "During her leisure hours, Maya enjoys sketching landscapes in the park.",
      difficulty: "Easy",
      category: "Daily English"
    },
    {
      id: 10,
      word: "Moderate",
      pronunciation: "/ˈmɒd.ər.ət/",
      partOfSpeech: "Adjective",
      meaning: "Average in amount, intensity, or degree; avoiding extremes.",
      explanation: "Describes balanced choices, mild weather, or reasonable portions that are neither too much nor too little.",
      example: "Doctors recommend moderate exercise each day to keep energy levels steady.",
      difficulty: "Easy",
      category: "Daily English"
    },
    {
      id: 11,
      word: "Nourish",
      pronunciation: "/ˈnʌr.ɪʃ/",
      partOfSpeech: "Verb",
      meaning: "To provide food or care necessary for health and growth.",
      explanation: "Used literally for healthy food and figuratively for supporting ideas, friendships, or talents.",
      example: "Fresh fruits and vegetables nourish the body throughout busy exam weeks.",
      difficulty: "Easy",
      category: "Daily English"
    },
    {
      id: 12,
      word: "Prompt",
      pronunciation: "/prɒmpt/",
      partOfSpeech: "Adjective",
      meaning: "Done quickly and without unnecessary delay; punctual.",
      explanation: "Describes timely replies, arrivals, or actions that show respect for other people's time.",
      example: "We appreciated her prompt reply to our question about the assignment.",
      difficulty: "Easy",
      category: "Daily English"
    },
    {
      id: 13,
      word: "Reliable",
      pronunciation: "/rɪˈlaɪ.ə.bəl/",
      partOfSpeech: "Adjective",
      meaning: "Consistently good in quality or performance; able to be trusted.",
      explanation: "Used for friends, tools, or sources of information that you can depend on every time.",
      example: "A reliable alarm clock is essential during early morning lectures.",
      difficulty: "Easy",
      category: "Daily English"
    },
    {
      id: 14,
      word: "Sincere",
      pronunciation: "/sɪnˈsɪər/",
      partOfSpeech: "Adjective",
      meaning: "Free from pretense or deceit; genuinely felt and honest.",
      explanation: "Describes apologies, compliments, or feelings that truly come from the heart.",
      example: "His sincere apology quickly repaired the misunderstanding between them.",
      difficulty: "Easy",
      category: "Daily English"
    },
    {
      id: 15,
      word: "Thrive",
      pronunciation: "/θraɪv/",
      partOfSpeech: "Verb",
      meaning: "To grow, develop, or succeed vigorously.",
      explanation: "Used for plants growing strongly, businesses flourishing, or learners excelling in supportive spaces.",
      example: "Students thrive when they receive clear feedback and encouragement.",
      difficulty: "Easy",
      category: "Daily English"
    },
    {
      id: 16,
      word: "Vivid",
      pronunciation: "/ˈvɪv.ɪd/",
      partOfSpeech: "Adjective",
      meaning: "Producing clear, bright, and powerful images in the mind.",
      explanation: "Used to describe striking colors, unforgettable memories, or highly detailed storytelling.",
      example: "She still has a vivid memory of her first day on campus.",
      difficulty: "Easy",
      category: "Daily English"
    },

    // ========================================================================
    // 2. Academic English (16 words)
    // ========================================================================
    {
      id: 17,
      word: "Analyze",
      pronunciation: "/ˈæn.ə.laɪz/",
      partOfSpeech: "Verb",
      meaning: "To examine something carefully in detail to understand or explain it.",
      explanation: "A core academic skill where you break a topic, text, or dataset into parts to find patterns and meaning.",
      example: "In this essay, students must analyze the main causes of urban pollution.",
      difficulty: "Easy",
      category: "Academic English"
    },
    {
      id: 18,
      word: "Ambiguous",
      pronunciation: "/æmˈbɪɡ.ju.əs/",
      partOfSpeech: "Adjective",
      meaning: "Open to more than one interpretation; not having a single clear meaning.",
      explanation: "Often used when a sentence, survey question, or research finding could be understood in multiple ways.",
      example: "The wording of the exam question was ambiguous and confused several students.",
      difficulty: "Medium",
      category: "Academic English"
    },
    {
      id: 19,
      word: "Cite",
      pronunciation: "/saɪt/",
      partOfSpeech: "Verb",
      meaning: "To refer to a book, article, or author as evidence or a source.",
      explanation: "In academic writing, citing sources gives proper credit to original researchers and strengthens your argument.",
      example: "Always cite at least three scholarly journals in your research paper.",
      difficulty: "Easy",
      category: "Academic English"
    },
    {
      id: 20,
      word: "Coherent",
      pronunciation: "/kəʊˈhɪə.rənt/",
      partOfSpeech: "Adjective",
      meaning: "Logical, consistent, and clearly connected as a whole.",
      explanation: "Describes an essay, presentation, or theory whose ideas flow smoothly from one point to the next.",
      example: "Good outlines help writers build a coherent argument from start to finish.",
      difficulty: "Medium",
      category: "Academic English"
    },
    {
      id: 21,
      word: "Comprehensive",
      pronunciation: "/ˌkɒm.prɪˈhen.sɪv/",
      partOfSpeech: "Adjective",
      meaning: "Including all or nearly all elements or aspects of something.",
      explanation: "Describes thorough guides, reviews, or studies that leave out very little important information.",
      example: "The textbook offers a comprehensive overview of modern world history.",
      difficulty: "Medium",
      category: "Academic English"
    },
    {
      id: 22,
      word: "Correlate",
      pronunciation: "/ˈkɒr.ə.leɪt/",
      partOfSpeech: "Verb",
      meaning: "To have a mutual relationship or connection between two or more things.",
      explanation: "Used in science and statistics when changes in one factor appear alongside changes in another.",
      example: "Regular reading habits often correlate with stronger writing skills.",
      difficulty: "Medium",
      category: "Academic English"
    },
    {
      id: 23,
      word: "Empirical",
      pronunciation: "/ɪmˈpɪr.ɪ.kəl/",
      partOfSpeech: "Adjective",
      meaning: "Based on observation, measurement, or experiment rather than pure theory.",
      explanation: "Highlights evidence gathered directly from real-world data, surveys, or laboratory testing.",
      example: "The hypothesis was finally supported by empirical data from five trials.",
      difficulty: "Hard",
      category: "Academic English"
    },
    {
      id: 24,
      word: "Evaluate",
      pronunciation: "/ɪˈvæl.ju.eɪt/",
      partOfSpeech: "Verb",
      meaning: "To judge or assess the value, quality, or significance of something.",
      explanation: "Involves weighing strengths and weaknesses carefully before reaching a reasoned conclusion.",
      example: "Critically evaluate both sources before choosing which one to trust.",
      difficulty: "Easy",
      category: "Academic English"
    },
    {
      id: 25,
      word: "Hypothesis",
      pronunciation: "/haɪˈpɒθ.ə.sɪs/",
      partOfSpeech: "Noun",
      meaning: "A proposed explanation made as a starting point for investigation.",
      explanation: "An educated prediction that scientists and researchers test through experiments and analysis.",
      example: "Their team designed a controlled experiment to test the new hypothesis.",
      difficulty: "Medium",
      category: "Academic English"
    },
    {
      id: 26,
      word: "Methodology",
      pronunciation: "/ˌmeθ.əˈdɒl.ə.dʒi/",
      partOfSpeech: "Noun",
      meaning: "A system of methods and principles used in a particular field or study.",
      explanation: "Explains the step-by-step approach a researcher followed to collect and analyze information.",
      example: "Chapter three describes the methodology used to survey college students.",
      difficulty: "Medium",
      category: "Academic English"
    },
    {
      id: 27,
      word: "Nuance",
      pronunciation: "/ˈnjuː.ɑːns/",
      partOfSpeech: "Noun",
      meaning: "A subtle difference or shade of meaning, expression, or tone.",
      explanation: "Helps describe fine details that distinguish closely related ideas, words, or arguments.",
      example: "Close reading reveals every nuance in the poet's choice of imagery.",
      difficulty: "Medium",
      category: "Academic English"
    },
    {
      id: 28,
      word: "Paradigm",
      pronunciation: "/ˈpær.ə.daɪm/",
      partOfSpeech: "Noun",
      meaning: "A typical example, pattern, or framework of how something is understood.",
      explanation: "Often refers to an established way of thinking that can shift when major discoveries occur.",
      example: "Digital libraries created a new paradigm for academic research worldwide.",
      difficulty: "Hard",
      category: "Academic English"
    },
    {
      id: 29,
      word: "Plausible",
      pronunciation: "/ˈplɔː.zə.bəl/",
      partOfSpeech: "Adjective",
      meaning: "Seeming reasonable, believable, or likely to be true.",
      explanation: "Used for explanations or theories that sound logical even before they are completely proven.",
      example: "She offered a plausible explanation for the unexpected drop in temperature.",
      difficulty: "Medium",
      category: "Academic English"
    },
    {
      id: 30,
      word: "Scrutinize",
      pronunciation: "/ˈskruː.tɪ.naɪz/",
      partOfSpeech: "Verb",
      meaning: "To examine or inspect closely and thoroughly.",
      explanation: "Stronger than just looking; it implies checking every detail for accuracy, errors, or hidden meaning.",
      example: "Reviewers scrutinize every reference before publishing a journal article.",
      difficulty: "Hard",
      category: "Academic English"
    },
    {
      id: 31,
      word: "Synthesize",
      pronunciation: "/ˈsɪn.θə.saɪz/",
      partOfSpeech: "Verb",
      meaning: "To combine different ideas or sources into a coherent whole.",
      explanation: "In literature reviews, you synthesize findings from several papers instead of listing them separately.",
      example: "The final chapter helps readers synthesize concepts from earlier units.",
      difficulty: "Hard",
      category: "Academic English"
    },
    {
      id: 32,
      word: "Substantiate",
      pronunciation: "/səbˈstæn.ʃi.eɪt/",
      partOfSpeech: "Verb",
      meaning: "To provide evidence to support or prove the truth of a claim.",
      explanation: "Strong arguments need facts, examples, or data to substantiate key statements.",
      example: "Please substantiate your conclusion with statistics from reliable reports.",
      difficulty: "Hard",
      category: "Academic English"
    },

    // ========================================================================
    // 3. Professional English (16 words)
    // ========================================================================
    {
      id: 33,
      word: "Accountable",
      pronunciation: "/əˈkaʊn.tə.bəl/",
      partOfSpeech: "Adjective",
      meaning: "Responsible for one's actions and expected to explain or justify them.",
      explanation: "Valued in teams and leadership where people take clear ownership of both results and mistakes.",
      example: "Each member remained accountable for completing their section before Friday.",
      difficulty: "Medium",
      category: "Professional English"
    },
    {
      id: 34,
      word: "Agile",
      pronunciation: "/ˈædʒ.aɪl/",
      partOfSpeech: "Adjective",
      meaning: "Able to move, think, or adapt quickly and easily.",
      explanation: "Common in business and software teams that adjust rapidly to changing needs and feedback.",
      example: "An agile team can respond to customer feedback without delaying the launch.",
      difficulty: "Easy",
      category: "Professional English"
    },
    {
      id: 35,
      word: "Benchmark",
      pronunciation: "/ˈbentʃ.mɑːrk/",
      partOfSpeech: "Noun",
      meaning: "A standard or point of reference against which things may be compared.",
      explanation: "Organizations use benchmarks to measure performance, quality, or progress over time.",
      example: "Last quarter's scores became the benchmark for measuring team growth.",
      difficulty: "Medium",
      category: "Professional English"
    },
    {
      id: 36,
      word: "Collaborate",
      pronunciation: "/kəˈlæb.ə.reɪt/",
      partOfSpeech: "Verb",
      meaning: "To work jointly with others on an activity or project.",
      explanation: "Highlights shared effort, open communication, and combining different strengths toward one goal.",
      example: "Designers and developers collaborate closely to craft smooth user flows.",
      difficulty: "Easy",
      category: "Professional English"
    },
    {
      id: 37,
      word: "Consensus",
      pronunciation: "/kənˈsen.səs/",
      partOfSpeech: "Noun",
      meaning: "A general agreement reached by a group of people.",
      explanation: "Describes a decision that most or all participants support after discussion.",
      example: "After a thoughtful meeting, the committee reached a consensus on the budget.",
      difficulty: "Medium",
      category: "Professional English"
    },
    {
      id: 38,
      word: "Delegate",
      pronunciation: "/ˈdel.ɪ.ɡeɪt/",
      partOfSpeech: "Verb",
      meaning: "To entrust a task or responsibility to another person.",
      explanation: "Effective leaders delegate work clearly so projects finish on time and teammates grow.",
      example: "She learned to delegate research tasks instead of doing everything alone.",
      difficulty: "Medium",
      category: "Professional English"
    },
    {
      id: 39,
      word: "Feasible",
      pronunciation: "/ˈfiː.zə.bəl/",
      partOfSpeech: "Adjective",
      meaning: "Possible and practical to achieve with available resources.",
      explanation: "Used when evaluating whether a plan, deadline, or budget is realistic in practice.",
      example: "Completing the redesign in two weeks is feasible with a focused plan.",
      difficulty: "Medium",
      category: "Professional English"
    },
    {
      id: 40,
      word: "Initiative",
      pronunciation: "/ɪˈnɪʃ.ə.tɪv/",
      partOfSpeech: "Noun",
      meaning: "The ability to assess and begin tasks independently without being told.",
      explanation: "Also refers to a fresh program or plan launched to solve an important problem.",
      example: "Taking the initiative to organize study notes impressed the entire department.",
      difficulty: "Medium",
      category: "Professional English"
    },
    {
      id: 41,
      word: "Leverage",
      pronunciation: "/ˈliː.vər.ɪdʒ/",
      partOfSpeech: "Verb",
      meaning: "To use something already available to maximum advantage.",
      explanation: "Often used in careers and business when applying skills, tools, or networks effectively.",
      example: "You can leverage your presentation skills to lead client workshops.",
      difficulty: "Medium",
      category: "Professional English"
    },
    {
      id: 42,
      word: "Mitigate",
      pronunciation: "/ˈmɪt.ɪ.ɡeɪt/",
      partOfSpeech: "Verb",
      meaning: "To make something less severe, serious, or painful.",
      explanation: "Common when discussing how to reduce risks, delays, or negative impacts before they escalate.",
      example: "Regular backups help mitigate the risk of losing important project files.",
      difficulty: "Hard",
      category: "Professional English"
    },
    {
      id: 43,
      word: "Objective",
      pronunciation: "/əbˈdʒek.tɪv/",
      partOfSpeech: "Adjective",
      meaning: "Not influenced by personal feelings or opinions; based on facts.",
      explanation: "Valued in reviews, journalism, and workplace decisions where fairness matters most.",
      example: "An objective review focuses on evidence rather than personal preference.",
      difficulty: "Easy",
      category: "Professional English"
    },
    {
      id: 44,
      word: "Pragmatic",
      pronunciation: "/præɡˈmæt.ɪk/",
      partOfSpeech: "Adjective",
      meaning: "Dealing with problems sensibly and realistically based on practical facts.",
      explanation: "Describes people who prefer workable, real-world solutions over unrealistic theories.",
      example: "We took a pragmatic approach by launching the core features first.",
      difficulty: "Hard",
      category: "Professional English"
    },
    {
      id: 45,
      word: "Prioritize",
      pronunciation: "/praɪˈɒr.ɪ.taɪz/",
      partOfSpeech: "Verb",
      meaning: "To arrange or treat tasks in order of importance or urgency.",
      explanation: "Helps manage busy schedules by completing high-impact work before minor details.",
      example: "Always prioritize urgent deadlines before checking routine messages.",
      difficulty: "Easy",
      category: "Professional English"
    },
    {
      id: 46,
      word: "Proficiency",
      pronunciation: "/prəˈfɪʃ.ən.si/",
      partOfSpeech: "Noun",
      meaning: "A high degree of competence, skill, or expertise.",
      explanation: "Frequently used on resumes for languages, software tools, or technical abilities.",
      example: "Daily practice quickly builds proficiency in spoken and written English.",
      difficulty: "Medium",
      category: "Professional English"
    },
    {
      id: 47,
      word: "Streamline",
      pronunciation: "/ˈstriːm.laɪn/",
      partOfSpeech: "Verb",
      meaning: "To make a system or process simpler, faster, and more efficient.",
      explanation: "Describes removing unnecessary steps so teams or workflows run smoothly.",
      example: "Using templates helped streamline the weekly reporting process.",
      difficulty: "Medium",
      category: "Professional English"
    },
    {
      id: 48,
      word: "Transparent",
      pronunciation: "/trænˈspær.ənt/",
      partOfSpeech: "Adjective",
      meaning: "Open, honest, and easy to see through or understand.",
      explanation: "In workplaces, transparent policies build trust because everyone knows how decisions are made.",
      example: "Transparent communication keeps teams aligned during major changes.",
      difficulty: "Easy",
      category: "Professional English"
    },

    // ========================================================================
    // 4. Advanced Vocabulary (16 words)
    // ========================================================================
    {
      id: 49,
      word: "Alacrity",
      pronunciation: "/əˈlæk.rə.ti/",
      partOfSpeech: "Noun",
      meaning: "Brisk and cheerful readiness to do something.",
      explanation: "Suggests enthusiastic eagerness rather than reluctant obedience.",
      example: "She accepted the invitation to lead the seminar with alacrity.",
      difficulty: "Hard",
      category: "Advanced Vocabulary"
    },
    {
      id: 50,
      word: "Ephemeral",
      pronunciation: "/ɪˈfem.ər.əl/",
      partOfSpeech: "Adjective",
      meaning: "Lasting for only a very short time.",
      explanation: "Often used poetically for fleeting moments like sunsets, trends, or spring blossoms.",
      example: "Online trends are often ephemeral, fading almost as quickly as they rise.",
      difficulty: "Hard",
      category: "Advanced Vocabulary"
    },
    {
      id: 51,
      word: "Esoteric",
      pronunciation: "/ˌes.əˈter.ɪk/",
      partOfSpeech: "Adjective",
      meaning: "Intended for or understood by only a small group with specialized knowledge.",
      explanation: "Describes niche topics, technical jargon, or obscure references outsiders rarely know.",
      example: "The lecture was filled with esoteric terms that puzzled new students.",
      difficulty: "Hard",
      category: "Advanced Vocabulary"
    },
    {
      id: 52,
      word: "Fastidious",
      pronunciation: "/fæsˈtɪd.i.əs/",
      partOfSpeech: "Adjective",
      meaning: "Very attentive to accuracy, cleanliness, and fine details.",
      explanation: "Describes someone who holds very high standards and notices tiny flaws others miss.",
      example: "The editor is fastidious about punctuation and consistent formatting.",
      difficulty: "Hard",
      category: "Advanced Vocabulary"
    },
    {
      id: 53,
      word: "Idiosyncratic",
      pronunciation: "/ˌɪd.i.ə.sɪŋˈkræt.ɪk/",
      partOfSpeech: "Adjective",
      meaning: "Unusual, distinctive, or peculiar to an individual.",
      explanation: "Used for unique personal habits, artistic styles, or quirks that stand out from the norm.",
      example: "The novelist is loved for her idiosyncratic humor and sharp observations.",
      difficulty: "Hard",
      category: "Advanced Vocabulary"
    },
    {
      id: 54,
      word: "Luminous",
      pronunciation: "/ˈluː.mɪ.nəs/",
      partOfSpeech: "Adjective",
      meaning: "Full of or shedding bright, steady light; brilliantly clear.",
      explanation: "Used literally for glowing stars or screens, and figuratively for exceptionally clear prose.",
      example: "The lantern cast a luminous glow across the quiet library courtyard.",
      difficulty: "Medium",
      category: "Advanced Vocabulary"
    },
    {
      id: 55,
      word: "Meticulous",
      pronunciation: "/məˈtɪk.jʊ.ləs/",
      partOfSpeech: "Adjective",
      meaning: "Showing great attention to detail; very careful and precise.",
      explanation: "Describes thorough craftsmanship, research notes, or careful planning with minimal errors.",
      example: "Meticulous planning ensured the college conference ran right on schedule.",
      difficulty: "Hard",
      category: "Advanced Vocabulary"
    },
    {
      id: 56,
      word: "Obfuscate",
      pronunciation: "/ˈɒb.fʌs.keɪt/",
      partOfSpeech: "Verb",
      meaning: "To intentionally make something obscure, unclear, or confusing.",
      explanation: "Often used when overly complex language hides a simple truth or responsibility.",
      example: "Heavy jargon can obfuscate ideas that would be clear in plain English.",
      difficulty: "Hard",
      category: "Advanced Vocabulary"
    },
    {
      id: 57,
      word: "Panacea",
      pronunciation: "/ˌpæn.əˈsiː.ə/",
      partOfSpeech: "Noun",
      meaning: "A supposed solution or remedy for all difficulties or diseases.",
      explanation: "Often used cautiously to remind people that no single tool solves every complex issue.",
      example: "Technology is helpful, but it is not a panacea for every classroom challenge.",
      difficulty: "Hard",
      category: "Advanced Vocabulary"
    },
    {
      id: 58,
      word: "Pervasive",
      pronunciation: "/pəˈveɪ.sɪv/",
      partOfSpeech: "Adjective",
      meaning: "Spreading widely throughout an area or group of people.",
      explanation: "Describes influences, moods, or technologies that seem to be present almost everywhere.",
      example: "Smartphones have had a pervasive impact on how students read and study.",
      difficulty: "Hard",
      category: "Advanced Vocabulary"
    },
    {
      id: 59,
      word: "Quintessential",
      pronunciation: "/ˌkwɪn.tɪˈsen.ʃəl/",
      partOfSpeech: "Adjective",
      meaning: "Representing the most perfect or typical example of a quality or class.",
      explanation: "Used to point out the classic, defining model of something.",
      example: "A quiet corner table beside tall bookshelves is the quintessential study spot.",
      difficulty: "Hard",
      category: "Advanced Vocabulary"
    },
    {
      id: 60,
      word: "Recalcitrant",
      pronunciation: "/rɪˈkæl.sɪ.trənt/",
      partOfSpeech: "Adjective",
      meaning: "Having an obstinately uncooperative attitude toward authority or guidance.",
      explanation: "Describes people or problems that strongly resist control, rules, or easy fixes.",
      example: "The recalcitrant bug defied three quick patches before we found its cause.",
      difficulty: "Hard",
      category: "Advanced Vocabulary"
    },
    {
      id: 61,
      word: "Serendipity",
      pronunciation: "/ˌser.ənˈdɪp.ə.ti/",
      partOfSpeech: "Noun",
      meaning: "The occurrence of finding valuable or pleasant things by happy chance.",
      explanation: "Captures those fortunate surprises that happen when you are not even looking for them.",
      example: "Discovering that rare book on the top shelf was pure serendipity.",
      difficulty: "Medium",
      category: "Advanced Vocabulary"
    },
    {
      id: 62,
      word: "Tenacious",
      pronunciation: "/təˈneɪ.ʃəs/",
      partOfSpeech: "Adjective",
      meaning: "Holding firmly to something; persistent and determined not to give up.",
      explanation: "Describes learners, athletes, or problem-solvers who keep going despite setbacks.",
      example: "Her tenacious curiosity led her to uncover a brilliant alternative solution.",
      difficulty: "Hard",
      category: "Advanced Vocabulary"
    },
    {
      id: 63,
      word: "Ubiquitous",
      pronunciation: "/juːˈbɪk.wɪ.təs/",
      partOfSpeech: "Adjective",
      meaning: "Present, appearing, or found everywhere.",
      explanation: "Used when something has become so common that you encounter it almost constantly.",
      example: "Wireless headphones have become ubiquitous on college campuses.",
      difficulty: "Hard",
      category: "Advanced Vocabulary"
    },
    {
      id: 64,
      word: "Verisimilitude",
      pronunciation: "/ˌver.ɪ.sɪˈmɪl.ɪ.tjuːd/",
      partOfSpeech: "Noun",
      meaning: "The appearance of being true, realistic, or believable.",
      explanation: "Frequently used in literature and film criticism to praise lifelike detail and dialogue.",
      example: "Authentic dialogue gives historical novels a remarkable sense of verisimilitude.",
      difficulty: "Hard",
      category: "Advanced Vocabulary"
    },

    // ========================================================================
    // 5. Personality and Emotions (16 words)
    // ========================================================================
    {
      id: 65,
      word: "Altruistic",
      pronunciation: "/ˌæl.truˈɪs.tɪk/",
      partOfSpeech: "Adjective",
      meaning: "Showing selfless concern for the well-being of other people.",
      explanation: "Describes generous actions performed purely to help others without expecting rewards.",
      example: "Her altruistic decision to tutor younger students inspired the whole class.",
      difficulty: "Hard",
      category: "Personality and Emotions"
    },
    {
      id: 66,
      word: "Amiable",
      pronunciation: "/ˈeɪ.mi.ə.bəl/",
      partOfSpeech: "Adjective",
      meaning: "Having or displaying a friendly, pleasant, and agreeable manner.",
      explanation: "Describes warm, easy-going people who make newcomers feel comfortable quickly.",
      example: "The amiable librarian greeted every visitor with a welcoming smile.",
      difficulty: "Medium",
      category: "Personality and Emotions"
    },
    {
      id: 67,
      word: "Apathetic",
      pronunciation: "/ˌæp.əˈθet.ɪk/",
      partOfSpeech: "Adjective",
      meaning: "Showing or feeling little or no interest, enthusiasm, or concern.",
      explanation: "Describes emotional indifference toward events or topics that normally invite reaction.",
      example: "Clear real-world examples help motivate apathetic listeners during lectures.",
      difficulty: "Medium",
      category: "Personality and Emotions"
    },
    {
      id: 68,
      word: "Compassionate",
      pronunciation: "/kəmˈpæʃ.ən.ət/",
      partOfSpeech: "Adjective",
      meaning: "Feeling or showing sympathy and concern for others' suffering.",
      explanation: "Goes beyond noticing pain; it reflects a sincere desire to comfort and support.",
      example: "A compassionate teacher notices when a quiet student needs extra encouragement.",
      difficulty: "Easy",
      category: "Personality and Emotions"
    },
    {
      id: 69,
      word: "Composed",
      pronunciation: "/kəmˈpəʊzd/",
      partOfSpeech: "Adjective",
      meaning: "Calm, balanced, and in full control of one's feelings.",
      explanation: "Used when someone stays steady and thoughtful even in stressful moments.",
      example: "Despite the sudden question, Rohan stayed composed and answered clearly.",
      difficulty: "Medium",
      category: "Personality and Emotions"
    },
    {
      id: 70,
      word: "Conscientious",
      pronunciation: "/ˌkɒn.ʃiˈen.ʃəs/",
      partOfSpeech: "Adjective",
      meaning: "Wishing to do one's work or duty well and thoroughly.",
      explanation: "Describes reliable, thoughtful people who care deeply about doing the right thing.",
      example: "As a conscientious teammate, she always double-checks her work before sharing.",
      difficulty: "Hard",
      category: "Personality and Emotions"
    },
    {
      id: 71,
      word: "Ecstatic",
      pronunciation: "/ɪkˈstæt.ɪk/",
      partOfSpeech: "Adjective",
      meaning: "Feeling or expressing overwhelming happiness or joyful excitement.",
      explanation: "A much stronger word than 'happy,' ideal for celebrating major achievements.",
      example: "The debate team was ecstatic after reaching the regional finals.",
      difficulty: "Medium",
      category: "Personality and Emotions"
    },
    {
      id: 72,
      word: "Empathetic",
      pronunciation: "/ˌem.pəˈθet.ɪk/",
      partOfSpeech: "Adjective",
      meaning: "Able to understand and share the feelings of another person.",
      explanation: "Describes someone who can step into another person's perspective with warmth and care.",
      example: "Empathetic listening strengthens both friendships and collaborative teams.",
      difficulty: "Medium",
      category: "Personality and Emotions"
    },
    {
      id: 73,
      word: "Gregarious",
      pronunciation: "/ɡrɪˈɡeə.ri.əs/",
      partOfSpeech: "Adjective",
      meaning: "Fond of company; sociable and energized by being with others.",
      explanation: "Used for lively people who genuinely enjoy conversations, clubs, and gatherings.",
      example: "Her gregarious nature made it easy for her to connect with new classmates.",
      difficulty: "Hard",
      category: "Personality and Emotions"
    },
    {
      id: 74,
      word: "Introspective",
      pronunciation: "/ˌɪn.trəˈspek.tɪv/",
      partOfSpeech: "Adjective",
      meaning: "Thoughtful and inclined to examine one's own thoughts and feelings.",
      explanation: "Describes people who pause regularly to reflect on their values, growth, and choices.",
      example: "Writing in a daily journal encourages an introspective habit of mind.",
      difficulty: "Medium",
      category: "Personality and Emotions"
    },
    {
      id: 75,
      word: "Melancholy",
      pronunciation: "/ˈmel.ən.kɒl.i/",
      partOfSpeech: "Noun",
      meaning: "A gentle, thoughtful feeling of sadness with no obvious cause.",
      explanation: "Often conveys a quiet, reflective mood rather than sharp grief.",
      example: "A soft melancholy settled over the campus as the final semester ended.",
      difficulty: "Hard",
      category: "Personality and Emotions"
    },
    {
      id: 76,
      word: "Nostalgic",
      pronunciation: "/nɒsˈtæl.dʒɪk/",
      partOfSpeech: "Adjective",
      meaning: "Feeling a sentimental longing for happy moments from the past.",
      explanation: "Triggered by old photographs, familiar songs, or returning to a childhood place.",
      example: "Listening to that melody made everyone feel deeply nostalgic about school days.",
      difficulty: "Medium",
      category: "Personality and Emotions"
    },
    {
      id: 77,
      word: "Optimistic",
      pronunciation: "/ˌɒp.tɪˈmɪs.tɪk/",
      partOfSpeech: "Adjective",
      meaning: "Hopeful and confident about the future and positive outcomes.",
      explanation: "Describes a mindset that focuses on possibilities and solutions even during hard times.",
      example: "She stayed optimistic about her exam results after weeks of steady revision.",
      difficulty: "Easy",
      category: "Personality and Emotions"
    },
    {
      id: 78,
      word: "Resilient",
      pronunciation: "/rɪˈzɪl.jənt/",
      partOfSpeech: "Adjective",
      meaning: "Able to recover quickly from difficulties, stress, or setbacks.",
      explanation: "One of the most empowering traits for students, highlighting strength and adaptability.",
      example: "Resilient learners treat mistakes as helpful clues rather than failures.",
      difficulty: "Medium",
      category: "Personality and Emotions"
    },
    {
      id: 79,
      word: "Skeptical",
      pronunciation: "/ˈskep.tɪ.kəl/",
      partOfSpeech: "Adjective",
      meaning: "Not easily convinced; inclined to question claims until proven.",
      explanation: "A healthy dose of skepticism protects readers from rumors and unverified news.",
      example: "Good scientists stay skeptical until results are repeated independently.",
      difficulty: "Medium",
      category: "Personality and Emotions"
    },
    {
      id: 80,
      word: "Zealous",
      pronunciation: "/ˈzel.əs/",
      partOfSpeech: "Adjective",
      meaning: "Having or showing strong, passionate energy for a cause or goal.",
      explanation: "Describes intense dedication and enthusiasm toward learning, advocacy, or craft.",
      example: "The zealous volunteers transformed the courtyard garden in a single weekend.",
      difficulty: "Hard",
      category: "Personality and Emotions"
    },

    // ========================================================================
    // 6. Communication (16 words)
    // ========================================================================
    {
      id: 81,
      word: "Articulate",
      pronunciation: "/ɑːˈtɪk.jʊ.lət/",
      partOfSpeech: "Adjective",
      meaning: "Having the ability to speak or write fluently, clearly, and coherently.",
      explanation: "Compliments speakers and writers who turn complex thoughts into crisp, effortless sentences.",
      example: "The keynote speaker was articulate and kept the entire auditorium engaged.",
      difficulty: "Medium",
      category: "Communication"
    },
    {
      id: 82,
      word: "Assertive",
      pronunciation: "/əˈsɜː.tɪv/",
      partOfSpeech: "Adjective",
      meaning: "Expressing opinions and boundaries confidently while remaining respectful.",
      explanation: "Balances confidence with politeness—different from being aggressive or passive.",
      example: "Being assertive allows you to share ideas clearly during group discussions.",
      difficulty: "Medium",
      category: "Communication"
    },
    {
      id: 83,
      word: "Brevity",
      pronunciation: "/ˈbrev.ə.ti/",
      partOfSpeech: "Noun",
      meaning: "Concise and exact use of words in writing or speech.",
      explanation: "Reminds communicators that short, clear messages are often far more memorable.",
      example: "Good headlines rely on brevity to capture attention in just a few words.",
      difficulty: "Medium",
      category: "Communication"
    },
    {
      id: 84,
      word: "Clarify",
      pronunciation: "/ˈklær.ɪ.faɪ/",
      partOfSpeech: "Verb",
      meaning: "To make a statement or situation clearer and easier to understand.",
      explanation: "Useful whenever you explain a confusing point or ask follow-up questions politely.",
      example: "Could you clarify the difference between the two essay prompts?",
      difficulty: "Easy",
      category: "Communication"
    },
    {
      id: 85,
      word: "Concise",
      pronunciation: "/kənˈsaɪs/",
      partOfSpeech: "Adjective",
      meaning: "Giving a lot of information clearly using only a few words.",
      explanation: "Concise writing avoids filler words while preserving every essential detail.",
      example: "Write a concise summary that captures the main idea in three sentences.",
      difficulty: "Easy",
      category: "Communication"
    },
    {
      id: 86,
      word: "Convey",
      pronunciation: "/kənˈveɪ/",
      partOfSpeech: "Verb",
      meaning: "To communicate or make an idea, feeling, or message known.",
      explanation: "Used for how words, tone, body language, or art transfer meaning to an audience.",
      example: "A warm smile can convey kindness before a single word is spoken.",
      difficulty: "Easy",
      category: "Communication"
    },
    {
      id: 87,
      word: "Diplomatic",
      pronunciation: "/ˌdɪp.ləˈmæt.ɪk/",
      partOfSpeech: "Adjective",
      meaning: "Skilled at handling sensitive conversations with tact and respect.",
      explanation: "Describes phrasing honest feedback in a way that avoids unnecessary offense.",
      example: "Her diplomatic feedback helped the team resolve the disagreement peacefully.",
      difficulty: "Medium",
      category: "Communication"
    },
    {
      id: 88,
      word: "Elaborate",
      pronunciation: "/ɪˈlæb.ə.reɪt/",
      partOfSpeech: "Verb",
      meaning: "To develop or explain an idea in greater detail.",
      explanation: "Often used in classrooms and interviews when someone asks for examples or deeper reasoning.",
      example: "Please elaborate on how your project saves study time for students.",
      difficulty: "Easy",
      category: "Communication"
    },
    {
      id: 89,
      word: "Eloquent",
      pronunciation: "/ˈel.ə.kwənt/",
      partOfSpeech: "Adjective",
      meaning: "Fluent, graceful, and persuasive in speaking or writing.",
      explanation: "Describes expression that moves listeners emotionally as well as intellectually.",
      example: "She delivered an eloquent speech on the power of lifelong learning.",
      difficulty: "Medium",
      category: "Communication"
    },
    {
      id: 90,
      word: "Impromptu",
      pronunciation: "/ɪmˈprɒmp.tjuː/",
      partOfSpeech: "Adjective",
      meaning: "Done or spoken without advance planning or rehearsal.",
      explanation: "Commonly describes spontaneous remarks, mini-speeches, or quick creative performances.",
      example: "He gave an impressive impromptu talk when the guest speaker arrived late.",
      difficulty: "Medium",
      category: "Communication"
    },
    {
      id: 91,
      word: "Lucid",
      pronunciation: "/ˈluː.sɪd/",
      partOfSpeech: "Adjective",
      meaning: "Expressed clearly and easy to understand.",
      explanation: "Highlights crystal-clear explanations that help readers grasp difficult concepts swiftly.",
      example: "Her lucid explanation made grammar rules feel effortless to remember.",
      difficulty: "Hard",
      category: "Communication"
    },
    {
      id: 92,
      word: "Paraphrase",
      pronunciation: "/ˈpær.ə.freɪz/",
      partOfSpeech: "Verb",
      meaning: "To express someone else's meaning using your own words for clarity.",
      explanation: "Essential in academic writing and active listening to confirm you understood accurately.",
      example: "Try to paraphrase the paragraph instead of copying sentences word for word.",
      difficulty: "Easy",
      category: "Communication"
    },
    {
      id: 93,
      word: "Persuasive",
      pronunciation: "/pəˈsweɪ.sɪv/",
      partOfSpeech: "Adjective",
      meaning: "Good at convincing someone to believe or do something through reasoning.",
      explanation: "Combines solid evidence, relatable examples, and clear structure.",
      example: "Her persuasive essay convinced readers to support campus recycling.",
      difficulty: "Easy",
      category: "Communication"
    },
    {
      id: 94,
      word: "Rapport",
      pronunciation: "/ræˈpɔːr/",
      partOfSpeech: "Noun",
      meaning: "A close, harmonious relationship built on mutual trust and understanding.",
      explanation: "The final 't' is silent; great teachers and interviewers build rapport quickly.",
      example: "The mentor built strong rapport with students during the very first workshop.",
      difficulty: "Medium",
      category: "Communication"
    },
    {
      id: 95,
      word: "Reiterate",
      pronunciation: "/riˈɪt.ər.eɪt/",
      partOfSpeech: "Verb",
      meaning: "To say something again for emphasis or added clarity.",
      explanation: "Speakers often reiterate key takeaways at the end of a talk so audiences remember them.",
      example: "Before closing, I want to reiterate how valuable daily reading is.",
      difficulty: "Medium",
      category: "Communication"
    },
    {
      id: 96,
      word: "Succinct",
      pronunciation: "/səkˈsɪŋkt/",
      partOfSpeech: "Adjective",
      meaning: "Briefly and clearly expressed with no wasted words.",
      explanation: "Similar to concise, praising razor-sharp clarity in summaries and explanations.",
      example: "Her succinct answer addressed all three parts of the professor's question.",
      difficulty: "Hard",
      category: "Communication"
    },

    // ========================================================================
    // 7. Commonly Confused Words (16 words — paired concepts)
    // ========================================================================
    {
      id: 97,
      word: "Accept",
      pronunciation: "/əkˈsept/",
      partOfSpeech: "Verb",
      meaning: "To receive willingly, agree to, or approve something offered.",
      explanation: "Commonly confused with 'except.' Tip: Accept begins with A as in 'Agree' or 'Acquire.'",
      example: "I am delighted to accept your invitation to the book club meeting.",
      difficulty: "Easy",
      category: "Commonly Confused Words"
    },
    {
      id: 98,
      word: "Except",
      pronunciation: "/ɪkˈsept/",
      partOfSpeech: "Preposition",
      meaning: "Not including; other than or apart from.",
      explanation: "Commonly confused with 'accept.' Tip: Except begins with Ex as in 'Exclude.'",
      example: "Every student submitted the assignment except those who were traveling.",
      difficulty: "Easy",
      category: "Commonly Confused Words"
    },
    {
      id: 99,
      word: "Affect",
      pronunciation: "/əˈfekt/",
      partOfSpeech: "Verb",
      meaning: "To influence or produce a change in someone or something.",
      explanation: "Commonly confused with 'effect.' Tip: A for Action — 'affect' is almost always a verb.",
      example: "Lack of sleep can negatively affect focus during morning classes.",
      difficulty: "Easy",
      category: "Commonly Confused Words"
    },
    {
      id: 100,
      word: "Effect",
      pronunciation: "/ɪˈfekt/",
      partOfSpeech: "Noun",
      meaning: "A result, outcome, or consequence produced by a cause.",
      explanation: "Commonly confused with 'affect.' Tip: E for End result — 'effect' is usually a noun.",
      example: "Daily vocabulary practice has a noticeable effect on writing confidence.",
      difficulty: "Easy",
      category: "Commonly Confused Words"
    },
    {
      id: 101,
      word: "Allusion",
      pronunciation: "/əˈluː.ʒən/",
      partOfSpeech: "Noun",
      meaning: "An indirect or passing reference to a person, event, or literary work.",
      explanation: "Commonly confused with 'illusion.' An allusion references something real or literary subtly.",
      example: "The speech contained a clever allusion to a famous Shakespeare sonnet.",
      difficulty: "Hard",
      category: "Commonly Confused Words"
    },
    {
      id: 102,
      word: "Illusion",
      pronunciation: "/ɪˈluː.ʒən/",
      partOfSpeech: "Noun",
      meaning: "A deceptive appearance or false impression of reality.",
      explanation: "Commonly confused with 'allusion.' Think of optical illusions that trick the eyes.",
      example: "Mirrors along the narrow wall created the illusion of a much larger room.",
      difficulty: "Medium",
      category: "Commonly Confused Words"
    },
    {
      id: 103,
      word: "Complement",
      pronunciation: "/ˈkɒm.plɪ.ment/",
      partOfSpeech: "Verb",
      meaning: "To add to something in a way that enhances or completes it well.",
      explanation: "Commonly confused with 'compliment.' Tip: Complement has an 'e' like 'complete.'",
      example: "Clean typography and subtle borders complement the calm reading layout.",
      difficulty: "Medium",
      category: "Commonly Confused Words"
    },
    {
      id: 104,
      word: "Compliment",
      pronunciation: "/ˈkɒm.plɪ.mənt/",
      partOfSpeech: "Noun",
      meaning: "A polite expression of praise, admiration, or congratulation.",
      explanation: "Commonly confused with 'complement.' Tip: Compliment has an 'i' — 'I like praise!'",
      example: "She paid him a thoughtful compliment on his clear presentation slides.",
      difficulty: "Easy",
      category: "Commonly Confused Words"
    },
    {
      id: 105,
      word: "Elicit",
      pronunciation: "/iˈlɪs.ɪt/",
      partOfSpeech: "Verb",
      meaning: "To draw out a response, reaction, or answer from someone.",
      explanation: "Commonly confused with 'illicit.' Elicit is an action verb meaning to bring forth.",
      example: "The engaging opening question managed to elicit lively answers from everyone.",
      difficulty: "Hard",
      category: "Commonly Confused Words"
    },
    {
      id: 106,
      word: "Illicit",
      pronunciation: "/ɪˈlɪs.ɪt/",
      partOfSpeech: "Adjective",
      meaning: "Forbidden by law, rules, or accepted standards.",
      explanation: "Commonly confused with 'elicit.' Tip: Illicit begins with 'il-' just like 'illegal.'",
      example: "Strict campus policies prevent any illicit sharing of exam materials.",
      difficulty: "Hard",
      category: "Commonly Confused Words"
    },
    {
      id: 107,
      word: "Ensure",
      pronunciation: "/ɪnˈʃɔːr/",
      partOfSpeech: "Verb",
      meaning: "To make certain that something happens or is true.",
      explanation: "Commonly confused with 'insure.' Use 'ensure' when guaranteeing an outcome or quality.",
      example: "Double-checking your notes will ensure your summary stays completely accurate.",
      difficulty: "Easy",
      category: "Commonly Confused Words"
    },
    {
      id: 108,
      word: "Insure",
      pronunciation: "/ɪnˈʃʊər/",
      partOfSpeech: "Verb",
      meaning: "To arrange financial protection against loss, damage, or injury.",
      explanation: "Commonly confused with 'ensure.' Reserve 'insure' mainly for insurance policies.",
      example: "Many students choose to insure their laptops before moving into hostels.",
      difficulty: "Easy",
      category: "Commonly Confused Words"
    },
    {
      id: 109,
      word: "Imply",
      pronunciation: "/ɪmˈplaɪ/",
      partOfSpeech: "Verb",
      meaning: "To suggest or hint at something without stating it directly.",
      explanation: "Commonly confused with 'infer.' The speaker or writer implies a message.",
      example: "Did her email imply that the deadline might move to next Monday?",
      difficulty: "Medium",
      category: "Commonly Confused Words"
    },
    {
      id: 110,
      word: "Infer",
      pronunciation: "/ɪnˈfɜːr/",
      partOfSpeech: "Verb",
      meaning: "To deduce or conclude something from evidence rather than direct statements.",
      explanation: "Commonly confused with 'imply.' The listener or reader infers meaning from clues.",
      example: "From the damp sidewalk, we could infer that it had rained overnight.",
      difficulty: "Medium",
      category: "Commonly Confused Words"
    },
    {
      id: 111,
      word: "Principal",
      pronunciation: "/ˈprɪn.sə.pəl/",
      partOfSpeech: "Noun",
      meaning: "The head of a school or college; also means main or most important.",
      explanation: "Commonly confused with 'principle.' Tip: The school principal is your 'pal.'",
      example: "The college principal congratulated the winners at the morning assembly.",
      difficulty: "Easy",
      category: "Commonly Confused Words"
    },
    {
      id: 112,
      word: "Principle",
      pronunciation: "/ˈprɪn.sə.pəl/",
      partOfSpeech: "Noun",
      meaning: "A fundamental truth, rule, or moral value guiding behavior.",
      explanation: "Commonly confused with 'principal.' Tip: Both 'principle' and 'rule' end in '-le.'",
      example: "Honesty is a core principle of genuine academic scholarship.",
      difficulty: "Easy",
      category: "Commonly Confused Words"
    }
  ];

  // Quick lookup helper by ID
  WW.getWordById = function (id) {
    var numId = Number(id);
    for (var i = 0; i < WW.WORDS.length; i++) {
      if (WW.WORDS[i].id === numId) {
        return WW.WORDS[i];
      }
    }
    return null;
  };

  // Deterministic Word of the Day based on the local calendar date
  // Stays the same all day and automatically rotates on the next day.
  WW.getWordOfTheDay = function (dateObj) {
    var now = dateObj || new Date();
    var startOfYear = new Date(now.getFullYear(), 0, 0);
    var diff = now - startOfYear;
    var oneDay = 1000 * 60 * 60 * 24;
    var dayOfYear = Math.floor(diff / oneDay);
    // Combine year and day-of-year deterministically so each calendar day picks a stable word
    var seed = now.getFullYear() * 367 + dayOfYear;
    var index = Math.abs(seed) % WW.WORDS.length;
    return WW.WORDS[index];
  };

  // Return upcoming/recent words around today for Word of the Day sidebar
  WW.getRecentDailyWords = function (count) {
    var items = [];
    var total = count || 4;
    for (var offset = 1; offset <= total; offset++) {
      var d = new Date();
      d.setDate(d.getDate() - offset);
      items.push({
        date: d,
        word: WW.getWordOfTheDay(d)
      });
    }
    return items;
  };
})((window.WordWise = window.WordWise || {}));
