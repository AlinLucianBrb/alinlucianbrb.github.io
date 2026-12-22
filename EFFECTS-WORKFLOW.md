# How we make effects (Dec 22)

The goal: good effects in fewer rounds. Claude learns nothing between sessions except what is written down, so this
file is the experience. Read it before making or changing any effect, and add to it after each one.
Taste is in `EFFECTS-STYLE.md`, numbers in `EFFECTS-RECIPES.md`, what is left to do in `EFFECTS-PLAN.md`.

## 1. The steps

**An ultimate, or anything big**
1. **The idea, in words.** 2 or 3 idea cards (below), no code. Alin picks, mixes or rejects. Nothing is drawn before this.
2. **Rough.** One version in the studio, on its stage (`meta.stage`): plain shapes, but the real size, timing, enemies and
   ending. He judges the idea, the rhythm and the ending only. Say that it is rough.
3. **Finish.** Every piece is redrawn, not touched up: what he approved is the idea, the timing and whatever he praised by name; the
   drawing starts over at the level of a favourite. First put big stills of the rough beside a favourite (`tools/fx-look.mjs`, 3x)
   and write down what is weaker, piece by piece. Done when a still of the finish can't be mistaken for one of the rough.
4. **The check before showing** (section 2), then `node tools/ult-check.mjs <out> <Form>` for the match.
5. **Write it down** (section 3), whatever the result.

**A basic attack, a hit, a mark:** no idea cards. One hero family at a time from the recipes and approved pieces, then the
check, then he names only what feels wrong.

**A correction from him:** change only what he named, keep everything else exactly as it was, no new version beside it.

An idea card:
```
Name, and the ability in one line (what it does to the enemy).
Why this hero: their world, their symbol.
1..6  the steps, each caused by the one before. The last one is the peak, and the end.
What fills up or adds up on the way:
What stays on the enemy after:
Borrowed from: a favourite or library effect.
```

## 2. The check before showing him

Every line is something he has had to correct, from reading his messages of Dec 9 to 22. The counts are Claude's sorting,
so roughly right; they say where rounds were lost. One "no" means fix it first, not show it and mention it.

| Ask | About how often he had to say it |
|---|---|
| **Is there impact?** The hit has weight, the enemy reacts, a crit can't be mistaken for a normal hit. | 12 |
| **Does every piece have a job?** Cover each piece: if nothing is lost, delete it. | 10 |
| **Would you know the hero and the ability with the name hidden?** Ice looks like ice, not like magic; wind like wind, not like cuts. | 10 |
| **Next to its reference, is it as good?** Same shape, colours and polish, compared on a paused frame. | 9 |
| **Do the pieces agree?** They start, land and end together, sit exactly on the edge or centre, in the right plane, and are all made of the same stuff, in one colour of light (a cloth flag among sparks, or red and blue glass in a gold effect, is not). | 11 |
| **Can you read it?** Where it hits, how far it reaches, who has the buff. | 6 |
| **Is it the right size**, and are the parts inside it too? | 5 |
| **Does it show every time**, on every enemy, over them, and leave when it should? | 4 |
| **Does the frame rate hold** with 16 enemies and at x3, next to the effect it replaces? | 4 |
| **In a redo, is what he liked still there?** List it before starting. | 3 |
| **Does one step hand something to the next, and do you see it pass?** A cause that only happens at the same time isn't seen as the cause. | new, Dec 23 |
| **Does it end at the peak, and soon enough?** No waiting once everything is in place; a one-burst ultimate is over by about 1.5 s. | 2, new Dec 22 |
| **A finish: is every piece clearly better than in the rough,** at 3x, next to a favourite? | new, Dec 23 |

**More impact, less decoration.** The first two lines look like opposites and are the same lesson. What he asks for more of
is events: impact, reactions, steps that cause each other, bits thrown off by a hit. What he takes out is always an
ornament: beams, hoops, dots inside a circle, lines to the edge, a heart, a ring of clouds, crosses after the end. When
something looks plain, add a step, not an ornament.

## 3. Score: are we getting faster?

One line per effect when he approves it. "Corrections" are the times he had to ask for a change after first seeing it.
**Target: three in a row with at most one correction each.** Then the full list in `EFFECTS-PLAN.md` starts again.
A correction whose kind is in section 2 already means the check was skipped or is too vague: sharpen that line.

| Date | Effect | Way of working | Corrections | What they were |
|---|---|---|---|---|
| Dec 23 | Purge, the Inquisitor's ultimate | the old way: finished versions first | **5, approved.** "It looks good" after 2, then 3 small ones; pushed Dec 23 | the idea didn't show defenses stripped; crosses after the peak; the floor's red and blue panes: "just glowing yellow"; it filled in slices, after the shields: from the middle to the edge, at the same time as them; too long, 2.45 s instead of about 1.5 |
| Dec 23 | Rally, the Commander's ultimate | the new way: words, rough, finish | **5, approved.** Rough 2 (5 notes, then 1), finish 1, then 2 small ones on the gust (carry the energy; more glow) | arrival, wind like cuts, slow fill, flag of another material, way it vanishes; gust's edge not round; the finish looked like the rough; nothing passed from the banner to the heroes |

### Being made now
Nothing. The next one starts with idea cards (section 1).
Lesson from Purge's floor (Dec 23): an effect has one colour of light. Red and blue glass was true to a church window, but it was a
second and third colour beside the gold of everything else. The same note as Rally's gold-trimmed flag: check it before showing.
Lesson from how it fills (Dec 23): a circle fills from its middle outwards, in one move, like his favourites (Holy nova, the totem's
breath). Pieces of a circle filling one by one read as a pie chart. And what belongs together happens together: overlap the steps.
Lesson from its length (Dec 23): once everything is in place, the peak comes at once. An ultimate that is one burst is over in about 1.5 s,
and nothing waits: Purge stood full for half a second, then took another to fade.

