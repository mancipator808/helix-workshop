// Weapons you make yourself. Each needs a part from Manufacturing, printed at the Fabricator, and a fluid mixed in the web lab. Bring both to the suit and they're built into one.
// The mixes only use what's already on the lab's shelf, and they really do what the beaker shows. What they do inside a weapon is make-believe.
// To add one: a line here, its shape in cores.js, its weapon in arms.js and armsdraw.js, and its words in voice.js.
export const CRAFT = [
  { id: 'ion', name: 'Ion cannon', piece: 'ioncore', part: 'Ion core', fluid: 'Stabilizer', col: [.45, .72, 1], A: [['h2o', 100], ['guar', 1.5], ['gly', 10]], B: [['h2o', 80], ['bor', 20]] },
  { id: 'frost', name: 'Frost jet', piece: 'frostnozzle', part: 'Frost nozzle', fluid: 'Coolant', col: [.75, .95, 1], A: [['h2o', 80], ['gly', 40]], B: [['h2o', 80], ['cacl', 40]] },
  { id: 'arc', name: 'Arc caster', piece: 'arccoil', part: 'Arc coil', fluid: 'Conductive gel', col: [.5, .95, .72], A: [['h2o', 100], ['algp', 2]], B: [['h2o', 80], ['cacl', 20]] },
  { id: 'nova', name: 'Nova burst', piece: 'novaring', part: 'Nova ring', fluid: 'Glow gel', col: [1, .72, .34], A: [['pvas', 100], ['gly', 10]], B: [['h2o', 90], ['bor', 10]] }];
export const craftOf = id => CRAFT.findIndex(c => c.id == id), craftPiece = piece => CRAFT.findIndex(c => c.piece == piece);
export const a = s => (/^[aeiou]/i.test(s) ? 'an ' : 'a ') + s.toLowerCase();
