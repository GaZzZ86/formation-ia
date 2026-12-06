# Formation IA

Application web statique de formation à l'intelligence artificielle, en français. Elle se déploie sur un hébergeur de sites statiques (GitHub Pages, Vercel…), sans backend.

**Tous les niveaux sont désormais disponibles :**
- **Niveau 1 — Découvrir** (7 modules) : complet
- **Niveau 2 — Comprendre** (9 modules) : complet
- **Niveau 3 — Maîtriser** (10 modules) : complet
- **Niveau 4 — Gouverner et déployer** (11 modules) : complet

Chaque module comprend un cours structuré, des exemples, des exercices, un quiz et une **narration audio de qualité** (voix Aurora).

## Version en ligne

L'application est publiée sur GitHub Pages.

**Adresse :** <https://gazzz86.github.io/formation-ia/>


## Connexion Google

La progression peut être associée à un compte Google (stockée localement par utilisateur).

1. Créez un **Client ID OAuth 2.0** dans la [Google Cloud Console](https://console.cloud.google.com/apis/credentials) (type « Application Web »).
2. Ajoutez `https://gazzz86.github.io` aux origines JavaScript autorisées.
3. Sur le site, cliquez sur **Configurer Google** dans l’en-tête et collez le Client ID.
4. Connectez-vous. Votre nom, email et avatar apparaissent, et la progression est isolée par compte.

Sans Client ID, le site fonctionne normalement avec la progression locale anonyme.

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
- `narration` : `theme`, `audioSrc` (fichier audio Aurora pré-généré ; à défaut, synthèse vocale du navigateur)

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

- La barre de lecture utilise en priorité le fichier audio Aurora (`narration.audioSrc`) lorsqu'il est présent.
- À défaut, elle utilise l'API Web Speech (`speechSynthesis`), avec sélection de la meilleure voix française disponible et un sélecteur de voix.
- Commandes : lecture, pause, reprise, arrêt et vitesse.
- Les vidéos courtes acceptent un `src` mp4 local. Dans cette version, les modules proposent des illustrations SVG et le script de la vidéo prévue.

## Progression

L'avancement (modules en cours ou terminés, scores de quiz) est enregistré dans `localStorage` sous la clé `formation-ia-progress`. Le thème est stocké à part (`formation-ia-theme`). La page Progression permet une réinitialisation, après confirmation.

Un module publié est marqué terminé après le récapitulatif. Le meilleur score de quiz est conservé. Le seuil de mention de réussite affiché est de 60 %.

## Technique

- HTML / CSS / JavaScript en modules ES, sans dépendance CDN et sans framework
- Construction du DOM uniquement avec `createElement` / `textContent` (pas d'`innerHTML`, pas de gestionnaire inline)
- CSP stricte : `script-src 'self'`, `style-src 'self'` (les états visuels passent par des classes, jamais par `element.style`)
- Accessibilité : lien d'évitement, landmarks, focus à la navigation, contrastes, association et ordonnancement au clavier, respect de `prefers-reduced-motion`, mode sombre
- Narration : fichiers MP3 Aurora pré-générés + fallback Web Speech API
