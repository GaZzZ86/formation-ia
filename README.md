# Formation IA

Application web statique de formation à l'intelligence artificielle, en français. Elle se déploie sur un hébergeur de sites statiques (par exemple Vercel), sans backend.

Le niveau 1 (Découvrir, 7 modules) est rédigé intégralement. Les niveaux 2 à 4 sont présents sous forme de trames (« bientôt disponible ») : objectifs, plan, exercices prévus, script de vidéo, thème de narration.

## Version en ligne

L'application est prévue pour GitHub Pages (dépôt public, branche `main`, racine du dépôt, fichier `.nojekyll`). Les chemins d'assets sont résolus par rapport à la racine de l'application, y compris sous un sous-chemin du type `/formation-ia/`.

Adresse prévue : <https://gazzz86.github.io/formation-ia/>

Pour activer la publication, une seule fois :

1. Ouvrir [le dépôt](https://github.com/GaZzZ86/formation-ia), puis **Settings → Pages**.
2. Dans **Source**, choisir **GitHub Actions**.
3. Dans l'onglet **Actions**, relancer le workflow **Deploy GitHub Pages**.

## Lancer le site en local

À la racine du projet :

```bash
python3 -m http.server 4173
```

Puis ouvrir http://127.0.0.1:4173/

Un fichier ouvert directement (`file://`) ne pourra pas charger les JSON (`fetch`) : un serveur HTTP est nécessaire.

## Déployer sur Vercel

Importer le dossier (ou le dépôt) et laisser le type « Other ». Il n'y a pas d'étape de build. Les en-têtes de sécurité, dont une CSP stricte, sont déclarés dans `vercel.json` (et aussi en meta dans `index.html` pour un autre hébergement).

## Ajouter un module

1. Créer un fichier `content/modules/<id>.json` en suivant le schéma ci-dessous.
2. Déclarer le module dans `content/catalog.json` (niveau, `id`, `file`, `number`, `title`, `durationMinutes`, `status`).
3. Ajouter éventuellement une figure SVG dans `assets/svg/` et une animation dans `js/media/animations.js`.
4. Si `status` vaut `published`, le cours est jouable. S'il vaut `coming-soon`, seule la trame s'affiche.

Aucun code de routage n'est à modifier : le catalogue pilote la navigation.

## Schéma du catalogue (`content/catalog.json`)

- `app` : `name`, `tagline`, `version`
- `levels[]` : `id`, `number`, `title`, `intention`, `durationLabel`, `modules[]`
- chaque entrée de module : `id`, `file` (chemin relatif à `content/`), `number`, `title`, `durationMinutes`, `status` (`published` ou `coming-soon`)

## Schéma d'un module JSON

Champs principaux :

- `id`, `levelId`, `number`, `title`, `durationMinutes`, `status`
- `prerequisites[]` : `{ id, label, required }` — aujourd'hui des recommandations, pas des verrous
- `objectives[]` : chaînes
- `hook` : `title`, `blocks[]`, `video` (`src` mp4 optionnel, `animation` optionnelle, `script`, `title`), `audioSrc` optionnel
- `sections[]` : `id`, `title`, `blocks[]`, `audioSrc` optionnel
- `examples[]` : `title`, `blocks[]`
- `exercises[]` et `quiz[]` : voir les types ci-dessous
- `recap` : `points[]`, `next`
- `narration` : `theme`, `audioSrc` (fichier local optionnel ; à défaut, synthèse vocale du navigateur)

### Blocs de contenu (`blocks`)

| `type`    | Champs |
|-----------|--------|
| `p`       | `text` |
| `list`    | `items[]`, `ordered` (booléen optionnel) |
| `callout` | `text`, `tone` optionnel (`warning`, `success`) |
| `figure`  | `src`, `alt`, `caption` |
| `quote`   | `text`, `cite` |
| `media`   | même forme que `hook.video` |

### Types d'exercices (sans IA en ligne)

| `type`      | Champs essentiels |
|-------------|-------------------|
| `mcq`       | `choices[{id,text}]`, `correct` (id), `explain` |
| `truefalse` | `correct` (booléen), `explain` |
| `cloze`     | `text` avec `{{id}}`, `blanks.{id}.accepted[]` |
| `match`     | `left[]`, `right[]`, `pairs` |
| `order`     | `items[]`, `correctOrder[]` |
| `prompt`    | `original`, `criteria[{id,label,keywords,required}]`, `modelAnswer` |
| `case`      | `scenario`, `question`, soit un QCM, soit `keywords` + `modelAnswer` |

Chaque exercice porte un `id`, un `title`, un feedback après validation et une correction lorsque la réponse est inexacte.

## Narration et vidéos

- La barre de lecture utilise l'API Web Speech (`speechSynthesis`), une voix française si le navigateur en propose une, avec lecture, pause, reprise, arrêt et vitesse.
- Si `narration.audioSrc` (ou `audioSrc` d'une section) est renseigné, le fichier audio local est lu à la place.
- Les vidéos courtes acceptent un `src` mp4 local. Dans cette version, les modules du niveau 1 proposent une animation SVG/CSS et le script de la vidéo prévue. Un emplacement « Vidéo à venir » s'affiche lorsqu'il n'y a ni fichier ni animation.

## Progression

L'avancement (modules en cours ou terminés, scores de quiz) est enregistré dans `localStorage` sous la clé `formation-ia-progress`. Le thème est stocké à part (`formation-ia-theme`). La page Progression permet une réinitialisation, après confirmation.

Un module publié est marqué terminé après le récapitulatif. Le meilleur score de quiz est conservé. Le seuil de mention de réussite affiché est de 60 %.

## Tests

```bash
# depuis /workspace/formation-ia, avec le serveur déjà lancé ou lancé par le script
/workspace/pwenv/bin/python tests/test_parcours.py
```

Le script démarre un serveur local s'il le faut, parcourt un module, répond aux exercices, vérifie l'absence d'erreurs console et de refus CSP, et enregistre des captures dans `screenshots-review/`.

## Technique

- HTML / CSS / JavaScript en modules ES, sans dépendance CDN et sans framework
- Construction du DOM uniquement avec `createElement` / `textContent` (pas d'`innerHTML`, pas de gestionnaire inline)
- CSP stricte : `script-src 'self'`, `style-src 'self'` (les états visuels passent par des classes, jamais par `element.style`)
- Accessibilité : lien d'évitement, landmarks, focus à la navigation, contrastes, association et ordonnancement au clavier, respect de `prefers-reduced-motion`, mode sombre
