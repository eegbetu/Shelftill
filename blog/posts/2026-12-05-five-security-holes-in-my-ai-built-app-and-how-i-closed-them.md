---
title: Five Security Holes in My AI-Built App, and How I Closed Them
date: 2026-12-05
description: AI will build you a working app and never mention that it is wide open. The five security problems I found in mine, what each one actually risks, and the questions to ask on day one.
tags: ai, security, coding, beginners, databases
image: images/cover-security-holes.webp
---
![A shield with a padlock](images/cover-security-holes.webp)


When I started building, I thought security was something you added at the end, like a lock on a finished door.

Then I learned that my database had been readable by anyone who knew where to look, that a "photo" upload is not always a photo, and that my personal email address was quietly sitting in a public place where anyone could find it.

None of this came from being careless. It came from not knowing which questions to ask. AI will happily build you a working app and never once mention that the thing it just built is wide open. It answers the question you asked. It does not warn you about the one you didn't.

Here are the five holes I had to close, in the order I found them, and what I'd check on day one if I started again.

## 1. The database was open to anyone who asked

This is the big one, and it is almost universal in AI-built apps.

Most modern apps don't run their own server. They talk straight to a hosted database from the phone or the browser. That is fast to build, and it works beautifully in testing, because in testing there is only you.

The catch is that the address of that database is inside your app, where anyone can read it. It has to be. So the only thing standing between a stranger and every record you hold is a set of **security rules** on the database itself, which say who may read and write what.

When you first create a database, those rules are usually wide open so that you can get started. Some services warn you they expire in 30 days. Others don't. Either way, "it works" and "it is safe" look identical from the outside.

What I had to write, in plain terms:

- A person must be properly signed in before they can read or write anything.
- A person can only touch records that belong to **their own** shop, never anyone else's.
- Some actions are owner-only: changing prices, deleting records, seeing the money.
- Staff can do their job and nothing more.

**The question to ask your AI:** "Show me the security rules for this database, and walk me through what a stranger with my app's address could read or change." If the answer is vague, that is your answer.

## 2. Turning on one convenient feature opened a side door

This one I would never have predicted.

I wanted readers to be able to leave comments without creating an account, so I turned on anonymous sign-in. It does what it sounds like: anybody visiting gets a throwaway account automatically, with no email and no password.

It solved the comment problem perfectly. It also meant that, as far as my rules were concerned, every anonymous visitor was now **signed in**. My rules said "must be signed in" in several places. They did not say "must be signed in with a real account."

Nobody exploited it. I just happened to look.

The fix was one line of logic: a rule that tells the difference between a real account and an anonymous one, and only lets real accounts near anything that matters. Anonymous visitors can react and comment; they can't go anywhere else.

**The lesson:** every convenience you switch on changes who counts as "allowed". When you add a feature, re-read the rules you already wrote, because the words in them may now mean something different.

## 3. A photo upload is not always a photo

I let users upload a logo for their shop. Obvious feature, five minutes of work.

Then it occurred to me to ask what actually happens if someone uploads a file that is named like a picture but is something else entirely. A script. Something enormous designed to fill up my storage. Something with instructions hidden inside it.

The naive version of this feature takes whatever file it is handed and stores it. The problem is that checking the file name proves nothing, and even checking the file's type header proves very little.

The fix is simpler than it sounds, and it closes the whole category: **never keep the file you were given.** Draw it onto a blank canvas as an image, then save the canvas as a brand new file. Only the colours of the dots survive that trip. Anything hidden in the original is gone, because it was never copied across. Add a size limit and a dimension limit, and reject anything that fails to load as an image at all.

I did the same thing later for product photos, and went one step further there: on the phone, the app opens the camera directly, so there is no file picker to point at something unexpected.

**The question to ask:** "If someone uploads a file that isn't really an image, what happens to it?"

## 4. My personal email was sitting in public

This one is not about code at all, and it is the one I see beginners get wrong most often.

The email address you use to build things is the master key to everything: your code, your app store account, your database, your domain. It is the address that password resets go to.

And by default it ends up in public places. The privacy policy. The app store listing. The contact section of your site. Anyone who wants to attack you now knows exactly which address to target.

The fix costs nothing. Make a **second, free email address** that exists only to be public, and use it everywhere people need to reach you. Keep your real one for the accounts that control things, and turn on two-step verification on it.

While you are at it: never paste an access token, API key or password into a chat, a document, a screenshot or a support message. If one does leak, don't delete the message and hope. Go to the service, revoke the token and issue a new one. Revoking is free and takes a minute.

## 5. Each customer must be sealed off from every other one

If your app serves more than one person or business, this is the failure that ends you.

Two shops use your app. Shop A must never see Shop B's sales, customers, debts or staff. Not by accident, not by typing a different number into a web address, not by a bug in a query you wrote at midnight.

This is not something you bolt on. It has to be in the shape of the data from the beginning: every record carries the identity of the business it belongs to, and the rules check that identity on every single read and write. If you get this wrong early, fixing it later means rebuilding the foundations.

**The test:** sign up two accounts, put different data in each, and then genuinely try to see one from the other. Change the web address. Open both in two browsers. Try to break it yourself before someone else does for free.

## The habit that catches the rest

One more, which isn't a hole but is how I stop making new ones.

Every time I add a feature that stores something new, I now ask: **does anything need to change in the security rules?**

I learned that by losing an evening. I built a new feature, tested it, and it kept failing with a flat "Not saved". The code was perfect. The rules simply had no idea this new kind of record existed, so the database refused it. One minute to fix, once I asked the right question.

That failure was the system working exactly as it should. It is far better than the alternative, which is a feature that saves happily and lets the whole world read it.

## What I'd check on day one

If you are building something with AI right now, here is the short version:

| Question | Why it matters |
|---|---|
| Who can read my database if they have my app's address? | Rules are the only lock there is |
| Does "signed in" in my rules mean a real account? | Anonymous access is still access |
| What happens to an upload that isn't really an image? | File names and types prove nothing |
| Is my personal email in anything public? | It is the key to every other account |
| Can one customer reach another customer's data? | This one ends projects |

None of this requires a computer science degree. It requires knowing the questions, which is the part no tutorial covers, because the tutorial is trying to get you to a working demo and a working demo is not the same thing as a safe one.

I wrote before about [how I fix AI-written code when it breaks](/blog/how-i-fix-ai-written-code-when-it-breaks-without-a-computer-science-degree/) and [every step from an idea to the Play Store](/blog/from-idea-to-play-store-without-a-computer-science-degree-every-step-i-took/). This is the part that sits underneath both of them. Getting it working is the demo. Getting it safe is the product.
