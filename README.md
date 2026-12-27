# helix-workshop
HELIX in all his glory

## Talking to HELIX

Press **Turn on voice** on the page, allow the microphone, then start AR. Say "HELIX" and what you want: "HELIX, web lab", "HELIX, pull it apart", "HELIX, make a note, order more alginate". Ask "HELIX, what can I say?" and a strip of cards appears along the front of the dock with commands for the room you're in. Say one or tap it, and say "HELIX, show more" for the rest.

Speech is recognised inside the browser (`ears/`), so nothing you say leaves the headset. `voice.js` holds the list of commands and what each one does, and `strip.js` holds the cards shown in each room.

## Music

Press **Add music** on the page, before you start AR, and pick song files for each of the five discs. `songs.js` keeps them in the browser's own storage on that device. They are never uploaded, so don't add song files to this repository, which is public. A disc with no songs plays a loop made in code.

Pinch a cover to play its disc, pinch the same cover again for the next song, and pinch the deck to pause. "HELIX, next song", "HELIX, next disc" and "HELIX, turn it up" work too.

In any room, turn your **left** palm up for the music player: back, pause and next, a bar to slide along to move through your song, and a ring around the disc for volume. Your **right** palm is the menu. While the shooter is on your right wrist, the menu moves to your left palm. You can also say "HELIX, rewind", "HELIX, skip ahead 30 seconds" or "HELIX, start the song over". Music stays at the volume you set, and the workshop's own sounds stay at theirs.

Clearing the browser's site data removes the songs.

## Manufacturing

The piece floats over the hologram pad, about life size, within reach.

| Do this | What happens |
|---|---|
| Pinch the air with both hands and pull them apart sideways | It opens. Bring them together to close it |
| The same, but up and down | It changes size |
| Pinch the piece with one hand | You pick it up. Let go and it settles back over the pad |
| Point at a part, or touch it | Its size and controls appear around it |
| Pinch a part | It comes to your hand at life size |
| Throw a part at the Fabricator, on your right | It leaves the piece and prints there. Its place stays empty until the print is done, then the part flies back and the print is yours to grab. Throw as many as you like and they wait in a line beside the Fabricator, next one first |
| Let go of a loose part or a finished print over the scrap bin, on your left | It dissolves. A print is gone for good. A part of the piece grows back in its place |
| Look at a finished print, on the Fabricator or in the row beside it, and pinch or close your hand | It comes to your hand, and the next one in the line starts. Let go and it stays where you put it. Leave it on the bed and it moves to the row by itself |

On a computer, drag the piece to move it, drag empty space to look around, and use the buttons under it.

Sizes are measured from the model. Prints, the pull test, the jaw clearance and the version dates are simulated or sample values, and say so.

`bigmask.js` builds the plated mask and its mechanics, `mfg.js` is how the room behaves, and `mfgdraw.js` draws it.

## Hologram table

Throw a suit, a weapon, a gadget or a part onto the table and it comes up as a giant see-through blueprint, with room to walk all the way round it. A suit stands at life size. Everything else is blown up to between three and fifteen times as big.

| Do this | What happens |
|---|---|
| Pinch something on your left and throw it at the table, let go of it over the table, or just tap it | The table reads it, and the blueprint rises out of it |
| Pinch the air with both hands and pull them apart sideways | It comes apart, with every part named. Bring them together to close it |
| The same, but up and down | It changes size |
| Pinch the blueprint with one hand and move it | It turns |
| Point at a part, or touch it | It lights up, and you see what it is |
| Throw something else | The table swaps it |

**Pull it apart**, **Real size** and **Clear the table** follow you round the table. "HELIX, put the rail cannon on the table", "HELIX, blueprint of the ion core" and "HELIX, blow up the mask" work from any room.

Once you've built something in the Suit maker, **Your suit** joins the list, with the plates you printed and the weapons you fitted. Weapons and gadgets you haven't made yet are outlines, and can't be thrown. On a computer, click something to send it over and drag to walk round it.

