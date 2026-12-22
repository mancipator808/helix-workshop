# helix-workshop
HELIX in all his glory

## Talking to HELIX

Press **Turn on voice** on the page, allow the microphone, then start AR. Say "HELIX" and what you want: "HELIX, web lab", "HELIX, pull it apart", "HELIX, make a note, order more alginate". Ask "HELIX, what can I say?" and a strip of cards appears along the front of the dock with commands for the room you're in. Say one or tap it, and say "HELIX, show more" for the rest.

Speech is recognised inside the browser (`ears/`), so nothing you say leaves the headset. `voice.js` holds the list of commands and what each one does, and `strip.js` holds the cards shown in each room.

## Manufacturing

The piece stands in front of you at about six times life size.

| Do this | What happens |
|---|---|
| Pinch the air with both hands and pull them apart sideways | It opens. Bring them together to close it |
| The same, but up and down | It changes size |
| Pinch the piece with one hand and move sideways | It turns |
| Point at a part, or touch it | Its size and controls appear around it |
| Pinch a part | It comes to your hand at life size |
| Throw a part at the Fabricator, on your right | It starts printing, and a hologram keeps its place |

On a computer, drag the piece to turn it, drag empty space to look around, and use the buttons under it.

Sizes are measured from the model. Prints, the pull test, the jaw clearance and the version dates are simulated or sample values, and say so.

`bigmask.js` builds the giant mask and its mechanics, `mfg.js` is how the room behaves, and `mfgdraw.js` draws it.
