// German salutations for a fictional plain-text workshop invitation.
// Run with Node.js 22+ using: node --test greetings.test.mjs
// https://danielworks.org/german-email-greetings/
// This standalone exercise has no network access or connection to a mailing system.
import assert from 'node:assert/strict';
import test from 'node:test';

const cases = [
  {"id": "A14", "displayName": "Alex Voss", "familyName": null, "preferred": null, "greeting": "Guten Tag, Alex Voss,"},
  {"id": "A27", "displayName": "Sam Keller", "familyName": "Keller", "preferred": "Frau", "greeting": "Sehr geehrte Frau Keller,"},
  {"id": "A36", "displayName": "Kai van der Meer", "familyName": "van der Meer", "preferred": "Herr", "greeting": "Sehr geehrter Herr van der Meer,"},
  {"id": "A48", "displayName": null, "familyName": null, "preferred": null, "shared": true, "greeting": "Guten Tag,"},
  {"id": "A50", "displayName": "Mika", "familyName": null, "preferred": "Frau", "greeting": "Guten Tag, Mika,"},
  {"id": "A68", "displayName": "Robin Baum", "familyName": "Baum", "preferred": null, "customGreeting": "Hallo Robin,", "greeting": "Hallo Robin,"}
];

function line(value) {
  if (value == null) return '';
  if (typeof value !== 'string' || /[\r\n\u2028\u2029]/u.test(value)) {
    throw new Error('Expected a single line');
  }
  return value.trim();
}

function greeting(record) {
  if (record.shared) return 'Guten Tag,';
  const custom = line(record.customGreeting);
  if (custom) return custom;
  const family = line(record.familyName);
  if (family && record.preferred === 'Frau') return `Sehr geehrte Frau ${family},`;
  if (family && record.preferred === 'Herr') return `Sehr geehrter Herr ${family},`;
  const display = line(record.displayName);
  return display ? `Guten Tag, ${display},` : 'Guten Tag,';
}

// Stage every result for review before using any of them. A recipient's name
// can change. Use the same stable ID on both sides of the export instead.
function indexRows(rows) {
  const index = new Map();
  for (const row of rows) {
    const id = line(row.id);
    if (!id || index.has(id)) throw new Error('Missing or repeated ID');
    index.set(id, row);
  }
  return index;
}

function preview(invitations, contacts) {
  const people = indexRows(contacts);
  return Array.from(indexRows(invitations).keys(), id => {
    const person = people.get(id);
    if (!person) throw new Error('Unknown contact');
    return { id, firstLine: greeting(person) };
  });
}

for (const record of cases) {
  test(`${record.id} · ${record.greeting}`, () => {
    assert.equal(greeting(record), record.greeting);
  });
}

// Six different first lines make a wrong match visible in the preview.
function* permutations(rows) {
  if (rows.length === 0) {
    yield [];
    return;
  }
  for (const [i, row] of rows.entries()) {
    const rest = rows.slice(0, i).concat(rows.slice(i + 1));
    for (const tail of permutations(rest)) yield [row, ...tail];
  }
}

test('reordering either sheet preserves the correct greeting for each invitation', () => {
  const invitations = cases.map(({id}) => ({id}));
  const expected = cases.map(({id, greeting}) => ({id, firstLine: greeting}));
  assert.deepEqual(preview([...invitations].reverse(), cases), [...expected].reverse());

  assert.equal(new Set(cases.map(row => row.id)).size, 6);
  assert.equal(new Set(cases.map(row => row.greeting)).size, 6);
  const seen = new Set();
  let mismatchedByPosition = 0;
  for (const contacts of permutations(cases)) {
    seen.add(JSON.stringify(contacts.map(row => row.id)));
    // Keep the invitations fixed. Count an order once if ANY greeting is misplaced.
    if (contacts.some((row, i) => greeting(row) !== expected[i].firstLine)) {
      mismatchedByPosition++;
    }
    assert.deepEqual(preview(invitations, contacts), expected);
  }
  assert.equal(seen.size, 720);
  assert.equal(mismatchedByPosition, 719);
});

test('fail the entire preview for ambiguous or unmatched rows', () => {
  for (const invalid of [[{}], [{id:' '}], [{id:'A14'}, {id:' A14 '}]]) {
    assert.throws(() => preview(invalid, cases), /Missing or repeated/);
    assert.throws(() => preview(cases, invalid), /Missing or repeated/);
  }
  assert.throws(() => preview(cases, cases.slice(1)), /Unknown contact/);
});

test('a personal preference does not carry over to a shared mailbox', () => {
  assert.equal(greeting({...cases[5], shared:true}), 'Guten Tag,');
});

test('a single-line template rejects line breaks', () => {
  assert.throws(() => greeting({customGreeting:'Hi\nthere'}), /single line/);
});