Sizes are measured from the models, for a person 1.75 m tall. The names of the parts inside a weapon are made up.

`plans.js` lists what the table can open up and what each thing is made of, `trace.js` finds the lines in a solid model a few milliseconds at a time, `holo.js` is how the room behaves, and `holodraw.js` draws it. Something new for the table only needs a line in `plansOf()`.

## Web lab

No panels and no row of buttons in the headset. Numbers float beside what they measure, and one amber control waits on whatever the mix needs next.

| Do this | What happens |
|---|---|
| Pick up a jar and tilt it over a beaker, or press **Weigh** on it | It pours. HELIX's arm weighs out the right amount for you |
| Reach for a beaker | You see what's in it, with Stir, Spin, Warm, Thickness, Empty and Scan it around it |
| Swirl a beaker in your hand | It mixes, slowly |
| Drop a beaker in the centrifuge | The lid opens for it, and it spins the air out |
| Pinch the fluid in one beaker and pull it across to the other | It tests the strand, which then hangs between the beakers |
| Hold beaker A with both hands and pull apart | It scans the mix and splits it into layers. Take the beaker to go back |

Everything also works by voice and from **This room** on the palm menu. On a computer the buttons stay along the front.

Lumps, air, thickness and strand strength are estimates or simulated, and say so.

**Next recipe** also goes through the fluids for the weapons you make (see Weapons below). Those get bottled for the suit instead of tested as a strand.

`station.js` is how the room behaves, `labkit.js` builds the machines, and `labdraw.js` draws it. `lab.js` and `chem.js` hold the jars, the pouring and the chemistry.

## Suit maker

Test a fabric, weave it, fit the plates, paint them, arm it, and wear it. Choices hang on your left, the next step is on your right, and the marks along the front of the dish take you to any station you've unlocked.

| Do this | What happens |
|---|---|
| Pinch the suits on your left and move your hand up or down | They go by as holograms, growing in the middle and shrinking at the ends. A quick pinch puts one on |
| Pinch a fabric, weave or colour on your left | It's used. In the paint booth you can also carry a colour onto the plates, the trim or the fabric |
| Pinch the suit and move your hand sideways | It turns |
| Pinch the air with both hands and pull them apart | The suit opens, down to the frame inside. In the fabric test, the cloth stretches |
| Touch a plate | Its name, and whether you printed it |
| Hold a printed part out to an arm | The arm takes it and fits it |

### Weapons

The gauntlets, the shoulders and the chest each open up and take a weapon. Pick a loadout on your right (Assault, Scout, Siege or Guardian), or change one mount at a time. What you change is remembered in the loadout you're on.

| Do this | What happens |
|---|---|
| Pinch with both hands, one on either side of a gauntlet, a shoulder or the chest, and pull | That one comes apart: the plates lift away on pistons, a cradle rises and its clamps open. Past halfway it comes off the suit and settles in front of you, about three times its size. Bring your hands together to put it back |
| Quickly pinch a gauntlet, a shoulder or the chest, or press its button (each shoulder, the chest and each gauntlet has one) | The same, without the pull. While one is out, whatever you pick goes in that one alone, so each side can carry something different. Press another one's button to go straight to it |
| Press **Open the bays** | All five open where they are, on the suit |
| Carry a weapon from your left to a mount | The mounts it fits open as you get close, and it lines itself up over the slot. Let go: it drops in, the clamps bite and the armor folds shut |
| Quickly pinch a weapon | HELIX's arms fit it on both sides |
| Pinch a fitted weapon and pull | It comes out. Drop it on the other side to move it, or let go in the air to take it off |
| Press **Test fire**, or say "HELIX, fire" | The suit raises its arms and shows you all of it |
| Wear the suit and curl your two middle fingers | Your own gauntlet fires |

