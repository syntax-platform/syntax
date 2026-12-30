# How strong maths and science material introduces an idea (evidence for Syntax course-authoring guidance)

Scope: Grade 10 maths (linear systems, comparing pricing plans) and Grade 10 science (SNC2D light: plane mirrors, law of reflection), plus Duolingo for pacing and feedback. Quotes are verbatim from the page as fetched. Some pages were read through text mirrors or caption transcripts; those are flagged. "Not read" marks a source I could not open in full.

---

## 1. Source evidence

### MATHS

**Khan Academy, systems of equations**
- Short article "Systems of equations with substitution: potato chips" (KA offline mirror). It opens with a procedure and a sample system: "Isolate one of the variables in one of the equations, e.g. rewrite 2x+y=3 as y=3-2x." Then: "*Substitute* that expression into the second equation." Then: "Now you have an equation with one variable!" Each step is shown on one fixed system, so the worked example sits inside the step. https://kiwix.lema.org/khanacademy_en_all_2023-03/040c4dadaa3856cf8593b47256aab92c
- Video "The substitution method" (caption transcript, so small errors are possible). It opens with the task, not a story: "Use substitution to solve for x and y. And we have a system of equations here." Meaning comes before the name: "if the x and y's have to satisfy both constraints, both of these constraints have to be true." The name follows: "when they say substitution, what we want to do is substitute one of the variables with an expression". It ends with a check: "you can verify that it works in this top equation". https://rosetta.to/u/khanacademy/the-substitution-method-systems-of-equations-8th-grade-khan-academy
- Word-problem video, example 1 (caption transcript). The story comes first: "An electronics warehouse ships televisions and DVD players in certain combinations". The variables are named in words: "If we let t to be the weight of a television and d to be the weight of a DVD player". Each sentence of the story becomes one equation: "That's exactly what this first statement is telling us." The close restates what a solution means: "we're just looking for values that satisfy both of these equations." https://rosetta.to/u/khanacademy/systems-of-equations-word-problems-example-1-algebra-i-khan-academy
- Slope-intercept worked examples (caption transcript). These start from a question, not a definition: "What is the slope of y is equal to -4x -3?" The parts are named by pointing at them: "the coefficient on this x term right over here, that is our slope." https://rosetta.to/u/khanacademy/worked-examples-slope-intercept-intro-mathematics-i-high-school-math-khan-academ
- Unit order in an old KA static export: substitution, then "Systems_of_equations_intro" (what counts as a solution, solving by graphing), then elimination, then "Solving_any_system". The export does not mark which items are videos, articles or exercises. https://zubairlk.github.io/ka-static-demo/Math/Algebra_basics/Systems_of_equations/index.html
- The current khanacademy.org lesson pages and their live exercise hints: **not read**, because the pages need JavaScript. The KA "Intro to slope-intercept form" mirror held only a two-line description: "Slope-intercept form (y=mx+b) of linear equations highlights the slope (m) and the y-intercept (b)". https://kiwix.lema.org/khanacademy_en_all_2023-03/0e69bbc45dd45ef59260bd384d777b63

**Khan Academy, hints and practice**
- Hint-writing spec from KA's open-source exercise framework (older, but the only primary spec found):
  - "Hints should never be *required* for a user to complete an exercise."
  - Hints should "provide a fundamental improvement to their understanding".
  - Separate hints are preferred because they form a "trail" through the thought process.
  - "The last hint of every problem should be the problem's answer."
  - https://khan-exercises.readthedocs.io/en/latest/_sources/exercises/hints.txt
- KA blog advice to learners:
  - "try to answer it first before asking for a hint."
  - "don't just plug in the answer! Instead, talk through the steps"
  - Rationales are "explanations for why an incorrect answer is not correct or why the correct answer is correct."
  - "Even if you are wrong, your brain is now tuned in to the problem"
  - https://blog.khanacademy.org/?p=963
- Mastery levels: "Attempted… Familiar… Proficient… Mastered". Skills move up or down through "exercises, quizzes, unit tests, and course challenges". https://support.khanacademy.org/hc/articles/115002552631-What-are-Course-and-Unit-Mastery-