### Last one, and what each note taught
**Rally, the Commander's ultimate: the war banner** (Dec 22, picked from 3 ideas in words; he made it simpler)
Heroes near him gain energy twice as fast for 5 seconds (longer with Duration).
1. He raises his sword; a shadow grows beside him and the banner drops from the sky, very fast, and sticks in the ground: cracks, dust.
2. The cloth snaps open, all made of blue light with a white lily, like his thrown sword.
3. The gust runs out to his reach: pale air blown outwards in tongues behind a perfectly round edge, leaves in it (the wind is the range).
4. Each hero the gust hits, nearest first, flashes with light from feet to head, quickly: they have the buff.
5. For the whole buff, sparks keep being drawn into each hero: energy.
6. When it is about to run out the flag flickers; when it does, the flag vaporizes from the top down, its particles flying upwards. The end.
Now: rough approved ("Yes, finish it"), in the match (v0.191.3, `js/game/fx/rally-banner.js`); the first finish still looked like
the sketch, the second one (Dec 23) redraws everything but the gust: "Yes, it's good." Last change: the gust carries the energy.
Of a blue front, comets, or both he picked the front, then "a bit more color or glow to make it stand out"; done: "Yes, it's good" (Dec 23).
Round 1 of the rough (Dec 22), his 5 notes and what each one teaches:
- "come from the sky really fast and stick into the ground": an arrival needs speed and a landing. Lifting it was slow and tame.
- the wind "look more like lots of cuts": thin bright arcs always read as blades. Draw air as see-through areas with things carried in it.
- heroes: "a quick flash rather than slowly filling": a signal that something happened is short; only a state is slow.
- the flag "doesn't really match the style of the other things": one effect, one material. Pick it before drawing any piece.
- vaporize "from top to bottom": say in the idea which way a thing appears and goes; I had it going sideways without asking.
Round 2: "The wind gust is good right now, just make it perfectly circular": an edge that shows a range is a true, closed circle; the
life goes inside it (the tongues), not into the edge. Also found then: the drawing area was too short and cut the circle flat at the
top and bottom; the area must hold the whole reach.
The finish, and what it taught:
- "The wind gust should carry something of the energy that passes on the allies" (Dec 23): the gust arrived and the hero lit up, but
  nothing went from the banner to him. Now the front is blue with it and an ally leaves a gap of plain air behind him (he took it).
  He took the simplest of the three; the comets went. My pick was "both": when one clear thing tells it, don't add a second.
- "A bit more color or glow to make it stand out": a colour on the board has to glow, not only tint. What makes it glow: nearly white
  at the edge, then bright, then deep, in flat steps, with light spilling onto the bare ground past it. Found on the way: blue at low
  strength on grass turns to murky teal; the library's light on top of a see-through colour turns it mint green, so light goes only
  on bare ground; a tail longer than about 40 px is a scratch.
- "You said it was a rough sketch and you will improve on it" (Dec 23). The first finish added small things (cooling cracks, a spearhead)
  and mostly speed and match work. That is not a finish: he compares what he sees. Speed is my job, not something to show him.
- What was weak at 3x, and what replaced it: flat upright stripes on the flag (folds slanting down from the pole, five flat shades, a
  sewn border, torn loose ends); a lily in double-size pixels (his tabard's, drawn pixel by pixel, outlined); thin scratches on the
  floor (it breaks open: a hit star, rocks, cracks that stay lit); one flat blue in the heroes (five steps, the armour showing
  through, a spray off the top, a line of light as it settles); hair-thin sparks (comets, big and small, each landing with a glint).
- Watch what shapes remind of: slabs read as logs, black cracks round stones as a crab, scan lines as a hologram, a thick white
  burning edge as snow. Say what each still looks like with the name hidden.
- What he had approved, the gust, was compared pixel by pixel with the rough: no difference. Optimize that way, never by eye.
- The gust went from about 11 ms a picture to 2.4 by working out each pixel's angle and distance once and by walking only the ring.
- Anything timed by the match (sparks waiting for the gust) counts in game time; counted in real seconds it came late when the
  game was slowed down. Check at x1/4, x1 and x3, facing both ways, and cast again while the first still stands.
Out: my steps 5 and 6 (sparks sent back, the lily filling, a last flash together), the banner over each head ("not an icon").

## 4. What holds for any game

Not about this game's code or art, so it can be copied to another project as it is.
1. **Agree on the idea before making anything.** Words are the cheapest version. Most lost rounds were wrong ideas, finished.
2. **Show what the ability does to its target**, in the character's own world. Where it happens (a circle) is not what happens.
3. **A chain of steps**, each caused by the one before and louder; it ends at the peak.
4. **Impact over ornament.** If a piece can go and nothing is lost, it goes.
5. **Judge motion early and at real size, speed and distance**, with rough shapes. Stills hide bad timing.
6. **Build effects apart from the game**, in a tool with a stage, sliders and side by side panes that reloads on save. Then check
   once in the real game: moving targets, a crowd, high speed, frame rate.
7. **One reference per effect**, compared on a paused frame. "Closer to that" beats any description.
8. **Collect favourites, and why, in the owner's own words.** Measure them. The words matter more than the numbers.
9. **Change only what was named.** A redo loses what was good.
10. **Anticipation, squash and stretch, follow-through, timing, arcs.** Always.
11. **Count the corrections and sort them.** The biggest pile is the next thing to fix in the way of working.
