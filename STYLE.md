# HELIX workshop style guide

The workshop should feel clean, precise and cinematic. Everything is a floating hologram over passthrough: no pedestals and no solid furniture. Anything new should follow this guide, so every room feels like the same place.

## Colour

| Use | Colour | Notes |
|---|---|---|
| Primary lines, rings, text accents | Ice `#8FE6FF` | Most of the workshop |
| Highlights, hover, active | White `#F2FBFF` | Use sparingly, for what you're touching |
| Panel fill | Deep navy `rgba(6,18,26,.82)` | Always translucent |
| Secondary text | Steel `#8FB4C6` | Subtitles and units |
| In progress | Amber `#FFA040` | Printing, running, waiting |
| Done or ready | Mint `#6FF0A0` | Finished, saved, ready to grab |
| Problem | Coral `#FF8A7A` | Errors and the Problems column only |

- Don't use red and gold together.
- The HELIX strand keeps its ice and amber pair.
- Each panel has one accent colour. Don't mix amber and mint on the same element.

## Shapes

- Panels have chamfered (cut) corners, a hairline border at about 45% opacity, and two short bright corner accents. They don't have scanlines, noise or heavy glow.
- Use thin rings for anything circular, and precise tick rulers for anything that measures.
- Lines are thin. A thick line should mean something, like progress or selection.

## Type

- Use Saira only.
- **Labels and headers:** uppercase, weight 600, with wide letter spacing (4–10 px at texture size).
- **Content:** sentence case, weight 400–500, no letter spacing.
- Keep text glow small, about 12% of the font size, so letters stay sharp in the headset.
- Shrink text to fit rather than letting it clip.

## Manufacturing: the piece is the interface

This room is the model for the others. It has no panels.

- The piece floats over the hologram pad at a size you can hold, about life size, in dark metal under strip lights with thin ice seams. You can make it bigger, but it never starts that way.
- A readout is a number, a hairline and a small uppercase name, tied to the part it describes by a thin leader. No box behind it.
- Controls appear only around the part you're reaching for, and everything else dims. They leave when you do.
- Hands do the big things: pull apart to open, one hand to turn, throw to send. Light runs from your pinch to what it's moving.
- Something is always quietly working: gears, irises, HELIX's arm. Slow and small, never in the way.
- HELIX's line floats under the piece without a box.

The web lab follows the same rules. It adds one: a single amber control sits on the thing that needs doing next, so there's always an obvious next step.

## Suit maker: a place for everything

The same idea, for a room with steps and choices in it. Any new room with choices should follow this.

- **What you can pick hangs on your left**, as the thing itself: squares of cloth, beads of paint. Pinch one, or carry it onto the form. Whole suits are the exception: they are holograms you slide through, big in the middle and small at the ends, so only the suit on the form is drawn in full.
- **Facts and the next step sit on your right.** The mint button is the way on and is always there. Other buttons show when you reach in.
- **Where you are is marked along the front of the dish**: white for here, mint for done, dim for not yet.
- The form is 40 cm tall, solid, with a working frame inside. It only moves when you turn it.
- Numbers from the test chamber are labelled as samples.
- **Weapons belong to the suit.** Each one sits in a bay that opens for it: doors on the gauntlets, a cap on the shoulders, and the middle of the chest. A bay glows amber while it's open and flashes white once as something locks in.
- **A bay comes apart in stages and follows your hands**, forward and back: doors, then plates on pistons, then the cradle, then the clamps. Rings run down into an empty slot in amber, and turn white when something is over it.
- **One mount at a time can come up close.** It leaves the suit and grows to about the size of your own arm, the rest of the suit dims, and only the weapons that fit it stay bright.
- **Sounds share a budget.** Plates that move together make one sound, and the workshop always leaves room above itself for the music.
- **Sounds are balanced against each other.** A light touch is quiet but audible, and a big moment is big without swamping the room. `TRIM` in `sound.js` sets where each one sits. Build new sounds from `boom`, `clank`, `servo` and `pad`, so they share the same materials and the same room.
- Headset speakers can't play deep bass. Put a sound's weight between about 90 and 400 Hz.
- A bay opens before you get there, so you can see where something goes. Letting go does the rest.
- Weapon light is ice, with amber for missiles, flares and the minigun. The prism is the one that splits into colours. It always says it's a light show.
- **An upgraded weapon looks upgraded.** Every part is a solid piece you can see on it, in your hand and on the suit. A lens colors all of that weapon's light, but the cores stay white. An empty socket is an amber ring.
- **Something you still have to make is an outline.** It turns solid when it's built. Each made weapon keeps one colour from its bottle to its light, and none of them are red.
- What's missing is named beside the suit, and the button takes you to the room that makes it.

### The vault

- It shows once, on the first visit after each start, and takes about five seconds from your hand landing.
- Coral is locked, mint is let in, amber is what's inside. Only one shows at a time.
- The middle suit walks out to the dock and the room forms around it, so there's never a cut.

## Secret lab: under the floor