**Illustrative Mathematics, Algebra 1 Unit 2 Lesson 12 "Writing and Graphing Systems of Linear Equations"** https://im.kendallhunt.com/HS/teachers/1/2/12/index.html
- Lesson structure:
  - Warm-up "12.1 Math Talk: A Possible Mix?" (5 min)
  - "12.2 Trail Mix" (20 min)
  - "12.3 Meeting Constraints" (10 min)
  - Lesson Synthesis
  - "12.4 Cool-down: Fabric Sale" (5 min)
  - Student Lesson Summary
  - Video Summary
- Warm-up: test candidate answers before any method is taught. "Decide if each pair of values could be a combination of raisins and walnuts that Diego bought."
- The activity gives the notation inside the task: "Write an equation to represent this constraint. Let \(x\) be the pounds of raisins and \(y\) be the pounds of walnuts."
- Lesson Synthesis:
  - "How would you explain 'a system of equations' to a classmate who is absent today?"
  - "What does it mean to solve the system of equations?"
- The Student Lesson Summary opens with a fresh story: "How many of each color should she get if she is buying exactly what is needed and spending all of her budget?" It names the definition last: "The solution to a system of equations is a pair of values that makes all of the equations in the system true." In between, it graphs the system, reads the intersection (60, 180) and checks it by substitution.
- The cool-down text sits behind a teacher sign-in: **not read**.

**IM task "Cell Phone Plans" (pricing comparison)** https://tasks.illustrativemathematics.org/content-standards/tasks/469
- The task: "Determine which plan has the lowest cost given the number of text messages a customer is likely to send."
- Why: graphs "allow the students to connect the meaning of the intersection points of two lines with the simultaneous solution of two linear equations." Then "The students are required to find the solution algebraically".

**Desmos**
- "Tortoise and the Hare" (a race between two lines, the visual form of a system). Students watch the race and "tell a story about what they see." Then they build a dog "with a head start that still loses the race". The animation is the feedback: "we just render the dog they created in the animation." Precise numbers come late: "It's only much later in the activity" that "precise, numerical analysis" is asked for. https://blog.desmos.com/articles/desmosify-tortoise/
- Desmos design guide:
  - "we use computers to *interpret* rather than *evaluate* student thinking."
  - "What concrete, visual contexts can we build to help students make sense of this abstract idea?"
  - https://blog.desmos.com/articles/desmos-guide-to-building-great-digital-math-2021/
- Activity critique: "keep expository screens short, focused, and connected to existing student thinking"; avoid "screens where students can complete the task through guess-and-check"; and do not miss the chance "to connect visual representations to algebraic and numerical representations." https://blog.desmos.com/articles/activity-building-violations/
- The Desmos "Playing Catch-Up" screens: **not read**. The ALEX page only summarises "Will one racer catch another?" https://alex.alsde.edu/LR/CR/58400/printer_friendly

**Ontario Grade 10 maths (local terms)**
- McGraw-Hill Ryerson sample chapter, *Principles of Mathematics 10* by its ISBN. The fetched header read "Analytic Geometry", but the content is linear systems. https://highered.mheducation.com/sites/dl/free/0070973326/449828/mhr_info_pom10_sample_ch01.pdf
  - Outcome: "Solve systems of two linear equations involving two variables, using the algebraic method of substitution or elimination."
  - Margin definitions: linear system = "two or more linear equations that are considered at the same time"; point of intersection = "a point where two lines cross."
  - Investigate prompt: "How do you translate between words and algebra?"
  - Examples are labelled "Solution", with "Method 1: Graph Using Slope and y-Intercept" and "Method 2: Graph Using Intercepts".
  - Key Concepts box: "When changing from words into algebra, read each sentence carefully."
  - Communicate Your Understanding prompt: "Will a linear system always have exactly one point of intersection? Explain your reasoning."
  - Exercises run Practise ("For help with questions 1 to 6, see Example 1."), then Connect and Apply, then Extend, then Achievement Check.
  - The chapter ends with a Chapter Review by section, a "Chapter Problem Wrap-Up" (a car rental choice) and a Practice Test.
  - "Break-even" is not in this sample.
