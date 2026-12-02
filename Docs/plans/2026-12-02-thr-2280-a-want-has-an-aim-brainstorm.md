# A want has an aim — brainstorm companion (THR-2280)

Companion to `Docs/plans/2026-12-02-thr-2280-a-want-has-an-aim.md`. What was weighed and why the plan landed where it did.

## What the measurement changed

The ticket was written before the scoring repairs. Its picture was "revenge lands on the wrong person". After the repairs that is fixed for works: 20 of 22 land on the culprit. A probe over three worlds (medium map, 400 ticks, deciding mortals) showed what is left:

- An avenger is within five hexes of the culprit on 9% of days, and is no nearer at the end of the vow than at the start.
- 7 of 283 of their scenes are on the culprit's hex.
- Protect the Home is two populations: about nine holders who never left and about nine who drifted five to eleven hexes off.
- Nobody who means to reclaim a holding goes near it.
- Flee and Avenge the Wrong did not occur on a deciding mortal at all. They are minted on background mortals, who become moods under the sibling design.

So the missing thing is not a ranking on the board. It is that the holder and the aim are almost never in the same place, and a scene with someone is only on offer within two hexes. A design that only re-weights scenes would move the 7 of 283 and nothing else. The aim has to be able to move the mortal.

## Roads not taken

**Store the aim on the edge, or as its own edge.** Tempting for clarity. Rejected: the edge already names the culprit and the minting event, the event names the site and the holding, and the sibling's endings bind through exactly those fields. A stored aim is a second copy that can disagree with the first.

**Strengthen the existing relocation lean.** It adds `W/(1+distance)` to scenes nearer a destination. At fifteen hexes that is a thirtieth of a point. Its own note calls it "a lean, not a path". Raising W enough to matter at fifteen hexes would swamp everything at one hex.

**Move the mortal by fiat when the vow is hot.** Guarantees the promise. Rejected: the world would be commanding a mortal, which the game refuses even to the player, and it removes the interesting cases (the prudent avenger who does not dare; the one who has something better to do today).

**A separate grip number.** The ticket speaks of "the grip". A second curve beside heat would need its own decay, its own words and its own explanation. Heat already says how fresh a want is, and the sibling already cools every event-born want on it.

**Sum the pulls of every aimed want.** A mortal with a vow and a watch would be dragged both ways and settle in between, near neither. One aim at a time, the hottest, reads as a person with something on their mind.

**Pull every scene with the culprit equally.** Scenes are chosen by place, not by what stands between two mortals, so the avenger could be drawn hard into a shared tale with their enemy. Scaling by the want's own Reach affinity favours the confrontation with data the template already carries. It does not write the missing scenes, which is why the plan carries a scene batch.

**Give everyday wants an aim now.** Out of scope by the ticket; they are piece 5. The lean level (`WANT_AIM_LEAN_GRIP`) is named now so piece 5 has a number to start from.

**Have the culprit react to being hunted.** A good next thing (a culprit who hears a vow was sworn, and flees or prepares). Not in this plan: it needs the culprit to know, which is knowledge spread, a different system.

## Open questions left to the build

- Whether `WANT_AIM_JOURNEY_PULL` 4.0 beats ordinary scenes often enough. The trace carries both scores so slice 1 can tune from a distribution rather than a guess.
- Whether a threat-priced journey leaves too many avengers at home. If so the answer is in content (the avenger works through others), which the works already do.
- Whether "Keeping close to them." reads as menace or as fondness without the "Against" line above it. It is always shown under that line.
