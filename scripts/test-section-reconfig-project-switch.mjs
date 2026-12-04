// Project-switch teardown of the Section reconfiguration Runtime.
//
// app.js closeSectionReconfiguration('project-switch') ends with
// teardownReconfigRuntime(runtime, { restoreAudio: false }). teardown is a pure
// state reset (no return value), so this test checks the Runtime state left
// behind: a Draft / modal / audio snapshot belonging to the previous project
// must not survive the switch.
//
// Out of scope here (covered in test-section-reconfiguration.mjs): the
// playGeneration increment and the generic teardown options (clearView etc.).
import assert from 'node:assert/strict';
import {
  createReconfigRuntime,
  teardownReconfigRuntime,
  createReconfigurationDraft,
} from '../js/sectionReconfiguration.js';

const buffer = [
  { _id: 'k0', chord: 'C', start: 0, end: 2 },
  { _id: 'k1', chord: 'G', start: 2, end: 4 },
  { _id: 'k2', chord: 'Am', start: 4, end: 6 },
  { _id: 'k3', chord: 'F', start: 6, end: 8 },
];

// Reconfiguration is open on the previous project ('old').
const rt = createReconfigRuntime();
rt.draft = createReconfigurationDraft({
  projectId: 'old',
  buffer,
  sections: [{ id: 'a', type: 'verse', name: 'A', startChordId: 'k0', endChordId: 'k3' }],
});
rt.modalOpen = true;
rt.closed = false;
rt.audioSnapshot = { timeSec: 9, speedPct: 80 };
assert.equal(rt.draft.projectId, 'old', 'precondition: Draft belongs to the previous project');

// Project switch (same call as app.js).
teardownReconfigRuntime(rt, { restoreAudio: false });

assert.equal(rt.modalOpen, false, 'modal is no longer open after the switch');
assert.equal(rt.closed, true, 'Runtime is marked closed');
assert.equal(rt.draft, null, 'the previous project Draft does not leak into the next project');
assert.equal(rt.audioSnapshot, null, 'the previous audio snapshot is discarded');

console.log('test-section-reconfig-project-switch: ok');