- Ontario TIPS4RM (OAME, Grade 10 applied MFM2P), Unit 4 Linear Systems. https://www.oame.on.ca/main/files/Gr10TIPS-2008/Unit4/MFM2P%20Unit%204%20Linear%20Systems.pdf
  - Each day runs "Minds On", then "Action!", then "Consolidate/Debrief".
  - Lesson 2 is "A Visual Cell Phone Problem": "Two cell phone companies charge a monthly flat fee plus an additional cost for each minute of time used."
  - "Where the two lines cross is called the point on intersection, or the solution to the system."
  - The equal-cost idea is worded "(where the costs are equal)". The word "break-even" never appears.
  - The method is called "the method of substitution".
  - Summative: "Create contextual linear systems problems, complete with solutions and graphs."
- University of Waterloo CEMC courseware (Ontario) names the methods "Method of Substitution" and "Method of Elimination". Step labels read "Step 1: Isolate one variable in terms of the second" and "Step 2: Eliminate one variable by adding or subtracting". It also says solving a system "is another way of being asked to find the point of intersection of the two lines". https://courseware.cemc.uwaterloo.ca/42/assignments/1134/6
- OpenStax Elementary Algebra 2e §5.2 (a numbered-procedure model). https://openstax.org/books/elementary-algebra-2e/pages/5-2-solving-systems-of-equations-by-substitution
  - It opens with "Before you get started, take this readiness quiz."
  - Each Example is followed by "Try It" pairs.
  - HOW TO steps: "Solve one of the equations for either variable." … "Check that the ordered pair is a solution to both original equations."
  - Word-problem strategy: "Name what we are looking for. Choose variables…", then "Translate into a system of equations", and finally "Answer the question with a complete sentence."

### SCIENCE

**Physics Classroom, law of reflection** https://www.physicsclassroom.com/class/refln/u13l1c
- Opening: "Light is known to behave in a very predictable manner."
- Normal: "a line can be drawn perpendicular to the surface of the mirror" at the point of incidence.
- Law: "when a ray of light reflects off a surface, the angle of incidence is equal to the angle of reflection."
- The page points back to an earlier lab, "the one described in the previous part of Lesson 1." So in this sequence the lab comes before the rule.
- Check Your Understanding: "A ray of light is incident towards a plane mirror at an angle of 30-degrees with the mirror surface. What will be the angle of reflection?" Note the trap: the angle is given from the surface, not from the normal.

**Physics Classroom, image formation in plane mirrors** https://direct.physicsclassroom.com/class/refln/u13l2c
- Numbered steps:
  1. "Draw the image of the object."
  2. "Pick one extreme on the image of the object and draw the reflected ray that will travel to the eye…"
  3. "Draw the incident ray for light traveling from the corresponding extreme on the object to the mirror."
  4. "Repeat steps 2 and 3 for all other extremities on the object."

**OpenStax College Physics (AP) §25.2** https://openstax.org/books/college-physics-ap-courses-2e/pages/25-2-the-law-of-reflection
- Opens on everyday experience: "Whenever we look into a mirror, or squint at sunlight glinting from a lake, we are seeing a reflection."
- Law: "The angle of reflection equals the angle of incidence."
- The normal is given as a measuring rule: "The angles are measured relative to the perpendicular to the surface at the point where the ray strikes".
- "Take-Home Experiment" asks students to "shine a flashlight at an angle at the paper" and to "confirm the law of reflection" by drawing the rays.
- Plane-mirror image: "our image is exactly the same distance behind the mirror as we stand away from the mirror."