Weapons hang in three columns. Gauntlets take a laser, a pulse, a web line, a light blade or a buckler. Shoulders take missiles, a rail cannon, flares, a minigun or drones. The chest takes a core beam, a shield or a prism.

"HELIX, left gauntlet", "HELIX, put it back on", "HELIX, open the gauntlets", "HELIX, close the bays", "HELIX, siege", "HELIX, missiles", "HELIX, next loadout" and "HELIX, weapons off" work too. It's all light. `arms.js` holds the weapons, the loadouts and how a swap goes, and `armsdraw.js` builds and draws them. `bays.js` draws a mount as it's pulled open, and `arsenal.js` holds the minigun, drones, light blade, buckler and prism.

#### Upgrades

While a weapon is up close, press **Upgrade it**. It lifts out of its slot and comes apart, and the parts you can fit hang on your left where the weapons were.

| Part | Goes on | What it does |
|---|---|---|
| Heavy cell, twin cell | The back | Thicker light and a bigger hit |
| Quick coil, rapid coil | The middle | Charges sooner and goes again sooner, on your own gauntlet too |
| Amber, mint, violet, deep blue or clear lens | The front | Changes the color of its light |

Carry a part to its socket and let go, or quickly pinch it. Pull one off and let go in the air to go without it, or press **Stock parts** to take them all off. **Try it** turns the weapon to a target and fires just that one. Parts are saved for each weapon on each side, and they move with a weapon when you carry it across.

"HELIX, upgrade it", "HELIX, twin cell", "HELIX, violet lens", "HELIX, try it" and "HELIX, stock parts" work too. `upgrades.js` holds the parts and where they sit on each weapon, and `upgradesdraw.js` draws them.

#### Weapons you make

Four more hang further out on your left as outlines. Each needs a part printed and a fluid mixed before it's yours.

| Weapon | Goes on | Print this | Mix this |
|---|---|---|---|
| Ion cannon | Shoulders | Ion core | Stabilizer |
| Frost jet | Gauntlets | Frost nozzle | Coolant |
| Arc caster | Gauntlets | Arc coil | Conductive gel |
| Nova burst | Chest | Nova ring | Glow gel |

Pinch an outline to see what it still needs, and the buttons on your right take you there. The part goes from Manufacturing to the Fabricator, and from there to the suit maker. The fluid is a recipe in the web lab: once it's mixed, press **Bottle it** and it goes over by itself. Then bring the bottle and the part together in your hands, or press **Build it**. A weapon you've made stays made, even if you start the suit over.

"HELIX, ion core", "HELIX, mix the coolant", "HELIX, bottle it" and "HELIX, build the ion cannon" work too. The fluids are real mixes of what's on the lab's shelf. What they do in a weapon is make-believe. `craft.js` lists what each weapon needs, `cores.js` builds the parts, and `craftdraw.js` draws the weapons, the bottles and the light.

The first time you go in after the workshop starts, a vault door stands in the way. Lay either hand flat on the scanner beside it, point at it and pinch, or say "HELIX, open the vault". Once it's open you walk straight in until the next start. It's for show: any hand opens it, and nothing about your hand is kept. `vault.js` is how it behaves, and `vaultdraw.js` draws it.

`suit.js` is how the room behaves, `suitkit.js` builds the solid things and their materials, and `suitdraw.js` draws it.

## Wall of suits

A lever stands to the left of the dock in the hub. Pull it all the way down and the wall in front of you turns over, a panel at a time, and shows every suit and weapon you've made. Let go partway and it springs back.

If the headset has found a real wall ahead of you that's wide enough, that's the one that turns over, and the whole thing shrinks a little to fit. Otherwise it stands in the air just past the dock.

