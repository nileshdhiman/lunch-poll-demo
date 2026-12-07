# Intent: Team lunch poll

Author: Nilesh Dhiman / @nileshdhiman
Date: 2026-12-06
Status: draft            <!-- draft | accepted | rejected | superseded -->
Change id: 2026-12-06-team-lunch-poll
Source: ticket LPD-1
Tracker: LPD-1

<!-- Written in the originator's own words. No solution design here — that is spec.md's job. -->

## Problem
Deciding where to eat lunch happens in chat, and it is chaos. Votes get lost, people argue, and nobody is sure
what the team actually wants. It affects the whole team every time we go out for lunch.

## Proposed outcome
The team can vote on where to eat lunch in one place and everyone can see where the vote stands.
Success signal: most of the team votes. The ticket (LPD-1) says "let the team vote on where to eat" and nothing more.

## Affected users and systems
- Users / roles: a small team (under 10 people), who all vote.
- Systems, services, data: none existing. This is a new small web app, so there is nothing to integrate with.

## Constraints
No deadline or budget given. Keep it small and simple, with no accounts or sign-in.

## Out of scope
- Accounts / sign-in
- Saved history of past votes
- Restaurant search, menus or ordering
- Dietary filters

## Open questions
- Who sets the list of lunch options: anyone on the team, or one person?
- Can someone change their vote, and can the same person vote twice, given there is no sign-in?
- When does a poll start and end (daily, per lunch, manual reset)?
- What does "most of the team votes" mean as a number, for example 5 of 8 people?
- LPD-1 has no description. Is there more detail in it or in Confluence that this draft should reflect?
