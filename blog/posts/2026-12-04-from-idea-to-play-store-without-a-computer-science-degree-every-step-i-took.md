---
title: From Idea to Play Store Without a Computer Science Degree: Every Step I Took
date: 2026-12-04
description: Building the app with AI was the easy part. Here is everything that came after: saving it, putting it online, a real domain, Google Play's tester rule, and why iPhone is a different story.
tags: ai, apps, google play, ios, beginners
image: images/cover-idea-to-play-store.webp
---
![A phone with an app ready to install, and the steps plan, build, test, publish](images/cover-idea-to-play-store.webp)

Most "build an app with AI" videos end at the same moment: the app works on someone's laptop, everybody claps, the video ends.

That's where my real work started.

Getting AI to build something that works is honestly the easy part now. Getting it to a place where a stranger can find it, install it and trust it with their information is a longer road, and nobody told me about half the stops on it. This is every step I took, in order, including the one that confused me the most.

To keep things simple, I'll use an example the whole way through: say you're building a booking app for a barber shop. Customers pick a time, the barber sees the bookings, and everybody gets a reminder.

![Nine steps from idea to Play Store: plan, test, GitHub, website, domain, lock down data, Android app, Play testing, then iPhone](images/diagram-play-store-path.webp)

## Step 1: Plan it before anything gets built

The biggest mistake I made early on was asking for everything at once. "Build me a booking app with payments, reminders, a dashboard and reviews" gets you a big, confusing pile of code that half works.

What works better is describing the app in plain words, asking the AI to write a plan first, and reading that plan before anything is built. For the barber app, the plan might be: a list of services with prices, a calendar of free times, a booking form, and a page where the barber sees today's bookings. That's it for version one.

Then build one piece at a time, and test each piece before moving to the next. I wrote more about this in [How I Fix AI-Written Code When It Breaks](/blog/how-i-fix-ai-written-code-when-it-breaks-without-a-computer-science-degree/), because the way you build decides how painful the bugs are later.

## Step 2: Test it like a customer, on more than one device

Before anything is public, use it the way a stranger would. Book an appointment. Cancel it. Type nonsense into the form. Then do it all again on a different phone.

This is where I learned that "it works on my phone" means very little. Things that looked perfect on my phone were broken on an iPhone and squashed on a small Samsung. Borrow phones. Ask friends for screenshots. It's much cheaper to find these problems now than in a one-star review.

## Step 3: Save everything on GitHub

GitHub is where your app's code lives online. Think of it as a save point: every change is recorded, so when something breaks, you can see exactly what changed and go back to the version that worked.

It became much more than a backup for me. GitHub can also **build things for you automatically**. Every time I saved a change, it built a fresh copy of the Android app, numbered it, and kept it ready to download. I never had to install heavy Android tools on my own laptop. That alone made the whole process possible for someone like me.

## Step 4: Put the website online

If your app also runs in a web browser, you need somewhere to host it. There are several good free options for this, like GitHub Pages, Vercel or Netlify. I used GitHub Pages because my code was already on GitHub, and every change I saved went live on its own a minute later.

At first the address looks something like `yourname.github.io`. It works, but it doesn't look like a business.

## Step 5: Get a real domain

A proper address like `barberbook.com` makes people take you seriously. I bought mine from a domain company for about the price of a meal, then connected it to my hosting by copying a few settings (called DNS records) from one site to the other.

Two things I wish I'd known:

- After connecting a domain, it can take a while to work everywhere. Mine worked on my laptop before my phone.
- Make sure the padlock appears in the address bar (HTTPS). Most hosts switch it on for you, but check, because browsers warn people away from sites without it.

## Step 6: Decide where your data lives, and lock it down

The moment real people sign up, you're holding their information: names, phone numbers, bookings. That needs a proper database with proper login. I used Firebase, Google's service for this, which handles accounts and data without you running your own server.

But here's the part nobody mentions in the quick videos: **a database comes with security rules**, and they matter more than anything else on this list. They decide who can read and change what. Without them, one customer could read another customer's details. Get these right before anyone signs up, not after. And whenever you add a new feature that saves something new, remember the rules may need updating too. I learned that one the hard way.

## Step 7: Turn it into an Android app

A web app can become a real Android app without rewriting it. Tools like Capacitor wrap your web app in an Android shell, so it can be installed from Google Play and use phone features like the camera.

Once that was set up, GitHub built the app file for me every time I made a change. All I had to do was download it and upload it to Google Play.

## Step 8: Google Play, and the tester rule that confused me

Opening a Google Play developer account is straightforward. There's a one-time registration fee of 25 US dollars, some identity checks, and a lot of forms about your app: what it does, what data it collects, who it's for.

Then I hit the part that confused me the most. I uploaded my app, tested it carefully on my own phone, and expected to publish it. Instead, Google told me I needed testers. Other people. Lots of them.

My first reaction was: why? I'm testing it myself, every single day.

It turns out it's a rule for new accounts. Google's help page says that developers with personal accounts created after November 13, 2023, “must run a closed test for their app with a minimum of 12 testers who have been opted in continuously for at least 14 days.” Your own testing doesn't count towards it, no matter how thorough it is. Google wants proof that real people have used the app before it reaches everyone.

Once I stopped being annoyed, I started to see the point. My testers found things I never would have: a screen that looked wrong on a smaller phone, a button they didn't understand, a step they skipped because the wording confused them.

If you're about to go through this, here's what helped me:

- **Find more than 12 people,** because someone always forgets or leaves early. "Continuously" means 14 days in a row with at least 12 people opted in.
- **Tell them exactly what to do:** open the invite link on their phone, tap to become a tester, install the app, and stay in the test.
- **Actually ask for feedback.** When you apply for production access afterwards, Google asks how the test went and what you changed.
- **If you're a registered business,** check the organisation account option. The tester rule is aimed at personal accounts.

After the test, you apply for production, Google reviews the app, and then it's live for everyone. Every update after that goes through a short review too. My habit now: upload to the closed test first, check it on my own phone, then promote it to everyone.

## Step 9: Why iPhone is a different story

After Android, I assumed iPhone would be the same process with a different logo. It isn't.

| | Android (Google Play) | iPhone (App Store) |
|---|---|---|
| Account cost | 25 US dollars, once | 99 US dollars, every year |
| Building the app | Can be done online, even from a phone | Needs Apple's Xcode, which runs on a Mac |
| Testing | Closed test with testers first (new personal accounts) | TestFlight beta testing, then App Store review |
| Review | Usually a few hours to a few days | Known for being stricter about design and rules |

Apple's own page says membership “is 99 USD (or in local currency where available) per membership year”, and its building tool, Xcode, runs on Mac computers. If you don't own a Mac, there are cloud services that rent you one by the hour, but it's another cost and another thing to learn.

So for now I've done what many small builders do: Android gets the real app, and iPhone users use the website. On an iPhone, you can open a website in Safari, tap the Share button and choose "Add to Home Screen". It gets its own icon and opens full screen, like an app. It isn't quite the same as being in the App Store, but it means nobody gets left out while I save up and learn the Apple side.

## What I'd tell myself at the start

Building the app was maybe a third of the work. The rest was saving it properly, putting it online, protecting people's data, finding testers, and learning each store's rules. None of it needed a computer science degree, but all of it needed patience.

If you're at the "it works on my laptop" stage right now, congratulations, that's real. Just know there's a road after it, and every step on that road is learnable. Take them one at a time.