| Do this | What happens |
|---|---|
| Pinch a suit | It steps out and turns. Drag sideways to turn it yourself |
| Pinch a weapon | It comes to your hand. Let go and it goes back to its hook |
| Press **Suit up** or **Fit it** | You go to the Suit maker and it goes on |
| Press **Make this one** or **Make it** | You go to the Suit maker to make it |
| Push the lever up | The wall turns back and you're in the hub |

A suit is made once every plate is on and its paint is dry, and it hangs in the colors you left it in. Anything you haven't made yet is an outline. What you've made is kept in this browser.

"HELIX, wall of suits", "HELIX, pull the lever", "HELIX, show me Ridgeback", "HELIX, put it on" and "HELIX, turn it back" work too. `wall.js` is the lever, the wall and what's on it, and `walldraw.js` draws them.

## Gadget bench

Small gear you put together at the dock and then throw at your real room. The four gadgets hang on your left. One you haven't built yet is an outline.

| Gadget | What it does |
|---|---|
| Web grenade | Sticks for a beat, then bursts into a web that reaches the walls around it. Hit the target and it wraps it up |
| Spider tracer | Lands, finds its feet and crawls. The dial on your right shows where it is |
| Grapple | Bites what it hits and leaves a line to your hand. Pull your hand back to reel it in |
| Decoy | Stands a life-size hologram of your suit where it lands, and the target chases that instead |

| Do this | What happens |
|---|---|
| Pinch a gadget on the rack | It goes on the bench, in pieces if it isn't built |
| Bring each part to its outline | It snaps in. **Build it** has HELIX do it for you |
| Take a built one and flick it | It flies. Let go gently and it goes back |
| Press **Send up target** | A small drone flies about for you to hit |
| Press **Clear the room** | The webs and everything you threw go away |

The rack never runs out, and what you've built stays built. Things land on your real walls, floor and furniture when the headset shares them, which is what **Scan room** in the shooter range is for. Without that they land on made-up walls. It's all light, and nothing real leaves your hand.

"HELIX, gadget bench", "HELIX, throw a grenade", "HELIX, reel it in", "HELIX, send up a target" and "HELIX, clear the room" work too. `gadgets.js` is how the room behaves, `gadgetkit.js` builds the parts, and `gadgetdraw.js` draws it.

## Secret lab

It's under your floor. Say "HELIX, open the floor", pick Secret lab under Rooms in the palm menu, or pinch the small ring on the seam in the hub floor. It needs the same hand scan as the suit maker, and one scan opens both until the next start.

The floor splits into eight plates and slides away, the lights run down a deep shaft, and your suits rise out of it life size on platforms. It's a hologram, so your real floor is still there.

| Do this | What happens |
|---|---|
| Pinch and slide one hand sideways | The platforms go round. A quick pinch on a suit brings it to the front |
| Pinch with both hands and pull apart | The suit in front opens so you can see inside. Push together to close it |
| Press **Suit up**, or say "HELIX, suit up" | It opens and its plates fly onto you. It's now the suit in the suit maker too |
| Press **Take it off** | The plates go back to the platform |
| Press **Close the floor**, or say "HELIX, close the floor" | The suits go down and the floor shuts. Walking out to another room closes it too |

Every suit wears the plates and weapons you fitted in the suit maker. Until that suit is finished they're outlines, and **Build it** takes you there.

## Living suit

A black liquid in a glass tank. It notices you.

| Do this | What happens |
|---|---|
| Bring a hand up to the glass, slowly | It leans over and reaches for each fingertip. Staying calm builds its trust |
| Move fast near it, or clap | It throws out spikes until it settles |
| Lay your palm on the glass and hold it there | It comes through and climbs from your palm to your fingers and up your forearm |
| Pinch inside the tank and pull | A strand comes out. Let go and it snaps back. Pull it far enough and it climbs onto that hand |
| Once it's on, change your hand | Spread your fingers for claws, two fingers out for a blade, a fist for a maul, palm out like stop for a shield, curl your middle two for a whip. Flick the whip and it cracks |
| Pinch a shape on your left | It keeps that one. Pinch it again and it goes back to copying your hand |
| Lay that palm on the glass again, or press **Back in the tank** | It lets go |