**Ontario textbook: McGraw-Hill Ryerson *Ontario Science 10*, §10.2** (by ISBN; not Nelson) https://learningcentre.nelson.com/teacher/9780070722224/olc2/dl/699370/ONS10_se_Ch10_sec10_2_page411to418.pdf
- Opener: "All light, regardless of its source, behaves the same."
- Activity 10-2 "A Reflection Obstacle Course" uses a TV remote: "Set up two plane mirrors at a target station." It has no explicit predict step.
- Normal: "a line that is perpendicular to a surface where a ray of light meets the surface".
- Two laws: "The incident ray, the reflected ray, and the normal always lie on the same plane." and "The angle of reflection, ∠r, is equal to the angle of incidence, ∠i."
- Table 10.1, steps to locate an image:
  1. "Draw a line to represent a mirror."
  2. "Draw an incident ray from point A directly to the mirror at a 90° angle."
  3. "Draw another incident ray from point A at an angle to the mirror."
  4. "Using a dashed line, extend both reflected rays behind the mirror until they meet."
  5. "Repeat steps 2 to 4 for point B."
- Image summary: "the same size as the object, the same distance from the mirror as the object, and the same orientation as the object." Also: "It is also a virtual image." The book uses four characteristics (location, orientation, size, type) and does not use the acronym SALT.
- Review questions are tagged K/U, C, A and T/I. Example: "List the four characteristics of an image."

**Ontario SNC2D curriculum (2008), Strand E** https://www.canadianecology.ca/wp-content/uploads/2012/10/Grade-10-Science-Curriculum-SNC2D.pdf (a copy of the Ministry PDF; Ministry original: https://www.edu.gov.on.ca/eng/curriculum/secondary/science910_2008.pdf, not opened)
- E2.2: "use an inquiry process to investigate the laws of reflection, using plane and curved mirrors, and draw ray diagrams to summarize their findings"
- E2.3: "predict the qualitative characteristics of images formed by plane and curved mirrors (e.g., location, relative distance, orientation, and size in plane mirrors…) test their predictions through inquiry"
- E2.1 vocabulary includes "angle of incidence, angle of reflection … and virtual image".
- E3.3: "describe, on the basis of observation, the characteristics and positions of images formed by plane and curved mirrors".

**PhET**
- The facilitation guide does not use the words "predict-observe-explain". Instead it says:
  - "Allow time for 'free play' at the beginning of an activity" (students "play freely for 3-10 minutes").
  - "Teacher provides no explicit direction as to how to use the sim."
  - Then a class discussion "asking students what they have found".
  - Then the activity sheet.
  - https://phet.colorado.edu/files/guides/TeacherGuide_StrategiesForFacilitation_en.pdf
- Bending Light guide challenge prompts include "Are the reflection and refraction of light color-dependent? What evidence do you have?" Angles are "easier to observe on the More Tools screen with the Angles option turned on." https://phet.colorado.edu/files/teachers-guide/bending-light-html-guide_en.pdf

### DUOLINGO
- New items per lesson:
  - "each lesson only presents 5-7 new words"
  - New words come in "sentences made up of only familiar words and grammar"
  - Stories aim for "a 90/10 split" of known to new material
  - "Hints also make sure that even the new material is understandable"
  - https://blog.duolingo.com/right-level-of-difficulty
- Spacing: "Review things you got wrong sooner, and you can wait a little longer to review concepts you got right." and "At the end of a lesson, you'll review any mistakes you made." https://blog.duolingo.com/spaced-repetition-for-learning
- "The best time to practice is when you are on the verge of forgetting." https://blog.duolingo.com/how-we-learn-how-you-learn
- "start with simpler material in easier exercises"; content sits "right at the edge of what you know". https://blog.duolingo.com/duolingo-teaching-method
- Rules teaching:
  - Grammar is taught implicitly first: "You see different types of language structures in phrases".
  - Smart Tips "pop up with grammar information after you've made a mistake".
  - Exercises "connect new material with what you already know by comparing and contrasting".
  - https://blog.duolingo.com/language-rules-learning-grammar-on-duolingo/
