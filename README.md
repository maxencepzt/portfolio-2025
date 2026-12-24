# Portfolio de Maxence Poizat

**[maxencepzt.fr](https://maxencepzt.fr)**, en français et en anglais.

Une page unique où les projets se manipulent au lieu de se regarder en capture d'écran :

- **le nom en ouverture** est un lettrage dessiné en code (`src/components/lettering`). Chaque lettre est un trait d'épaisseur constante dans une boîte élastique, elle s'étire sous le curseur et joue une note si le son est activé ;
- **Cardina** : un MCD à deux entités dont le SQL se réécrit quand on change une cardinalité ;
- **Auralis** : un spectre (FFT) et un oscilloscope calculés dans la page ;
- **Somnibus** : un trajet simulé sur la ligne 1, avec l'alarme avant l'arrêt choisi.

Les animations s'arrêtent avec `prefers-reduced-motion`.

## Lancer

Il faut Node 22.18 ou plus récent (les tests s'appuient sur la lecture native de TypeScript).

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # logique des démos et du lettrage, avec node:test
npm run build    # vérification des types, build et prérendu du HTML français
```

`npm run lint`, `npm run type-check` et `npm run format` complètent le tout. Husky relance le type-check et lint-staged avant chaque commit.

## Organisation

| Dossier                    | Rôle                                                         |
| -------------------------- | ------------------------------------------------------------ |
| `src/components/sections`  | Les sections de la page, de haut en bas                      |
| `src/components/demos`     | Les trois démos : un composant, sa logique pure et ses tests |
| `src/components/lettering` | Le lettrage élastique                                        |
| `src/i18n`                 | Les textes (`fr.json`, `en.json`) et le changement de langue |
| `src/index.css`            | Les couleurs et la typographie                               |

React 19, TypeScript, Vite et Tailwind CSS 4. Le site est déployé sur Vercel ; `vercel.json` porte les en-têtes de sécurité et le relais de PostHog.
