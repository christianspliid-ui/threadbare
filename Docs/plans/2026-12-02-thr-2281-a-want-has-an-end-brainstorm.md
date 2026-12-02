# Brainstorm companion — A want has an end (THR-2281)

Companion to `Docs/plans/2026-12-02-thr-2281-a-want-has-an-end.md`. It records what was weighed and dropped, so the plan can state decisions only. No vault draft exists: the exploratory stage happened inside one session and lands here.

## The premise being served

A player follows a wronged mortal because they want to see what the mortal does about it. The arc reads as finished when the last line answers the first: the wrong, then what was done, or that nothing was. Today the last line answers a different question (was the mortal skilled?) or does not exist.

## Alternatives considered

| Question | Options weighed | Chosen | Why the others lost |
|---|---|---|---|
| What closes a vendetta? | (a) any completed work in its name, as today; (b) only the culprit's death; (c) harm on the culprit that weighs as much as the wrong | (c) | (a) lets "cultivated an informant" close a blood vow. (b) makes every seizure a murder plot and leaves most vows to go cold, since the baseline has no culprit deaths at all |
| Does it matter who killed the culprit? | (a) no, dead is dead; (b) yes, three endings | (b) | The same state reads as two different stories. "Outlived" is the more interesting line and costs one condition |
| How does a soft want stop? | (a) a fixed lifespan per template; (b) heat, as a grievance has; (c) never, as today | (b) | (a) is a second timing idea beside heat, and the aim design needs heat on these edges for grip anyway. (c) is the measured problem |
| Is cooling always a failure? | (a) yes, always `abandoned`; (b) per template | (b) | For Protect the Home, "the fear passed and the home stands" is what the mortal wanted. Calling it abandoned would make the sheet lie |
| A want on a mortal who never decides | (a) do not mint; (b) mint as a full want, as today; (c) mint as a mood that can kindle | (c) | (a) throws away the reason a background mortal is angry, and the moment when the player's thread makes them matter. (b) is 80% and more of minted wants promising something the world cannot do |
| A third closed status ("unanswered") | (a) add a fourth `AmbitionStatus`; (b) keep two outcomes and name the ending | (b) | Sheet and arc readers partition on three statuses; the note on `demoteGrievanceToGrudge` already records why a fourth was refused. The ending id carries the distinction |
| Where the endings live | (a) on each template in `ambition-templates.ts`; (b) one table in its own file | (b) | The aim design's builds will edit the templates file. A separate table removes the collision and puts row and chronicle text in one place |
| A deed short of death | (a) new "unseated" and "ruined" conditions that read the culprit's standing; (b) read the harm records the world already writes | (b) | Every work, fight and battle already writes who harmed whom and how badly. Reading the culprit's standing would need a definition of "ruined" for every kind of culprit |
| The wonder's place reached | (a) a new "holder is at the minting site" condition; (b) a completed work in the want's name | (b) | The template already has a strategic profile; a work at the site is the deed. Standing on a hex is not |

## Tensions left standing

- **Proportion against legibility.** "Weighs as much as the wrong" is a comparison the player never sees as numbers. The line must carry it: a first blow has no ending line, so the player reads the deed and sees the vow still open. If playtest shows confusion here, the fix is a milestone toast for a first blow, not showing the sum.
- **More endings, more lines.** Every decider's want now ends with a chronicle line. The kill criterion on noise (raise the threshold on `abandoned` endings) is the valve.
- **Bystanders regain their own grievances.** Tightening the door stops one vendetta's work from silencing another mortal's. That is right for the story and may raise the count of vendettas; the ceiling constant and its kill criterion cover it.
- **Two of nine wants cannot reach their deed yet.** Avenge the Wrong has nobody to strike and Flee has nothing that moves the mortal. Both wait on the aim design. Until then they end cold, with a line, which is still better than today.

## Vision premises leaned on

Design brief principle 1 (people, not numbers), principle 3 (failure is plot), Law 13 (the world acts without the god), Law 22 (no outcome is dead air), Law 45 (promise only what the game does).

## Calls made here that Christian may veto

1. An answer must weigh as much as the wrong.
2. A culprit who dies by another's hand ends the vow as "outlived": never kept, and with no grudge left.
3. A background mortal carries a mood, which kindles into a want if they come to make their own choices.