- Wrong-answer explanation (as described from screenshots): "Remember that niño is a masculine noun, so the correct definite article to use is "el" instead of "la"." The post adds that "Mistakes might be necessary for learning." https://blog.duolingo.com/explain-my-answer-now-free
- Lesson mix: each lesson "includes a review of some words and concepts you flubbed during your last session." https://spectrum.ieee.org/duolingo
- Exercise types (fan wiki, secondary source): "Tap the pairs: An even number of boxes, half in your base language and half in your target language"; "Picture flashcard matching". https://duolingo.fandom.com/wiki/Exercise
- Section quiz: "users now take a quiz at the end of each section". https://blog.duolingo.com/how-are-duolingo-courses-evolving
- A primary research paper giving new-word card mechanics: **not read**.

---

## 2. Teaching moves, per subject

Each move gives what it is, when to use it, why it works, and source exemplars.

### Maths moves
1. **Concrete case first (a story with two unknowns).**
   - When: at the very start of a lesson.
   - Why: the equations then mean something before any symbols appear.
   - Exemplars: IM "Decide if each pair of values could be a combination of raisins and walnuts" (IM L12); KA "An electronics warehouse ships televisions and DVD players…" (KA WP1).
2. **Test candidates before any method.**
   - When: in the warm-up.
   - Why: it builds "a solution makes both equations true" before learners hear the word "solution".
   - Exemplar: the IM 12.1 warm-up above.
3. **Notation after meaning: name variables in words, inside the task.**
   - Exemplars: "Let \(x\) be the pounds of raisins and \(y\) be the pounds of walnuts" (IM); "If we let t to be the weight of a television" (KA).
   - The formal term arrives last, in the summary: "The solution to a system of equations is a pair of values that makes all of the equations in the system true." (IM)
4. **Visual before rule (graph or animation, then algebra).**
   - Exemplars: graphs "connect the meaning of the intersection points… with the simultaneous solution" before "find the solution algebraically" (IM 469); Desmos "tell a story about what they see" … "only much later… precise, numerical analysis."
   - For pricing plans, the Ontario TIPS Lesson 2 is literally "A Visual Cell Phone Problem".
5. **Drag-to-discover with interpretive feedback.**
   - Why: the visual shows the consequence of the learner's own choice.
   - Exemplars: "we just render the dog they created in the animation"; "interpret rather than evaluate" (Desmos).
6. **Worked example with labelled steps.**
   - Exemplars: "Step 1: Isolate one variable…" (CEMC); OpenStax HOW TO, which ends "Check that the ordered pair is a solution to both original equations."
   - MHR shows two methods side by side: "Method 1 … Method 2".
7. **Check on the original equations, every time.**
   - Exemplars: "you can verify that it works in this top equation" (KA); "Check the answer in the problem and make sure it makes sense" (OpenStax).
8. **Faded practice: example, then a twin problem.**
   - Exemplars: OpenStax "Try It" pairs after each Example; MHR "For help with questions 1 to 6, see Example 1"; then Connect and Apply; then Extend.
9. **Explain-it-to-someone synthesis.**
   - Exemplars: "How would you explain 'a system of equations' to a classmate who is absent today?" (IM); MHR "Communicate Your Understanding".

### Science moves
1. **Everyday phenomenon first.**
   - Exemplars: "Whenever we look into a mirror, or squint at sunlight glinting from a lake" (OpenStax); "Light is known to behave in a very predictable manner." (Physics Classroom)
2. **Hands-on or simulation before the rule.**
   - Exemplars: PhET "free play… 3-10 minutes" with "no explicit direction"; OpenStax "shine a flashlight at an angle… confirm the law of reflection"; MHR "Set up two plane mirrors at a target station."
3. **Predict, test, summarise.** This is required wording in Ontario, so a course must include it.
   - Exemplar: SNC2D E2.3 "predict the qualitative characteristics of images… test their predictions through inquiry, and summarize their findings."
   - PhET does the observe-explain half: "asking students what they have found".
4. **Introduce the normal as a measuring tool, then state the law.**
   - Exemplars: "The angles are measured relative to the perpendicular" (OpenStax); "a line that is perpendicular to a surface where a ray of light meets the surface" (MHR).
   - Check item that catches the classic surface-angle error: "at an angle of 30-degrees with the mirror surface" (Physics Classroom).
