# What the Best Do, and What We Change

Planner B, 2026-12-13. Two web studies, the live site, and the last mockup. Each part ends in at most ten exact changes. Complaints are single posts by users, not counts. Links marked (s) were read only as search extracts. Reddit and Mobbin were closed to us.

## 1. The Library: sort, filter, hide finished, a school's whole library

**What they do.** Spotify puts chips on top, one sort control and pins, and remembers them ([help](https://support.spotify.com/us/article/sort-and-filter/)). Apple Books keeps Finished as a dated record, not a bin ([help](https://support.apple.com/guide/books/ibks33867842/mac)). Todoist brings finished things back at the bottom of their own section ([help](https://www.todoist.com/help/articles/view-completed-tasks-in-todoist-J19h2s)). Libby, the library app, keeps Shelf (yours, across every library) and Library (that place's whole collection) apart, and shows the whole collection at first ([help](https://help.libbyapp.com/en-us/6011.htm)).

**What people complain about.** A Steam user needed about 40 minutes to find their hidden games ([thread](https://steamcommunity.com/groups/SteamClientBeta/discussions/3/3166519278498483409/)). Spotify turns a filter on by itself and playlists vanish ([thread](https://community.spotify.com/t5/Other-Podcasts-Partners-etc/Spotify-keeps-checking-the-quot-Downloaded-quot-filter-in-my/td-p/6368644)). Losing your own order is "a huge step backward" ([thread](https://community.spotify.com/t5/Closed-Ideas/Mobile-Your-Library-get-rid-of-filters-and-just-show-playlists/idi-p/5216768)). Libby cannot search two libraries at once ([thread](https://news.ycombinator.com/item?id=28392443)).

**Changes**
1. Hidden things leave one visible pile at the end of the grid, with their number. Pressing the pile brings them back. The way back is where they vanished.
2. Syntax never turns a filter on by itself.
3. Yours and a school's are two places with two names, side by side. The name stays as the title while you look.
4. A school opens on everything, with the strip on your grade only if you pressed it last time.
5. Every choice in the menu shows its count, and a choice with nothing in it is not offered.
6. Finished is a collection you are proud of: it shines, and its date is on it.
7. A course of the school's that you already have shows your progress, so nobody adds it twice.
8. Search looks through yours and your schools' together and says which each is.
9. Going back puts you at the exact place and scroll you left.
10. No limit on how many courses a person has. (Khan Academy stops at 9 (s).)

## 2. Getting your school and classes in

**What they do.** Libby: name, city or postcode, then the place opens straight away ([help](https://help.libbyapp.com/en-us/6010.htm)). Saturn, the school calendar, takes 23 screens, but picked classes "show up immediately" ([interview](https://www.lennysnewsletter.com/p/lessons-on-building-a-viral-consumer-app-the-story-of-saturn)). Google Classroom: a link, a code or an invite.

**What people complain about.** Coursicle: "won't find my school" (s). Apple Music's bubbles: the screen is too small for every choice ([review](https://www.cultofmac.com/news/apple-musics-setup-screen-is-short-a-few-bubbles)). Spotify: the artists you chose are not on the next screen ([review](https://dabblish.substack.com/p/turn-up-the-music-spotifys-teardown)). Saturn: strangers could pose as students and see timetables ([EdWeek](https://edweek.org/technology/saturn-is-a-new-app-for-high-schoolers-heres-why-it-has-educators-concerned/2023/11)).

**Changes**
1. Two steps only: your school, then your classes. A link does both.
2. The classes you pick land in your Library in front of you, as you pick them.
3. A list with teachers' names, never bubbles.
4. The button counts: "Add 5 Classes".
5. "My school is not here" takes one line and lets the person go on.
6. A code ignores capitals and spaces.
7. Never show times, rooms or who is in a class.

## 3. Swapping classes, several schools

**What they do.** Arc gives each space a colour and one fixed place to switch. Google Classroom, Canvas and Teams make a student with two schools change account (Planner A's notes).

**What people complain about.** Slack folded its workspaces into one stack and 2,890 people signed against it ([petition](https://www.change.org/p/petition-for-slack-to-revert-back-to-its-original-design)). Arc's swipe fires by accident and cannot be turned off (s). Students cannot put an archived Classroom class away themselves ([help](https://support.google.com/edu/classroom/answer/6149813)).

**Changes**
1. Classes are always visible side by side where you swap them. Never a stack, never only a menu.
2. One colour per class, on that class's things only.
3. Swapping keeps your place in each class.
4. A swipe is an extra, never the only way.
5. All schools on one page. No "change school".
6. A student puts a class away themselves.

## 4. Doing a class's work

**What students say.** In a survey of 463 students, 72% start by pressing the first thing on the page, and the top wish was the same layout in every course ([Oregon State](https://ecampus.oregonstate.edu/faculty/inspire/?p=5305)). Only a fifth say they often skip announcements, but none ask for a feed. In a college survey of 2,600, the top two problems were course organisation and due dates ([Lansing](https://elearning.lcc.edu/instructors/student-challenges-fall-2024.html)). Apple Schoolwork's Start opens the exact place to work ([guide](https://support.apple.com/guide/schoolwork-student/welcome/ios)).

**Changes**
1. The first card in a class is the next thing to do.
2. Pressing it opens the work itself, at the exact step. No page about the work in between.
3. Every class has the same layout. A maker cannot rearrange it.
4. Finished work folds into its own topic.
5. Work with no date says nothing about dates.
6. No feed, no posts, anywhere on the way to the work.

## 5. Motion: how to move sixty covers

- The browser's own page transitions jump to the end when pressed again ([Chrome](https://developer.chrome.com/docs/web-platform/view-transitions/same-document)), so they cannot turn round halfway. React's version waits for the first to finish ([React](https://react.dev/reference/react/ViewTransition)). They are fine for one cover opening into its page, wrong for this.
- Measuring the covers, then moving each with transform on the browser's animation engine, runs apart from the page's own work, and can be read and turned round at any point ([Motion](https://motion.dev/magazine/web-animation-performance-tier-list)). Measuring fits in the 100 ms after a press that nobody notices ([FLIP](https://aerotwist.com/blog/flip-your-animations/)).
- Apple: go back along the same path, and no bounce on a tap ([talk](https://developer.apple.com/videos/play/wwdc2018/803/)).
- Apple Photos keeps the photo you pressed still and rearranges the rest around it ([review](https://ios.gadgethacks.com/news/30-new-features-camera-photos-ios-13-0198395)).
- No measurement exists for sixty covers on a school Chromebook. We must make our own before GO on Piece 1's code is finished.

## 6. What is weak today, seen running

1. The Library draws each course with flat lines on a pale tile. Home draws the same course as an object standing on deep colour. They look like two products. Home's is the better one, and the owner approved it.
2. In the Library every cover has a progress bar, even at nothing, so the bar says nothing.
3. Two rows of controls for seven courses.
4. The last mockup's class page is a white page of grey rows with one blue block on top. Remove the words and nothing is left to look at. That is what "worse" was.