It stays on your arm when you walk into another room, but only changes shape here. It won't share a wrist, so putting on the shooter or the suit sends it home. On a computer, drag it onto the stand-in arm.

"HELIX, living suit", "HELIX, let it out", "HELIX, claws", "HELIX, grow the blade", "HELIX, copy my hand" and "HELIX, get it off me" work too. Its mood and trust are a story, not a reading of you.

`living.js` is how it behaves, `goo.js` is the liquid, and `livingdraw.js` draws the room.

## Mech bay

An armor eight meters tall stands in a hangar behind your wall. You see it through a window, and you work on its hand at full size.

| Do this | What happens |
|---|---|
| Press **Bring the hand in** | The mech kneels and reaches through the window. Its hand stops over the dock, 83 cm from wrist to fingertip |
| Pinch a cover on the back of the hand and lift | The cover comes off, and you can see the motor under it |
| Pull out a dead motor and drop in a new one | That finger works again. Two are dead to begin with |
| Pinch a fingertip and move it | A working finger bends with you. A dead one is stuck |
| Press **Fix it for me** | HELIX does the rest of the repair |
| Press **Make a fist**, **Turn it over** or **Thumbs up** | It does |
| Press **Copy my hand** | Its fingers do what yours do |
| Press **Send it back** | The hand goes back through the window and the mech stands up |

The window sits on your real wall when the headset shares one about one to two meters ahead of the dock and it's wide enough. Without that it stands on its own. The repair is saved, and **Break it again** starts it over. There's no driving it. It's all light, so nothing pushes back.

"HELIX, mech bay", "HELIX, give me your hand", "HELIX, fix it", "HELIX, copy my hand" and "HELIX, send it back" work too. `mech.js` is how the room behaves, `mechkit.js` builds the armor, the hand and the hangar, and `mechdraw.js` draws them.

## Fabricator

One machine over the dock, about the size of a desktop printer. Parts sent from Manufacturing print on it one after another.

| Do this | What happens |
|---|---|
| Reach for the machine while it prints | Pause and Speed appear on its front, with the piece's size |
| Pinch the plate or the print and slide sideways | The plate turns, so you can see round the print |
| Look at a finished print and pinch, or close your hand | It comes to your hand, and the next one starts |
| Hold a whole finished piece | The suit maker's ring opens at the back right. Let go in it, or throw the piece at it |
| Let go of a print over the scrap bin, or throw it there | It's gone for good |

Start print, Pause, Speed, To Suit maker and Bring back are also in the right palm menu under This room, and the voice commands work as before.

The solid part is what's printed, and the hologram above it is what's still to come. Prints are simulated and the times are estimates.

`fab.js` is how the room behaves, and `fabdraw.js` draws it, including the scrap bin that Manufacturing shares.

## Mask HUD

`hud/` is its own site, separate from the workshop: a heads-up display for a mask, steered by looking around. It shares no code or saved data with the workshop, so changing one can't break the other.

- **Full view** wraps the HUD around the inside of a mask lens, for both eyes. **Mask screen** shows exactly what a 466 by 466 pixel round screen would show in one eye, and works out the lens and the numbers for building it.
- Look up and hold for the menu, look at a page and hold to open it, and look up again to clear. Nod or shake for a call. Turn toward a warning to clear it.
- The clock and heading are real, and so is the battery when the browser shares it. Everything else in `hud/data.js` is a sample.

`head.js` is the steering and has no drawing in it, so it can move to the mask's own board. `visor.js` draws the full view, `round.js` the round screen, `gl.js` holds the drawing tools and `art.js` the lettering and icons. `hud.html` is the first test rig, kept for the tiny low-pixel screens. When you change a file in `hud/`, raise its `?v=` numbers.