- The opening is in the real floor, past the dock, and everything in it is life size. It's the one place with a big solid set, because it's a hole and not furniture: nothing in it stands in the room except the suits.
- The floor, the lights and the suits run on one clock, `CUE` in `lair.js`. Closing is the same clock backward, so it can turn round at any point.
- Amber means it's moving, ice means it's still. Mint marks the suit you're wearing.
- The front suit is the interface: slide, pull open, suit up. The buttons over the dock do the same things and nothing else.
- From the hub it's only a faint seam and a small ring. It doesn't get a model on the ring of rooms, because it's a secret.
- A line of light that fades uses `light()` in `lairdraw.js`. The plain line shader is solid, so a dim line would come out dark over your room.

## Fabricator: the machine is the interface

It follows the Manufacturing rules, with the machine in place of the piece.

- The machine is solid and floats over the pad at desktop size. Its front stays open, so nothing blocks the print or your hand.
- Moving parts do real jobs: gears turn the screws, the screws lift the carriage, and the carriage sits at the layer being printed.
- Solid means printed, hologram means still to come. The newest layers glow amber, then cool.
- Controls appear only when they'd change something, so none sit between you and a finished print.
- A place to put something, like the suit maker's ring, opens while you're holding something that fits.

## Gadget bench: the room is the target

- One gadget at a time on the bench, at about twice its real size. The rack and anything in your hand are real size.
- An outline is a gadget you haven't built, or the place a part goes.
- What you throw belongs to your room, not the dock: it lands on real walls and furniture and stays there until it fades or you clear it.
- Amber is a fuse or a tight line, mint is a tracer that's reporting. The tracker shows real distances.

## Wall of suits: your own wall turns over

- One lever, one big move. The lever has teeth you can hear, and it only throws when you pull it most of the way.
- The blank side is plain dark plate. Everything worth seeing is on the back. Amber light shows in the gaps only while the panels turn.
- Solid is made, an outline isn't. Names sit above suits and below weapons, and never on a button.
- Picking one dims the rest. Its buttons come up by the dock, not on the wall.

## Hub: small models of the real thing

- Each room is a solid model in the same metal as Manufacturing, on its own small dish. It shows the room's real state: the piece on the bench, the mixes, the print so far, the plates on the suit.
- Under each one is its name, a hairline and what's going on in there. Amber means something is waiting or running, mint means ready.
- Reach for a room and its model lifts, turns and brightens while the others step back.
- The boards are dark glass that fades out at the edges, with a hairline under each heading. No frames.
- Keep everything where it is. People know this room by heart.

## Hologram table: made of light

- **The table floats at knee height, across the room**, so there's space to walk all the way round. Nothing else stands near it.
- **A blueprint is lines first.** Every sharp edge is a thin line, bright in front and faint behind, with barely any glass between. It leans a little toward its own paint and never turns into solid colour.
- **Words face you and stay beside it**, left and right, in order from top to bottom. Lines run from each name to its part. Point at one part and the rest dim.
- Buttons stay on your side of the table as you walk.
- Amber while the table is reading, ice once it's up.
- Solid on the rack, light on the table.

## Motion

| Moment | Timing | Feel |
|---|---|---|
| Hover | Instant on, about 150 ms off | Fill brightens and the border turns white |
| Press | Under 100 ms | White flash and a small push in, then settles |
| Panel appears | 250–400 ms | Draws on top to bottom with a bright scan edge |
| Room change | 600–900 ms | A ring sweeps out from the dock, then panels draw on in order |
| Double clap start | 1.8 s until you can touch things | The room goes dark, then one thin scan runs out from the dock and traces your real room, with real sizes. Rooms come up in place behind it. No beams, lights or other props, and nothing from your hands. Timings are in `CUE` in `wake.js` |
| Idle | Slow | Rotations at 0.2 rad/s or less, small bobs only |

- Use ease-out (cubic or expo) for everything that arrives.
- Nothing bounces.
- Stagger groups by 60–120 ms, so things arrive in order instead of all at once.

## HELIX

- HELIX speaks in short, plain sentences.
- Outside Manufacturing, the Fabricator, the Suit maker, the hub and the web lab, captions use the HELIX quote panel: a small spaced `HELIX` header with the line below it, drawn on with the scan edge.
- While listening, the strand tightens and a thin ring pulses at its base. Every heard command gets a visible acknowledgement within 300 ms.

## Honesty

- Anything simulated or estimated says so, for example "Times are estimates."
- Placeholder numbers are labelled as placeholders.

## Living suit

- The goo is the only true black in the workshop, and the only thing that's wet. Its light is ice, thin, and under the surface.
- It never clanks. Its sounds are low and close.
- It never holds still, and it moves toward you before you touch it. It's startled for a moment, never angry.
- It climbs from where you touched it, with a ragged edge and thin fingers running ahead. Nothing on your arm just appears.
- As it hardens it grows overlapping plates along the forearm. The five gauntlets are all grown from it, so they share its surface.