5. **Numbered ray-diagram procedure, one point at a time.**
   - Exemplar: MHR Table 10.1, steps 1–5: mirror line, a 90° ray, an angled ray, dashed extensions, repeat for point B.
   - Physics Classroom gives a different 4-step order, drawing the image first.
6. **Characteristics checklist as the summary.**
   - Exemplars: the MHR four characteristics, "the same size… the same distance… the same orientation… virtual"; curriculum E3.3.
7. **Rule applied to a new case.**
   - Exemplars: MHR's invisible-light remote and stealth-aircraft question; OpenStax's metal pot lid and skin.

### Shared retrieval moves
- **Spaced and mixed review.**
  - Duolingo: "Review things you got wrong sooner…"; "The best time to practice is when you are on the verge of forgetting."
  - KA mastery levels move "up… down" through "quizzes, unit tests, and course challenges".
- **Small dose of new.** "5-7 new words" per lesson, with new items placed among familiar ones (the "90/10 split", Duolingo).

---

## 3. "One idea, one section": what the first sentence does
- **Maths (IM summary, KA):** the first sentence poses a concrete question with two unknowns. Example: "How many of each color should she get if she is buying exactly what is needed and spending all of her budget?" The definition comes last.
- **Maths (procedure-style, OpenStax/CEMC):** the first sentence states the goal plainly, for example "In this section, we will solve systems of linear equations by the substitution method." A readiness check follows. This style is faster, but it gives the meaning second.
- **Science:** the first sentence anchors the idea in something the learner has seen, or claims a regularity:
  - "Whenever we look into a mirror…"
  - "Light is known to behave in a very predictable manner."
  - "All light, regardless of its source, behaves the same."
  - The defined term (normal) comes after that, then the law.

---

## 4. How wrong-answer help is written
- **Khan Academy:**
  - Hints are an optional, step-by-step "trail".
  - "The last hint of every problem should be the problem's answer" (spec).
  - Rationales explain "why an incorrect answer is not correct".
  - Learners are told to "try to answer it first" and to "talk through the steps".
  - Live hint text for systems items: **not read**.
- **Duolingo:**
  - Help comes after the mistake and is short and rule-based: "Remember that niño is a masculine noun, so the correct definite article to use is 'el' instead of 'la'."
  - The pattern is "Remember", then the rule tied to this item, then the correct form.
  - Explicit grammar tips "pop up… after you've made a mistake".
  - Mistakes are re-served at the end of the lesson.
- **Desmos:** feedback shows the consequence of the answer rather than a right/wrong verdict. It avoids "binary feedback—right or wrong".

---

## 5. How a chapter or unit ends
- **Maths:**
  - MHR: Chapter Review by section, then "Chapter Problem Wrap-Up" (a real choice between rental plans), then a Practice Test with an Achievement Check.
  - TIPS4RM: a summative task, "Create contextual linear systems problems, complete with solutions and graphs", then a paper-and-pencil test.
  - IM daily close: Lesson Synthesis, then Cool-down.
  - KA: unit test and course challenge, which update mastery levels.
- **Science:**
  - MHR: section review questions tagged K/U, C, A and T/I.
  - The curriculum requires that inquiry findings be summarised with ray diagrams (E2.2), and asks for a technology evaluation (E1.2: "analyse a technological device that uses the properties of light… and explain how it has enhanced society"). That makes a device-analysis performance task a natural capstone.
  - A full chapter-end for MHR Ch.10: **not read**.
- **Duolingo:** "a quiz at the end of each section", with personalised practice in between.

## Gaps and cautions
- Words read through mirrors or caption transcripts: the KA video lines (rosetta.to captions, small errors possible) and the KA article (kiwix mirror).
- Not read:
  - live KA exercise hints
  - the IM cool-down
  - Desmos Playing Catch-Up screens
  - a Nelson SNC2D text (the Ontario text read was McGraw-Hill Ryerson)
  - Duolingo research papers on new-word cards
- "Break-even" did not appear in either Ontario maths source. Both use "point of intersection" and "where the costs are equal".
