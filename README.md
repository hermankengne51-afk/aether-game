# ÆTHER — Les Fils Brisés

Un **action-puzzle 2D** jouable dans le navigateur. Sa mécanique signature :
l'**Écho**. Tu enregistres tes propres actions, et au relâcher un fantôme les
rejoue en boucle — il appuie sur les dalles, te sert de plateforme, sert de
leurre contre les boss, et résout les énigmes *avec toi*. Tu joues à
plusieurs… tout seul.

## Lancer le jeu
Double-clique sur **`index.html`** (aucune installation, aucun serveur).
Le jeu tourne dans Chrome, Edge ou Firefox.

## Contrôles
| Touche | Action |
|---|---|
| `← →` ou `A` `D` | Se déplacer |
| `Espace` / `W` / `↑` | Sauter |
| `E` *(maintenir)* | Tisser un écho (enregistre tes actions) |
| `1` `2` `3` | Type d'écho : **Normal / Miroir / Lent** |
| `T` | Changer d'époque (niveaux inter-époques) |
| `C` | Effacer tous les échos |
| `R` | Recommencer le niveau |
| `Échap` | Retour au menu |
| `M` | Couper / activer le son |

## Les types d'Écho
- **Normal** — rejoue tes actions à l'identique. Tient une dalle, sert de
  marche / tremplin.
- **Miroir** *(touche 2)* — ton reflet par rapport à l'axe central du niveau.
  Permet de presser une dalle inaccessible, de l'autre côté d'un mur.
- **Lent** *(touche 3)* — relecture au ralenti : un leurre lent et prévisible,
  idéal pour occuper un boss.

(Les types se débloquent au fil des Actes ; ils s'affichent en haut de l'écran
quand ils sont disponibles.)

## Récit & cinématiques
Une **cinématique narrative** introduit chaque Acte (le « fil du temps » qui
s'effiloche et qu'on retisse). `Espace` pour avancer, `Échap` pour passer.
Une cinématique de **fin** clôt l'aventure après le dernier boss.

## Les 9 Actes
1. **Acte I — La Graine** : prise en main (déplacement, saut).
2. **Acte II — La Fêlure** : un écho maintient une dalle → la porte s'ouvre.
3. **Acte III — Les Cendres** : deux dalles, deux échos en même temps.
4. **Acte IV — L'Ascension** : un écho-tremplin pour atteindre les hauteurs.
5. **Acte V — Le Reflet** : l'**écho Miroir** presse une dalle de l'autre côté
   du mur (énigme de symétrie).
6. **Acte VI — Les Deux Âges** : énigme **inter-époques**. Réveille les graines
   dans le *passé* (`T`) ; au *présent*, les pousses ont grandi en escalier.
7. **Acte VII — La Fracture** : **boss n°1, le Gardien**. Attire-le avec un
   écho-leurre ; quand il chasse l'écho, son cœur s'ouvre — frappe (3 coups).
8. **Acte VIII — Le Dernier Fil** : toutes les capacités réunies.
9. **Acte IX — L'Écho Premier** : **boss n°2, patron différent**. Il flotte et
   **tire des éclats** ; un écho immobile sert de **bouclier**. Quand il descend
   et **s'ouvre (doré)**, saute le frapper (4 coups).

## Sauvegarde & sélection
- La progression est stockée dans `localStorage` (`aether_unlocked`).
- Menu-titre : `Espace` continuer · `S` choisir un Acte · `N` nouvelle partie.
- L'écran de sélection montre les Actes terminés / jouables / verrouillés.

## Structure technique
- `index.html` — page + canvas + styles.
- `game.js` — moteur complet (physique pas-fixe 120 Hz, collisions AABB,
  plateformes unidirectionnelles, types d'échos, IA de boss avec ciblage du
  plus proche, niveaux inter-époques passé/présent, sélection + sauvegarde,
  audio Web Audio API, rendu Canvas 2D). Aucune dépendance externe.
