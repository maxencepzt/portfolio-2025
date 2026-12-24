export const CARDINALITIES = ['0,1', '1,1', '0,n', '1,n'] as const;
export type Cardinality = (typeof CARDINALITIES)[number];
export type Entity = 'ARTISTE' | 'MORCEAU';

const FIELDS = {
  ARTISTE: { key: 'id_artiste', label: 'nom' },
  MORCEAU: { key: 'id_morceau', label: 'titre' },
};

const table = (name: string, body: string[]) =>
  `CREATE TABLE ${name} (\n${body.map((line) => `  ${line}`).join(',\n')}\n);`;

const columns = (entity: Entity) => [
  `${FIELDS[entity].key} INT PRIMARY KEY`,
  `${FIELDS[entity].label} VARCHAR(100)`,
];

const foreignKey = (target: Entity) => {
  const { key } = FIELDS[target];
  return `FOREIGN KEY (${key}) REFERENCES ${target}(${key})`;
};

/** Each cardinality counts how often one occurrence of that entity takes part. */
export function derive(cards: Record<Entity, Cardinality>) {
  const single = (entity: Entity) => cards[entity].endsWith('1');
  const mandatory = (entity: Entity) => cards[entity].startsWith('1');

  if (!single('ARTISTE') && !single('MORCEAU')) {
    return {
      rule: 'rule_join' as const,
      owner: 'COMPOSER' as const,
      target: null,
      nullable: false,
      statements: [
        table('ARTISTE', columns('ARTISTE')),
        table('MORCEAU', columns('MORCEAU')),
        table('COMPOSER', [
          'id_artiste INT',
          'id_morceau INT',
          'annee INT',
          'PRIMARY KEY (id_artiste, id_morceau)',
          foreignKey('ARTISTE'),
          foreignKey('MORCEAU'),
        ]),
      ],
    };
  }

  const unique = single('ARTISTE') && single('MORCEAU');
  const artisteOwns = unique
    ? mandatory('ARTISTE') && !mandatory('MORCEAU')
    : single('ARTISTE');
  const owner: Entity = artisteOwns ? 'ARTISTE' : 'MORCEAU';
  const target: Entity = artisteOwns ? 'MORCEAU' : 'ARTISTE';
  const nullable = !mandatory(owner);

  return {
    rule: unique ? ('rule_one' as const) : ('rule_fk' as const),
    owner,
    target,
    nullable,
    statements: [
      table(target, columns(target)),
      table(owner, [
        ...columns(owner),
        'annee INT',
        `${FIELDS[target].key} INT${nullable ? '' : ' NOT NULL'}${unique ? ' UNIQUE' : ''}`,
        foreignKey(target),
      ]),
    ],
  };
}
