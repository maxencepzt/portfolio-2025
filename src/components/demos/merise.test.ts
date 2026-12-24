import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CARDINALITIES, derive, type Cardinality } from './merise.ts';

// [ARTISTE side, MORCEAU side, owner, nullable, unique]
const EXPECTED: [Cardinality, Cardinality, string, boolean, boolean][] = [
  ['0,1', '0,1', 'MORCEAU', true, true],
  ['0,1', '1,1', 'MORCEAU', false, true],
  ['0,1', '0,n', 'ARTISTE', true, false],
  ['0,1', '1,n', 'ARTISTE', true, false],
  ['1,1', '0,1', 'ARTISTE', false, true],
  ['1,1', '1,1', 'MORCEAU', false, true],
  ['1,1', '0,n', 'ARTISTE', false, false],
  ['1,1', '1,n', 'ARTISTE', false, false],
  ['0,n', '0,1', 'MORCEAU', true, false],
  ['0,n', '1,1', 'MORCEAU', false, false],
  ['0,n', '0,n', 'COMPOSER', false, false],
  ['0,n', '1,n', 'COMPOSER', false, false],
  ['1,n', '0,1', 'MORCEAU', true, false],
  ['1,n', '1,1', 'MORCEAU', false, false],
  ['1,n', '0,n', 'COMPOSER', false, false],
  ['1,n', '1,n', 'COMPOSER', false, false],
];

test('the table lists every combination once', () => {
  const pairs = new Set(EXPECTED.map(([a, m]) => `${a} ${m}`));
  assert.equal(pairs.size, CARDINALITIES.length ** 2);
});

for (const [ARTISTE, MORCEAU, owner, nullable, unique] of EXPECTED) {
  test(`ARTISTE ${ARTISTE}, MORCEAU ${MORCEAU}`, () => {
    const result = derive({ ARTISTE, MORCEAU });
    const join = owner === 'COMPOSER';
    const last = result.statements[result.statements.length - 1];

    assert.equal(result.owner, owner);
    assert.equal(result.nullable, nullable);
    assert.equal(
      result.rule,
      join ? 'rule_join' : unique ? 'rule_one' : 'rule_fk'
    );
    assert.equal(result.statements.length, join ? 3 : 2);

    // The referencing table comes last and is the only one with foreign keys.
    assert.ok(last.startsWith(`CREATE TABLE ${owner} (`));
    assert.equal(last.match(/FOREIGN KEY/g)?.length, join ? 2 : 1);
    assert.doesNotMatch(result.statements.slice(0, -1).join(), /FOREIGN|annee/);
    assert.match(last, /annee INT/);

    assert.equal(last.includes('UNIQUE'), unique);
    assert.equal(last.includes('NOT NULL'), !join && !nullable);
    if (!join) assert.notEqual(result.target, owner);
  });
}

test('exact SQL for many to many', () => {
  assert.equal(
    derive({ ARTISTE: '0,n', MORCEAU: '1,n' }).statements.join('\n'),
    `CREATE TABLE ARTISTE (
  id_artiste INT PRIMARY KEY,
  nom VARCHAR(100)
);
CREATE TABLE MORCEAU (
  id_morceau INT PRIMARY KEY,
  titre VARCHAR(100)
);
CREATE TABLE COMPOSER (
  id_artiste INT,
  id_morceau INT,
  annee INT,
  PRIMARY KEY (id_artiste, id_morceau),
  FOREIGN KEY (id_artiste) REFERENCES ARTISTE(id_artiste),
  FOREIGN KEY (id_morceau) REFERENCES MORCEAU(id_morceau)
);`
  );
});

test('exact SQL when ARTISTE owns a unique mandatory key', () => {
  assert.equal(
    derive({ ARTISTE: '1,1', MORCEAU: '0,1' }).statements.join('\n'),
    `CREATE TABLE MORCEAU (
  id_morceau INT PRIMARY KEY,
  titre VARCHAR(100)
);
CREATE TABLE ARTISTE (
  id_artiste INT PRIMARY KEY,
  nom VARCHAR(100),
  annee INT,
  id_morceau INT NOT NULL UNIQUE,
  FOREIGN KEY (id_morceau) REFERENCES MORCEAU(id_morceau)
);`
  );
});
