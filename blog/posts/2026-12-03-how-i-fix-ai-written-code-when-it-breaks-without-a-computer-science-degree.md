---
title: How I Fix AI-Written Code When It Breaks (Without a Computer Science Degree)
date: 2026-12-03
description: What actually happens when an app built with AI breaks, and the simple routine I use to find the problem, fix it and stop it coming back.
tags: vibe coding, AI, software development, AI coding, debugging
image: images/cover-fixing-ai-code.webp
---
![A code window with a bug crossed out](images/cover-fixing-ai-code.webp)

The first time something I built with AI broke in front of a real user, I panicked.

It worked perfectly on my Redmi Note 14 Pro. Then a friend opened it on an iPhone and sent me a video: the whole page slid left and right when she scrolled, and every time she tapped a text box, the screen zoomed in and stayed zoomed. On my phone, none of it happened.

Honestly, I felt defeated. My first thought was that the whole thing was built wrong and I'd have to start again. I lost a full day to that feeling before I calmed down and started treating it like a problem instead of a verdict.

You don't need a degree to get through a moment like that. What I needed was a routine, and this is the one I've ended up with.

Step 1: Get the exact symptom, not a description of it

"It's not working" is useless to you and useless to the AI. Before I touch anything, I try to get the problem in the most exact form possible:

• A screen recording or screenshot from the person who hit the problem. That iPhone video told me more in ten seconds than any message could.
• What device and browser they were using. A surprising number of my bugs only existed on one kind of phone.
• The exact words of any error message. Copy it, don't summarise it.
• What they did just before it happened. Which button, which screen, what they typed.

One of my favourite bugs: someone using a small Samsung phone said a form "looked wrong". Their screenshots showed the name of a product squeezed into a column so narrow you couldn't read it. On my bigger phone, the same form looked fine. Without the screenshots, I would never have guessed that screen width was the problem.

Step 2: Make it happen again

If I can repeat a bug, I can fix it. If I can't, I'm guessing.

So before I ask for any fix, I try to cause the problem myself. I follow the same steps the user took, shrink my laptop browser down to phone size, and borrow a different phone when I can. Even turning my own phone sideways has shown me problems: one day I rotated it out of curiosity, and half the screen was taken up by the top bar and the menu at the bottom, with only a thin strip left for the actual content. Nobody had reported it. I just hadn't looked.

When I can't make a bug happen on my side, I say so when I ask the AI for help. "This happens on iPhone but I can only test on Android" changes what it looks for.

Step 3: Ask what changed

Most of my bugs weren't old. They arrived with something new.

When something that used to work suddenly doesn't, the first question is: what did I change last? A new feature, a new setting, a new file, a new rule somewhere. In my experience the answer is almost always hiding in the most recent change.

My favourite example: I added a new feature that saved information to my database, tested it, and it kept failing with a plain "Not saved" message. The code was fine. What I had forgotten was that my database has security rules, and I hadn't published the new rules that allowed that kind of information to be saved. The fix took one minute once I asked the right question: what else needs to change when I add something new?

This is also why I keep my changes small. If you change ten things at once and something breaks, you have ten suspects. Change one thing, test it, then change the next.

Step 4: Give the AI a proper bug report

This is where most people go wrong. They paste "fix it" and hope.

A good bug report for an AI looks like this:

What I expected: tapping Save adds the expense to the list.
What actually happens: the message "Not saved" appears and nothing is added.
Where: the web version, on my phone and on my laptop.
When it started: right after I added the expenses feature.
Error message: (paste it exactly)
What I've already tried: refreshing, signing out and back in.

Then I ask two questions, not one:

1. "What do you think is causing this, and why?"
2. Only after that: "What is the smallest change that fixes it?"

Asking for the cause first matters. It forces the AI to explain the problem before rushing into changes, and the explanation is often where I learn something. Asking for the smallest fix stops it from rewriting half the project to solve one problem.

Step 5: Test the fix like you don't trust it

When the AI says "fixed", I don't believe it until I've seen it with my own eyes. I repeat the exact steps that caused the problem, then poke around the screens next to it, because a fix in one place can quietly break something beside it. The iPhone problem came down to a few small changes in how the page sizes itself and how text boxes behave, and I still checked everything again on my Redmi afterwards, because fixing one phone shouldn't break another. Then I asked my friend to try again. Her "it's fine now" meant more than any "fixed" from the AI.

Step 6: Stop it coming back

Every bug I've fixed has left me with a rule, and I keep a short list of them:

• Test on a small screen, every time. That Samsung bug taught me this. Plenty of the people using what you build have smaller, cheaper phones than you.
• Turn the phone sideways. It takes two seconds and it has caught problems nobody told me about.
• Test on an iPhone, even if you don't own one. Borrow one, or ask a friend to send you a video.
• Every new feature has a checklist, including the boring parts like database rules and permissions.
• Security is not "later". Passwords, private keys and customer data get locked down before anyone uses the app, not after something goes wrong.
• Keep files and features small, so when something breaks, you know where to look.

Some of these rules came from my own mistakes, and some from the [7 AI prompting mistakes](/blog/7-ai-prompting-mistakes-that-break-your-code-and-how-to-structure-coding-session/) I wrote about earlier. They work together: good prompting means fewer bugs, and a good bug routine means the ones that do appear don't scare you.

What I've learned

The people who say "you don't understand your own code" have a point, and I wrote about that tension in [The Silent War Between Developers and Vibe Coders](/blog/the-silent-war-between-developers-and-vibe-coders-from-someone-in-the-middle/) But understanding grows. Every bug I've fixed has taught me something about how the thing I'm building actually works: how pages fit different screens, how a database decides who can save what, why one small change can break something far away.

I still don't know every line of my code. But I know how to find the line that matters, and I know how to check that the fix really worked.

That day I spent feeling defeated over an iPhone video taught me more than any week where everything worked. If you're sitting with your first real bug right now and it feels like the end of the project, it probably isn't. It's usually just the next thing to learn.
